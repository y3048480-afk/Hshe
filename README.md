# MS2 Support Bot

بوت Discord مستقل يجمع:
- نظام تكت مع قائمة اختيار، استلام، إضافة/إزالة أعضاء وإغلاق.
- نظام ترحيب برسالة وصورة اختيارية.
- إنشاء وإرسال إيمبد مخصص.

## المتطلبات
- Node.js 18.18 أو أحدث.
- تطبيق بوت من Discord Developer Portal.

## التثبيت
1. فك ضغط المشروع.
2. انسخ `.env.example` وسمّ النسخة `.env`.
3. ضع `DISCORD_TOKEN` و`CLIENT_ID` و`GUILD_ID` في `.env`.
4. فعّل **Server Members Intent** من صفحة Bot في Developer Portal.
5. ادعُ البوت إلى السيرفر مع صلاحيات View Channels, Send Messages, Embed Links, Manage Channels, Read Message History، وصلاحية Manage Roles إذا احتجتها.
6. افتح الطرفية داخل مجلد المشروع وشغّل:

```bash
npm install
npm run deploy
npm start
```

## الأوامر
- `/ticket-setup channel support-role [title] [description]`
- `/ticket-add user`
- `/ticket-remove user`
- `/ticket-close`
- `/welcome-setup channel message [image]`
- `/welcome-test`
- `/embed-create channel title description [color] [image] [thumbnail] [footer]`

في رسالة الترحيب يمكنك استخدام:
- `{user}` لمنشن العضو.
- `{server}` لاسم السيرفر.
- `{count}` لعدد الأعضاء.

## ملاحظات
- اترك `GUILD_ID` موجوداً لتسجيل الأوامر فوراً في سيرفر الاختبار. احذف قيمته أو اتركه فارغاً لتسجيل الأوامر عالمياً (قد يتأخر ظهورها).
- لا ترفع ملف `.env` إلى GitHub ولا تشارك توكن البوت مع أي شخص.
- ملفات البيانات تنشأ تلقائياً داخل `data/`.
- يجب أن يمتلك البوت صلاحية Manage Channels حتى ينشئ ويحذف قنوات التكت.
- هذه نسخة أساسية عملية؛ لا تتضمن نسخ محادثات التكت أو سجل تدقيق خارجي.
