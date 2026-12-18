require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const {
  Client, GatewayIntentBits, Partials, PermissionFlagsBits, ChannelType,
  EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder,
  ButtonStyle, Events
} = require("discord.js");

const { DISCORD_TOKEN } = process.env;
if (!DISCORD_TOKEN) {
  console.error("لم يتم العثور على DISCORD_TOKEN. أنشئ ملف .env وأضف التوكن.");
  process.exit(1);
}

const DATA_DIR = path.join(__dirname, "data");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");
const TICKETS_FILE = path.join(DATA_DIR, "tickets.json");
fs.mkdirSync(DATA_DIR, { recursive: true });

function readJson(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback;
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    console.error(`تعذر قراءة ${path.basename(file)}:`, error);
    return fallback;
  }
}
function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}
let settings = readJson(SETTINGS_FILE, {});
let tickets = readJson(TICKETS_FILE, {});

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
  partials: [Partials.Channel]
});

const BRAND_COLOR = 0x5865F2;

function safeName(input) {
  return input.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 18) || "member";
}
function validHttpUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : null;
  } catch { return null; }
}
function isHexColor(value) {
  return /^#?[0-9a-fA-F]{6}$/.test(value || "");
}
function makeWelcomeEmbed(member, config) {
  const text = (config.message || "أهلاً {user} في {server}! أنت العضو رقم {count}.")
    .replaceAll("{user}", `<@${member.id}>`)
    .replaceAll("{server}", member.guild.name)
    .replaceAll("{count}", String(member.guild.memberCount));
  const embed = new EmbedBuilder()
    .setColor(BRAND_COLOR)
    .setDescription(text)
    .setTimestamp();
  const image = validHttpUrl(config.image);
  if (image) embed.setImage(image);
  return embed;
}
async function sendWelcome(member, test = false) {
  const config = settings[member.guild.id]?.welcome;
  if (!config?.channelId) return false;
  const channel = await member.guild.channels.fetch(config.channelId).catch(() => null);
  if (!channel?.isTextBased()) return false;
  await channel.send({ content: test ? `<@${member.id}>` : null, embeds: [makeWelcomeEmbed(member, config)] });
  return true;
}

client.once(Events.ClientReady, readyClient => {
  console.log(`MS2 Support يعمل الآن باسم ${readyClient.user.tag}`);
  readyClient.user.setPresence({ activities: [{ name: "Tickets & Welcome" }], status: "online" });
});

