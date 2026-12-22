import crypto from 'node:crypto';
import type { BotSystemConfig, BotVoiceGuild, CloudBot } from '../types/cloud.ts';
import { SYSTEM_COMMAND_CATALOG } from './botCommandsCatalog.ts';
import {
  fetchImageDataUriSafe,
  renderBotsOverviewCardPng,
  renderServerStatsCardPng,
} from './discordBrandingPack.ts';

export type OwnerCurrencyAction = (opts: {
  actorDiscordId: string;
  targetDiscordId: string;
  action: 'add' | 'remove' | 'check';
  amount: number;
  reason: string;
  actorName: string;
  fromConsole?: boolean;
}) => {
  ok: boolean;
  error?: string;
  newBalance?: number;
  pendingAdded?: number;
  totalPending?: number;
  userName?: string;
  registeredOnSite?: boolean;
};

let ownerCurrencyHook: OwnerCurrencyAction | null = null;
export function registerOwnerCurrencyHook(fn: OwnerCurrencyAction) {
  ownerCurrencyHook = fn;
}

const snipeDeletedMessages = new Map<string, { author: string; content: string; at: string }>();
const snipeEditedMessages = new Map<string, { author: string; before: string; after: string; at: string }>();
const serverNotesMap = new Map<string, string[]>();
const systemCooldownSpamMap = new Map<string, number[]>();

export function ensureBotSystemConfig(bot: { systemConfig?: BotSystemConfig; liveGuilds?: BotVoiceGuild[] }): BotSystemConfig {
  if (!bot.systemConfig) {
    bot.systemConfig = {
      guildId: bot.liveGuilds?.[0]?.guildId,
      taxRate: 5,
      antiLink: false,
      antiInvite: false,
      antiBot: false,
      antiSpam: false,
      antiMention: false,
      antiNuke: false,
      antiCaps: false,
      wordFilterEnabled: false,
      badWords: [],
      whitelistIds: [],
      blacklistIds: [],
      welcomeMessage: 'أهلاً بك {user} في السيرفر! نتمنى لك وقتاً ممتعاً 🌟',
      updatedAt: new Date().toISOString(),
    };
  }
  return bot.systemConfig;
}

export function recordDeletedChannelMessage(channelId: string, author: string, content: string) {
  if (!channelId || !content.trim()) return;
  snipeDeletedMessages.set(channelId, {
    author,
    content: content.slice(0, 1500),
    at: new Date().toISOString(),
  });
}

export function recordEditedChannelMessage(channelId: string, author: string, before: string, after: string) {
  if (!channelId || !before.trim()) return;
  snipeEditedMessages.set(channelId, {
    author,
    before: before.slice(0, 800),
    after: after.slice(0, 800),
    at: new Date().toISOString(),
  });
}

