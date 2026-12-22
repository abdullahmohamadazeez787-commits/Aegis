import type { BotTemplate, HostPlan, RegionOption, StoreItem } from '../types/cloud';

export const REGIONS: RegionOption[] = [
  { id: 'bgw-1', nameAr: 'بغداد — العقدة الرئيسية (BGW-1)', nameEn: 'Baghdad Core (BGW-1)', pingEstimate: '12 ms' },
  { id: 'fra-1', nameAr: 'فرانكفورت — أوروبا (FRA-1)', nameEn: 'Frankfurt Europe (FRA-1)', pingEstimate: '46 ms' },
  { id: 'dxb-1', nameAr: 'دبي — الخليج (DXB-1)', nameEn: 'Dubai Gulf (DXB-1)', pingEstimate: '24 ms' },
  { id: 'ist-1', nameAr: 'إسطنبول — المتوسط (IST-1)', nameEn: 'Istanbul Edge (IST-1)', pingEstimate: '34 ms' },
];

export const HOST_PLANS: HostPlan[] = [
  {
    id: 'free-bot-starter',
    category: 'free',
    nameAr: 'باقة البوت والمواقع المجانية',
    nameEn: 'Free Bot & Web Starter',
    cpu: '1 vCPU Shared',
    ramGb: 1,
    storageGb: 5,
    bandwidth: '250 GB',
    ddos: 'Standard L4/L7',
    priceMonthly: 0,
    isFree: true,
    featuresAr: ['استضافة مواقع HTML/JS حية 24/7', 'تشغيل Node.js 22 بدون إطفاء', 'تجديد وتمديد مجاني فوري'],
    featuresEn: ['Live static HTML/JS hosting 24/7', 'Always-on Node.js 22 runtime', 'Free instant renewal'],
  },
  {
    id: 'free-mc-pocket',
    category: 'free',
    nameAr: 'ماينكرافت أصدقاء مجاني',
    nameEn: 'Free Micro Game Node',
    cpu: '1.5 vCPU Ryzen',
    ramGb: 2,
    storageGb: 8,
    bandwidth: '350 GB',
    ddos: 'Standard L4/L7',
    priceMonthly: 0,
    isFree: true,
    featuresAr: ['يدعم PaperMC / Bedrock', 'حتى 12 لاعب متزامن', 'حماية ضد الهجمات'],
    featuresEn: ['PaperMC / Bedrock ready', 'Up to 12 concurrent players', 'Included DDoS filter'],
  },
  {
    id: 'bot-pro-1',
    category: 'bot-host',
    nameAr: 'استضافة بوتات Core',
    nameEn: 'Bot Host Core',
    cpu: '2 vCPU Ryzen 9',
    ramGb: 2,
    storageGb: 15,
    bandwidth: 'Unlimited',
    ddos: '1.2 Tbps Anycast',
    priceMonthly: 2.0,
    featuresAr: ['تشغيل 24/7 بدون انقطاع', 'دعم Discord.js / Pycord / Go', 'نسخ احتياطي يومي تلقائي'],
    featuresEn: ['24/7 always-on uptime', 'Discord.js / Pycord / Go', 'Automated daily backups'],
  },
  {
    id: 'bot-pro-2',
    category: 'bot-host',
    nameAr: 'استضافة بوتات Cluster',
    nameEn: 'Bot Host Cluster',
    cpu: '4 vCPU Ryzen 9',
    ramGb: 6,
    storageGb: 40,
    bandwidth: 'Unlimited',
    ddos: '1.2 Tbps Anycast',
    priceMonthly: 5.0,
    featuresAr: ['مثالي لبوتات الميوزك والأنظمة الضخمة', 'أقراص NVMe Gen4', 'أولوية استجابة شبكة'],
    featuresEn: ['Built for music & large shards', 'NVMe Gen4 storage', 'Priority network routing'],
  },
  {
    id: 'game-mc-emerald',
    category: 'game',
    nameAr: 'خادم ألعاب Emerald',
    nameEn: 'Game Server Emerald',
    cpu: '4 vCPU 5.4GHz',
    ramGb: 8,
    storageGb: 50,
    bandwidth: 'Unlimited',
    ddos: 'Game-Aware L7',
    priceMonthly: 9.0,
    featuresAr: ['Minecraft / FiveM / Rust / ARK', 'تثبيت المودات بنقرة واحدة', 'منفذ مخصص وSubdomain مجاني'],
    featuresEn: ['Minecraft / FiveM / Rust / ARK', 'One-click modpack installer', 'Dedicated port & free subdomain'],
  },
  {
    id: 'game-mc-titan',
    category: 'game',
    nameAr: 'خادم ألعاب Titan',
    nameEn: 'Game Server Titan',
    cpu: '6 vCPU 5.7GHz',
    ramGb: 16,
    storageGb: 100,
    bandwidth: 'Unlimited',
    ddos: 'Game-Aware L7',
    priceMonthly: 16.0,
    featuresAr: ['أداء نواة مفردة فائق للـ TPS الثابت', 'قواعد بيانات MySQL وRedis مجانية', 'دعم فني مخصص للألعاب'],
    featuresEn: ['High single-thread TPS lock', 'Included MySQL & Redis', 'Priority game engineer support'],
  },
  {
    id: 'vps-baghdad-1',
    category: 'vps',
    nameAr: 'سيرفر VPS Cloud S1',
    nameEn: 'Cloud VPS S1',
    cpu: '2 vCPU EPYC',
    ramGb: 4,
    storageGb: 60,
    bandwidth: '4 TB',
    ddos: '1.2 Tbps Anycast',
    priceMonthly: 6.0,
    featuresAr: ['صلاحيات Root كاملة (Ubuntu / Debian)', 'عنوان IPv4 مستقل', 'تفعيل فوري خلال ثوانٍ'],
    featuresEn: ['Full root access (Ubuntu / Debian)', 'Dedicated IPv4 address', 'Instant automated provisioning'],
  },
  {
    id: 'vps-baghdad-2',
    category: 'vps',
    nameAr: 'سيرفر VPS Cloud M2',
    nameEn: 'Cloud VPS M2',
    cpu: '4 vCPU EPYC',
    ramGb: 8,
    storageGb: 120,
    bandwidth: '8 TB',
    ddos: '1.2 Tbps Anycast',
    priceMonthly: 12.0,
    featuresAr: ['معمارية KVM معزولة بالكامل', 'لقطات استعادة Snapshot فورية', 'شبكة 10 Gbps'],
    featuresEn: ['Dedicated KVM virtualization', 'Instant disk snapshots', '10 Gbps network uplink'],
  },
  {
    id: 'web-pro-cloud',
    category: 'web',
    nameAr: 'استضافة مواقع وتطبيقات',
    nameEn: 'Cloud Web & API',
    cpu: '2 vCPU',
    ramGb: 4,
    storageGb: 40,
    bandwidth: 'Unlimited',
    ddos: 'WAF + SSL',
    priceMonthly: 4.0,
    featuresAr: ['شهادات SSL تلقائية', 'مدير ملفات ومعاينة موقع مباشرة', 'حماية WAF مدمجة'],
    featuresEn: ['Auto TLS/SSL certificates', 'Built-in file editor & live web URL', 'Managed edge WAF'],
  },
];

