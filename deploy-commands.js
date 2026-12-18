require("dotenv").config();
const { REST, Routes, SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");

const commands = [
  new SlashCommandBuilder()
    .setName("ticket-setup").setDescription("إنشاء لوحة التكت")
    .addChannelOption(o => o.setName("channel").setDescription("الروم الذي ستظهر فيه اللوحة").addChannelTypes(ChannelType.GuildText).setRequired(true))
    .addStringOption(o => o.setName("title").setDescription("عنوان اللوحة").setMaxLength(200))
    .addStringOption(o => o.setName("description").setDescription("وصف اللوحة").setMaxLength(1000))
    .addRoleOption(o => o.setName("support-role").setDescription("رتبة فريق الدعم").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  new SlashCommandBuilder()
    .setName("ticket-add").setDescription("إضافة عضو إلى التكت الحالي")
    .addUserOption(o => o.setName("user").setDescription("العضو").setRequired(true)),
  new SlashCommandBuilder()
    .setName("ticket-remove").setDescription("إزالة عضو من التكت الحالي")
    .addUserOption(o => o.setName("user").setDescription("العضو").setRequired(true)),
  new SlashCommandBuilder().setName("ticket-close").setDescription("إغلاق التكت الحالي"),
  new SlashCommandBuilder()
    .setName("welcome-setup").setDescription("إعداد نظام الترحيب")
    .addChannelOption(o => o.setName("channel").setDescription("روم الترحيب").addChannelTypes(ChannelType.GuildText).setRequired(true))
    .addStringOption(o => o.setName("message").setDescription("استخدم {user} و {server} و {count}").setMaxLength(1800).setRequired(true))
    .addStringOption(o => o.setName("image").setDescription("رابط صورة الترحيب (اختياري)").setMaxLength(500))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder().setName("welcome-test").setDescription("تجربة رسالة الترحيب")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  new SlashCommandBuilder().setName("embed-create").setDescription("إنشاء وإرسال إيمبد")
    .addChannelOption(o => o.setName("channel").setDescription("الروم المستهدف").addChannelTypes(ChannelType.GuildText).setRequired(true))
    .addStringOption(o => o.setName("title").setDescription("عنوان الإيمبد").setMaxLength(256).setRequired(true))
    .addStringOption(o => o.setName("description").setDescription("وصف الإيمبد").setMaxLength(4000).setRequired(true))
    .addStringOption(o => o.setName("color").setDescription("لون HEX مثل #5865F2").setMaxLength(7))
    .addStringOption(o => o.setName("image").setDescription("رابط الصورة").setMaxLength(500))
    .addStringOption(o => o.setName("thumbnail").setDescription("رابط الصورة المصغرة").setMaxLength(500))
    .addStringOption(o => o.setName("footer").setDescription("النص السفلي").setMaxLength(2048))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
].map(c => c.toJSON());

async function main() {
  const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;
  if (!DISCORD_TOKEN || !CLIENT_ID) throw new Error("أكمل DISCORD_TOKEN و CLIENT_ID في ملف .env");
  const rest = new REST({ version: "10" }).setToken(DISCORD_TOKEN);
  if (GUILD_ID) {
    await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
    console.log("تم تسجيل أوامر السيرفر بنجاح.");
  } else {
    await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
    console.log("تم تسجيل الأوامر العامة. قد يستغرق ظهورها بعض الوقت.");
  }
}
main().catch(console.error);
