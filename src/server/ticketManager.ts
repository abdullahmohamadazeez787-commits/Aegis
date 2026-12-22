import crypto from 'node:crypto';
import type { BotTicketConfig, BotTicketRecord, CloudBot } from '../types/cloud.ts';

export function getDefaultTicketConfig(botName = 'AEGIS Support'): BotTicketConfig {
  return {
    adminRoleIds: [],
    panelMode: 'button',
    embedTitle: `🎫 ${botName} — مركز الدعم الفني والطلبات`,
    embedDescription:
      'مرحباً بك! لفتح تذكرة خاصة لا يراها إلا أنت وفريق الإدارة المسؤول، اضغط على الزر أو اختر القسم المناسب بالأسفل.\n\nWelcome! Open a private support ticket visible only to you and our staff roles.',
    embedFooter: 'ايجيس Private Ticket System · سرية تامة وأرشفة تلقائية',
    embedColorHex: '#dc2626',
    buttonLabel: 'فتح تذكرة جديدة',
    buttonEmoji: '🎫',
    buttonStyle: 'Primary',
    selectPlaceholder: 'اختر قسم التذكرة المناسب...',
    selectOptions: [
      { id: 'support', label: 'دعم فني ومشاكل', description: 'مساعدة تقنية أو استفسار عام', emoji: '🛠️' },
      { id: 'orders', label: 'طلبات وشراء', description: 'شراء خدمات أو متابعة طلب', emoji: '🛒' },
      { id: 'reports', label: 'شكوى أو بلاغ', description: 'التواصل الخاص مع الإدارة العليا', emoji: '🛡️' },
    ],
    namingPattern: 'ticket-{num}-{user}',
    welcomeTitle: '🎫 تم فتح تذكرتك الخاصة بنجاح',
    welcomeMessage:
      'أهلاً بك {user} في غرفتك الخاصة! يرجى كتابة تفاصيل طلبك بوضوح، وسيقوم فريق الإدارة {roles} بالرد عليك بأسرع وقت. هذه القناة سرية ولا يشاهدها باقي الأعضاء.',
    maxOpenPerUser: 2,
    ticketCounter: 0,
    updatedAt: new Date().toISOString(),
  };
}

export function ensureBotTicketConfig(bot: { name: string; ticketConfig?: BotTicketConfig }): BotTicketConfig {
  const def = getDefaultTicketConfig(bot.name);
  if (!bot.ticketConfig) {
    bot.ticketConfig = def;
    return bot.ticketConfig;
  }
  const cur = bot.ticketConfig;
  bot.ticketConfig = {
    ...def,
    ...cur,
    adminRoleIds: Array.isArray(cur.adminRoleIds) ? cur.adminRoleIds.filter(Boolean) : [],
    selectOptions:
      Array.isArray(cur.selectOptions) && cur.selectOptions.length > 0
        ? cur.selectOptions
        : def.selectOptions,
    ticketCounter: typeof cur.ticketCounter === 'number' ? cur.ticketCounter : 0,
    maxOpenPerUser: Math.max(1, Math.min(10, Number(cur.maxOpenPerUser) || 2)),
  };
  return bot.ticketConfig;
}

export function parseHexColor(hex?: string, fallback = 0x336795): number {
  const clean = (hex || '').replace('#', '').trim();
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return parseInt(clean, 16);
  }
  return fallback;
}

export function parseDiscordComponentEmoji(raw?: string):
  | { id?: string; name: string; animated?: boolean }
  | undefined {
  const trimmed = (raw || '').trim();
  if (!trimmed) return undefined;
  const custom = trimmed.match(/^<(a)?:([a-zA-Z0-9_]+):(\d{15,22})>$/);
  if (custom) {
    return {
      animated: Boolean(custom[1]),
      name: custom[2],
      id: custom[3],
    };
  }
  return { name: trimmed.slice(0, 8) };
}

export function buttonStyleCode(style: BotTicketConfig['buttonStyle']): number {
  if (style === 'Success') return 3;
  if (style === 'Secondary') return 2;
  if (style === 'Danger') return 4;
  return 1;
}

