require('dotenv').config();
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionsBitField,
  REST,
  Routes,
  SlashCommandBuilder
} = require('discord.js');
const config = require('./config');

// منع توقف البوت عند أي خطأ غير متوقع وطباعة السبب في الكونسول
process.on('unhandledRejection', (err) => {
  console.error('❌ Unhandled Rejection:', err);
});

process.on('uncaughtException', (err) => {
  console.error('❌ Uncaught Exception:', err);
});

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

// التحقق من وجود التوكن فقط
if (!process.env.TOKEN) {
  console.error('❌ تأكد من إضافة TOKEN في المتغيرات على الاستضافة أو ملف .env');
  process.exit(1);
}

// تسجيل أوامر السلاش تلقائياً باستخدام client.user.id
client.once('ready', async () => {
  console.log(`✅ Logged in as ${client.user.tag} (${client.user.id})`);

  const commands = [
    new SlashCommandBuilder()
      .setName('setup-info')
      .setDescription('إرسال بانل الخريطة والقوانين'),
    new SlashCommandBuilder()
      .setName('setup-ticket')
      .setDescription('إرسال بانل التذاكر الاحترافي')
  ].map((cmd) => cmd.toJSON());

  try {
    const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);
    await rest.put(Routes.applicationCommands(client.user.id), { body: commands });
    console.log('✅ Slash commands registered successfully.');
  } catch (err) {
    console.error('❌ Failed to register slash commands:', err);
  }
});

// التحقق من صحة لون الـ HEX
function safeColor(hex, fallback = '#2b2d31') {
  return /^#?[0-9A-Fa-f]{6}$/.test(hex || '') ? hex : fallback;
}

// التحقق من أن الرابط صورة مباشرة وليس رابط رسالة في ديسكورد
function isDirectImageUrl(url) {
  if (!url || typeof url !== 'string') return false;
  if (!url.startsWith('http://') && !url.startsWith('https://')) return false;
  if (url.includes('discord.com/channels/')) return false;
  return true;
}

// بناء بانل الخريطة والقوانين (مختصر في الروم، والمحتوى يظهر عند الاختيار)
function buildInfoPanel() {
  const embed = new EmbedBuilder()
    .setTitle(config.infoPanel.panelTitle || '📌 الأقسام الأساسية')
    .setDescription(
      config.infoPanel.panelDescription ||
        'هنا تلقون أهم الأشياء، اختاروا اللي تبغونه من القائمة بالأسفل.'
    )
    .setColor(safeColor(config.infoPanel.color, '#2b2d31'));

  if (isDirectImageUrl(config.infoPanel.image)) {
    embed.setImage(config.infoPanel.image);
  }

  const menu = new StringSelectMenuBuilder()
    .setCustomId('info_select')
    .setPlaceholder(config.infoPanel.placeholder || 'أختر بين الأقسام الأساسية')
    .addOptions([
      {
        label: 'الخريطة',
        description: 'هنا خريطة رومات السيرفر لتسهيل الوصول إلينا',
        value: 'map',
        emoji: '🌐'
      },
      {
        label: 'القوانين',
        description: 'اقرأ قوانين السيرفر حتى لا تتعرض للمخالفة',
        value: 'rules',
        emoji: '📜'
      }
    ]);

  const row = new ActionRowBuilder().addComponents(menu);
  return { embeds: [embed], components: [row] };
}

// بناء بانل التذاكر
function buildTicketPanel() {
  const embed = new EmbedBuilder()
    .setTitle(config.ticketPanel.title)
    .setDescription(config.ticketPanel.description)
    .setColor(safeColor(config.ticketPanel.color, '#343a46'));

  if (isDirectImageUrl(config.ticketPanel.image)) {
    embed.setImage(config.ticketPanel.image);
  }

  const options = Object.entries(config.ticketCategories).map(([key, cat]) => ({
    label: cat.label,
    description: cat.description,
    value: key,
    emoji: cat.emoji
  }));

  const menu = new StringSelectMenuBuilder()
    .setCustomId('ticket_select')
    .setPlaceholder(config.ticketPanel.placeholder || 'اختر نوع التذكرة...')
    .addOptions(options);

  const row = new ActionRowBuilder().addComponents(menu);
  return { embeds: [embed], components: [row] };
}

