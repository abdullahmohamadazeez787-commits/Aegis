import dns from 'node:dns/promises';
import net from 'node:net';
import { discordRateLimitedFetch, resolveAndValidateDiscordToken } from './discordServices.ts';
import {
  EMOJI_PACK_CATALOG,
  buildEmojiZipBuffer,
  renderEmojiPngBuffer,
} from './discordEmojiSvgPng.ts';

const DISCORD_API_BASE = 'https://discord.com/api/v10';

export interface DecodedBadgeInfo {
  id: string;
  nameAr: string;
  nameEn: string;
  bit: number;
  unlocked: boolean;
  emoji: string;
  howToGetAr: string;
  howToGetEn: string;
}

const DISCORD_BADGE_FLAGS: Array<Omit<DecodedBadgeInfo, 'unlocked'>> = [
  {
    id: 'hypesquad_bravery',
    nameAr: 'HypeSquad Bravery (الشجاعة)',
    nameEn: 'HypeSquad Bravery',
    bit: 1 << 6,
    emoji: '🟣',
    howToGetAr: 'تُمنح وتُغيّر مباشرة بضغطة زر من هذه الأداة',
    howToGetEn: 'Switchable instantly from this tool',
  },
  {
    id: 'hypesquad_brilliance',
    nameAr: 'HypeSquad Brilliance (التألق)',
    nameEn: 'HypeSquad Brilliance',
    bit: 1 << 7,
    emoji: '🔴',
    howToGetAr: 'تُمنح وتُغيّر مباشرة بضغطة زر من هذه الأداة',
    howToGetEn: 'Switchable instantly from this tool',
  },
  {
    id: 'hypesquad_balance',
    nameAr: 'HypeSquad Balance (التوازن)',
    nameEn: 'HypeSquad Balance',
    bit: 1 << 8,
    emoji: '🟢',
    howToGetAr: 'تُمنح وتُغيّر مباشرة من هذه الأداة',
    howToGetEn: 'Switchable instantly from this tool',
  },
  {
    id: 'active_developer',
    nameAr: 'المطور النشط (Active Developer)',
    nameEn: 'Active Developer',
    bit: 1 << 22,
    emoji: '💻',
    howToGetAr: 'بتشغيل أمر Slash واحد في أي بوت تملكه من صانع البوتات والتقديم عبر Discord Active Developer Portal',
    howToGetEn: 'Run 1 Slash command on your own Discord bot and claim on Discord Developer Portal',
  },
  {
    id: 'early_supporter',
    nameAr: 'الداعم المبكر (Early Supporter)',
    nameEn: 'Early Supporter',
    bit: 1 << 9,
    emoji: '💎',
    howToGetAr: 'شارة تاريخية تمنحها دسكورد للحسابات الداعمة قبل 2018',
    howToGetEn: 'Legacy badge granted by Discord',
  },
  {
    id: 'verified_developer',
    nameAr: 'مطور بوتات موثق',
    nameEn: 'Early Verified Bot Developer',
    bit: 1 << 17,
    emoji: '🛠️',
    howToGetAr: 'تمنحها دسكورد لمطوري البوتات الموثقين قديماً',
    howToGetEn: 'Granted by Discord to early verified bot developers',
  },
  {
    id: 'bug_hunter_1',
    nameAr: 'صائد ثغرات (المستوى 1)',
    nameEn: 'Discord Bug Hunter Lv.1',
    bit: 1 << 3,
    emoji: '🐛',
    howToGetAr: 'تُمنح عند الإبلاغ المؤكد عبر برنامج Discord Bug Testers',
    howToGetEn: 'Granted via Discord Testers bug reports',
  },
  {
    id: 'bug_hunter_2',
    nameAr: 'صائد ثغرات ذهبي (المستوى 2)',
    nameEn: 'Discord Bug Hunter Lv.2',
    bit: 1 << 14,
    emoji: '🏆',
    howToGetAr: 'تُمنح لأعلى مستويات صائدي الثغرات لدى Discord',
    howToGetEn: 'Granted by Discord Bug Testers program',
  },
  {
    id: 'hypesquad_events',
    nameAr: 'منظم فعاليات HypeSquad',
    nameEn: 'HypeSquad Events',
    bit: 1 << 2,
    emoji: '🎪',
    howToGetAr: 'برنامج فعاليات HypeSquad الرسمي من Discord',
    howToGetEn: 'Official Discord HypeSquad Events',
  },
  {
    id: 'certified_mod',
    nameAr: 'مشرف معتمد (Moderator Alumni)',
    nameEn: 'Moderator Programs Alumni',
    bit: 1 << 18,
    emoji: '🛡️',
    howToGetAr: 'تمنحها دسكورد لخريجي برامج الإشراف المعتمدة',
    howToGetEn: 'Discord Moderator program badge',
  },
  {
    id: 'partner',
    nameAr: 'شريك دسكورد (Partner)',
    nameEn: 'Partnered Server Owner',
    bit: 1 << 1,
    emoji: '♾️',
    howToGetAr: 'شارة رسمية خاصة بشركاء Discord فقط',
    howToGetEn: 'Official Discord Partner badge',
  },
  {
    id: 'staff',
    nameAr: 'موظف دسكورد (Staff)',
    nameEn: 'Discord Employee',
    bit: 1 << 0,
    emoji: '⚡',
    howToGetAr: 'خاصة بموظفي شركة Discord',
    howToGetEn: 'Official Discord Staff badge',
  },
];