export function buildPrivateTicketOverwrites(params: {
  guildId: string;
  openerId?: string;
  botId?: string;
  adminRoleIds?: string[];
}): Array<{ id: string; type: number; allow?: string; deny?: string }> {
  // VIEW_CHANNEL = 1024, SEND_MESSAGES = 2048, EMBED_LINKS = 16384, ATTACH_FILES = 32768, READ_MESSAGE_HISTORY = 65536
  // Total staff/opener allow = 117760 (manage_channels NOT needed on user)
  const ALLOW_PRIVATE = '117760';
  const ALLOW_BOT = '125952'; // includes MANAGE_MESSAGES (8192)
  const overwrites: Array<{ id: string; type: number; allow?: string; deny?: string }> = [
    { id: params.guildId, type: 0, deny: '1024' }, // Strictly hide from @everyone
  ];
  const seenRoles = new Set<string>();
  for (const rid of params.adminRoleIds || []) {
    if (/^\d{15,22}$/.test(rid) && rid !== params.guildId && !seenRoles.has(rid)) {
      seenRoles.add(rid);
      overwrites.push({ id: rid, type: 0, allow: ALLOW_PRIVATE });
    }
  }
  if (params.openerId && /^\d{15,22}$/.test(params.openerId)) {
    overwrites.push({ id: params.openerId, type: 1, allow: ALLOW_PRIVATE });
  }
  if (params.botId && /^\d{15,22}$/.test(params.botId)) {
    overwrites.push({ id: params.botId, type: 1, allow: ALLOW_BOT });
  }
  return overwrites;
}

export function buildTicketPanelPayload(
  bot: CloudBot,
  overrideTitle?: string
): {
  content: string;
  embeds: Array<Record<string, unknown>>;
  components: Array<Record<string, unknown>>;
} {
  const cfg = ensureBotTicketConfig(bot);
  const color = parseHexColor(cfg.embedColorHex, 0x336795);
  const title = (overrideTitle || cfg.embedTitle || `${bot.name} Support`).slice(0, 240);
  const description = (cfg.embedDescription || 'Open a private ticket.').slice(0, 3900);

  const embed: Record<string, unknown> = {
    title,
    description,
    color,
    footer: { text: (cfg.embedFooter || `${bot.name} · ايجيس Tickets`).slice(0, 200) },
  };
  if (cfg.embedThumbnailUrl && /^https?:\/\//i.test(cfg.embedThumbnailUrl)) {
    embed.thumbnail = { url: cfg.embedThumbnailUrl };
  }
  if (cfg.embedImageUrl && /^https?:\/\//i.test(cfg.embedImageUrl)) {
    embed.image = { url: cfg.embedImageUrl };
  }

  const components: Array<Record<string, unknown>> = [];

  if (cfg.panelMode === 'button') {
    const emojiObj = parseDiscordComponentEmoji(cfg.buttonEmoji);
    components.push({
      type: 1,
      components: [
        {
          type: 2,
          style: buttonStyleCode(cfg.buttonStyle),
          label: (cfg.buttonLabel || 'فتح تذكرة').slice(0, 75),
          custom_id: 'iraq_open_ticket',
          ...(emojiObj ? { emoji: emojiObj } : {}),
        },
      ],
    });
  } else if (cfg.panelMode === 'select') {
    const options = (cfg.selectOptions || []).slice(0, 25).map((opt, idx) => {
      const em = parseDiscordComponentEmoji(opt.emoji);
      return {
        label: (opt.label || `Option ${idx + 1}`).slice(0, 95),
        value: (opt.id || `cat_${idx}`).slice(0, 95),
        ...(opt.description ? { description: opt.description.slice(0, 95) } : {}),
        ...(em ? { emoji: em } : {}),
      };
    });
    if (options.length > 0) {
      components.push({
        type: 1,
        components: [
          {
            type: 3,
            custom_id: 'iraq_ticket_select',
            placeholder: (cfg.selectPlaceholder || 'اختر قسم التذكرة...').slice(0, 140),
            min_values: 1,
            max_values: 1,
            options,
          },
        ],
      });
    }
  } else {
    // Normal ticket mode: clean helpful footer inside embed so members use !ticket or /ticket
    embed.description = `${description}\n\n📝 **لفتح تذكرة عادية:** اكتب \`${bot.prefix || '!'}ticket <السبب>\` أو استخدم الأمر \`/ticket\``;
  }

  return {
    content: '',
    embeds: [embed],
    components,
  };
}

export function formatTicketChannelName(
  pattern: string,
  ticketNum: number,
  actorName: string,
  ticketId: string
): string {
  const numStr = String(ticketNum).padStart(3, '0');
  const safeUser = actorName
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '')
    .slice(0, 16);
  const raw = (pattern || 'ticket-{num}-{user}')
    .replace(/\{num\}/gi, numStr)
    .replace(/\{user\}/gi, safeUser || ticketId.toLowerCase())
    .replace(/\{id\}/gi, ticketId.toLowerCase())
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return raw || ticketId.toLowerCase();
}

