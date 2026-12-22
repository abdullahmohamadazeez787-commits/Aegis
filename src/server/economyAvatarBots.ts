import fs from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import type {
  AvatarCategory,
  BotAvatarAsset,
  BotAvatarConfig,
  BotBankAccount,
  BotBankConfig,
  BotStreakAccount,
  BotStreakConfig,
  CloudBot,
} from '../types/cloud.ts';

const FONT_FILES = [
  '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
  '/usr/share/fonts/truetype/noto/NotoNaskhArabic-Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
].filter((p) => fs.existsSync(p));

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MIN_5_MS = 5 * 60 * 1000;

export function getDefaultBankConfig(): BotBankConfig {
  return {
    currencyName: 'AEGIS Credit',
    currencySymbol: 'AGC',
    startingBalance: 250,
    dailyAmount: 350,
    salaryAmount: 650,
    transferTaxPct: 5,
    robEnabled: true,
    robSuccessRatePct: 45,
    shortcuts: {
      balance: 'فلوس',
      daily: 'يومي',
      salary: 'راتب',
      deposit: 'ايداع',
      withdraw: 'سحب',
      transfer: 'تحويل',
      rob: 'نهب',
      top: 'توب',
    },
    accounts: {},
    updatedAt: new Date().toISOString(),
  };
}

export function getDefaultStreakConfig(): BotStreakConfig {
  return {
    currencyName: 'Streak Points',
    currencySymbol: 'SP',
    dailyReward: 50,
    milestoneStep: 7,
    milestoneBonus: 250,
    autoCountMessages: true,
    defaultFreezes: 2,
    shortcuts: {
      streak: 'ستريك',
      claim: 'يومي',
      top: 'توب_ستريك',
      freeze: 'تجميد',
      restore: 'استعادة',
    },
    accounts: {},
    updatedAt: new Date().toISOString(),
  };
}

export function getDefaultAvatarConfig(): BotAvatarConfig {
  return {
    category: 'matching',
    autoEnabled: false,
    autoIntervalMin: 5,
    includeBanner: true,
    includeCaption: true,
    lastPublishedIndex: 0,
    publishedCount: 0,
    customItems: [],
    shortcuts: {
      avatar: 'افتار',
      profile: 'بروفايل',
      banner: 'بانر',
      match: 'ماتش',
    },
    updatedAt: new Date().toISOString(),
  };
}

export function ensureBankDefaults(bot: CloudBot): BotBankConfig {
  if (!bot.bankConfig) {
    bot.bankConfig = getDefaultBankConfig();
    return bot.bankConfig;
  }
  const def = getDefaultBankConfig();
  bot.bankConfig.currencyName = String(bot.bankConfig.currencyName || def.currencyName).slice(0, 24);
  bot.bankConfig.currencySymbol = String(bot.bankConfig.currencySymbol || def.currencySymbol).slice(0, 10);
  bot.bankConfig.startingBalance = Math.max(0, Math.min(1000000, Number(bot.bankConfig.startingBalance ?? def.startingBalance)));
  bot.bankConfig.dailyAmount = Math.max(10, Math.min(1000000, Number(bot.bankConfig.dailyAmount ?? def.dailyAmount)));
  bot.bankConfig.salaryAmount = Math.max(10, Math.min(1000000, Number(bot.bankConfig.salaryAmount ?? def.salaryAmount)));
  bot.bankConfig.transferTaxPct = Math.max(0, Math.min(50, Number(bot.bankConfig.transferTaxPct ?? def.transferTaxPct)));
  bot.bankConfig.robEnabled = bot.bankConfig.robEnabled !== false;
  bot.bankConfig.robSuccessRatePct = Math.max(5, Math.min(90, Number(bot.bankConfig.robSuccessRatePct ?? def.robSuccessRatePct)));
  bot.bankConfig.shortcuts = { ...def.shortcuts, ...(bot.bankConfig.shortcuts || {}) };
  if (!bot.bankConfig.accounts || typeof bot.bankConfig.accounts !== 'object') {
    bot.bankConfig.accounts = {};
  }
  return bot.bankConfig;
}

export function ensureStreakDefaults(bot: CloudBot): BotStreakConfig {
  if (!bot.streakConfig) {
    bot.streakConfig = getDefaultStreakConfig();
    return bot.streakConfig;
  }
  const def = getDefaultStreakConfig();
  bot.streakConfig.currencyName = String(bot.streakConfig.currencyName || def.currencyName).slice(0, 24);
  bot.streakConfig.currencySymbol = String(bot.streakConfig.currencySymbol || def.currencySymbol).slice(0, 10);
  bot.streakConfig.dailyReward = Math.max(1, Math.min(100000, Number(bot.streakConfig.dailyReward ?? def.dailyReward)));
  bot.streakConfig.milestoneStep = Math.max(2, Math.min(365, Number(bot.streakConfig.milestoneStep ?? def.milestoneStep)));
  bot.streakConfig.milestoneBonus = Math.max(0, Math.min(1000000, Number(bot.streakConfig.milestoneBonus ?? def.milestoneBonus)));
  bot.streakConfig.autoCountMessages = bot.streakConfig.autoCountMessages !== false;
  bot.streakConfig.defaultFreezes = Math.max(0, Math.min(20, Number(bot.streakConfig.defaultFreezes ?? def.defaultFreezes)));
  bot.streakConfig.shortcuts = { ...def.shortcuts, ...(bot.streakConfig.shortcuts || {}) };
  if (!bot.streakConfig.accounts || typeof bot.streakConfig.accounts !== 'object') {
    bot.streakConfig.accounts = {};
  }
  return bot.streakConfig;
}