export function decodeDiscordFlags(flagsValue: number): DecodedBadgeInfo[] {
  const safe = Number.isFinite(flagsValue) ? Math.max(0, Math.floor(flagsValue)) : 0;
  return DISCORD_BADGE_FLAGS.map((b) => ({
    ...b,
    unlocked: (safe & b.bit) !== 0,
  }));
}

export async function inspectDiscordAccountBadges(rawToken: string): Promise<{
  ok: boolean;
  error?: string;
  account?: {
    id: string;
    username: string;
    globalName?: string;
    avatarUrl?: string;
    flags: number;
    premiumType: number;
    nitroLabel: string;
    isBot: boolean;
  };
  badges?: DecodedBadgeInfo[];
}> {
  const validated = await resolveAndValidateDiscordToken(rawToken, 'auto');
  if (!validated.ok || !validated.authHeader) {
    return { ok: false, error: validated.error || 'تعذر التحقق من التوكن.' };
  }
  const meRes = await discordRateLimitedFetch('/users/@me', validated.authHeader);
  if (!meRes.ok || !meRes.data || typeof meRes.data !== 'object') {
    return { ok: false, error: 'تعذر جلب بيانات الشارات من Discord.' };
  }
  const u = meRes.data as {
    id: string;
    username: string;
    global_name?: string;
    avatar?: string;
    public_flags?: number;
    flags?: number;
    premium_type?: number;
    bot?: boolean;
  };
  const flags = Number(u.flags ?? u.public_flags ?? 0);
  const prem = Number(u.premium_type ?? 0);
  const nitroLabel =
    prem === 2
      ? 'Nitro Full'
      : prem === 3
        ? 'Nitro Basic'
        : prem === 1
          ? 'Nitro Classic'
          : 'None';

  return {
    ok: true,
    account: {
      id: u.id,
      username: u.username,
      globalName: u.global_name || undefined,
      avatarUrl: u.avatar
        ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=256`
        : undefined,
      flags,
      premiumType: prem,
      nitroLabel,
      isBot: Boolean(u.bot),
    },
    badges: decodeDiscordFlags(flags),
  };
}

export async function updateDiscordHypeSquadBadge(
  rawUserToken: string,
  house: 'bravery' | 'brilliance' | 'balance' | 'none'
): Promise<{ ok: boolean; error?: string; house: string }> {
  const validated = await resolveAndValidateDiscordToken(rawUserToken, 'user');
  if (!validated.ok || !validated.rawToken || validated.account?.bot) {
    return {
      ok: false,
      error: 'تغيير شارة HypeSquad يتطلب توكن حساب شخصي (User Token) صالح.',
      house,
    };
  }
  const houseMap: Record<string, number> = {
    bravery: 1,
    brilliance: 2,
    balance: 3,
  };
  const method = house === 'none' ? 'DELETE' : 'POST';
  const body = house === 'none' ? undefined : { house_id: houseMap[house] };
  const res = await discordRateLimitedFetch('/users/@me/hypesquad/online', validated.rawToken, {
    method,
    body,
  });
  if (!res.ok) {
    const msg =
      res.data && typeof res.data === 'object' && 'message' in res.data
        ? String((res.data as { message?: string }).message)
        : `HTTP ${res.status}`;
    return { ok: false, error: `رفض Discord تغيير شارة HypeSquad: ${msg}`, house };
  }
  return { ok: true, house };
}

export async function uploadCustomEmojiPackToGuild(params: {
  authHeader: string;
  guildId: string;
  emojiIds: string[];
  colorHex: string;
  sizePx: number;
}): Promise<{
  ok: boolean;
  created: number;
  failed: number;
  errors: string[];
  createdNames: string[];
}> {
  const chosen = params.emojiIds
    .map((id) => EMOJI_PACK_CATALOG.find((e) => e.id === id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .slice(0, 50);

  let created = 0;
  let failed = 0;
  const errors: string[] = [];
  const createdNames: string[] = [];

  const safeGuildSize = Math.max(32, Math.min(128, Math.round(params.sizePx || 96)));
  for (const item of chosen) {
    const pngBuf = renderEmojiPngBuffer(item, params.colorHex, safeGuildSize);
    const dataUri = `data:image/png;base64,${pngBuf.toString('base64')}`;
    const res = await discordRateLimitedFetch(`/guilds/${params.guildId}/emojis`, params.authHeader, {
      method: 'POST',
      body: { name: item.name, image: dataUri },
    });
    if (res.ok) {
      created += 1;
      createdNames.push(item.name);
    } else {
      failed += 1;
      const msg =
        res.data && typeof res.data === 'object' && 'message' in res.data
          ? String((res.data as { message?: string }).message)
          : `HTTP ${res.status}`;
      if (errors.length < 6) errors.push(`${item.name}: ${msg}`);
      if (res.status === 400 && /maximum number of emojis/i.test(msg)) {
        break;
      }
    }
    await new Promise((r) => setTimeout(r, 380));
  }

  return { ok: created > 0, created, failed, errors, createdNames };
}

export const CHANNEL_DECOR_PRESETS: Array<{
  id: string;
  nameAr: string;
  nameEn: string;
  textPrefix: string;
  textSep: string;
  voicePrefix: string;
  categoryPrefix: string;
}> = [
  {
    id: 'luxury-gold',
    nameAr: 'فخامة ذهبية (✦・)',
    nameEn: 'Luxury Gold (✦・)',
    textPrefix: '✦・',
    textSep: '・',
    voicePrefix: '🔊・✦ ',
    categoryPrefix: '═══ ✦ ',
  },
  {
    id: 'minimal-bar',
    nameAr: 'مودرن نظيف (┃)',
    nameEn: 'Minimal Bar (┃)',
    textPrefix: '┃',
    textSep: '-',
    voicePrefix: '🎙️┃',
    categoryPrefix: '▾・',
  },
  {
    id: 'neon-cyber',
    nameAr: 'سايبر نيون (⚡・)',
    nameEn: 'Neon Cyber (⚡・)',
    textPrefix: '⚡・',
    textSep: '・',
    voicePrefix: '🎧・',
    categoryPrefix: '〔 ⚡ ',
  },
  {
    id: 'royal-arab',
    nameAr: 'ملكي فاخر (◈・)',
    nameEn: 'Royal Crest (◈・)',
    textPrefix: '◈・',
    textSep: '-',
    voicePrefix: '👑・',
    categoryPrefix: '◈ ━━ ',
  },
  {
    id: 'clean-strip',
    nameAr: 'تنظيف الزخرفة وإرجاع اسم نظيف',
    nameEn: 'Strip Decor / Clean Names',
    textPrefix: '',
    textSep: '-',
    voicePrefix: '',
    categoryPrefix: '',
  },
];

function stripChannelDecor(rawName: string): string {
  return rawName
    .replace(/^[\s✦┃⚡◈👑🔊🎙️🎧💬📌🛡️🎫•═▾〔〕【】・|-]+/u, '')
    .replace(/[\s✦═〕】]+$/u, '')
    .trim() || rawName;
}

export async function decorateGuildChannels(params: {
  authHeader: string;
  guildId: string;
  presetId: string;
  scope: 'all' | 'text' | 'voice' | 'categories';
  customPrefix?: string;
}): Promise<{ ok: boolean; updated: number; failed: number; preview: string[]; error?: string }> {
  const chRes = await discordRateLimitedFetch(`/guilds/${params.guildId}/channels`, params.authHeader);
  if (!chRes.ok || !Array.isArray(chRes.data)) {
    return { ok: false, updated: 0, failed: 0, preview: [], error: 'تعذر جلب رومات السيرفر.' };
  }
  const preset =
    CHANNEL_DECOR_PRESETS.find((p) => p.id === params.presetId) || CHANNEL_DECOR_PRESETS[0];

  const channels = chRes.data as Array<{ id: string; name: string; type: number }>;
  let updated = 0;
  let failed = 0;
  const preview: string[] = [];

  for (const ch of channels.slice(0, 60)) {
    const isCat = ch.type === 4;
    const isVoice = ch.type === 2 || ch.type === 13;
    const isText = ch.type === 0 || ch.type === 5 || ch.type === 15;

    if (params.scope === 'text' && !isText) continue;
    if (params.scope === 'voice' && !isVoice) continue;
    if (params.scope === 'categories' && !isCat) continue;
    if (!isCat && !isVoice && !isText) continue;

    const clean = stripChannelDecor(ch.name);
    let nextName = clean;

    if (preset.id !== 'clean-strip') {
      const pref = (params.customPrefix || '').trim();
      if (isCat) {
        const p = pref || preset.categoryPrefix;
        nextName = `${p}${clean}${preset.id === 'neon-cyber' ? ' 〕' : ''}`.slice(0, 95);
      } else if (isVoice) {
        const p = pref || preset.voicePrefix;
        nextName = `${p}${clean}`.slice(0, 95);
      } else {
        const p = pref || preset.textPrefix;
        const normalizedText = clean.toLowerCase().replace(/\s+/g, preset.textSep || '-');
        nextName = `${p}${normalizedText}`.slice(0, 95);
      }
    } else if (isText) {
      nextName = clean.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff-]+/g, '-').slice(0, 95);
    }

    if (!nextName || nextName === ch.name) continue;
    const patchRes = await discordRateLimitedFetch(`/channels/${ch.id}`, params.authHeader, {
      method: 'PATCH',
      body: { name: nextName },
    });
    if (patchRes.ok) {
      updated += 1;
      if (preview.length < 15) preview.push(`${ch.name} → ${nextName}`);
    } else {
      failed += 1;
    }
    await new Promise((r) => setTimeout(r, 220));
  }

  return { ok: true, updated, failed, preview };
}

export interface ServerBuilderPreset {
  id: 'community' | 'academy' | 'gaming' | 'roblox';
  nameAr: string;
  nameEn: string;
  roles: Array<{ name: string; color: number; hoist: boolean; permissions?: string }>;
  categories: Array<{
    name: string;
    channels: Array<{ name: string; type: 0 | 2 }>;
  }>;
}

export const SERVER_BUILDER_PRESETS: ServerBuilderPreset[] = [
  {
    id: 'community',
    nameAr: 'كميونتي عام متكامل (Community)',
    nameEn: 'Full Community Server',
    roles: [
      { name: '👑 Owner', color: 0xf59e0b, hoist: true, permissions: '8' },
      { name: '🛡️ Admin', color: 0xef4444, hoist: true, permissions: '268435478' },
      { name: '⭐ VIP', color: 0x8b5cf6, hoist: true },
      { name: '💬 Active Member', color: 0x3b82f6, hoist: true },
      { name: '👤 Member', color: 0x64748b, hoist: false },
    ],
    categories: [
      {
        name: '📌・الترحيب والقوانين',
        channels: [
          { name: '👋・الترحيب', type: 0 },
          { name: '📜・القوانين', type: 0 },
          { name: '📢・الإعلانات', type: 0 },
          { name: '🎁・الجيفاوي', type: 0 },
        ],
      },
      {
        name: '💬・المجتمع والدردشة',
        channels: [
          { name: '💬・شات-عام', type: 0 },
          { name: '📸・الصور-والميديا', type: 0 },
          { name: '🤖・أوامر-البوت', type: 0 },
          { name: '🎫・الدعم-الفني', type: 0 },
        ],
      },
      {
        name: '🔊・القنوات الصوتية',
        channels: [
          { name: '🔊・مجلس-عام 1', type: 2 },
          { name: '🔊・مجلس-عام 2', type: 2 },
          { name: '🎵・ميوزك-اف-ام', type: 2 },
        ],
      },
    ],
  },
  {
    id: 'academy',
    nameAr: 'أكاديمية وتعليم وتدريب (Academy)',
    nameEn: 'Academy & Learning Hub',
    roles: [
      { name: '🎓 Dean / مدير الأكاديمية', color: 0xf59e0b, hoist: true, permissions: '8' },
      { name: '👨‍🏫 Instructor / مدرب', color: 0x10b981, hoist: true },
      { name: '🏅 Mentor / مشرف', color: 0x3b82f6, hoist: true },
      { name: '📚 Student / طالب', color: 0x94a3b8, hoist: false },
    ],
    categories: [
      {
        name: '🎓・بوابة الأكاديمية',
        channels: [
          { name: '📢・جدول-المحاضرات', type: 0 },
          { name: '📖・المصادر-والملفات', type: 0 },
          { name: '❓・الأسئلة-الشائعة', type: 0 },
        ],
      },
      {
        name: '💻・الأقسام الدراسية',
        channels: [
          { name: '💻・البرمجة-والتطوير', type: 0 },
          { name: '🎨・التصميم-والمونتاج', type: 0 },
          { name: '📝・تسليم-المهام', type: 0 },
        ],
      },
      {
        name: '🎙️・قاعات البث الصوتي',
        channels: [
          { name: '🎙️・قاعة المحاضرة الرئيسية', type: 2 },
          { name: '📚・غرفة المذاكرة الصامتة', type: 2 },
        ],
      },
    ],
  },
  {
    id: 'gaming',
    nameAr: 'مجتمع ألعاب وبطولات (Gaming)',
    nameEn: 'Gaming & Esports Society',
    roles: [
      { name: '🏆 Clan Leader', color: 0xf59e0b, hoist: true, permissions: '8' },
      { name: '⚔️ Captain', color: 0xef4444, hoist: true },
      { name: '🎮 Pro Gamer', color: 0x06b6d4, hoist: true },
      { name: '🕹️ Player', color: 0x64748b, hoist: false },
    ],
    categories: [
      {
        name: '🏆・البطولات والأخبار',
        channels: [
          { name: '📰・أخبار-الألعاب', type: 0 },
          { name: '🏆・نتائج-البطولات', type: 0 },
          { name: '🔍・البحث-عن-تيم', type: 0 },
        ],
      },
      {
        name: '🎮・رومات اللعب',
        channels: [
          { name: '🎮・شات-اللاعبين', type: 0 },
          { name: '🎲・ألعاب-البوت', type: 0 },
        ],
      },
      {
        name: '🎧・سكوادات الصوت',
        channels: [
          { name: '🎧・Squad 1', type: 2 },
          { name: '🎧・Squad 2', type: 2 },
          { name: '🎧・Duo Room', type: 2 },
        ],
      },
    ],
  },
  {
    id: 'roblox',
    nameAr: 'سيرفر روبلوكس ومابات Luau (Roblox)',
    nameEn: 'Roblox Studio & Community',
    roles: [
      { name: '🧱 Studio Founder', color: 0x3b82f6, hoist: true, permissions: '8' },
      { name: '⚙️ Luau Scripter', color: 0x10b981, hoist: true },
      { name: '🗺️ Map Builder', color: 0xf59e0b, hoist: true },
      { name: '🧪 Tester', color: 0xa855f7, hoist: true },
      { name: '🧱 Bloxxer', color: 0x64748b, hoist: false },
    ],
    categories: [
      {
        name: '🧱・استوديو روبلوكس',
        channels: [
          { name: '📢・تحديثات-الماب', type: 0 },
          { name: '🎁・أكواد-الهدايا', type: 0 },
          { name: '💡・اقتراحات-اللاعبين', type: 0 },
        ],
      },
      {
        name: '⚙️・تطوير المابات والسكربتات',
        channels: [
          { name: '⚙️・luau-scripts', type: 0 },
          { name: '🗺️・تطوير-المابات', type: 0 },
          { name: '🐛・بلاغات-الأخطاء', type: 0 },
        ],
      },
      {
        name: '🔊・غرف الماب واللعب',
        channels: [
          { name: '🎮・لعب-الماب 1', type: 2 },
          { name: '🛠️・غرفة التطوير', type: 2 },
        ],
      },
    ],
  },
];

export async function buildDiscordServerTemplate(params: {
  authHeader: string;
  guildId: string;
  presetId: ServerBuilderPreset['id'];
  clearExisting?: boolean;
}): Promise<{
  ok: boolean;
  rolesCreated: number;
  categoriesCreated: number;
  channelsCreated: number;
  errors: string[];
}> {
  const preset =
    SERVER_BUILDER_PRESETS.find((p) => p.id === params.presetId) || SERVER_BUILDER_PRESETS[0];
  let rolesCreated = 0;
  let categoriesCreated = 0;
  let channelsCreated = 0;
  const errors: string[] = [];

  if (params.clearExisting) {
    const chRes = await discordRateLimitedFetch(`/guilds/${params.guildId}/channels`, params.authHeader);
    if (chRes.ok && Array.isArray(chRes.data)) {
      for (const ch of (chRes.data as Array<{ id: string }>).slice(0, 45)) {
        await discordRateLimitedFetch(`/channels/${ch.id}`, params.authHeader, { method: 'DELETE' });
        await new Promise((r) => setTimeout(r, 150));
      }
    }
  }

  for (const role of preset.roles) {
    const rRes = await discordRateLimitedFetch(`/guilds/${params.guildId}/roles`, params.authHeader, {
      method: 'POST',
      body: {
        name: role.name,
        color: role.color,
        hoist: role.hoist,
        ...(role.permissions ? { permissions: role.permissions } : {}),
      },
    });
    if (rRes.ok) rolesCreated += 1;
    else if (errors.length < 5) errors.push(`Role ${role.name}: HTTP ${rRes.status}`);
    await new Promise((r) => setTimeout(r, 200));
  }

  for (const cat of preset.categories) {
    const catRes = await discordRateLimitedFetch(`/guilds/${params.guildId}/channels`, params.authHeader, {
      method: 'POST',
      body: { name: cat.name, type: 4 },
    });
    let parentId: string | undefined;
    if (catRes.ok && catRes.data && typeof catRes.data === 'object' && 'id' in catRes.data) {
      parentId = String((catRes.data as { id: string }).id);
      categoriesCreated += 1;
    } else if (errors.length < 5) {
      errors.push(`Category ${cat.name}: HTTP ${catRes.status}`);
    }
    await new Promise((r) => setTimeout(r, 180));

    for (const ch of cat.channels) {
      const cRes = await discordRateLimitedFetch(`/guilds/${params.guildId}/channels`, params.authHeader, {
        method: 'POST',
        body: {
          name: ch.name,
          type: ch.type,
          ...(parentId ? { parent_id: parentId } : {}),
        },
      });
      if (cRes.ok) channelsCreated += 1;
      else if (errors.length < 5) errors.push(`Channel ${ch.name}: HTTP ${cRes.status}`);
      await new Promise((r) => setTimeout(r, 180));
    }
  }

  return { ok: rolesCreated > 0 || channelsCreated > 0, rolesCreated, categoriesCreated, channelsCreated, errors };
}

export async function listOwnDmChannels(rawUserToken: string): Promise<{
  ok: boolean;
  error?: string;
  userId?: string;
  channels: Array<{ id: string; label: string; recipientId?: string; avatarUrl?: string }>;
}> {
  const validated = await resolveAndValidateDiscordToken(rawUserToken, 'user');
  if (!validated.ok || !validated.rawToken || validated.account?.bot) {
    return { ok: false, error: 'عرض رسائل الخاص يتطلب توكن حساب شخصي (User Token).', channels: [] };
  }
  const res = await discordRateLimitedFetch('/users/@me/channels', validated.rawToken);
  if (!res.ok || !Array.isArray(res.data)) {
    return { ok: false, error: 'تعذر جلب محادثات الخاص من Discord.', channels: [] };
  }
  const list = (res.data as Array<{
    id: string;
    type: number;
    name?: string;
    recipients?: Array<{ id: string; username: string; global_name?: string; avatar?: string }>;
  }>)
    .slice(0, 40)
    .map((ch) => {
      const rec = ch.recipients?.[0];
      return {
        id: ch.id,
        label: rec ? rec.global_name || `@${rec.username}` : ch.name || `DM ${ch.id}`,
        recipientId: rec?.id,
        avatarUrl: rec?.avatar
          ? `https://cdn.discordapp.com/avatars/${rec.id}/${rec.avatar}.png?size=64`
          : undefined,
      };
    });
  return { ok: true, userId: validated.account!.id, channels: list };
}