export const BOT_TEMPLATES: BotTemplate[] = [
  {
    id: 'discord-system-pro',
    platform: 'discord',
    categoryKey: 'System',
    nameAr: 'بوت سيستم وإدارة شامل (185+ أمر)',
    nameEn: 'AEGIS System Pro (185+ Commands)',
    descriptionAr: 'مجاني للأعضاء · أكثر من 185 أمر سيستم حقيقي 24/7: إدارة، برودكاست للجميع والأونلاين والرتب، جيفاوي، حماية السيرفر، رتب، غرف، وسجلات.',
    descriptionEn: 'Free starter · 185+ genuine 24/7 system commands: moderation, all/online/role broadcast, giveaways, server protection, roles, channels, and logs.',
    priceMonthly: 0,
    defaultPrefix: '!',
    modules: ['Moderation', 'Broadcast', 'Giveaways', 'Protection', 'AutoRole', 'Logs'],
  },
  {
    id: 'discord-tickets-v2',
    platform: 'discord',
    categoryKey: 'Tickets',
    nameAr: 'بوت تذاكر احترافي وخاص بالرتب',
    nameEn: 'Private Tickets & Staff Suite',
    descriptionAr: 'غرف تذاكر مخفية تماماً محد يشوفها إلا صاحب التذكرة ورتبة الأدمن، لوق متكامل، تحكم كامل من الموقع بالأزرار والسلكت منيو والألوان.',
    descriptionEn: 'Strictly private ticket rooms visible only to opener and configured admin roles, full transcripts & logs, button/select/normal panel designer.',
    priceMonthly: 0,
    defaultPrefix: '/',
    modules: ['PrivatePerms', 'TicketLogs', 'ButtonAndSelect', 'AdminRoles', 'Transcripts'],
  },
  {
    id: 'discord-ai-pro',
    platform: 'discord',
    categoryKey: 'AI',
    nameAr: 'بوت ذكاء اصطناعي مفتوح (دردشة + صور)',
    nameEn: 'Open AI Chat & Image Bot',
    descriptionAr: 'مجاني للأعضاء · ذكاء اصطناعي مفتوح يرد تلقائياً على المنشن والرسائل والغرف المحددة مع ذاكرة حوار، ويصنع صوراً احترافية مباشرة داخل دسكورد والموقع.',
    descriptionEn: 'Free · Open conversational AI bot: replies intelligently to mentions, replies, and configured rooms with context memory, and generates images directly in Discord & Web.',
    priceMonthly: 0,
    defaultPrefix: '!',
    modules: ['AIChat', 'ImageGen', 'MentionReply', 'ChannelAutoReply', 'MemoryContext'],
  },
  {
    id: 'discord-music-hd',
    platform: 'discord',
    categoryKey: 'Music',
    nameAr: 'بوت ميوزك Luna & SoundCloud 24/7',
    nameEn: 'AEGIS Music & SoundCloud Bot',
    descriptionAr: 'مجاني للأعضاء · يبحث بالاسم أو سطر من الأغنية أو الروابط، يصعد الفويس فوراً بـ !p ويشغل الصوت في دسكورد والموقع بدون تقطيع.',
    descriptionEn: 'Free · Play by title, lyric snippet, or SoundCloud/YouTube/Spotify URL in Discord Voice & Web nonstop.',
    priceMonthly: 0,
    defaultPrefix: '!',
    modules: ['SoundCloudEngine', 'AudioEngine', 'QueueManager', 'Filters', 'ButtonControls'],
  },
  {
    id: 'discord-shop-auto',
    platform: 'discord',
    categoryKey: 'Shop',
    nameAr: 'بوت متجر وبيع تلقائي',
    nameEn: 'Automated Storefront Bot',
    descriptionAr: 'مجاني للأعضاء · بيع الرتب والحسابات تلقائياً مع نظام تحويل رصيد وإيصالات فورية في الخاص.',
    descriptionEn: 'Free · Automated role/product delivery, credit transfers, stock vault, and DM receipts.',
    priceMonthly: 0,
    defaultPrefix: '$',
    modules: ['Catalog', 'AutoDelivery', 'CreditTransfer', 'TaxGuard', 'Receipts'],
  },
  {
    id: 'discord-games-hub',
    platform: 'discord',
    categoryKey: 'Games',
    nameAr: 'بوت ألعاب وتفاعل (حصري للألعاب)',
    nameEn: 'Community Games & Economy Hub',
    descriptionAr: 'مجاني للأعضاء · البوت الحصري لجميع الألعاب الجماعية: XO، بلاك جاك، روليت، سلوتس، كت تويت، أسئلة ثقافية، حساب، تحدي الكلمات، صراحة وجرأة، ونظام نقاط وتوب.',
    descriptionEn: 'Free starter · All interactive Discord games (XO, Blackjack, Roulette, Slots, Kut, Quiz, Fast Math, Truth/Dare, XP & Leaderboard).',
    priceMonthly: 0,
    defaultPrefix: '?',
    modules: ['XPSystem', 'Roulette', 'Trivia', 'KutGames', 'DailyRewards'],
  },
  {
    id: 'telegram-support-bot',
    platform: 'telegram',
    categoryKey: 'Telegram',
    nameAr: 'بوت تيليجرام إدارة ومتجر',
    nameEn: 'Telegram Commerce & Support',
    descriptionAr: 'إدارة المجموعات والقنوات 24/7، ردود تلقائية، استلام طلبات العملاء، وإشعارات فورية.',
    descriptionEn: 'Group protection, automated customer intake, inline keyboards, and admin forwarding.',
    priceMonthly: 0,
    defaultPrefix: '/',
    modules: ['InlineMenu', 'GroupGuard', 'Broadcast', 'OrderIntake'],
  },
  {
    id: 'discord-quests-owner',
    platform: 'discord',
    categoryKey: 'Owner',
    nameAr: 'بوت كويستات وشارات دسكورد (خاص بالأونر)',
    nameEn: 'Owner Discord Quests & Badge Bot',
    descriptionAr: 'بوت حصري بلوحة الأونر: تنبيهات نزول الكويستات الجديدة، إعلان إكمال الأعضاء للمهام في الروم، أوامر !badge وإكمال كويستات الحساب بالتوكن.',
    descriptionEn: 'Owner-exclusive Quests Bot: new quest drop alerts, completion channel announcements, !badge commands, and token quest completion.',
    priceMonthly: 0,
    defaultPrefix: '!',
    modules: ['QuestDrops', 'CompletionLogs', 'BadgeCommands', 'TokenQuestRunner'],
    ownerOnly: true,
  },
  {
    id: 'discord-maker-owner',
    platform: 'discord',
    categoryKey: 'Owner',
    nameAr: 'بوت ميكر الشامل والخط التلقائي (خاص بالأونر)',
    nameEn: 'Owner All-In-One Bot Maker & Auto-Line',
    descriptionAr: 'بوت متكامل ومثقف وسريع حصري للأونر: جميع أوامر Slash (/)، برودكاست شامل، جيفاوي، إدارة وحماية كاملة، ترحيب، إمبد، وخط تلقائي بالرومات المحددة.',
    descriptionEn: 'Owner-exclusive All-in-One Slash Bot: full / slash suite, broadcasts, giveaways, moderation & protection, embeds, welcome, and automated channel divider line.',
    priceMonthly: 0,
    defaultPrefix: '/',
    modules: ['SlashCommands', 'AutoLine', 'Broadcast', 'Giveaways', 'Moderation', 'AntiNuke'],
    ownerOnly: true,
  },
  {
    id: 'discord-movie-owner',
    platform: 'discord',
    categoryKey: 'Owner',
    nameAr: 'بوت بث الأفلام والسينما (خاص بالأونر)',
    nameEn: 'Owner Real Movie & Cinema Bot',
    descriptionAr: 'بوت بث أفلام حقيقي للأونر: أمر /movie مع البحث بالاسم وعرض بوستر الفيلم وتفاصيله، قائمة تشغيل مثل الميوزك، رفع وخفض الصوت، ومشاهدة الفيديو حياً مع صوت بالفويس.',
    descriptionEn: 'Owner-exclusive Cinema Bot: /movie search with movie posters, music-style queue, volume control, live video player, and Discord voice streaming.',
    priceMonthly: 0,
    defaultPrefix: '/',
    modules: ['SlashMovie', 'PosterCards', 'LiveVideoPlayer', 'VoiceAudio', 'QueueVolume'],
    ownerOnly: true,
  },
  {
    id: 'discord-bank-pro',
    platform: 'discord',
    categoryKey: 'Economy',
    nameAr: 'بوت بنك واقتصاد عام (عملات واختصارات مخصصة)',
    nameEn: 'Public Bank & Economy Bot (Custom Currency)',
    descriptionAr: 'مجاني وسريع جداً · اختر اسم ورمز العملة واختصارات الأوامر العربية والإنجليزية، مع محفظة وبنك وراتب ويومي وتحويل ونهب وتوب منظم.',
    descriptionEn: 'Free & ultra-fast · Customize currency name/symbol and command shortcuts with wallet, bank, daily, salary, transfer, rob, and clean leaderboard.',
    priceMonthly: 0,
    defaultPrefix: '!',
    modules: ['CustomCurrency', 'CustomShortcuts', 'WalletAndBank', 'DailySalary', 'Leaderboard'],
  },
  {
    id: 'discord-streak-pro',
    platform: 'discord',
    categoryKey: 'Economy',
    nameAr: 'بوت ستريك وتفاعل يومي عام (مكافآت وتجميد)',
    nameEn: 'Public Streak & Rewards Bot',
    descriptionAr: 'مجاني وسريع جداً · عداد ستريك يومي وتلقائي للرسائل مع مكافآت بعملة تختارها واختصارات مخصصة وتجميد الستريك ولوحة متصدرين.',
    descriptionEn: 'Free & ultra-fast · Real daily and message streak tracker with custom reward currency, shortcuts, streak freeze, and clean top board.',
    priceMonthly: 0,
    defaultPrefix: '!',
    modules: ['DailyStreak', 'MessageStreak', 'CustomRewards', 'StreakFreeze', 'TopBoard'],
  },
  {
    id: 'discord-avatar-auto',
    platform: 'discord',
    categoryKey: 'Media',
    nameAr: 'بوت أفتار وبروفايلات (نشر تلقائي كل 5 دقائق)',
    nameEn: 'Avatar & Auto-Profile Bot (Every 5 Min)',
    descriptionAr: 'مجاني وسريع جداً · ينشر أفتارات وبانرات وبروفايلات متناسقة وماتشينق بأمر فوري أو تلقائياً كل 5 دقائق في الروم المحدد.',
    descriptionEn: 'Free & ultra-fast · Publishes curated avatars, banners, and matching profiles on command or automatically every 5 minutes.',
    priceMonthly: 0,
    defaultPrefix: '!',
    modules: ['Auto5Min', 'MatchingProfiles', 'AvatarAndBanner', 'CustomQueue', 'InstantPost'],
  },
];