export async function sendTicketLogEvent(params: {
  bot: CloudBot;
  token?: string;
  eventType: 'open' | 'claim' | 'close' | 'transcript';
  ticket: BotTicketRecord;
  actorName: string;
  actorId?: string;
  transcriptText?: string;
}) {
  const cfg = ensureBotTicketConfig(params.bot);
  const logCh = cfg.logChannelId;
  if (!params.token || !logCh || !/^\d{15,22}$/.test(logCh)) return;

  const titles = {
    open: `🟢 تم فتح تذكرة جديدة — ${params.ticket.id}`,
    claim: `🟡 تم استلام التذكرة — ${params.ticket.id}`,
    close: `🔴 تم إغلاق التذكرة — ${params.ticket.id}`,
    transcript: `📄 نسخة محادثة تذكرة (Transcript) — ${params.ticket.id}`,
  };
  const colors = {
    open: 0x10b981,
    claim: 0xf59e0b,
    close: 0xef4444,
    transcript: parseHexColor(cfg.embedColorHex, 0x336795),
  };

  const fields: Array<{ name: string; value: string; inline?: boolean }> = [
    { name: '🆔 رقم التذكرة', value: `\`${params.ticket.id}\``, inline: true },
    {
      name: '👤 صاحب التذكرة',
      value: params.ticket.openerId ? `<@${params.ticket.openerId}> (${params.ticket.openedBy})` : params.ticket.openedBy,
      inline: true,
    },
    {
      name: '📂 القسم / السبب',
      value: `${params.ticket.categoryLabel ? `[${params.ticket.categoryLabel}] ` : ''}${params.ticket.reason || 'دعم فني'}`.slice(0, 200),
      inline: false,
    },
  ];
  if (params.ticket.channelId) {
    fields.push({ name: '💬 القناة', value: `<#${params.ticket.channelId}> (\`${params.ticket.channelId}\`)`, inline: true });
  }
  if (params.ticket.claimedBy) {
    fields.push({ name: '🛡️ المستلم', value: params.ticket.claimedById ? `<@${params.ticket.claimedById}>` : params.ticket.claimedBy, inline: true });
  }
  if (params.eventType === 'close') {
    fields.push({ name: '🔒 أغلقت بواسطة', value: params.actorId ? `<@${params.actorId}> (${params.actorName})` : params.actorName, inline: true });
  }

  const embed: Record<string, unknown> = {
    title: titles[params.eventType],
    color: colors[params.eventType],
    fields,
    timestamp: new Date().toISOString(),
    footer: { text: `${params.bot.name} · Ticket Audit Log` },
  };
  if (params.ticket.transcriptSummary) {
    embed.description = `**ملخص المحادثة:**\n\`\`\`\n${params.ticket.transcriptSummary.slice(0, 1200)}\n\`\`\``;
  }

  try {
    if (params.transcriptText && params.transcriptText.trim()) {
      const form = new FormData();
      form.append('payload_json', JSON.stringify({ embeds: [embed] }));
      const blob = new Blob([params.transcriptText], { type: 'text/plain; charset=utf-8' });
      form.append('files[0]', blob, `transcript-${params.ticket.id.toLowerCase()}.txt`);
      await fetch(`https://discord.com/api/v10/channels/${logCh}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bot ${params.token}`,
          'User-Agent': 'AEGISCloudBotRunner (https://aegis-cloud.app, 3.0)',
        },
        body: form,
      });
      return;
    }

    await fetch(`https://discord.com/api/v10/channels/${logCh}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bot ${params.token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'AEGISCloudBotRunner (https://aegis-cloud.app, 3.0)',
      },
      body: JSON.stringify({ embeds: [embed] }),
    });
  } catch {
    // ignore log delivery failure
  }
}

export async function fetchTicketTranscriptText(
  channelId: string,
  token: string
): Promise<{ fullText: string; summary: string }> {
  try {
    const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages?limit=50`, {
      headers: {
        Authorization: `Bot ${token}`,
        'User-Agent': 'AEGISCloudBotRunner (https://aegis-cloud.app, 3.0)',
      },
    });
    if (!res.ok) return { fullText: '', summary: '' };
    const raw = (await res.json()) as Array<{
      author?: { username?: string; bot?: boolean };
      content?: string;
      timestamp?: string;
      embeds?: Array<{ title?: string }>;
    }>;
    if (!Array.isArray(raw) || raw.length === 0) return { fullText: '', summary: '' };

    const ordered = [...raw].reverse();
    const lines = ordered.map((m) => {
      const time = m.timestamp ? m.timestamp.slice(11, 19) : '';
      const who = m.author?.username || 'User';
      const body = (m.content || '').trim() || (m.embeds?.[0]?.title ? `[Embed: ${m.embeds[0].title}]` : '[Attachment]');
      return `[${time}] ${who}: ${body}`;
    });
    const fullText = `=== ايجيس Ticket Transcript ===\nMessages: ${lines.length}\n\n${lines.join('\n')}`;
    const summary = lines.slice(-6).join('\n').slice(0, 900);
    return { fullText, summary };
  } catch {
    return { fullText: '', summary: '' };
  }
}

export function generateTicketShortId(counter: number): string {
  return `TKT-${String(counter).padStart(3, '0')}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
}