export async function cleanOwnDmMessages(params: {
  rawUserToken: string;
  channelId: string;
  delayMs: number;
  maxMessages: number;
}): Promise<{ ok: boolean; deleted: number; scanned: number; error?: string }> {
  const validated = await resolveAndValidateDiscordToken(params.rawUserToken, 'user');
  if (!validated.ok || !validated.rawToken || !validated.account || validated.account.bot) {
    return { ok: false, deleted: 0, scanned: 0, error: 'توكن حساب شخصي غير صالح.' };
  }
  const safeDelay = Math.max(900, Math.min(8000, Math.round(params.delayMs || 1500)));
  const maxDel = Math.max(1, Math.min(80, Math.round(params.maxMessages || 30)));
  const meId = validated.account.id;

  const msgsRes = await discordRateLimitedFetch(
    `/channels/${params.channelId}/messages?limit=100`,
    validated.rawToken
  );
  if (!msgsRes.ok || !Array.isArray(msgsRes.data)) {
    return { ok: false, deleted: 0, scanned: 0, error: 'تعذر قراءة رسائل قناة الخاص.' };
  }
  const ownMsgs = (msgsRes.data as Array<{ id: string; author?: { id?: string } }>)
    .filter((m) => m.author?.id === meId)
    .slice(0, maxDel);

  let deleted = 0;
  for (const m of ownMsgs) {
    const dRes = await discordRateLimitedFetch(
      `/channels/${params.channelId}/messages/${m.id}`,
      validated.rawToken,
      { method: 'DELETE' }
    );
    if (dRes.ok) deleted += 1;
    await new Promise((r) => setTimeout(r, safeDelay));
  }

  return { ok: true, deleted, scanned: msgsRes.data.length };
}

function isPrivateOrBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    return (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80:')
    );
  }
  return true;
}

export async function inspectLinkSafety(rawUrl: string): Promise<{
  ok: boolean;
  url: string;
  finalUrl: string;
  statusCode: number;
  https: boolean;
  latencyMs: number;
  redirected: boolean;
  serverHeader?: string;
  contentType?: string;
  warnings: string[];
  error?: string;
}> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return {
      ok: false,
      url: rawUrl,
      finalUrl: rawUrl,
      statusCode: 0,
      https: false,
      latencyMs: 0,
      redirected: false,
      warnings: [],
      error: 'صيغة الرابط غير صالحة (يجب أن يبدأ بـ https:// أو http://).',
    };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      ok: false,
      url: rawUrl,
      finalUrl: rawUrl,
      statusCode: 0,
      https: false,
      latencyMs: 0,
      redirected: false,
      warnings: [],
      error: 'البروتوكول غير مدعوم — استخدم HTTP أو HTTPS فقط.',
    };
  }
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return {
      ok: false,
      url: parsed.toString(),
      finalUrl: parsed.toString(),
      statusCode: 0,
      https: false,
      latencyMs: 0,
      redirected: false,
      warnings: ['نطاق محلي أو داخلي محظور فحصه أمنياً.'],
      error: 'Blocked internal hostname.',
    };
  }
  try {
    const lookedUp = await dns.lookup(host, { all: true });
    if (!lookedUp.length || lookedUp.some((a) => isPrivateOrBlockedIp(a.address))) {
      return {
        ok: false,
        url: parsed.toString(),
        finalUrl: parsed.toString(),
        statusCode: 0,
        https: false,
        latencyMs: 0,
        redirected: false,
        warnings: ['عنوان IP خاص أو داخلي محظور.'],
        error: 'Blocked private IP address.',
      };
    }
  } catch {
    return {
      ok: false,
      url: parsed.toString(),
      finalUrl: parsed.toString(),
      statusCode: 0,
      https: parsed.protocol === 'https:',
      latencyMs: 0,
      redirected: false,
      warnings: ['فشل حل DNS لهذا النطاق.'],
      error: 'DNS lookup failed.',
    };
  }

  const warnings: string[] = [];
  if (parsed.protocol !== 'https:') warnings.push('الرابط لا يستخدم تشفير HTTPS.');
  if (host.startsWith('xn--')) warnings.push('النطاق يحتوي أحرف Punycode (تحقق من عدم تقليد رابط مشهور).');
  if (net.isIP(host)) warnings.push('الرابط يشير لعنوان IP مباشر بدلاً من اسم نطاق.');

  const t0 = Date.now();
  try {
    const resp = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(7000),
      headers: { 'User-Agent': 'AEGISCloud-SafeLinkCheck/1.0' },
    });
    const latencyMs = Date.now() - t0;
    const finalUrl = resp.url || parsed.toString();
    try {
      await resp.body?.cancel();
    } catch {
      // ignore stream cancel
    }
    return {
      ok: true,
      url: parsed.toString(),
      finalUrl,
      statusCode: resp.status,
      https: finalUrl.startsWith('https://'),
      latencyMs,
      redirected: finalUrl !== parsed.toString(),
      serverHeader: resp.headers.get('server') || undefined,
      contentType: resp.headers.get('content-type') || undefined,
      warnings,
    };
  } catch (err) {
    return {
      ok: false,
      url: parsed.toString(),
      finalUrl: parsed.toString(),
      statusCode: 0,
      https: parsed.protocol === 'https:',
      latencyMs: Date.now() - t0,
      redirected: false,
      warnings,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بالرابط.',
    };
  }
}

