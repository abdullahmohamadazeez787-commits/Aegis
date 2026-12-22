# ايجيس

## التشغيل محلياً

1. ثبّت المتطلبات:
```bash
npm install
```

2. أنشئ ملف `.env` انطلاقاً من `.env.example` وأضف متغيرات البيئة المطلوبة (مثل `DISCORD_CLIENT_ID` و`DISCORD_CLIENT_SECRET` و`SESSION_SECRET` إن لزم).

3. شغّل المشروع في وضع التطوير:
```bash
npm run dev
```
سيعمل الموقع على: `http://localhost:3000`

4. للبناء والتشغيل الإنتاجي:
```bash
npm run build
npm start
```