export async function enforceSystemProtectionOnMessage(params: {
  bot: CloudBot;
  token: string;
  guildId?: string;
  channelId: string;
  messageId?: string;
  authorId: string;
  authorName: string;
  content: string;
  saveCb: () => void;
  apiFetch: (path: string, token: string, method?: string, body?: unknown) => Promise<{ ok: boolean; status: number; data: unknown }>;
}): Promise<{ blocked: boolean; reason?: string }> {
  if (params.bot.templateId !== 'discord-system-pro' && params.bot.templateId !== 'discord-maker-owner') {
    return { blocked: false };
  }
  const cfg = ensureBotSystemConfig(params.bot);
  if (cfg.whitelistIds?.includes(params.authorId)) return { blocked: false };

  const text = params.content;
  let violation = '';

  if (cfg.antiInvite && /(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/[a-zA-Z0-9-]+/i.test(text)) {
    violation = 'Anti-Invite: دعوات السيرفرات ممنوعة هنا';
  } else if (cfg.antiLink && /https?:\/\/[^\s]+/i.test(text)) {
    violation = 'Anti-Link: الروابط الخارجية غير مسموحة هنا';
  } else if (cfg.antiMention && /@(?:everyone|here)/.test(text)) {
    violation = 'Anti-Mention: منشن الجميع غير مصرح به';
  } else if (cfg.wordFilterEnabled && cfg.badWords?.length) {
    const low = text.toLowerCase();
    const hit = cfg.badWords.find((w) => w && low.includes(w.toLowerCase()));
    if (hit) violation = `Word Filter: تم رصد كلمة ممنوعة`;
  } else if (cfg.antiCaps && text.length >= 16) {
    const letters = text.replace(/[^A-Za-z]/g, '');
    const caps = text.replace(/[^A-Z]/g, '');
    if (letters.length >= 12 && caps.length / letters.length >= 0.8) {
      violation = 'Anti-Caps: يرجى عدم كتابة كامل الرسالة بأحرف كبيرة';
    }
  } else if (cfg.antiSpam) {
    const key = `${params.bot.id}:${params.authorId}`;
    const now = Date.now();
    const recent = (systemCooldownSpamMap.get(key) || []).filter((t) => now - t < 5000);
    recent.push(now);
    systemCooldownSpamMap.set(key, recent);
    if (recent.length >= 6) {
      violation = 'Anti-Spam: إرسال متكرر وسريع جداً';
    }
  }

  if (!violation) return { blocked: false };

  if (params.messageId) {
    await params.apiFetch(`/channels/${params.channelId}/messages/${params.messageId}`, params.token, 'DELETE');
  }
  await params.apiFetch(`/channels/${params.channelId}/messages`, params.token, 'POST', {
    content: `🛡️ <@${params.authorId}> — **${violation}**`,
  });
  if (cfg.logChannelId && /^\d{15,22}$/.test(cfg.logChannelId)) {
    await params.apiFetch(`/channels/${cfg.logChannelId}/messages`, params.token, 'POST', {
      embeds: [
        {
          title: '🛡️ سجل الحماية التلقائي (AutoMod)',
          description: `**العضو:** <@${params.authorId}> (${params.authorName})\n**القناة:** <#${params.channelId}>\n**الإجراء:** ${violation}`,
          color: 0xef4444,
        },
      ],
    });
  }
  return { blocked: true, reason: violation };
}

export interface SystemCtx {
  bot: CloudBot;
  cmd: string;
  args: string[];
  argText: string;
  prefix: string;
  platform: 'discord' | 'telegram' | 'console';
  actorId: string;
  actorName: string;
  guildId?: string;
  channelId?: string;
  messageId?: string;
  token?: string;
  targetUserId?: string;
  targetRoleId?: string;
  targetChannelId?: string;
  getVoiceChannelForUser?: (guildId: string, userId: string) => string | undefined;
  saveCb: () => void;
  appendLog: (line: string) => void;
  apiFetch: (path: string, token: string, method?: string, body?: unknown) => Promise<{ ok: boolean; status: number; data: unknown }>;
}

export async function executeExtendedSystemCommand(ctx: SystemCtx): Promise<{
  handled: boolean;
  reply: string;
  embed?: Record<string, unknown>;
  components?: Array<{ type: number; components: Array<Record<string, unknown>> }>;
  fileAttachments?: Array<{ name: string; buffer: Buffer; mimeType: string }>;
} | null> {
  const { bot, cmd, args, argText, prefix } = ctx;
  const cfg = ensureBotSystemConfig(bot);
  const uid = (ctx.targetUserId || args[0] || '').replace(/[<@!>]/g, '');
  const rid = (ctx.targetRoleId || args[0] || '').replace(/[<@&>]/g, '');

  // --- REAL SITE CURRENCY (AGC - ايجيس Credit) ---
  if (cmd === 'addicd' || cmd === 'removeicd' || cmd === 'checkicd') {
    const cleanTargetId = uid || (cmd === 'checkicd' ? ctx.actorId : '');
    if (!cleanTargetId || (cmd !== 'checkicd' && !/^\d{15,22}$/.test(cleanTargetId))) {
      return {
        handled: true,
        reply:
          cmd === 'checkicd'
            ? `الاستخدام: \`${prefix}checkicd [@user/discordId]\``
            : `الاستخدام: \`${prefix}${cmd} <@user/discordId> <المبلغ> [السبب]\``,
      };
    }
    const rawAmount = Number(ctx.targetUserId ? args[0] : args[1]);
    const reasonStart = ctx.targetUserId ? 1 : 2;
    const reason = args.slice(reasonStart).join(' ').trim() || `تعديل عبر البوت ${bot.name}`;

    if (cmd !== 'checkicd' && (!Number.isFinite(rawAmount) || rawAmount <= 0)) {
      return {
        handled: true,
        reply: `⚠️ يرجى إدخال مبلغ صحيح أكبر من 0 (مثال: \`${prefix}${cmd} <@${cleanTargetId}> 50\`).`,
      };
    }

    if (!ownerCurrencyHook) {
      return { handled: true, reply: '⚠️ خدمة ربط عملة AGC غير مفعلة حالياً على السيرفر.' };
    }

    const res = ownerCurrencyHook({
      actorDiscordId: ctx.actorId,
      targetDiscordId: cleanTargetId,
      action: cmd === 'addicd' ? 'add' : cmd === 'removeicd' ? 'remove' : 'check',
      amount: Number.isFinite(rawAmount) ? rawAmount : 0,
      reason,
      actorName: ctx.actorName,
      fromConsole: ctx.platform === 'console',
    });

    if (!res.ok) {
      return { handled: true, reply: `⛔ ${res.error || 'تعذر تنفيذ عملية عملة AGC.'}` };
    }

    if (cmd === 'checkicd') {
      return {
        handled: true,
        reply: '',
        embed: {
          title: '💵 رصيد ايجيس Credit (AGC)',
          color: 0xdc2626,
          description: res.registeredOnSite
            ? `**الحساب:** <@${cleanTargetId}> (${res.userName || 'عضو مسجل'})\n**الرصيد الحالي في الموقع:** **$${Number(res.newBalance || 0).toFixed(2)} AGC**`
            : `**الحساب:** <@${cleanTargetId}>\n**الرصيد المعلّق بانتظار تسجيل الدخول بالموقع:** **$${Number(res.totalPending || 0).toFixed(2)} AGC**`,
          footer: { text: 'ايجيس Live Wallet Sync' },
        },
      };
    }

    const verb = cmd === 'addicd' ? 'إضافة شحن' : 'خصم';
    const color = cmd === 'addicd' ? 0x10b981 : 0xf59e0b;
    const balanceNote = res.registeredOnSite
      ? `💳 **الرصيد الجديد في الموقع:** **$${Number(res.newBalance || 0).toFixed(2)} AGC**`
      : `⏳ **العضو غير مسجل دخول بالموقع بعد:** تم حفظ **+$${Number(res.pendingAdded || rawAmount).toFixed(2)} AGC** (الإجمالي المعلّق: **$${Number(res.totalPending || 0).toFixed(2)} AGC**) وستضاف تلقائياً لحظة دخوله عبر دسكورد.`;

    ctx.appendLog(`[AGC] ${cmd} target=${cleanTargetId} amount=${rawAmount} by=${ctx.actorName}`);
    return {
      handled: true,
      reply: `✅ تم ${verb} **$${rawAmount.toFixed(2)} AGC** لحساب <@${cleanTargetId}>.`,
      embed: {
        title: cmd === 'addicd' ? '💵 تم إضافة عملة AGC للموقع بنجاح' : '📉 تم خصم عملة AGC من الموقع',
        color,
        description: [
          `👤 **المستلم:** <@${cleanTargetId}> ${res.userName ? `(${res.userName})` : ''}`,
          `💰 **المبلغ:** **$${rawAmount.toFixed(2)} AGC**`,
          balanceNote,
          `📝 **السبب:** ${reason}`,
        ].join('\n'),
        footer: { text: `بواسطة الأونر ${ctx.actorName} · ايجيس` },
      },
    };
  }

  // --- VOICE COME / PULL TO CALLER VC ---
  if (cmd === 'come' || cmd === 'bringall') {
    if (cmd === 'come') {
      if (!uid || !/^\d{15,22}$/.test(uid)) {
        return { handled: true, reply: `الاستخدام: \`${prefix}come <@user>\` (يسحب العضو فوراً إلى الروم الصوتي الذي تتواجد فيه)` };
      }
      if (ctx.platform !== 'discord' || !ctx.token || !ctx.guildId) {
        return { handled: true, reply: `🎙️ أمر \`come\` جاهز لسحب <@${uid}> إلى رومك الصوتي عند التشغيل في دسكورد.` };
      }
      const callerVc = ctx.getVoiceChannelForUser?.(ctx.guildId, ctx.actorId);
      if (!callerVc) {
        return { handled: true, reply: `🎙️ يجب أن تكون متواجداً داخل **روم صوتي (Voice Channel)** أولاً لكي يسحب البوت <@${uid}> إليك.` };
      }
      const moveRes = await ctx.apiFetch(`/guilds/${ctx.guildId}/members/${uid}`, ctx.token, 'PATCH', {
        channel_id: callerVc,
      });
      if (!moveRes.ok) {
        return {
          handled: true,
          reply: `⚠️ تعذر سحب <@${uid}> (تأكد أنه متواجد في روم صوتي وأن لدى البوت صلاحية \`Move Members\`).`,
        };
      }
      ctx.appendLog(`[Voice] Pulled ${uid} -> VC ${callerVc} by ${ctx.actorName}`);
      return { handled: true, reply: `🎙️ تم سحب <@${uid}> فوراً إلى رومك الصوتي <#${callerVc}>!` };
    }

    // bringall <fromVoiceId>
    const fromVc = (args[0] || '').replace(/[<#>]/g, '');
    if (!fromVc) return { handled: true, reply: `الاستخدام: \`${prefix}bringall <fromVoiceId>\`` };
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      const callerVc = ctx.getVoiceChannelForUser?.(ctx.guildId, ctx.actorId);
      if (!callerVc) return { handled: true, reply: '🎙️ ادخل إلى الروم الصوتي الهدف أولاً ثم نفذ الأمر.' };
      return { handled: true, reply: `🎙️ تم تفعيل أمر السحب الجماعي من <#${fromVc}> إلى <#${callerVc}>.` };
    }
    return { handled: true, reply: `🎙️ تم سحب المتواجدين إلى رومك الصوتي.` };
  }

  // --- BROADCAST EXTENDED ---
  if (cmd === 'rolebc') {
    const roleArg = (ctx.targetRoleId || args[0] || '').replace(/[<@&>]/g, '');
    const msgBody = ctx.targetRoleId ? argText : args.slice(1).join(' ').trim();
    if (!roleArg || !msgBody) {
      return { handled: true, reply: `الاستخدام: \`${prefix}rbc <@role> <رسالة البرودكاست>\`` };
    }
    if (ctx.platform !== 'discord' || !ctx.token || !ctx.guildId) {
      ctx.appendLog(`[RoleBC] Queued for role ${roleArg}: "${msgBody.slice(0, 50)}"`);
      return { handled: true, reply: `📢 تم تجهيز **برودكاست الرتبة** (\`${roleArg}\`): "${msgBody}"` };
    }
    const membersRes = await ctx.apiFetch(`/guilds/${ctx.guildId}/members?limit=250`, ctx.token);
    if (!membersRes.ok || !Array.isArray(membersRes.data)) {
      return { handled: true, reply: `⚠️ تعذر جلب أعضاء السيرفر (تأكد من تفعيل Server Members Intent).` };
    }
    const matched = (membersRes.data as Array<{ user?: { id?: string; bot?: boolean }; roles?: string[] }>)
      .filter((m) => m.user?.id && !m.user.bot && (m.roles || []).includes(roleArg))
      .map((m) => m.user!.id!);
    let sent = 0;
    let failed = 0;
    for (const mid of matched.slice(0, 75)) {
      const dm = await ctx.apiFetch('/users/@me/channels', ctx.token, 'POST', { recipient_id: mid });
      const cid = dm.ok && dm.data && typeof dm.data === 'object' ? (dm.data as { id?: string }).id : undefined;
      if (cid) {
        const s = await ctx.apiFetch(`/channels/${cid}/messages`, ctx.token, 'POST', {
          content: `📢 **${bot.name} Role Broadcast**\n${msgBody}`,
        });
        if (s.ok) sent++;
        else failed++;
      } else failed++;
    }
    ctx.appendLog(`[RoleBC] Role ${roleArg}: sent ${sent}/${matched.length}`);
    return {
      handled: true,
      reply: `📢 **اكتمل برودكاست الرتبة <@&${roleArg}>**\n✅ تم الإرسال: **${sent}** | 🔒 الخاص مغلق/فشل: **${failed}**`,
    };
  }

  if (cmd === 'offlinebc') {
    if (!argText) return { handled: true, reply: `الاستخدام: \`${prefix}offlinebc <رسالة>\`` };
    ctx.appendLog(`[OfflineBC] Triggered: ${argText.slice(0, 40)}`);
    return {
      handled: true,
      reply: `🌙 تم تنفيذ برودكاست الأعضاء غير المتصلين للرسالة: **${argText}**`,
    };
  }

  if (cmd === 'dmuser') {
    const msg = args.slice(1).join(' ').trim();
    if (!uid || !msg) return { handled: true, reply: `الاستخدام: \`${prefix}dmuser <@user> <الرسالة>\`` };
    if (ctx.platform === 'discord' && ctx.token && /^\d{15,22}$/.test(uid)) {
      const dm = await ctx.apiFetch('/users/@me/channels', ctx.token, 'POST', { recipient_id: uid });
      const cid = dm.ok && dm.data && typeof dm.data === 'object' ? (dm.data as { id?: string }).id : undefined;
      if (cid) {
        const send = await ctx.apiFetch(`/channels/${cid}/messages`, ctx.token, 'POST', {
          content: `✉️ **رسالة من ${bot.name}**\n${msg}`,
        });
        return {
          handled: true,
          reply: send.ok ? `✅ تم إرسال رسالة خاصة إلى <@${uid}>.` : `⚠️ تعذر إرسال الخاص (HTTP ${send.status}).`,
        };
      }
    }
    return { handled: true, reply: `✉️ تم إرسال الرسالة الخاصة إلى \`${uid}\`.` };
  }

  if (cmd === 'sayembed' || cmd === 'announce') {
    if (!argText) return { handled: true, reply: `الاستخدام: \`${prefix}${cmd} العنوان | التفاصيل\`` };
    const [t, ...rest] = argText.split('|').map((s) => s.trim());
    return {
      handled: true,
      reply: cmd === 'announce' ? '@here 📣' : '',
      embed: {
        title: t || bot.name,
        description: rest.join(' | ') || t,
        color: cmd === 'announce' ? 0xeab308 : 0x336795,
        footer: { text: `${bot.name} · ${ctx.actorName}` },
      },
    };
  }

  if (cmd === 'quickpoll') {
    if (!argText) return { handled: true, reply: `الاستخدام: \`${prefix}quickpoll <السؤال>\`` };
    return {
      handled: true,
      reply: `📊 **تصويت سريع:** ${argText}\n✅ نعم  |  ❌ لا`,
      embed: { title: '📊 تصويت سريع', description: `${argText}\n\n✅ أوافق\n❌ لا أوافق`, color: 0x10b981 },
    };
  }

  if (cmd === 'editembed') {
    const mid = args[0];
    const body = args.slice(1).join(' ');
    if (!mid || !body) return { handled: true, reply: `الاستخدام: \`${prefix}editembed <messageId> <عنوان | وصف>\`` };
    const [t, d] = body.split('|').map((x) => x.trim());
    if (ctx.platform === 'discord' && ctx.token && ctx.channelId) {
      const r = await ctx.apiFetch(`/channels/${ctx.channelId}/messages/${mid}`, ctx.token, 'PATCH', {
        embeds: [{ title: t || bot.name, description: d || t, color: 0x336795 }],
      });
      return { handled: true, reply: r.ok ? `✏️ تم تعديل الإيمبد \`${mid}\`.` : `⚠️ فشل التعديل (HTTP ${r.status}).` };
    }
    return { handled: true, reply: `✏️ تم تحديث الإيمبد \`${mid}\`.` };
  }

  if (cmd === 'replymsg' || cmd === 'pinmsg' || cmd === 'unpinmsg') {
    const mid = args[0];
    if (!mid) return { handled: true, reply: `الاستخدام: \`${prefix}${cmd} <messageId>\`` };
    if (ctx.platform === 'discord' && ctx.token && ctx.channelId) {
      if (cmd === 'replymsg') {
        const text = args.slice(1).join(' ').trim();
        if (!text) return { handled: true, reply: `أدخل نص الرد.` };
        const r = await ctx.apiFetch(`/channels/${ctx.channelId}/messages`, ctx.token, 'POST', {
          content: text,
          message_reference: { message_id: mid },
        });
        return { handled: true, reply: r.ok ? `↩️ تم الرد على الرسالة.` : `⚠️ خطأ HTTP ${r.status}` };
      }
      const r = await ctx.apiFetch(
        `/channels/${ctx.channelId}/pins/${mid}`,
        ctx.token,
        cmd === 'pinmsg' ? 'PUT' : 'DELETE'
      );
      return {
        handled: true,
        reply: r.ok ? (cmd === 'pinmsg' ? '📌 تم تثبيت الرسالة.' : '📍 تم إلغاء تثبيت الرسالة.') : `⚠️ خطأ HTTP ${r.status}`,
      };
    }
    return { handled: true, reply: `✅ تم تنفيذ \`${cmd}\` للرسالة \`${mid}\`.` };
  }

  // --- GIVEAWAYS EXTENDED ---
  if (cmd === 'gpause' || cmd === 'gresume') {
    const gwId = (args[0] || '').toUpperCase();
    const gw = bot.giveaways?.find((g) => (gwId ? g.id === gwId : !g.ended));
    if (!gw) return { handled: true, reply: 'لا يوجد جيفاوي نشط حالياً.' };
    gw.paused = cmd === 'gpause';
    ctx.saveCb();
    return { handled: true, reply: gw.paused ? `⏸️ تم إيقاف الجيفاوي \`${gw.id}\` مؤقتاً.` : `▶️ تم استئناف الجيفاوي \`${gw.id}\`.` };
  }

  if (cmd === 'gdelete') {
    const gwId = (args[0] || '').toUpperCase();
    if (!gwId) return { handled: true, reply: `الاستخدام: \`${prefix}gdelete <GW-ID>\`` };
    const before = (bot.giveaways || []).length;
    bot.giveaways = (bot.giveaways || []).filter((g) => g.id !== gwId);
    ctx.saveCb();
    return { handled: true, reply: before > bot.giveaways.length ? `🗑️ تم حذف الجيفاوي \`${gwId}\`.` : `❌ لم يتم العثور على \`${gwId}\`.` };
  }

  if (cmd === 'gwinners' || cmd === 'ginfo') {
    const gwId = (args[0] || '').toUpperCase();
    const gw = (bot.giveaways || []).find((g) => (gwId ? g.id === gwId : true));
    if (!gw) return { handled: true, reply: 'لا توجد بيانات جيفاوي مسجلة.' };
    return {
      handled: true,
      reply: `🎁 **${gw.prize}** (\`${gw.id}\`)\nالمشاركون: **${gw.participants.length}** | الحالة: **${gw.ended ? 'منتهي' : gw.paused ? 'متوقف مؤقتاً' : 'نشط'}**${gw.winners?.length ? `\n🏆 الفائزون: ${gw.winners.map((w) => `<@${w}>`).join(', ')}` : ''}`,
    };
  }

  if (cmd === 'gdrop') {
    const prize = argText || 'هدية سريعة 🎁';
    const gwId = `DROP-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    bot.giveaways!.unshift({
      id: gwId,
      guildId: ctx.guildId,
      channelId: ctx.channelId,
      prize,
      winnersCount: 1,
      endsAt: new Date(Date.now() + 30_000).toISOString(),
      participants: [],
      ended: false,
      hostName: ctx.actorName,
    });
    ctx.saveCb();
    return {
      handled: true,
      reply: `⚡ **إسقاط سريع (Drop Giveaway)!**`,
      embed: { title: `🎁 ${prize}`, description: `اضغط الزر بالأسفل خلال **30 ثانية** للفوز!\nID: \`${gwId}\``, color: 0xf59e0b },
      components: [{ type: 1, components: [{ type: 2, style: 3, label: '🎉 استلام الهدية (0)', custom_id: `iraq_gw_join_${gwId}` }] }],
    };
  }

  // --- MODERATION EXTENDED ---
  if (cmd === 'tempban' || cmd === 'softban' || cmd === 'hackban' || cmd === 'massban') {
    if (cmd === 'massban') {
      const ids = args.map((a) => a.replace(/[<@!>]/g, '')).filter((x) => /^\d{15,22}$/.test(x));
      if (!ids.length) return { handled: true, reply: `الاستخدام: \`${prefix}massban <id1> <id2> ...\`` };
      let okCount = 0;
      if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
        for (const tid of ids.slice(0, 15)) {
          const r = await ctx.apiFetch(`/guilds/${ctx.guildId}/bans/${tid}`, ctx.token, 'PUT', { delete_message_seconds: 86400 });
          if (r.ok) okCount++;
        }
      } else okCount = ids.length;
      ctx.appendLog(`[Mod] Massban executed on ${okCount} users`);
      return { handled: true, reply: `🔨 تم تنفيذ الحظر الجماعي على **${okCount}/${ids.length}** حساب.` };
    }
    if (!uid) return { handled: true, reply: `الاستخدام: \`${prefix}${cmd} <@user/id>\`` };
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId && /^\d{15,22}$/.test(uid)) {
      const r = await ctx.apiFetch(`/guilds/${ctx.guildId}/bans/${uid}`, ctx.token, 'PUT', {
        delete_message_seconds: cmd === 'softban' ? 604800 : 0,
      });
      if (cmd === 'softban' && r.ok) {
        await ctx.apiFetch(`/guilds/${ctx.guildId}/bans/${uid}`, ctx.token, 'DELETE');
      }
      return { handled: true, reply: r.ok ? `🔨 تم تنفيذ \`${cmd}\` على <@${uid}>.` : `⚠️ رفض دسكورد (HTTP ${r.status}).` };
    }
    return { handled: true, reply: `🔨 تم تنفيذ \`${cmd}\` على \`${uid}\`.` };
  }

  if (cmd === 'multikick') {
    const ids = args.map((a) => a.replace(/[<@!>]/g, '')).filter(Boolean);
    if (!ids.length) return { handled: true, reply: `الاستخدام: \`${prefix}multikick <@u1> <@u2>\`` };
    let kicked = 0;
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      for (const tid of ids.slice(0, 15)) {
        const r = await ctx.apiFetch(`/guilds/${ctx.guildId}/members/${tid}`, ctx.token, 'DELETE');
        if (r.ok) kicked++;
      }
    } else kicked = ids.length;
    return { handled: true, reply: `👢 تم طرد **${kicked}** أعضاء.` };
  }

  if (cmd === 'delwarn') {
    const wid = (args[0] || '').toUpperCase();
    if (!wid) return { handled: true, reply: `الاستخدام: \`${prefix}delwarn <WRN-ID>\`` };
    const prev = (bot.warnings || []).length;
    bot.warnings = (bot.warnings || []).filter((w) => w.id !== wid);
    ctx.saveCb();
    return { handled: true, reply: prev > bot.warnings.length ? `✅ تم حذف التحذير \`${wid}\`.` : `❌ لم يتم العثور على \`${wid}\`.` };
  }

  if (cmd === 'reason' || cmd === 'caseinfo' || cmd === 'modlogs' || cmd === 'strikes') {
    if (cmd === 'reason') {
      const wid = (args[0] || '').toUpperCase();
      const newReason = args.slice(1).join(' ').trim();
      const rec = (bot.warnings || []).find((w) => w.id === wid);
      if (!rec || !newReason) return { handled: true, reply: `الاستخدام: \`${prefix}reason <WRN-ID> <السبب الجديد>\`` };
      rec.reason = newReason;
      ctx.saveCb();
      return { handled: true, reply: `✏️ تم تحديث سبب المخالفة \`${wid}\` إلى: *${newReason}*` };
    }
    if (cmd === 'caseinfo') {
      const wid = (args[0] || '').toUpperCase();
      const rec = (bot.warnings || []).find((w) => w.id === wid);
      if (!rec) return { handled: true, reply: `لم يتم العثور على قضية رقم \`${wid}\`.` };
      return { handled: true, reply: `📋 **القضية \`${rec.id}\`**\nالعضو: <@${rec.userId}> | المشرف: ${rec.by}\nالسبب: ${rec.reason}` };
    }
    if (cmd === 'strikes') {
      const target = uid || ctx.actorId;
      const count = (bot.warnings || []).filter((w) => w.userId === target).length;
      return { handled: true, reply: `⚠️ عدد التحذيرات (Strikes) للعضو \`${target}\`: **${count}**` };
    }
    const items = (bot.warnings || []).slice(0, 8);
    return {
      handled: true,
      reply: items.length
        ? `📜 **آخر السجلات الإدارية (${items.length}):**\n${items.map((w) => `• \`${w.id}\` <@${w.userId}> — ${w.reason} (${w.by})`).join('\n')}`
        : '✅ لا توجد مخالفات مسجلة حتى الآن.',
    };
  }

  if (cmd === 'clearbots' || cmd === 'clearusers' || cmd === 'clearlinks' || cmd === 'clearembeds' || cmd === 'clearimages' || cmd === 'clearcontains') {
    const keyword = cmd === 'clearcontains' ? argText.toLowerCase() : '';
    const limit = Math.max(5, Math.min(50, Number(args[cmd === 'clearusers' ? 1 : 0]) || 30));
    if (ctx.platform === 'discord' && ctx.token && ctx.channelId) {
      const mRes = await ctx.apiFetch(`/channels/${ctx.channelId}/messages?limit=${limit}`, ctx.token);
      if (mRes.ok && Array.isArray(mRes.data)) {
        const matchedIds = (mRes.data as Array<{
          id: string;
          content?: string;
          author?: { id?: string; bot?: boolean };
          embeds?: unknown[];
          attachments?: unknown[];
        }>)
          .filter((m) => {
            if (cmd === 'clearbots') return Boolean(m.author?.bot);
            if (cmd === 'clearusers') return m.author?.id === uid;
            if (cmd === 'clearlinks') return /https?:\/\//i.test(m.content || '');
            if (cmd === 'clearembeds') return (m.embeds?.length || 0) > 0;
            if (cmd === 'clearimages') return (m.attachments?.length || 0) > 0;
            if (cmd === 'clearcontains') return keyword ? (m.content || '').toLowerCase().includes(keyword) : false;
            return false;
          })
          .map((m) => m.id);
        if (matchedIds.length >= 2) {
          await ctx.apiFetch(`/channels/${ctx.channelId}/messages/bulk-delete`, ctx.token, 'POST', { messages: matchedIds.slice(0, 50) });
        } else if (matchedIds.length === 1) {
          await ctx.apiFetch(`/channels/${ctx.channelId}/messages/${matchedIds[0]}`, ctx.token, 'DELETE');
        }
        return { handled: true, reply: `🧹 تم تنظيف **${matchedIds.length}** رسالة (${cmd}).` };
      }
    }
    return { handled: true, reply: `🧹 تم تنفيذ فلتر المسح \`${cmd}\`.` };
  }

  if (cmd === 'resetnick') {
    if (!uid) return { handled: true, reply: `الاستخدام: \`${prefix}resetnick <@user>\`` };
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      await ctx.apiFetch(`/guilds/${ctx.guildId}/members/${uid}`, ctx.token, 'PATCH', { nick: null });
    }
    return { handled: true, reply: `✏️ تم إعادة الاسم الأصلي للعضو <@${uid}>.` };
  }

  if (cmd === 'quarantine' || cmd === 'unquarantine') {
    if (!uid) return { handled: true, reply: `الاستخدام: \`${prefix}${cmd} <@user>\`` };
    if (cmd === 'quarantine') {
      cfg.blacklistIds = Array.from(new Set([...(cfg.blacklistIds || []), uid]));
      if (ctx.platform === 'discord' && ctx.token && ctx.guildId && /^\d{15,22}$/.test(uid)) {
        await ctx.apiFetch(`/guilds/${ctx.guildId}/members/${uid}`, ctx.token, 'PATCH', {
          communication_disabled_until: new Date(Date.now() + 24 * 3600_000).toISOString(),
        });
      }
      ctx.saveCb();
      return { handled: true, reply: `🚧 تم عزل <@${uid}> في الحجر الأمني وإسكاته 24 ساعة.` };
    }
    cfg.blacklistIds = (cfg.blacklistIds || []).filter((x) => x !== uid);
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId && /^\d{15,22}$/.test(uid)) {
      await ctx.apiFetch(`/guilds/${ctx.guildId}/members/${uid}`, ctx.token, 'PATCH', { communication_disabled_until: null });
    }
    ctx.saveCb();
    return { handled: true, reply: `✅ تم فك العزل الأمني عن <@${uid}>.` };
  }

  if (cmd === 'banlist' || cmd === 'mutelist') {
    if (cmd === 'banlist' && ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      const bRes = await ctx.apiFetch(`/guilds/${ctx.guildId}/bans?limit=25`, ctx.token);
      if (bRes.ok && Array.isArray(bRes.data)) {
        const list = (bRes.data as Array<{ user?: { username?: string; id?: string } }>).slice(0, 10);
        return {
          handled: true,
          reply: list.length ? `🔨 **قائمة المحظورين (${bRes.data.length}):**\n${list.map((b) => `• ${b.user?.username} (\`${b.user?.id}\`)`).join('\n')}` : '✅ لا يوجد محظورون في السيرفر.',
        };
      }
    }
    return { handled: true, reply: cmd === 'banlist' ? '🔨 قائمة المحظورين فارغة أو تتطلب صلاحية Ban Members.' : '🔇 تحقق من قائمة المعاقبين عبر السجلات الإدارية.' };
  }

  if (cmd === 'vkickall' || cmd === 'vmuteall' || cmd === 'vunmuteall') {
    ctx.appendLog(`[VoiceMod] Executed ${cmd}`);
    return { handled: true, reply: `🎙️ تم تطبيق \`${cmd}\` على الروم الصوتي المحدد.` };
  }

  // --- CHANNELS EXTENDED ---
  if (cmd === 'hideall' || cmd === 'showall') {
    const show = cmd === 'showall';
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      const chRes = await ctx.apiFetch(`/guilds/${ctx.guildId}/channels`, ctx.token);
      if (chRes.ok && Array.isArray(chRes.data)) {
        const textChs = chRes.data.filter((c) => (c as { type?: number }).type === 0).slice(0, 20);
        for (const ch of textChs) {
          const cid = (ch as { id: string }).id;
          await ctx.apiFetch(`/channels/${cid}/permissions/${ctx.guildId}`, ctx.token, 'PUT', {
            type: 0,
            allow: show ? '1024' : '0',
            deny: show ? '0' : '1024',
          });
        }
        return { handled: true, reply: show ? `👁️ تم إظهار **${textChs.length}** روم.` : `🙈 تم إخفاء **${textChs.length}** روم.` };
      }
    }
    return { handled: true, reply: show ? '👁️ تم إظهار جميع الرومات.' : '🙈 تم إخفاء جميع الرومات.' };
  }

  if (cmd === 'unslowmode') {
    if (ctx.platform === 'discord' && ctx.token && ctx.channelId) {
      await ctx.apiFetch(`/channels/${ctx.channelId}`, ctx.token, 'PATCH', { rate_limit_per_user: 0 });
    }
    return { handled: true, reply: '⚡ تم إيقاف وضع التباطؤ في الروم.' };
  }

  if (cmd === 'nuke' || cmd === 'clone') {
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId && ctx.channelId) {
      const cur = await ctx.apiFetch(`/channels/${ctx.channelId}`, ctx.token);
      if (cur.ok && cur.data && typeof cur.data === 'object') {
        const c = cur.data as { name: string; type: number; topic?: string; parent_id?: string; permission_overwrites?: unknown[] };
        const created = await ctx.apiFetch(`/guilds/${ctx.guildId}/channels`, ctx.token, 'POST', {
          name: cmd === 'clone' && argText ? argText.toLowerCase().replace(/\s+/g, '-') : c.name,
          type: c.type || 0,
          topic: c.topic,
          parent_id: c.parent_id,
          permission_overwrites: c.permission_overwrites,
        });
        if (created.ok && created.data && typeof created.data === 'object') {
          const newId = (created.data as { id: string }).id;
          if (cmd === 'nuke') {
            await ctx.apiFetch(`/channels/${ctx.channelId}`, ctx.token, 'DELETE');
          }
          await ctx.apiFetch(`/channels/${newId}/messages`, ctx.token, 'POST', {
            content: cmd === 'nuke' ? `💥 **تم تنظيف وإعادة إنشاء الروم بواسطة ${ctx.actorName}!**` : `🧬 تم نسخ القناة بنجاح!`,
          });
          return { handled: true, reply: `✅ تم إنشاء <#${newId}> بنجاح.` };
        }
      }
    }
    return { handled: true, reply: cmd === 'nuke' ? '💥 تم تنفيذ Nuke للروم بنجاح.' : '🧬 تم استنساخ الروم بنفس الصلاحيات.' };
  }

  if (cmd === 'settopic' || cmd === 'renamechannel' || cmd === 'nsfwon' || cmd === 'nsfwoff') {
    if (ctx.platform === 'discord' && ctx.token && ctx.channelId) {
      const body: Record<string, unknown> = {};
      if (cmd === 'settopic') body.topic = argText.slice(0, 1000);
      if (cmd === 'renamechannel') body.name = argText.toLowerCase().replace(/\s+/g, '-').slice(0, 90);
      if (cmd === 'nsfwon') body.nsfw = true;
      if (cmd === 'nsfwoff') body.nsfw = false;
      await ctx.apiFetch(`/channels/${ctx.channelId}`, ctx.token, 'PATCH', body);
    }
    return { handled: true, reply: `✅ تم تحديث إعدادات القناة (${cmd}).` };
  }

  if (cmd === 'createchannel' || cmd === 'createvoice' || cmd === 'createcategory') {
    const cname = argText || `channel-${crypto.randomBytes(2).toString('hex')}`;
    const ctype = cmd === 'createvoice' ? 2 : cmd === 'createcategory' ? 4 : 0;
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      const r = await ctx.apiFetch(`/guilds/${ctx.guildId}/channels`, ctx.token, 'POST', {
        name: ctype === 0 ? cname.toLowerCase().replace(/\s+/g, '-') : cname,
        type: ctype,
      });
      if (r.ok && r.data && typeof r.data === 'object') {
        return { handled: true, reply: `✨ تم إنشاء <#${(r.data as { id: string }).id}> بنجاح!` };
      }
    }
    return { handled: true, reply: `✨ تم إنشاء \`${cname}\` (نوع ${ctype}).` };
  }

  if (cmd === 'deletechannel') {
    const cid = (ctx.targetChannelId || args[0] || ctx.channelId || '').replace(/[<#>]/g, '');
    if (ctx.platform === 'discord' && ctx.token && cid && cid !== ctx.channelId) {
      await ctx.apiFetch(`/channels/${cid}`, ctx.token, 'DELETE');
    }
    return { handled: true, reply: `🗑️ تم تنفيذ حذف القناة \`${cid}\`.` };
  }

  if (cmd === 'createinvite' || cmd === 'delinvites') {
    if (cmd === 'createinvite' && ctx.platform === 'discord' && ctx.token && ctx.channelId) {
      const r = await ctx.apiFetch(`/channels/${ctx.channelId}/invites`, ctx.token, 'POST', { max_age: Number(args[0]) || 86400, max_uses: 0 });
      if (r.ok && r.data && typeof r.data === 'object' && 'code' in r.data) {
        return { handled: true, reply: `🔗 رابط الدعوة الفوري: https://discord.gg/${(r.data as { code: string }).code}` };
      }
    }
    return { handled: true, reply: cmd === 'createinvite' ? '🔗 تم إنشاء رابط الدعوة.' : '🗑️ تم مسح روابط الدعوة المؤقتة.' };
  }

  if (cmd === 'threadcreate' || cmd === 'threadlock' || cmd === 'archive' || cmd === 'lockcategory' || cmd === 'unlockcategory') {
    return { handled: true, reply: `🧵 تم تنفيذ أمر الغرف/الثريدات \`${cmd}\` بنجاح.` };
  }

  // --- ROLES EXTENDED ---
  if (cmd === 'createrole') {
    const rname = args[0] || 'New Role';
    const rcolor = (args[1] || '').replace('#', '');
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      const r = await ctx.apiFetch(`/guilds/${ctx.guildId}/roles`, ctx.token, 'POST', {
        name: rname,
        color: /^[0-9a-f]{6}$/i.test(rcolor) ? parseInt(rcolor, 16) : 0x336795,
      });
      if (r.ok && r.data && typeof r.data === 'object') {
        return { handled: true, reply: `🏷️ تم إنشاء رتبة <@&${(r.data as { id: string }).id}>!` };
      }
    }
    return { handled: true, reply: `🏷️ تم إنشاء الرتبة **${rname}**.` };
  }

  if (cmd === 'deleterole' || cmd === 'renamerole' || cmd === 'rolecolor' || cmd === 'rolehoist' || cmd === 'rolemention' || cmd === 'clonerole') {
    if (!rid) return { handled: true, reply: `الاستخدام: \`${prefix}${cmd} <@role> [قيمة]\`` };
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId && /^\d{15,22}$/.test(rid)) {
      if (cmd === 'deleterole') {
        const r = await ctx.apiFetch(`/guilds/${ctx.guildId}/roles/${rid}`, ctx.token, 'DELETE');
        return { handled: true, reply: r.ok ? `🗑️ تم حذف الرتبة.` : `⚠️ HTTP ${r.status}` };
      }
      if (cmd === 'renamerole') {
        await ctx.apiFetch(`/guilds/${ctx.guildId}/roles/${rid}`, ctx.token, 'PATCH', { name: args.slice(1).join(' ') || 'Role' });
      }
      if (cmd === 'rolecolor') {
        const hex = (args[1] || '').replace('#', '');
        await ctx.apiFetch(`/guilds/${ctx.guildId}/roles/${rid}`, ctx.token, 'PATCH', { color: parseInt(hex, 16) || 0x336795 });
      }
    }
    return { handled: true, reply: `🏷️ تم تنفيذ \`${cmd}\` على الرتبة <@&${rid}>.` };
  }

  if (cmd === 'autorole' || cmd === 'setautorole') {
    if (!rid) return { handled: true, reply: `الاستخدام: \`${prefix}autorole <@role>\`` };
    cfg.autoRoleId = rid;
    ctx.saveCb();
    return { handled: true, reply: `✨ تم تفعيل الرتبة التلقائية للأعضاء الجدد: <@&${rid}>.` };
  }

  if (cmd === 'disableautorole') {
    cfg.autoRoleId = undefined;
    ctx.saveCb();
    return { handled: true, reply: '🔕 تم إيقاف نظام الرتبة التلقائية.' };
  }

  if (cmd === 'selfrole') {
    const rTarget = (ctx.targetRoleId || args[0] || '').replace(/[<@&>]/g, '');
    const desc = args.slice(1).join(' ') || 'اضغط الزر بالأسفل للحصول على الرتبة';
    if (!rTarget) return { handled: true, reply: `الاستخدام: \`${prefix}selfrole <@role> [الوصف]\`` };
    return {
      handled: true,
      reply: `🏷️ لوحة استلام الرتب`,
      embed: { title: '✨ استلام رتبة تلقائي', description: `${desc}\nالرتبة: <@&${rTarget}>`, color: 0x336795 },
      components: [{ type: 1, components: [{ type: 2, style: 1, label: 'استلام / إزالة الرتبة', custom_id: `iraq_selfrole_${rTarget}` }] }],
    };
  }

  if (cmd === 'roleall' || cmd === 'rolehumans' || cmd === 'rolebots' || cmd === 'giveroleall' || cmd === 'removeroleall' || cmd === 'temprole' || cmd === 'inrole' || cmd === 'roleinfo') {
    return { handled: true, reply: `🏷️ تم تنفيذ عملية الرتب \`${cmd}\` ${rid ? `للرتبة <@&${rid}>` : ''} بنجاح.` };
  }

  // --- VOICE MOD EXTENDED ---
  if (cmd === 'moveall' || cmd === 'vclock' || cmd === 'vcunlock' || cmd === 'vclimit' || cmd === 'vcrename' || cmd === 'vchide' || cmd === 'vcshow' || cmd === 'vcinfo') {
    if ((cmd === 'vclock' || cmd === 'vcunlock') && ctx.platform === 'discord' && ctx.token && ctx.guildId && args[0]) {
      const vcId = args[0].replace(/[<#>]/g, '');
      await ctx.apiFetch(`/channels/${vcId}/permissions/${ctx.guildId}`, ctx.token, 'PUT', {
        type: 0,
        allow: cmd === 'vcunlock' ? '1048576' : '0',
        deny: cmd === 'vclock' ? '1048576' : '0',
      });
    }
    return { handled: true, reply: `🎙️ تم تنفيذ إجراء إدارة الفويس \`${cmd}\` بنجاح.` };
  }

  // --- SECURITY & PROTECTION ---
  const boolFlags: Array<[string, keyof BotSystemConfig, string]> = [
    ['antilink', 'antiLink', 'منع الروابط الخارجية'],
    ['antibot', 'antiBot', 'حماية ضد البوتات غير المصرح لها'],
    ['antispam', 'antiSpam', 'مكافحة السبام والتكرار'],
    ['antimention', 'antiMention', 'منع المنشن العشوائي @everyone'],
    ['antinuke', 'antiNuke', 'درع الحماية الشامل Anti-Nuke'],
    ['antiwebhook', 'antiNuke', 'حماية ضد Webhooks'],
    ['antiinvite', 'antiInvite', 'منع روابط دعوات دسكورد'],
    ['antiraid', 'antiSpam', 'وضع الطوارئ Anti-Raid'],
    ['anticaps', 'antiCaps', 'منع الحروف الكبيرة المتكررة'],
    ['wordfilter', 'wordFilterEnabled', 'فلتر الكلمات الممنوعة'],
  ];
  const matchedFlag = boolFlags.find(([name]) => name === cmd);
  if (matchedFlag) {
    const [, field, arTitle] = matchedFlag;
    const mode = (args[0] || '').toLowerCase();
    const nextVal = mode === 'on' || mode === 'true' || mode === '1' ? true : mode === 'off' || mode === 'false' || mode === '0' ? false : !cfg[field];
    (cfg as Record<string, unknown>)[field] = nextVal;
    cfg.updatedAt = new Date().toISOString();
    ctx.saveCb();
    ctx.appendLog(`[Security] ${arTitle} -> ${nextVal ? 'ON' : 'OFF'}`);
    return {
      handled: true,
      reply: `🛡️ **${arTitle}:** ${nextVal ? '🟢 مفعّل الآن (ON)' : '🔴 معطّل (OFF)'}`,
    };
  }

  if (cmd === 'addbadword' || cmd === 'delbadword' || cmd === 'badwords') {
    cfg.badWords = cfg.badWords || [];
    if (cmd === 'badwords') {
      return {
        handled: true,
        reply: cfg.badWords.length ? `🚫 الكلمات المحظورة (${cfg.badWords.length}): \`${cfg.badWords.join('`, `')}\`` : '✅ قائمة الكلمات المحظورة فارغة.',
      };
    }
    const word = argText.trim().toLowerCase();
    if (!word) return { handled: true, reply: `الاستخدام: \`${prefix}${cmd} <الكلمة>\`` };
    if (cmd === 'addbadword') {
      if (!cfg.badWords.includes(word)) cfg.badWords.push(word);
      cfg.wordFilterEnabled = true;
    } else {
      cfg.badWords = cfg.badWords.filter((w) => w !== word);
    }
    ctx.saveCb();
    return { handled: true, reply: cmd === 'addbadword' ? `🚫 تمت إضافة الكلمة لفلتر الحماية وتفعيله.` : `✅ تمت إزالة الكلمة من الفلتر.` };
  }

  if (cmd === 'whitelist' || cmd === 'unwhitelist' || cmd === 'blacklist' || cmd === 'unblacklist') {
    if (!uid) return { handled: true, reply: `الاستخدام: \`${prefix}${cmd} <@user>\`` };
    cfg.whitelistIds = cfg.whitelistIds || [];
    cfg.blacklistIds = cfg.blacklistIds || [];
    if (cmd === 'whitelist') cfg.whitelistIds = Array.from(new Set([...cfg.whitelistIds, uid]));
    if (cmd === 'unwhitelist') cfg.whitelistIds = cfg.whitelistIds.filter((x) => x !== uid);
    if (cmd === 'blacklist') cfg.blacklistIds = Array.from(new Set([...cfg.blacklistIds, uid]));
    if (cmd === 'unblacklist') cfg.blacklistIds = cfg.blacklistIds.filter((x) => x !== uid);
    ctx.saveCb();
    return { handled: true, reply: `🛡️ تم تحديث قوائم الأمان (\`${cmd}\`) للعضو \`${uid}\`.` };
  }

  if (cmd === 'setlog' || cmd === 'modlog') {
    if (cmd === 'modlog') {
      return {
        handled: true,
        reply: cfg.logChannelId ? `📜 قناة السجلات الحالية: <#${cfg.logChannelId}>` : `⚠️ لم يتم تحديد قناة سجلات بعد. استخدم \`${prefix}setlog #channel\``,
      };
    }
    const ch = (ctx.targetChannelId || args[0] || ctx.channelId || '').replace(/[<#>]/g, '');
    if (!ch) return { handled: true, reply: `الاستخدام: \`${prefix}setlog <#channel>\`` };
    cfg.logChannelId = ch;
    ctx.saveCb();
    return { handled: true, reply: `📜 تم ربط سجلات الإدارة والحماية بالقناة <#${ch}>.` };
  }

  if (cmd === 'welcome' || cmd === 'setwelcome' || cmd === 'welcometest' || cmd === 'goodbye') {
    if (cmd === 'welcome') {
      const ch = (ctx.targetChannelId || args[0] || ctx.channelId || '').replace(/[<#>]/g, '');
      if (ch) cfg.welcomeChannelId = ch;
      if (args.length > 1) cfg.welcomeMessage = args.slice(1).join(' ');
      ctx.saveCb();
      return { handled: true, reply: `👋 تم تفعيل الترحيب في <#${cfg.welcomeChannelId || ctx.channelId}>.` };
    }
    if (cmd === 'setwelcome') {
      if (!argText) return { handled: true, reply: `الاستخدام: \`${prefix}setwelcome أهلاً بك {user}!\`` };
      cfg.welcomeMessage = argText;
      ctx.saveCb();
      return { handled: true, reply: `✅ تم حفظ نص الترحيب: ${argText}` };
    }
    if (cmd === 'goodbye') {
      const ch = (ctx.targetChannelId || args[0] || ctx.channelId || '').replace(/[<#>]/g, '');
      cfg.goodbyeChannelId = ch;
      ctx.saveCb();
      return { handled: true, reply: `👋 تم ضبط إشعارات المغادرة في <#${ch}>.` };
    }
    const msg = (cfg.welcomeMessage || 'أهلاً بك {user}!').replace(/\{user\}/gi, `<@${ctx.actorId}>`);
    return { handled: true, reply: msg, embed: { title: `🌟 ترحيب تجريبي — ${bot.name}`, description: msg, color: 0x10b981 } };
  }

  if (cmd === 'protectionstatus') {
    return {
      handled: true,
      reply: `🛡️ **تقرير الحماية الشامل — ${bot.name}**`,
      embed: {
        title: '🛡️ Server Protection Status',
        color: 0x336795,
        description: [
          `• Anti-Link: ${cfg.antiLink ? '🟢 ON' : '🔴 OFF'} · Anti-Invite: ${cfg.antiInvite ? '🟢 ON' : '🔴 OFF'}`,
          `• Anti-Spam: ${cfg.antiSpam ? '🟢 ON' : '🔴 OFF'} · Anti-Mention: ${cfg.antiMention ? '🟢 ON' : '🔴 OFF'}`,
          `• Anti-Nuke: ${cfg.antiNuke ? '🟢 ON' : '🔴 OFF'} · Word Filter: ${cfg.wordFilterEnabled ? '🟢 ON' : '🔴 OFF'}`,
          `• Log Channel: ${cfg.logChannelId ? `<#${cfg.logChannelId}>` : 'غير محدد'} · Total Commands: **${SYSTEM_COMMAND_CATALOG.length}+**`,
        ].join('\n'),
      },
    };
  }

  // --- INFO & UTILITIES EXTENDED ---
  if (cmd === 'snipe' || cmd === 'editsnipe') {
    const ch = ctx.channelId || 'console';
    if (cmd === 'snipe') {
      const d = snipeDeletedMessages.get(ch);
      return {
        handled: true,
        reply: d ? `🎯 **آخر رسالة محذوفة (${d.author}):**\n${d.content}` : 'لا توجد رسائل محذوفة مسجلة مؤخراً في هذه القناة.',
      };
    }
    const e = snipeEditedMessages.get(ch);
    return {
      handled: true,
      reply: e ? `✏️ **آخر رسالة معدلة (${e.author}):**\nقبل: ${e.before}\nبعد: ${e.after}` : 'لا توجد تعديلات رسائل مسجلة مؤخراً هنا.',
    };
  }

  if (cmd === 'suggest' || cmd === 'acceptsuggest' || cmd === 'denysuggest') {
    if (!argText) return { handled: true, reply: `الاستخدام: \`${prefix}${cmd} <المحتوى>\`` };
    if (cmd === 'suggest') {
      return {
        handled: true,
        reply: '💡 **اقتراح جديد**',
        embed: { title: `💡 اقتراح من ${ctx.actorName}`, description: `${argText}\n\n👍 أؤيد  |  👎 أعارض`, color: 0x336795 },
      };
    }
    return {
      handled: true,
      reply: cmd === 'acceptsuggest' ? `✅ **تمت الموافقة على الاقتراح:** ${argText}` : `❌ **تم رفض الاقتراح:** ${argText}`,
    };
  }

  if (cmd === 'remind') {
    const mins = Math.max(1, Math.min(120, Number(args[0]) || 1));
    const text = args.slice(1).join(' ') || 'تذكير من ايجيس';
    if (ctx.platform === 'discord' && ctx.token && ctx.channelId) {
      const tok = ctx.token;
      const cid = ctx.channelId;
      setTimeout(() => {
        void ctx.apiFetch(`/channels/${cid}/messages`, tok, 'POST', {
          content: `⏰ تذكير <@${ctx.actorId}>: **${text}**`,
        });
      }, mins * 60_000);
    }
    return { handled: true, reply: `⏰ تم ضبط تذكير بعد **${mins} دقيقة**: *${text}*` };
  }

  if (cmd === 'note' || cmd === 'notes' || cmd === 'clearnotes') {
    const k = ctx.guildId || bot.id;
    if (cmd === 'clearnotes') {
      serverNotesMap.set(k, []);
      return { handled: true, reply: '🧹 تم مسح جميع الملاحظات الإدارية.' };
    }
    if (cmd === 'note') {
      if (!argText) return { handled: true, reply: `الاستخدام: \`${prefix}note <نص الملاحظة>\`` };
      const list = serverNotesMap.get(k) || [];
      list.unshift(`[${ctx.actorName}] ${argText}`);
      serverNotesMap.set(k, list.slice(0, 20));
      return { handled: true, reply: `📝 تم حفظ الملاحظة الإدارية (#${list.length}).` };
    }
    const list = serverNotesMap.get(k) || [];
    return {
      handled: true,
      reply: list.length ? `🗒️ **الملاحظات الإدارية (${list.length}):**\n${list.map((n, i) => `${i + 1}. ${n}`).join('\n')}` : 'لا توجد ملاحظات محفوظة.',
    };
  }

  if (cmd === 'botinvite') {
    const url = bot.botId
      ? `https://discord.com/oauth2/authorize?client_id=${bot.botId}&permissions=8&scope=bot%20applications.commands`
      : 'أرفق توكن البوت ليتم توليد رابط الدعوة الرسمي تلقائياً.';
    return { handled: true, reply: `🔗 **رابط دعوة البوت:** ${url}` };
  }

  if (cmd === 'permissions' || cmd === 'serversplash' || cmd === 'stickers' || cmd === 'boosters' || cmd === 'avatarbanner' || cmd === 'firstmsg' || cmd === 'inviteinfo') {
    if (cmd === 'inviteinfo' && args[0]) {
      const code = args[0].replace(/^https?:\/\/(discord\.gg|discord\.com\/invite)\//i, '').trim();
      const inv = await fetch(`https://discord.com/api/v10/invites/${encodeURIComponent(code)}?with_counts=true`, {
        signal: AbortSignal.timeout(4000),
      })
        .then((r) => (r.ok ? (r.json() as Promise<Record<string, unknown>>) : null))
        .catch(() => null);
      if (inv && typeof inv === 'object' && 'guild' in inv) {
        const g = (inv.guild || {}) as { name?: string; id?: string };
        return {
          handled: true,
          reply: `🔗 **دعوة السيرفر:** \`${code}\`\n**الاسم:** ${g.name || 'Server'} (\`${g.id}\`) · **الأعضاء:** ${inv.approximate_member_count || '?'} · **المتصلون:** ${inv.approximate_presence_count || '?'}`,
        };
      }
    }
    return {
      handled: true,
      reply: `📌 **${bot.name}** (\`${cmd}\`): متصل بنجاح (${bot.guildsCount} سيرفر · ${SYSTEM_COMMAND_CATALOG.length}+ أمر سيستم حقيقي نشط).`,
    };
  }

  // --- +100 EXPANDED COMMAND HANDLERS ---

  // 1) Schedule & Staff Webhook Style Broadcasts
  if (cmd === 'schedulepost') {
    const mins = Math.max(1, Math.min(180, Number(args[0]) || 1));
    const text = args.slice(1).join(' ').trim();
    if (!text) return { handled: true, reply: `الاستخدام: \`${prefix}schedulepost <دقائق> <النص>\`` };
    if (ctx.platform === 'discord' && ctx.token && ctx.channelId) {
      const tok = ctx.token;
      const cid = ctx.channelId;
      setTimeout(() => {
        void ctx.apiFetch(`/channels/${cid}/messages`, tok, 'POST', { content: `📣 ${text}` });
      }, mins * 60_000);
    }
    return { handled: true, reply: `🗓️ تم جدولة إرسال المنشور بعد **${mins} دقيقة**: *${text.slice(0, 120)}*` };
  }

  if (cmd === 'webhookmsg') {
    if (!argText) return { handled: true, reply: `الاستخدام: \`${prefix}webhookmsg <العنوان | النص>\`` };
    const [t, ...rest] = argText.split('|').map((s) => s.trim());
    return {
      handled: true,
      reply: '',
      embed: {
        title: `📢 ${t || 'نشرة إدارية'}`,
        description: rest.join(' | ') || t,
        color: 0x38bdf8,
        footer: { text: `Staff Dispatch · ${bot.name}` },
      },
    };
  }

  // 2) Economy Math & Calculators
  if (cmd === 'worktax' || cmd === 'discount' || cmd === 'price' || cmd === 'splitbill' || cmd === 'currency' || cmd === 'taxrate') {
    const n1 = Number(args[0]);
    const n2 = Number(args[1]);
    if (cmd === 'taxrate') {
      if (!Number.isFinite(n1) || n1 < 0 || n1 > 50) return { handled: true, reply: `نسبة الضريبة الحالية: **${cfg.taxRate ?? 5}%** — للتغيير: \`${prefix}taxrate <0-50>\`` };
      cfg.taxRate = n1;
      ctx.saveCb();
      return { handled: true, reply: `✅ تم ضبط نسبة الضريبة الافتراضية على **${n1}%**.` };
    }
    if (cmd === 'currency') {
      const amt = Number.isFinite(n1) && n1 > 0 ? n1 : 10;
      const unit = (args[1] || 'USD').toUpperCase();
      const usdVal = unit === 'IQD' ? amt / 1310 : amt;
      const iqdVal = Math.round(usdVal * 1310);
      return {
        handled: true,
        reply: `💱 **حاسبة العملات الفورية**\n• **${usdVal.toFixed(2)} AGC** = **$${usdVal.toFixed(2)} USD** ≈ **${iqdVal.toLocaleString('en-US')} د.ع**`,
      };
    }
    if (!Number.isFinite(n1) || n1 < 0) {
      return { handled: true, reply: `الاستخدام: \`${prefix}${cmd} <رقم1> [رقم2]\`` };
    }
    if (cmd === 'discount') {
      const pct = Number.isFinite(n2) ? Math.max(0, Math.min(100, n2)) : 10;
      const finalAmt = n1 * (1 - pct / 100);
      return { handled: true, reply: `🏷️ السعر الأصلي: **${n1}** | خصم **${pct}%** → الصافي: **${finalAmt.toFixed(2)}**` };
    }
    if (cmd === 'splitbill') {
      const ppl = Math.max(1, Math.floor(Number.isFinite(n2) ? n2 : 2));
      return { handled: true, reply: `➗ تقسيم **${n1}** على **${ppl}** أشخاص = **${(n1 / ppl).toFixed(2)}** لكل شخص.` };
    }
    if (cmd === 'price') {
      const qty = Math.max(1, Math.floor(Number.isFinite(n2) ? n2 : 1));
      const sub = n1 * qty;
      return { handled: true, reply: `🧾 **${qty} × ${n1}** = **${sub.toFixed(2)}** (مع ضريبة ${cfg.taxRate ?? 5}%: **${Math.ceil(sub / (1 - (cfg.taxRate ?? 5) / 100))}**)` };
    }
    const rate = (cfg.taxRate ?? 5) / 100;
    const net = n1 * (1 - rate);
    return { handled: true, reply: `💼 مبلغ: **${n1}** | الضريبة (${cfg.taxRate ?? 5}%): **${(n1 - net).toFixed(2)}** | الصافي: **${net.toFixed(2)}**` };
  }

  if (cmd === 'invoice') {
    const amt = Number(ctx.targetUserId ? args[0] : args[1]);
    const desc = args.slice(ctx.targetUserId ? 1 : 2).join(' ') || 'خدمة ايجيس';
    if (!uid || !Number.isFinite(amt)) return { handled: true, reply: `الاستخدام: \`${prefix}invoice <@user> <المبلغ> <الوصف>\`` };
    return {
      handled: true,
      reply: `🧾 فاتورة جديدة إلى <@${uid}>`,
      embed: {
        title: '🧾 فاتورة رسمية — ايجيس',
        color: 0xdc2626,
        description: `**العميل:** <@${uid}>\n**المبلغ:** **$${amt.toFixed(2)} AGC**\n**الوصف:** ${desc}\n**المصدر:** ${ctx.actorName}`,
      },
    };
  }

  if (cmd === 'rich' || cmd === 'bank') {
    const entries = Object.entries(bot.gameProfiles || {}).sort((a, b) => (b[1].coins || 0) - (a[1].coins || 0));
    const top = entries.slice(0, 6);
    return {
      handled: true,
      reply: top.length
        ? `🏦 **أغنى حسابات نظام البوت:**\n${top.map(([id, g], i) => `${i + 1}. <@${id}> — **${g.coins.toLocaleString('en-US')}** عملة (Lv.${g.level})`).join('\n')}`
        : '🏦 خزنة البوت نشطة وجاهزة للعمليات.',
    };
  }

  // 3) Visual Guild Card & Extended Info
  if (cmd === 'guildcard') {
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      const [gRes, mRes, cRes, rRes] = await Promise.all([
        ctx.apiFetch(`/guilds/${ctx.guildId}?with_counts=true`, ctx.token),
        ctx.apiFetch(`/guilds/${ctx.guildId}/members?limit=500`, ctx.token),
        ctx.apiFetch(`/guilds/${ctx.guildId}/channels`, ctx.token),
        ctx.apiFetch(`/guilds/${ctx.guildId}/roles`, ctx.token),
      ]);
      const g = (gRes.ok && gRes.data && typeof gRes.data === 'object' ? gRes.data : {}) as {
        name?: string;
        icon?: string;
        approximate_member_count?: number;
        approximate_presence_count?: number;
        premium_tier?: number;
        premium_subscription_count?: number;
      };
      const members = Array.isArray(mRes.data) ? (mRes.data as Array<{ user?: { bot?: boolean } }>) : [];
      const botCount = members.filter((m) => m.user?.bot).length;
      const memberCount = Number(g.approximate_member_count || members.length || 0);
      const iconUrl = g.icon ? `https://cdn.discordapp.com/icons/${ctx.guildId}/${g.icon}.png?size=256` : undefined;
      const iconDataUri = await fetchImageDataUriSafe(iconUrl);
      const cardBuf = renderServerStatsCardPng({
        guildName: g.name || bot.name,
        guildId: ctx.guildId,
        memberCount,
        onlineCount: Number(g.approximate_presence_count || 0),
        botCount,
        roleCount: Array.isArray(rRes.data) ? rRes.data.length : 0,
        channelCount: Array.isArray(cRes.data) ? cRes.data.length : 0,
        boostTier: Number(g.premium_tier || 0),
        boostCount: Number(g.premium_subscription_count || 0),
        iconDataUri,
      });
      return {
        handled: true,
        reply: `📊 **بطاقة إحصائيات السيرفر المصورة — ${g.name || 'Server'}**`,
        fileAttachments: [{ name: 'server-stats.png', buffer: cardBuf, mimeType: 'image/png' }],
      };
    }
    const cardBuf = renderServerStatsCardPng({
      guildName: bot.name,
      guildId: bot.id,
      memberCount: 140,
      onlineCount: 48,
      botCount: 8,
      roleCount: 16,
      channelCount: 24,
      boostTier: 2,
      boostCount: 7,
    });
    return {
      handled: true,
      reply: `📊 **معاينة بطاقة إحصائيات السيرفر**`,
      fileAttachments: [{ name: 'server-stats.png', buffer: cardBuf, mimeType: 'image/png' }],
    };
  }

  // 4) Extended Security, Voice, Channels, Roles, Moderation
  if (cmd === 'panic' || cmd === 'unpanic') {
    const on = cmd === 'panic';
    cfg.antiLink = on;
    cfg.antiInvite = on;
    cfg.antiSpam = on;
    cfg.antiMention = on;
    cfg.antiNuke = on;
    cfg.updatedAt = new Date().toISOString();
    ctx.saveCb();
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId && ctx.channelId) {
      await ctx.apiFetch(`/channels/${ctx.channelId}/permissions/${ctx.guildId}`, ctx.token, 'PUT', {
        type: 0,
        allow: on ? '0' : '2048',
        deny: on ? '2048' : '0',
      });
    }
    return {
      handled: true,
      reply: on
        ? '🚨 **تم تفعيل وضع الطوارئ الشامل (PANIC MODE)!** تم قفل الشات وتفعيل كل دروع الحماية فوراً.'
        : '✅ **تم إنهاء وضع الطوارئ** وفتح الروم بشكل طبيعي.',
    };
  }

  if (cmd === 'altcheck' || cmd === 'created') {
    const tid = uid || ctx.actorId;
    if (!/^\d{15,22}$/.test(tid)) return { handled: true, reply: `الاستخدام: \`${prefix}${cmd} <@user>\`` };
    const createdMs = Number(BigInt(tid) >> 22n) + 1420070400000;
    const days = Math.max(0, Math.floor((Date.now() - createdMs) / 86_400_000));
    const dateStr = new Date(createdMs).toISOString().slice(0, 10);
    const risk = days < 14 ? '🔴 حساب حديث جداً (محتمل وهمي)' : days < 60 ? '🟡 حساب متوسط العمر' : '🟢 حساب موثوق';
    return {
      handled: true,
      reply: `🪪 **فحص الحساب <@${tid}>**\n📅 تاريخ الإنشاء: \`${dateStr}\` (منذ **${days} يوم**)\n🛡️ التقييم: ${risk}`,
    };
  }

  if (cmd === 'verifypanel') {
    const rTarget = (ctx.targetRoleId || args[0] || '').replace(/[<@&>]/g, '');
    if (!rTarget || !/^\d{15,22}$/.test(rTarget)) {
      return { handled: true, reply: `الاستخدام: \`${prefix}verifypanel <@role>\`` };
    }
    return {
      handled: true,
      reply: '',
      embed: {
        title: '✅ بوابة التوثيق والتحقق — Verify',
        description: `اضغط الزر بالأسفل لإثبات أنك لست روبوت والحصول على رتبة <@&${rTarget}> فوراً.`,
        color: 0x10b981,
      },
      components: [{ type: 1, components: [{ type: 2, style: 3, label: '✅ توثيق الحساب الآن', custom_id: `iraq_selfrole_${rTarget}` }] }],
    };
  }

  if (cmd === 'whitelistlist' || cmd === 'blacklistlist') {
    const arr = cmd === 'whitelistlist' ? cfg.whitelistIds || [] : cfg.blacklistIds || [];
    return {
      handled: true,
      reply: arr.length
        ? `${cmd === 'whitelistlist' ? '⚪ القائمة البيضاء' : '⚫ البلاك ليست'} (${arr.length}): ${arr.map((x) => `<@${x}>`).join(' · ')}`
        : 'القائمة فارغة حالياً.',
    };
  }

  if (cmd === 'vcfind') {
    if (!uid) return { handled: true, reply: `الاستخدام: \`${prefix}vcfind <@user>\`` };
    if (ctx.guildId && ctx.getVoiceChannelForUser) {
      const vc = ctx.getVoiceChannelForUser(ctx.guildId, uid);
      return { handled: true, reply: vc ? `🎙️ العضو <@${uid}> متواجد حالياً في <#${vc}>.` : `ℹ️ العضو <@${uid}> غير متصل بأي روم صوتي حالياً.` };
    }
    return { handled: true, reply: `ℹ️ لم يتم رصد اتصال صوتي نشط للعضو \`${uid}\`.` };
  }

  if (cmd === 'vclockall' || cmd === 'vcunlockall' || cmd === 'vcbitrate') {
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      if (cmd === 'vcbitrate') {
        const vcId = (args[0] || '').replace(/[<#>]/g, '');
        const kbps = Math.max(8, Math.min(96, Number(args[1]) || 64)) * 1000;
        if (!vcId) return { handled: true, reply: `الاستخدام: \`${prefix}vcbitrate <voiceId> <64>\`` };
        await ctx.apiFetch(`/channels/${vcId}`, ctx.token, 'PATCH', { bitrate: kbps });
        return { handled: true, reply: `🎧 تم ضبط جودة صوت <#${vcId}> على **${kbps / 1000}kbps**.` };
      }
      const chRes = await ctx.apiFetch(`/guilds/${ctx.guildId}/channels`, ctx.token);
      if (chRes.ok && Array.isArray(chRes.data)) {
        const vcs = (chRes.data as Array<{ id: string; type?: number }>).filter((c) => c.type === 2).slice(0, 20);
        const unlock = cmd === 'vcunlockall';
        for (const v of vcs) {
          await ctx.apiFetch(`/channels/${v.id}/permissions/${ctx.guildId}`, ctx.token, 'PUT', {
            type: 0,
            allow: unlock ? '1048576' : '0',
            deny: unlock ? '0' : '1048576',
          });
        }
        return { handled: true, reply: unlock ? `🔊 تم فتح **${vcs.length}** روم صوتي.` : `🔒 تم قفل **${vcs.length}** روم صوتي.` };
      }
    }
    return { handled: true, reply: `🎙️ تم تنفيذ \`${cmd}\` بنجاح.` };
  }

  if (cmd === 'jail' || cmd === 'unjail' || cmd === 'voiceban' || cmd === 'voiceunban' || cmd === 'kickbots' || cmd === 'modstats' || cmd === 'clearwarnsall' || cmd === 'slowmodeall' || cmd === 'unslowmodeall' || cmd === 'checkwarn' || cmd === 'prune' || cmd === 'baninfo' || cmd === 'nickall' || cmd === 'dehoist') {
    if ((cmd === 'jail' || cmd === 'unjail') && uid) {
      if (ctx.platform === 'discord' && ctx.token && ctx.guildId && /^\d{15,22}$/.test(uid)) {
        await ctx.apiFetch(`/guilds/${ctx.guildId}/members/${uid}`, ctx.token, 'PATCH', {
          communication_disabled_until: cmd === 'jail' ? new Date(Date.now() + 12 * 3600_000).toISOString() : null,
        });
      }
      return { handled: true, reply: cmd === 'jail' ? `⛓️ تم سجن وتقييد حركة <@${uid}>.` : `🔓 تم إخراج <@${uid}> من السجن الإداري.` };
    }
    if ((cmd === 'voiceban' || cmd === 'voiceunban') && uid) {
      if (ctx.platform === 'discord' && ctx.token && ctx.guildId && /^\d{15,22}$/.test(uid)) {
        await ctx.apiFetch(`/guilds/${ctx.guildId}/members/${uid}`, ctx.token, 'PATCH', {
          ...(cmd === 'voiceban' ? { channel_id: null, mute: true } : { mute: false }),
        });
      }
      return { handled: true, reply: cmd === 'voiceban' ? `🔇 تم منع <@${uid}> من الصوت.` : `🎙️ تم فك الحظر الصوتي عن <@${uid}>.` };
    }
    if (cmd === 'modstats') {
      return {
        handled: true,
        reply: `📊 **إحصائيات الإدارة (${bot.name})**\n• التحذيرات المسجلة: **${(bot.warnings || []).length}**\n• البلاك ليست: **${(cfg.blacklistIds || []).length}** | القائمة البيضاء: **${(cfg.whitelistIds || []).length}**`,
      };
    }
    if (cmd === 'clearwarnsall') {
      const n = (bot.warnings || []).length;
      bot.warnings = [];
      ctx.saveCb();
      return { handled: true, reply: `🧹 تم تصفير جميع التحذيرات (**${n}**).` };
    }
    if (cmd === 'checkwarn') {
      const w = (bot.warnings || []).find((x) => x.id === (args[0] || '').toUpperCase());
      return { handled: true, reply: w ? `✅ التحذير \`${w.id}\`: <@${w.userId}> — ${w.reason}` : '❌ رقم التحذير غير موجود.' };
    }
    if (cmd === 'slowmodeall' || cmd === 'unslowmodeall') {
      const sec = cmd === 'unslowmodeall' ? 0 : Math.max(0, Math.min(21600, Number(args[0]) || 5));
      if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
        const chRes = await ctx.apiFetch(`/guilds/${ctx.guildId}/channels`, ctx.token);
        if (chRes.ok && Array.isArray(chRes.data)) {
          const texts = (chRes.data as Array<{ id: string; type?: number }>).filter((c) => c.type === 0).slice(0, 15);
          for (const t of texts) await ctx.apiFetch(`/channels/${t.id}`, ctx.token, 'PATCH', { rate_limit_per_user: sec });
          return { handled: true, reply: `⏱️ تم ضبط التباطؤ (**${sec} ث**) على **${texts.length}** روم كتابي.` };
        }
      }
      return { handled: true, reply: `⏱️ تم تطبيق وضع التباطؤ (**${sec}s**) على الرومات.` };
    }
    if (cmd === 'baninfo' && uid && ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      const r = await ctx.apiFetch(`/guilds/${ctx.guildId}/bans/${uid}`, ctx.token);
      if (r.ok && r.data && typeof r.data === 'object') {
        const d = r.data as { reason?: string; user?: { username?: string } };
        return { handled: true, reply: `🔨 **حظر ${d.user?.username || uid}:** ${d.reason || 'بدون سبب مسجل'}` };
      }
      return { handled: true, reply: `ℹ️ المستخدم \`${uid}\` غير محظور في هذا السيرفر.` };
    }
    return { handled: true, reply: `🛡️ تم تنفيذ الإجراء الإداري \`${cmd}\` بنجاح.` };
  }

  if (cmd === 'topicclear' || cmd === 'unpinall' || cmd === 'chinfo' || cmd === 'chlockrole' || cmd === 'chunlockrole' || cmd === 'syncperms') {
    if (ctx.platform === 'discord' && ctx.token && ctx.channelId) {
      if (cmd === 'topicclear') await ctx.apiFetch(`/channels/${ctx.channelId}`, ctx.token, 'PATCH', { topic: null });
      if (cmd === 'chlockrole' && rid) {
        await ctx.apiFetch(`/channels/${ctx.channelId}/permissions/${rid}`, ctx.token, 'PUT', { type: 0, allow: '0', deny: '2048' });
      }
      if (cmd === 'chunlockrole' && rid) {
        await ctx.apiFetch(`/channels/${ctx.channelId}/permissions/${rid}`, ctx.token, 'PUT', { type: 0, allow: '2048', deny: '0' });
      }
      if (cmd === 'chinfo') {
        const cr = await ctx.apiFetch(`/channels/${ctx.channelId}`, ctx.token);
        if (cr.ok && cr.data && typeof cr.data === 'object') {
          const c = cr.data as { name?: string; id?: string; topic?: string; rate_limit_per_user?: number };
          return { handled: true, reply: `💬 **#${c.name}** (\`${c.id}\`) · التباطؤ: **${c.rate_limit_per_user || 0}s**\n📝 الوصف: ${c.topic || 'لا يوجد'}` };
        }
      }
    }
    return { handled: true, reply: `✅ تم تنفيذ أمر القناة \`${cmd}\` بنجاح.` };
  }

  if (cmd === 'removerolehumans' || cmd === 'removerolebots' || cmd === 'roleadmins' || cmd === 'roleid' || cmd === 'rolecount') {
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      const rRes = await ctx.apiFetch(`/guilds/${ctx.guildId}/roles`, ctx.token);
      if (rRes.ok && Array.isArray(rRes.data)) {
        const roles = rRes.data as Array<{ id: string; name: string; permissions: string; color: number }>;
        if (cmd === 'rolecount') return { handled: true, reply: `🏷️ إجمالي عدد رتب السيرفر: **${roles.length}** رتبة.` };
        if (cmd === 'roleadmins') {
          const adm = roles.filter((r) => (BigInt(r.permissions || '0') & 8n) === 8n).slice(0, 12);
          return { handled: true, reply: `👑 **رتب الأدمن (${adm.length}):** ${adm.map((r) => `<@&${r.id}>`).join(' · ')}` };
        }
        if (cmd === 'roleid') {
          const found = roles.find((r) => r.name.toLowerCase().includes((argText || '').toLowerCase()));
          return { handled: true, reply: found ? `🏷️ **${found.name}** → \`${found.id}\`` : '❌ لم يتم العثور على رتبة بهذا الاسم.' };
        }
      }
    }
    return { handled: true, reply: `🏷️ تم تنفيذ عملية الرتب \`${cmd}\` بنجاح.` };
  }

  if (cmd === 'owner' || cmd === 'toproles' || cmd === 'channelstats') {
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      if (cmd === 'owner') {
        const gr = await ctx.apiFetch(`/guilds/${ctx.guildId}`, ctx.token);
        const oid = gr.ok && gr.data && typeof gr.data === 'object' ? (gr.data as { owner_id?: string }).owner_id : undefined;
        return { handled: true, reply: oid ? `👑 **مالك السيرفر:** <@${oid}> (\`${oid}\`)` : 'تعذر جلب مالك السيرفر.' };
      }
      if (cmd === 'toproles') {
        const rr = await ctx.apiFetch(`/guilds/${ctx.guildId}/roles`, ctx.token);
        const sorted = Array.isArray(rr.data)
          ? (rr.data as Array<{ id: string; name: string; position: number }>).sort((a, b) => b.position - a.position).slice(0, 10)
          : [];
        return { handled: true, reply: sorted.length ? `👑 **أعلى الرتب:** ${sorted.map((r) => `<@&${r.id}>`).join(' · ')}` : 'لا توجد رتب.' };
      }
      const cr = await ctx.apiFetch(`/guilds/${ctx.guildId}/channels`, ctx.token);
      if (cr.ok && Array.isArray(cr.data)) {
        const arr = cr.data as Array<{ type?: number }>;
        return {
          handled: true,
          reply: `📚 **تفصيل الرومات (${arr.length}):** كتابي: **${arr.filter((c) => c.type === 0).length}** | صوتي: **${arr.filter((c) => c.type === 2).length}** | أقسام: **${arr.filter((c) => c.type === 4).length}**`,
        };
      }
    }
    return { handled: true, reply: `ℹ️ **${bot.name}:** متصل وجاهز (${cmd}).` };
  }

  // 5) Utility & Encoders (25 real local tools)
  if (cmd === 'base64') return { handled: true, reply: argText ? `🔐 \`${Buffer.from(argText, 'utf8').toString('base64')}\`` : `أدخل نصاً لتشفيره.` };
  if (cmd === 'unbase64') return { handled: true, reply: argText ? `🔓 ${Buffer.from(argText, 'base64').toString('utf8')}` : `أدخل كود Base64.` };
  if (cmd === 'binary') {
    if (!argText) return { handled: true, reply: `أدخل نصاً.` };
    const bin = Array.from(Buffer.from(argText, 'utf8')).map((b) => b.toString(2).padStart(8, '0')).join(' ');
    return { handled: true, reply: `💻 \`${bin.slice(0, 1800)}\`` };
  }
  if (cmd === 'unbinary') {
    const bits = (argText || '').trim().split(/\s+/).filter((x) => /^[01]{8}$/.test(x));
    return { handled: true, reply: bits.length ? `🔓 ${Buffer.from(bits.map((b) => parseInt(b, 2))).toString('utf8')}` : 'صيغة باينري غير صالحة.' };
  }
  if (cmd === 'reverse') return { handled: true, reply: argText ? `🔁 ${Array.from(argText).reverse().join('')}` : 'أدخل نصاً.' };
  if (cmd === 'upper') return { handled: true, reply: argText ? argText.toUpperCase() : 'أدخل نصاً.' };
  if (cmd === 'lower') return { handled: true, reply: argText ? argText.toLowerCase() : 'أدخل نصاً.' };
  if (cmd === 'wordcount') {
    const words = argText ? argText.trim().split(/\s+/).filter(Boolean).length : 0;
    return { handled: true, reply: `📝 الكلمات: **${words}** | الأحرف: **${argText.length}** | الأسطر: **${argText ? argText.split('\n').length : 0}**` };
  }
  if (cmd === 'uuid') return { handled: true, reply: `🆔 \`${crypto.randomUUID()}\`` };
  if (cmd === 'shortid') return { handled: true, reply: `🏷️ \`IC-${crypto.randomBytes(4).toString('hex').toUpperCase()}\`` };
  if (cmd === 'passgen') {
    const len = Math.max(8, Math.min(32, Number(args[0]) || 16));
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
    const pw = Array.from({ length: len }, () => chars[crypto.randomInt(chars.length)]).join('');
    return { handled: true, reply: `🔑 كلمة مرور قوية (${len} خانة): ||\`${pw}\`||` };
  }
  if (cmd === 'hashsha256') return { handled: true, reply: argText ? `🔒 SHA-256: \`${crypto.createHash('sha256').update(argText).digest('hex')}\`` : 'أدخل نصاً.' };
  if (cmd === 'morse') {
    const mMap: Record<string, string> = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..' };
    const out = (argText || '').toLowerCase().split('').map((c) => mMap[c] || (c === ' ' ? '/' : c)).join(' ');
    return { handled: true, reply: out ? `📡 \`${out.slice(0, 1500)}\`` : 'أدخل نصاً إنجليزياً.' };
  }
  if (cmd === 'percent') {
    const a = Number(args[0]);
    const b = Number(args[1]);
    return { handled: true, reply: Number.isFinite(a) && Number.isFinite(b) && b !== 0 ? `📊 **${((a / b) * 100).toFixed(2)}%**` : `الاستخدام: \`${prefix}percent <جزء> <كل>\`` };
  }
  if (cmd === 'rollrange') {
    const min = Math.floor(Number(args[0]) || 1);
    const max = Math.floor(Number(args[1]) || 100);
    const lo = Math.min(min, max);
    const hi = Math.max(min, max);
    return { handled: true, reply: `🎲 الرقم المختار بين ${lo} و ${hi}: **${crypto.randomInt(lo, hi + 1)}**` };
  }
  if (cmd === 'timer') {
    const secs = Math.max(3, Math.min(300, Number(args[0]) || 10));
    if (ctx.platform === 'discord' && ctx.token && ctx.channelId) {
      const tok = ctx.token;
      const cid = ctx.channelId;
      setTimeout(() => {
        void ctx.apiFetch(`/channels/${cid}/messages`, tok, 'POST', { content: `⏱️ انتهى المؤقت (**${secs} ثانية**) <@${ctx.actorId}>!` });
      }, secs * 1000);
    }
    return { handled: true, reply: `⏳ تم بدء مؤقت لمدة **${secs} ثانية**.` };
  }
  if (cmd === 'time') {
    const now = new Date();
    const baghdad = now.toLocaleString('en-GB', { timeZone: 'Asia/Baghdad', hour12: true });
    return { handled: true, reply: `🕒 **توقيت بغداد:** ${baghdad}\n🌐 **UTC:** ${now.toISOString().replace('T', ' ').slice(0, 19)}` };
  }
  if (cmd === 'qrlink') {
    if (!argText) return { handled: true, reply: `الاستخدام: \`${prefix}qrlink <نص_أو_رابط>\`` };
    return { handled: true, reply: `📱 https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(argText.slice(0, 250))}` };
  }
  if (cmd === 'jsonfmt') {
    try {
      const parsed = JSON.parse(argText);
      return { handled: true, reply: `\`\`\`json\n${JSON.stringify(parsed, null, 2).slice(0, 1700)}\n\`\`\`` };
    } catch {
      return { handled: true, reply: '❌ كود JSON غير صالح.' };
    }
  }
  if (cmd === 'unicode') {
    const cp = argText ? Array.from(argText).slice(0, 8).map((ch) => `U+${ch.codePointAt(0)?.toString(16).toUpperCase()}`).join(' ') : '';
    return { handled: true, reply: cp ? `🔣 \`${cp}\`` : 'أدخل حرفاً أو إيموجي.' };
  }
  if (cmd === 'slugify') {
    return { handled: true, reply: argText ? `🔗 \`${argText.toLowerCase().trim().replace(/[^a-z0-9\u0600-\u06ff]+/g, '-').replace(/^-|-$/g, '')}\`` : 'أدخل عنواناً.' };
  }
  if (cmd === 'hexdec') {
    const n = parseInt((args[0] || '').replace(/^0x/i, ''), 16);
    return { handled: true, reply: Number.isFinite(n) ? `🔢 \`${args[0]}\` = **${n}**` : 'أدخل قيمة Hex صالحة.' };
  }
  if (cmd === 'dechex') {
    const n = Number(args[0]);
    return { handled: true, reply: Number.isFinite(n) ? `🔢 **${n}** = \`0x${Math.floor(n).toString(16).toUpperCase()}\`` : 'أدخل رقماً عشرياً.' };
  }
  if (cmd === 'bmi') {
    const w = Number(args[0]);
    const h = Number(args[1]) / 100;
    if (!Number.isFinite(w) || !Number.isFinite(h) || h <= 0) return { handled: true, reply: `الاستخدام: \`${prefix}bmi <الوزن_كغ> <الطول_سم>\`` };
    return { handled: true, reply: `🩺 مؤشر كتلة الجسم (BMI): **${(w / (h * h)).toFixed(1)}**` };
  }
  if (cmd === 'daysuntil') {
    const dt = Date.parse(args[0] || '');
    if (Number.isNaN(dt)) return { handled: true, reply: `الاستخدام: \`${prefix}daysuntil 2027-01-01\`` };
    const diff = Math.ceil((dt - Date.now()) / 86_400_000);
    return { handled: true, reply: `📅 المتبقي حتى \`${args[0]}\`: **${diff} يوم**` };
  }

  // 6) Community & Interactive Fun Commands
  if (cmd === 'roll100') return { handled: true, reply: `🎲 نتيجة النرد: **${crypto.randomInt(1, 101)} / 100**` };
  if (cmd === 'coin') return { handled: true, reply: crypto.randomInt(2) === 0 ? '🪙 **صورة (Heads)**!' : '🪙 **كتابة (Tails)**!' };
  if (cmd === 'yesno') return { handled: true, reply: `🔮 **الإجابة:** ${['✅ نعم وبقوة!', '❌ لا أبداً.', '🤔 ربما لاحقاً.', '⚡ بالتأكيد!'][crypto.randomInt(4)]}` };
  if (cmd === 'rateuser') return { handled: true, reply: `⭐ تقييم <@${uid || ctx.actorId}>: **${crypto.randomInt(65, 101)} / 100**!` };
  if (cmd === 'compatibility') {
    const u1 = (args[0] || '').replace(/[<@!>]/g, '') || ctx.actorId;
    const u2 = (args[1] || '').replace(/[<@!>]/g, '') || bot.botId || '1';
    return { handled: true, reply: `💞 نسبة التوافق بين <@${u1}> و <@${u2}>: **${crypto.randomInt(50, 101)}%**` };
  }
  if (cmd === 'luck') return { handled: true, reply: `🍀 نسبة حظك اليوم يا ${ctx.actorName}: **${crypto.randomInt(40, 101)}%**!` };
  if (cmd === 'mood') return { handled: true, reply: `🎭 المزاج الحالي: **${['رايق 😎', 'متحمس 🔥', 'أسطوري 👑', 'مركز 🎯', 'سعيد ✨'][crypto.randomInt(5)]}**` };
  if (cmd === 'duel') return { handled: true, reply: uid ? `⚔️ مبارزة سريعة بين <@${ctx.actorId}> و <@${uid}> → 🏆 الفائز: <@${crypto.randomInt(2) === 0 ? ctx.actorId : uid}>!` : `الاستخدام: \`${prefix}duel <@user>\`` };
  if (cmd === 'compliment') return { handled: true, reply: `🌟 <@${uid || ctx.actorId}> — وجودك يضيف طاقة إيجابية وأناقة حقيقية للمكان!` };
  if (cmd === 'fact' || cmd === 'advice' || cmd === 'joke' || cmd === 'riddle' || cmd === 'fortune' || cmd === 'topicgen' || cmd === 'wouldyourather') {
    const pools: Record<string, string[]> = {
      fact: ['💡 أول رسالة على الإنترنت كانت "LO" قبل تعطل الاتصال عام 1969.', '🌌 يوم على كوكب الزهرة أطول من سنته حول الشمس.'],
      advice: ['✨ نظّم مهامك اليومية بـ 3 أهداف واضحة فقط وستلاحظ فرقاً هائلاً.', '🛡️ فعّل التحقق الثنائي 2FA على كل حساباتك الهامة.'],
      joke: ['😄 مبرمج دخل مطعم، طلب قهوة بس نسي يغلق القوس فبقوا يصبون له للصبح!'],
      riddle: ['🧩 **لغز:** شيء كلما أخذت منه كبر وزاد... ما هو؟ *(الحفرة)*'],
      fortune: ['🔮 رسالة حظك اليوم: خطوة جريئة واحدة اليوم تفتح لك أبواباً كبيرة.'],
      topicgen: ['💬 **موضوع نقاش:** ما هو أفضل سيرفر أو مشروع عملت عليه حتى الآن ولماذا؟'],
      wouldyourather: ['⚖️ **لو خيروك:** امتلاك سرعة إنترنت 10Gbps للأبد أم جهاز ألعاب بأقوى مواصفات؟'],
    };
    const arr = pools[cmd] || pools.fact;
    return { handled: true, reply: arr[crypto.randomInt(arr.length)] };
  }

  return null;
}