export async function inspectOwnBotTokenHealth(rawBotToken: string): Promise<{
  ok: boolean;
  error?: string;
  bot?: {
    id: string;
    username: string;
    avatarUrl?: string;
    guildsCount: number;
    flags: number;
    publicBot?: boolean;
    messageContentIntent?: boolean;
    inviteUrl: string;
  };
}> {
  const cleaned = rawBotToken.trim().replace(/^Bot\s+/i, '').trim();
  if (!cleaned || cleaned.length < 25) {
    return { ok: false, error: 'أدخل توكن بوت دسكورد صالحاً للفحص.' };
  }
  const authHeader = `Bot ${cleaned}`;
  const [meRes, appRes, guildsRes] = await Promise.all([
    discordRateLimitedFetch('/users/@me', authHeader),
    discordRateLimitedFetch('/oauth2/applications/@me', authHeader),
    discordRateLimitedFetch('/users/@me/guilds', authHeader),
  ]);
  if (!meRes.ok || !meRes.data || typeof meRes.data !== 'object') {
    return { ok: false, error: `تم رفض توكن البوت من Discord (HTTP ${meRes.status}).` };
  }
  const me = meRes.data as { id: string; username: string; avatar?: string; bot?: boolean; flags?: number };
  if (!me.bot) {
    return {
      ok: false,
      error: 'هذا الفاحص مخصص لتوكنات البوتات (Bot Tokens) للتأكد من الصلاحيات والسيرفرات.',
    };
  }
  const app = (appRes.ok && appRes.data && typeof appRes.data === 'object' ? appRes.data : {}) as {
    flags?: number;
    bot_public?: boolean;
  };
  const flags = Number(app.flags ?? me.flags ?? 0);
  const hasMsgContent = (flags & (1 << 18)) !== 0 || (flags & (1 << 19)) !== 0;
  const guildsCount = guildsRes.ok && Array.isArray(guildsRes.data) ? guildsRes.data.length : 0;

  return {
    ok: true,
    bot: {
      id: me.id,
      username: me.username,
      avatarUrl: me.avatar
        ? `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png?size=256`
        : undefined,
      guildsCount,
      flags,
      publicBot: app.bot_public,
      messageContentIntent: hasMsgContent,
      inviteUrl: `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(me.id)}&permissions=8&scope=bot%20applications.commands`,
    },
  };
}