export const STORE_ITEMS: StoreItem[] = [
  {
    id: 'store-landing-kit',
    category: 'web',
    nameAr: 'قالب صفحة هبوط سحابية فاخرة',
    nameEn: 'ايجيس Crimson Landing Kit',
    descAr: 'ملف HTML متكامل جاهز للنشر الفوري على استضافة AEGIS Host بتصميم شتوي قرمزي متجاوب.',
    descEn: 'Complete single-file responsive landing template ready to deploy onto AEGIS Host.',
    price: 0,
    version: '3.0.0',
    downloads: 1840,
    fileName: 'index.html',
    starterHtmlOrCode: `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>مشروعي على ايجيس</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0608;color:#f7eef0;font-family:sans-serif}
    .card{max-width:560px;padding:36px;border-radius:16px;background:#190d12;border:1px solid #341922;text-align:center}
    h1{margin:0 0 12px;font-size:28px}
    p{color:#b898a2;line-height:1.7}
    .btn{display:inline-block;margin-top:16px;padding:12px 24px;border-radius:10px;background:#dc2626;color:#fff;text-decoration:none;font-weight:700}
  </style>
</head>
<body>
  <div class="card">
    <h1>مرحباً بكم في موقعنا المستضاف على ايجيس</h1>
    <p>تم نشر هذه الصفحة بنجاح عبر AEGIS Host. يمكنك تعديل الملفات مباشرة من لوحة التحكم.</p>
    <a class="btn" href="#">استكشف الخدمات</a>
  </div>
</body>
</html>`,
  },
  {
    id: 'store-discord-slash',
    category: 'bot',
    nameAr: 'حزمة أوامر Slash المتقدمة (Node.js)',
    nameEn: 'Discord.js v14 Slash & Modal Pack',
    descAr: 'كود جاهز لبوت تذاكر وتقديم إداريين عبر الأزرار والنوافذ المنبثقة (Modals).',
    descEn: 'Production-ready Discord.js v14 ticket + staff application modal handler.',
    price: 2.0,
    version: '1.8.2',
    downloads: 920,
    fileName: 'slash-pack.js',
    starterHtmlOrCode: `// AEGIS Store - Discord.js v14 Modal & Ticket Handler
import { Client, GatewayIntentBits, Events, EmbedBuilder } from 'discord.js';
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages] });
client.once(Events.ClientReady, (c) => console.log('Ready as ' + c.user.tag));
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName === 'ping') {
    const embed = new EmbedBuilder().setTitle('ايجيس Bot').setDescription('Latency: ' + client.ws.ping + ' ms').setColor(0xdc2626);
    await interaction.reply({ embeds: [embed] });
  }
});
client.login(process.env.DISCORD_BOT_TOKEN);`,
  },
  {
    id: 'store-mc-survival',
    category: 'game',
    nameAr: 'إعدادات سيرفر Minecraft Survival متوازنة',
    nameEn: 'PaperMC Optimized Survival Setup',
    descAr: 'إعدادات Paper/Spigot مُحسّنة للأداء مع قائمة قوانين واقتصاد متوازن.',
    descEn: 'Tuned PaperMC configuration bundle for locked 20 TPS survival servers.',
    price: 2.0,
    version: '1.21.4',
    downloads: 615,
    fileName: 'server.properties',
    starterHtmlOrCode: `# AEGIS Store - Optimized PaperMC Properties
motd=\\u00A7cايجيس \\u00A77| \\u00A7fWinter Survival 1.21
difficulty=normal
max-players=60
view-distance=8
simulation-distance=6
online-mode=true
enable-query=true`,
  },
  {
    id: 'store-uptime-script',
    category: 'script',
    nameAr: 'سكربت مراقبة وتنبيهات Webhook',
    nameEn: 'Node Health Monitor & Webhook Alert',
    descAr: 'سكربت Node.js خفيف يفحص استجابة مواقعك ويرسل تنبيهاً فورياً إلى Discord Webhook.',
    descEn: 'Lightweight Node.js uptime probe with instant Discord Webhook alerting.',
    price: 0,
    version: '1.2.0',
    downloads: 1310,
    fileName: 'monitor.mjs',
    starterHtmlOrCode: `// AEGIS Store - Health Monitor
const TARGET = process.env.TARGET_URL || 'https://example.com';
const WEBHOOK = process.env.WEBHOOK_URL;
async function check() {
  const start = Date.now();
  const res = await fetch(TARGET);
  console.log(TARGET, res.status, (Date.now() - start) + 'ms');
  if (!res.ok && WEBHOOK) {
    await fetch(WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: 'Alert: ' + TARGET + ' returned ' + res.status }) });
  }
}
check();`,
  },
];