client.on(Events.GuildMemberAdd, async member => {
  try { await sendWelcome(member); }
  catch (error) { console.error("Welcome error:", error); }
});

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      const { commandName, guild, member, options } = interaction;
      if (!guild) return interaction.reply({ content: "هذا الأمر يعمل داخل السيرفر فقط.", ephemeral: true });

      if (commandName === "ticket-setup") {
        const channel = options.getChannel("channel");
        const supportRole = options.getRole("support-role");
        const title = options.getString("title") || "الدعم الفني";
        const description = options.getString("description") || "اختر نوع التذكرة من القائمة بالأسفل لفتح تكت جديد.";
        settings[guild.id] ??= {};
        settings[guild.id].ticket = { supportRoleId: supportRole.id };
        writeJson(SETTINGS_FILE, settings);

        const embed = new EmbedBuilder().setColor(BRAND_COLOR).setTitle(title).setDescription(description)
          .setFooter({ text: "MS2 Support • Ticket System" });
        const menu = new StringSelectMenuBuilder().setCustomId("ticket:create")
          .setPlaceholder("اختر نوع التكت")
          .addOptions(
            { label: "استفسار عام", value: "general", description: "للاستفسارات والأسئلة", emoji: "💬" },
            { label: "مشكلة تقنية", value: "technical", description: "للمساعدة التقنية", emoji: "🛠️" },
            { label: "الشراء والطلبات", value: "purchase", description: "للطلبات ومتابعة الشراء", emoji: "🛒" }
          );
        await channel.send({ embeds: [embed], components: [new ActionRowBuilder().addComponents(menu)] });
        return interaction.reply({ content: `تم إنشاء لوحة التكت في ${channel}.`, ephemeral: true });
      }

      if (commandName === "ticket-add" || commandName === "ticket-remove" || commandName === "ticket-close") {
        const ticket = tickets[interaction.channelId];
        if (!ticket || ticket.guildId !== guild.id) {
          return interaction.reply({ content: "هذا الأمر متاح داخل روم تكت فقط.", ephemeral: true });
        }
        const canManage = member.permissions.has(PermissionFlagsBits.ManageChannels) ||
          member.roles.cache.has(settings[guild.id]?.ticket?.supportRoleId);
        if (!canManage && ticket.ownerId !== interaction.user.id) {
          return interaction.reply({ content: "ليس لديك صلاحية لإدارة هذا التكت.", ephemeral: true });
        }

        if (commandName === "ticket-add" || commandName === "ticket-remove") {
          if (!canManage) return interaction.reply({ content: "هذا الإجراء لفريق الدعم فقط.", ephemeral: true });
          const user = options.getUser("user");
          const target = await guild.members.fetch(user.id).catch(() => null);
          if (!target) return interaction.reply({ content: "لم أتمكن من العثور على العضو.", ephemeral: true });
          const allow = commandName === "ticket-add";
          await interaction.channel.permissionOverwrites.edit(target.id, {
            ViewChannel: allow, SendMessages: allow, ReadMessageHistory: allow
          });
          return interaction.reply({ content: allow ? `تمت إضافة ${user} للتكت.` : `تمت إزالة ${user} من التكت.` });
        }

        await interaction.reply({ content: "سيتم إغلاق التكت خلال 5 ثوانٍ." });
        setTimeout(async () => {
          try {
            delete tickets[interaction.channelId];
            writeJson(TICKETS_FILE, tickets);
            await interaction.channel.delete("Ticket closed");
          } catch (error) { console.error("Ticket delete error:", error); }
        }, 5000);
        return;
      }

      if (commandName === "welcome-setup") {
        const channel = options.getChannel("channel");
        const message = options.getString("message");
        const image = options.getString("image");
        if (image && !validHttpUrl(image)) return interaction.reply({ content: "رابط الصورة غير صالح. استخدم رابط HTTP أو HTTPS.", ephemeral: true });
        settings[guild.id] ??= {};
        settings[guild.id].welcome = { channelId: channel.id, message, image: image || null };
        writeJson(SETTINGS_FILE, settings);
        return interaction.reply({ content: `تم إعداد الترحيب في ${channel}.\nالمتغيرات: \`{user}\` و \`{server}\` و \`{count}\`.`, ephemeral: true });
      }

      if (commandName === "welcome-test") {
        const ok = await sendWelcome(interaction.member, true);
        return interaction.reply({ content: ok ? "تم إرسال رسالة التجربة." : "لم يتم إعداد نظام الترحيب بعد.", ephemeral: true });
      }

      if (commandName === "embed-create") {
        const channel = options.getChannel("channel");
        const title = options.getString("title");
        const description = options.getString("description");
        const rawColor = options.getString("color") || "#5865F2";
        const image = options.getString("image");
        const thumbnail = options.getString("thumbnail");
        const footer = options.getString("footer");

        if (!isHexColor(rawColor)) return interaction.reply({ content: "اللون غير صالح. استخدم HEX مثل #5865F2.", ephemeral: true });
        if (image && !validHttpUrl(image)) return interaction.reply({ content: "رابط الصورة غير صالح.", ephemeral: true });
        if (thumbnail && !validHttpUrl(thumbnail)) return interaction.reply({ content: "رابط الصورة المصغرة غير صالح.", ephemeral: true });

        const color = parseInt(rawColor.replace("#", ""), 16);
        const embed = new EmbedBuilder().setColor(color).setTitle(title).setDescription(description).setTimestamp();
        if (image) embed.setImage(image);
        if (thumbnail) embed.setThumbnail(thumbnail);
        if (footer) embed.setFooter({ text: footer });
        await channel.send({ embeds: [embed] });
        return interaction.reply({ content: `تم إرسال الإيمبد في ${channel}.`, ephemeral: true });
      }
    }

    if (interaction.isStringSelectMenu() && interaction.customId === "ticket:create") {
      const guild = interaction.guild;
      const config = settings[guild.id]?.ticket;
      if (!config?.supportRoleId) return interaction.reply({ content: "لم يتم إعداد نظام التكت. اطلب من الإدارة استخدام /ticket-setup.", ephemeral: true });

      const existing = Object.entries(tickets).find(([, t]) => t.guildId === guild.id && t.ownerId === interaction.user.id);
      if (existing) {
        const existingChannel = await guild.channels.fetch(existing[0]).catch(() => null);
        if (existingChannel) return interaction.reply({ content: `لديك تكت مفتوح بالفعل: ${existingChannel}`, ephemeral: true });
        delete tickets[existing[0]];
      }

      await interaction.deferReply({ ephemeral: true });
      const type = interaction.values[0];
      const typeNames = { general: "استفسار", technical: "تقني", purchase: "شراء" };
      const channel = await guild.channels.create({
        name: `ticket-${safeName(interaction.user.username)}`,
        type: ChannelType.GuildText,
        topic: `Ticket owner: ${interaction.user.id} | Type: ${type}`,
        permissionOverwrites: [
          { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
          { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
          { id: config.supportRoleId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
          { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ReadMessageHistory] }
        ]
      });

      tickets[channel.id] = { guildId: guild.id, ownerId: interaction.user.id, type };
      writeJson(TICKETS_FILE, tickets);
      const embed = new EmbedBuilder().setColor(BRAND_COLOR).setTitle("تم فتح التكت")
        .setDescription(`أهلاً ${interaction.user}!\nنوع التكت: **${typeNames[type] || type}**\nاكتب تفاصيل طلبك وسيقوم فريق الدعم بمساعدتك.`)
        .setFooter({ text: "MS2 Support" }).setTimestamp();
      const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("ticket:claim").setLabel("استلام التكت").setEmoji("🙋").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId("ticket:close").setLabel("إغلاق التكت").setEmoji("🔒").setStyle(ButtonStyle.Danger)
      );
      await channel.send({ content: `<@${interaction.user.id}> <@&${config.supportRoleId}>`, embeds: [embed], components: [buttons] });
      return interaction.editReply({ content: `تم فتح تكتك: ${channel}` });
    }

    if (interaction.isButton() && interaction.customId.startsWith("ticket:")) {
      const ticket = tickets[interaction.channelId];
      if (!ticket) return interaction.reply({ content: "هذه القناة ليست تكت مسجلاً.", ephemeral: true });
      const supportRoleId = settings[interaction.guild.id]?.ticket?.supportRoleId;
      const isStaff = interaction.member.permissions.has(PermissionFlagsBits.ManageChannels) ||
        (supportRoleId && interaction.member.roles.cache.has(supportRoleId));

      if (interaction.customId === "ticket:claim") {
        if (!isStaff) return interaction.reply({ content: "هذا الزر لفريق الدعم فقط.", ephemeral: true });
        return interaction.reply({ content: `تم استلام التكت بواسطة ${interaction.user}.` });
      }
      if (interaction.customId === "ticket:close") {
        if (!isStaff && ticket.ownerId !== interaction.user.id) {
          return interaction.reply({ content: "صاحب التكت وفريق الدعم فقط يمكنهم إغلاقه.", ephemeral: true });
        }
        await interaction.reply({ content: "سيتم إغلاق التكت خلال 5 ثوانٍ." });
        setTimeout(async () => {
          try {
            delete tickets[interaction.channelId];
            writeJson(TICKETS_FILE, tickets);
            await interaction.channel.delete("Ticket closed");
          } catch (error) { console.error("Ticket close error:", error); }
        }, 5000);
      }
    }
  } catch (error) {
    console.error("Interaction error:", error);
    const message = "حدث خطأ أثناء تنفيذ الأمر. تأكد من صلاحيات البوت وإعداداته.";
    if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
    } else if (interaction.isRepliable() && interaction.deferred) {
      await interaction.editReply({ content: message }).catch(() => {});
    }
  }
});

client.login(DISCORD_TOKEN);