export function generateRareHandleIdeas(opts: {
  length: 3 | 4 | 5;
  style: 'clean' | 'semi' | 'underscore' | 'numeric';
  count?: number;
}): Array<{ handle: string; rarityScore: number; pattern: string }> {
  const vowels = 'aeiou';
  const cons = 'bcdfghjklmnpqrstvwxyz';
  const digits = '0123456789';
  const all = 'abcdefghijklmnopqrstuvwxyz';
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)];
  const total = Math.max(6, Math.min(40, opts.count || 20));
  const out = new Map<string, { handle: string; rarityScore: number; pattern: string }>();

  let guard = 0;
  while (out.size < total && guard < 400) {
    guard += 1;
    let h = '';
    let pattern = 'Aesthetic CV';
    if (opts.style === 'semi') {
      if (opts.length === 3) {
        const c = pick(cons);
        h = `${c}.${pick(vowels)}`;
        pattern = 'Semi-3 Dot';
      } else if (opts.length === 4) {
        const a = pick(cons);
        h = Math.random() < 0.5 ? `${a}_${pick(vowels)}${pick(cons)}` : `${a}${pick(vowels)}.${pick(all)}`;
        pattern = 'Semi-3/4';
      } else {
        h = `${pick(cons)}${pick(vowels)}_${pick(cons)}${pick(vowels)}`;
        pattern = 'Syllable-Pair';
      }
    } else if (opts.style === 'underscore') {
      const len = opts.length;
      h = Array.from({ length: len }, (_, i) => (i === 1 ? '_' : i % 2 === 0 ? pick(cons) : pick(vowels))).join('');
      pattern = 'Underscore Rare';
    } else if (opts.style === 'numeric') {
      const c1 = pick(cons);
      const d1 = pick(digits);
      h =
        opts.length === 3
          ? `${c1}${d1}${pick(all)}`
          : opts.length === 4
            ? `${c1}${pick(vowels)}${d1}${pick(cons)}`
            : `${c1}${pick(vowels)}${d1}${d1}${pick(cons)}`;
      pattern = 'Alpha-Num';
    } else {
      // clean pronounceable or repeating
      if (Math.random() < 0.3 && opts.length >= 4) {
        const a = pick(cons);
        const v = pick(vowels);
        h = opts.length === 4 ? `${a}${v}${v}${a}` : `${a}${v}${a}${v}${a}`;
        pattern = 'Mirror Symmetry';
      } else {
        h = Array.from({ length: opts.length }, (_, i) => (i % 2 === 0 ? pick(cons) : pick(vowels))).join('');
        pattern = 'Clean CVCV';
      }
    }
    const rarityScore = opts.length === 3 ? 98 : opts.length === 4 ? 91 : 82;
    if (!out.has(h)) out.set(h, { handle: h, rarityScore, pattern });
  }
  return Array.from(out.values());
}