// التفاعل مع أوامر السلاش، السلكت منيو، والأزرار
client.on('interactionCreate', async (interaction) => {
  try {
    // 1) أوامر السلاش
    if (interaction.isChatInputCommand()) {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
        return interaction.reply({ content: '❌ هذا الأمر للإدارة فقط.', ephemeral: true });
      }

      if (interaction.commandName === 'setup-info') {
        await interaction.channel.send(buildInfoPanel());
        return interaction.reply({ content: '✅ تم إرسال بانل الخريطة والقوانين.', ephemeral: true });
      }

      if (interaction.commandName === 'setup-ticket') {
        await interaction.channel.send(buildTicketPanel());
        return interaction.reply({ content: '✅ تم إرسال بانل التذاكر.', ephemeral: true });
      }
    }

    // 2) القوائم المنسدلة (Select Menu)
    if (interaction.isStringSelectMenu()) {
      // قائمة الخريطة والقوانين
      if (interaction.customId === 'info_select') {
        const choice = interaction.values[0];
        const embed = new EmbedBuilder().setColor(safeColor(config.infoPanel.color, '#2b2d31'));

        if (choice === 'map') {
          embed.setTitle(config.infoPanel.mapTitle).setDescription(config.infoPanel.mapText);
        } else if (choice === 'rules') {
          embed.setTitle(config.infoPanel.rulesTitle).setDescription(config.infoPanel.rulesText);
        }

        if (isDirectImageUrl(config.infoPanel.image)) {
          embed.setImage(config.infoPanel.image);
        }

        return interaction.reply({ embeds: [embed], ephemeral: true });
      }

      // قائمة فتح التذاكر
      if (interaction.customId === 'ticket_select') {
        const selectedKey = interaction.values[0];
        const cat = config.ticketCategories[selectedKey];
        if (!cat) return;

        const isValidCategoryId = /^\d{17,20}$/.test(cat.categoryId || '');
        const isValidStaffRoleId = /^\d{17,20}$/.test(cat.staffRoleId || '');

        const safeName =
          `${selectedKey}-${interaction.user.username}`
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, '')
            .slice(0, 90) || `ticket-${interaction.user.id.slice(-4)}`;

        const existing = interaction.guild.channels.cache.find(
          (c) => c.name === safeName && (!isValidCategoryId || c.parentId === cat.categoryId)
        );
        if (existing) {
          return interaction.reply({
            content: `⚠️ لديك تذكرة مفتوحة بالفعل: ${existing}`,
            ephemeral: true
          });
        }

        const permissionOverwrites = [
          {
            id: interaction.guild.id,
            deny: [PermissionsBitField.Flags.ViewChannel]
          },
          {
            id: interaction.user.id,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
              PermissionsBitField.Flags.AttachFiles,
              PermissionsBitField.Flags.ReadMessageHistory
            ]
          }
        ];

        if (isValidStaffRoleId) {
          permissionOverwrites.push({
            id: cat.staffRoleId,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
              PermissionsBitField.Flags.AttachFiles,
              PermissionsBitField.Flags.ReadMessageHistory
            ]
          });
        }

        const channel = await interaction.guild.channels.create({
          name: safeName,
          type: ChannelType.GuildText,
          parent: isValidCategoryId ? cat.categoryId : null,
          permissionOverwrites
        });

        const ticketEmbed = new EmbedBuilder()
          .setTitle(`${cat.emoji || '🎟️'} ${cat.label}`)
          .setDescription(cat.welcomeMessage)
          .setColor(safeColor(cat.color, '#343a46'))
          .setFooter({ text: `فتحها: ${interaction.user.tag}` });

        if (isDirectImageUrl(cat.image)) {
          ticketEmbed.setImage(cat.image);
        }

        const closeRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId('close_ticket')
            .setLabel('إغلاق التذكرة')
            .setEmoji('🔒')
            .setStyle(ButtonStyle.Danger)
        );

        await channel.send({
          content: `${interaction.user}${isValidStaffRoleId ? ` <@&${cat.staffRoleId}>` : ''}`,
          embeds: [ticketEmbed],
          components: [closeRow]
        });

        return interaction.reply({
          content: `✅ تم إنشاء تذكرتك بنجاح: ${channel}`,
          ephemeral: true
        });
      }
    }

    // 3) زر إغلاق التذكرة
    if (interaction.isButton() && interaction.customId === 'close_ticket') {
      await interaction.reply('🔒 سيتم إغلاق التذكرة خلال 5 ثوانٍ...');
      setTimeout(() => {
        interaction.channel.delete().catch(() => {});
      }, 5000);
    }
  } catch (err) {
    console.error('❌ Interaction Error:', err);
    if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
      interaction.reply({ content: '❌ حدث خطأ أثناء تنفيذ الأمر.', ephemeral: true }).catch(() => {});
    }
  }
});

client.login(process.env.TOKEN).catch((err) => {
  console.error('❌ فشل تسجيل الدخول (تأكد من TOKEN):', err);
});