export function ensureAvatarDefaults(bot: CloudBot): BotAvatarConfig {
  if (!bot.avatarConfig) {
    bot.avatarConfig = getDefaultAvatarConfig();
    return bot.avatarConfig;
  }
  const def = getDefaultAvatarConfig();
  const validCategories = new Set<AvatarCategory>([
    'all',
    'matching',
    'boys',
    'girls',
    'anime',
    'dark',
    'winter',
    'minimal',
  ]);
  bot.avatarConfig.category = validCategories.has(bot.avatarConfig.category) ? bot.avatarConfig.category : 'matching';
  bot.avatarConfig.autoEnabled = Boolean(bot.avatarConfig.autoEnabled);
  bot.avatarConfig.autoIntervalMin = Math.max(5, Math.min(1440, Number(bot.avatarConfig.autoIntervalMin || 5)));
  bot.avatarConfig.includeBanner = bot.avatarConfig.includeBanner !== false;
  bot.avatarConfig.includeCaption = bot.avatarConfig.includeCaption !== false;
  bot.avatarConfig.lastPublishedIndex = Number(bot.avatarConfig.lastPublishedIndex || 0);
  bot.avatarConfig.publishedCount = Number(bot.avatarConfig.publishedCount || 0);
  bot.avatarConfig.shortcuts = { ...def.shortcuts, ...(bot.avatarConfig.shortcuts || {}) };
  if (!Array.isArray(bot.avatarConfig.customItems)) {
    bot.avatarConfig.customItems = [];
  }
  return bot.avatarConfig;
}

function formatMoney(amount: number, symbol: string): string {
  return `${Math.round(amount).toLocaleString('en-US')} ${symbol}`;
}