export function isValidDiscordUsernameCandidate(handle: string): boolean {
  if (handle.length < 2 || handle.length > 32) return false;
  if (!/^[a-z0-9_.]+$/.test(handle)) return false;
  if (handle.includes('..')) return false;
  return true;
}

async function checkDiscordUsernameAvailability(
  username: string,
  userToken?: string
): Promise<{ ok: boolean; available: boolean; rateLimited?: boolean; retryAfterMs?: number; longCooldown?: boolean }> {
  try {
    const cleanedToken = (userToken || '').trim().replace(/^Bot\s+/i, '').trim();
    const endpoint = cleanedToken
      ? `${DISCORD_API_BASE}/users/@me/pomelo-attempt`
      : `${DISCORD_API_BASE}/unique-username/username-attempt-unauthed`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
    };
    if (cleanedToken) {
      headers.Authorization = cleanedToken;
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({ username }),
      signal: AbortSignal.timeout(4500),
    });

    if (res.status === 429) {
      let retryMs = 1500;
      let longCooldown = false;
      try {
        const body = (await res.json()) as { retry_after?: number };
        if (typeof body.retry_after === 'number') {
          if (body.retry_after > 10) longCooldown = true;
          retryMs = Math.min(4000, Math.max(400, Math.round(body.retry_after * 1000)));
        }
      } catch {
        // default retryMs
      }
      return { ok: false, available: false, rateLimited: true, retryAfterMs: retryMs, longCooldown };
    }

    if (!res.ok) {
      return { ok: false, available: false };
    }

    const data = (await res.json()) as { taken?: boolean };
    if (typeof data.taken === 'boolean') {
      return { ok: true, available: data.taken === false };
    }
    return { ok: false, available: false };
  } catch {
    return { ok: false, available: false };
  }
}

