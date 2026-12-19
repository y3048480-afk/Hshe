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

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

// تسجيل أوامر السلاش عند التشغيل
client.once('ready', async () => {
  console.log(`✅ Logged in as ${client.user.tag}`);

  const commands = [
    new SlashCommandBuilder()
      .setName('setup-info')
      .setDescription('إرسال بانل الخريطة والقوانين'),
    new SlashCommandBuilder()
      .setName('setup-ticket')
      .setDescription('إرسال بانل التذاكر الاحترافي')
  ].map((cmd) => cmd.toJSON());

  const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);
  await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: commands });
});

function buildInfoPanel() {
  const embed = new EmbedBuilder()
    .setTitle(config.infoPanel.mapTitle)
    .setDescription(config.infoPanel.mapText)
    .setColor(config.infoPanel.color);

  if (config.infoPanel.image) {
    embed.setImage(config.infoPanel.image);
  }

  const menu = new StringSelectMenuBuilder()
    .setCustomId('info_select')
    .setPlaceholder(config.infoPanel.placeholder)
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

function buildTicketPanel() {
  const embed = new EmbedBuilder()
    .setTitle(config.ticketPanel.title)
    .setDescription(config.ticketPanel.description)
    .setColor(config.ticketPanel.color);

  if (config.ticketPanel.image) {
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
    .setPlaceholder(config.ticketPanel.placeholder)
    .addOptions(options);

  const row = new ActionRowBuilder().addComponents(menu);
  return { embeds: [embed], components: [row] };
}

// أوامر البريفكس السريعة (اختياري)
client.on('messageCreate', async (message) => {
  if (message.author.bot || !message.guild) return;
  if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) return;

  if (message.content === `${config.prefix}setup-info`) {
    await message.channel.send(buildInfoPanel());
  } else if (message.content === `${config.prefix}setup-ticket`) {
    await message.channel.send(buildTicketPanel());
  }
});

// التفاعل مع السلاش، السلكت منيو، والأزرار
client.on('interactionCreate', async (interaction) => {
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

  if (interaction.isStringSelectMenu()) {
    // قائمة الخريطة والقوانين
    if (interaction.customId === 'info_select') {
      const choice = interaction.values[0];
      const embed = new EmbedBuilder().setColor(config.infoPanel.color);

      if (choice === 'map') {
        embed.setTitle(config.infoPanel.mapTitle).setDescription(config.infoPanel.mapText);
      } else if (choice === 'rules') {
        embed.setTitle(config.infoPanel.rulesTitle).setDescription(config.infoPanel.rulesText);
      }

      if (config.infoPanel.image) {
        embed.setImage(config.infoPanel.image);
      }

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    // قائمة فتح التذاكر
    if (interaction.customId === 'ticket_select') {
      const selectedKey = interaction.values[0];
      const cat = config.ticketCategories[selectedKey];
      if (!cat) return;

      // منع فتح أكثر من تذكرة بنفس الاسم للمستخدم (اختياري)
      const safeName = `${selectedKey}-${interaction.user.username}`
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '')
        .slice(0, 90);

      const existing = interaction.guild.channels.cache.find(
        (c) => c.name === safeName && c.parentId === cat.categoryId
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

      if (cat.staffRoleId && cat.staffRoleId !== 'ROLE_ID_SUPPORT') {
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
        parent: cat.categoryId !== 'CATEGORY_ID_SUPPORT' ? cat.categoryId : null,
        permissionOverwrites
      });

      const ticketEmbed = new EmbedBuilder()
        .setTitle(`${cat.emoji} ${cat.label}`)
        .setDescription(cat.welcomeMessage)
        .setColor(cat.color)
        .setFooter({ text: `فتحها: ${interaction.user.tag}` });

      if (cat.image) {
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
        content: `${interaction.user}${cat.staffRoleId ? ` <@&${cat.staffRoleId}>` : ''}`,
        embeds: [ticketEmbed],
        components: [closeRow]
      });

      return interaction.reply({
        content: `✅ تم إنشاء تذكرتك بنجاح: ${channel}`,
        ephemeral: true
      });
    }
  }

  // زر إغلاق التذكرة
  if (interaction.isButton() && interaction.customId === 'close_ticket') {
    await interaction.reply('🔒 سيتم إغلاق التذكرة خلال 5 ثوانٍ...');
    setTimeout(() => {
      interaction.channel.delete().catch(() => {});
    }, 5000);
  }
});

client.login(process.env.TOKEN);