function formatRemaining(ms: number): string {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}س ${m}د`;
  if (m > 0) return `${m}د ${s}ث`;
  return `${s}ث`;
}

function getOrCreateBankAccount(cfg: BotBankConfig, userId: string, username: string): BotBankAccount {
  const accounts = cfg.accounts || (cfg.accounts = {});
  let acc = accounts[userId];
  if (!acc) {
    acc = {
      userId,
      username: username || 'عضو',
      wallet: cfg.startingBalance,
      bank: 0,
      updatedAt: new Date().toISOString(),
    };
    accounts[userId] = acc;
  } else if (username && acc.username !== username) {
    acc.username = username;
  }
  return acc;
}

function parseMentionId(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^<@!?(\d{15,22})>$/, '$1');
  return /^\d{15,22}$/.test(cleaned) || /^[a-zA-Z0-9_-]{3,40}$/.test(cleaned) ? cleaned : null;
}

export interface DiscordEmbedShape {
  title?: string;
  url?: string;
  description?: string;
  color?: number;
  thumbnail?: { url: string };
  image?: { url: string };
  fields?: Array<{ name: string; value: string; inline?: boolean }>;
  timestamp?: string;
  footer?: { text: string };
}

export interface EconomyBotReply {
  handled: boolean;
  reply: string;
  embed?: DiscordEmbedShape;
  fileAttachments?: Array<{ name: string; buffer: Buffer; mimeType: string }>;
}

export function resolveBankCommandFromRaw(cfg: BotBankConfig, rawCmd: string): string | null {
  const clean = rawCmd.trim().toLowerCase();
  const s = cfg.shortcuts;
  const map: Record<string, string> = {
    [s.balance.toLowerCase()]: 'balance',
    balance: 'balance',
    bal: 'balance',
    wallet: 'balance',
    bank: 'balance',
    بنك: 'balance',
    رصيد: 'balance',
    رصيدي: 'balance',
    فلوس: 'balance',
    فلوسي: 'balance',

    [s.daily.toLowerCase()]: 'daily',
    daily: 'daily',
    يومي: 'daily',
    يوميات: 'daily',

    [s.salary.toLowerCase()]: 'salary',
    salary: 'salary',
    work: 'salary',
    راتب: 'salary',
    عمل: 'salary',

    [s.deposit.toLowerCase()]: 'deposit',
    deposit: 'deposit',
    dep: 'deposit',
    ايداع: 'deposit',
    إيداع: 'deposit',

    [s.withdraw.toLowerCase()]: 'withdraw',
    withdraw: 'withdraw',
    with: 'withdraw',
    سحب: 'withdraw',

    [s.transfer.toLowerCase()]: 'transfer',
    transfer: 'transfer',
    pay: 'transfer',
    تحويل: 'transfer',
    ارسال: 'transfer',

    [s.rob.toLowerCase()]: 'rob',
    rob: 'rob',
    نهب: 'rob',
    سرقة: 'rob',
    سرقه: 'rob',

    [s.top.toLowerCase()]: 'top',
    top: 'top',
    rich: 'top',
    leaderboard: 'top',
    توب: 'top',
    الاغنياء: 'top',
    الأغنياء: 'top',

    help: 'help',
    اوامر: 'help',
    أوامر: 'help',
    مساعدة: 'help',
  };
  return map[clean] || null;
}

export function executeBankBotCommand(
  bot: CloudBot,
  rawCmd: string,
  args: string[],
  actorId: string,
  actorName: string,
  saveCb: () => void
): EconomyBotReply {
  const cfg = ensureBankDefaults(bot);
  const cmd = resolveBankCommandFromRaw(cfg, rawCmd);
  if (!cmd) return { handled: false, reply: '' };

  const acc = getOrCreateBankAccount(cfg, actorId, actorName);
  const sym = cfg.currencySymbol;
  const now = Date.now();
  const accent = 0xdc2626;
  const emerald = 0x10b981;
  const gold = 0xf59e0b;

  if (cmd === 'help') {
    const sc = cfg.shortcuts;
    return {
      handled: true,
      reply: `لوحة أوامر بنك **${bot.name}** (${cfg.currencyName} · \`${sym}\`)`,
      embed: {
        title: `نظام البنك — ${cfg.currencyName} (${sym})`,
        color: accent,
        description: [
          `• \`${bot.prefix}${sc.balance}\` — عرض المحفظة والرصيد البنكي`,
          `• \`${bot.prefix}${sc.daily}\` — استلام المكافأة اليومية (${formatMoney(cfg.dailyAmount, sym)})`,
          `• \`${bot.prefix}${sc.salary}\` — استلام الراتب الدوري (${formatMoney(cfg.salaryAmount, sym)})`,
          `• \`${bot.prefix}${sc.deposit} <المبلغ|all>\` — إيداع في البنك الآمن`,
          `• \`${bot.prefix}${sc.withdraw} <المبلغ|all>\` — سحب إلى المحفظة`,
          `• \`${bot.prefix}${sc.transfer} <@عضو> <المبلغ>\` — تحويل فوري (ضريبة ${cfg.transferTaxPct}%)`,
          cfg.robEnabled ? `• \`${bot.prefix}${sc.rob} <@عضو>\` — محاولة نهب المحفظة المكشوفة` : '',
          `• \`${bot.prefix}${sc.top}\` — قائمة أغنى الأعضاء`,
        ]
          .filter(Boolean)
          .join('\n'),
        footer: { text: `${bot.name} · نظام اقتصادي منظم وسريع` },
        timestamp: new Date().toISOString(),
      },
    };
  }

  if (cmd === 'balance') {
    const targetRaw = args[0];
    const targetId = targetRaw ? parseMentionId(targetRaw) || actorId : actorId;
    const targetAcc =
      targetId === actorId ? acc : cfg.accounts?.[targetId] || getOrCreateBankAccount(cfg, targetId, targetRaw || 'عضو');
    const total = targetAcc.wallet + targetAcc.bank;
    return {
      handled: true,
      reply: `رصيد **${targetAcc.username}**: ${formatMoney(total, sym)}`,
      embed: {
        title: `كشف الحساب المالي — ${targetAcc.username}`,
        color: accent,
        fields: [
          { name: 'المحفظة (Wallet)', value: `**${formatMoney(targetAcc.wallet, sym)}**`, inline: true },
          { name: 'البنك الآمن (Bank)', value: `**${formatMoney(targetAcc.bank, sym)}**`, inline: true },
          { name: 'إجمالي الثروة', value: `**${formatMoney(total, sym)}**`, inline: true },
        ],
        footer: { text: `العملة: ${cfg.currencyName} (${sym})` },
        timestamp: new Date().toISOString(),
      },
    };
  }

  if (cmd === 'daily') {
    const last = acc.lastDailyAt ? new Date(acc.lastDailyAt).getTime() : 0;
    const remaining = DAY_MS - (now - last);
    if (remaining > 0) {
      return {
        handled: true,
        reply: `المكافأة اليومية قيد الانتظار — تبقى **${formatRemaining(remaining)}**.`,
        embed: {
          title: 'المكافأة اليومية غير متاحة حالياً',
          color: gold,
          description: `لقد استلمت مكافأتك اليومية مسبقاً.\nالموعد القادم بعد: **${formatRemaining(remaining)}**`,
        },
      };
    }
    acc.wallet += cfg.dailyAmount;
    acc.lastDailyAt = new Date(now).toISOString();
    acc.updatedAt = acc.lastDailyAt;
    cfg.updatedAt = acc.lastDailyAt;
    saveCb();
    return {
      handled: true,
      reply: `تم إيداع المكافأة اليومية: **${formatMoney(cfg.dailyAmount, sym)}**`,
      embed: {
        title: 'تم استلام المكافأة اليومية',
        color: emerald,
        description: `أُضيف إلى محفظتك **${formatMoney(cfg.dailyAmount, sym)}** بنجاح.\nرصيد المحفظة الحالي: **${formatMoney(acc.wallet, sym)}**`,
        footer: { text: `${cfg.currencyName} · عد غداً لاستلام المزيد` },
      },
    };
  }

  if (cmd === 'salary') {
    const last = acc.lastSalaryAt ? new Date(acc.lastSalaryAt).getTime() : 0;
    const remaining = HOUR_MS - (now - last);
    if (remaining > 0) {
      return {
        handled: true,
        reply: `الراتب الدوري قيد الانتظار — تبقى **${formatRemaining(remaining)}**.`,
        embed: {
          title: 'الراتب غير جاهز بعد',
          color: gold,
          description: `يمكنك استلام الراتب القادم بعد: **${formatRemaining(remaining)}**`,
        },
      };
    }
    const bonus = Math.floor(Math.random() * Math.max(10, Math.round(cfg.salaryAmount * 0.2)));
    const earned = cfg.salaryAmount + bonus;
    acc.wallet += earned;
    acc.lastSalaryAt = new Date(now).toISOString();
    acc.updatedAt = acc.lastSalaryAt;
    cfg.updatedAt = acc.lastSalaryAt;
    saveCb();
    return {
      handled: true,
      reply: `تم صرف راتبك بنجاح: **${formatMoney(earned, sym)}**`,
      embed: {
        title: 'إشعار صرف الراتب الدوري',
        color: emerald,
        fields: [
          { name: 'الراتب الأساسي', value: formatMoney(cfg.salaryAmount, sym), inline: true },
          { name: 'حافز الأداء', value: formatMoney(bonus, sym), inline: true },
          { name: 'الصافي المودع', value: `**${formatMoney(earned, sym)}**`, inline: true },
        ],
        footer: { text: `الرصيد في المحفظة: ${formatMoney(acc.wallet, sym)}` },
      },
    };
  }

  if (cmd === 'deposit') {
    const amtRaw = (args[0] || '').toLowerCase();
    const amount = amtRaw === 'all' || amtRaw === 'الكل' ? acc.wallet : Math.floor(Number(amtRaw));
    if (!Number.isFinite(amount) || amount <= 0 || amount > acc.wallet) {
      return {
        handled: true,
        reply: `أدخل مبلغاً صحيحاً للإيداع (الحد المتاح: **${formatMoney(acc.wallet, sym)}**).`,
      };
    }
    acc.wallet -= amount;
    acc.bank += amount;
    acc.updatedAt = new Date(now).toISOString();
    saveCb();
    return {
      handled: true,
      reply: `تم إيداع **${formatMoney(amount, sym)}** في حسابك البنكي الآمن.`,
      embed: {
        title: 'عملية إيداع ناجحة',
        color: emerald,
        fields: [
          { name: 'المبلغ المودع', value: formatMoney(amount, sym), inline: true },
          { name: 'المحفظة', value: formatMoney(acc.wallet, sym), inline: true },
          { name: 'البنك الآمن', value: `**${formatMoney(acc.bank, sym)}**`, inline: true },
        ],
      },
    };
  }

  if (cmd === 'withdraw') {
    const amtRaw = (args[0] || '').toLowerCase();
    const amount = amtRaw === 'all' || amtRaw === 'الكل' ? acc.bank : Math.floor(Number(amtRaw));
    if (!Number.isFinite(amount) || amount <= 0 || amount > acc.bank) {
      return {
        handled: true,
        reply: `أدخل مبلغاً صحيحاً للسحب (المتاح بالبنك: **${formatMoney(acc.bank, sym)}**).`,
      };
    }
    acc.bank -= amount;
    acc.wallet += amount;
    acc.updatedAt = new Date(now).toISOString();
    saveCb();
    return {
      handled: true,
      reply: `تم سحب **${formatMoney(amount, sym)}** إلى محفظتك.`,
      embed: {
        title: 'عملية سحب ناجحة',
        color: emerald,
        fields: [
          { name: 'المبلغ المسحوب', value: formatMoney(amount, sym), inline: true },
          { name: 'المحفظة', value: `**${formatMoney(acc.wallet, sym)}**`, inline: true },
          { name: 'البنك الآمن', value: formatMoney(acc.bank, sym), inline: true },
        ],
      },
    };
  }

  if (cmd === 'transfer') {
    const targetId = parseMentionId(args[0]);
    const amount = Math.floor(Number(args[1]));
    if (!targetId || targetId === actorId) {
      return {
        handled: true,
        reply: `استخدام صحيح: \`${bot.prefix}${cfg.shortcuts.transfer} @العضو المبلغ\``,
      };
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > acc.wallet) {
      return {
        handled: true,
        reply: `رصيد المحفظة غير كافٍ للتحويل (المتاح: **${formatMoney(acc.wallet, sym)}**).`,
      };
    }
    const tax = Math.floor((amount * cfg.transferTaxPct) / 100);
    const net = Math.max(1, amount - tax);
    const receiver = getOrCreateBankAccount(cfg, targetId, args[0].replace(/[<@!>]/g, ''));
    acc.wallet -= amount;
    receiver.wallet += net;
    acc.updatedAt = new Date(now).toISOString();
    receiver.updatedAt = acc.updatedAt;
    saveCb();
    return {
      handled: true,
      reply: `تم تحويل **${formatMoney(net, sym)}** بنجاح (بعد ضريبة ${formatMoney(tax, sym)}).`,
      embed: {
        title: 'إيصال تحويل مالي',
        color: emerald,
        fields: [
          { name: 'المرسل', value: acc.username, inline: true },
          { name: 'المستلم', value: `<@${targetId}>`.includes(targetId) && /^\d{15,22}$/.test(targetId) ? `<@${targetId}>` : receiver.username, inline: true },
          { name: 'المبلغ الصافي', value: `**${formatMoney(net, sym)}**`, inline: true },
          { name: 'الضريبة', value: `${formatMoney(tax, sym)} (${cfg.transferTaxPct}%)`, inline: true },
          { name: 'محفظتك المتبقية', value: formatMoney(acc.wallet, sym), inline: true },
        ],
      },
    };
  }

  if (cmd === 'rob') {
    if (!cfg.robEnabled) {
      return { handled: true, reply: 'ميزة النهب معطلة حالياً من لوحة إعدادات البنك.' };
    }
    const last = acc.lastRobAt ? new Date(acc.lastRobAt).getTime() : 0;
    const remaining = 30 * 60 * 1000 - (now - last);
    if (remaining > 0) {
      return { handled: true, reply: `انتظر **${formatRemaining(remaining)}** قبل المحاولة مرة أخرى.` };
    }
    const targetId = parseMentionId(args[0]);
    if (!targetId || targetId === actorId) {
      return { handled: true, reply: `استخدام صحيح: \`${bot.prefix}${cfg.shortcuts.rob} @العضو\`` };
    }
    const target = cfg.accounts?.[targetId];
    if (!target || target.wallet < 50) {
      return { handled: true, reply: 'محفظة هذا العضو محمية أو لا تحتوي على رصيد كافٍ للنهب.' };
    }
    acc.lastRobAt = new Date(now).toISOString();
    const success = Math.random() * 100 < cfg.robSuccessRatePct;
    if (success) {
      const stolen = Math.max(20, Math.floor(target.wallet * (0.15 + Math.random() * 0.25)));
      target.wallet = Math.max(0, target.wallet - stolen);
      acc.wallet += stolen;
      saveCb();
      return {
        handled: true,
        reply: `نجحت العملية — تم الاستحواذ على **${formatMoney(stolen, sym)}**.`,
        embed: {
          title: 'عملية نهب ناجحة',
          color: gold,
          description: `استحوذت على **${formatMoney(stolen, sym)}** من محفظة **${target.username}** غير المؤمّنة.`,
        },
      };
    }
    const fine = Math.min(acc.wallet, Math.max(25, Math.floor(acc.wallet * 0.12)));
    acc.wallet = Math.max(0, acc.wallet - fine);
    target.wallet += fine;
    saveCb();
    return {
      handled: true,
      reply: `فشلت المحاولة وغُرّمت بمبلغ **${formatMoney(fine, sym)}**.`,
      embed: {
        title: 'تم إحباط المحاولة',
        color: accent,
        description: `تم فرض غرامة **${formatMoney(fine, sym)}** وتحويلها تعويضاً لصاحب الحساب.`,
      },
    };
  }

  if (cmd === 'top') {
    const entries = Object.values(cfg.accounts || {})
      .map((a) => ({ username: a.username, total: a.wallet + a.bank }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
    const lines =
      entries.length > 0
        ? entries.map((e, i) => `**#${i + 1}** · ${e.username} — **${formatMoney(e.total, sym)}**`).join('\n')
        : 'لا توجد حسابات مسجلة بعد.';
    return {
      handled: true,
      reply: `قائمة أغنى الأعضاء (${cfg.currencyName})`,
      embed: {
        title: `لوحة المتصدرين — ${cfg.currencyName} (${sym})`,
        color: gold,
        description: lines,
        footer: { text: `${bot.name} · تحديث فوري` },
        timestamp: new Date().toISOString(),
      },
    };
  }

  return { handled: false, reply: '' };
}

function getOrCreateStreakAccount(cfg: BotStreakConfig, userId: string, username: string): BotStreakAccount {
  const accounts = cfg.accounts || (cfg.accounts = {});
  let acc = accounts[userId];
  if (!acc) {
    acc = {
      userId,
      username: username || 'عضو',
      currentStreak: 0,
      bestStreak: 0,
      totalMessages: 0,
      rewardBalance: 0,
      freezesLeft: cfg.defaultFreezes,
      updatedAt: new Date().toISOString(),
    };
    accounts[userId] = acc;
  } else if (username && acc.username !== username) {
    acc.username = username;
  }
  return acc;
}

export function recordStreakMessageActivity(
  bot: CloudBot,
  userId: string,
  username: string,
  saveCb: () => void
): { leveledUp: boolean; milestoneReached?: number; rewardGranted?: number; account: BotStreakAccount } {
  const cfg = ensureStreakDefaults(bot);
  const acc = getOrCreateStreakAccount(cfg, userId, username);
  const now = Date.now();
  acc.totalMessages += 1;
  acc.lastMessageAt = new Date(now).toISOString();

  const lastCheck = acc.lastCheckInAt ? new Date(acc.lastCheckInAt).getTime() : 0;
  const elapsed = now - lastCheck;

  let leveledUp = false;
  let milestoneReached: number | undefined;
  let rewardGranted = 0;

  // Count a fresh daily streak if at least 20h passed (or first check-in)
  if (!lastCheck || elapsed >= 20 * HOUR_MS) {
    if (lastCheck && elapsed > 48 * HOUR_MS) {
      if (acc.freezesLeft > 0) {
        acc.freezesLeft -= 1;
        acc.currentStreak += 1;
      } else {
        acc.currentStreak = 1;
      }
    } else {
      acc.currentStreak += 1;
    }
    acc.bestStreak = Math.max(acc.bestStreak, acc.currentStreak);
    acc.lastCheckInAt = new Date(now).toISOString();
    rewardGranted = cfg.dailyReward;
    if (cfg.milestoneStep > 0 && acc.currentStreak % cfg.milestoneStep === 0) {
      milestoneReached = acc.currentStreak;
      rewardGranted += cfg.milestoneBonus;
    }
    acc.rewardBalance += rewardGranted;
    leveledUp = true;
  }
  acc.updatedAt = new Date(now).toISOString();
  saveCb();
  return { leveledUp, milestoneReached, rewardGranted, account: acc };
}

export function resolveStreakCommandFromRaw(cfg: BotStreakConfig, rawCmd: string): string | null {
  const clean = rawCmd.trim().toLowerCase();
  const s = cfg.shortcuts;
  const map: Record<string, string> = {
    [s.streak.toLowerCase()]: 'streak',
    streak: 'streak',
    ستريك: 'streak',
    ستريكي: 'streak',

    [s.claim.toLowerCase()]: 'claim',
    claim: 'claim',
    daily: 'claim',
    يومي: 'claim',
    تسجيل: 'claim',

    [s.top.toLowerCase()]: 'top',
    top: 'top',
    topstreak: 'top',
    توب: 'top',
    توب_ستريك: 'top',

    [s.freeze.toLowerCase()]: 'freeze',
    freeze: 'freeze',
    تجميد: 'freeze',

    [s.restore.toLowerCase()]: 'restore',
    restore: 'restore',
    استعادة: 'restore',

    help: 'help',
    اوامر: 'help',
    أوامر: 'help',
  };
  return map[clean] || null;
}

export function executeStreakBotCommand(
  bot: CloudBot,
  rawCmd: string,
  _args: string[],
  actorId: string,
  actorName: string,
  saveCb: () => void
): EconomyBotReply {
  const cfg = ensureStreakDefaults(bot);
  const cmd = resolveStreakCommandFromRaw(cfg, rawCmd);
  if (!cmd) return { handled: false, reply: '' };

  const acc = getOrCreateStreakAccount(cfg, actorId, actorName);
  const sym = cfg.currencySymbol;
  const accent = 0xdc2626;
  const emerald = 0x10b981;
  const gold = 0xf59e0b;

  if (cmd === 'help') {
    const sc = cfg.shortcuts;
    return {
      handled: true,
      reply: `أوامر بوت الستريك **${bot.name}**`,
      embed: {
        title: `نظام الستريك اليومي — ${cfg.currencyName} (${sym})`,
        color: accent,
        description: [
          `• \`${bot.prefix}${sc.streak}\` — عرض عداد الستريك وأعلى رقم قياسي`,
          `• \`${bot.prefix}${sc.claim}\` — تسجيل الحضور اليومي وكسب **${formatMoney(cfg.dailyReward, sym)}**`,
          `• \`${bot.prefix}${sc.top}\` — لوحة أعلى ستريكات في السيرفر`,
          `• \`${bot.prefix}${sc.freeze}\` — عرض أو تفعيل درع حماية الستريك`,
          `• مكافأة الإنجاز: كل **${cfg.milestoneStep} أيام** تحصل على **+${formatMoney(cfg.milestoneBonus, sym)}**`,
        ].join('\n'),
        footer: { text: `${bot.name} · حساب تلقائي للرسائل: ${cfg.autoCountMessages ? 'مفعّل' : 'متوقف'}` },
      },
    };
  }

  if (cmd === 'streak') {
    return {
      handled: true,
      reply: `ستريك **${acc.username}**: **${acc.currentStreak}** يوم (أعلى رقم: **${acc.bestStreak}**)`,
      embed: {
        title: `سجل الستريك — ${acc.username}`,
        color: accent,
        fields: [
          { name: 'الستريك الحالي', value: `**${acc.currentStreak} يوم**`, inline: true },
          { name: 'أعلى رقم قياسي', value: `**${acc.bestStreak} يوم**`, inline: true },
          { name: 'دروع التجميد', value: `**${acc.freezesLeft}**`, inline: true },
          { name: 'إجمالي الرسائل', value: `${acc.totalMessages.toLocaleString('en-US')}`, inline: true },
          { name: 'رصيد المكافآت', value: `**${formatMoney(acc.rewardBalance, sym)}**`, inline: true },
        ],
      },
    };
  }

  if (cmd === 'claim') {
    const res = recordStreakMessageActivity(bot, actorId, actorName, saveCb);
    if (!res.leveledUp) {
      const last = res.account.lastCheckInAt ? new Date(res.account.lastCheckInAt).getTime() : Date.now();
      const remain = Math.max(0, 20 * HOUR_MS - (Date.now() - last));
      return {
        handled: true,
        reply: `تم تسجيل ستريك اليوم مسبقاً — الموعد القادم بعد **${formatRemaining(remain)}**.`,
        embed: {
          title: 'حضور اليوم مسجّل بالفعل',
          color: gold,
          description: `ستريكك الحالي محفوظ عند **${res.account.currentStreak} يوم**.\nعد بعد: **${formatRemaining(remain)}**`,
        },
      };
    }
    return {
      handled: true,
      reply: `تم تسجيل ستريك اليوم **#${res.account.currentStreak}** (+${formatMoney(res.rewardGranted || 0, sym)})`,
      embed: {
        title: res.milestoneReached ? `إنجاز جديد: ${res.milestoneReached} يوم متواصل!` : 'تم تحديث الستريك اليومي',
        color: emerald,
        fields: [
          { name: 'الستريك الحالي', value: `**${res.account.currentStreak} يوم**`, inline: true },
          { name: 'المكافأة المضافة', value: `**${formatMoney(res.rewardGranted || 0, sym)}**`, inline: true },
          { name: 'إجمالي المكافآت', value: formatMoney(res.account.rewardBalance, sym), inline: true },
        ],
      },
    };
  }

  if (cmd === 'freeze') {
    return {
      handled: true,
      reply: `لديك **${acc.freezesLeft}** درع تجميد لحماية الستريك.`,
      embed: {
        title: 'دروع حماية الستريك',
        color: gold,
        description: `يتوفر لديك **${acc.freezesLeft}** درع تجميد.\nعند غيابك أكثر من يوم واحد يتم استهلاك درع واحد تلقائياً حتى لا ينقطع ستريكك.`,
      },
    };
  }

  if (cmd === 'restore') {
    if (acc.freezesLeft <= 0) {
      return { handled: true, reply: 'لا تملك دروع تجميد متبقية لاستعادة الستريك.' };
    }
    acc.freezesLeft -= 1;
    acc.currentStreak = Math.max(acc.currentStreak, acc.bestStreak);
    acc.updatedAt = new Date().toISOString();
    saveCb();
    return {
      handled: true,
      reply: `تمت استعادة ستريكك إلى **${acc.currentStreak} يوم** (المتبقي من الدروع: ${acc.freezesLeft}).`,
    };
  }

  if (cmd === 'top') {
    const entries = Object.values(cfg.accounts || {})
      .sort((a, b) => b.currentStreak - a.currentStreak || b.bestStreak - a.bestStreak)
      .slice(0, 10);
    const lines =
      entries.length > 0
        ? entries
            .map(
              (e, i) =>
                `**#${i + 1}** · ${e.username} — **${e.currentStreak} يوم** (أعلى: ${e.bestStreak} · ${formatMoney(e.rewardBalance, sym)})`
            )
            .join('\n')
        : 'لا توجد ستريكات مسجلة بعد.';
    return {
      handled: true,
      reply: 'قائمة متصدري الستريك',
      embed: {
        title: 'لوحة متصدري الستريك اليومي',
        color: gold,
        description: lines,
        timestamp: new Date().toISOString(),
      },
    };
  }

  return { handled: false, reply: '' };
}

interface CuratedAvatarTheme {
  id: string;
  category: Exclude<AvatarCategory, 'all'>;
  titleAr: string;
  c1: string;
  c2: string;
  accent: string;
  ring: string;
  glyph: string;
  partnerGlyph?: string;
}

const CURATED_AVATAR_THEMES: CuratedAvatarTheme[] = [
  { id: 'match-crimson', category: 'matching', titleAr: 'ماتشينق شتوي قرمزي · 01', c1: '#1a060b', c2: '#7f1d1d', accent: '#f87171', ring: '#fecaca', glyph: 'I', partnerGlyph: 'II' },
  { id: 'match-moon', category: 'matching', titleAr: 'ماتشينق القمر والظل · 02', c1: '#090d16', c2: '#1e3a8a', accent: '#93c5fd', ring: '#e0f2fe', glyph: 'A', partnerGlyph: 'Z' },
  { id: 'match-obsidian', category: 'matching', titleAr: 'ماتشينق ملكي أسود وذهبي · 03', c1: '#0c0a09', c2: '#451a03', accent: '#fbbf24', ring: '#fef3c7', glyph: 'K', partnerGlyph: 'Q' },
  { id: 'boys-shadow', category: 'boys', titleAr: 'أفتار شبابي داكن · 01', c1: '#09090b', c2: '#3f3f46', accent: '#e4e4e7', ring: '#71717a', glyph: 'VX' },
  { id: 'boys-crimson', category: 'boys', titleAr: 'أفتار شبابي ناري · 02', c1: '#140507', c2: '#991b1b', accent: '#fca5a5', ring: '#ef4444', glyph: 'AX' },
  { id: 'girls-rose', category: 'girls', titleAr: 'أفتار بناتي روز ناعم · 01', c1: '#1f0814', c2: '#9d174d', accent: '#f9a8d4', ring: '#fbcfe8', glyph: 'RL' },
  { id: 'girls-frost', category: 'girls', titleAr: 'أفتار بناتي ثلجي نقي · 02', c1: '#0c1524', c2: '#0284c7', accent: '#bae6fd', ring: '#e0f2fe', glyph: 'IC' },
  { id: 'anime-ruby', category: 'anime', titleAr: 'أفتار أنمي قرمزي · 01', c1: '#19050b', c2: '#be123c', accent: '#fda4af', ring: '#ffe4e6', glyph: '桜' },
  { id: 'anime-cyber', category: 'anime', titleAr: 'أفتار أنمي سايبر · 02', c1: '#0b0618', c2: '#6d28d9', accent: '#c4b5fd', ring: '#ddd6fe', glyph: '光' },
  { id: 'dark-eclipse', category: 'dark', titleAr: 'أفتار دارك إكليبس · 01', c1: '#050507', c2: '#1f2937', accent: '#9ca3af', ring: '#f3f4f6', glyph: '01' },
  { id: 'winter-snow', category: 'winter', titleAr: 'أفتار كريسماس شتوي · 01', c1: '#12070a', c2: '#991b1b', accent: '#ffffff', ring: '#fecdd3', glyph: '✦' },
  { id: 'minimal-line', category: 'minimal', titleAr: 'أفتار مينيمال راقي · 01', c1: '#111827', c2: '#374151', accent: '#f8fafc', ring: '#94a3b8', glyph: 'AE' },
];

function escXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSvgToPng(svg: string): Buffer {
  const resvg = new Resvg(svg, {
    font: {
      fontFiles: FONT_FILES,
      loadSystemFonts: true,
      defaultFontFamily: 'Noto Sans',
    },
  });
  return resvg.render().asPng();
}

export function renderStyledAvatarPng(theme: CuratedAvatarTheme, label: string, seed = 0): Buffer {
  const rot = (seed * 37) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${theme.c1}" />
        <stop offset="100%" stop-color="${theme.c2}" />
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="38%" r="55%">
        <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0.38" />
        <stop offset="100%" stop-color="${theme.c1}" stop-opacity="0" />
      </radialGradient>
    </defs>
    <rect width="512" height="512" fill="url(#bg)" />
    <circle cx="256" cy="210" r="240" fill="url(#glow)" />
    <g transform="rotate(${rot} 256 256)" opacity="0.22">
      <circle cx="256" cy="256" r="196" fill="none" stroke="${theme.ring}" stroke-width="2" stroke-dasharray="14 10" />
      <circle cx="256" cy="256" r="158" fill="none" stroke="${theme.accent}" stroke-width="1.5" />
    </g>
    <circle cx="256" cy="256" r="142" fill="${theme.c1}" fill-opacity="0.58" stroke="${theme.ring}" stroke-opacity="0.65" stroke-width="2.5" />
    <text x="256" y="280" text-anchor="middle" fill="#ffffff" font-size="96" font-weight="700" font-family="Noto Sans, DejaVu Sans, sans-serif">${escXml(label)}</text>
    <text x="256" y="458" text-anchor="middle" fill="${theme.ring}" fill-opacity="0.72" font-size="16" font-weight="700" letter-spacing="4">${escXml(theme.category.toUpperCase())}</text>
  </svg>`;
  return renderSvgToPng(svg);
}

export function renderStyledBannerPng(theme: CuratedAvatarTheme): Buffer {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="360" viewBox="0 0 960 360">
    <defs>
      <linearGradient id="bgb" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${theme.c1}" />
        <stop offset="55%" stop-color="${theme.c2}" />
        <stop offset="100%" stop-color="${theme.c1}" />
      </linearGradient>
      <radialGradient id="gl" cx="76%" cy="50%" r="48%">
        <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0.45" />
        <stop offset="100%" stop-color="${theme.c1}" stop-opacity="0" />
      </radialGradient>
    </defs>
    <rect width="960" height="360" fill="url(#bgb)" />
    <rect width="960" height="360" fill="url(#gl)" />
    <circle cx="755" cy="180" r="118" fill="none" stroke="${theme.ring}" stroke-opacity="0.45" stroke-width="2" />
    <circle cx="755" cy="180" r="88" fill="${theme.c1}" fill-opacity="0.45" stroke="${theme.accent}" stroke-opacity="0.75" stroke-width="2" />
    <text x="755" y="198" text-anchor="middle" fill="#ffffff" font-size="60" font-weight="700">${escXml(theme.glyph)}</text>
    <line x1="64" y1="242" x2="360" y2="242" stroke="${theme.accent}" stroke-width="2" stroke-opacity="0.65" />
    <text x="64" y="168" fill="#ffffff" font-size="44" font-weight="700">${escXml(theme.category.toUpperCase())} PROFILE</text>
    <text x="64" y="212" fill="${theme.ring}" fill-opacity="0.88" font-size="22" font-weight="700">${escXml(theme.titleAr)}</text>
  </svg>`;
  return renderSvgToPng(svg);
}

export function buildAvatarPublishPayload(
  bot: CloudBot,
  requestedCategory?: AvatarCategory,
  mode: 'avatar' | 'profile' | 'banner' | 'match' = 'profile'
): {
  reply: string;
  embed: DiscordEmbedShape;
  fileAttachments: Array<{ name: string; buffer: Buffer; mimeType: string }>;
  customItem?: BotAvatarAsset;
} {
  const cfg = ensureAvatarDefaults(bot);
  const category = requestedCategory || cfg.category || 'all';
  const customPool = (cfg.customItems || []).filter((it) => category === 'all' || it.category === category);
  const idx = Number(cfg.lastPublishedIndex || 0);
  cfg.lastPublishedIndex = idx + 1;
  cfg.publishedCount = Number(cfg.publishedCount || 0) + 1;
  cfg.lastPublishedAt = new Date().toISOString();

  if (customPool.length > 0 && idx % 2 === 0) {
    const item = customPool[idx % customPool.length];
    return {
      reply: cfg.includeCaption ? `**${item.title}** · قسم \`${item.category}\`` : '',
      embed: {
        title: item.title,
        color: 0xdc2626,
        image: { url: mode === 'banner' && item.bannerUrl ? item.bannerUrl : item.avatarUrl },
        footer: { text: `${bot.name} · نشر تلقائي منظم (${cfg.autoIntervalMin} دقيقة)` },
        timestamp: cfg.lastPublishedAt,
      },
      fileAttachments: [],
      customItem: item,
    };
  }

  const themePool =
    category === 'all' ? CURATED_AVATAR_THEMES : CURATED_AVATAR_THEMES.filter((t) => t.category === category);
  const pool = themePool.length > 0 ? themePool : CURATED_AVATAR_THEMES;
  const theme = pool[idx % pool.length];

  const files: Array<{ name: string; buffer: Buffer; mimeType: string }> = [];
  if (mode === 'banner') {
    files.push({
      name: `profile-banner-${theme.id}.png`,
      buffer: renderStyledBannerPng(theme),
      mimeType: 'image/png',
    });
  } else if (mode === 'match' || theme.category === 'matching') {
    files.push({
      name: `match-1-${theme.id}.png`,
      buffer: renderStyledAvatarPng(theme, theme.glyph, idx),
      mimeType: 'image/png',
    });
    files.push({
      name: `match-2-${theme.id}.png`,
      buffer: renderStyledAvatarPng(theme, theme.partnerGlyph || 'II', idx + 3),
      mimeType: 'image/png',
    });
    if (cfg.includeBanner) {
      files.push({
        name: `match-banner-${theme.id}.png`,
        buffer: renderStyledBannerPng(theme),
        mimeType: 'image/png',
      });
    }
  } else {
    files.push({
      name: `avatar-${theme.id}.png`,
      buffer: renderStyledAvatarPng(theme, theme.glyph, idx),
      mimeType: 'image/png',
    });
    if (mode === 'profile' && cfg.includeBanner) {
      files.push({
        name: `banner-${theme.id}.png`,
        buffer: renderStyledBannerPng(theme),
        mimeType: 'image/png',
      });
    }
  }

  return {
    reply: cfg.includeCaption ? `**${theme.titleAr}** · قسم \`${theme.category}\`` : '',
    embed: {
      title: theme.titleAr,
      color: 0xdc2626,
      description:
        mode === 'match' || theme.category === 'matching'
          ? 'طقم بروفايلات متناسقة جاهز للاستخدام المباشر بدون حقوق مائية.'
          : 'أفتار وبروفايل عالي الدقة جاهز للاستخدام المباشر.',
      footer: { text: `${bot.name} · المنشورات: ${cfg.publishedCount}` },
      timestamp: cfg.lastPublishedAt,
    },
    fileAttachments: files,
  };
}

export function resolveAvatarCommandFromRaw(cfg: BotAvatarConfig, rawCmd: string): 'avatar' | 'profile' | 'banner' | 'match' | 'help' | null {
  const clean = rawCmd.trim().toLowerCase();
  const s = cfg.shortcuts;
  const map: Record<string, 'avatar' | 'profile' | 'banner' | 'match' | 'help'> = {
    [s.avatar.toLowerCase()]: 'avatar',
    avatar: 'avatar',
    av: 'avatar',
    افتار: 'avatar',
    أفتار: 'avatar',
    صورة: 'avatar',

    [s.profile.toLowerCase()]: 'profile',
    profile: 'profile',
    بروفايل: 'profile',
    بروفايلات: 'profile',

    [s.banner.toLowerCase()]: 'banner',
    banner: 'banner',
    بانر: 'banner',
    بنر: 'banner',

    [s.match.toLowerCase()]: 'match',
    match: 'match',
    matching: 'match',
    ماتش: 'match',
    ماتشينق: 'match',
    ثنائي: 'match',

    help: 'help',
    اوامر: 'help',
    أوامر: 'help',
  };
  return map[clean] || null;
}

export function executeAvatarBotCommand(
  bot: CloudBot,
  rawCmd: string,
  args: string[],
  saveCb: () => void
): EconomyBotReply {
  const cfg = ensureAvatarDefaults(bot);
  const cmd = resolveAvatarCommandFromRaw(cfg, rawCmd);
  if (!cmd) return { handled: false, reply: '' };

  if (cmd === 'help') {
    const sc = cfg.shortcuts;
    return {
      handled: true,
      reply: `أوامر بوت الأفتار والبروفايلات **${bot.name}**`,
      embed: {
        title: 'نظام الأفتار والنشر التلقائي (كل 5 دقائق)',
        color: 0xdc2626,
        description: [
          `• \`${bot.prefix}${sc.avatar} [category]\` — نشر أفتار عالي الدقة`,
          `• \`${bot.prefix}${sc.profile} [category]\` — نشر طقم أفتار + بانر متناسق`,
          `• \`${bot.prefix}${sc.banner} [category]\` — نشر بانر بروفايل`,
          `• \`${bot.prefix}${sc.match}\` — نشر بروفايلات ماتشينق ثنائية`,
          `• النشر التلقائي: **${cfg.autoEnabled ? `مفعّل كل ${cfg.autoIntervalMin} دقائق` : 'متوقف'}**`,
        ].join('\n'),
      },
    };
  }

  const validCat = new Set<AvatarCategory>(['all', 'matching', 'boys', 'girls', 'anime', 'dark', 'winter', 'minimal']);
  const reqCat = args[0] && validCat.has(args[0].toLowerCase() as AvatarCategory)
    ? (args[0].toLowerCase() as AvatarCategory)
    : undefined;
  const payload = buildAvatarPublishPayload(bot, reqCat, cmd);
  saveCb();
  return {
    handled: true,
    reply: payload.reply,
    embed: payload.embed,
    fileAttachments: payload.fileAttachments,
  };
}

const avatarTimers = new Map<string, NodeJS.Timeout>();

export function stopAvatarAutoScheduler(botId: string): void {
  const existing = avatarTimers.get(botId);
  if (existing) {
    clearInterval(existing);
    avatarTimers.delete(botId);
  }
}

export function startAvatarAutoScheduler(
  bot: CloudBot,
  publishFn: (channelId: string, payload: ReturnType<typeof buildAvatarPublishPayload>) => Promise<void>,
  saveCb: () => void
): void {
  stopAvatarAutoScheduler(bot.id);
  const cfg = ensureAvatarDefaults(bot);
  if (bot.templateId !== 'discord-avatar-auto' || !cfg.autoEnabled || !cfg.channelId || bot.status !== 'running') {
    return;
  }
  const intervalMs = Math.max(MIN_5_MS, Number(cfg.autoIntervalMin || 5) * 60 * 1000);
  const timer = setInterval(() => {
    const liveCfg = ensureAvatarDefaults(bot);
    if (bot.status !== 'running' || !liveCfg.autoEnabled || !liveCfg.channelId) {
      stopAvatarAutoScheduler(bot.id);
      return;
    }
    const payload = buildAvatarPublishPayload(bot, liveCfg.category, liveCfg.category === 'matching' ? 'match' : 'profile');
    saveCb();
    void publishFn(liveCfg.channelId, payload).catch(() => undefined);
  }, intervalMs);
  if (typeof timer.unref === 'function') timer.unref();
  avatarTimers.set(bot.id, timer);
}