export async function generateVerifiedDiscordHandles(opts: {
  length: 3 | 4 | 5;
  style: 'clean' | 'semi' | 'underscore' | 'numeric';
  count?: number;
  userToken?: string;
}): Promise<{
  handles: Array<{ handle: string; rarityScore: number; pattern: string; available: true; verifiedAt: string }>;
  checkedCount: number;
  verifiedBy: 'discord-authed' | 'discord-unauthed';
  rateLimited: boolean;
}> {
  const desired = Math.max(4, Math.min(12, opts.count || 8));
  const pool = generateRareHandleIdeas({
    length: opts.length,
    style: opts.style,
    count: 40,
  }).filter((item) => isValidDiscordUsernameCandidate(item.handle));

  const extraPool = generateRareHandleIdeas({
    length: opts.length,
    style: opts.style,
    count: 40,
  }).filter((item) => isValidDiscordUsernameCandidate(item.handle));

  const merged = new Map<string, { handle: string; rarityScore: number; pattern: string }>();
  for (const item of [...pool, ...extraPool]) {
    if (!merged.has(item.handle)) merged.set(item.handle, item);
  }
  const candidates = Array.from(merged.values()).slice(0, 48);

  const available: Array<{
    handle: string;
    rarityScore: number;
    pattern: string;
    available: true;
    verifiedAt: string;
  }> = [];
  let checkedCount = 0;
  let rateLimited = false;
  const hasUserToken = Boolean(opts.userToken?.trim());
  const BATCH_SIZE = hasUserToken ? 3 : 2;

  for (let i = 0; i < candidates.length && available.length < desired; i += BATCH_SIZE) {
    const batch = candidates.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async (c) => ({
        candidate: c,
        check: await checkDiscordUsernameAvailability(c.handle, opts.userToken),
      }))
    );

    let maxWaitMs = 0;
    let longCooldown = false;
    for (const r of results) {
      checkedCount += 1;
      if (r.check.ok && r.check.available) {
        available.push({
          ...r.candidate,
          available: true,
          verifiedAt: new Date().toISOString(),
        });
      } else if (r.check.rateLimited) {
        rateLimited = true;
        if (r.check.longCooldown) longCooldown = true;
        maxWaitMs = Math.max(maxWaitMs, r.check.retryAfterMs || 1200);
      }
    }

    if (longCooldown) {
      break;
    }

    if (rateLimited && maxWaitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, Math.min(maxWaitMs, 2000)));
      const retrySlice = results.filter((r) => r.check.rateLimited).map((r) => r.candidate);
      if (retrySlice.length > 0 && available.length < desired) {
        for (const c of retrySlice) {
          if (available.length >= desired) break;
          const retryRes = await checkDiscordUsernameAvailability(c.handle, opts.userToken);
          checkedCount += 1;
          if (retryRes.ok && retryRes.available) {
            available.push({
              ...c,
              available: true,
              verifiedAt: new Date().toISOString(),
            });
          } else if (retryRes.longCooldown) {
            longCooldown = true;
            break;
          }
        }
      }
      if (longCooldown || available.length >= desired) break;
    } else if (i + BATCH_SIZE < candidates.length && available.length < desired) {
      await new Promise((resolve) => setTimeout(resolve, 140));
    }
  }

  return {
    handles: available.slice(0, desired),
    checkedCount,
    verifiedBy: hasUserToken ? 'discord-authed' : 'discord-unauthed',
    rateLimited,
  };
}

export async function checkCustomDiscordUsernames(
  usernames: string[],
  userToken?: string
): Promise<{
  results: Array<{
    handle: string;
    validSyntax: boolean;
    reason?: string;
    available: boolean;
    rateLimited?: boolean;
  }>;
  verifiedBy: 'discord-authed' | 'discord-unauthed';
  rateLimited: boolean;
}> {
  const unique = Array.from(
    new Set(
      usernames
        .map((u) => String(u || '').trim().toLowerCase())
        .filter(Boolean)
    )
  ).slice(0, 25);

  const hasUserToken = Boolean(userToken?.trim());
  const results: Array<{
    handle: string;
    validSyntax: boolean;
    reason?: string;
    available: boolean;
    rateLimited?: boolean;
  }> = [];
  let rateLimited = false;

  for (const handle of unique) {
    if (handle.length < 2 || handle.length > 32) {
      results.push({
        handle,
        validSyntax: false,
        reason: 'الطول يجب أن يكون بين 2 و 32 حرفاً.',
        available: false,
      });
      continue;
    }
    if (!/^[a-z0-9_.]+$/.test(handle)) {
      results.push({
        handle,
        validSyntax: false,
        reason: 'يسمح فقط بالأحرف الإنجليزية الصغيرة والأرقام و _ و .',
        available: false,
      });
      continue;
    }
    if (handle.includes('..')) {
      results.push({
        handle,
        validSyntax: false,
        reason: 'لا يُسمح بنقطتين متتاليتين (..).',
        available: false,
      });
      continue;
    }

    const check = await checkDiscordUsernameAvailability(handle, userToken);
    if (check.rateLimited) {
      rateLimited = true;
    }
    results.push({
      handle,
      validSyntax: true,
      available: Boolean(check.ok && check.available),
      ...(check.rateLimited ? { rateLimited: true } : {}),
    });

    if (unique.length > 1) {
      await new Promise((r) => setTimeout(r, hasUserToken ? 120 : 200));
    }
  }

  return {
    results,
    verifiedBy: hasUserToken ? 'discord-authed' : 'discord-unauthed',
    rateLimited,
  };
}

export { EMOJI_PACK_CATALOG, buildEmojiZipBuffer, renderEmojiPngBuffer };
export const DISCORD_API_URL_BASE = DISCORD_API_BASE;
