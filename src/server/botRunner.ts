import crypto from 'node:crypto';
import type { DiscordGatewayAdapterLibraryMethods } from '@discordjs/voice';
import { renderQuestTop10Png, type QuestLeaderboardEntry } from './questLeaderboardImage.ts';
import type {
  BotGameProfile,
  BotGiveawayRecord,
  BotGuildMetaResponse,
  BotShopProduct,
  BotTicketRecord,
  BotVoiceGuild,
  BotWarningRecord,
  BrandingTemplateId,
  CloudBot,
  MusicAudioFilter,
  MusicTrack,
} from '../types/cloud.ts';
import {
  EXTENDED_ALIAS_MAP,
  SYSTEM_ALLOWED_COMMAND_SET,
  SYSTEM_COMMAND_DIRECTORY,
  SYSTEM_TOTAL_COMMANDS_COUNT,
} from './botCommandsCatalog.ts';
import {
  buildPrivateTicketOverwrites,
  buildTicketPanelPayload,
  ensureBotTicketConfig,
  fetchTicketTranscriptText,
  formatTicketChannelName,
  generateTicketShortId,
  parseHexColor,
  sendTicketLogEvent,
} from './ticketManager.ts';
import {
  ensureBotSystemConfig,
  enforceSystemProtectionOnMessage,
  executeExtendedSystemCommand,
  recordDeletedChannelMessage,
  recordEditedChannelMessage,
} from './systemCommands.ts';
import {
  clearAiMemoryForScope,
  generateAiBotChatReply,
  generateAiBotImage,
  getDefaultBotAiConfig,
  looksLikeImageGenerationRequest,
} from './aiBot.ts';
import {
  connectToDiscordVoiceChannel,
  disconnectBotVoice,
  getVoicePlaybackPositionSec,
  getVoiceSession,
  pauseBotVoice,
  resumeBotVoice,
  setVoiceVolume,
  stopBotVoicePlayback,
  streamTrackToVoice,
  type DiscordGatewayRegistry,
} from './discordVoice.ts';
import { syncUserAccountMusicPresence } from './discordPresence.ts';
import { decodeDiscordFlags } from './discordToolsExtended.ts';
import {
  fetchDiscordQuests,
  listQuestRunsForUser,
  startSafeQuestRun,
  stopQuestRunForUser,
} from './discordQuests.ts';
import type {
  BotAutoLineConfig,
  BotMovieState,
  DiscordQuestTaskInfo,
  MovieItem,
  QuestSpeedMode,
} from '../types/cloud.ts';
import {
  BRANDING_ICON_CATALOG,
  BRANDING_PACK_COLORS,
  BRANDING_TEMPLATES_CATALOG,
  fetchImageDataUriSafe,
  renderAutoLineDividerPng,
  renderBotsOverviewCardPng,
  renderBrandingAvatarPng,
  renderBrandingSheetPng,
  renderServerStatsCardPng,
  renderUserProfileCardPng,
  resolveDesignColor,
  resolveIconCatalogItem,
  resolveTemplateCatalogItem,
  type BrandingPackStyle,
} from './discordBrandingPack.ts';
import { formatMovieDuration, searchRealMovies } from './movieStreamEngine.ts';
import {
  buildAvatarPublishPayload,
  ensureAvatarDefaults,
  ensureBankDefaults,
  ensureStreakDefaults,
  executeAvatarBotCommand,
  executeBankBotCommand,
  executeStreakBotCommand,
  recordStreakMessageActivity,
  startAvatarAutoScheduler,
  stopAvatarAutoScheduler,
} from './economyAvatarBots.ts';

function normalizePublicShareBaseUrl(url: string): string {
  const cleaned = String(url || '').trim().replace(/\/$/, '');
  if (!cleaned || !/^https?:\/\//i.test(cleaned)) {
    return 'https://ais-pre-vlfrxdyxnnwsqbykbjqou7-839484723719.europe-west2.run.app';
  }
  return cleaned.replace(/^(https?:\/\/)ais-dev-/i, '$1ais-pre-');
}

let publicAppBaseUrl = normalizePublicShareBaseUrl(
  process.env.PUBLIC_URL ||
    process.env.APP_URL ||
    'https://ais-pre-vlfrxdyxnnwsqbykbjqou7-839484723719.europe-west2.run.app'
);

export function setPublicAppBaseUrl(url: string) {
  if (url && /^https?:\/\//i.test(url)) {
    publicAppBaseUrl = normalizePublicShareBaseUrl(url);
  }
}

export interface StoredBot extends CloudBot {
  encryptedToken?: string;
}

export interface CommandExecutionContext {
  platform: 'discord' | 'telegram' | 'console';
  actorId: string;
  actorName: string;
  guildId?: string;
  channelId?: string;
  voiceChannelId?: string;
  messageId?: string;
  token?: string;
  targetUserId?: string;
  targetRoleId?: string;
  targetChannelId?: string;
  slashOptions?: Record<string, string | number | boolean>;
}

export interface DiscordComponentItem {
  type: number;
  style?: number;
  label?: string;
  custom_id?: string;
  url?: string;
  disabled?: boolean;
  placeholder?: string;
  min_values?: number;
  max_values?: number;
  emoji?: { id?: string; name: string; animated?: boolean };
  options?: Array<{
    label: string;
    value: string;
    description?: string;
    default?: boolean;
    emoji?: { id?: string; name: string; animated?: boolean };
  }>;
}

export interface CommandExecutionResult {
  handled: boolean;
  reply: string;
  embed?: {
    title?: string;
    url?: string;
    description?: string;
    color?: number;
    thumbnail?: { url: string };
    image?: { url: string };
    fields?: Array<{ name: string; value: string; inline?: boolean }>;
    timestamp?: string;
    footer?: { text: string };
  };
  embeds?: Array<{
    title?: string;
    url?: string;
    description?: string;
    color?: number;
    thumbnail?: { url: string };
    image?: { url: string };
    fields?: Array<{ name: string; value: string; inline?: boolean }>;
    timestamp?: string;
    footer?: { text: string };
  }>;
  components?: Array<{
    type: number;
    components: DiscordComponentItem[];
  }>;
  rawComponentsV2?: unknown[];
  flags?: number;
  fileAttachment?: {
    name: string;
    buffer: Buffer;
    mimeType: string;
  };
  fileAttachments?: Array<{
    name: string;
    buffer: Buffer;
    mimeType: string;
  }>;
  trackPlayed?: MusicTrack;
  updateOriginalMessage?: boolean;
  ephemeral?: boolean;
}

function deriveAesKey(secret: string): Buffer {
  return crypto.createHash('sha256').update(secret).digest();
}

export function encryptBotToken(token: string, secret: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveAesKey(secret), iv);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptBotToken(payload: string, secretOrList: string | string[]): string | null {
  const candidates = (Array.isArray(secretOrList) ? secretOrList : [secretOrList]).filter(Boolean);
  const parts = payload.split('.');
  if (parts.length !== 3) return null;
  const [ivStr, tagStr, dataStr] = parts;

  for (const secret of candidates) {
    try {
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        deriveAesKey(secret),
        Buffer.from(ivStr, 'base64url')
      );
      decipher.setAuthTag(Buffer.from(tagStr, 'base64url'));
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(dataStr, 'base64url')),
        decipher.final(),
      ]);
      return decrypted.toString('utf8');
    } catch {
      // try next candidate secret
    }
  }
  return null;
}

interface ActiveDiscordHandle {
  kind: 'discord';
  ws: WebSocket | null;
  heartbeatTimer: NodeJS.Timeout | null;
  reconnectTimer: NodeJS.Timeout | null;
  stopped: boolean;
  lastHeartbeatSent: number;
  lastAckAt: number;
  awaitingAck: boolean;
  connectingSince: number;
  reconnectAttempts: number;
  lastSeq: number | null;
  sessionId?: string;
  resumeGatewayUrl?: string;
  registry: DiscordGatewayRegistry;
  intentTier: 0 | 1 | 2;
  token?: string;
}

interface ActiveTelegramHandle {
  kind: 'telegram';
  stopped: boolean;
  timer: NodeJS.Timeout | null;
  offset: number;
  lastPollAt: number;
}

type RunnerHandle = ActiveDiscordHandle | ActiveTelegramHandle;

interface XOGameState {
  id: string;
  playerId: string;
  playerName: string;
  board: Array<'X' | 'O' | null>;
  finished: boolean;
}

interface BlackjackGameState {
  id: string;
  playerId: string;
  playerName: string;
  bet: number;
  playerHand: number[];
  dealerHand: number[];
  finished: boolean;
}

interface ChannelChallengeState {
  kind: 'guess' | 'fast' | 'scramble' | 'quiz' | 'math';
  answer: string;
  reward: number;
  prompt: string;
}

const activeRunners = new Map<string, RunnerHandle>();
const activeXoGames = new Map<string, XOGameState>();
const activeBjGames = new Map<string, BlackjackGameState>();
const activeChallenges = new Map<string, ChannelChallengeState>();
const giveawayTimers = new Map<string, NodeJS.Timeout>();
const afkUsers = new Map<string, { reason: string; since: number }>();
const recentChannelMessagesCache = new Map<string, { author: string; content: string }>();

const DISCORD_UA = 'AEGISCloudBotRunner (https://aegis-cloud.app, 3.0)';

const MUSIC_ONLY_COMMANDS = new Set([
  'play',
  'radio',
  'skip',
  'previous',
  'pause',
  'resume',
  'stop',
  'nowplaying',
  'queue',
  'volume',
  'musicmute',
  'loop',
  'rewind',
  'forward',
  'replay',
  'seek',
  'shuffle',
  'clearqueue',
  'autoplay',
  'filters',
  'voteskip',
  'jump',
  'lyrics',
  'join',
  'stay247',
  'leave',
]);

const CORE_COMMANDS = new Set(['ping', 'status', 'uptime', 'stats', 'help', 'start']);

const SYSTEM_TEMPLATE_COMMANDS = SYSTEM_ALLOWED_COMMAND_SET;

const TICKET_TEMPLATE_COMMANDS = new Set([
  'panel',
  'ticket',
  'claim',
  'close',
  'tadd',
  'tremove',
  'trename',
  'ttranscript',
]);

const AI_TEMPLATE_COMMANDS = new Set(['ai', 'imagine', 'clearai']);

const SHOP_TEMPLATE_COMMANDS = new Set([
  'shop',
  'additem',
  'removeitem',
  'buy',
  'balance',
  'daily',
  'transfer',
  'order',
  'tax',
]);

const GAMES_ONLY_COMMANDS = new Set([
  'xo',
  'blackjack',
  'rps',
  'guess',
  'fast',
  'slots',
  'work',
  'rob',
  'dice',
  '8ball',
  'choose',
  'iq',
  'rate',
  'ship',
  'quote',
  'hug',
  'slap',
  'rank',
  'leaderboard',
  'coinflip',
  'roulette',
  'trivia',
  'kut',
  'quiz',
  'math',
  'tod',
  'scramble',
]);

const GAMES_TEMPLATE_COMMANDS = new Set([
  ...GAMES_ONLY_COMMANDS,
  'balance',
  'daily',
  'transfer',
]);

const QUEST_OWNER_COMMANDS = new Set([
  'quests',
  'badge',
  'questnotify',
  'completequest',
  'queststop',
  'questpanel',
]);

const MAKER_OWNER_COMMANDS = new Set([
  ...Array.from(SYSTEM_TEMPLATE_COMMANDS),
  'autoline',
  'bc',
  'obc',
  'gstart',
]);

const MOVIE_OWNER_COMMANDS = new Set([
  'movie',
  'f',
  'movielist',
  'movievol',
  'moviepause',
  'movieresume',
  'moviestop',
  'movieskip',
  'join',
  'stay247',
  'leave',
]);

const DESIGNER_OWNER_COMMANDS = new Set(['designpack', 'designcolors', 'pack']);

const TELEGRAM_TEMPLATE_COMMANDS = new Set([
  'menu',
  'shop',
  'additem',
  'removeitem',
  'buy',
  'balance',
  'daily',
  'transfer',
  'order',
  'panel',
  'ticket',
  'claim',
  'close',
  'tax',
  'calc',
]);

function isCommandAllowedForTemplate(templateId: string, cmd: string): boolean {
  if (CORE_COMMANDS.has(cmd)) return true;
  if (templateId === 'discord-maker-owner') return MAKER_OWNER_COMMANDS.has(cmd);
  if (templateId === 'discord-movie-owner') return MOVIE_OWNER_COMMANDS.has(cmd);
  if (templateId === 'discord-designer-owner') return DESIGNER_OWNER_COMMANDS.has(cmd);
  if (templateId === 'discord-music-hd') return MUSIC_ONLY_COMMANDS.has(cmd);
  if (MUSIC_ONLY_COMMANDS.has(cmd)) return false;
  if (templateId === 'discord-games-hub') return GAMES_TEMPLATE_COMMANDS.has(cmd);
  if (GAMES_ONLY_COMMANDS.has(cmd)) return false;
  if (templateId === 'discord-quests-owner') return QUEST_OWNER_COMMANDS.has(cmd);
  if (QUEST_OWNER_COMMANDS.has(cmd)) return false;
  if (templateId === 'discord-system-pro') return SYSTEM_TEMPLATE_COMMANDS.has(cmd);
  if (templateId === 'discord-tickets-v2') return TICKET_TEMPLATE_COMMANDS.has(cmd);
  if (templateId === 'discord-ai-pro') return AI_TEMPLATE_COMMANDS.has(cmd);
  if (templateId === 'discord-shop-auto') return SHOP_TEMPLATE_COMMANDS.has(cmd);
  if (templateId === 'telegram-support-bot') return TELEGRAM_TEMPLATE_COMMANDS.has(cmd);
  if (templateId === 'discord-bank-pro' || templateId === 'discord-streak-pro' || templateId === 'discord-avatar-auto') return true;
  return SYSTEM_TEMPLATE_COMMANDS.has(cmd);
}

function appendBotLog(bot: StoredBot, line: string, saveCb: () => void) {
  if (!Array.isArray(bot.logs)) bot.logs = [];
  const stamp = new Date().toISOString().slice(11, 19);
  bot.logs.push(`[${stamp}] ${line}`);
  if (bot.logs.length > 120) {
    bot.logs = bot.logs.slice(-120);
  }
  saveCb();
}

export function ensureBotStatefulDefaults(bot: StoredBot) {
  if (!Array.isArray(bot.logs)) bot.logs = [];
  if (!bot.musicState) {
    bot.musicState = {
      isPlaying: false,
      volume: 80,
      isMuted: false,
      previousVolume: 80,
      loopMode: 'off',
      autoplay: false,
      filter: 'off',
      playbackTarget: 'both',
      presenceEnabled: false,
      nowPlaying: null,
      queue: [],
      history: [],
      voteSkipUsers: [],
      updatedAt: new Date().toISOString(),
    };
  } else {
    if (!Array.isArray(bot.musicState.queue)) bot.musicState.queue = [];
    if (!Array.isArray(bot.musicState.history)) bot.musicState.history = [];
    if (!Array.isArray(bot.musicState.voteSkipUsers)) bot.musicState.voteSkipUsers = [];
    if (!bot.musicState.filter) bot.musicState.filter = 'off';
    if (!bot.musicState.playbackTarget) bot.musicState.playbackTarget = 'both';
    if (typeof bot.musicState.presenceEnabled !== 'boolean') bot.musicState.presenceEnabled = false;
  }
  if (!bot.voiceState) {
    bot.voiceState = {
      connected: false,
      stay247: false,
      selfDeaf: true,
      selfMute: false,
      updatedAt: new Date().toISOString(),
    };
  }
  if (!Array.isArray(bot.liveGuilds)) {
    bot.liveGuilds = [];
  }
  if (!Array.isArray(bot.shopProducts)) {
    bot.shopProducts =
      bot.templateId === 'discord-shop-auto' || bot.templateId === 'telegram-support-bot'
        ? [
            {
              id: 'prod_vip',
              name: 'VIP Role Pass',
              price: 150,
              stock: 25,
              deliveryPayload: 'IRAQ-VIP-ROLE-ACTIVATED',
            },
            {
              id: 'prod_nitro',
              name: 'Cloud Starter Key',
              price: 300,
              stock: 10,
              deliveryPayload: 'IRAQ-CLOUD-KEY-9042',
            },
          ]
        : [];
  }
  if (!Array.isArray(bot.botTickets)) {
    bot.botTickets = [];
  }
  if (!Array.isArray(bot.giveaways)) {
    bot.giveaways = [];
  }
  if (!Array.isArray(bot.warnings)) {
    bot.warnings = [];
  }
  if (!bot.gameProfiles || typeof bot.gameProfiles !== 'object') {
    bot.gameProfiles = {};
  }
  if (!Array.isArray(bot.gamesNoPrefixChannels)) {
    bot.gamesNoPrefixChannels = [];
  }
  if (bot.templateId === 'discord-tickets-v2') {
    ensureBotTicketConfig(bot);
  }
  if (bot.templateId === 'discord-system-pro') {
    ensureBotSystemConfig(bot);
  }
  if (bot.templateId === 'discord-ai-pro' && !bot.aiConfig) {
    bot.aiConfig = getDefaultBotAiConfig();
  }
  if (bot.templateId === 'discord-ai-pro' && !Array.isArray(bot.aiHistory)) {
    bot.aiHistory = [];
  }
  if (bot.templateId === 'discord-quests-owner' && !bot.questConfig) {
    bot.questConfig = {
      notifyOnDrop: true,
      notifyOnComplete: true,
      autoPollIntervalMin: 15,
      announcedQuestIds: [],
      completedLogs: [],
      updatedAt: new Date().toISOString(),
    };
  }
  if (!Array.isArray(bot.commandShortcuts)) {
    bot.commandShortcuts = [];
  }
  if (bot.templateId === 'discord-maker-owner') {
    ensureBotSystemConfig(bot);
    if (!bot.autoLineConfig) {
      bot.autoLineConfig = {
        enabled: false,
        channelIds: [],
        lineText: '',
        lineImageUrl: '',
        lineStyle: 'neon',
        lineColorHex: '#38bdf8',
        cooldownSec: 2,
        updatedAt: new Date().toISOString(),
      };
    } else {
      if (!bot.autoLineConfig.lineStyle) bot.autoLineConfig.lineStyle = 'neon';
      if (!bot.autoLineConfig.lineColorHex) bot.autoLineConfig.lineColorHex = '#38bdf8';
    }
  }
  if (bot.templateId === 'discord-movie-owner' && !bot.movieState) {
    bot.movieState = {
      isPlaying: false,
      volume: 85,
      isPaused: false,
      nowPlaying: null,
      queue: [],
      updatedAt: new Date().toISOString(),
    };
  }
  if (bot.templateId === 'discord-bank-pro') {
    ensureBankDefaults(bot);
  }
  if (bot.templateId === 'discord-streak-pro') {
    ensureStreakDefaults(bot);
  }
  if (bot.templateId === 'discord-avatar-auto') {
    ensureAvatarDefaults(bot);
  }
}

const movieSearchCache = new Map<string, MovieItem[]>();
const lastAutoLinePerChannel = new Map<string, number>();

export async function createMovieWatchTogetherInvite(
  voiceChannelId: string,
  botToken: string,
  botClientId?: string
): Promise<{ url: string; mode: 'custom_site' | 'youtube_fallback' } | undefined> {
  if (!voiceChannelId || !/^\d{15,22}$/.test(voiceChannelId) || !botToken) return undefined;
  if (!botClientId || !/^\d{15,22}$/.test(botClientId)) return undefined;
  try {
    const res = await fetch(`https://discord.com/api/v10/channels/${voiceChannelId}/invites`, {
      method: 'POST',
      headers: {
        Authorization: `Bot ${botToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        max_age: 7200,
        max_uses: 0,
        target_type: 2,
        target_application_id: botClientId,
      }),
      signal: AbortSignal.timeout(1800),
    });
    const data = (await res.json().catch(() => ({}))) as { code?: string };
    if (res.ok && data.code) {
      return { url: `https://discord.gg/${data.code}`, mode: 'custom_site' };
    }
  } catch {
    // Activities may not be enabled on this application yet
  }
  return undefined;
}

export function buildMovieDiscordPlayerPayload(
  bot: StoredBot,
  opts?: { notice?: string; updateOriginalMessage?: boolean; voiceStatus?: string }
): CommandExecutionResult {
  ensureBotStatefulDefaults(bot);
  const mv = bot.movieState!;
  const cur = mv.nowPlaying;
  const cinemaUrl = `${publicAppBaseUrl}/?cinema=${encodeURIComponent(bot.id)}`;
  if (!cur) {
    return {
      handled: true,
      updateOriginalMessage: opts?.updateOriginalMessage,
      reply: '',
      embed: {
        title: '🎬 مشغّل السينما والأفلام متوقف',
        description:
          opts?.notice || 'استخدم `/movie <اسم الفيلم>` أو `F <اسم الفيلم>` للبحث واختيار الفيلم بالبوستر والتشغيل الفوري.',
        color: 0x336795,
      },
      components: [],
    };
  }

  const row2Buttons: DiscordComponentItem[] = [
    {
      type: 2,
      style: 3,
      label: '📺 Watch Together (موقعنا بالفويس)',
      custom_id: 'iraq_movie_launch_activity',
    },
    { type: 2, style: 5, label: '🎥 فتح السينما بالموقع', url: cinemaUrl },
  ];
  if (mv.activityInviteUrl) {
    row2Buttons.push({
      type: 2,
      style: 5,
      label: mv.activityMode === 'custom_site' ? '🔗 رابط نشاط الموقع' : '🔗 رابط Watch Together',
      url: mv.activityInviteUrl,
    });
  }

  const voiceLine = opts?.voiceStatus
    ? opts.voiceStatus
    : mv.voiceChannelId
      ? `🎙️ **بث صوت الفويس:** <#${mv.voiceChannelId}>`
      : '⚠️ **صوت الفويس:** ادخل قناة صوتية ثم أعد تشغيل الأمر ليصعد البوت معك';

  return {
    handled: true,
    updateOriginalMessage: opts?.updateOriginalMessage,
    reply: '',
    embed: {
      title: `🎬 ${cur.title} (${cur.year})`,
      url: cinemaUrl,
      description: [
        `🎭 **التصنيف:** ${cur.genre} · ⏱️ **المدة:** ${formatMovieDuration(cur.durationSec)}`,
        `🔊 **الصوت:** ${mv.volume}% · ${mv.isPaused ? '⏸️ متوقف مؤقتاً' : '▶️ قيد العرض'}`,
        voiceLine,
        `📺 **زر Watch Together أسفل الرسالة:** يفتح شاشة موقعنا مباشرة داخل قناة الفويس!`,
        mv.activityInviteUrl
          ? `🔗 **رابط دعوة النشاط في الفويس:** [اضغط لفتح البث المشترك](${mv.activityInviteUrl})`
          : '',
        `🎥 **شاشة المشاهدة بالموقع HD:** [اضغط هنا لفتح سينما الفيلم](${cinemaUrl})`,
        cur.synopsis ? `\n📝 ${cur.synopsis}` : '',
        mv.queue.length > 0
          ? `\n📜 **قائمة الانتظار (${mv.queue.length}):**\n` +
            mv.queue.slice(0, 4).map((q, idx) => `\`${idx + 1}.\` **${q.title}** (${q.year})`).join('\n')
          : '',
        opts?.notice ? `\n${opts.notice}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      color: 0xe11d48,
      ...(cur.posterUrl ? { image: { url: cur.posterUrl } } : {}),
      footer: { text: `بطلب من ${cur.requestedBy} · استعمل F <اسم> لتشغيل فيلم جديد` },
    },
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: mv.isPaused ? 3 : 1,
            label: mv.isPaused ? '▶️ استئناف' : '⏸️ إيقاف مؤقت',
            custom_id: 'iraq_movie_toggle',
          },
          { type: 2, style: 2, label: '🔉 -15%', custom_id: 'iraq_movie_voldown' },
          { type: 2, style: 2, label: '🔊 +15%', custom_id: 'iraq_movie_volup' },
          { type: 2, style: 1, label: '⏭️ التالي', custom_id: 'iraq_movie_skip' },
          { type: 2, style: 4, label: '⏹️ إيقاف', custom_id: 'iraq_movie_stop' },
        ],
      },
      {
        type: 1,
        components: row2Buttons,
      },
    ],
  };
}

export async function startMoviePlaybackInVoiceAndState(
  bot: StoredBot,
  movie: MovieItem,
  opts: { actorId?: string; guildId?: string; voiceChannelId?: string },
  saveCb: () => void
): Promise<{ voiceOk: boolean; voiceChannelId?: string; voiceChannelName?: string; voiceError?: string }> {
  ensureBotStatefulDefaults(bot);
  const mv = bot.movieState!;
  mv.nowPlaying = movie;
  mv.isPlaying = true;
  mv.isPaused = false;
  mv.activityInviteUrl = undefined;
  mv.activityMode = undefined;
  mv.updatedAt = new Date().toISOString();

  const asTrack: MusicTrack = {
    id: movie.id,
    title: movie.title,
    artist: `${movie.genre} (${movie.year})`,
    durationSec: movie.durationSec,
    artworkUrl: movie.posterUrl,
    streamUrl: movie.streamUrl,
    source: 'itunes',
    requestedBy: movie.requestedBy,
    addedAt: movie.addedAt,
  };

  let voiceOk = false;
  let voiceChannelId = mv.voiceChannelId || bot.voiceState?.channelId;
  let voiceChannelName = bot.voiceState?.channelName;
  let voiceError: string | undefined;

  const handle = activeRunners.get(bot.id);
  if (!handle || handle.kind !== 'discord') {
    voiceError =
      bot.connectionMode === 'sandbox'
        ? 'البوت بدون توكن دسكورد متصل (Sandbox) — أضف التوكن من لوحة التحكم لبث الصوت بالفويس.'
        : 'البوت غير متصل حالياً ببوابة دسكورد — تأكد من تشغيل البوت وصلاحيات الفويس.';
    appendBotLog(bot, `[Movie-Voice] Skipped VC join (${voiceError})`, saveCb);
    saveCb();
    return { voiceOk: false, voiceError };
  }

  const existing = getVoiceSession(bot.id);
  const desiredChannelId = opts.voiceChannelId || mv.voiceChannelId || bot.voiceState?.channelId;
  if (!existing || (desiredChannelId && existing.channelId !== desiredChannelId)) {
    const joinRes = await joinBotVoiceForUserOrChannel(bot, saveCb, {
      userDiscordId: opts.actorId,
      guildId: opts.guildId || mv.voiceGuildId || bot.voiceState?.guildId,
      channelId: desiredChannelId,
      fallbackToFirstGuildVc: true,
    });
    if (joinRes.ok) {
      voiceOk = true;
      voiceChannelId = joinRes.channelId;
      voiceChannelName = joinRes.channelName;
      mv.voiceChannelId = joinRes.channelId;
      mv.voiceGuildId = joinRes.guildId;
      mv.guildId = joinRes.guildId;
    } else {
      voiceError = joinRes.error || 'تعذر دخول قناة الفويس (تحقق من صلاحيات Connect و Speak للبوت).';
      appendBotLog(bot, `[Movie-Voice] Join failed: ${voiceError}`, saveCb);
    }
  } else if (existing) {
    voiceOk = true;
    voiceChannelId = existing.channelId;
    voiceChannelName = existing.channelName;
    mv.voiceChannelId = existing.channelId;
    mv.voiceGuildId = existing.guildId;
    mv.guildId = existing.guildId;
  }

  const invitePromise =
    mv.voiceChannelId && handle.token
      ? createMovieWatchTogetherInvite(mv.voiceChannelId, handle.token, bot.botId)
      : Promise.resolve(undefined);

  if (getVoiceSession(bot.id)) {
    voiceOk = streamTrackToVoice(
      bot.id,
      asTrack,
      mv.volume ?? 85,
      () => {
        const next = mv.queue.shift() || null;
        mv.nowPlaying = next;
        mv.isPlaying = Boolean(next);
        if (!next) {
          mv.activityInviteUrl = undefined;
          mv.activityMode = undefined;
        }
        mv.updatedAt = new Date().toISOString();
        saveCb();
        if (next) {
          void startMoviePlaybackInVoiceAndState(bot, next, opts, saveCb);
        }
      },
      (err) => appendBotLog(bot, `[Movie-Voice] ${err}`, saveCb),
      { startOffsetSec: 0, filter: 'off' }
    );
  }

  const inv = await invitePromise;
  if (inv) {
    mv.activityInviteUrl = inv.url;
    mv.activityMode = inv.mode;
  }
  saveCb();
  return { voiceOk, voiceChannelId, voiceChannelName, voiceError };
}

const musicSearchCache = new Map<string, { tracks: MusicTrack[]; expiresAt: number }>();

let cachedSoundCloudClientId: string | null = null;
let soundCloudClientIdExpiresAt = 0;

function normalizeArabicText(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip tashkeel & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeArabicForCompare(input: string): string {
  return normalizeArabicText(input).replace(/ة/g, 'ه').toLowerCase();
}

function normalizeArabicAndKurdishChars(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[یىئ]/g, 'ي')
    .replace(/[کگ]/g, (ch) => (ch === 'ک' ? 'ك' : 'گ'))
    .replace(/[ە]/g, 'ه')
    .replace(/[ۆ]/g, 'و')
    .replace(/[ێ]/g, 'ي')
    .replace(/[ڵ]/g, 'ل')
    .replace(/[ڕ]/g, 'ر')
    .replace(/[ڤ]/g, 'ف')
    .trim();
}

function buildMusicSearchVariants(rawQuery: string): string[] {
  const clean = rawQuery.replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  const seen = new Set<string>();
  const out: string[] = [];
  const pushUnique = (val: string) => {
    const v = val.replace(/\s+/g, ' ').trim();
    if (v && !seen.has(v.toLowerCase())) {
      seen.add(v.toLowerCase());
      out.push(v);
    }
  };

  pushUnique(clean);

  // Strip common Arabic/Kurdish intent prefixes
  const strippedPrefix = clean
    .replace(
      /^(?:شغل|ابحث|اسمع|اغنية|اغنيه|شيلة|شيله|موسيقى|موال|من\s+الحان|الحان|كلمات|مقطع|گۆرانی|ستران)\s+/i,
      ''
    )
    .trim();
  if (strippedPrefix) pushUnique(strippedPrefix);

  const norm = normalizeArabicText(strippedPrefix || clean);
  if (norm) {
    pushUnique(norm);
    // Common Arabic dialect spelling: word-final ه <-> ة (e.g. يومين وليله <-> يومين وليلة)
    pushUnique(norm.replace(/ه(?=$|\s)/g, 'ة'));
    pushUnique(norm.replace(/ة(?=$|\s)/g, 'ه'));
  }

  // Kurdish Sorani/Kurmanji + Persian keyboard -> standard Arabic character variant
  const kurdishToAr = normalizeArabicAndKurdishChars(strippedPrefix || clean);
  if (kurdishToAr) {
    pushUnique(kurdishToAr);
  }

  return out.slice(0, 6);
}

function cleanVideoTitleForMusicSearch(rawTitle: string): string {
  return rawTitle
    .replace(
      /\([^)]*(?:official|video|audio|lyric|lyrics|hd|hq|4k|live|clip|فيديو|كلمات|حصريا|حصري|موسيقى|مترجم)[^)]*\)/gi,
      ' '
    )
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/【[^】]*】/g, ' ')
    .replace(/#\S+/g, ' ')
    .replace(/@\S+/g, ' ')
    .replace(/(?:ft\.?|feat\.?)\s+/gi, ' ')
    .replace(/\s*[|｜/]\s*/g, ' ')
    .replace(/\s*[-–—]{2,}\s*/g, ' ')
    .replace(/[^\p{L}\p{N}\s\-()']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

let soundCloudClientIdInFlight: Promise<string | null> | null = null;

async function getSoundCloudClientId(forceRefresh = false): Promise<string | null> {
  if (!forceRefresh && cachedSoundCloudClientId && soundCloudClientIdExpiresAt > Date.now()) {
    return cachedSoundCloudClientId;
  }
  if (!forceRefresh && soundCloudClientIdInFlight) {
    return soundCloudClientIdInFlight;
  }

  soundCloudClientIdInFlight = (async () => {
    try {
      const pageRes = await fetch('https://soundcloud.com', {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0 Safari/537.36' },
        signal: AbortSignal.timeout(4000),
      });
      if (!pageRes.ok) return cachedSoundCloudClientId;
      const html = await pageRes.text();
      const jsUrls = [...html.matchAll(/https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js/g)].map((m) => m[0]);
      for (const jsUrl of jsUrls.slice(-6).reverse()) {
        const jsRes = await fetch(jsUrl, { signal: AbortSignal.timeout(3500) });
        if (!jsRes.ok) continue;
        const js = await jsRes.text();
        const match = js.match(/client_id:"([a-zA-Z0-9]{20,40})"/);
        if (match?.[1]) {
          cachedSoundCloudClientId = match[1];
          soundCloudClientIdExpiresAt = Date.now() + 4 * 60 * 60_000;
          return cachedSoundCloudClientId;
        }
      }
    } catch {
      // keep existing cached key if available
    } finally {
      soundCloudClientIdInFlight = null;
    }
    return cachedSoundCloudClientId;
  })();

  return soundCloudClientIdInFlight;
}

// Warm SoundCloud client_id on server startup so first !p is instantaneous
void getSoundCloudClientId();

type SoundCloudRawTrack = {
  id?: number;
  title?: string;
  duration?: number;
  streamable?: boolean;
  permalink_url?: string;
  artwork_url?: string | null;
  user?: { username?: string; avatar_url?: string | null };
  media?: {
    transcodings?: Array<{
      url?: string;
      format?: { protocol?: string; mime_type?: string };
    }>;
  };
};

async function resolveSoundCloudItemToTrack(
  item: SoundCloudRawTrack,
  clientId: string,
  requestedBy: string,
  nowIso: string
): Promise<MusicTrack | null> {
  if (!item.id || !item.title || item.streamable === false) return null;
  const transcodings = (item.media?.transcodings || []).filter((t) => {
    const proto = t.format?.protocol || '';
    const mime = t.format?.mime_type || '';
    // Only unencrypted streams (FFmpeg cannot decode SoundCloud SAMPLE-AES encrypted-hls)
    // and skip audio/mpegurl which returns empty/undefined on v2 API
    return (proto === 'progressive' || proto === 'hls') && mime !== 'audio/mpegurl';
  });

  if (transcodings.length === 0) return null;

  const ordered = [
    ...transcodings.filter((t) => t.format?.protocol === 'progressive' && t.format?.mime_type?.startsWith('audio/mpeg')),
    ...transcodings.filter((t) => t.format?.protocol === 'progressive'),
    ...transcodings.filter((t) => t.format?.protocol === 'hls' && t.format?.mime_type?.includes('mp4a')),
    ...transcodings,
  ];
  const uniqueOrdered = Array.from(new Set(ordered));

  for (const picked of uniqueOrdered.slice(0, 3)) {
    if (!picked?.url) continue;
    try {
      const sep = picked.url.includes('?') ? '&' : '?';
      const streamMeta = await fetch(`${picked.url}${sep}client_id=${encodeURIComponent(clientId)}`, {
        signal: AbortSignal.timeout(2500),
      });
      if (!streamMeta.ok) continue;
      const streamJson = (await streamMeta.json().catch(() => ({}))) as { url?: string };
      if (!streamJson.url) continue;
      const artRaw = item.artwork_url || item.user?.avatar_url || '';
      return {
        id: `sc_${item.id}`,
        title: item.title,
        artist: item.user?.username || 'SoundCloud',
        durationSec: item.duration ? Math.max(1, Math.round(item.duration / 1000)) : 180,
        artworkUrl: artRaw.replace('-large', '-t500x500'),
        streamUrl: streamJson.url,
        transcodingUrl: picked.url,
        webUrl: item.permalink_url,
        source: 'soundcloud',
        requestedBy,
        addedAt: nowIso,
      };
    } catch {
      // try next unencrypted transcoding
    }
  }
  return null;
}

export async function refreshSoundCloudTrackUrl(track: MusicTrack): Promise<MusicTrack> {
  if (track.source !== 'soundcloud' || !track.transcodingUrl) return track;
  const ageMs = Date.now() - (Date.parse(track.addedAt || '') || 0);
  if (ageMs >= 0 && ageMs < 8 * 60_000) return track;

  let clientId = await getSoundCloudClientId();
  if (!clientId) return track;

  const tryFetch = async (cid: string) => {
    const sep = track.transcodingUrl!.includes('?') ? '&' : '?';
    return fetch(`${track.transcodingUrl}${sep}client_id=${encodeURIComponent(cid)}`, {
      signal: AbortSignal.timeout(2500),
    });
  };

  try {
    let res = await tryFetch(clientId);
    if (res.status === 401 || res.status === 403) {
      const refreshed = await getSoundCloudClientId(true);
      if (refreshed) {
        clientId = refreshed;
        res = await tryFetch(clientId);
      }
    }
    if (!res.ok) return track;
    const json = (await res.json().catch(() => ({}))) as { url?: string };
    if (json.url) {
      return { ...track, streamUrl: json.url, addedAt: new Date().toISOString() };
    }
  } catch {
    // keep existing streamUrl
  }
  return track;
}

async function fetchSoundCloudTracks(
  query: string,
  requestedBy: string,
  nowIso: string,
  limit = 5
): Promise<MusicTrack[]> {
  let clientId = await getSoundCloudClientId();
  if (!clientId) return [];

  const doSearch = async (cid: string) => {
    return fetch(
      `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(query)}&client_id=${encodeURIComponent(cid)}&limit=${limit + 3}`,
      {
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
        signal: AbortSignal.timeout(3200),
      }
    );
  };

  try {
    let res = await doSearch(clientId);
    if (res.status === 401 || res.status === 403) {
      const refreshed = await getSoundCloudClientId(true);
      if (!refreshed) return [];
      clientId = refreshed;
      res = await doSearch(clientId);
    }
    if (!res.ok) return [];

    const data = (await res.json().catch(() => ({}))) as { collection?: SoundCloudRawTrack[] };
    const candidates = (data.collection || [])
      .filter((item) => item.id && item.title && item.streamable !== false && (item.media?.transcodings?.length || 0) > 0)
      .slice(0, limit + 3);

    const resolved = await Promise.all(
      candidates.map((item) => resolveSoundCloudItemToTrack(item, clientId!, requestedBy, nowIso))
    );

    return resolved.filter((t): t is MusicTrack => Boolean(t)).slice(0, limit);
  } catch {
    return [];
  }
}

async function fetchItunesTracks(
  query: string,
  requestedBy: string,
  nowIso: string,
  country?: string
): Promise<MusicTrack[]> {
  try {
    const countryParam = country ? `&country=${encodeURIComponent(country)}` : '';
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music${countryParam}&limit=5`,
      { signal: AbortSignal.timeout(1600) }
    );
    if (!res.ok) return [];
    const data = (await res.json().catch(() => ({}))) as {
      results?: Array<{
        trackId?: number;
        trackName?: string;
        artistName?: string;
        trackViewUrl?: string;
        trackTimeMillis?: number;
        artworkUrl100?: string;
        previewUrl?: string;
      }>;
    };
    const out: MusicTrack[] = [];
    for (const item of data.results || []) {
      if (!item.previewUrl || !item.trackName) continue;
      out.push({
        id: `it_${item.trackId || crypto.randomBytes(4).toString('hex')}`,
        title: item.trackName,
        artist: item.artistName || 'Unknown Artist',
        durationSec: 30, // iTunes previewUrl is always a 30s audio clip
        artworkUrl: (item.artworkUrl100 || '').replace('100x100bb', '300x300bb'),
        streamUrl: item.previewUrl,
        webUrl: item.trackViewUrl,
        source: 'itunes',
        requestedBy,
        addedAt: nowIso,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchDeezerTracks(query: string, requestedBy: string, nowIso: string): Promise<MusicTrack[]> {
  try {
    const res = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=4`, {
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return [];
    const data = (await res.json().catch(() => ({}))) as {
      data?: Array<{
        id?: number;
        title?: string;
        link?: string;
        duration?: number;
        preview?: string;
        artist?: { name?: string };
        album?: { cover_medium?: string; cover_big?: string };
      }>;
    };
    const out: MusicTrack[] = [];
    for (const item of data.data || []) {
      if (!item.preview || !item.title) continue;
      out.push({
        id: `dz_${item.id || crypto.randomBytes(4).toString('hex')}`,
        title: item.title,
        artist: item.artist?.name || 'Deezer',
        durationSec: 30, // Deezer public preview is 30s
        artworkUrl: item.album?.cover_big || item.album?.cover_medium || '',
        streamUrl: item.preview,
        webUrl: item.link,
        source: 'deezer',
        requestedBy,
        addedAt: nowIso,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchAudiusTracks(query: string, requestedBy: string, nowIso: string): Promise<MusicTrack[]> {
  try {
    const res = await fetch(
      `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=iraqcloud&limit=3`,
      { signal: AbortSignal.timeout(1300) }
    );
    if (!res.ok) return [];
    const data = (await res.json().catch(() => ({}))) as {
      data?: Array<{
        id?: string;
        title?: string;
        duration?: number;
        user?: { name?: string };
        artwork?: { '150x150'?: string; '480x480'?: string };
      }>;
    };
    const out: MusicTrack[] = [];
    for (const item of data.data || []) {
      if (!item.id || !item.title) continue;
      out.push({
        id: `au_${item.id}`,
        title: item.title,
        artist: item.user?.name || 'Audius Artist',
        durationSec: item.duration || 180,
        artworkUrl: item.artwork?.['480x480'] || item.artwork?.['150x150'] || '',
        streamUrl: `https://discoveryprovider.audius.co/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=iraqcloud`,
        source: 'audius',
        requestedBy,
        addedAt: nowIso,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function discoverTrackHintsViaLyricsAndYouTube(query: string): Promise<string[]> {
  const hints: string[] = [];
  const seen = new Set<string>();
  const addHint = (text: string) => {
    const cleaned = cleanVideoTitleForMusicSearch(text);
    if (cleaned.length >= 2 && !seen.has(cleaned.toLowerCase())) {
      seen.add(cleaned.toLowerCase());
      hints.push(cleaned);
    }
  };

  const lrcPromise = fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(query)}`, {
    signal: AbortSignal.timeout(1800),
  })
    .then(async (r) => {
      if (!r.ok) return;
      const arr = (await r.json().catch(() => [])) as Array<{ trackName?: string; artistName?: string }>;
      for (const hit of arr.slice(0, 3)) {
        if (hit.trackName) addHint(`${hit.artistName || ''} ${hit.trackName}`);
      }
    })
    .catch(() => undefined);

  const ytPromise = fetch(
    `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
    {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'ar,ku,en;q=0.9',
      },
      signal: AbortSignal.timeout(2600),
    }
  )
    .then(async (r) => {
      if (!r.ok) return;
      const html = await r.text();
      const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
      if (!match?.[1]) return;
      const data = JSON.parse(match[1]) as {
        contents?: {
          twoColumnSearchResultsRenderer?: {
            primaryContents?: {
              sectionListRenderer?: {
                contents?: Array<{
                  itemSectionRenderer?: {
                    contents?: Array<{
                      videoRenderer?: {
                        videoId?: string;
                        title?: { runs?: Array<{ text?: string }> };
                        ownerText?: { runs?: Array<{ text?: string }> };
                      };
                    }>;
                  };
                }>;
              };
            };
          };
        };
      };
      const sections = data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
      for (const sec of sections) {
        for (const item of sec.itemSectionRenderer?.contents || []) {
          const vr = item.videoRenderer;
          if (!vr?.videoId) continue;
          const rawTitle = (vr.title?.runs || []).map((x) => x.text || '').join('');
          const owner = (vr.ownerText?.runs || []).map((x) => x.text || '').join('');
          // Split bilingual YouTube titles like "Amr Diab - Nour El Ein | عمرو دياب - نور العين"
          const segments = rawTitle.split(/\s*[|｜/]\s*/).map((s) => s.trim()).filter(Boolean);
          for (const seg of segments.slice(0, 2)) {
            addHint(seg);
          }
          addHint(rawTitle);
          if (rawTitle && owner && !rawTitle.toLowerCase().includes(owner.toLowerCase())) {
            addHint(`${owner} ${segments[0] || rawTitle}`);
          }
          if (hints.length >= 6) return;
        }
      }
    })
    .catch(() => undefined);

  await Promise.all([lrcPromise, ytPromise]);
  return hints;
}

function dedupeAndScoreTracks(
  tracks: MusicTrack[],
  queryVariants: string[],
  hintVariants: string[] = []
): MusicTrack[] {
  const normVariants = queryVariants.map((v) => normalizeArabicForCompare(normalizeArabicAndKurdishChars(v)));
  const normHints = hintVariants.map((h) => normalizeArabicForCompare(normalizeArabicAndKurdishChars(h)));
  const tokens = Array.from(
    new Set(
      normVariants
        .join(' ')
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
    )
  );
  const hintTokens = Array.from(
    new Set(
      normHints
        .join(' ')
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
    )
  );
  const wantsRemix = /(remix|ريمكس|دي\s*جي|\bdj\b|slowed|بطيء|مسرع|sped)/i.test(queryVariants.join(' '));

  const byId = new Map<string, MusicTrack>();
  for (const t of tracks) {
    if (!byId.has(t.id)) byId.set(t.id, t);
  }

  return [...byId.values()].sort((a, b) => {
    const score = (tr: MusicTrack) => {
      const hay = normalizeArabicForCompare(normalizeArabicAndKurdishChars(`${tr.title} ${tr.artist}`));
      let s = 0;
      if (tr.source === 'soundcloud') s += 35; // Full tracks with unencrypted audio
      if (tr.durationSec >= 60) s += 20;
      for (const v of normVariants) {
        if (v && hay.includes(v)) s += 55;
      }
      for (const h of normHints) {
        if (h && hay.includes(h)) s += 42;
      }
      let matchedTokens = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) matchedTokens++;
      }
      s += matchedTokens * 14;
      let matchedHintTokens = 0;
      for (const tok of hintTokens) {
        if (hay.includes(tok)) matchedHintTokens++;
      }
      s += Math.min(matchedHintTokens, 4) * 11;
      if (wantsRemix && /(remix|ريمكس|dj|slowed|بطيء|مسرع|sped)/i.test(hay)) {
        s += 28;
      }
      return s;
    };
    return score(b) - score(a);
  });
}

async function resolveDirectMusicUrl(
  rawUrl: string,
  requestedBy: string,
  nowIso: string
): Promise<{ tracks: MusicTrack[]; derivedQuery?: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { tracks: [] };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { tracks: [] };
  }

  const host = parsed.hostname.toLowerCase();

  // 1. Direct SoundCloud Track / Playlist / Short URL resolution
  if (host === 'soundcloud.com' || host.endsWith('.soundcloud.com') || host === 'on.soundcloud.com') {
    let clientId = await getSoundCloudClientId();
    if (clientId) {
      try {
        const res = await fetch(
          `https://api-v2.soundcloud.com/resolve?url=${encodeURIComponent(parsed.toString())}&client_id=${encodeURIComponent(clientId)}`,
          { signal: AbortSignal.timeout(3500) }
        );
        if (res.ok) {
          const obj = (await res.json().catch(() => null)) as
            | (SoundCloudRawTrack & { kind?: string; tracks?: SoundCloudRawTrack[]; title?: string })
            | null;
          if (obj?.kind === 'track') {
            const tr = await resolveSoundCloudItemToTrack(obj, clientId, requestedBy, nowIso);
            if (tr) return { tracks: [tr] };
            if (obj.title) return { tracks: [], derivedQuery: obj.title };
          } else if (obj?.kind === 'playlist' && Array.isArray(obj.tracks)) {
            const list = await Promise.all(
              obj.tracks
                .slice(0, 6)
                .map((item) => resolveSoundCloudItemToTrack(item, clientId!, requestedBy, nowIso))
            );
            const ready = list.filter((t): t is MusicTrack => Boolean(t));
            if (ready.length > 0) return { tracks: ready };
          }
        }
      } catch {
        // fallback to oembed title
      }
    }

    try {
      const oe = await fetch(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(parsed.toString())}`, {
        signal: AbortSignal.timeout(2500),
      });
      if (oe.ok) {
        const data = (await oe.json().catch(() => ({}))) as { title?: string; author_name?: string };
        const q = cleanVideoTitleForMusicSearch(`${data.title || ''} ${data.author_name || ''}`);
        if (q) return { tracks: [], derivedQuery: q };
      }
    } catch {
      // ignore
    }
  }

  // 2. YouTube / YouTube Music URL -> extract title & artist via oEmbed -> play full audio
  if (
    host === 'youtu.be' ||
    host === 'youtube.com' ||
    host === 'www.youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com'
  ) {
    try {
      const oe = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(parsed.toString())}&format=json`,
        { signal: AbortSignal.timeout(2500) }
      );
      if (oe.ok) {
        const data = (await oe.json().catch(() => ({}))) as { title?: string; author_name?: string };
        const cleanedTitle = cleanVideoTitleForMusicSearch(data.title || '');
        const cleanAuthor = (data.author_name || '').replace(/\s*-\s*Topic$/i, '').trim();
        const combined = cleanedTitle || cleanAuthor;
        if (combined) {
          return { tracks: [], derivedQuery: combined };
        }
      }
    } catch {
      // ignore
    }
  }

  // 3. Spotify Track / Album URL -> extract track name via Spotify oEmbed -> play full audio
  if (host === 'open.spotify.com' || host === 'spotify.link') {
    try {
      const oe = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(parsed.toString())}`, {
        signal: AbortSignal.timeout(2500),
      });
      if (oe.ok) {
        const data = (await oe.json().catch(() => ({}))) as { title?: string };
        const cleaned = cleanVideoTitleForMusicSearch(data.title || '');
        if (cleaned) return { tracks: [], derivedQuery: cleaned };
      }
    } catch {
      // ignore
    }
  }

  return { tracks: [] };
}

export async function searchMusicTracks(
  query: string,
  requestedBy = 'ايجيس',
  fastMode = false
): Promise<MusicTrack[]> {
  let clean = query.trim();
  if (!clean) return [];

  const cacheKey = normalizeArabicText(clean).toLowerCase();
  const cached = musicSearchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() && cached.tracks.length > 0) {
    const nowIso = new Date().toISOString();
    return cached.tracks.map((t) => ({ ...t, requestedBy, addedAt: nowIso }));
  }

  const nowIso = new Date().toISOString();

  // Direct URL support (SoundCloud, YouTube, Spotify) like Luna Bot
  if (/^https?:\/\//i.test(clean)) {
    const resolved = await resolveDirectMusicUrl(clean, requestedBy, nowIso);
    if (resolved.tracks.length > 0) {
      musicSearchCache.set(cacheKey, {
        tracks: resolved.tracks,
        expiresAt: Date.now() + 15 * 60_000,
      });
      return resolved.tracks;
    }
    if (resolved.derivedQuery) {
      clean = resolved.derivedQuery;
    }
  }

  const variants = buildMusicSearchVariants(clean);
  const primaryQuery = variants[0] || clean;
  const altQuery = variants.find((v) => v !== primaryQuery) || primaryQuery;
  const wordCount = primaryQuery.split(/\s+/).filter(Boolean).length;
  const isLyricOrDialectQuery =
    wordCount >= 3 ||
    /[کگەۆێڵڕڤچپژ]/u.test(clean) ||
    /(ريمكس|remix|كردي|كوردي|عراقي|شيلة|شيلات|دبكة|دبكات|بطيء|مسرع|slowed|موال|حفلة)/i.test(clean);

  // Tier 1: Parallel search across SoundCloud (full songs), iTunes Arabic/Kurdish-region/Global,
  // AND parallel YouTube/LRCLIB lyric->title resolution whenever user entered a lyric line or dialect/remix query
  const [scPrimary, scAlt, itEg, itSa, itTr, itUs, earlyHints] = await Promise.all([
    fetchSoundCloudTracks(primaryQuery, requestedBy, nowIso, 5),
    altQuery !== primaryQuery ? fetchSoundCloudTracks(altQuery, requestedBy, nowIso, 4) : Promise.resolve([]),
    fetchItunesTracks(altQuery, requestedBy, nowIso, 'EG'),
    !fastMode ? fetchItunesTracks(altQuery, requestedBy, nowIso, 'SA') : Promise.resolve([]),
    !fastMode && /[کگەۆێڵڕڤچپژ]|كردي|كوردي|kurd/i.test(clean)
      ? fetchItunesTracks(primaryQuery, requestedBy, nowIso, 'TR')
      : Promise.resolve([]),
    !fastMode ? fetchItunesTracks(primaryQuery, requestedBy, nowIso, 'US') : Promise.resolve([]),
    !fastMode && isLyricOrDialectQuery ? discoverTrackHintsViaLyricsAndYouTube(primaryQuery) : Promise.resolve([]),
  ]);

  let tracks = dedupeAndScoreTracks([...scPrimary, ...scAlt, ...itEg, ...itSa, ...itTr, ...itUs], variants);

  // Tier 2: Resolve discovered song titles from YouTube/LRCLIB into full playable tracks
  // Always run when lyric/dialect hints were found OR no strong full SoundCloud match exists yet
  const topScoreMatchesQuery = tracks.some((t) => {
    const hay = normalizeArabicForCompare(normalizeArabicAndKurdishChars(`${t.title} ${t.artist}`));
    return variants.some((v) => hay.includes(normalizeArabicForCompare(normalizeArabicAndKurdishChars(v))));
  });
  const hasFullTrack = tracks.some((t) => t.source === 'soundcloud' || t.durationSec >= 60);

  let allHints = earlyHints;
  if (tracks.length === 0 || !hasFullTrack || (earlyHints.length > 0 && !topScoreMatchesQuery)) {
    const [lateHints, dzTracks, auTracks] = await Promise.all([
      earlyHints.length > 0 ? Promise.resolve(earlyHints) : discoverTrackHintsViaLyricsAndYouTube(primaryQuery),
      tracks.length === 0 ? fetchDeezerTracks(altQuery, requestedBy, nowIso) : Promise.resolve([]),
      tracks.length === 0 ? fetchAudiusTracks(primaryQuery, requestedBy, nowIso) : Promise.resolve([]),
    ]);
    allHints = lateHints;

    const resolvedFromHints: MusicTrack[] = [];
    if (allHints.length > 0) {
      const hintQueries = allHints.slice(0, 3);
      const hintResults = await Promise.all(
        hintQueries.flatMap((hq) => [
          fetchSoundCloudTracks(hq, requestedBy, nowIso, 4),
          fetchItunesTracks(hq, requestedBy, nowIso, 'EG'),
          fetchDeezerTracks(hq, requestedBy, nowIso),
        ])
      );
      for (const batch of hintResults) {
        resolvedFromHints.push(...batch);
      }
    }

    tracks = dedupeAndScoreTracks(
      [...tracks, ...resolvedFromHints, ...dzTracks, ...auTracks],
      variants,
      allHints
    );
  }

  // Tier 3: Similar-song keyword relaxation fallback so fuzzy/lyric/melody phrases still match closest song
  if (tracks.length === 0) {
    const words = normalizeArabicText(variants[variants.length - 1] || clean)
      .split(/\s+/)
      .filter((w) => w.length >= 2)
      .sort((a, b) => b.length - a.length);
    if (words.length >= 2) {
      const relaxedQuery = words.slice(0, 2).join(' ');
      const [scRel, itRel, dzRel] = await Promise.all([
        fetchSoundCloudTracks(relaxedQuery, requestedBy, nowIso, 4),
        fetchItunesTracks(relaxedQuery, requestedBy, nowIso, 'EG'),
        fetchDeezerTracks(relaxedQuery, requestedBy, nowIso),
      ]);
      tracks = dedupeAndScoreTracks([...scRel, ...itRel, ...dzRel], [relaxedQuery, ...variants], allHints);
    }
  }

  if (tracks.length > 0) {
    if (musicSearchCache.size >= 250) {
      const oldestKey = musicSearchCache.keys().next().value;
      if (oldestKey) musicSearchCache.delete(oldestKey);
    }
    musicSearchCache.set(cacheKey, {
      tracks,
      expiresAt: Date.now() + 15 * 60_000,
    });
  }

  return tracks;
}

export function stopBotRunner(botId: string) {
  disconnectBotVoice(botId);
  stopAvatarAutoScheduler(botId);
  const handle = activeRunners.get(botId);
  if (!handle) return;
  handle.stopped = true;
  if (handle.kind === 'discord') {
    if (handle.heartbeatTimer) clearInterval(handle.heartbeatTimer);
    if (handle.reconnectTimer) clearTimeout(handle.reconnectTimer);
    handle.heartbeatTimer = null;
    handle.reconnectTimer = null;
    if (handle.ws) {
      try {
        handle.ws.close(1000, 'Stopped by ايجيس');
      } catch {
        // ignore close errors
      }
    }
  } else {
    if (handle.timer) clearTimeout(handle.timer);
    handle.timer = null;
  }
  activeRunners.delete(botId);
}

export async function validateDiscordToken(token: string): Promise<{
  ok: boolean;
  permanentInvalid?: boolean;
  id?: string;
  username?: string;
  avatarUrl?: string;
  error?: string;
}> {
  try {
    const res = await fetch('https://discord.com/api/v10/users/@me', {
      headers: {
        Authorization: `Bot ${token}`,
        'User-Agent': DISCORD_UA,
      },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) {
      return {
        ok: false,
        permanentInvalid: res.status === 401 || res.status === 403,
        error: `Discord rejected token (HTTP ${res.status}).`,
      };
    }
    const data = (await res.json()) as { id?: string; username?: string; avatar?: string };
    const avatarUrl =
      data.id && data.avatar
        ? `https://cdn.discordapp.com/avatars/${data.id}/${data.avatar}.png?size=256`
        : undefined;
    return {
      ok: true,
      id: data.id,
      username: data.username,
      avatarUrl,
    };
  } catch (err) {
    return {
      ok: false,
      permanentInvalid: false,
      error: err instanceof Error ? err.message : 'Network error validating Discord token',
    };
  }
}

export async function updateDiscordBotIdentity(
  bot: StoredBot,
  token: string,
  updates: { name?: string; avatarUrlOrData?: string; activityText?: string },
  saveCb: () => void
): Promise<{ ok: boolean; warning?: string }> {
  const payload: Record<string, string> = {};
  if (updates.name && updates.name.trim() && updates.name.trim() !== bot.botUsername) {
    payload.username = updates.name.trim().slice(0, 32);
  }

  if (updates.avatarUrlOrData && updates.avatarUrlOrData.trim()) {
    const raw = updates.avatarUrlOrData.trim();
    if (raw.startsWith('data:image/')) {
      payload.avatar = raw;
    } else if (/^https?:\/\//i.test(raw)) {
      try {
        const imgRes = await fetch(raw);
        if (imgRes.ok) {
          const contentType = imgRes.headers.get('content-type') || 'image/png';
          const buf = Buffer.from(await imgRes.arrayBuffer());
          payload.avatar = `data:${contentType.split(';')[0]};base64,${buf.toString('base64')}`;
        } else {
          return { ok: false, warning: `Could not download avatar URL (HTTP ${imgRes.status}).` };
        }
      } catch (err) {
        return {
          ok: false,
          warning: err instanceof Error ? err.message : 'Failed to fetch avatar URL.',
        };
      }
    }
  }

  // Update Gateway Presence live if activityText updated
  if (updates.activityText) {
    const handle = activeRunners.get(bot.id);
    if (handle?.kind === 'discord' && handle.ws?.readyState === WebSocket.OPEN) {
      handle.ws.send(
        JSON.stringify({
          op: 3,
          d: {
            since: null,
            activities: [{ name: updates.activityText, type: 2 }],
            status: 'online',
            afk: false,
          },
        })
      );
    }
  }

  if (Object.keys(payload).length === 0) {
    return { ok: true };
  }

  if (bot.platform === 'discord' && token) {
    const res = await discordApiFetch('/users/@me', token, 'PATCH', payload);
    if (!res.ok) {
      const msg =
        res.data && typeof res.data === 'object' && 'message' in res.data
          ? String((res.data as { message?: string }).message)
          : `Discord HTTP ${res.status}`;
      appendBotLog(bot, `[Profile] Discord identity update refused: ${msg}`, saveCb);
      return { ok: false, warning: msg };
    }
    const u = res.data as { id?: string; username?: string; avatar?: string };
    if (u.username) bot.botUsername = u.username;
    if (u.id && u.avatar) {
      bot.avatarUrl = `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=256`;
    }
    appendBotLog(bot, `[Profile] Updated live Discord bot identity (@${bot.botUsername}).`, saveCb);
    return { ok: true };
  }

  return { ok: true };
}

function getSlashDefinitionsForTemplate(templateId: string) {
  const base = [
    { name: 'ping', description: 'Check ايجيس bot gateway latency' },
    { name: 'status', description: 'View live bot uptime, latency, and modules' },
    { name: 'help', description: 'Show all commands & shortcuts supported by this bot' },
  ];

  if (templateId === 'discord-music-hd') {
    return [
      ...base,
      { name: 'join', description: 'Join your current Discord Voice Channel immediately' },
      { name: 'stay247', description: 'Pin the music bot in your current Voice Channel 24/7' },
      { name: 'leave', description: 'Disconnect the music bot from Voice Channel' },
      {
        name: 'play',
        description: 'Join your voice channel and play any song live',
        options: [{ name: 'query', description: 'Song title or artist name', type: 3, required: true }],
      },
      { name: 'skip', description: 'Skip to the next song in queue' },
      { name: 'previous', description: 'Play the previous track' },
      { name: 'pause', description: 'Pause current playback' },
      { name: 'resume', description: 'Resume playback' },
      { name: 'replay', description: 'Replay current track from 0:00' },
      { name: 'stop', description: 'Stop music and clear queue' },
      { name: 'nowplaying', description: 'Show the full 20-button Music Player' },
      { name: 'queue', description: 'Show current playing track and queue' },
      { name: 'shuffle', description: 'Shuffle queued tracks' },
      { name: 'loop', description: 'Cycle loop mode (off / track / queue)' },
      { name: 'autoplay', description: 'Toggle automatic next song radio' },
      { name: 'lyrics', description: 'Fetch lyrics for the playing song' },
      {
        name: 'volume',
        description: 'Set player volume (0-150)',
        options: [{ name: 'level', description: 'Volume percentage 0-150', type: 4, required: true }],
      },
    ];
  }

  if (templateId === 'discord-system-pro') {
    return [
      ...base,
      {
        name: 'say',
        description: 'Send a direct message as the bot',
        options: [{ name: 'text', description: 'Message content', type: 3, required: true }],
      },
      {
        name: 'embed',
        description: 'Send a formatted Discord Embed message',
        options: [{ name: 'content', description: 'Title | Description | #HexColor', type: 3, required: true }],
      },
      {
        name: 'poll',
        description: 'Create a quick vote poll',
        options: [{ name: 'content', description: 'Question | Option 1 | Option 2', type: 3, required: true }],
      },
      {
        name: 'broadcast',
        description: 'Broadcast a DM message to server members',
        options: [{ name: 'message', description: 'Announcement message', type: 3, required: true }],
      },
      {
        name: 'giveaway',
        description: 'Start an interactive Giveaway with Join button',
        options: [
          { name: 'duration', description: 'Duration e.g. 5m, 1h, 30s', type: 3, required: true },
          { name: 'prize', description: 'Giveaway prize name', type: 3, required: true },
        ],
      },
      { name: 'gend', description: 'End the active giveaway and pick winner' },
      { name: 'greroll', description: 'Reroll a winner for the last ended giveaway' },
      { name: 'serverinfo', description: 'Fetch live Discord server details and counts' },
      {
        name: 'userinfo',
        description: 'Inspect a Discord user profile',
        options: [{ name: 'user', description: 'Target user', type: 6, required: false }],
      },
      {
        name: 'avatar',
        description: 'Show a user avatar image',
        options: [{ name: 'user', description: 'Target user', type: 6, required: false }],
      },
      {
        name: 'clear',
        description: 'Delete recent channel messages (1-50)',
        options: [{ name: 'amount', description: 'Number of messages (1-50)', type: 4, required: true }],
      },
      {
        name: 'timeout',
        description: 'Timeout a server member',
        options: [
          { name: 'user', description: 'Member to timeout', type: 6, required: true },
          { name: 'minutes', description: 'Duration in minutes', type: 4, required: true },
        ],
      },
      {
        name: 'untimeout',
        description: 'Remove timeout from a server member',
        options: [{ name: 'user', description: 'Member to untimeout', type: 6, required: true }],
      },
      {
        name: 'kick',
        description: 'Kick a server member',
        options: [{ name: 'user', description: 'Member to kick', type: 6, required: true }],
      },
      {
        name: 'ban',
        description: 'Ban a server member',
        options: [{ name: 'user', description: 'Member to ban', type: 6, required: true }],
      },
      {
        name: 'unban',
        description: 'Unban a user by Discord ID',
        options: [{ name: 'userid', description: 'User ID to unban', type: 3, required: true }],
      },
      {
        name: 'warn',
        description: 'Warn a server member',
        options: [
          { name: 'user', description: 'Target member', type: 6, required: true },
          { name: 'reason', description: 'Warning reason', type: 3, required: false },
        ],
      },
      {
        name: 'warnings',
        description: 'View warnings for a member',
        options: [{ name: 'user', description: 'Target member', type: 6, required: false }],
      },
      { name: 'lock', description: 'Lock the current text channel' },
      { name: 'unlock', description: 'Unlock the current text channel' },
      {
        name: 'slowmode',
        description: 'Set channel slowmode in seconds',
        options: [{ name: 'seconds', description: '0 to disable (max 21600)', type: 4, required: true }],
      },
      {
        name: 'nick',
        description: 'Change member nickname',
        options: [
          { name: 'user', description: 'Target member', type: 6, required: true },
          { name: 'name', description: 'New nickname (empty to reset)', type: 3, required: false },
        ],
      },
      {
        name: 'rolebc',
        description: 'Broadcast DM to members inside a specific role',
        options: [
          { name: 'role', description: 'Target role', type: 8, required: true },
          { name: 'message', description: 'Announcement text', type: 3, required: true },
        ],
      },
      {
        name: 'antilink',
        description: 'Toggle anti-external links protection',
        options: [{ name: 'mode', description: 'on or off', type: 3, required: false }],
      },
      {
        name: 'antiinvite',
        description: 'Toggle anti-Discord invite link protection',
        options: [{ name: 'mode', description: 'on or off', type: 3, required: false }],
      },
      {
        name: 'setlog',
        description: 'Set moderation & protection audit log channel',
        options: [{ name: 'channel', description: 'Target text channel', type: 7, required: false }],
      },
      { name: 'protectionstatus', description: 'Inspect all security shields and active rules' },
      {
        name: 'tax',
        description: 'Calculate ProBot 5% tax transfer amount',
        options: [{ name: 'amount', description: 'Net coins amount', type: 4, required: true }],
      },
      {
        name: 'addrole',
        description: 'Give a role to a member',
        options: [
          { name: 'user', description: 'Target member', type: 6, required: true },
          { name: 'role', description: 'Role to assign', type: 8, required: true },
        ],
      },
      {
        name: 'removerole',
        description: 'Remove a role from a member',
        options: [
          { name: 'user', description: 'Target member', type: 6, required: true },
          { name: 'role', description: 'Role to remove', type: 8, required: true },
        ],
      },
    ];
  }

  if (templateId === 'discord-tickets-v2') {
    return [
      ...base,
      {
        name: 'panel',
        description: 'Deploy customized Ticket Panel (Button / Select / Normal)',
        options: [{ name: 'title', description: 'Optional panel title override', type: 3, required: false }],
      },
      {
        name: 'ticket',
        description: 'Open a new private support ticket channel',
        options: [{ name: 'reason', description: 'Issue summary', type: 3, required: false }],
      },
      { name: 'claim', description: 'Claim the active ticket as staff' },
      { name: 'close', description: 'Close ticket, log transcript, and remove channel' },
      {
        name: 'tadd',
        description: 'Grant a member access to the current private ticket',
        options: [{ name: 'user', description: 'Member to add', type: 6, required: true }],
      },
      {
        name: 'tremove',
        description: 'Remove a member from the current ticket channel',
        options: [{ name: 'user', description: 'Member to remove', type: 6, required: true }],
      },
      {
        name: 'trename',
        description: 'Rename the current private ticket channel',
        options: [{ name: 'name', description: 'New channel name', type: 3, required: true }],
      },
      { name: 'ttranscript', description: 'Save transcript now to the Ticket Log channel' },
    ];
  }

  if (templateId === 'discord-ai-pro') {
    return [
      ...base,
      {
        name: 'ai',
        description: 'Ask Open AI anything (chat, code, ideas, translations)',
        options: [{ name: 'prompt', description: 'Your message or question', type: 3, required: true }],
      },
      {
        name: 'imagine',
        description: 'Generate an AI image directly in Discord',
        options: [{ name: 'prompt', description: 'Describe the image to create', type: 3, required: true }],
      },
      { name: 'clearai', description: 'Reset AI conversation memory in this channel' },
    ];
  }

  if (templateId === 'discord-shop-auto') {
    return [
      ...base,
      { name: 'shop', description: 'View live products and stock prices' },
      {
        name: 'additem',
        description: 'Add a product to bot shop',
        options: [
          { name: 'price', description: 'Price in coins', type: 4, required: true },
          { name: 'name', description: 'Product name', type: 3, required: true },
        ],
      },
      { name: 'daily', description: 'Claim daily wallet coins' },
      { name: 'balance', description: 'Check your coin balance' },
      {
        name: 'buy',
        description: 'Purchase an item from the bot storefront',
        options: [{ name: 'item', description: 'Product name or ID', type: 3, required: true }],
      },
      {
        name: 'transfer',
        description: 'Send coins to another user',
        options: [
          { name: 'user', description: 'Recipient user', type: 6, required: true },
          { name: 'amount', description: 'Coins amount', type: 4, required: true },
        ],
      },
      {
        name: 'order',
        description: 'Submit a custom store order',
        options: [{ name: 'details', description: 'Order details', type: 3, required: true }],
      },
    ];
  }

  if (templateId === 'discord-games-hub') {
    return [
      ...base,
      { name: 'xo', description: 'Play interactive Tic-Tac-Toe (XO) with Discord buttons' },
      {
        name: 'blackjack',
        description: 'Play interactive Blackjack (Hit / Stand)',
        options: [{ name: 'bet', description: 'Coins wager', type: 4, required: false }],
      },
      { name: 'rps', description: 'Play Rock Paper Scissors with live buttons' },
      { name: 'guess', description: 'Start or answer a 1-100 Guess challenge', options: [{ name: 'number', description: 'Your guess', type: 4, required: false }] },
      { name: 'fast', description: 'Start or answer Fast Typing word challenge', options: [{ name: 'word', description: 'Word typed', type: 3, required: false }] },
      { name: 'slots', description: 'Spin the slot machine for coins', options: [{ name: 'bet', description: 'Coins wager', type: 4, required: false }] },
      { name: 'daily', description: 'Claim daily XP & coin bonus' },
      { name: 'work', description: 'Work for coins & XP' },
      {
        name: 'rob',
        description: 'Attempt to steal coins from another member',
        options: [{ name: 'user', description: 'Target member', type: 6, required: true }],
      },
      { name: 'rank', description: 'Show your XP level and coins' },
      { name: 'leaderboard', description: 'Show top community players' },
      { name: 'dice', description: 'Roll a 6-sided dice' },
      {
        name: '8ball',
        description: 'Ask the magic 8-ball a question',
        options: [{ name: 'question', description: 'Your question', type: 3, required: false }],
      },
      { name: 'trivia', description: 'Answer a quick trivia question' },
      { name: 'kut', description: 'سؤال وتحدي كت تويت تفاعلي (Kut / Katt Tweet)' },
      { name: 'quiz', description: 'أسئلة ثقافية ومنوعة مع نقاط (Quiz / Trivia)' },
      { name: 'math', description: 'تحدي سرعة الحساب والرياضيات' },
      { name: 'tod', description: 'لعبة صراحة وجرأة (Truth or Dare)' },
      { name: 'scramble', description: 'تحدي ترتيب الكلمة المبعثرة' },
      {
        name: 'coinflip',
        description: 'Bet coins on heads or tails',
        options: [
          { name: 'side', description: 'heads or tails', type: 3, required: true },
          { name: 'bet', description: 'Coins to wager', type: 4, required: true },
        ],
      },
      {
        name: 'roulette',
        description: 'Spin roulette (red / black / green)',
        options: [
          { name: 'color', description: 'red, black, or green', type: 3, required: true },
          { name: 'bet', description: 'Coins to wager', type: 4, required: true },
        ],
      },
    ];
  }

  if (templateId === 'discord-quests-owner') {
    return [
      ...base,
      { name: 'quests', description: 'عرض مهام Discord Quests النشطة بأرقامها والمكافآت' },
      {
        name: 'completequest',
        description: 'إكمال مهمة Discord Quest بأمان مع إشعار تلقائي في الروم عند الانتهاء',
        options: [
          {
            name: 'quest',
            description: 'رقم المهمة من /quests (مثل 1) أو اسمها — اتركه فارغاً لأول مهمة',
            type: 3,
            required: false,
          },
          {
            name: 'speed',
            description: 'وضع الأمان والسرعة',
            type: 3,
            required: false,
            choices: [
              { name: 'آمن متوازن (موصى به)', value: 'balanced-safe' },
              { name: 'الأمان الأقصى (1x حقيقي)', value: 'ultra-safe' },
            ],
          },
          {
            name: 'token',
            description: 'توكن حسابك الشخصي (مخفي وسري تماماً — يُحفظ لجلساتك)',
            type: 3,
            required: false,
          },
        ],
      },
      { name: 'queststop', description: 'إيقاف مهمة كويست قيد التشغيل حالياً بأمان' },
      {
        name: 'badge',
        description: 'عرض شارات حساب دسكورد (Badges & Flags)',
        options: [{ name: 'user', description: 'العضو المطلوب فحص شاراته', type: 6, required: false }],
      },
      {
        name: 'questnotify',
        description: 'إرسال إشعار نزول كويست جديد إلى روم الإعلانات',
        options: [{ name: 'title', description: 'اسم الكويست أو الجائزة', type: 3, required: false }],
      },
      {
        name: 'questpanel',
        description: 'إرسال لوحة الكويستات والبوستات والنيترو وفحص البروفايل التفاعلية',
        options: [
          {
            name: 'channel',
            description: 'الروم المطلوب إرسال اللوحة إليه (اختياري — الافتراضي الروم الحالي)',
            type: 7,
            required: false,
          },
        ],
      },
    ];
  }

  if (templateId === 'discord-maker-owner') {
    return [
      ...base,
      {
        name: 'bc',
        description: 'برودكاست خاص جماعي لجميع أعضاء السيرفر',
        options: [{ name: 'message', description: 'رسالة البرودكاست', type: 3, required: true }],
      },
      {
        name: 'obc',
        description: 'برودكاست خاص للأعضاء المتصلين فقط',
        options: [{ name: 'message', description: 'رسالة البرودكاست', type: 3, required: true }],
      },
      {
        name: 'rolebc',
        description: 'برودكاست خاص لأعضاء رتبة محددة',
        options: [
          { name: 'role', description: 'الرتبة المستهدفة', type: 8, required: true },
          { name: 'message', description: 'رسالة البرودكاست', type: 3, required: true },
        ],
      },
      {
        name: 'gstart',
        description: 'بدء جيفاوي حقيقي بزر مشاركة وسحب تلقائي',
        options: [
          { name: 'duration', description: 'المدة مثل 5m أو 1h أو 30s', type: 3, required: true },
          { name: 'prize', description: 'الجائزة', type: 3, required: true },
        ],
      },
      { name: 'gend', description: 'إنهاء الجيفاوي النشط وإعلان الفائز' },
      { name: 'greroll', description: 'إعادة السحب لآخر جيفاوي منتهي' },
      {
        name: 'autoline',
        description: 'إعداد وتفعيل خط الفصل المصور التلقائي للرومات',
        options: [
          {
            name: 'action',
            description: 'الإجراء المطلوب',
            type: 3,
            required: true,
            choices: [
              { name: 'تفعيل الخط التلقائي', value: 'on' },
              { name: 'إيقاف الخط التلقائي', value: 'off' },
              { name: 'إضافة هذا الروم للخط التلقائي', value: 'addchannel' },
              { name: 'حذف هذا الروم من الخط التلقائي', value: 'removechannel' },
              { name: 'تعيين شكل/لون/صورة الخط', value: 'set' },
              { name: 'حالة الخط التلقائي', value: 'status' },
            ],
          },
          { name: 'channel', description: 'الروم المستهدف', type: 7, required: false },
          {
            name: 'style',
            description: 'شكل صورة الخط',
            type: 3,
            required: false,
            choices: [
              { name: 'نيون متوهج (Neon)', value: 'neon' },
              { name: 'شريط حريري (Silk)', value: 'silk' },
              { name: 'ذهبي ماسي (Gold)', value: 'gold' },
              { name: 'خط مزدوج (Double)', value: 'double' },
              { name: 'موجة أنيقة (Wave)', value: 'wave' },
            ],
          },
          { name: 'color', description: 'لون الخط بصيغة #Hex مثل #38bdf8', type: 3, required: false },
          { name: 'text', description: 'عبارة وسط الخط (اختياري)', type: 3, required: false },
          { name: 'image', description: 'رابط صورة خارجية بديلة (HTTPS)', type: 3, required: false },
        ],
      },
      {
        name: 'addicd',
        description: 'إضافة عملة ايجيس Credit (AGC) مباشرة لحساب العضو في الموقع',
        options: [
          { name: 'user', description: 'العضو المستهدف', type: 6, required: true },
          { name: 'amount', description: 'مبلغ AGC المراد إضافته', type: 10, required: true },
          { name: 'reason', description: 'سبب الإضافة (اختياري)', type: 3, required: false },
        ],
      },
      {
        name: 'removeicd',
        description: 'خصم عملة AGC من حساب العضو في الموقع',
        options: [
          { name: 'user', description: 'العضو المستهدف', type: 6, required: true },
          { name: 'amount', description: 'المبلغ المراد خصمه', type: 10, required: true },
          { name: 'reason', description: 'السبب (اختياري)', type: 3, required: false },
        ],
      },
      {
        name: 'come',
        description: 'سحب عضو متواجد في الفويس إلى رومك الصوتي فوراً',
        options: [{ name: 'user', description: 'العضو المراد سحبه', type: 6, required: true }],
      },
      {
        name: 'say',
        description: 'إرسال رسالة باسم البوت',
        options: [{ name: 'text', description: 'نص الرسالة', type: 3, required: true }],
      },
      {
        name: 'embed',
        description: 'إرسال إمبد منسق بألوان مخصصة',
        options: [{ name: 'content', description: 'العنوان | الوصف | #HexColor', type: 3, required: true }],
      },
      {
        name: 'poll',
        description: 'تصويت تفاعلي متعدد الخيارات',
        options: [{ name: 'content', description: 'السؤال | خيار 1 | خيار 2', type: 3, required: true }],
      },
      { name: 'serverinfo', description: 'عرض بطاقة إحصائيات السيرفر المصورة + عدد البوتات' },
      { name: 'bots', description: 'عرض بطاقة مصورة بعدد وأسماء البوتات في السيرفر' },
      {
        name: 'userinfo',
        description: 'فحص حساب عضو مع بطاقة مصورة',
        options: [{ name: 'user', description: 'العضو', type: 6, required: false }],
      },
      {
        name: 'avatar',
        description: 'عرض صورة أفاتار عضو',
        options: [{ name: 'user', description: 'العضو', type: 6, required: false }],
      },
      {
        name: 'clear',
        description: 'حذف رسائل الروم (1-50)',
        options: [{ name: 'amount', description: 'عدد الرسائل', type: 4, required: true }],
      },
      {
        name: 'ban',
        description: 'حظر عضو من السيرفر',
        options: [{ name: 'user', description: 'العضو', type: 6, required: true }],
      },
      {
        name: 'kick',
        description: 'طرد عضو من السيرفر',
        options: [{ name: 'user', description: 'العضو', type: 6, required: true }],
      },
      {
        name: 'timeout',
        description: 'إسكات عضو مؤقتاً',
        options: [
          { name: 'user', description: 'العضو', type: 6, required: true },
          { name: 'minutes', description: 'المدة بالدقائق', type: 4, required: true },
        ],
      },
      {
        name: 'untimeout',
        description: 'فك الإسكات عن عضو',
        options: [{ name: 'user', description: 'العضو', type: 6, required: true }],
      },
      { name: 'lock', description: 'قفل الروم الحالي' },
      { name: 'unlock', description: 'فتح الروم الحالي' },
      {
        name: 'slowmode',
        description: 'تحديد سلومود الروم بالثواني',
        options: [{ name: 'seconds', description: 'الثواني (0 للإلغاء)', type: 4, required: true }],
      },
      {
        name: 'addrole',
        description: 'إعطاء رتبة لعضو',
        options: [
          { name: 'user', description: 'العضو', type: 6, required: true },
          { name: 'role', description: 'الرتبة', type: 8, required: true },
        ],
      },
      {
        name: 'removerole',
        description: 'سحب رتبة من عضو',
        options: [
          { name: 'user', description: 'العضو', type: 6, required: true },
          { name: 'role', description: 'الرتبة', type: 8, required: true },
        ],
      },
      {
        name: 'antilink',
        description: 'تفعيل أو إيقاف منع الروابط',
        options: [{ name: 'mode', description: 'on أو off', type: 3, required: false }],
      },
      {
        name: 'antiinvite',
        description: 'تفعيل أو إيقاف منع روابط الدعوة',
        options: [{ name: 'mode', description: 'on أو off', type: 3, required: false }],
      },
      {
        name: 'setlog',
        description: 'تحديد روم السجلات واللوق',
        options: [{ name: 'channel', description: 'روم اللوق', type: 7, required: false }],
      },
    ];
  }

  if (templateId === 'discord-movie-owner') {
    return [
      ...base,
      {
        name: 'movie',
        description: 'البحث عن فيلم باسمه وعرض بوستر الفيلم وتشغيله في الفويس والسينما',
        options: [{ name: 'query', description: 'اسم الفيلم أو رابط مباشر MP4', type: 3, required: true }],
      },
      {
        name: 'f',
        description: 'اختصار سريع: تشغيل فيلم بالاسم فوراً (F <اسم الفيلم>)',
        options: [{ name: 'query', description: 'اسم الفيلم', type: 3, required: true }],
      },
      { name: 'movielist', description: 'عرض قائمة تشغيل الأفلام الحالية ومستوى الصوت' },
      {
        name: 'movievol',
        description: 'رفع أو خفض صوت الفيلم (0-150)',
        options: [{ name: 'level', description: 'النسبة من 0 إلى 150', type: 4, required: true }],
      },
      { name: 'moviepause', description: 'إيقاف الفيلم مؤقتاً' },
      { name: 'movieresume', description: 'استئناف عرض الفيلم' },
      { name: 'movieskip', description: 'الانتقال للفيلم التالي في القائمة' },
      { name: 'moviestop', description: 'إيقاف عرض الفيلم وتفريغ القائمة' },
      { name: 'join', description: 'إدخال بوت الأفلام إلى الروم الصوتي' },
      { name: 'stay247', description: 'تثبيت البوت في الفويس 24/7' },
      { name: 'leave', description: 'إخراج البوت من الفويس' },
    ];
  }

  if (templateId === 'discord-designer-owner') {
    return [
      ...base,
      {
        name: 'designpack',
        description: 'تصميم بكج سيرفر احترافي (44+ قالب، 46+ شعار، 138+ لون) بدون أي حقوق',
        options: [
          { name: 'name', description: 'اسم السيرفر المطلوب داخل التصميم', type: 3, required: true },
          { name: 'color', description: 'اسم اللون أو كود #Hex الأساسي', type: 3, required: true },
          { name: 'type', description: 'نوع السيرفر (مثل: متجر، بنك، سيستم، كميونتي)', type: 3, required: false },
          { name: 'secondary_color', description: 'لون ثانوي مخصص #Hex (اختياري)', type: 3, required: false },
          {
            name: 'style',
            description: 'ستايل التصميم',
            type: 3,
            required: false,
            choices: [
              { name: 'Silk Waves (حريري)', value: 'silk' },
              { name: 'Neon Cyber (نيون)', value: 'neon' },
              { name: 'Luxury Gold Trim (فاخر)', value: 'gold-luxury' },
              { name: 'Duotone (لونين)', value: 'duotone' },
              { name: 'Minimal Matte (هادئ)', value: 'minimal' },
            ],
          },
          {
            name: 'template',
            description: 'قالب البكج (من 44 نموذج بدون حقوق)',
            type: 3,
            required: false,
            choices: BRANDING_TEMPLATES_CATALOG.slice(0, 24).map((t) => ({
              name: `${t.nameEn}`.slice(0, 95),
              value: t.id,
            })),
          },
          {
            name: 'icon',
            description: 'شعار البكج (بوت، سيستم، بنك، درع، تاج، كرسمس...)',
            type: 3,
            required: false,
            choices: BRANDING_ICON_CATALOG.slice(0, 24).map((ic) => ({
              name: `${ic.labelEn} (${ic.labelAr})`.slice(0, 95),
              value: ic.id,
            })),
          },
        ],
      },
      {
        name: 'designcolors',
        description: 'عرض قائمة الألوان الـ 138+ المتوفرة لتصميم البكجات',
        options: [{ name: 'category', description: 'تصفية حسب الفئة', type: 3, required: false }],
      },
    ];
  }

  return base;
}

export async function registerDiscordSlashCommands(bot: StoredBot, token: string): Promise<boolean> {
  if (!bot.botId) return false;
  try {
    const commands: Array<Record<string, unknown>> = [...getSlashDefinitionsForTemplate(bot.templateId)];
    // Preserve any existing Discord Activity PRIMARY_ENTRY_POINT (type 4) command so Activities keep working
    try {
      const curRes = await fetch(`https://discord.com/api/v10/applications/${bot.botId}/commands`, {
        headers: {
          Authorization: `Bot ${token}`,
          'User-Agent': DISCORD_UA,
        },
        signal: AbortSignal.timeout(3000),
      });
      if (curRes.ok) {
        const curList = (await curRes.json().catch(() => [])) as Array<Record<string, unknown>>;
        for (const cmd of curList) {
          if (cmd && cmd.type === 4) {
            commands.push({
              name: cmd.name || 'launch',
              type: 4,
              description: cmd.description || 'Launch ايجيس Cinema Activity',
              ...(cmd.handler !== undefined ? { handler: cmd.handler } : { handler: 2 }),
              ...(Array.isArray(cmd.contexts) ? { contexts: cmd.contexts } : {}),
              ...(Array.isArray(cmd.integration_types) ? { integration_types: cmd.integration_types } : {}),
            });
          }
        }
      }
    } catch {
      // ignore if lookup times out
    }

    const res = await fetch(`https://discord.com/api/v10/applications/${bot.botId}/commands`, {
      method: 'PUT',
      headers: {
        Authorization: `Bot ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': DISCORD_UA,
      },
      body: JSON.stringify(commands),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function discordApiFetch(
  path: string,
  token: string,
  method = 'GET',
  body?: unknown
): Promise<{ ok: boolean; status: number; data: unknown }> {
  try {
    const res = await fetch(`https://discord.com/api/v10${path}`, {
      method,
      headers: {
        Authorization: `Bot ${token}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        'User-Agent': DISCORD_UA,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, data: err instanceof Error ? err.message : 'Network error' };
  }
}

function sanitizeDiscordEmbedForApi(embed: CommandExecutionResult['embed']) {
  if (!embed) return undefined;
  const cleaned: Record<string, unknown> = {
    title: String(embed.title || 'ايجيس').slice(0, 248),
    description: String(embed.description || '').slice(0, 3900),
  };
  if (typeof embed.url === 'string' && /^https?:\/\//i.test(embed.url) && embed.url.length <= 1900) {
    cleaned.url = embed.url;
  }
  if (typeof embed.color === 'number') {
    cleaned.color = embed.color;
  }
  if (embed.thumbnail?.url && /^https?:\/\//i.test(embed.thumbnail.url) && embed.thumbnail.url.length <= 1900) {
    cleaned.thumbnail = { url: embed.thumbnail.url };
  }
  if (embed.image?.url && /^https?:\/\//i.test(embed.image.url) && embed.image.url.length <= 1900) {
    cleaned.image = { url: embed.image.url };
  }
  if (Array.isArray(embed.fields) && embed.fields.length > 0) {
    cleaned.fields = embed.fields.slice(0, 20);
  }
  if (embed.footer?.text) {
    cleaned.footer = { text: String(embed.footer.text).slice(0, 1900) };
  }
  return cleaned;
}

export async function sendDiscordPayload(
  channelId: string,
  token: string,
  result: CommandExecutionResult
): Promise<{ id?: string; error?: string } | null> {
  const safeMulti = Array.isArray(result.embeds)
    ? result.embeds
        .map((item) => sanitizeDiscordEmbedForApi(item))
        .filter((item): item is Record<string, unknown> => Boolean(item))
    : [];
  const safeEmbed = sanitizeDiscordEmbedForApi(result.embed);
  const isComponentsV2 = Boolean(result.rawComponentsV2 && (result.flags ?? 0) & 32768);
  const payloadObj: Record<string, unknown> = isComponentsV2
    ? {
        flags: result.flags,
        components: result.rawComponentsV2,
      }
    : {
        content: (result.reply || '').slice(0, 1900),
      };
  if (!isComponentsV2) {
    if (safeMulti.length > 0) {
      payloadObj.embeds = safeMulti.slice(0, 10);
    } else if (safeEmbed) {
      payloadObj.embeds = [safeEmbed];
    }
    if (result.components) payloadObj.components = result.components;
    if (typeof result.flags === 'number') payloadObj.flags = result.flags;
  }

  const attachments =
    result.fileAttachments && result.fileAttachments.length > 0
      ? result.fileAttachments
      : result.fileAttachment
        ? [result.fileAttachment]
        : [];

  if (attachments.length > 0) {
    try {
      const form = new FormData();
      form.append('payload_json', JSON.stringify(payloadObj));
      attachments.forEach((att, idx) => {
        const blob = new Blob([new Uint8Array(att.buffer)], {
          type: att.mimeType || 'image/png',
        });
        form.append(`files[${idx}]`, blob, att.name || `image_${idx + 1}.png`);
      });
      const mRes = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bot ${token}`,
          'User-Agent': DISCORD_UA,
        },
        body: form,
      });
      if (mRes.ok) {
        return (await mRes.json().catch(() => ({}))) as { id?: string };
      }
      const errTxt = await mRes.text().catch(() => '');
      return { error: `HTTP ${mRes.status}: ${errTxt.slice(0, 160)}` };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Upload failed' };
    }
  }

  const res = await discordApiFetch(`/channels/${channelId}/messages`, token, 'POST', payloadObj);
  if (res.ok && res.data && typeof res.data === 'object') {
    return res.data as { id?: string };
  }
  if (res.status === 400 && (payloadObj.embeds || payloadObj.components)) {
    const fallbackText =
      result.reply.trim() ||
      (result.embed ? `**${result.embed.title}**\n${result.embed.description}` : 'OK');
    const retry = await discordApiFetch(`/channels/${channelId}/messages`, token, 'POST', {
      content: fallbackText.slice(0, 1900),
      ...(safeEmbed ? { embeds: [safeEmbed] } : {}),
    });
    if (retry.ok && retry.data && typeof retry.data === 'object') {
      return retry.data as { id?: string };
    }
  }
  return null;
}

export async function fetchGuildLiveMetadataRest(
  token: string,
  guildId: string,
  fallbackName = guildId
): Promise<BotGuildMetaResponse | null> {
  if (!token || !guildId) return null;
  const [chRes, roleRes, gRes] = await Promise.all([
    discordApiFetch(`/guilds/${guildId}/channels`, token),
    discordApiFetch(`/guilds/${guildId}/roles`, token),
    discordApiFetch(`/guilds/${guildId}`, token),
  ]);
  const channels = Array.isArray(chRes.data)
    ? (chRes.data as Array<{ id: string; name: string; type: number; parent_id?: string | null; position?: number }>)
    : [];
  const rolesRaw = Array.isArray(roleRes.data)
    ? (roleRes.data as Array<{ id: string; name: string; color: number; position: number; managed: boolean }>)
    : [];
  const gName =
    gRes.ok && gRes.data && typeof gRes.data === 'object' && 'name' in gRes.data
      ? String((gRes.data as { name?: string }).name || fallbackName)
      : fallbackName;

  return {
    guildId,
    guildName: gName,
    roles: rolesRaw
      .filter((r) => r.id !== guildId)
      .sort((a, b) => (b.position || 0) - (a.position || 0))
      .map((r) => ({
        id: r.id,
        name: r.name,
        color: r.color || 0,
        position: r.position || 0,
        managed: Boolean(r.managed),
      })),
    categories: channels
      .filter((c) => c.type === 4)
      .sort((a, b) => (a.position || 0) - (b.position || 0))
      .map((c) => ({ id: c.id, name: c.name })),
    textChannels: channels
      .filter((c) => c.type === 0 || c.type === 5)
      .sort((a, b) => (a.position || 0) - (b.position || 0))
      .map((c) => ({ id: c.id, name: c.name, parentId: c.parent_id || null })),
    voiceChannels: channels
      .filter((c) => c.type === 2 || c.type === 13)
      .sort((a, b) => (a.position || 0) - (b.position || 0))
      .map((c) => ({ id: c.id, name: c.name })),
  };
}

export async function deployTicketPanelToDiscord(
  bot: StoredBot,
  token: string,
  saveCb: () => void,
  overrideChannelId?: string
): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  ensureBotStatefulDefaults(bot);
  const cfg = ensureBotTicketConfig(bot);
  const channelId = overrideChannelId || cfg.panelChannelId || bot.liveGuilds?.[0]?.textChannels?.[0]?.id;
  if (!channelId) {
    return { ok: false, error: 'اختر روم إرسال بانل التذاكر أولاً.' };
  }
  const panelPayload = buildTicketPanelPayload(bot);
  const res = await discordApiFetch(`/channels/${channelId}/messages`, token, 'POST', panelPayload);
  if (!res.ok) {
    const msg =
      res.data && typeof res.data === 'object' && 'message' in res.data
        ? String((res.data as { message?: string }).message)
        : `HTTP ${res.status}`;
    return { ok: false, error: `رفض دسكورد نشر البانل: ${msg}` };
  }
  const msgId = res.data && typeof res.data === 'object' ? (res.data as { id?: string }).id : undefined;
  cfg.panelChannelId = channelId;
  cfg.deployedMessageId = msgId;
  cfg.updatedAt = new Date().toISOString();
  appendBotLog(bot, `[Tickets] Deployed ${cfg.panelMode} panel to #${channelId} (msg ${msgId || '-'})`, saveCb);
  return { ok: true, messageId: msgId };
}

export async function fetchDiscordBotGuildsRest(
  bot: StoredBot,
  token: string,
  saveCb: () => void
): Promise<BotVoiceGuild[]> {
  if (bot.platform !== 'discord' || !token) return bot.liveGuilds || [];

  const guildsRes = await discordApiFetch('/users/@me/guilds?with_counts=true', token);
  if (!guildsRes.ok || !Array.isArray(guildsRes.data)) {
    return bot.liveGuilds || [];
  }

  const rawGuilds = (
    guildsRes.data as Array<{
      id?: string;
      name?: string;
      icon?: string | null;
      approximate_member_count?: number;
    }>
  ).slice(0, 20);

  const enriched = await Promise.all(
    rawGuilds
      .filter((g): g is { id: string; name?: string; icon?: string | null; approximate_member_count?: number } => Boolean(g.id))
      .map(async (g) => {
        const chRes = await discordApiFetch(`/guilds/${g.id}/channels`, token);
        const channels = Array.isArray(chRes.data)
          ? (chRes.data as Array<{
              id: string;
              name: string;
              type: number;
              parent_id?: string | null;
              position?: number;
            }>)
          : [];
        const voiceChannels = channels
          .filter((c) => c.type === 2 || c.type === 13)
          .sort((a, b) => (a.position || 0) - (b.position || 0))
          .map((c) => ({ id: c.id, name: c.name }));
        const textChannels = channels
          .filter((c) => c.type === 0 || c.type === 5)
          .sort((a, b) => (a.position || 0) - (b.position || 0))
          .map((c) => ({ id: c.id, name: c.name, parentId: c.parent_id || null }));
        const categories = channels
          .filter((c) => c.type === 4)
          .sort((a, b) => (a.position || 0) - (b.position || 0))
          .map((c) => ({ id: c.id, name: c.name }));

        const entry: BotVoiceGuild = {
          guildId: g.id,
          guildName: g.name || g.id,
          iconUrl: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=128` : undefined,
          memberCount: g.approximate_member_count,
          voiceChannels,
          textChannels,
          categories,
        };
        return entry;
      })
  );

  bot.liveGuilds = enriched;
  bot.guildsCount = enriched.length;

  const handle = activeRunners.get(bot.id);
  if (handle?.kind === 'discord') {
    for (const meta of enriched) {
      handle.registry.guildVoiceMeta.set(meta.guildId, meta);
    }
  }
  saveCb();
  return enriched;
}

async function replyDiscordInteraction(
  interactionId: string,
  interactionToken: string,
  result: CommandExecutionResult,
  onErr?: (msg: string) => void
) {
  const safeEmbed = sanitizeDiscordEmbedForApi(result.embed);
  const data: Record<string, unknown> = {
    content: (result.reply || '').slice(0, 1900),
  };
  if (safeEmbed) data.embeds = [safeEmbed];
  if (result.components) data.components = result.components;
  if (result.ephemeral) data.flags = 64;
  const callbackType = result.updateOriginalMessage ? 7 : 4;
  try {
    const res = await fetch(`https://discord.com/api/v10/interactions/${interactionId}/${interactionToken}/callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': DISCORD_UA,
      },
      body: JSON.stringify({ type: callbackType, data }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      if (res.status === 400 && (data.embeds || data.components)) {
        const cleanEmbed = safeEmbed ? { ...safeEmbed, url: undefined } : undefined;
        await fetch(`https://discord.com/api/v10/interactions/${interactionId}/${interactionToken}/callback`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': DISCORD_UA,
          },
          body: JSON.stringify({
            type: callbackType,
            data: {
              content: (
                (result.reply || '').trim() ||
                (typeof safeEmbed?.title === 'string' ? safeEmbed.title : '') ||
                'OK'
              ).slice(0, 1900),
              ...(cleanEmbed ? { embeds: [cleanEmbed] } : {}),
              ...(result.ephemeral ? { flags: 64 } : {}),
            },
          }),
        });
      }
      onErr?.(`Interaction callback HTTP ${res.status}: ${errBody.slice(0, 140)}`);
    }
  } catch (err) {
    onErr?.(err instanceof Error ? err.message : 'Interaction callback network error');
  }
}

async function deferDiscordInteraction(
  interactionId: string,
  interactionToken: string,
  ephemeral = true
): Promise<boolean> {
  try {
    const res = await fetch(`https://discord.com/api/v10/interactions/${interactionId}/${interactionToken}/callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': DISCORD_UA,
      },
      body: JSON.stringify({
        type: 5,
        data: ephemeral ? { flags: 64 } : {},
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function deferUpdateDiscordInteraction(
  interactionId: string,
  interactionToken: string
): Promise<boolean> {
  try {
    const res = await fetch(`https://discord.com/api/v10/interactions/${interactionId}/${interactionToken}/callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': DISCORD_UA,
      },
      body: JSON.stringify({ type: 6 }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

const botActivitiesStatusCache = new Map<string, { enabled: boolean; checkedAt: number }>();

async function checkBotActivitiesEnabled(botToken: string, cacheKey: string): Promise<boolean> {
  const cached = botActivitiesStatusCache.get(cacheKey);
  if (cached && cached.enabled && Date.now() - cached.checkedAt < 60_000) {
    return true;
  }
  if (cached && !cached.enabled && Date.now() - cached.checkedAt < 2_500) {
    return false;
  }
  try {
    const res = await fetch('https://discord.com/api/v10/applications/@me', {
      headers: {
        Authorization: `Bot ${botToken}`,
        'User-Agent': DISCORD_UA,
      },
      signal: AbortSignal.timeout(650),
    });
    if (res.ok) {
      const app = (await res.json().catch(() => ({}))) as { flags?: number };
      // Discord Application Flag bit 17 (131072) = EMBEDDED (Activities enabled)
      const enabled = (Number(app.flags || 0) & (1 << 17)) !== 0;
      botActivitiesStatusCache.set(cacheKey, { enabled, checkedAt: Date.now() });
      return enabled;
    }
  } catch {
    // timeout/network fallback
  }
  return false;
}

async function launchDiscordActivityInteraction(
  interactionId: string,
  interactionToken: string
): Promise<{ ok: boolean; status: number; errText?: string }> {
  try {
    const res = await fetch(`https://discord.com/api/v10/interactions/${interactionId}/${interactionToken}/callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': DISCORD_UA,
      },
      body: JSON.stringify({ type: 12 }),
      signal: AbortSignal.timeout(1700),
    });
    const errText = res.ok ? undefined : await res.text().catch(() => '');
    return { ok: res.ok, status: res.status, errText };
  } catch (err) {
    return { ok: false, status: 0, errText: err instanceof Error ? err.message : 'Timeout' };
  }
}

async function editDeferredDiscordInteraction(
  applicationId: string,
  interactionToken: string,
  result: CommandExecutionResult,
  onErr?: (msg: string) => void
) {
  const safeEmbed = sanitizeDiscordEmbedForApi(result.embed);
  const data: Record<string, unknown> = {
    content: (result.reply || '').slice(0, 1900),
  };
  if (safeEmbed) data.embeds = [safeEmbed];
  if (result.components) data.components = result.components;

  const attachments =
    result.fileAttachments && result.fileAttachments.length > 0
      ? result.fileAttachments
      : result.fileAttachment
        ? [result.fileAttachment]
        : [];

  if (attachments.length > 0) {
    try {
      const form = new FormData();
      form.append('payload_json', JSON.stringify(data));
      attachments.forEach((att, idx) => {
        const blob = new Blob([new Uint8Array(att.buffer)], {
          type: att.mimeType || 'image/png',
        });
        form.append(`files[${idx}]`, blob, att.name || `image_${idx + 1}.png`);
      });
      const mRes = await fetch(
        `https://discord.com/api/v10/webhooks/${applicationId}/${interactionToken}/messages/@original`,
        {
          method: 'PATCH',
          headers: { 'User-Agent': DISCORD_UA },
          body: form,
        }
      );
      if (!mRes.ok) {
        const errBody = await mRes.text().catch(() => '');
        onErr?.(`Interaction media edit HTTP ${mRes.status}: ${errBody.slice(0, 140)}`);
      }
      return;
    } catch (err) {
      onErr?.(err instanceof Error ? err.message : 'Interaction media upload error');
      return;
    }
  }

  try {
    const res = await fetch(`https://discord.com/api/v10/webhooks/${applicationId}/${interactionToken}/messages/@original`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': DISCORD_UA,
      },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      if (res.status === 400) {
        const cleanEmbed = safeEmbed ? { ...safeEmbed, url: undefined } : undefined;
        await fetch(`https://discord.com/api/v10/webhooks/${applicationId}/${interactionToken}/messages/@original`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': DISCORD_UA,
          },
          body: JSON.stringify({
            content: (
              (result.reply || '').trim() ||
              (typeof safeEmbed?.title === 'string' ? safeEmbed.title : '') ||
              'OK'
            ).slice(0, 1900),
            ...(cleanEmbed ? { embeds: [cleanEmbed] } : {}),
            ...(result.components ? { components: result.components } : {}),
          }),
        });
      }
      onErr?.(`Interaction edit HTTP ${res.status}: ${errBody.slice(0, 140)}`);
    }
  } catch (err) {
    onErr?.(err instanceof Error ? err.message : 'Interaction edit network error');
  }
}

function formatMusicDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function renderMusicProgressBar(posSec: number, durSec: number): string {
  const totalBars = 14;
  const ratio = durSec > 0 ? Math.max(0, Math.min(1, posSec / durSec)) : 0;
  const knobIndex = Math.min(totalBars - 1, Math.floor(ratio * totalBars));
  let bar = '';
  for (let i = 0; i < totalBars; i++) {
    bar += i === knobIndex ? '🔘' : '▬';
  }
  return bar;
}

function getEffectiveMusicVolume(bot: StoredBot): number {
  const m = bot.musicState!;
  return m.isMuted ? 0 : m.volume ?? 80;
}

function buildMusicPlayerPayload(
  bot: StoredBot,
  opts?: { notice?: string; updateOriginalMessage?: boolean; replyText?: string }
): CommandExecutionResult {
  ensureBotStatefulDefaults(bot);
  const music = bot.musicState!;
  const track = music.nowPlaying;

  if (!track) {
    return {
      handled: true,
      updateOriginalMessage: opts?.updateOriginalMessage,
      reply: opts?.replyText || '⏹️ No track is currently playing.',
      embed: {
        title: '⏹️ Music Player Stopped',
        description: opts?.notice || `Use \`${bot.prefix || '!'}p <song>\` to start playing music in voice.`,
        color: 0x64748b,
      },
      components: [],
    };
  }

  const livePos = getVoiceSession(bot.id) ? getVoicePlaybackPositionSec(bot.id) : (music.positionSec ?? 0);
  const dur = Math.max(1, track.durationSec || 30);
  const elapsed = Math.max(0, Math.min(dur, livePos));
  music.positionSec = elapsed;

  const loopLabel =
    music.loopMode === 'track' ? '🔂 Loop: Track' : music.loopMode === 'queue' ? '🔁 Loop: Queue' : '🔁 Loop';
  const filterLabel =
    music.filter && music.filter !== 'off' ? `🎛 ${music.filter.toUpperCase()}` : '🎛 Filters';
  const voteCount = music.voteSkipUsers?.length || 0;

  return {
    handled: true,
    updateOriginalMessage: opts?.updateOriginalMessage,
    trackPlayed: track,
    reply: opts?.replyText ?? '',
    embed: {
      title: String(track.title).slice(0, 248),
      url:
        track.webUrl && /^https?:\/\//i.test(track.webUrl) && track.webUrl.length <= 500
          ? track.webUrl
          : undefined,
      description: [
        `${track.artist} | ${formatMusicDuration(dur)}`,
        '',
        renderMusicProgressBar(elapsed, dur),
        `${formatMusicDuration(elapsed)} / ${formatMusicDuration(dur)}`,
        opts?.notice ? `\n${opts.notice}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      color: 0xeab308,
      thumbnail: track.artworkUrl && /^https?:\/\//i.test(track.artworkUrl) ? { url: track.artworkUrl } : undefined,
      footer: {
        text: `Vol: ${music.isMuted ? 'Muted' : `${music.volume}%`} · Loop: ${music.loopMode.toUpperCase()} · Filter: ${(music.filter || 'off').toUpperCase()} · Queue: ${music.queue.length}${music.autoplay ? ' · Autoplay ON' : ''}`,
      },
    },
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: 2, label: music.isPlaying ? '⏸ Play / Pause' : '▶ Play / Pause', custom_id: 'iraq_music_toggle' },
          { type: 2, style: 2, label: '⏮ Previous', custom_id: 'iraq_music_prev' },
          { type: 2, style: 2, label: '⏭ Skip', custom_id: 'iraq_music_skip' },
          { type: 2, style: 4, label: '⏹ Stop', custom_id: 'iraq_music_stop' },
          { type: 2, style: 1, label: loopLabel, custom_id: 'iraq_music_loop' },
        ],
      },
      {
        type: 1,
        components: [
          { type: 2, style: 2, label: '⏪ -15s', custom_id: 'iraq_music_rewind15' },
          { type: 2, style: 2, label: '⏩ +15s', custom_id: 'iraq_music_forward15' },
          { type: 2, style: 2, label: '🔃 Replay', custom_id: 'iraq_music_replay' },
          { type: 2, style: 2, label: '🔀 Shuffle', custom_id: 'iraq_music_shuffle' },
          { type: 2, style: 1, label: '🎵 Now Playing', custom_id: 'iraq_music_np' },
        ],
      },
      {
        type: 1,
        components: [
          { type: 2, style: 2, label: '🔉 Vol -', custom_id: 'iraq_music_voldown' },
          { type: 2, style: 2, label: '🔊 Vol +', custom_id: 'iraq_music_volup' },
          { type: 2, style: music.isMuted ? 4 : 2, label: music.isMuted ? '🔊 Unmute' : '🔇 Mute', custom_id: 'iraq_music_mute' },
          { type: 2, style: 2, label: '📝 Lyrics', custom_id: 'iraq_music_lyrics' },
        ],
      },
      {
        type: 1,
        components: [
          { type: 2, style: 4, label: '🗑 Clear Queue', custom_id: 'iraq_music_clearq' },
          { type: 2, style: 3, label: music.autoplay ? '✅ Autoplay' : '⏹ Autoplay', custom_id: 'iraq_music_autoplay' },
          { type: 2, style: 1, label: filterLabel, custom_id: 'iraq_music_filters' },
          { type: 2, style: 2, label: voteCount > 0 ? `🗳 Vote Skip (${voteCount})` : '🗳 Vote Skip', custom_id: 'iraq_music_voteskip' },
        ],
      },
      {
        type: 1,
        components: [
          { type: 2, style: 2, label: '# Jump', custom_id: 'iraq_music_jump' },
          { type: 2, style: 4, label: '🚪 Leave', custom_id: 'iraq_music_leave' },
        ],
      },
    ],
  };
}

async function fetchTrackLyrics(artist: string, title: string): Promise<string | null> {
  const cleanTitle = title
    .replace(/\([^)]*(official|video|audio|lyrics|hd|hq|feat\.?|ft\.?)[^)]*\)/gi, '')
    .replace(/\[[^\]]*\]/g, '')
    .trim();
  const cleanArtist = artist.split(/[,&]/)[0].trim();

  try {
    const lrcRes = await fetch(
      `https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanArtist} ${cleanTitle}`)}`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (lrcRes.ok) {
      const arr = (await lrcRes.json().catch(() => [])) as Array<{ plainLyrics?: string; syncedLyrics?: string }>;
      const first = arr.find((x) => x.plainLyrics || x.syncedLyrics);
      if (first?.plainLyrics) return first.plainLyrics.trim();
      if (first?.syncedLyrics) {
        return first.syncedLyrics.replace(/\[\d+:\d+\.\d+\]/g, '').trim();
      }
    }
  } catch {
    // fallback to lyrics.ovh
  }

  try {
    const ovhRes = await fetch(
      `https://api.lyrics.ovh/v1/${encodeURIComponent(cleanArtist)}/${encodeURIComponent(cleanTitle)}`,
      { signal: AbortSignal.timeout(3500) }
    );
    if (ovhRes.ok) {
      const data = (await ovhRes.json().catch(() => ({}))) as { lyrics?: string };
      if (data.lyrics?.trim()) return data.lyrics.trim();
    }
  } catch {
    // ignore
  }

  return null;
}

function getOrCreateProfile(bot: StoredBot, actorId: string): BotGameProfile {
  ensureBotStatefulDefaults(bot);
  const existing = bot.gameProfiles![actorId];
  if (existing) return existing;
  const created: BotGameProfile = { coins: 200, xp: 0, level: 1 };
  bot.gameProfiles![actorId] = created;
  return created;
}

function addXpAndLevel(profile: BotGameProfile, amount: number): boolean {
  profile.xp += amount;
  const newLevel = Math.floor(profile.xp / 100) + 1;
  const leveledUp = newLevel > profile.level;
  profile.level = newLevel;
  return leveledUp;
}

function findUserVoiceLocation(
  botId: string,
  userId: string,
  preferredGuildId?: string
): { guildId: string; channelId: string } | null {
  const handle = activeRunners.get(botId);
  if (!handle || handle.kind !== 'discord') return null;

  if (preferredGuildId) {
    const ch = handle.registry.guildVoiceStates.get(preferredGuildId)?.get(userId);
    if (ch) return { guildId: preferredGuildId, channelId: ch };
  }

  for (const [gid, stateMap] of handle.registry.guildVoiceStates.entries()) {
    const ch = stateMap.get(userId);
    if (ch) return { guildId: gid, channelId: ch };
  }
  return null;
}

function findActiveHumanVoiceLocation(
  bot: StoredBot,
  preferredGuildId?: string
): { guildId: string; channelId: string } | null {
  const handle = activeRunners.get(bot.id);
  if (!handle || handle.kind !== 'discord') return null;

  const inspectGuild = (gid: string): { guildId: string; channelId: string } | null => {
    const stateMap = handle.registry.guildVoiceStates.get(gid);
    if (!stateMap || stateMap.size === 0) return null;
    const counts = new Map<string, number>();
    for (const [uid, chId] of stateMap.entries()) {
      if (bot.botId && uid === bot.botId) continue;
      counts.set(chId, (counts.get(chId) || 0) + 1);
    }
    let bestChannel: string | null = null;
    let bestCount = 0;
    for (const [chId, cnt] of counts.entries()) {
      if (cnt > bestCount) {
        bestChannel = chId;
        bestCount = cnt;
      }
    }
    return bestChannel ? { guildId: gid, channelId: bestChannel } : null;
  };

  if (preferredGuildId) {
    const hit = inspectGuild(preferredGuildId);
    if (hit) return hit;
  }
  for (const gid of handle.registry.guildVoiceStates.keys()) {
    const hit = inspectGuild(gid);
    if (hit) return hit;
  }
  return null;
}

export async function syncAllMusicPresencesForBot(
  bot: StoredBot,
  explicitBotToken?: string,
  saveCb?: () => void
) {
  if (bot.templateId !== 'discord-music-hd') return;
  ensureBotStatefulDefaults(bot);
  const music = bot.musicState!;
  const isPlaying = Boolean(music.isPlaying && music.nowPlaying);
  const activeHandle = activeRunners.get(bot.id);

  if (activeHandle?.kind === 'discord') {
    const label =
      isPlaying && music.nowPlaying
        ? `${music.nowPlaying.title} — ${music.nowPlaying.artist}`.slice(0, 128)
        : (bot.activityText || 'ايجيس Music').slice(0, 128);
    activeHandle.registry.sendGatewayPayload({
      op: 3,
      d: {
        since: isPlaying ? Date.now() : null,
        activities: [{ name: label, type: 2 }],
        status: 'online',
        afk: false,
      },
    });
  }

  const botToken =
    explicitBotToken ||
    (activeHandle?.kind === 'discord' ? activeHandle.token : undefined);

  if (botToken && bot.voiceState?.connected && bot.voiceState.channelId) {
    const vcStatus =
      isPlaying && music.nowPlaying
        ? `🎵 ${music.nowPlaying.title} — ${music.nowPlaying.artist}`.slice(0, 480)
        : '';
    void discordApiFetch(`/channels/${bot.voiceState.channelId}/voice-status`, botToken, 'PUT', {
      status: vcStatus,
    });
  }

  if (music.presenceTokenId || music.presenceEnabled || music.presenceMode === 'oauth') {
    const positionSec = getVoiceSession(bot.id)
      ? getVoicePlaybackPositionSec(bot.id)
      : (music.positionSec || 0);

    await syncUserAccountMusicPresence({
      userId: bot.userId,
      presenceMode: music.presenceMode || (music.presenceTokenId ? 'auto' : 'oauth'),
      savedTokenId: music.presenceTokenId,
      enabled: Boolean(music.presenceEnabled),
      isPlaying,
      track: music.nowPlaying || null,
      positionSec,
      appId: bot.botId,
      botToken,
      onStatusChange: (status) => {
        if (bot.musicState) {
          bot.musicState.presenceStatus = status;
          saveCb?.();
        }
      },
    });
  }
}

function streamNowPlayingInVoice(
  bot: StoredBot,
  saveCb: () => void,
  startOffsetSec = 0
): boolean {
  ensureBotStatefulDefaults(bot);
  const music = bot.musicState!;
  if (!music.nowPlaying) return false;
  void syncAllMusicPresencesForBot(bot, undefined, saveCb);
  if (!getVoiceSession(bot.id)) return false;

  const currentTrack = music.nowPlaying;
  const ageMs = Date.now() - (Date.parse(currentTrack.addedAt || '') || 0);
  if (currentTrack.source === 'soundcloud' && currentTrack.transcodingUrl && (ageMs < 0 || ageMs >= 8 * 60_000)) {
    void refreshSoundCloudTrackUrl(currentTrack).then((fresh) => {
      if (bot.musicState?.nowPlaying?.id === fresh.id && bot.musicState.isPlaying && getVoiceSession(bot.id)) {
        bot.musicState.nowPlaying = fresh;
        saveCb();
        streamTrackToVoice(
          bot.id,
          fresh,
          getEffectiveMusicVolume(bot),
          () => void advanceVoiceQueue(bot, saveCb),
          (err) => appendBotLog(bot, `[Voice-Audio] ${err}`, saveCb),
          { startOffsetSec, filter: bot.musicState.filter || 'off' }
        );
      }
    });
    return true;
  }

  return streamTrackToVoice(
    bot.id,
    currentTrack,
    getEffectiveMusicVolume(bot),
    () => void advanceVoiceQueue(bot, saveCb),
    (err) => appendBotLog(bot, `[Voice-Audio] ${err}`, saveCb),
    { startOffsetSec, filter: music.filter || 'off' }
  );
}

async function advanceVoiceQueue(bot: StoredBot, saveCb: () => void, forceSkip = false) {
  ensureBotStatefulDefaults(bot);
  const music = bot.musicState!;
  const finished = music.nowPlaying;
  music.voteSkipUsers = [];
  music.positionSec = 0;

  if (finished && !forceSkip && music.loopMode === 'track') {
    music.isPlaying = true;
    music.updatedAt = new Date().toISOString();
    saveCb();
    streamNowPlayingInVoice(bot, saveCb, 0);
    return;
  }

  if (finished) {
    music.history!.unshift(finished);
    if (music.history!.length > 25) music.history = music.history!.slice(0, 25);
    if (music.loopMode === 'queue') {
      music.queue.push(finished);
    }
  }

  let next = music.queue.shift() || null;

  if (!next && music.autoplay && finished) {
    const related = await searchMusicTracks(finished.artist || finished.title, 'Autoplay');
    const seenIds = new Set([finished.id, ...(music.history || []).slice(0, 4).map((t) => t.id)]);
    next = related.find((t) => !seenIds.has(t.id)) || related[0] || null;
  }

  music.nowPlaying = next;
  music.isPlaying = Boolean(next);
  music.updatedAt = new Date().toISOString();
  saveCb();

  if (next) {
    streamNowPlayingInVoice(bot, saveCb, 0);
  } else {
    void syncAllMusicPresencesForBot(bot, undefined, saveCb);
  }
}

export async function joinBotVoiceForUserOrChannel(
  bot: StoredBot,
  saveCb: () => void,
  opts: {
    guildId?: string;
    channelId?: string;
    userDiscordId?: string;
    stay247?: boolean;
    fallbackToFirstGuildVc?: boolean;
  }
): Promise<{ ok: boolean; guildId?: string; channelId?: string; channelName?: string; error?: string }> {
  ensureBotStatefulDefaults(bot);
  const handle = activeRunners.get(bot.id);
  if (!handle || handle.kind !== 'discord') {
    return {
      ok: false,
      error: 'البوت غير متصل حياً بـ Discord Gateway حالياً. اربط التوكن وتأكد أن حالة البوت شغالة (Running).',
    };
  }

  let targetGuildId = opts.guildId;
  let targetChannelId = opts.channelId;

  if ((!targetGuildId || !targetChannelId) && opts.userDiscordId) {
    const loc = findUserVoiceLocation(bot.id, opts.userDiscordId, targetGuildId);
    if (loc) {
      targetGuildId = loc.guildId;
      targetChannelId = loc.channelId;
    }
  }

  if ((!targetGuildId || !targetChannelId) && bot.voiceState?.guildId && bot.voiceState?.channelId) {
    targetGuildId = targetGuildId || bot.voiceState.guildId;
    targetChannelId = targetChannelId || bot.voiceState.channelId;
  }

  if (!targetGuildId || !targetChannelId) {
    const activeVc = findActiveHumanVoiceLocation(bot, targetGuildId);
    if (activeVc) {
      targetGuildId = activeVc.guildId;
      targetChannelId = activeVc.channelId;
    }
  }

  if ((!targetGuildId || !targetChannelId) && opts.fallbackToFirstGuildVc) {
    const metaCandidates = targetGuildId
      ? [handle.registry.guildVoiceMeta.get(targetGuildId)]
      : Array.from(handle.registry.guildVoiceMeta.values());
    for (const meta of metaCandidates) {
      if (meta && meta.voiceChannels.length > 0) {
        targetGuildId = meta.guildId;
        targetChannelId = meta.voiceChannels[0].id;
        break;
      }
    }
  }

  if (!targetGuildId || !targetChannelId) {
    return {
      ok: false,
      error: 'لم يتم العثور عليك داخل روم صوتي حالياً. ادخل إلى أي Voice Channel في دسكورد أو اختر الروم يدوياً من القائمة.',
    };
  }

  const stay = opts.stay247 ?? bot.voiceState?.stay247 ?? false;

  const res = await connectToDiscordVoiceChannel({
    botId: bot.id,
    guildId: targetGuildId,
    channelId: targetChannelId,
    stay247: stay,
    registry: handle.registry,
    onLog: (msg) => appendBotLog(bot, msg, saveCb),
    onDisconnectedUnexpectedly: () => {
      if (bot.status === 'running' && bot.voiceState?.stay247) {
        setTimeout(() => {
          void joinBotVoiceForUserOrChannel(bot, saveCb, {
            guildId: targetGuildId,
            channelId: targetChannelId,
            stay247: true,
          });
        }, 2500);
      }
    },
  });

  if (!res.ok) {
    return { ok: false, error: res.error };
  }

  bot.voiceState = {
    connected: true,
    guildId: targetGuildId,
    guildName: res.guildName,
    channelId: targetChannelId,
    channelName: res.channelName,
    stay247: stay,
    selfDeaf: true,
    selfMute: false,
    updatedAt: new Date().toISOString(),
  };
  saveCb();

  // If music is already active on a Music Bot, start streaming it in the joined channel immediately
  if (bot.templateId === 'discord-music-hd' && bot.musicState?.nowPlaying && bot.musicState.isPlaying) {
    streamNowPlayingInVoice(bot, saveCb, bot.musicState.positionSec || 0);
  }

  return {
    ok: true,
    guildId: targetGuildId,
    channelId: targetChannelId,
    channelName: res.channelName,
  };
}

export function leaveBotVoice(bot: StoredBot, saveCb: () => void) {
  ensureBotStatefulDefaults(bot);
  disconnectBotVoice(bot.id);
  bot.voiceState = {
    connected: false,
    guildId: bot.voiceState?.guildId,
    guildName: bot.voiceState?.guildName,
    channelId: bot.voiceState?.channelId,
    channelName: bot.voiceState?.channelName,
    stay247: false,
    selfDeaf: true,
    selfMute: false,
    updatedAt: new Date().toISOString(),
  };
  appendBotLog(bot, `[Voice] Left voice channel.`, saveCb);
}

export async function syncDiscordVoiceMusicAction(
  bot: StoredBot,
  action: 'play-track' | 'pause' | 'resume' | 'skip' | 'stop' | 'volume',
  userDiscordId: string | undefined,
  saveCb: () => void,
  options?: {
    guildId?: string;
    voiceChannelId?: string;
    textChannelId?: string;
    token?: string;
  }
): Promise<{ voiceOk: boolean; voiceChannelName?: string; voiceError?: string }> {
  ensureBotStatefulDefaults(bot);
  const music = bot.musicState!;
  const activeHandle = activeRunners.get(bot.id);
  if (!activeHandle || activeHandle.kind !== 'discord') {
    return { voiceOk: false };
  }

  let voiceOk = Boolean(getVoiceSession(bot.id));
  let voiceChannelName = getVoiceSession(bot.id)?.channelName || bot.voiceState?.channelName;
  let voiceError: string | undefined;

  if (action === 'play-track' && music.nowPlaying && music.isPlaying) {
    const existing = getVoiceSession(bot.id);
    const desiredChannelId = options?.voiceChannelId;
    if (!existing || (desiredChannelId && existing.channelId !== desiredChannelId)) {
      const joinRes = await joinBotVoiceForUserOrChannel(bot, saveCb, {
        userDiscordId,
        guildId: options?.guildId || bot.voiceState?.guildId,
        channelId: options?.voiceChannelId || bot.voiceState?.channelId,
      });
      voiceOk = joinRes.ok;
      voiceChannelName = joinRes.channelName || voiceChannelName;
      voiceError = joinRes.error;
    }
    const readySess = getVoiceSession(bot.id);
    if (readySess) {
      voiceOk = streamNowPlayingInVoice(bot, saveCb, 0);
      voiceChannelName = readySess.channelName || voiceChannelName;
    }
    if (options?.textChannelId && options.token) {
      const payload = buildMusicPlayerPayload(bot, {
        replyText: voiceChannelName
          ? `🔊 Playing in **#${voiceChannelName}** (🔇 Deafened)`
          : undefined,
      });
      await sendDiscordPayload(options.textChannelId, options.token, payload);
    }
  } else if (action === 'pause') {
    pauseBotVoice(bot.id);
  } else if (action === 'resume') {
    const existing = getVoiceSession(bot.id);
    const desiredChannelId = options?.voiceChannelId;
    if ((!existing || (desiredChannelId && existing.channelId !== desiredChannelId)) && music.nowPlaying) {
      const joinRes = await joinBotVoiceForUserOrChannel(bot, saveCb, {
        userDiscordId,
        guildId: options?.guildId || bot.voiceState?.guildId,
        channelId: options?.voiceChannelId || bot.voiceState?.channelId,
      });
      voiceOk = joinRes.ok;
      voiceChannelName = joinRes.channelName || voiceChannelName;
      voiceError = joinRes.error;
      if (joinRes.ok) {
        streamNowPlayingInVoice(bot, saveCb, music.positionSec || 0);
      }
    } else {
      const resumed = resumeBotVoice(bot.id);
      if (!resumed && existing && music.nowPlaying) {
        streamNowPlayingInVoice(bot, saveCb, music.positionSec || 0);
      }
    }
  } else if (action === 'skip') {
    if (music.nowPlaying && getVoiceSession(bot.id)) {
      voiceOk = streamNowPlayingInVoice(bot, saveCb, 0);
    } else {
      stopBotVoicePlayback(bot.id);
    }
    if (options?.textChannelId && options.token) {
      await sendDiscordPayload(
        options.textChannelId,
        options.token,
        buildMusicPlayerPayload(bot, {
          notice: music.nowPlaying ? '⏭️ Skipped from Web Dashboard' : '⏹️ Playback stopped.',
        })
      );
    }
  } else if (action === 'stop') {
    stopBotVoicePlayback(bot.id);
    if (options?.textChannelId && options.token) {
      await sendDiscordPayload(
        options.textChannelId,
        options.token,
        buildMusicPlayerPayload(bot, { notice: '⏹️ Stopped from Web Dashboard' })
      );
    }
  } else if (action === 'volume') {
    setVoiceVolume(bot.id, getEffectiveMusicVolume(bot));
  }

  return { voiceOk, voiceChannelName, voiceError };
}

function buildXoBoardComponents(game: XOGameState) {
  const rows: Array<{
    type: number;
    components: Array<{ type: number; style: number; label: string; custom_id: string; disabled?: boolean }>;
  }> = [];
  for (let r = 0; r < 3; r++) {
    const comps = [];
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      const cell = game.board[idx];
      comps.push({
        type: 2,
        style: cell === 'X' ? 1 : cell === 'O' ? 4 : 2,
        label: cell || '⬜',
        custom_id: `iraq_xo_${game.id}_${idx}`,
        disabled: game.finished || cell !== null,
      });
    }
    rows.push({ type: 1, components: comps });
  }
  return rows;
}

function checkXoWinner(board: Array<'X' | 'O' | null>): 'X' | 'O' | 'draw' | null {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  if (board.every((x) => x !== null)) return 'draw';
  return null;
}

function calcBjScore(hand: number[]): number {
  let sum = hand.reduce((acc, v) => acc + v, 0);
  let aces = hand.filter((v) => v === 11).length;
  while (sum > 21 && aces > 0) {
    sum -= 10;
    aces -= 1;
  }
  return sum;
}

function drawCard(): number {
  const cards = [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 10, 10, 11];
  return cards[Math.floor(Math.random() * cards.length)];
}

async function finishGiveaway(
  bot: StoredBot,
  giveaway: BotGiveawayRecord,
  token: string | undefined,
  saveCb: () => void
): Promise<string> {
  const existingTimer = giveawayTimers.get(giveaway.id);
  if (existingTimer) {
    clearTimeout(existingTimer);
    giveawayTimers.delete(giveaway.id);
  }

  giveaway.ended = true;
  const pool = [...giveaway.participants];
  const winners: string[] = [];
  for (let i = 0; i < Math.min(giveaway.winnersCount, pool.length); i++) {
    const idx = Math.floor(Math.random() * pool.length);
    winners.push(pool.splice(idx, 1)[0]);
  }
  giveaway.winners = winners;
  saveCb();

  const summary =
    winners.length > 0
      ? `🎉 **Giveaway Ended — ${giveaway.prize}**\nWinners: ${winners.map((id) => `<@${id}>`).join(', ')} (${giveaway.participants.length} entries)`
      : `🎉 **Giveaway Ended — ${giveaway.prize}**\nNo valid entries joined.`;

  if (token && giveaway.channelId) {
    await sendDiscordPayload(giveaway.channelId, token, {
      handled: true,
      reply: summary,
      embed: {
        title: `🎉 Giveaway Ended: ${giveaway.prize}`,
        description:
          winners.length > 0
            ? `Winners: ${winners.map((id) => `<@${id}>`).join(', ')}\nTotal Participants: **${giveaway.participants.length}**`
            : 'No one entered this giveaway.',
        color: 0x16a34a,
      },
    });
  }
  return summary;
}

export async function executeBotCommand(
  bot: StoredBot,
  rawInput: string,
  ctx: CommandExecutionContext,
  saveCb: () => void
): Promise<CommandExecutionResult> {
  ensureBotStatefulDefaults(bot);
  const prefix = bot.prefix || '!';
  let cleanInput = rawInput.trim();
  if (cleanInput.startsWith(prefix)) {
    cleanInput = cleanInput.slice(prefix.length).trim();
  } else if (bot.templateId === 'discord-music-hd' && cleanInput.startsWith('!')) {
    cleanInput = cleanInput.slice(1).trim();
  } else if (cleanInput.startsWith('/')) {
    cleanInput = cleanInput.slice(1).trim();
  } else if (bot.botId) {
    const mentionRegex = new RegExp(`^<@!?${bot.botId}>\\s*`);
    if (mentionRegex.test(cleanInput)) {
      cleanInput = cleanInput.replace(mentionRegex, '').trim();
    }
  }

  if (bot.templateId === 'discord-games-hub') {
    if (/^لو\s+خيروك(?:\s+|$)/i.test(cleanInput)) {
      cleanInput = `wyr ${cleanInput.replace(/^لو\s+خيروك\s*/i, '')}`.trim();
    } else if (/^كت\s+تويت(?:\s+|$)/i.test(cleanInput)) {
      cleanInput = `kut ${cleanInput.replace(/^كت\s+تويت\s*/i, '')}`.trim();
    } else if (/^اكس\s+او(?:\s+|$)/i.test(cleanInput)) {
      cleanInput = `xo ${cleanInput.replace(/^اكس\s+او\s*/i, '')}`.trim();
    } else if (/^بلاك\s+جاك(?:\s+|$)/i.test(cleanInput)) {
      cleanInput = `blackjack ${cleanInput.replace(/^بلاك\s+جاك\s*/i, '')}`.trim();
    }
  }

  const parts = cleanInput.split(/\s+/);
  let rawCmd = (parts[0] || '').toLowerCase().split('@')[0];
  let args = parts.slice(1);
  let argText = args.join(' ').trim();

  if (!rawCmd) {
    return { handled: false, reply: '' };
  }

  // Per-bot fast Command Shortcuts ("مكان اختصارات اوامر")
  const matchedShortcut = (bot.commandShortcuts || []).find(
    (s) => s.alias.trim().toLowerCase() === rawCmd
  );
  if (matchedShortcut && matchedShortcut.targetCommand.trim()) {
    const scParts = matchedShortcut.targetCommand.trim().split(/\s+/);
    rawCmd = scParts[0].replace(/^[!/]+/, '').toLowerCase();
    args = [...scParts.slice(1), ...args];
    argText = args.join(' ').trim();
  }

  const GAME_QUEST_ALIASES: Record<string, string> = {
    كت: 'kut',
    كت_تويت: 'kut',
    kt: 'kut',
    cut: 'kut',
    اسئلة: 'quiz',
    اسئله: 'quiz',
    سؤال: 'quiz',
    اعلام: 'quiz',
    عواصم: 'quiz',
    حساب: 'math',
    رياضيات: 'math',
    صراحة: 'tod',
    صراحه: 'tod',
    جرأة: 'tod',
    جراه: 'tod',
    لوخيروك: 'tod',
    لو_خيروك: 'tod',
    خيروك: 'tod',
    تحدي: 'tod',
    wyr: 'tod',
    كلمة: 'scramble',
    كلمه: 'scramble',
    فكك: 'scramble',
    خمن: 'guess',
    عمله: 'coinflip',
    حظ: 'slots',
    اكس: 'xo',
    رتبتي: 'rank',
    رصيدي: 'balance',
    شارات: 'badge',
    شارة: 'badge',
    شعار: 'badge',
    كويستات: 'quests',
    كويست: 'quests',
    مهام: 'quests',
    bc: 'broadcast',
    obc: 'onlinebc',
    gstart: 'giveaway',
    pack: 'designpack',
    فيلم: 'movie',
    فلم: 'movie',
    تصميم: 'designpack',
    بكج: 'designpack',
  };

  // Template-specific smart routing before global aliases
  let cmd = GAME_QUEST_ALIASES[rawCmd] || EXTENDED_ALIAS_MAP[rawCmd] || rawCmd;
  if (bot.templateId === 'discord-music-hd' && (rawCmd === 'come' || rawCmd === 'تعال')) {
    cmd = 'join';
  } else if ((bot.templateId === 'discord-shop-auto' || bot.templateId === 'telegram-support-bot') && rawCmd === 'sh') {
    cmd = 'shop';
  } else if (bot.templateId === 'discord-ai-pro' && (rawCmd === 'صورة' || rawCmd === 'صوره')) {
    cmd = 'imagine';
  } else if (bot.templateId === 'discord-movie-owner' && rawCmd === 'f') {
    cmd = 'movie';
  } else if (
    bot.templateId === 'discord-quests-owner' &&
    (rawCmd === 'qpanel' ||
      rawCmd === 'panel' ||
      rawCmd === 'لوحة' ||
      rawCmd === 'لوحه' ||
      rawCmd === 'لوحةكويست' ||
      rawCmd === 'بنل')
  ) {
    cmd = 'questpanel';
  }

  // Custom user commands take priority across any template
  const matchedCustomExact = (bot.customCommands || []).find(
    (c) => c.trigger.trim().toLowerCase() === rawCmd
  );
  if (matchedCustomExact) {
    return { handled: true, reply: matchedCustomExact.reply };
  }

  // Ultra-fast dedicated engines for Bank, Streak, and Avatar Auto-5min bots
  if (bot.templateId === 'discord-bank-pro') {
    const bankRes = executeBankBotCommand(bot, rawCmd, args, ctx.actorId, ctx.actorName, saveCb);
    if (bankRes.handled) {
      return {
        handled: true,
        reply: bankRes.reply,
        embed: bankRes.embed,
        fileAttachments: bankRes.fileAttachments,
      };
    }
  }
  if (bot.templateId === 'discord-streak-pro') {
    const streakRes = executeStreakBotCommand(bot, rawCmd, args, ctx.actorId, ctx.actorName, saveCb);
    if (streakRes.handled) {
      return {
        handled: true,
        reply: streakRes.reply,
        embed: streakRes.embed,
        fileAttachments: streakRes.fileAttachments,
      };
    }
  }
  if (bot.templateId === 'discord-avatar-auto') {
    const avatarRes = executeAvatarBotCommand(bot, rawCmd, args, saveCb);
    if (avatarRes.handled) {
      return {
        handled: true,
        reply: avatarRes.reply,
        embed: avatarRes.embed,
        fileAttachments: avatarRes.fileAttachments,
      };
    }
  }

  // Enforce strict template isolation:
  // - Music is ONLY in discord-music-hd
  // - Games are ONLY in discord-games-hub
  // - Open AI is ONLY in discord-ai-pro
  if (!isCommandAllowedForTemplate(bot.templateId, cmd)) {
    if (ctx.platform === 'console') {
      return {
        handled: true,
        reply: MUSIC_ONLY_COMMANDS.has(cmd)
          ? '⚠️ أوامر الموسيقى والفويس تعمل حصرياً داخل **بوت الميوزك (Luna & SoundCloud)** فقط.'
          : GAMES_ONLY_COMMANDS.has(cmd)
            ? '🎮 أوامر الألعاب والتحديات محذوفة من جميع البوتات الأخرى وتعمل حصرياً داخل **بوت الألعاب (Games Hub)** فقط.'
            : `⚠️ هذا الأمر (\`${prefix}${rawCmd}\`) خارج اختصاص قالب **${bot.templateName}**. استخدم \`${prefix}help\` لعرض أوامر هذا البوت فقط.`,
      };
    }
    return { handled: false, reply: '' };
  }

  // Core
  if (cmd === 'ping') {
    return {
      handled: true,
      reply: `Pong! **${bot.name}** is online (${bot.pingMs || 22} ms · ${bot.connectionMode.toUpperCase()}).`,
    };
  }

  if (cmd === 'status' || cmd === 'uptime' || cmd === 'stats') {
    const ms = bot.musicState!;
    const vs = bot.voiceState!;
    return {
      handled: true,
      reply: [
        `**${bot.name}** · ايجيس Live Engine`,
        `Role: \`${bot.templateName}\` | Mode: \`${bot.connectionMode}\` | Ping: \`${bot.pingMs} ms\` | Servers: \`${bot.guildsCount}\``,
        bot.templateId === 'discord-system-pro'
          ? `System Commands: \`${SYSTEM_TOTAL_COMMANDS_COUNT}+ Active Commands\``
          : '',
        bot.templateId === 'discord-music-hd'
          ? `Voice: \`${vs.connected ? `#${vs.channelName || vs.channelId}${vs.stay247 ? ' (24/7)' : ''}` : 'Not in VC'}\``
          : '',
        bot.templateId === 'discord-music-hd' && ms.nowPlaying
          ? `Now Playing: 🎵 **${ms.nowPlaying.title}** — ${ms.nowPlaying.artist}`
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
    };
  }

  if (cmd === 'help' || cmd === 'start') {
    const customList = (bot.customCommands || []).map((c) => `\`${prefix}${c.trigger}\``).join(', ');

    if (bot.templateId === 'discord-music-hd') {
      return {
        handled: true,
        reply: [
          `**${bot.name} — Luna & SoundCloud Music Engine**`,
          `🎵 **تشغيل والبحث عن أي أغنية / سطر / رابط**: \`!p <اسم الأغنية أو سطر منها أو رابط>\`, \`${prefix}rd\``,
          `🎛 **التحكم بالمشغل (20 زر تفاعلي)**: \`${prefix}s\` (تخطي), \`${prefix}prev\` (السابق), \`${prefix}ps\` (إيقاف مؤقت), \`${prefix}rs\` (استمرار), \`${prefix}st\` (إيقاف), \`${prefix}np\`, \`${prefix}q\``,
          `🔊 **الصوت والتأثيرات والفويس**: \`${prefix}v <0-150>\`, \`${prefix}loop\`, \`${prefix}lyrics\`, \`${prefix}filters\`, \`${prefix}join\`, \`${prefix}247\`, \`${prefix}lv\``,
          customList ? `✨ **Custom**: ${customList}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    if (bot.templateId === 'discord-tickets-v2') {
      return {
        handled: true,
        reply: [
          `**${bot.name} — نظام التذاكر الخاص المتقدم (Tickets Only)**`,
          `🎫 \`${prefix}panel [title]\` (\`${prefix}pn\`) — نشر لوحة التذاكر المخصصة (أزرار / سلكت منيو / عادي)`,
          `📩 \`${prefix}ticket [reason]\` (\`${prefix}t\`) — فتح غرفة تذكرة خاصة (لا يراها إلا أنت ورتب الأدمن)`,
          `🙋 \`${prefix}claim\` (\`${prefix}cl\`) — استلام التذكرة من الإدارة`,
          `➕ \`${prefix}tadd <@user>\`, \`${prefix}tremove <@user>\`, \`${prefix}trename <name>\`, \`${prefix}ttranscript\``,
          `🔒 \`${prefix}close\` (\`${prefix}x\`) — حفظ الترانزسكربت في اللوق وإغلاق القناة`,
          customList ? `✨ **Custom**: ${customList}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    if (bot.templateId === 'discord-ai-pro') {
      return {
        handled: true,
        reply: [
          `**${bot.name} — بوت الذكاء الاصطناعي المفتوح (Chat + Images)**`,
          `🤖 \`${prefix}ai <سؤالك أو طلبك>\` (أو منشن البوت مباشرة أو الرد على رسالته)`,
          `🎨 \`${prefix}imagine <وصف الصورة>\` (\`${prefix}img\`, \`${prefix}رسم\`) — توليد صور بالذكاء الاصطناعي`,
          `🧹 \`${prefix}clearai\` — مسح ذاكرة المحادثة الحالية وبدء حوار جديد`,
          customList ? `✨ **Custom**: ${customList}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    if (bot.templateId === 'discord-shop-auto') {
      return {
        handled: true,
        reply: [
          `**${bot.name} — بوت المتجر والبيع التلقائي (Shop Only)**`,
          `🛒 \`${prefix}shop\` (\`${prefix}sh\`) — عرض المنتجات المتوفرة والأسعار`,
          `➕ \`${prefix}additem <price> <name>\` — إضافة منتج جديد للمخزون`,
          `💳 \`${prefix}buy <item>\` (\`${prefix}by\`) — شراء فوري وتسليم الكود`,
          `🪙 \`${prefix}daily\` (\`${prefix}d\`), \`${prefix}bal\`, \`${prefix}tr <@user> <amount>\`, \`${prefix}order <details>\``,
          customList ? `✨ **Custom**: ${customList}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    if (bot.templateId === 'discord-games-hub') {
      return {
        handled: true,
        reply: [
          `**${bot.name} — بوت الألعاب والتفاعل الحصري (Games Only)**`,
          `🎮 \`${prefix}xo\`, \`${prefix}bj [bet]\`, \`${prefix}rps\`, \`${prefix}slots [bet]\`, \`${prefix}cf <h/t> <bet>\`, \`${prefix}rl <red/black/green> <bet>\``,
          `🗣️ \`${prefix}kut\` (\`${prefix}كت\`) · \`${prefix}quiz\` (\`${prefix}اسئلة\`) · \`${prefix}tod\` (\`${prefix}صراحة\`) · \`${prefix}math\` (\`${prefix}حساب\`) · \`${prefix}scramble\` (\`${prefix}كلمة\`)`,
          `⚡ \`${prefix}guess\`, \`${prefix}fast\`, \`${prefix}dice\`, \`${prefix}8ball <q>\`, \`${prefix}trivia\``,
          `🏆 \`${prefix}d\`, \`${prefix}work\`, \`${prefix}rob <@user>\`, \`${prefix}rank\`, \`${prefix}lb\``,
          customList ? `✨ **Custom**: ${customList}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    if (bot.templateId === 'discord-quests-owner') {
      return {
        handled: true,
        reply: [
          `**${bot.name} — بوت كويستات وشارات دسكورد (Owner Exclusive)**`,
          `🎯 \`/quests\` (\`${prefix}quests\`) — عرض مهام Discord Quests المتاحة بأرقامها`,
          `🚀 \`/completequest [quest] [speed] [token]\` — إكمال مهمة كويست تلقائياً بأمان + إشعار بالروم`,
          `⏹️ \`/queststop\` — إيقاف إكمال المهمة الحالية بأمان`,
          `🏅 \`/badge [@user]\` (\`${prefix}badge\`) — فحص شارات حساب دسكورد الحقيقية`,
          `📢 \`/questnotify [title]\` — نشر تنبيه كويست في روم الإعلانات`,
          `📋 \`/questpanel [#channel]\` (\`${prefix}questpanel\` / \`${prefix}لوحة\`) — إرسال اللوحة التفاعلية للروم`,
          customList ? `✨ **Custom**: ${customList}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    if (bot.templateId === 'discord-maker-owner') {
      return {
        handled: true,
        reply: [
          `**${bot.name} — بوت ميكر الأونر الشامل + الخط التلقائي**`,
          `📢 \`/bc <رسالة>\`, \`/obc <رسالة>\`, \`/rolebc <@role> <رسالة>\`, \`/say\`, \`/embed\`, \`/poll\``,
          `🎁 \`/gstart <5m> <جائزة>\`, \`/gend\`, \`/greroll\``,
          `✨ \`/autoline\` — إعداد الخط التلقائي للرومات المحددة`,
          `🛡️ \`/ban\`, \`/kick\`, \`/timeout\`, \`/clear\`, \`/lock\`, \`/unlock\`, \`/antilink\`, \`/antiinvite\`, \`/addrole\``,
          customList ? `✨ **Custom**: ${customList}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    if (bot.templateId === 'discord-movie-owner') {
      return {
        handled: true,
        reply: [
          `**${bot.name} — بوت بث الأفلام والسينما الحصري للأونر**`,
          `🎬 \`/movie <اسم الفيلم>\` — البحث عن الفيلم وعرض بوستره والاختيار للتشغيل الفوري بالفيديو والصوت`,
          `📜 \`/movielist\` — عرض قائمة التشغيل والفيلم المعروض حالياً`,
          `🔊 \`/movievol <0-150>\` · \`/moviepause\` · \`/movieresume\` · \`/movieskip\` · \`/moviestop\``,
          `🎙️ \`/join\` · \`/stay247\` · \`/leave\``,
          customList ? `✨ **Custom**: ${customList}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    if (bot.templateId === 'discord-designer-owner') {
      return {
        handled: true,
        reply: [
          `**${bot.name} — بوت تصميم بكجات السيرفرات بدون حقوق**`,
          `🎨 \`/designpack name:<اسم السيرفر> color:<اللون> type:<نوع السيرفر>\` — إنشاء بكج كامل من 44+ نموذج و46+ شعار و138+ لوناً بدون أي حقوق`,
          `🌈 \`/designcolors\` — عرض الألوان المتوفرة (أكثر من 95 لوناً + دعم كود Hex)`,
          customList ? `✨ **Custom**: ${customList}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    if (bot.templateId === 'telegram-support-bot') {
      return {
        handled: true,
        reply: [
          `**${bot.name} — Telegram Commerce & Support**`,
          `📋 \`/menu\` (\`/m\`) — القائمة التفاعلية الكاملة`,
          `🛒 \`/shop\` (\`/sh\`), \`/buy <item>\`, \`/order <details>\`, \`/daily\`, \`/bal\``,
          `🎫 \`/ticket <reason>\`, \`/close\``,
          customList ? `✨ **Custom**: ${customList}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }

    // discord-system-pro (185+ Commands Strictly System Only)
    const subCat = (args[0] || '').toLowerCase();
    const catMatch = SYSTEM_COMMAND_DIRECTORY.find((c) => c.category === subCat);
    if (catMatch) {
      return {
        handled: true,
        reply: `**${catMatch.labelAr}**\n\`${catMatch.commands.join('`, `')}\``,
        embed: {
          title: `${bot.name} — ${catMatch.labelEn}`,
          description: catMatch.commands.map((c) => `• \`${prefix}${c}\``).join('\n').slice(0, 3800),
          color: 0x336795,
        },
      };
    }

    return {
      handled: true,
      reply: [
        `**${bot.name} — بوت السيستم والإدارة الشامل (${SYSTEM_TOTAL_COMMANDS_COUNT}+ أمر حقيقي)**`,
        `📢 **البرودكاست والنشر**: \`${prefix}bc\`, \`${prefix}obc\`, \`${prefix}rbc @role\`, \`${prefix}dmuser\`, \`${prefix}say\`, \`${prefix}embed\`, \`${prefix}announce\`, \`${prefix}poll\``,
        `🎁 **الجيفاوي**: \`${prefix}gstart <5m> <prize>\`, \`${prefix}gend\`, \`${prefix}greroll\`, \`${prefix}gpause\`, \`${prefix}gdrop\`, \`${prefix}glist\``,
        `🛡️ **الإدارة والحماية**: \`${prefix}ban\`, \`${prefix}tempban\`, \`${prefix}kick\`, \`${prefix}tm\`, \`${prefix}warn\`, \`${prefix}clear\`, \`${prefix}lock\`, \`${prefix}hide\`, \`${prefix}nuke\`, \`${prefix}addrole\`, \`${prefix}antilink\`, \`${prefix}antiinvite\`, \`${prefix}antinuke\`, \`${prefix}setlog\``,
        `📂 **الأقسام الكاملة**: \`${prefix}help bc\` · \`${prefix}help giveaway\` · \`${prefix}help mod\` · \`${prefix}help channels\` · \`${prefix}help roles\` · \`${prefix}help voice\` · \`${prefix}help security\` · \`${prefix}help info\``,
        customList ? `✨ **Custom**: ${customList}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    };
  }

  // VOICE CONNECTION & 24/7 LOCK ("اريده يصعد فويس كبل الي انا صاعد فيه")
  if (cmd === 'join' || cmd === 'stay247') {
    const stay = cmd === 'stay247';
    if (ctx.platform !== 'discord') {
      bot.voiceState = {
        connected: true,
        guildId: bot.voiceState?.guildId,
        channelId: bot.voiceState?.channelId || 'auto-user-vc',
        channelName: bot.voiceState?.channelName || 'Voice Channel',
        stay247: stay,
        updatedAt: new Date().toISOString(),
      };
      saveCb();
      return {
        handled: true,
        reply: stay
          ? '🔊 لتثبيت البوت في روم صوتي معين 24/7، اختر السيرفر والروم من لوحة البوت بالأعلى أو نفّذ الأمر من داخل Discord.'
          : '🔊 عند تنفيذ الأمر داخل Discord سيصعد البوت فوراً للروم الصوتي الذي أنت فيه.',
      };
    }

    const res = await joinBotVoiceForUserOrChannel(bot, saveCb, {
      userDiscordId: ctx.actorId,
      guildId: ctx.guildId,
      channelId: ctx.voiceChannelId,
      stay247: stay,
    });
    if (!res.ok) {
      return { handled: true, reply: `⚠️ ${res.error}` };
    }
    return {
      handled: true,
      reply: stay
        ? `🔒 تم صعود البوت وتثبيته 24/7 في الروم الصوتي **#${res.channelName}** بنجاح!`
        : `🔊 تم صعود البوت إلى الروم الصوتي **#${res.channelName}** معك فوراً!`,
    };
  }

  if (cmd === 'leave') {
    leaveBotVoice(bot, saveCb);
    return { handled: true, reply: '👋 خرج البوت من الروم الصوتي وألغى التثبيت 24/7.' };
  }

  // MUSIC & LIVE VOICE AUDIO
  if (cmd === 'play' || cmd === 'radio') {
    const query = cmd === 'radio' && !argText ? 'Baghdad Lofi Chill' : argText;
    if (!query) {
      return { handled: true, reply: `أدخل اسم الأغنية بعد الأمر: \`${prefix}p يومين وليله\`` };
    }

    // Run music lookup and Discord voice join concurrently so chat reply is fast and VC starts speaking smoothly
    const searchPromise = searchMusicTracks(query, ctx.actorName, true);

    let voiceNote = '';
    let joinPromise: Promise<{ ok: boolean; channelId?: string; error?: string }> | null = null;
    if (ctx.platform === 'discord' && ctx.guildId) {
      const existingSession = getVoiceSession(bot.id);
      const userVc = findUserVoiceLocation(bot.id, ctx.actorId, ctx.guildId);
      const savedGuildVc =
        bot.voiceState?.guildId === ctx.guildId && bot.voiceState?.channelId
          ? { guildId: ctx.guildId, channelId: bot.voiceState.channelId }
          : null;
      const activeHumanVc = !userVc ? findActiveHumanVoiceLocation(bot, ctx.guildId) : null;
      const targetVc =
        userVc ||
        (ctx.voiceChannelId ? { guildId: ctx.guildId, channelId: ctx.voiceChannelId } : null) ||
        savedGuildVc ||
        activeHumanVc ||
        (existingSession?.guildId === ctx.guildId
          ? { guildId: existingSession.guildId, channelId: existingSession.channelId }
          : null);

      if (targetVc && (!existingSession || existingSession.channelId !== targetVc.channelId)) {
        joinPromise = joinBotVoiceForUserOrChannel(bot, saveCb, {
          guildId: targetVc.guildId,
          channelId: targetVc.channelId,
          stay247: bot.voiceState?.stay247 ?? false,
        });
        voiceNote = `🔊 Joining <#${targetVc.channelId}> (🔇 Deafened)`;
      } else if (existingSession) {
        voiceNote = `🔊 Speaking in <#${existingSession.channelId}> (🔇 Deafened)`;
      } else if (!targetVc) {
        voiceNote = '*(ادخل روم صوتي في دسكورد أو اختر فويس من الموقع ليصعد البوت تلقائياً)*';
      }
    }

    const [results, fastJoinResult] = await Promise.all([
      searchPromise,
      joinPromise
        ? Promise.race([
            joinPromise,
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 950)),
          ])
        : Promise.resolve(null),
    ]);

    if (results.length === 0) {
      return { handled: true, reply: `لم يتم العثور على نتائج صوتية لـ: **${query}**` };
    }

    if (fastJoinResult) {
      if (fastJoinResult.ok && fastJoinResult.channelId) {
        voiceNote = `🔊 Speaking in <#${fastJoinResult.channelId}> (🔇 Deafened)`;
      } else if (!fastJoinResult.ok && fastJoinResult.error) {
        voiceNote = `⚠️ Voice join note: ${fastJoinResult.error}`;
      }
    }

    const track = results[0];
    const music = bot.musicState!;
    const shouldStartNow = !music.nowPlaying || !music.isPlaying;
    if (shouldStartNow) {
      music.nowPlaying = track;
      music.isPlaying = true;
      music.positionSec = 0;
      music.voteSkipUsers = [];
    } else {
      music.queue.push(track);
    }
    music.updatedAt = new Date().toISOString();
    appendBotLog(bot, `[Music] ${shouldStartNow ? 'Playing' : 'Queued'}: ${track.title} — ${track.artist}`, saveCb);

    if (shouldStartNow) {
      if (joinPromise) {
        void syncAllMusicPresencesForBot(bot, ctx.token, saveCb);
        void joinPromise.then((res) => {
          const sess = getVoiceSession(bot.id);
          if (res?.ok && sess && bot.musicState?.nowPlaying?.id === track.id && bot.musicState.isPlaying) {
            if (!sess.ffmpegProc || sess.currentTrack?.id !== track.id) {
              streamNowPlayingInVoice(bot, saveCb, 0);
            }
          } else if (res && !res.ok && res.error && ctx.channelId && ctx.token) {
            void sendDiscordPayload(ctx.channelId, ctx.token, {
              handled: true,
              reply: `⚠️ تعذر دخول الفويس للتشغيل الصوتي: ${res.error}`,
            });
          }
        });
      } else {
        streamNowPlayingInVoice(bot, saveCb, 0);
      }
    } else {
      const liveSession = getVoiceSession(bot.id);
      if (liveSession && music.isPlaying && (!liveSession.ffmpegProc || liveSession.player.state.status === 'idle')) {
        streamNowPlayingInVoice(bot, saveCb, music.positionSec || 0);
      }
    }

    return buildMusicPlayerPayload(bot, {
      replyText: shouldStartNow
        ? voiceNote
        : `${voiceNote ? `${voiceNote} · ` : ''}➕ **Added to Queue (#${music.queue.length}):** ${track.title} — *${track.artist}*`,
      notice: shouldStartNow ? undefined : `➕ Queued at #${music.queue.length}: **${track.title}**`,
    });
  }

  if (cmd === 'skip') {
    const music = bot.musicState!;
    await advanceVoiceQueue(bot, saveCb, true);
    return buildMusicPlayerPayload(bot, {
      notice: music.nowPlaying
        ? `⏭️ Skipped by **${ctx.actorName}**`
        : '⏹️ Queue finished. Playback stopped.',
    });
  }

  if (cmd === 'previous') {
    const music = bot.musicState!;
    const prevTrack = music.history?.shift();
    if (!prevTrack) {
      if (music.nowPlaying) {
        music.positionSec = 0;
        music.isPlaying = true;
        saveCb();
        streamNowPlayingInVoice(bot, saveCb, 0);
        return buildMusicPlayerPayload(bot, { notice: '⏮ No earlier history — restarted current track.' });
      }
      return { handled: true, reply: '⏮ No previous track in history.' };
    }
    if (music.nowPlaying) {
      music.queue.unshift(music.nowPlaying);
    }
    music.nowPlaying = prevTrack;
    music.isPlaying = true;
    music.positionSec = 0;
    music.voteSkipUsers = [];
    music.updatedAt = new Date().toISOString();
    saveCb();
    streamNowPlayingInVoice(bot, saveCb, 0);
    return buildMusicPlayerPayload(bot, { notice: `⏮ Returned to **${prevTrack.title}**` });
  }

  if (cmd === 'pause') {
    bot.musicState!.positionSec = getVoiceSession(bot.id)
      ? getVoicePlaybackPositionSec(bot.id)
      : (bot.musicState!.positionSec ?? 0);
    bot.musicState!.isPlaying = false;
    bot.musicState!.updatedAt = new Date().toISOString();
    pauseBotVoice(bot.id);
    saveCb();
    void syncAllMusicPresencesForBot(bot, ctx.token, saveCb);
    return buildMusicPlayerPayload(bot, { notice: `⏸ Playback paused by **${ctx.actorName}**.` });
  }

  if (cmd === 'resume') {
    if (!bot.musicState!.nowPlaying) {
      return { handled: true, reply: 'Nothing in queue to resume.' };
    }
    bot.musicState!.isPlaying = true;
    bot.musicState!.updatedAt = new Date().toISOString();
    const resumed = resumeBotVoice(bot.id);
    if (!resumed && getVoiceSession(bot.id)) {
      streamNowPlayingInVoice(bot, saveCb, bot.musicState!.positionSec || 0);
    }
    saveCb();
    void syncAllMusicPresencesForBot(bot, ctx.token, saveCb);
    return buildMusicPlayerPayload(bot, { notice: `▶ Playback resumed by **${ctx.actorName}**.` });
  }

  if (cmd === 'stop') {
    bot.musicState!.isPlaying = false;
    bot.musicState!.nowPlaying = null;
    bot.musicState!.queue = [];
    bot.musicState!.voteSkipUsers = [];
    bot.musicState!.positionSec = 0;
    bot.musicState!.updatedAt = new Date().toISOString();
    stopBotVoicePlayback(bot.id);
    saveCb();
    void syncAllMusicPresencesForBot(bot, ctx.token, saveCb);
    return buildMusicPlayerPayload(bot, { notice: `⏹ Stopped & queue cleared by **${ctx.actorName}**.` });
  }

  if (cmd === 'nowplaying') {
    return buildMusicPlayerPayload(bot);
  }

  if (cmd === 'queue') {
    const music = bot.musicState!;
    if (!music.nowPlaying && music.queue.length === 0) {
      return { handled: true, reply: `Queue is empty. Use \`${prefix}p <song>\` to play music.` };
    }
    const list = music.queue.slice(0, 10).map((t, idx) => `${idx + 1}. **${t.title}** — ${t.artist} (${formatMusicDuration(t.durationSec)})`);
    return {
      handled: true,
      reply: [
        music.nowPlaying
          ? `🎵 **Now Playing:** ${music.nowPlaying.title} — ${music.nowPlaying.artist} (${music.isPlaying ? 'Playing' : 'Paused'})`
          : '',
        list.length ? `**Up Next (${music.queue.length}):**\n${list.join('\n')}` : 'No more tracks queued.',
      ]
        .filter(Boolean)
        .join('\n'),
    };
  }

  if (cmd === 'volume') {
    const vol = Math.max(0, Math.min(150, Number(args[0])));
    if (!Number.isFinite(vol)) {
      return { handled: true, reply: `Current volume: **${bot.musicState!.volume}%**` };
    }
    bot.musicState!.volume = Math.round(vol);
    bot.musicState!.isMuted = vol === 0;
    bot.musicState!.updatedAt = new Date().toISOString();
    setVoiceVolume(bot.id, getEffectiveMusicVolume(bot));
    saveCb();
    return buildMusicPlayerPayload(bot, { notice: `🔊 Volume set to **${bot.musicState!.volume}%**.` });
  }

  if (cmd === 'musicmute') {
    const music = bot.musicState!;
    if (music.isMuted) {
      music.isMuted = false;
      music.volume = music.previousVolume && music.previousVolume > 0 ? music.previousVolume : 80;
    } else {
      music.previousVolume = music.volume > 0 ? music.volume : 80;
      music.isMuted = true;
    }
    music.updatedAt = new Date().toISOString();
    setVoiceVolume(bot.id, getEffectiveMusicVolume(bot));
    saveCb();
    return buildMusicPlayerPayload(bot, {
      notice: music.isMuted ? '🔇 Audio muted.' : `🔊 Audio unmuted (${music.volume}%).`,
    });
  }

  if (cmd === 'loop') {
    const nextMode =
      bot.musicState!.loopMode === 'off'
        ? 'track'
        : bot.musicState!.loopMode === 'track'
          ? 'queue'
          : 'off';
    bot.musicState!.loopMode = nextMode;
    bot.musicState!.updatedAt = new Date().toISOString();
    saveCb();
    return buildMusicPlayerPayload(bot, { notice: `🔁 Loop mode set to **${nextMode.toUpperCase()}**.` });
  }

  if (cmd === 'rewind' || cmd === 'forward' || cmd === 'replay' || cmd === 'seek') {
    const music = bot.musicState!;
    if (!music.nowPlaying) return { handled: true, reply: 'No song is playing right now.' };
    const dur = Math.max(1, music.nowPlaying.durationSec || 30);
    const cur = getVoiceSession(bot.id) ? getVoicePlaybackPositionSec(bot.id) : (music.positionSec ?? 0);
    let target = cur;
    if (cmd === 'replay') target = 0;
    else if (cmd === 'rewind') target = Math.max(0, cur - (Number(args[0]) || 15));
    else if (cmd === 'forward') target = Math.min(dur - 1, cur + (Number(args[0]) || 15));
    else if (cmd === 'seek') target = Math.max(0, Math.min(dur - 1, Number(args[0]) || 0));

    music.positionSec = target;
    music.isPlaying = true;
    music.updatedAt = new Date().toISOString();
    saveCb();
    streamNowPlayingInVoice(bot, saveCb, target);
    return buildMusicPlayerPayload(bot, {
      notice:
        cmd === 'replay'
          ? '🔃 Replaying track from **0:00**.'
          : `⏩ Seeked to **${formatMusicDuration(target)}**.`,
    });
  }

  if (cmd === 'shuffle') {
    const q = bot.musicState!.queue;
    if (q.length < 2) {
      return buildMusicPlayerPayload(bot, { notice: '🔀 Need at least 2 queued songs to shuffle.' });
    }
    for (let i = q.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [q[i], q[j]] = [q[j], q[i]];
    }
    bot.musicState!.updatedAt = new Date().toISOString();
    saveCb();
    return buildMusicPlayerPayload(bot, { notice: `🔀 Shuffled **${q.length}** tracks in queue.` });
  }

  if (cmd === 'clearqueue') {
    const count = bot.musicState!.queue.length;
    bot.musicState!.queue = [];
    bot.musicState!.updatedAt = new Date().toISOString();
    saveCb();
    return buildMusicPlayerPayload(bot, { notice: `🗑 Cleared **${count}** queued tracks.` });
  }

  if (cmd === 'autoplay') {
    bot.musicState!.autoplay = !bot.musicState!.autoplay;
    bot.musicState!.updatedAt = new Date().toISOString();
    saveCb();
    return buildMusicPlayerPayload(bot, {
      notice: bot.musicState!.autoplay ? '✅ Autoplay enabled (continuous radio).' : '⏹ Autoplay disabled.',
    });
  }

  if (cmd === 'filters') {
    const requested = (args[0] || '').toLowerCase() as MusicAudioFilter;
    const valid: MusicAudioFilter[] = ['off', 'bassboost', 'nightcore', 'vaporwave', '8d'];
    if (valid.includes(requested)) {
      bot.musicState!.filter = requested;
      bot.musicState!.updatedAt = new Date().toISOString();
      const pos = getVoiceSession(bot.id) ? getVoicePlaybackPositionSec(bot.id) : (bot.musicState!.positionSec || 0);
      saveCb();
      if (bot.musicState!.nowPlaying && bot.musicState!.isPlaying) {
        streamNowPlayingInVoice(bot, saveCb, pos);
      }
      return buildMusicPlayerPayload(bot, { notice: `🎛 Audio filter set to **${requested.toUpperCase()}**.` });
    }
    return {
      handled: true,
      ephemeral: true,
      reply: `🎛 Choose an audio filter (Current: **${(bot.musicState!.filter || 'off').toUpperCase()}**):`,
      components: [
        {
          type: 1,
          components: [
            {
              type: 3,
              custom_id: 'iraq_music_filter_select',
              placeholder: 'Select Audio Filter...',
              options: [
                { label: 'Normal (Off)', value: 'off', description: 'Clean studio playback' },
                { label: 'Bass Boost (+10dB)', value: 'bassboost', description: 'Deep sub-bass punch' },
                { label: 'Nightcore (1.2x)', value: 'nightcore', description: 'Faster tempo & higher pitch' },
                { label: 'Vaporwave (0.85x)', value: 'vaporwave', description: 'Slowed & chill pitch' },
                { label: '8D Audio', value: '8d', description: 'Rotating surround pan effect' },
              ],
            },
          ],
        },
      ],
    };
  }

  if (cmd === 'voteskip') {
    const music = bot.musicState!;
    if (!music.nowPlaying) return { handled: true, reply: 'Nothing playing to vote-skip.' };
    if (!music.voteSkipUsers!.includes(ctx.actorId)) {
      music.voteSkipUsers!.push(ctx.actorId);
    }
    let required = 1;
    const session = getVoiceSession(bot.id);
    const handle = activeRunners.get(bot.id);
    if (session && handle?.kind === 'discord') {
      const states = handle.registry.guildVoiceStates.get(session.guildId);
      let listeners = 0;
      if (states) {
        for (const [uid, ch] of states.entries()) {
          if (ch === session.channelId && uid !== bot.botId) listeners++;
        }
      }
      required = listeners >= 3 ? Math.ceil(listeners / 2) : 1;
    }
    if (music.voteSkipUsers!.length >= required) {
      await advanceVoiceQueue(bot, saveCb, true);
      return buildMusicPlayerPayload(bot, {
        notice: `🗳 Vote Skip passed (${music.voteSkipUsers!.length}/${required}) — Skipped!`,
      });
    }
    saveCb();
    return buildMusicPlayerPayload(bot, {
      notice: `🗳 Vote Skip registered (**${music.voteSkipUsers!.length}/${required}** needed).`,
    });
  }

  if (cmd === 'jump') {
    const q = bot.musicState!.queue;
    if (q.length === 0) {
      return { handled: true, ephemeral: true, reply: 'Queue is currently empty — add songs first.' };
    }
    const idx = Number(args[0]) - 1;
    if (Number.isInteger(idx) && idx >= 0 && idx < q.length) {
      const target = q.splice(idx, 1)[0];
      if (bot.musicState!.nowPlaying) {
        bot.musicState!.history!.unshift(bot.musicState!.nowPlaying);
      }
      bot.musicState!.nowPlaying = target;
      bot.musicState!.isPlaying = true;
      bot.musicState!.positionSec = 0;
      bot.musicState!.voteSkipUsers = [];
      bot.musicState!.updatedAt = new Date().toISOString();
      saveCb();
      streamNowPlayingInVoice(bot, saveCb, 0);
      return buildMusicPlayerPayload(bot, { notice: `# Jumped to track **#${idx + 1}**: ${target.title}` });
    }
    return {
      handled: true,
      ephemeral: true,
      reply: '🔢 Select a queued song to jump to immediately:',
      components: [
        {
          type: 1,
          components: [
            {
              type: 3,
              custom_id: 'iraq_music_jump_select',
              placeholder: 'Pick a song from queue...',
              options: q.slice(0, 25).map((t, i) => ({
                label: `#${i + 1} · ${(t.title || 'Track').trim().slice(0, 80)}`,
                value: String(i),
                description: `${(t.artist || 'Audio').trim().slice(0, 60)} (${formatMusicDuration(t.durationSec)})`,
              })),
            },
          ],
        },
      ],
    };
  }

  if (cmd === 'lyrics') {
    const track = bot.musicState!.nowPlaying;
    if (!track) return { handled: true, ephemeral: true, reply: 'No track playing to search lyrics for.' };
    const lyrics = await fetchTrackLyrics(track.artist, track.title);
    if (!lyrics) {
      return {
        handled: true,
        ephemeral: true,
        reply: `📝 Lyrics not found for **${track.title}** — *${track.artist}*.`,
      };
    }
    return {
      handled: true,
      ephemeral: true,
      reply: '',
      embed: {
        title: `📝 Lyrics — ${track.title}`,
        description: lyrics.slice(0, 3800),
        color: 0xeab308,
        footer: { text: track.artist },
      },
    };
  }

  // SAY / TALK / EMBED / POLL
  if (cmd === 'say') {
    if (!argText) return { handled: true, reply: `Usage: \`${prefix}say <message>\`` };
    if (ctx.platform === 'discord' && ctx.token && ctx.channelId && ctx.messageId) {
      void discordApiFetch(`/channels/${ctx.channelId}/messages/${ctx.messageId}`, ctx.token, 'DELETE');
    }
    return { handled: true, reply: argText };
  }

  if (cmd === 'embed') {
    if (!argText) {
      return { handled: true, reply: `Usage: \`${prefix}embed Title | Description | #336795\`` };
    }
    const segs = argText.split('|').map((s) => s.trim());
    const title = segs[0] || bot.name;
    const description = segs[1] || segs[0] || '';
    const rawColor = (segs[2] || '').replace('#', '');
    const parsedColor = /^[0-9a-f]{6}$/i.test(rawColor) ? parseInt(rawColor, 16) : 0x336795;

    if (ctx.platform === 'discord' && ctx.token && ctx.channelId && ctx.messageId) {
      void discordApiFetch(`/channels/${ctx.channelId}/messages/${ctx.messageId}`, ctx.token, 'DELETE');
    }

    return {
      handled: true,
      reply: ctx.platform === 'discord' ? '' : `📌 **${title}**\n${description}`,
      embed: {
        title,
        description,
        color: parsedColor,
        footer: { text: `${bot.name} · Requested by ${ctx.actorName}` },
      },
    };
  }

  if (cmd === 'poll') {
    const segs = argText.split('|').map((s) => s.trim()).filter(Boolean);
    if (segs.length < 2) {
      return { handled: true, reply: `Usage: \`${prefix}poll Question | Option 1 | Option 2\`` };
    }
    const question = segs[0];
    const options = segs.slice(1, 6);
    const numEmojis = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣'];
    return {
      handled: true,
      reply: `📊 **Poll by ${ctx.actorName}**`,
      embed: {
        title: question,
        description: options.map((opt, idx) => `${numEmojis[idx]} ${opt}`).join('\n'),
        color: 0x336795,
      },
    };
  }

  // BROADCAST (Real Discord DM to members)
  if (cmd === 'broadcast' || cmd === 'onlinebc') {
    if (!argText) {
      return { handled: true, reply: `Usage: \`${prefix}bc <announcement message>\`` };
    }
    if (ctx.platform !== 'discord' || !ctx.token || !ctx.guildId) {
      appendBotLog(bot, `[Broadcast] Queued broadcast message: "${argText.slice(0, 60)}"`, saveCb);
      return {
        handled: true,
        reply: `📢 **Broadcast Ready:** "${argText}"\n*(Run inside your Discord server for live DM delivery to members.)*`,
      };
    }

    const membersRes = await discordApiFetch(`/guilds/${ctx.guildId}/members?limit=200`, ctx.token);
    const memberIds = new Set<string>();
    if (membersRes.ok && Array.isArray(membersRes.data)) {
      for (const m of membersRes.data) {
        const obj = m as { user?: { id?: string; bot?: boolean } };
        if (obj.user?.id && !obj.user.bot) memberIds.add(obj.user.id);
      }
    }
    const handle = activeRunners.get(bot.id);
    if (handle?.kind === 'discord') {
      for (const uid of handle.registry.guildMembersCache.get(ctx.guildId) || []) {
        memberIds.add(uid);
      }
      for (const uid of handle.registry.guildVoiceStates.get(ctx.guildId)?.keys() || []) {
        if (uid !== bot.botId) memberIds.add(uid);
      }
    }
    // Fallback: gather recent active speakers from the current channel if Members Intent is disabled
    if (memberIds.size === 0 && ctx.channelId) {
      const chMsgs = await discordApiFetch(`/channels/${ctx.channelId}/messages?limit=50`, ctx.token);
      if (chMsgs.ok && Array.isArray(chMsgs.data)) {
        for (const m of chMsgs.data) {
          const obj = m as { author?: { id?: string; bot?: boolean } };
          if (obj.author?.id && !obj.author.bot) memberIds.add(obj.author.id);
        }
      }
    }

    if (memberIds.size === 0) {
      return {
        handled: true,
        reply: '⚠️ لم يتم جلب قائمة الأعضاء. فعّل **Server Members Intent** في بوابة مطوري Discord (Bot -> Privileged Gateway Intents) ليتمكن البوت من إرسال الرسائل الجماعية.',
      };
    }

    let sent = 0;
    let failed = 0;
    for (const uid of Array.from(memberIds).slice(0, 80)) {
      const dmRes = await discordApiFetch('/users/@me/channels', ctx.token, 'POST', { recipient_id: uid });
      const chId =
        dmRes.ok && dmRes.data && typeof dmRes.data === 'object'
          ? (dmRes.data as { id?: string }).id
          : undefined;
      if (chId) {
        const sendRes = await discordApiFetch(`/channels/${chId}/messages`, ctx.token, 'POST', {
          content: `📢 **${bot.name} Broadcast**\n${argText}`,
        });
        if (sendRes.ok) sent++;
        else failed++;
      } else {
        failed++;
      }
    }
    appendBotLog(bot, `[Broadcast] Sent DMs to ${sent}/${memberIds.size} members (${failed} closed DMs).`, saveCb);
    return {
      handled: true,
      reply: `📢 **Broadcast Complete!**\n✅ Delivered: **${sent}** | 🔒 Closed DMs / Skipped: **${failed}**`,
    };
  }

  // GIVEAWAY (Real Interactive Button + Timer + Winner Picker)
  if (cmd === 'giveaway') {
    const durToken = (args[0] || '5m').toLowerCase();
    const matchDur = durToken.match(/^(\d+)(s|m|h)$/);
    let durationMs = 5 * 60_000;
    let prize = argText || 'ايجيس Reward';
    if (matchDur) {
      const val = Math.max(1, Math.min(1440, Number(matchDur[1])));
      const unit = matchDur[2];
      durationMs = unit === 's' ? val * 1000 : unit === 'h' ? val * 3600_000 : val * 60_000;
      prize = args.slice(1).join(' ').trim() || 'ايجيس Reward';
    }

    const gwId = `GW-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const endsAt = new Date(Date.now() + durationMs).toISOString();
    const record: BotGiveawayRecord = {
      id: gwId,
      guildId: ctx.guildId,
      channelId: ctx.channelId,
      prize,
      winnersCount: 1,
      endsAt,
      participants: [],
      ended: false,
      hostName: ctx.actorName,
    };
    bot.giveaways!.unshift(record);
    appendBotLog(bot, `[Giveaway] Started ${gwId}: "${prize}" (${Math.round(durationMs / 1000)}s)`, saveCb);

    const timer = setTimeout(() => {
      void finishGiveaway(bot, record, ctx.token, saveCb);
    }, Math.min(durationMs, 24 * 3600_000));
    giveawayTimers.set(gwId, timer);

    const unixEnd = Math.floor(Date.parse(endsAt) / 1000);
    return {
      handled: true,
      reply: `🎉 **GIVEAWAY STARTED!**`,
      embed: {
        title: `🎁 ${prize}`,
        description: `Click **🎉 Join Giveaway** below to enter!\nHost: **${ctx.actorName}**\nEnds: <t:${unixEnd}:R>\nGiveaway ID: \`${gwId}\``,
        color: 0xf59e0b,
      },
      components: [
        {
          type: 1,
          components: [
            { type: 2, style: 3, label: '🎉 Join Giveaway (0)', custom_id: `iraq_gw_join_${gwId}` },
          ],
        },
      ],
    };
  }

  if (cmd === 'gend') {
    const targetId = (args[0] || '').toUpperCase();
    const gw =
      bot.giveaways!.find((g) => g.id === targetId && !g.ended) ||
      bot.giveaways!.find((g) => !g.ended);
    if (!gw) return { handled: true, reply: 'No active giveaways found.' };
    const summary = await finishGiveaway(bot, gw, ctx.token, saveCb);
    return { handled: true, reply: summary };
  }

  if (cmd === 'greroll') {
    const gw = bot.giveaways!.find((g) => g.ended && g.participants.length > 0);
    if (!gw) return { handled: true, reply: 'No ended giveaway with participants found.' };
    const pick = gw.participants[Math.floor(Math.random() * gw.participants.length)];
    gw.winners = [pick];
    saveCb();
    return { handled: true, reply: `🎊 **Rerolled Winner for ${gw.prize}:** <@${pick}>!` };
  }

  if (cmd === 'glist') {
    const list = bot.giveaways!.slice(0, 6);
    if (!list.length) return { handled: true, reply: 'No giveaways recorded yet.' };
    return {
      handled: true,
      reply: list
        .map((g) => `• \`${g.id}\` **${g.prize}** — ${g.ended ? 'Ended' : 'Active'} (${g.participants.length} joined)`)
        .join('\n'),
    };
  }

  // INTERACTIVE DISCORD GAMES (XO, BLACKJACK, RPS, GUESS, FAST, SLOTS, WORK, ROB, DICE, FUN)
  if (cmd === 'xo') {
    const gid = crypto.randomBytes(3).toString('hex');
    const game: XOGameState = {
      id: gid,
      playerId: ctx.actorId,
      playerName: ctx.actorName,
      board: Array(9).fill(null),
      finished: false,
    };
    activeXoGames.set(gid, game);
    return {
      handled: true,
      reply: `❌⭕ **Tic-Tac-Toe (XO)** — <@${ctx.actorId}> (X) vs **${bot.name}** (O)`,
      components: buildXoBoardComponents(game),
    };
  }

  if (cmd === 'blackjack') {
    const bet = Math.max(10, Math.min(5000, Number(args[0]) || 50));
    const profile = getOrCreateProfile(bot, ctx.actorId);
    if (profile.coins < bet) {
      return { handled: true, reply: `❌ Insufficient coins (${profile.coins}).` };
    }
    const gid = crypto.randomBytes(3).toString('hex');
    const bj: BlackjackGameState = {
      id: gid,
      playerId: ctx.actorId,
      playerName: ctx.actorName,
      bet,
      playerHand: [drawCard(), drawCard()],
      dealerHand: [drawCard(), drawCard()],
      finished: false,
    };
    activeBjGames.set(gid, bj);
    const pScore = calcBjScore(bj.playerHand);
    return {
      handled: true,
      reply: `🃏 **Blackjack (${bet} Coins)** — <@${ctx.actorId}>\nYour Hand: \`[${bj.playerHand.join(', ')}]\` (**${pScore}**)\nDealer Shows: \`[${bj.dealerHand[0]}, ?]\``,
      components: [
        {
          type: 1,
          components: [
            { type: 2, style: 3, label: '🃏 Hit', custom_id: `iraq_bj_hit_${gid}` },
            { type: 2, style: 1, label: '🛑 Stand', custom_id: `iraq_bj_stand_${gid}` },
          ],
        },
      ],
    };
  }

  if (cmd === 'rps' && !args[0]) {
    return {
      handled: true,
      reply: `✊📄✂️ **Rock Paper Scissors** — Click your move below!`,
      components: [
        {
          type: 1,
          components: [
            { type: 2, style: 1, label: '🪨 Rock', custom_id: 'iraq_rps_rock' },
            { type: 2, style: 1, label: '📄 Paper', custom_id: 'iraq_rps_paper' },
            { type: 2, style: 1, label: '✂️ Scissors', custom_id: 'iraq_rps_scissors' },
          ],
        },
      ],
    };
  }

  if (cmd === 'guess') {
    const chKey = ctx.channelId || bot.id;
    const num = Number(args[0]);
    let state = activeChallenges.get(chKey);
    if (!state || state.kind !== 'guess') {
      const secret = Math.floor(Math.random() * 100) + 1;
      state = {
        kind: 'guess',
        answer: String(secret),
        reward: 90,
        prompt: 'خمنت رقماً بين 1 و 100!',
      };
      activeChallenges.set(chKey, state);
      if (!Number.isFinite(num)) {
        return { handled: true, reply: `🔢 **Guess Game Started!** Try \`${prefix}guess <1-100>\` to win **90 Coins**!` };
      }
    }
    if (!Number.isFinite(num)) {
      return { handled: true, reply: `🔢 Active Guess challenge! Type \`${prefix}guess <1-100>\`.` };
    }
    const target = Number(state.answer);
    if (num === target) {
      activeChallenges.delete(chKey);
      const profile = getOrCreateProfile(bot, ctx.actorId);
      profile.coins += state.reward;
      addXpAndLevel(profile, 35);
      saveCb();
      return {
        handled: true,
        reply: `🎯 **BINGO!** <@${ctx.actorId}> guessed **${target}** and won **+${state.reward} Coins & +35 XP**!`,
      };
    }
    return {
      handled: true,
      reply: num < target ? `⬆️ Higher than **${num}**!` : `⬇️ Lower than **${num}**!`,
    };
  }

  if (cmd === 'fast') {
    const chKey = `${ctx.channelId || bot.id}_fast`;
    const active = activeChallenges.get(chKey);
    if (argText && active?.kind === 'fast') {
      if (argText.toLowerCase() === active.answer.toLowerCase()) {
        activeChallenges.delete(chKey);
        const profile = getOrCreateProfile(bot, ctx.actorId);
        profile.coins += active.reward;
        addXpAndLevel(profile, 25);
        saveCb();
        return {
          handled: true,
          reply: `⚡ **أسرع كتابة!** <@${ctx.actorId}> كتب \`${active.answer}\` وربح **+${active.reward} Coins**!`,
        };
      }
      return { handled: true, reply: `❌ حاول مجدداً! الكلمة المطلوبة: \`${active.answer}\`` };
    }
    const words = ['بغداد', 'ديسكورد', 'ايجيس', 'النخيل', 'دجلة', 'المستقبل', 'تحدي', 'AEGIS', 'WINTER'];
    const word = words[Math.floor(Math.random() * words.length)];
    activeChallenges.set(chKey, { kind: 'fast', answer: word, reward: 65, prompt: word });
    return {
      handled: true,
      reply: '',
      embed: {
        title: '⚡ تحدي أسرع كتابة (65 Coins)',
        description: `أول من يكتب الكلمة التالية يفوز:\n# **${word}**`,
        color: 0xf59e0b,
        footer: { text: `اكتب: اسرع ${word}` },
      },
    };
  }

  if (cmd === 'slots') {
    const bet = Math.max(10, Math.min(2000, Number(args[0]) || 40));
    const profile = getOrCreateProfile(bot, ctx.actorId);
    if (profile.coins < bet) return { handled: true, reply: `❌ Need ${bet} Coins (Balance: ${profile.coins}).` };
    const icons = ['🍒', '💎', '⚡', '🪙', '👑'];
    const r = [0, 1, 2].map(() => icons[Math.floor(Math.random() * icons.length)]);
    const winMult = r[0] === r[1] && r[1] === r[2] ? 5 : r[0] === r[1] || r[1] === r[2] || r[0] === r[2] ? 2 : 0;
    const net = winMult > 0 ? bet * winMult - bet : -bet;
    profile.coins += net;
    addXpAndLevel(profile, winMult > 0 ? 30 : 8);
    saveCb();
    return {
      handled: true,
      reply: `🎰 **[ ${r.join(' | ')} ]**\n${winMult > 0 ? `🎉 Won **+${net} Coins** (x${winMult})!` : `Lost **-${bet} Coins**.`} Balance: **${profile.coins}**`,
    };
  }

  if (cmd === 'work') {
    const profile = getOrCreateProfile(bot, ctx.actorId);
    const earned = Math.floor(Math.random() * 80) + 45;
    profile.coins += earned;
    addXpAndLevel(profile, 20);
    saveCb();
    return {
      handled: true,
      reply: `💼 You worked on ايجيس servers and earned **+${earned} Coins**! Balance: **${profile.coins}**.`,
    };
  }

  if (cmd === 'rob') {
    const target = (ctx.targetUserId || args[0] || '').replace(/[<@!>]/g, '');
    if (!target || target === ctx.actorId) return { handled: true, reply: `Usage: \`${prefix}rob <@user>\`` };
    const thief = getOrCreateProfile(bot, ctx.actorId);
    const victim = getOrCreateProfile(bot, target);
    if (victim.coins < 40) return { handled: true, reply: 'Target has less than 40 Coins.' };
    const success = Math.random() < 0.45;
    if (success) {
      const amt = Math.min(120, Math.floor(victim.coins * 0.25));
      victim.coins -= amt;
      thief.coins += amt;
      saveCb();
      return { handled: true, reply: `🥷 Stole **${amt} Coins** from \`${target}\`!` };
    }
    const fine = Math.min(thief.coins, 40);
    thief.coins -= fine;
    saveCb();
    return { handled: true, reply: `🚓 Caught! Paid **${fine} Coins** fine.` };
  }

  if (cmd === 'dice') {
    const rolled = Math.floor(Math.random() * 6) + 1;
    return { handled: true, reply: `🎲 Rolled **${rolled}**!` };
  }

  if (cmd === '8ball') {
    const replies = ['بالتأكيد نعم ✅', 'بدون شك 💯', 'اسأل مرة أخرى 🔮', 'غالباً لا ❌', 'فرصة ممتازة ⚡'];
    return { handled: true, reply: `🎱 ${replies[Math.floor(Math.random() * replies.length)]}` };
  }

  if (cmd === 'choose') {
    const opts = argText.split(/[|,]/).map((s) => s.trim()).filter(Boolean);
    if (opts.length < 2) return { handled: true, reply: `Usage: \`${prefix}choose option1 | option2\`` };
    return { handled: true, reply: `🎯 I choose: **${opts[Math.floor(Math.random() * opts.length)]}**` };
  }

  if (cmd === 'iq' || cmd === 'rate' || cmd === 'ship') {
    const score = Math.floor(Math.random() * 101);
    return { handled: true, reply: `✨ **${cmd.toUpperCase()} Result:** **${score}%**` };
  }

  if (cmd === 'quote') {
    const quotes = [
      'النجاح لا ينتظر الكسالى — ابدأ الآن.',
      'Code is poetry when hosted cleanly.',
      'Every big community starts with one reliable bot.',
    ];
    return { handled: true, reply: `💬 *"${quotes[Math.floor(Math.random() * quotes.length)]}"*` };
  }

  if (cmd === 'hug' || cmd === 'slap') {
    const target = args[0] || 'everyone';
    return {
      handled: true,
      reply: cmd === 'hug' ? `🤗 **${ctx.actorName}** hugged **${target}**!` : `💥 **${ctx.actorName}** slapped **${target}**!`,
    };
  }

  // SYSTEM, MODERATION, CHANNELS, ROLES & UTILITIES (200+ System Actions)
  if (cmd === 'tax') {
    const raw = Number(args[0]);
    if (!Number.isFinite(raw) || raw <= 0) return { handled: true, reply: `Usage: \`${prefix}tax 10000\`` };
    const withTax = Math.ceil(raw / 0.95);
    return {
      handled: true,
      reply: `💰 **Tax Calculator:** To receive **${raw}**, transfer **${withTax}** (Tax: ${withTax - raw}).`,
    };
  }

  if (cmd === 'calc') {
    const expr = argText.replace(/[^0-9+\-*/().\s]/g, '');
    if (!expr) return { handled: true, reply: `Usage: \`${prefix}calc (25 + 15) * 2\`` };
    try {
      const val = Function(`"use strict"; return (${expr})`)();
      return { handled: true, reply: `🧮 \`${expr}\` = **${String(val)}**` };
    } catch {
      return { handled: true, reply: 'Invalid math expression.' };
    }
  }

  if (cmd === 'color') {
    const hex = (args[0] || crypto.randomBytes(3).toString('hex')).replace('#', '');
    return {
      handled: true,
      reply: `🎨 Color **#${hex.toUpperCase()}**`,
      embed: { title: `#${hex.toUpperCase()}`, color: parseInt(hex.slice(0, 6), 16) || 0x336795 },
    };
  }

  if (cmd === 'timestamp') {
    const ts = Math.floor(Date.now() / 1000);
    return { handled: true, reply: `⏱️ Current Unix Timestamp: \`${ts}\` (<t:${ts}:F>)` };
  }

  if (cmd === 'afk') {
    const reason = argText || 'AFK';
    afkUsers.set(ctx.actorId, { reason, since: Date.now() });
    return { handled: true, reply: `💤 **${ctx.actorName}** is now AFK: *${reason}*` };
  }

  if (cmd === 'warn') {
    const uid = (ctx.targetUserId || args[0] || '').replace(/[<@!>]/g, '');
    const reason = args.slice(1).join(' ') || 'Violation of server rules';
    if (!uid) return { handled: true, reply: `Usage: \`${prefix}warn <@user> [reason]\`` };
    const w: BotWarningRecord = {
      id: `WRN-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      userId: uid,
      reason,
      by: ctx.actorName,
      createdAt: new Date().toISOString(),
    };
    bot.warnings!.unshift(w);
    appendBotLog(bot, `[Mod] Warned ${uid}: ${reason}`, saveCb);
    return { handled: true, reply: `⚠️ Warned <@${uid}> (**${w.id}**): *${reason}*` };
  }

  if (cmd === 'warnings') {
    const uid = (ctx.targetUserId || args[0] || ctx.actorId).replace(/[<@!>]/g, '');
    const list = bot.warnings!.filter((w) => w.userId === uid);
    if (!list.length) return { handled: true, reply: `✅ No warnings found for \`${uid}\`.` };
    return {
      handled: true,
      reply: list.slice(0, 8).map((w) => `• \`${w.id}\` — ${w.reason} (by ${w.by})`).join('\n'),
    };
  }

  if (cmd === 'clearwarns') {
    const uid = (ctx.targetUserId || args[0] || '').replace(/[<@!>]/g, '');
    if (!uid) return { handled: true, reply: `Usage: \`${prefix}clearwarns <@user>\`` };
    bot.warnings = bot.warnings!.filter((w) => w.userId !== uid);
    saveCb();
    return { handled: true, reply: `🧹 Cleared all warnings for \`${uid}\`.` };
  }

  if (cmd === 'lock' || cmd === 'unlock' || cmd === 'hide' || cmd === 'show') {
    const isHide = cmd === 'hide' || cmd === 'show';
    const allow = cmd === 'unlock' || cmd === 'show';
    const bit = isHide ? '1024' : '2048'; // VIEW_CHANNEL (1024) | SEND_MESSAGES (2048)
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId && ctx.channelId) {
      const res = await discordApiFetch(
        `/channels/${ctx.channelId}/permissions/${ctx.guildId}`,
        ctx.token,
        'PUT',
        { type: 0, allow: allow ? bit : '0', deny: allow ? '0' : bit }
      );
      if (!res.ok) {
        return { handled: true, reply: `⚠️ Discord refused \`${cmd}\` (HTTP ${res.status} — verify Manage Channels).` };
      }
    }
    const label = cmd === 'lock' ? '🔒 Channel locked.' : cmd === 'unlock' ? '🔓 Channel unlocked.' : cmd === 'hide' ? '🙈 Channel hidden.' : '👁️ Channel visible.';
    appendBotLog(bot, `[Mod] ${label}`, saveCb);
    return { handled: true, reply: label };
  }

  if (cmd === 'lockall' || cmd === 'unlockall') {
    const allow = cmd === 'unlockall';
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      const chRes = await discordApiFetch(`/guilds/${ctx.guildId}/channels`, ctx.token);
      if (chRes.ok && Array.isArray(chRes.data)) {
        const textChs = chRes.data.filter((c) => (c as { type?: number }).type === 0).slice(0, 25);
        for (const ch of textChs) {
          const cid = (ch as { id: string }).id;
          await discordApiFetch(`/channels/${cid}/permissions/${ctx.guildId}`, ctx.token, 'PUT', {
            type: 0,
            allow: allow ? '2048' : '0',
            deny: allow ? '0' : '2048',
          });
        }
        return {
          handled: true,
          reply: allow
            ? `🔓 Unlocked **${textChs.length}** text channels.`
            : `🔒 Locked **${textChs.length}** text channels.`,
        };
      }
    }
    return { handled: true, reply: allow ? '🔓 All text channels unlocked.' : '🔒 All text channels locked.' };
  }

  if (cmd === 'slowmode') {
    const sec = Math.max(0, Math.min(21600, Number(args[0]) || 0));
    if (ctx.platform === 'discord' && ctx.token && ctx.channelId) {
      await discordApiFetch(`/channels/${ctx.channelId}`, ctx.token, 'PATCH', {
        rate_limit_per_user: sec,
      });
    }
    return { handled: true, reply: `⏱️ Slowmode set to **${sec}s**.` };
  }

  if (cmd === 'nick') {
    const uid = (ctx.targetUserId || args[0] || '').replace(/[<@!>]/g, '');
    const newNick = args.slice(1).join(' ').slice(0, 32);
    if (!uid) return { handled: true, reply: `Usage: \`${prefix}nick <@user> <new name>\`` };
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      const res = await discordApiFetch(`/guilds/${ctx.guildId}/members/${uid}`, ctx.token, 'PATCH', {
        nick: newNick || null,
      });
      return {
        handled: true,
        reply: res.ok ? `✏️ Updated nickname for <@${uid}>.` : `⚠️ Discord HTTP ${res.status}`,
      };
    }
    return { handled: true, reply: `✏️ Nickname updated for \`${uid}\` -> **${newNick || 'Reset'}**.` };
  }

  if (cmd === 'addrole' || cmd === 'removerole') {
    const uid = (ctx.targetUserId || args[0] || '').replace(/[<@!>]/g, '');
    const roleRaw = (ctx.targetRoleId || args.slice(1).join(' ') || '').trim();
    let roleId = roleRaw.replace(/[<@&>]/g, '');
    if (!uid || !roleRaw) return { handled: true, reply: `Usage: \`${prefix}${cmd} <@user> <@role or RoleName>\`` };
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      if (!/^\d{16,22}$/.test(roleId)) {
        const rolesRes = await discordApiFetch(`/guilds/${ctx.guildId}/roles`, ctx.token);
        if (rolesRes.ok && Array.isArray(rolesRes.data)) {
          const match = (rolesRes.data as Array<{ id: string; name: string }>).find(
            (r) => r.name.toLowerCase() === roleRaw.toLowerCase() || r.name.toLowerCase().includes(roleRaw.toLowerCase())
          );
          if (match) roleId = match.id;
        }
      }
      if (!/^\d{16,22}$/.test(roleId)) {
        return { handled: true, reply: `⚠️ Role **${roleRaw}** not found in this server.` };
      }
      const res = await discordApiFetch(
        `/guilds/${ctx.guildId}/members/${uid}/roles/${roleId}`,
        ctx.token,
        cmd === 'addrole' ? 'PUT' : 'DELETE'
      );
      const errDetail =
        res.data && typeof res.data === 'object' && 'message' in res.data
          ? String((res.data as { message?: string }).message)
          : `HTTP ${res.status}`;
      return {
        handled: true,
        reply: res.ok
          ? `${cmd === 'addrole' ? '➕ Added' : '➖ Removed'} role <@&${roleId}> for <@${uid}>.`
          : `⚠️ Discord refused \`${cmd}\`: ${errDetail} (ensure Manage Roles & bot role is higher).`,
      };
    }
    return { handled: true, reply: `✅ Role operation \`${cmd}\` executed.` };
  }

  if (cmd === 'move' || cmd === 'vckick' || cmd === 'vcmute' || cmd === 'vcunmute' || cmd === 'vcdeafen' || cmd === 'vcundeafen') {
    const uid = (ctx.targetUserId || args[0] || '').replace(/[<@!>]/g, '');
    if (!uid) return { handled: true, reply: `Usage: \`${prefix}${cmd} <@user> [voiceChannelId]\`` };
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      const patchBody: Record<string, unknown> = {};
      if (cmd === 'move') patchBody.channel_id = (args[1] || '').replace(/[<#>]/g, '');
      if (cmd === 'vckick') patchBody.channel_id = null;
      if (cmd === 'vcmute') patchBody.mute = true;
      if (cmd === 'vcunmute') patchBody.mute = false;
      if (cmd === 'vcdeafen') patchBody.deaf = true;
      if (cmd === 'vcundeafen') patchBody.deaf = false;
      const res = await discordApiFetch(`/guilds/${ctx.guildId}/members/${uid}`, ctx.token, 'PATCH', patchBody);
      return {
        handled: true,
        reply: res.ok ? `🎙️ Executed \`${cmd}\` on <@${uid}>.` : `⚠️ Discord HTTP ${res.status}`,
      };
    }
    return { handled: true, reply: `🎙️ Voice admin action \`${cmd}\` executed for \`${uid}\`.` };
  }

  if (cmd === 'unban') {
    const uid = (args[0] || '').replace(/[<@!>]/g, '');
    if (!uid) return { handled: true, reply: `Usage: \`${prefix}unban <userId>\`` };
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      const res = await discordApiFetch(`/guilds/${ctx.guildId}/bans/${uid}`, ctx.token, 'DELETE');
      return { handled: true, reply: res.ok ? `🕊️ Unbanned \`${uid}\`.` : `⚠️ Discord HTTP ${res.status}` };
    }
    return { handled: true, reply: `🕊️ Unbanned \`${uid}\`.` };
  }

  if (cmd === 'roles' || cmd === 'channels' || cmd === 'emojis' || cmd === 'boosts' || cmd === 'bots' || cmd === 'humans' || cmd === 'members' || cmd === 'invites' || cmd === 'servericon' || cmd === 'serverbanner') {
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      const [gRes, mRes] = await Promise.all([
        discordApiFetch(`/guilds/${ctx.guildId}?with_counts=true`, ctx.token),
        cmd === 'bots' || cmd === 'humans'
          ? discordApiFetch(`/guilds/${ctx.guildId}/members?limit=500`, ctx.token)
          : Promise.resolve({ ok: false, status: 0, data: null }),
      ]);
      if (gRes.ok && gRes.data && typeof gRes.data === 'object') {
        const g = gRes.data as {
          id: string;
          name: string;
          icon?: string;
          banner?: string;
          roles?: Array<{ id: string }>;
          emojis?: Array<{ id: string }>;
          premium_subscription_count?: number;
          approximate_member_count?: number;
        };
        if (cmd === 'servericon' && g.icon) {
          return {
            handled: true,
            reply: `🖼️ **${g.name}** Icon`,
            embed: { title: g.name, image: { url: `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=512` }, color: 0x336795 },
          };
        }
        if (cmd === 'bots') {
          const members = Array.isArray(mRes.data)
            ? (mRes.data as Array<{ user?: { id?: string; username?: string; bot?: boolean } }>)
            : [];
          const botList = members
            .filter((m) => m.user?.bot && m.user.id)
            .map((m) => ({ id: m.user!.id!, username: m.user!.username || 'Bot' }));
          const iconUrl = g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=256` : undefined;
          const iconDataUri = await fetchImageDataUriSafe(iconUrl);
          const botsCardBuf = renderBotsOverviewCardPng({
            guildName: g.name,
            totalBots: botList.length,
            totalMembers: Number(g.approximate_member_count ?? members.length ?? 0),
            bots: botList,
            iconDataUri,
          });
          return {
            handled: true,
            reply: `🤖 **بوتات السيرفر (${botList.length} بوت من أصل ${g.approximate_member_count ?? members.length ?? 0} عضو):**`,
            fileAttachments: [{ name: 'server-bots.png', buffer: botsCardBuf, mimeType: 'image/png' }],
          };
        }
        return {
          handled: true,
          reply: `📊 **${g.name}** (${cmd}): Members **${g.approximate_member_count ?? 0}** · Roles **${g.roles?.length ?? 0}** · Emojis **${g.emojis?.length ?? 0}** · Boosts **${g.premium_subscription_count ?? 0}**`,
        };
      }
    }
    return { handled: true, reply: `📊 Server info (${cmd}): Connected guilds **${bot.guildsCount}** · Bot **${bot.name}**.` };
  }

  if (cmd === 'serverinfo') {
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      const [gRes, mRes, chRes, rRes] = await Promise.all([
        discordApiFetch(`/guilds/${ctx.guildId}?with_counts=true`, ctx.token),
        discordApiFetch(`/guilds/${ctx.guildId}/members?limit=500`, ctx.token),
        discordApiFetch(`/guilds/${ctx.guildId}/channels`, ctx.token),
        discordApiFetch(`/guilds/${ctx.guildId}/roles`, ctx.token),
      ]);
      if (gRes.ok && gRes.data && typeof gRes.data === 'object') {
        const g = gRes.data as {
          name?: string;
          id?: string;
          icon?: string;
          approximate_member_count?: number;
          approximate_presence_count?: number;
          premium_tier?: number;
          premium_subscription_count?: number;
          owner_id?: string;
        };
        const members = Array.isArray(mRes.data) ? (mRes.data as Array<{ user?: { bot?: boolean } }>) : [];
        const botCount = members.filter((m) => m.user?.bot).length;
        const memberCount = Number(g.approximate_member_count ?? members.length ?? 0);
        const onlineCount = Number(g.approximate_presence_count ?? 0);
        const roleCount = Array.isArray(rRes.data) ? rRes.data.length : 0;
        const channelCount = Array.isArray(chRes.data) ? chRes.data.length : 0;
        const iconUrl = g.icon ? `https://cdn.discordapp.com/icons/${ctx.guildId}/${g.icon}.png?size=256` : undefined;
        const iconDataUri = await fetchImageDataUriSafe(iconUrl);
        const statsCardBuf = renderServerStatsCardPng({
          guildName: g.name || 'Discord Server',
          guildId: g.id || ctx.guildId,
          memberCount,
          onlineCount,
          botCount,
          roleCount,
          channelCount,
          boostTier: Number(g.premium_tier ?? 0),
          boostCount: Number(g.premium_subscription_count ?? 0),
          iconDataUri,
        });
        return {
          handled: true,
          reply: `🖥️ **إحصائيات سيرفر ${g.name}** (ID: \`${g.id}\`) · الأعضاء: **${memberCount}** · البوتات: **${botCount}**`,
          fileAttachments: [{ name: 'server-stats.png', buffer: statsCardBuf, mimeType: 'image/png' }],
        };
      }
    }
    const sandboxStatsBuf = renderServerStatsCardPng({
      guildName: bot.name,
      guildId: bot.id,
      memberCount: 120,
      onlineCount: 44,
      botCount: 6,
      roleCount: 14,
      channelCount: 22,
      boostTier: 2,
      boostCount: 7,
    });
    return {
      handled: true,
      reply: `🖥️ **${bot.name} Server Node** · Region: Baghdad Core · Guilds: ${bot.guildsCount} · Ping: ${bot.pingMs} ms`,
      fileAttachments: [{ name: 'server-stats.png', buffer: sandboxStatsBuf, mimeType: 'image/png' }],
    };
  }

  if (cmd === 'userinfo' || cmd === 'avatar' || cmd === 'banner') {
    const rawId = (ctx.targetUserId || args[0] || ctx.actorId).replace(/[<@!>]/g, '');
    if (ctx.platform === 'discord' && ctx.token && /^\d{16,22}$/.test(rawId)) {
      const [uRes, memRes] = await Promise.all([
        discordApiFetch(`/users/${rawId}`, ctx.token),
        cmd === 'userinfo' && ctx.guildId
          ? discordApiFetch(`/guilds/${ctx.guildId}/members/${rawId}`, ctx.token)
          : Promise.resolve({ ok: false, status: 0, data: null }),
      ]);
      if (uRes.ok && uRes.data && typeof uRes.data === 'object') {
        const u = uRes.data as { id: string; username: string; global_name?: string; avatar?: string; banner?: string };
        const avatarUrl = u.avatar
          ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=256`
          : `https://cdn.discordapp.com/embed/avatars/0.png`;
        if (cmd === 'avatar') {
          return {
            handled: true,
            reply: `🖼️ Avatar for **${u.username}**`,
            embed: { title: u.global_name || u.username, image: { url: avatarUrl }, color: 0x336795 },
          };
        }
        const createdMs = Number(BigInt(u.id) >> 22n) + 1420070400000;
        const ageDays = Math.max(0, Math.floor((Date.now() - createdMs) / 86_400_000));
        const rolesCount =
          memRes.ok && memRes.data && typeof memRes.data === 'object' && Array.isArray((memRes.data as { roles?: string[] }).roles)
            ? (memRes.data as { roles: string[] }).roles.length
            : 0;
        const avatarDataUri = await fetchImageDataUriSafe(avatarUrl);
        const cardBuf = renderUserProfileCardPng({
          username: u.username,
          displayName: u.global_name || u.username,
          userId: u.id,
          createdAtText: new Date(createdMs).toISOString().slice(0, 10),
          accountAgeDays: ageDays,
          rolesCount,
          avatarDataUri,
        });
        return {
          handled: true,
          reply: `👤 **${u.global_name || u.username}** (\`${u.id}\`)`,
          fileAttachments: [{ name: 'user-card.png', buffer: cardBuf, mimeType: 'image/png' }],
        };
      }
    }
    return { handled: true, reply: `👤 **${ctx.actorName}** (ID: \`${rawId}\`) · Bot: ${bot.name}` };
  }

  if (cmd === 'clear') {
    const count = Math.max(1, Math.min(50, Number(args[0]) || 10));
    if (ctx.platform === 'discord' && ctx.token && ctx.channelId) {
      const msgs = await discordApiFetch(`/channels/${ctx.channelId}/messages?limit=${count}`, ctx.token);
      if (msgs.ok && Array.isArray(msgs.data)) {
        const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000 + 60_000;
        const recentIds = msgs.data
          .map((m) => (m && typeof m === 'object' ? (m as { id?: string }).id : undefined))
          .filter((id): id is string => {
            if (!id || !/^\d{16,22}$/.test(id)) return false;
            try {
              const ms = Number((BigInt(id) >> 22n) + 1420070400000n);
              return ms > fourteenDaysAgo;
            } catch {
              return true;
            }
          });
        if (recentIds.length === 1) {
          const delOne = await discordApiFetch(`/channels/${ctx.channelId}/messages/${recentIds[0]}`, ctx.token, 'DELETE');
          if (delOne.ok) {
            appendBotLog(bot, `[Mod] Deleted 1 message`, saveCb);
            return { handled: true, reply: `🧹 Cleared **1** recent message.` };
          }
        } else if (recentIds.length >= 2) {
          const del = await discordApiFetch(
            `/channels/${ctx.channelId}/messages/bulk-delete`,
            ctx.token,
            'POST',
            { messages: recentIds }
          );
          if (del.ok) {
            appendBotLog(bot, `[Mod] Bulk deleted ${recentIds.length} messages`, saveCb);
            return { handled: true, reply: `🧹 Cleared **${recentIds.length}** recent messages.` };
          }
          const errMsg =
            del.data && typeof del.data === 'object' && 'message' in del.data
              ? String((del.data as { message?: string }).message)
              : `HTTP ${del.status}`;
          return { handled: true, reply: `⚠️ Discord refused clear: ${errMsg}` };
        }
        return { handled: true, reply: `ℹ️ No messages under 14 days old found to clear.` };
      }
      const fetchErr =
        msgs.data && typeof msgs.data === 'object' && 'message' in msgs.data
          ? String((msgs.data as { message?: string }).message)
          : `HTTP ${msgs.status}`;
      return { handled: true, reply: `⚠️ Cannot read/clear channel messages: ${fetchErr}` };
    }
    appendBotLog(bot, `[Mod] Purge simulated for ${count} messages`, saveCb);
    return { handled: true, reply: `🧹 Cleared **${count}** messages.` };
  }

  if (cmd === 'kick' || cmd === 'ban' || cmd === 'timeout' || cmd === 'untimeout') {
    if (cmd === 'timeout' && bot.templateId === 'discord-music-hd' && args.length === 0 && !ctx.targetUserId) {
      return executeBotCommand(bot, 'musicmute', ctx, saveCb);
    }
    const uid = (ctx.targetUserId || args[0] || '').replace(/[<@!>]/g, '');
    if (!uid) return { handled: true, reply: `Usage: \`${prefix}${cmd} <@user> [minutes]\`` };
    if (ctx.platform === 'discord' && ctx.token && ctx.guildId && /^\d{16,22}$/.test(uid)) {
      if (cmd === 'kick') {
        const res = await discordApiFetch(`/guilds/${ctx.guildId}/members/${uid}`, ctx.token, 'DELETE');
        const msg = res.data && typeof res.data === 'object' && 'message' in res.data ? String((res.data as { message?: string }).message) : `HTTP ${res.status}`;
        return { handled: true, reply: res.ok ? `👢 Kicked <@${uid}>.` : `⚠️ Discord refused kick: ${msg}` };
      }
      if (cmd === 'ban') {
        const res = await discordApiFetch(`/guilds/${ctx.guildId}/bans/${uid}`, ctx.token, 'PUT', { delete_message_seconds: 0 });
        const msg = res.data && typeof res.data === 'object' && 'message' in res.data ? String((res.data as { message?: string }).message) : `HTTP ${res.status}`;
        return { handled: true, reply: res.ok ? `🔨 Banned <@${uid}>.` : `⚠️ Discord refused ban: ${msg}` };
      }
      const until = cmd === 'untimeout' ? null : new Date(Date.now() + Math.max(1, Number(args[1]) || 10) * 60_000).toISOString();
      const res = await discordApiFetch(`/guilds/${ctx.guildId}/members/${uid}`, ctx.token, 'PATCH', {
        communication_disabled_until: until,
      });
      const msg = res.data && typeof res.data === 'object' && 'message' in res.data ? String((res.data as { message?: string }).message) : `HTTP ${res.status}`;
      return {
        handled: true,
        reply: res.ok ? (until ? `🔇 Timed out <@${uid}>.` : `🔊 Removed timeout for <@${uid}>.`) : `⚠️ Discord refused ${cmd}: ${msg}`,
      };
    }
    return { handled: true, reply: `✅ Action \`${cmd}\` recorded for target \`${uid}\`.` };
  }

  // TICKETS (Private Rooms + Configured Admin Roles + Custom Panel + Audit/Transcript Logs)
  if (cmd === 'panel') {
    const built = buildTicketPanelPayload(bot, argText || undefined);
    return {
      handled: true,
      reply: built.content,
      embed: built.embeds[0] as CommandExecutionResult['embed'],
      components: built.components as CommandExecutionResult['components'],
    };
  }

  if (cmd === 'ticket') {
    const cfg = ensureBotTicketConfig(bot);
    // Optional format "[CategoryLabel]::Reason" when triggered from Select Menu
    const splitCat = argText.includes('::') ? argText.split('::') : null;
    const categoryLabel = splitCat ? splitCat[0].trim() : undefined;
    const reason = (splitCat ? splitCat.slice(1).join('::').trim() : argText) || categoryLabel || 'دعم فني عام / General Support';

    const openForUser = (bot.botTickets || []).filter(
      (t) => (t.openerId === ctx.actorId || t.openedBy === ctx.actorName) && t.status !== 'closed'
    );
    if (openForUser.length >= (cfg.maxOpenPerUser || 2)) {
      return {
        handled: true,
        ephemeral: true,
        reply: `⚠️ لديك بالفعل **${openForUser.length}** تذاكر مفتوحة حالياً (الحد الأقصى: ${cfg.maxOpenPerUser}). أغلق تذكرة قديمة أولاً.`,
      };
    }

    cfg.ticketCounter = (cfg.ticketCounter || 0) + 1;
    const ticketId = generateTicketShortId(cfg.ticketCounter);
    const channelSlug = formatTicketChannelName(cfg.namingPattern, cfg.ticketCounter, ctx.actorName, ticketId);
    let createdChannelId: string | undefined;
    let permError = '';

    if (ctx.platform === 'discord' && ctx.token && ctx.guildId) {
      const overwrites = buildPrivateTicketOverwrites({
        guildId: ctx.guildId,
        openerId: ctx.actorId,
        botId: bot.botId,
        adminRoleIds: cfg.adminRoleIds,
      });

      const chRes = await discordApiFetch(`/guilds/${ctx.guildId}/channels`, ctx.token, 'POST', {
        name: channelSlug,
        type: 0,
        ...(cfg.categoryId && /^\d{15,22}$/.test(cfg.categoryId) ? { parent_id: cfg.categoryId } : {}),
        topic: `Ticket ${ticketId} | Owner: ${ctx.actorName}${categoryLabel ? ` | Dept: ${categoryLabel}` : ''} | ${reason}`.slice(0, 120),
        permission_overwrites: overwrites,
      });
      if (chRes.ok && chRes.data && typeof chRes.data === 'object') {
        createdChannelId = (chRes.data as { id?: string }).id;
        if (createdChannelId) {
          const roleMentions = (cfg.adminRoleIds || []).map((rid) => `<@&${rid}>`).join(' ');
          const welcomeBody = (cfg.welcomeMessage || 'أهلاً بك {user} في تذكرتك الخاصة.')
            .replace(/\{user\}/gi, `<@${ctx.actorId}>`)
            .replace(/\{roles\}/gi, roleMentions || '@Staff')
            .replace(/\{id\}/gi, ticketId);

          await discordApiFetch(`/channels/${createdChannelId}/messages`, ctx.token, 'POST', {
            content: `${/^\d{15,22}$/.test(ctx.actorId) ? `<@${ctx.actorId}>` : ctx.actorName} ${roleMentions}`.trim(),
            embeds: [
              {
                title: (cfg.welcomeTitle || `🎫 ${ticketId}`).slice(0, 240),
                description: welcomeBody.slice(0, 3500),
                color: parseHexColor(cfg.embedColorHex, 0x336795),
                fields: [
                  { name: '🆔 رقم التذكرة', value: `\`${ticketId}\``, inline: true },
                  ...(categoryLabel ? [{ name: '📂 القسم', value: categoryLabel, inline: true }] : []),
                  { name: '📝 السبب', value: reason.slice(0, 300), inline: false },
                ],
                footer: { text: `${bot.name} · قناة سرية لا يراها إلا صاحب التذكرة والإدارة` },
              },
            ],
            components: [
              {
                type: 1,
                components: [
                  { type: 2, style: 3, label: '📌 استلام التذكرة', custom_id: 'iraq_ticket_claim' },
                  { type: 2, style: 2, label: '📄 حفظ Transcript', custom_id: 'iraq_ticket_transcript' },
                  { type: 2, style: 4, label: '🔒 إغلاق وحذف', custom_id: 'iraq_ticket_close' },
                ],
              },
            ],
          });
        }
      } else {
        permError =
          chRes.data && typeof chRes.data === 'object' && 'message' in chRes.data
            ? String((chRes.data as { message?: string }).message)
            : `HTTP ${chRes.status}`;
      }
    }

    if (permError && !createdChannelId) {
      return {
        handled: true,
        ephemeral: true,
        reply: `⚠️ تعذر إنشاء قناة التذكرة الخاصة في دسكورد: ${permError} (تأكد من منح البوت صلاحية Manage Channels و Manage Permissions).`,
      };
    }

    const record: BotTicketRecord = {
      id: ticketId,
      guildId: ctx.guildId,
      channelId: createdChannelId,
      openerId: ctx.actorId,
      openedBy: ctx.actorName,
      categoryLabel,
      reason,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    bot.botTickets!.unshift(record);
    appendBotLog(bot, `[Tickets] Opened private ticket ${ticketId} (${channelSlug}) by ${ctx.actorName}`, saveCb);
    void sendTicketLogEvent({
      bot,
      token: ctx.token,
      eventType: 'open',
      ticket: record,
      actorName: ctx.actorName,
      actorId: ctx.actorId,
    });

    return {
      handled: true,
      ephemeral: true,
      reply: createdChannelId
        ? `🎫 تم فتح تذكرتك الخاصة بنجاح (مخفية عن الأعضاء): <#${createdChannelId}> (**${ticketId}**)`
        : `🎫 تم فتح التذكرة الخاصة **${ticketId}** (${reason}).`,
    };
  }

  if (cmd === 'claim') {
    const openTkt =
      bot.botTickets!.find((t) => ctx.channelId && t.channelId === ctx.channelId && t.status === 'open') ||
      bot.botTickets!.find((t) => t.status === 'open');
    if (!openTkt) return { handled: true, reply: 'لا توجد تذاكر بانتظار الاستلام.' };
    openTkt.status = 'claimed';
    openTkt.claimedBy = ctx.actorName;
    openTkt.claimedById = ctx.actorId;
    saveCb();
    void sendTicketLogEvent({
      bot,
      token: ctx.token,
      eventType: 'claim',
      ticket: openTkt,
      actorName: ctx.actorName,
      actorId: ctx.actorId,
    });
    return {
      handled: true,
      reply: `📌 تم استلام التذكرة **${openTkt.id}** بواسطة الإداري **${ctx.actorName}** (<@${ctx.actorId}>).`,
    };
  }

  if (cmd === 'ttranscript') {
    const target =
      bot.botTickets!.find((t) => ctx.channelId && t.channelId === ctx.channelId) ||
      bot.botTickets!.find((t) => t.status !== 'closed');
    if (!target) return { handled: true, reply: 'لم يتم العثور على تذكرة لحفظ محادثتها.' };
    if (ctx.platform === 'discord' && ctx.token && target.channelId) {
      const { fullText, summary } = await fetchTicketTranscriptText(target.channelId, ctx.token);
      target.transcriptSummary = summary;
      saveCb();
      await sendTicketLogEvent({
        bot,
        token: ctx.token,
        eventType: 'transcript',
        ticket: target,
        actorName: ctx.actorName,
        actorId: ctx.actorId,
        transcriptText: fullText || `Ticket ${target.id} — no messages yet.`,
      });
      return {
        handled: true,
        ephemeral: true,
        reply: `📄 تم حفظ نسخة المحادثة (Transcript) للتذكرة **${target.id}** وإرسالها إلى قناة اللوق.`,
      };
    }
    return { handled: true, reply: `📄 تم تسجيل نسخة المحادثة للتذكرة **${target.id}**.` };
  }

  if (cmd === 'tadd' || cmd === 'tremove') {
    const targetUid = (ctx.targetUserId || args[0] || '').replace(/[<@!>]/g, '');
    if (!targetUid || !/^\d{15,22}$/.test(targetUid)) {
      return { handled: true, reply: `الاستخدام: \`${prefix}${cmd} <@user>\`` };
    }
    if (ctx.platform === 'discord' && ctx.token && ctx.channelId) {
      const res = await discordApiFetch(
        `/channels/${ctx.channelId}/permissions/${targetUid}`,
        ctx.token,
        cmd === 'tadd' ? 'PUT' : 'DELETE',
        cmd === 'tadd' ? { type: 1, allow: '117760', deny: '0' } : undefined
      );
      if (!res.ok) return { handled: true, reply: `⚠️ تعذر تحديث صلاحيات التذكرة (HTTP ${res.status}).` };
    }
    return {
      handled: true,
      reply: cmd === 'tadd' ? `➕ تمت إضافة <@${targetUid}> إلى التذكرة الخاصة.` : `➖ تمت إزالة <@${targetUid}> من التذكرة.`,
    };
  }

  if (cmd === 'trename') {
    const nextName = (argText || 'ticket').toLowerCase().replace(/[^a-z0-9-_]+/g, '-').slice(0, 48);
    if (ctx.platform === 'discord' && ctx.token && ctx.channelId) {
      await discordApiFetch(`/channels/${ctx.channelId}`, ctx.token, 'PATCH', { name: nextName });
    }
    return { handled: true, reply: `✏️ تم تغيير اسم قناة التذكرة إلى **${nextName}**.` };
  }

  if (cmd === 'close') {
    const target =
      bot.botTickets!.find((t) => ctx.channelId && t.channelId === ctx.channelId && t.status !== 'closed') ||
      bot.botTickets!.find((t) => t.status !== 'closed');
    if (!target) return { handled: true, reply: 'لا توجد تذكرة نشطة لإغلاقها.' };

    let fullTranscript = '';
    if (ctx.platform === 'discord' && ctx.token && target.channelId) {
      const tr = await fetchTicketTranscriptText(target.channelId, ctx.token);
      fullTranscript = tr.fullText;
      target.transcriptSummary = tr.summary;
    }

    target.status = 'closed';
    target.closedBy = ctx.actorName;
    target.closedAt = new Date().toISOString();

    void sendTicketLogEvent({
      bot,
      token: ctx.token,
      eventType: 'close',
      ticket: target,
      actorName: ctx.actorName,
      actorId: ctx.actorId,
      transcriptText: fullTranscript,
    });

    const delChannelId = target.channelId;
    const tok = ctx.token;
    if (ctx.platform === 'discord' && tok && delChannelId) {
      setTimeout(() => {
        void discordApiFetch(`/channels/${delChannelId}`, tok, 'DELETE');
      }, 650);
    }
    appendBotLog(bot, `[Tickets] Closed ${target.id} by ${ctx.actorName}`, saveCb);
    return {
      handled: true,
      reply:
        ctx.platform === 'discord' && delChannelId
          ? `🔒 تم إغلاق التذكرة **${target.id}** وحفظ السجل في اللوق بواسطة **${ctx.actorName}**. سيتم حذف القناة خلال ثوانٍ...`
          : `🔒 تم إغلاق التذكرة **${target.id}** وحفظ سجلها بنجاح.`,
    };
  }

  // OPEN AI CHAT & IMAGE GENERATION BOT (discord-ai-pro)
  if (cmd === 'clearai') {
    clearAiMemoryForScope(bot.id, ctx.channelId || ctx.actorId);
    return {
      handled: true,
      reply: '🧹 تم مسح ذاكرة المحادثة في هذه القناة — يمكنك بدء حوار جديد الآن!',
    };
  }

  if (cmd === 'imagine') {
    if (!argText) {
      return {
        handled: true,
        reply: `🎨 اكتب وصف الصورة المطلوبة بعد الأمر، مثال:\n\`${prefix}imagine مدينة بغداد المستقبلية ليلاً بأضواء نيون زرقاء\``,
      };
    }
    const aiCfg = bot.aiConfig || getDefaultBotAiConfig();
    if (!aiCfg.allowImageGen) {
      return { handled: true, reply: '⚠️ تم تعطيل توليد الصور مؤقتاً من لوحة تحكم البوت.' };
    }
    try {
      const img = await generateAiBotImage({ prompt: argText, config: aiCfg });
      appendBotLog(bot, `[AI-Image] Generated image for ${ctx.actorName}: "${argText.slice(0, 45)}"`, saveCb);
      const ext = img.mimeType.includes('jpeg') ? 'jpg' : img.mimeType.includes('webp') ? 'webp' : 'png';
      return {
        handled: true,
        reply: `🎨 **صورة من إبداع ${bot.name}:**\n> ${argText.slice(0, 300)}`,
        fileAttachment: {
          name: `iraq-ai-${crypto.randomBytes(3).toString('hex')}.${ext}`,
          buffer: img.buffer,
          mimeType: img.mimeType,
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Image generation failed';
      appendBotLog(bot, `[AI-Image-Error] ${msg}`, saveCb);
      return {
        handled: true,
        reply: `⚠️ تعذر توليد الصورة بالذكاء الاصطناعي: ${msg}`,
      };
    }
  }

  if (cmd === 'ai') {
    if (!argText) {
      return { handled: true, reply: `🤖 اكتب رسالتك أو سؤالك بعد \`${prefix}ai\`, أو منشني مباشرة في المحادثة!` };
    }
    const aiCfg = bot.aiConfig || getDefaultBotAiConfig();
    const imgCheck = aiCfg.allowImageGen ? looksLikeImageGenerationRequest(argText) : { isImage: false, prompt: argText };
    if (imgCheck.isImage && imgCheck.prompt) {
      try {
        const img = await generateAiBotImage({ prompt: imgCheck.prompt, config: aiCfg });
        const ext = img.mimeType.includes('jpeg') ? 'jpg' : 'png';
        return {
          handled: true,
          reply: `🎨 **تم تصميم الصورة لـ <@${ctx.actorId}>:**`,
          fileAttachment: {
            name: `iraq-ai-${crypto.randomBytes(3).toString('hex')}.${ext}`,
            buffer: img.buffer,
            mimeType: img.mimeType,
          },
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Image generation failed';
        return { handled: true, reply: `⚠️ تعذر توليد الصورة: ${msg}` };
      }
    }
    try {
      const reply = await generateAiBotChatReply({
        botId: bot.id,
        botName: bot.name,
        scopeKey: ctx.channelId || ctx.actorId,
        actorName: ctx.actorName,
        prompt: argText,
        config: aiCfg,
      });
      appendBotLog(bot, `[AI-Chat] Replied to ${ctx.actorName} (${reply.length} chars)`, saveCb);
      return { handled: true, reply };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI generation failed';
      appendBotLog(bot, `[AI-Chat-Error] ${msg}`, saveCb);
      return { handled: true, reply: `⚠️ تعذر استجابة الذكاء الاصطناعي: ${msg}` };
    }
  }

  // SHOP & ECONOMY
  if (cmd === 'shop') {
    const list = bot.shopProducts!;
    if (!list.length) return { handled: true, reply: `Storefront is empty.` };
    const lines = list.map((p) => `• **${p.name}** — \`${p.price} Coins\` (Stock: ${p.stock})`);
    return { handled: true, reply: `🛒 **${bot.name} Storefront**\n${lines.join('\n')}` };
  }

  if (cmd === 'additem') {
    const price = Number(args[0]);
    const itemName = args.slice(1).join(' ').trim();
    if (!Number.isFinite(price) || price <= 0 || !itemName) {
      return { handled: true, reply: `Usage: \`${prefix}additem <price> <item name>\`` };
    }
    const item: BotShopProduct = {
      id: `prod_${crypto.randomBytes(3).toString('hex')}`,
      name: itemName.slice(0, 40),
      price: Math.round(price),
      stock: 15,
      deliveryPayload: `IRAQ-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    };
    bot.shopProducts!.push(item);
    saveCb();
    return { handled: true, reply: `✅ Added **${item.name}** for **${item.price} Coins**.` };
  }

  if (cmd === 'buy') {
    const q = argText.toLowerCase();
    if (!q) return { handled: true, reply: `Usage: \`${prefix}buy <item name>\`` };
    const product = bot.shopProducts!.find(
      (p) => p.name.toLowerCase().includes(q) || p.id.toLowerCase() === q
    );
    if (!product || product.stock <= 0) return { handled: true, reply: '❌ Product not found or out of stock.' };
    const profile = getOrCreateProfile(bot, ctx.actorId);
    if (profile.coins < product.price) {
      return { handled: true, reply: `❌ Insufficient coins (${profile.coins}/${product.price}).` };
    }
    profile.coins -= product.price;
    product.stock -= 1;
    appendBotLog(bot, `[Shop] ${ctx.actorName} bought ${product.name}`, saveCb);
    return {
      handled: true,
      reply: `✅ Purchased **${product.name}**!\nKey: \`${product.deliveryPayload}\`\nBalance: **${profile.coins} Coins**`,
    };
  }

  if (cmd === 'balance' || cmd === 'rank') {
    const profile = getOrCreateProfile(bot, ctx.actorId);
    saveCb();
    return {
      handled: true,
      reply: `💳 **${ctx.actorName}** — Balance: **${profile.coins} Coins** | Level: **${profile.level}** (${profile.xp} XP)`,
    };
  }

  if (cmd === 'daily') {
    const profile = getOrCreateProfile(bot, ctx.actorId);
    const now = Date.now();
    const last = profile.lastDailyAt ? Date.parse(profile.lastDailyAt) : 0;
    if (last && now - last < 24 * 60 * 60 * 1000) {
      const hrs = Math.ceil((24 * 60 * 60 * 1000 - (now - last)) / 3600_000);
      return { handled: true, reply: `⏳ Daily already claimed. Try again in ~${hrs}h.` };
    }
    profile.coins += 250;
    profile.lastDailyAt = new Date(now).toISOString();
    const leveled = addXpAndLevel(profile, 35);
    saveCb();
    return {
      handled: true,
      reply: `🎁 Claimed **+250 Coins** & **+35 XP**!${leveled ? ` 🎉 Level Up -> **Lv.${profile.level}**!` : ''} Balance: **${profile.coins}**.`,
    };
  }

  if (cmd === 'transfer') {
    const target = (ctx.targetUserId || args[0] || '').replace(/[<@!>]/g, '');
    const amount = Math.round(Number(args[1]));
    if (!target || !Number.isFinite(amount) || amount <= 0) {
      return { handled: true, reply: `Usage: \`${prefix}tr <userId> <amount>\`` };
    }
    const sender = getOrCreateProfile(bot, ctx.actorId);
    if (sender.coins < amount) return { handled: true, reply: `❌ Insufficient coins (${sender.coins}).` };
    const receiver = getOrCreateProfile(bot, target);
    sender.coins -= amount;
    receiver.coins += amount;
    saveCb();
    return {
      handled: true,
      reply: `💸 Transferred **${amount} Coins** to \`${target}\`. Balance: **${sender.coins}**.`,
    };
  }

  if (cmd === 'leaderboard') {
    const entries = Object.entries(bot.gameProfiles!)
      .sort((a, b) => b[1].xp - a[1].xp)
      .slice(0, 8);
    if (!entries.length) return { handled: true, reply: `No players yet. Run \`${prefix}d\` or \`${prefix}xo\`!` };
    const rows = entries.map(([uid, p], i) => `${i + 1}. \`${uid}\` — Lv.${p.level} (${p.xp} XP · ${p.coins} Coins)`);
    return { handled: true, reply: `🏆 **Leaderboard**\n${rows.join('\n')}` };
  }

  if (cmd === 'coinflip') {
    const side = (args[0] || 'heads').toLowerCase();
    const bet = Math.max(10, Math.min(5000, Number(args[1]) || 50));
    const profile = getOrCreateProfile(bot, ctx.actorId);
    if (profile.coins < bet) return { handled: true, reply: `❌ Insufficient coins (${profile.coins}).` };
    const outcome = Math.random() < 0.5 ? 'heads' : 'tails';
    const won = side === outcome;
    profile.coins += won ? bet : -bet;
    addXpAndLevel(profile, won ? 20 : 5);
    saveCb();
    return {
      handled: true,
      reply: `🪙 Landed on **${outcome}**! ${won ? `Won **+${bet} Coins**!` : `Lost **-${bet} Coins**.`} Balance: **${profile.coins}**.`,
    };
  }

  if (cmd === 'roulette') {
    const pick = (args[0] || 'red').toLowerCase();
    const bet = Math.max(10, Math.min(5000, Number(args[1]) || 50));
    const profile = getOrCreateProfile(bot, ctx.actorId);
    if (profile.coins < bet) return { handled: true, reply: `❌ Insufficient coins (${profile.coins}).` };
    const roll = Math.floor(Math.random() * 37);
    const color = roll === 0 ? 'green' : roll % 2 === 0 ? 'black' : 'red';
    const won = pick === color;
    const payout = won ? (color === 'green' ? bet * 10 : bet) : -bet;
    profile.coins += payout;
    addXpAndLevel(profile, won ? 30 : 8);
    saveCb();
    return {
      handled: true,
      reply: `🎰 Wheel landed on **${roll} (${color})**! ${won ? `Won **+${payout} Coins**!` : `Lost **-${bet} Coins**.`} Balance: **${profile.coins}**.`,
    };
  }

  if (cmd === 'rps') {
    const pick = (args[0] || 'rock').toLowerCase();
    const valid = ['rock', 'paper', 'scissors'];
    if (!valid.includes(pick)) return { handled: true, reply: `Choose \`rock\`, \`paper\`, or \`scissors\`.` };
    const botPick = valid[Math.floor(Math.random() * 3)];
    const win =
      (pick === 'rock' && botPick === 'scissors') ||
      (pick === 'paper' && botPick === 'rock') ||
      (pick === 'scissors' && botPick === 'paper');
    const profile = getOrCreateProfile(bot, ctx.actorId);
    if (win) {
      profile.coins += 35;
      addXpAndLevel(profile, 15);
    }
    saveCb();
    return {
      handled: true,
      reply: `✊ Bot chose **${botPick}** — ${pick === botPick ? 'Draw!' : win ? 'You Win (+35 Coins)!' : 'Bot Wins!'}`,
    };
  }

  if (cmd === 'trivia' || cmd === 'quiz') {
    const chKey = `${ctx.channelId || bot.id}_quiz`;
    const active = activeChallenges.get(chKey);
    if (argText && active?.kind === 'quiz') {
      if (normalizeArabicForCompare(argText) === normalizeArabicForCompare(active.answer)) {
        activeChallenges.delete(chKey);
        const profile = getOrCreateProfile(bot, ctx.actorId);
        profile.coins += active.reward;
        addXpAndLevel(profile, 30);
        saveCb();
        return {
          handled: true,
          reply: `🎯 إجابة صحيحة! **${ctx.actorName}** (<@${ctx.actorId}>) ربح **+${active.reward} Coins & +30 XP**!`,
        };
      }
      return { handled: true, reply: `❌ إجابة غير مطابقة — حاول مرة أخرى في سؤال: *${active.prompt}*` };
    }
    const qs = [
      { q: 'ما هي عاصمة العراق؟', a: 'بغداد' },
      { q: 'ما هو أكبر كوكب في المجموعة الشمسية؟', a: 'المشتري' },
      { q: 'كم عدد ألوان قوس قزح؟', a: '7' },
      { q: 'ما هي أطول سورة في القرآن الكريم؟', a: 'البقرة' },
      { q: 'في أي سنة تم إطلاق Discord لأول مرة؟', a: '2015' },
      { q: 'ما اسم النهرين العظيمين في العراق؟', a: 'دجلة والفرات' },
      { q: 'ما هو المنفذ الافتراضي لبروتوكول HTTPS؟', a: '443' },
      { q: 'كم دقيقة في اليوم الكامل (24 ساعة)؟', a: '1440' },
      { q: 'ما هي اللغة الأساسية لبرمجة مابات روبلوكس؟', a: 'Luau' },
    ];
    const item = qs[Math.floor(Math.random() * qs.length)];
    activeChallenges.set(chKey, { kind: 'quiz', answer: item.a, reward: 80, prompt: item.q });
    return {
      handled: true,
      reply: `🧠 **سؤال ثقافي (الجائزة 80 Coins):**\n> **${item.q}**\nأجب باستخدام \`${prefix}quiz <إجابتك>\` · *(تلميح: ||${item.a}||)*`,
    };
  }

  if (cmd === 'kut') {
    const kuts = [
      'لو انحذفت كل تطبيقات جوالك وبقي تطبيق واحد فقط، أي تطبيق تختار ولماذا؟',
      'أكثر لحظة تضحك كل ما تتذكرها مع أصدقائك في الدسكورد؟',
      'لو ربحت 10,000$ اليوم بشرط تصرفها خلال ساعة، شنو أول شي تشتريه؟',
      'شنو أغرب عادة تسويها لما تلعب أو تسهر على الجوال؟',
      'شخصية أو لعبة من طفولتك تتمنى ترجع تلعبها بنفس الحماس؟',
      'لو صار تقدر تتعلم أي مهارة أو لغة برمجة بثانية واحدة، شنو تختار؟',
      'أفضل أكلة عراقية أو عربية ما تمل منها أبداً؟',
      'تفضل تعيش بمدينة هادئة على البحر لو بمدينة تقنية سريعة ما تنام؟',
      'شنو أفضل سيرفر أو مجتمع تعرفت بيه على ناس رهيبين؟',
      'لو فتحت ستوديو ألعاب خاص بيك، شنو اسم أول لعبة تصممها؟',
    ];
    const picked = kuts[Math.floor(Math.random() * kuts.length)];
    const profile = getOrCreateProfile(bot, ctx.actorId);
    addXpAndLevel(profile, 10);
    saveCb();
    return {
      handled: true,
      embed: {
        title: '🗣️ فقرة كَت تويت (Kut / Cut)',
        description: `**${picked}**`,
        color: 0x336795,
        footer: { text: `طرحها ${ctx.actorName} · شاركوا آراءكم بالشات!` },
      },
      reply: '',
    };
  }

  if (cmd === 'math') {
    const chKey = `${ctx.channelId || bot.id}_math`;
    const active = activeChallenges.get(chKey);
    if (args[0] && active?.kind === 'math') {
      if (args[0].trim() === active.answer) {
        activeChallenges.delete(chKey);
        const profile = getOrCreateProfile(bot, ctx.actorId);
        profile.coins += active.reward;
        addXpAndLevel(profile, 25);
        saveCb();
        return {
          handled: true,
          reply: `🧮 **أسرع حاسبة!** <@${ctx.actorId}> حل المسألة (\`${active.answer}\`) وربح **+${active.reward} Coins**!`,
        };
      }
      return { handled: true, reply: `❌ خطأ! المعادلة ما زالت: \`${active.prompt}\`` };
    }
    const a = Math.floor(Math.random() * 45) + 12;
    const b = Math.floor(Math.random() * 35) + 8;
    const ops = ['+', '-', '*'] as const;
    const op = ops[Math.floor(Math.random() * ops.length)];
    const ans = op === '+' ? a + b : op === '-' ? a - b : (a % 15) * (b % 12);
    const expr = op === '*' ? `${a % 15} × ${b % 12}` : `${a} ${op} ${b}`;
    activeChallenges.set(chKey, { kind: 'math', answer: String(ans), reward: 70, prompt: expr });
    return {
      handled: true,
      reply: `🧮 **تحدي الحساب السريع (70 Coins):**\nاحسب: **\`${expr} = ?\`**\nاكتب \`${prefix}math <الناتج>\``,
    };
  }

  if (cmd === 'tod') {
    const wyrs = [
      'لو خيروك بين مليون دولار اليوم أو يرجع لك يوم واحد من أجمل أيام طفولتك، أيهم تختار؟',
      'لو خيروك تعيش سنة بدون إنترنت أو سنة بدون ما تطلع من البيت، شنو تختار؟',
      'لو خيروك تعرف المستقبل أو تقدر تعدّل خطأ واحد في الماضي، أيهم تختار؟',
      'لو خيروك تسافر لكل دول العالم مجاناً أو تمتلك بيت أحلامك فوراً، شنو تختار؟',
    ];
    const truths = [
      'صراحة: شنو أكثر شي ندمت إنك ضيعت وقتك عليه؟',
      'صراحة: كم ساعة باليوم تقضيها على دسكورد فعلياً؟',
      'صراحة: شنو الموقف اللي خلاك تضحك بوقت غلط جداً؟',
    ];
    const dares = [
      'جرأة: غيّر اسمك المستعار بالسيرفر إلى "ملك الـ Ping" لمدة 15 دقيقة!',
      'جرأة: اكتب جملة ترحيب فخمة بدون استخدام أي حروف نقطة!',
      'جرأة: أعطِ أفضل نصيحة لأول شخص يكتب بعدك بالشات!',
    ];
    const isWyr = rawCmd === 'wyr' || rawCmd === 'لوخيروك' || rawCmd === 'لو_خيروك' || rawCmd === 'خيروك';
    const useDare = !isWyr && (rawCmd === 'جرأة' || rawCmd === 'جراه' || rawCmd === 'تحدي' || Math.random() < 0.5);
    const list = isWyr ? wyrs : useDare ? dares : truths;
    const picked = list[Math.floor(Math.random() * list.length)];
    return {
      handled: true,
      reply: '',
      embed: {
        title: isWyr ? '⚖️ لعبة لو خيروك' : useDare ? '🔥 تحدي جرأة' : '🎭 سؤال صراحة',
        description: `<@${ctx.actorId}> — **${picked}**`,
        color: isWyr ? 0x10b981 : useDare ? 0xef4444 : 0x6366f1,
        footer: { text: `اكتب: ${isWyr ? 'لو خيروك' : useDare ? 'جراه' : 'صراحه'} للّعب مجدداً` },
      },
    };
  }

  if (cmd === 'scramble') {
    const chKey = `${ctx.channelId || bot.id}_scramble`;
    const active = activeChallenges.get(chKey);
    if (argText && active?.kind === 'scramble') {
      if (argText.toLowerCase() === active.answer.toLowerCase()) {
        activeChallenges.delete(chKey);
        const profile = getOrCreateProfile(bot, ctx.actorId);
        profile.coins += active.reward;
        addXpAndLevel(profile, 30);
        saveCb();
        return {
          handled: true,
          reply: `🔤 **عبقري الكلمات!** <@${ctx.actorId}> رتب \`${active.answer}\` وربح **+${active.reward} Coins**!`,
        };
      }
      return { handled: true, reply: `❌ حاول مجدداً! الحروف المبعثرة: \`${active.prompt}\`` };
    }
    const words = ['بغداد', 'البصرة', 'السينما', 'البرمجة', 'المستقبل', 'DISCORD', 'IRAQCLOUD'];
    const target = words[Math.floor(Math.random() * words.length)];
    const shuffled = target.split('').sort(() => Math.random() - 0.5).join(' ');
    activeChallenges.set(chKey, { kind: 'scramble', answer: target, reward: 75, prompt: shuffled });
    return {
      handled: true,
      reply: '',
      embed: {
        title: '🔤 لعبة فكّك ورتّب الكلمة (75 Coins)',
        description: `رتّب الحروف التالية:\n# \`${shuffled}\``,
        color: 0x06b6d4,
        footer: { text: 'أرسل الحل عبر: فكك <الكلمة>' },
      },
    };
  }

  // OWNER QUESTS & BADGES BOT (discord-quests-owner)
  if (cmd === 'badge') {
    const rawId = (ctx.targetUserId || args[0] || ctx.actorId).replace(/[<@!>]/g, '');
    if (ctx.platform === 'discord' && ctx.token && /^\d{16,22}$/.test(rawId)) {
      const uRes = await discordApiFetch(`/users/${rawId}`, ctx.token);
      if (uRes.ok && uRes.data && typeof uRes.data === 'object') {
        const u = uRes.data as {
          id: string;
          username: string;
          global_name?: string;
          avatar?: string;
          public_flags?: number;
        };
        const badges = decodeDiscordFlags(Number(u.public_flags ?? 0)).filter((b) => b.unlocked);
        const avatarUrl = u.avatar
          ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=256`
          : undefined;
        return {
          handled: true,
          reply: '',
          embed: {
            title: `🏅 شارات Discord — ${u.global_name || u.username}`,
            description:
              badges.length > 0
                ? badges.map((b) => `${b.emoji} **${b.nameAr}**`).join('\n')
                : 'ℹ️ لا تظهر شارات عامة مسجلة في `public_flags` لهذا الحساب.',
            color: 0x8b5cf6,
            ...(avatarUrl ? { thumbnail: { url: avatarUrl } } : {}),
            footer: { text: `User ID: ${u.id} · Flags: ${u.public_flags ?? 0}` },
          },
        };
      }
    }
    return {
      handled: true,
      reply: `🏅 استخدم \`${prefix}badge <@user>\` داخل سيرفر Discord لعرض شارات الحساب الحقيقية.`,
    };
  }

  if (cmd === 'quests') {
    const completedCount = bot.questConfig?.completedLogs?.length || 0;
    const autoOn = bot.questConfig?.notifyOnDrop !== false;
    const explicitTok = typeof ctx.slashOptions?.token === 'string' ? ctx.slashOptions.token.trim() : '';
    const userTok =
      explicitTok ||
      discordActorQuestTokens.get(`${bot.id}:${ctx.actorId}`) ||
      questActorTokenHooks?.resolveForActor(bot, ctx.actorId) ||
      questMonitorTokenResolver?.(bot) ||
      null;

    let liveLines: string[] = [];
    if (userTok) {
      try {
        const fetched = await fetchDiscordQuests(userTok);
        const active = fetched.quests.filter((q) => !q.completed);
        liveLines = active.slice(0, 8).map((q, idx) => {
          const mins = Math.max(1, Math.round(q.targetSeconds / 60));
          const pct = q.targetSeconds > 0 ? Math.min(100, Math.round((q.currentSeconds / q.targetSeconds) * 100)) : 0;
          const badge = q.supported ? '✅' : '🔒';
          return `\`[${idx + 1}]\` ${badge} **${q.questName}** — 🎁 ${q.rewardName || q.gameTitle} (${mins}m · ${pct}%)`;
        });
      } catch {
        // fallback cleanly if token check fails
      }
    }
    return {
      handled: true,
      reply: '',
      embed: {
        title: `🎯 نظام مهام كويستات دسكورد — ${bot.name}`,
        description: [
          `🤖 **حالة المراقب التلقائي 24/7:** ${autoOn ? '🟢 مفعّل (يرسل فور نزول الكويست)' : '⏸️ متوقف'}`,
          bot.questConfig?.questDropChannelId
            ? `📢 **روم تنبيهات نزول الكويستات:** <#${bot.questConfig.questDropChannelId}>`
            : '⚠️ لم يتم تعيين روم تنبيهات الكويستات بعد.',
          bot.questConfig?.questCompleteChannelId
            ? `🎉 **روم إشعارات إكمال المهام:** <#${bot.questConfig.questCompleteChannelId}>`
            : '⚠️ لم يتم تعيين روم إشعارات إكمال المهام بعد.',
          `✅ **إجمالي المهام المكتملة:** **${completedCount}**`,
          liveLines.length > 0
            ? `\n**🔥 الكويستات النشطة حالياً (${liveLines.length}):**\n${liveLines.join('\n')}\n\n⚡ لتشغيل الإكمال مباشرة داخل السيرفر استخدم:\n\`/completequest quest:1\``
            : '\nℹ️ استخدم `/completequest token:YOUR_USER_TOKEN` لعرض وإكمال مهام حسابك بسرية تامة.',
        ]
          .filter(Boolean)
          .join('\n'),
        color: 0x336795,
      },
    };
  }

  if (cmd === 'completequest') {
    const actorRunKey = `discord:${ctx.actorId}`;
    const rawOptToken =
      typeof ctx.slashOptions?.token === 'string' ? ctx.slashOptions.token.trim() : '';
    const prefixTokenArg = args.find((a) => a.length > 40 && a.includes('.')) || '';
    const providedToken = rawOptToken || prefixTokenArg;

    const cleanActorToken =
      providedToken ||
      discordActorQuestTokens.get(`${bot.id}:${ctx.actorId}`) ||
      questActorTokenHooks?.resolveForActor(bot, ctx.actorId) ||
      '';

    if (!cleanActorToken) {
      return {
        handled: true,
        reply: '',
        embed: {
          title: '🔑 مطلوب توكن حسابك لتنفيذ الكويست',
          description: [
            'لتنفيذ مهمة كويست من داخل السيرفر، مرّر توكن حسابك في خيار **`token`** ضمن أمر السلاش:',
            '```/completequest quest:1 token:YOUR_DISCORD_USER_TOKEN```',
            '🔒 **الأمان والخصوصية:** أمر `/completequest` يظهر **لك فقط (Ephemeral)** ولن يرى أي عضو آخر توكنك أبداً، وسيتم تذكره لطلباتك التالية.',
          ].join('\n'),
          color: 0xf59e0b,
        },
      };
    }

    const rawQuestQuery =
      typeof ctx.slashOptions?.quest === 'string'
        ? ctx.slashOptions.quest.trim()
        : args.filter((a) => a !== prefixTokenArg && a !== 'ultra-safe' && a !== 'balanced-safe').join(' ').trim();
    const rawSpeed =
      ctx.slashOptions?.speed === 'ultra-safe' || args.includes('ultra-safe')
        ? 'ultra-safe'
        : 'balanced-safe';
    const speedMode: QuestSpeedMode = rawSpeed;

    try {
      const normalizedTok = cleanActorToken.replace(/^(Bot|Bearer)\s+/i, '').trim();
      const fetched = await fetchDiscordQuests(normalizedTok);

      // Remember valid token privately for this actor on this bot
      discordActorQuestTokens.set(`${bot.id}:${ctx.actorId}`, normalizedTok);
      questActorTokenHooks?.saveForActor?.(bot, ctx.actorId, normalizedTok, fetched.account);

      const incomplete = fetched.quests.filter((q) => !q.completed);
      if (incomplete.length === 0) {
        return {
          handled: true,
          reply: '',
          embed: {
            title: '🏆 جميع مهامك مكتملة!',
            description: `لا توجد مهام كويست غير مكتملة حالياً لحساب **@${fetched.account.username}**.`,
            color: 0x10b981,
          },
        };
      }

      let selected = incomplete.find((q) => q.supported);
      if (rawQuestQuery) {
        const asNum = Number(rawQuestQuery);
        if (Number.isInteger(asNum) && asNum >= 1 && asNum <= incomplete.length) {
          selected = incomplete[asNum - 1];
        } else {
          const needle = rawQuestQuery.toLowerCase();
          const matched = incomplete.find(
            (q) =>
              q.id === rawQuestQuery ||
              q.questName.toLowerCase().includes(needle) ||
              q.gameTitle.toLowerCase().includes(needle)
          );
          if (!matched) {
            const listPreview = incomplete
              .slice(0, 5)
              .map((q, i) => `\`[${i + 1}]\` **${q.questName}**`)
              .join('\n');
            return {
              handled: true,
              reply: '',
              embed: {
                title: '🔍 لم يتم العثور على المهمة المطلوبة',
                description: `لم نجد مهمة تطابق \`${rawQuestQuery}\`.\n\n**المهام المتاحة حالياً:**\n${listPreview}\n\nاستخدم مثلاً: \`/completequest quest:1\``,
                color: 0xf59e0b,
              },
            };
          }
          selected = matched;
        }
      }

      if (!selected) {
        return {
          handled: true,
          reply: 'ℹ️ لا توجد مهام مدعومة للإكمال التلقائي حالياً على هذا الحساب.',
        };
      }
      if (!selected.supported) {
        return {
          handled: true,
          reply: `⚠️ المهمة **${selected.questName}** (${selected.taskType}) غير مدعومة للإكمال التلقائي حالياً. اختر مهمة أخرى من \`/quests\`.`,
        };
      }

      const targetQuest = selected;
      const run = await startSafeQuestRun({
        userId: actorRunKey,
        savedTokenId: `discord_${fetched.account.id}`,
        rawToken: normalizedTok,
        accountTag: fetched.account.username,
        quest: targetQuest,
        speedMode,
        onCompleted: () => {
          const reward = targetQuest.rewardName || targetQuest.gameTitle;
          const completionPayload = {
            questId: targetQuest.id,
            title: targetQuest.questName,
            questName: targetQuest.questName,
            gameTitle: targetQuest.gameTitle,
            publisher: targetQuest.publisher,
            reward,
            rewards: targetQuest.rewards,
            taskType: targetQuest.taskType,
            targetSeconds: targetQuest.targetSeconds,
            currentSeconds: targetQuest.targetSeconds,
            tasks: targetQuest.tasks,
            enrolledAt: targetQuest.enrolledAt,
            expiresAt: targetQuest.expiresAt,
            thumbnailUrl: targetQuest.thumbnailUrl,
            bannerUrl: targetQuest.bannerUrl,
            userId: ctx.actorId || fetched.account.id,
            userTag: fetched.account.username || ctx.actorName,
            fallbackChannelId: ctx.channelId,
          };
          if (questActorTokenHooks?.announceCompletion) {
            void questActorTokenHooks.announceCompletion(bot, completionPayload);
          } else if (ctx.platform === 'discord' && ctx.token) {
            const dest = bot.questConfig?.questCompleteChannelId || ctx.channelId;
            if (dest) {
              const solveCount =
                (bot.questConfig?.completedLogs || []).filter(
                  (l) => l.userId === completionPayload.userId || l.userTag === completionPayload.userTag
                ).length + 1;
              void sendDiscordPayload(dest, ctx.token, {
                handled: true,
                reply: '',
                embeds: buildQuestCompleteEmbeds(completionPayload, bot, solveCount),
              });
            }
          }
        },
      });

      const remainingSec = Math.max(0, run.targetSeconds - run.currentSeconds);
      const remainingMin = Math.max(1, Math.ceil(remainingSec / 60));
      const announceRoomText = bot.questConfig?.questCompleteChannelId
        ? `<#${bot.questConfig.questCompleteChannelId}>`
        : ctx.channelId
          ? `<#${ctx.channelId}>`
          : 'روم الإنجازات';

      appendBotLog(
        bot,
        `[Slash:/completequest] Started "${targetQuest.questName}" for @${fetched.account.username} (Discord actor ${ctx.actorId})`,
        saveCb
      );

      return {
        handled: true,
        reply: '',
        embed: {
          title: '🚀 بدأ إكمال مهمة الكويست بأمان!',
          description: [
            `👤 **الحساب:** \`@${fetched.account.username}\``,
            `🎯 **المهمة:** **${targetQuest.questName}**`,
            `🎁 **الجائزة:** ${targetQuest.rewardName || targetQuest.gameTitle}`,
            `⚙️ **النوع والوضع:** \`${targetQuest.taskType}\` · ${speedMode === 'ultra-safe' ? 'الأمان الأقصى 1x' : 'آمن متوازن'}`,
            `⏱️ **المدة المتبقية المتوقعة:** ~${remainingMin} دقيقة (${run.currentSeconds}/${run.targetSeconds} ثانية)`,
            `📢 عند الانتهاء تلقائياً سيرسل البوت إشعار الإكمال في ${announceRoomText} مع منشن لك.`,
            `⏹️ للإيقاف في أي وقت استخدم: \`/queststop\``,
          ].join('\n'),
          color: 0x10b981,
          footer: { text: `Run ID: ${run.id} · ${bot.name}` },
        },
      };
    } catch (err) {
      return {
        handled: true,
        reply: `❌ تعذر تشغيل المهمة: ${err instanceof Error ? err.message : 'تأكد من صحة التوكن وحاول مرة أخرى.'}`,
      };
    }
  }

  if (cmd === 'queststop') {
    const actorRunKey = `discord:${ctx.actorId}`;
    const running = listQuestRunsForUser(actorRunKey).find((r) => r.state === 'running');
    if (!running) {
      return {
        handled: true,
        reply: 'ℹ️ لا توجد أي مهمة كويست قيد التشغيل لك حالياً.',
      };
    }
    const stopped = stopQuestRunForUser(actorRunKey, running.id);
    return {
      handled: true,
      reply: stopped
        ? `⏹️ تم إيقاف مهمة **${stopped.questName}** بأمان عند تقدم (${stopped.currentSeconds}/${stopped.targetSeconds} ثانية).`
        : '⚠️ تعذر العثور على المهمة لإيقافها.',
    };
  }

  if (cmd === 'questnotify') {
    const title =
      (typeof ctx.slashOptions?.title === 'string' ? ctx.slashOptions.title.trim() : '') ||
      argText ||
      'New Discord Quest Available';
    const targetCh = bot.questConfig?.questDropChannelId || ctx.channelId;
    if (ctx.platform === 'discord' && ctx.token && targetCh) {
      const embed = buildQuestDropEmbed(
        {
          title,
          questName: title,
          gameTitle: title,
          publisher: 'Discord',
          reward: 'Discord Quest Reward / Orbs',
          rewards: ['Discord Quest Reward / Orbs'],
          taskType: 'WATCH_VIDEO',
          targetSeconds: 180,
          thumbnailUrl: bot.avatarUrl,
        },
        bot
      );
      await sendDiscordPayload(targetCh, ctx.token, {
        handled: true,
        reply: '',
        embed,
      });
      return { handled: true, reply: `📢 تم إرسال تنبيه نزول الكويست إلى <#${targetCh}>.` };
    }
    return { handled: true, reply: `📢 تنبيه كويست: **${title}**` };
  }

  if (cmd === 'questpanel') {
    const slashCh =
      typeof ctx.slashOptions?.channel === 'string' ? ctx.slashOptions.channel.trim() : '';
    const argCh = (args[0] || '').replace(/[<#>]/g, '').trim();
    const targetCh =
      (/^\d{17,20}$/.test(slashCh) ? slashCh : '') ||
      (/^\d{17,20}$/.test(argCh) ? argCh : '') ||
      ctx.channelId ||
      '';
    if (ctx.platform === 'discord' && ctx.token && targetCh) {
      const sent = await sendQuestSuitePanelInternal(bot, targetCh, ctx.token, saveCb);
      if (sent.ok) {
        appendBotLog(bot, `[CMD:questpanel] Sent suite panel to #${targetCh} by ${ctx.actorName}`, saveCb);
        return {
          handled: true,
          ephemeral: true,
          reply: `✅ تم إرسال لوحة الكويستات الشاملة بنجاح إلى <#${targetCh}>!`,
        };
      }
      return {
        handled: true,
        ephemeral: true,
        reply: `❌ تعذر إرسال اللوحة إلى <#${targetCh}>: ${sent.error || 'تأكد من صلاحيات البوت (إرسال رسائل وروابط مضمّنة).'}`,
      };
    }
    return buildQuestSuitePanelPayload(bot);
  }

  if (cmd === 'menu') {
    return {
      handled: true,
      reply: `✨ **${bot.name} Menu**\nUse \`/shop\`, \`/order <details>\`, \`/daily\`, \`/status\``,
    };
  }

  if (cmd === 'order') {
    const details = argText || 'New Store Order';
    const orderId = `ORD-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    bot.botTickets!.unshift({
      id: orderId,
      openedBy: ctx.actorName,
      reason: details,
      status: 'open',
      createdAt: new Date().toISOString(),
    });
    appendBotLog(bot, `[Order] ${orderId} from ${ctx.actorName}: ${details}`, saveCb);
    return { handled: true, reply: `📦 Order **${orderId}** received! Details: *${details}*` };
  }

  // AUTO-LINE CONFIGURATION (discord-maker-owner) -> PNG Divider Line
  if (cmd === 'autoline' && bot.templateId === 'discord-maker-owner') {
    ensureBotStatefulDefaults(bot);
    const al = bot.autoLineConfig!;
    const action = (typeof ctx.slashOptions?.action === 'string' ? ctx.slashOptions.action : args[0] || 'status').toLowerCase();
    const chId = (
      ctx.targetChannelId ||
      (typeof ctx.slashOptions?.channel === 'string' ? ctx.slashOptions.channel : '') ||
      ctx.channelId ||
      ''
    ).replace(/[<#>]/g, '');
    const optText = typeof ctx.slashOptions?.text === 'string' ? ctx.slashOptions.text.trim() : '';
    const optImg = typeof ctx.slashOptions?.image === 'string' ? ctx.slashOptions.image.trim() : '';
    const optStyle = typeof ctx.slashOptions?.style === 'string' ? ctx.slashOptions.style.trim().toLowerCase() : '';
    const optColor = typeof ctx.slashOptions?.color === 'string' ? ctx.slashOptions.color.trim() : '';
    const validStyles = ['neon', 'silk', 'gold', 'double', 'wave'] as const;

    if (optStyle && (validStyles as readonly string[]).includes(optStyle)) {
      al.lineStyle = optStyle as (typeof validStyles)[number];
    }
    if (optColor && /^#?[0-9a-f]{3,6}$/i.test(optColor)) {
      al.lineColorHex = optColor.startsWith('#') ? optColor : `#${optColor}`;
    }

    if (action === 'on' || action === 'enable') {
      al.enabled = true;
      if (chId && /^\d{15,22}$/.test(chId) && !al.channelIds.includes(chId)) al.channelIds.push(chId);
      if (optText) al.lineText = optText;
      if (optImg && /^https?:\/\//i.test(optImg)) al.lineImageUrl = optImg;
      al.updatedAt = new Date().toISOString();
      appendBotLog(bot, `[AutoLine] Enabled PNG divider (${al.lineStyle || 'neon'}) on ${al.channelIds.length} channel(s).`, saveCb);
      const previewBuf = renderAutoLineDividerPng({
        style: al.lineStyle || 'neon',
        primaryHex: al.lineColorHex || '#38bdf8',
        text: al.lineText,
      });
      return {
        handled: true,
        reply: `✅ **تم تفعيل الخط التلقائي المصور (${al.lineStyle || 'neon'})!**\n📌 الرومات المفعّلة: ${al.channelIds.length ? al.channelIds.map((c) => `<#${c}>`).join(' ') : 'أضف روماً عبر `/autoline action:addchannel`'}`,
        fileAttachments: [{ name: 'line.png', buffer: previewBuf, mimeType: 'image/png' }],
      };
    }
    if (action === 'off' || action === 'disable') {
      al.enabled = false;
      al.updatedAt = new Date().toISOString();
      saveCb();
      return { handled: true, reply: '⏸️ تم إيقاف الخط التلقائي.' };
    }
    if (action === 'addchannel') {
      if (!chId || !/^\d{15,22}$/.test(chId)) return { handled: true, reply: '⚠️ حدد الروم المطلوب.' };
      if (!al.channelIds.includes(chId)) al.channelIds.push(chId);
      al.enabled = true;
      al.updatedAt = new Date().toISOString();
      saveCb();
      return { handled: true, reply: `✅ تم تفعيل الخط التلقائي المصور في <#${chId}>.` };
    }
    if (action === 'removechannel') {
      al.channelIds = al.channelIds.filter((c) => c !== chId);
      al.updatedAt = new Date().toISOString();
      saveCb();
      return { handled: true, reply: `🗑️ تمت إزالة <#${chId}> من الخط التلقائي.` };
    }
    if (action === 'set') {
      if (optText) al.lineText = optText;
      if (optImg && /^https?:\/\//i.test(optImg)) al.lineImageUrl = optImg;
      else if (args[1] && /^https?:\/\//i.test(args[1])) al.lineImageUrl = args[1];
      else if (args[1] && (validStyles as readonly string[]).includes(args[1].toLowerCase())) {
        al.lineStyle = args[1].toLowerCase() as (typeof validStyles)[number];
      }
      al.updatedAt = new Date().toISOString();
      saveCb();
      const previewBuf = renderAutoLineDividerPng({
        style: al.lineStyle || 'neon',
        primaryHex: al.lineColorHex || '#38bdf8',
        text: al.lineText,
      });
      return {
        handled: true,
        reply: `✏️ تم تحديث صورة الخط التلقائي!\nالنمط: \`${al.lineStyle || 'neon'}\` | اللون: \`${al.lineColorHex || '#38bdf8'}\``,
        fileAttachments: [{ name: 'line.png', buffer: previewBuf, mimeType: 'image/png' }],
      };
    }
    const previewBuf = renderAutoLineDividerPng({
      style: al.lineStyle || 'neon',
      primaryHex: al.lineColorHex || '#38bdf8',
      text: al.lineText,
    });
    return {
      handled: true,
      reply: [
        `✨ **حالة الخط التلقائي المصور (${bot.name})**`,
        `• الحالة: ${al.enabled ? '🟢 مفعّل' : '⏸️ متوقف'} · النمط: \`${al.lineStyle || 'neon'}\` · اللون: \`${al.lineColorHex || '#38bdf8'}\``,
        `• الرومات: ${al.channelIds.length ? al.channelIds.map((c) => `<#${c}>`).join(', ') : 'لا يوجد'}`,
        al.lineImageUrl ? `• صورة مخصصة: ${al.lineImageUrl}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      fileAttachments: [{ name: 'line.png', buffer: previewBuf, mimeType: 'image/png' }],
    };
  }

  // OWNER MOVIE STREAMER BOT (discord-movie-owner)
  if (bot.templateId === 'discord-movie-owner') {
    ensureBotStatefulDefaults(bot);
    const mv = bot.movieState!;

    if (cmd === 'movie') {
      const q = (typeof ctx.slashOptions?.query === 'string' ? ctx.slashOptions.query : argText).trim();
      if (!q) {
        return {
          handled: true,
          reply: `🎬 استخدم \`/movie <اسم الفيلم>\` للبحث عن أي فيلم مع بوستره وتشغيله مباشرة!`,
        };
      }
      const movies = await searchRealMovies(q, ctx.actorName);
      if (movies.length === 0) {
        return {
          handled: true,
          reply: `⚠️ لم نجد نتائج مطابقة لـ **${q}**. جرب اسماً آخر بالإنجليزية أو ألصق رابط MP4 مباشر.`,
        };
      }
      const cacheKey = crypto.randomBytes(4).toString('hex');
      movieSearchCache.set(cacheKey, movies);
      if (movieSearchCache.size > 60) {
        const firstKey = movieSearchCache.keys().next().value;
        if (firstKey) movieSearchCache.delete(firstKey);
      }

      if (!mv.nowPlaying || !mv.isPlaying) {
        const voiceInfo = await startMoviePlaybackInVoiceAndState(
          bot,
          movies[0],
          { actorId: ctx.actorId, guildId: ctx.guildId, voiceChannelId: ctx.voiceChannelId },
          saveCb
        );
        const voiceStatus = voiceInfo.voiceOk && voiceInfo.voiceChannelId
          ? `🎙️ **بث صوت الفويس:** <#${voiceInfo.voiceChannelId}> (يعمل الآن)`
          : `⚠️ **صوت الفويس:** ${voiceInfo.voiceError || 'ادخل قناة صوتية ليصعد البوت معك'}`;
        const player = buildMovieDiscordPlayerPayload(bot, {
          voiceStatus,
          notice:
            movies.length > 1
              ? `🎬 بدأ تشغيل **${movies[0].title}** تلقائياً! يمكنك اختيار نسخة أو فيلم آخر من القائمة بالأسفل.`
              : `🎬 تم تشغيل الفيلم مباشرة!`,
        });
        if (movies.length > 1) {
          player.components = [
            ...(player.components || []),
            {
              type: 1,
              components: [
                {
                  type: 3,
                  custom_id: `iraq_movie_pick_${cacheKey}`,
                  placeholder: '🍿 تبديل لفيلم أو نسخة أخرى من نتائج البحث...',
                  options: movies.slice(0, 10).map((m, idx) => ({
                    label: `${idx + 1}. ${m.title}`.slice(0, 95),
                    value: String(idx),
                    description: `${m.source === 'archive' || m.source === 'custom' ? 'فلم كامل' : 'معاينة HD'} · ${m.year} (${formatMovieDuration(m.durationSec)})`.slice(0, 95),
                  })),
                },
              ],
            },
          ];
        }
        return player;
      }

      if (movies.length === 1) {
        mv.queue.push(movies[0]);
        saveCb();
        return buildMovieDiscordPlayerPayload(bot, {
          notice: `➕ تمت إضافة **${movies[0].title}** إلى قائمة السينما (#${mv.queue.length})`,
        });
      }

      const top = movies[0];
      return {
        handled: true,
        reply: '',
        embed: {
          title: `🍿 نتائج البحث عن: ${q}`,
          description: [
            `اختر الفيلم المطلوب من القائمة بالأسفل لتشغيله فوراً في السينما والصوت:`,
            '',
            ...movies
              .slice(0, 6)
              .map(
                (m, i) =>
                  `**${i + 1}. ${m.title}** (${m.year}) — ${m.source === 'archive' || m.source === 'custom' ? '🎞️ فلم كامل' : '🎬 معاينة HD'} · ⏱️ ${formatMovieDuration(m.durationSec)}`
              ),
          ].join('\n'),
          color: 0xe11d48,
          ...(top.posterUrl ? { thumbnail: { url: top.posterUrl } } : {}),
          footer: { text: `اختر من القائمة المنسدلة بالأسفل · ${bot.name}` },
        },
        components: [
          {
            type: 1,
            components: [
              {
                type: 3,
                custom_id: `iraq_movie_pick_${cacheKey}`,
                placeholder: '🎬 اختر الفيلم للتشغيل والمشاهدة...',
                options: movies.slice(0, 10).map((m, idx) => ({
                  label: `${idx + 1}. ${m.title}`.slice(0, 95),
                  value: String(idx),
                  description: `${m.source === 'archive' || m.source === 'custom' ? 'فلم كامل' : 'معاينة HD'} · ${m.year} (${formatMovieDuration(m.durationSec)})`.slice(0, 95),
                })),
              },
            ],
          },
        ],
      };
    }

    if (cmd === 'movielist') {
      return buildMovieDiscordPlayerPayload(bot);
    }

    if (cmd === 'movievol') {
      const rawLevel =
        typeof ctx.slashOptions?.level === 'number'
          ? ctx.slashOptions.level
          : Number(args[0]);
      if (!Number.isFinite(rawLevel)) {
        return { handled: true, reply: `🔊 مستوى الصوت الحالي: **${mv.volume}%**. استخدم \`/movievol 90\`` };
      }
      mv.volume = Math.max(0, Math.min(150, Math.round(rawLevel)));
      mv.updatedAt = new Date().toISOString();
      setVoiceVolume(bot.id, mv.volume);
      saveCb();
      return buildMovieDiscordPlayerPayload(bot, { notice: `🔊 تم ضبط صوت الفيلم على **${mv.volume}%**` });
    }

    if (cmd === 'moviepause') {
      mv.isPaused = true;
      mv.updatedAt = new Date().toISOString();
      pauseBotVoice(bot.id);
      saveCb();
      return buildMovieDiscordPlayerPayload(bot, { notice: '⏸️ تم إيقاف الفيلم مؤقتاً' });
    }

    if (cmd === 'movieresume') {
      mv.isPaused = false;
      mv.isPlaying = Boolean(mv.nowPlaying);
      mv.updatedAt = new Date().toISOString();
      resumeBotVoice(bot.id);
      saveCb();
      return buildMovieDiscordPlayerPayload(bot, { notice: '▶️ تم استئناف عرض الفيلم' });
    }

    if (cmd === 'movieskip') {
      const next = mv.queue.shift() || null;
      if (!next) {
        mv.nowPlaying = null;
        mv.isPlaying = false;
        stopBotVoicePlayback(bot.id);
        saveCb();
        return buildMovieDiscordPlayerPayload(bot, { notice: '⏭️ انتهت قائمة الأفلام.' });
      }
      await startMoviePlaybackInVoiceAndState(bot, next, { actorId: ctx.actorId, guildId: ctx.guildId }, saveCb);
      return buildMovieDiscordPlayerPayload(bot, { notice: `⏭️ جاري عرض الفيلم التالي: **${next.title}**` });
    }

    if (cmd === 'moviestop') {
      mv.nowPlaying = null;
      mv.queue = [];
      mv.isPlaying = false;
      mv.isPaused = false;
      mv.updatedAt = new Date().toISOString();
      stopBotVoicePlayback(bot.id);
      saveCb();
      return buildMovieDiscordPlayerPayload(bot, { notice: '⏹️ تم إيقاف السينما وتفريغ قائمة الأفلام.' });
    }
  }

  // OWNER SERVER BRANDING PACK DESIGNER BOT (discord-designer-owner) — 100% WATERMARK-FREE
  if (bot.templateId === 'discord-designer-owner') {
    if (cmd === 'designcolors') {
      const catFilter = (
        typeof ctx.slashOptions?.category === 'string' ? ctx.slashOptions.category : argText
      )
        .trim()
        .toLowerCase();
      const filtered = catFilter
        ? BRANDING_PACK_COLORS.filter(
            (c) =>
              c.category.toLowerCase().includes(catFilter) ||
              c.nameAr.includes(catFilter) ||
              c.nameEn.toLowerCase().includes(catFilter)
          )
        : BRANDING_PACK_COLORS;
      const sample = filtered
        .slice(0, 32)
        .map((c) => `• **${c.nameAr}** (${c.nameEn}) — \`${c.primaryHex}\``)
        .join('\n');
      return {
        handled: true,
        reply: '',
        embed: {
          title: `🎨 ألوان استوديو التصميم بدون حقوق (${BRANDING_PACK_COLORS.length} لوناً + Hex)`,
          description: `${sample}\n\n✨ يمكنك أيضاً تمرير أي كود لون مخصص مثل \`#ff3366\` مباشرة في أمر \`/designpack\`.`,
          color: 0x8c3154,
        },
      };
    }

    if (cmd === 'designpack' || cmd === 'pack') {
      const serverName = (
        typeof ctx.slashOptions?.name === 'string'
          ? ctx.slashOptions.name
          : args[0] || 'Over Store'
      ).trim();
      const colorInput = (
        typeof ctx.slashOptions?.color === 'string'
          ? ctx.slashOptions.color
          : args[1] || 'عنابي'
      ).trim();
      const serverType = (
        typeof ctx.slashOptions?.type === 'string'
          ? ctx.slashOptions.type
          : args.slice(2).join(' ') || 'سيرفر متجر'
      ).trim();
      const secondaryHex =
        typeof ctx.slashOptions?.secondary_color === 'string'
          ? ctx.slashOptions.secondary_color.trim()
          : undefined;
      const styleVal = (
        typeof ctx.slashOptions?.style === 'string'
          ? ctx.slashOptions.style.trim()
          : 'silk'
      ) as BrandingPackStyle;
      const rawTemplate =
        typeof ctx.slashOptions?.template === 'string' ? ctx.slashOptions.template.trim() : 'classic-store';
      const tplMeta = resolveTemplateCatalogItem(rawTemplate);
      const templateId: BrandingTemplateId = tplMeta.id;
      const rawIcon =
        typeof ctx.slashOptions?.icon === 'string' ? ctx.slashOptions.icon.trim() : tplMeta.defaultIcon;
      const iconSet = resolveIconCatalogItem(rawIcon).id;

      const colorMeta = resolveDesignColor(colorInput);
      const customPalette = {
        ...(secondaryHex ? { secondaryHex } : {}),
        gradientStyle: styleVal,
      };
      const sheetBuf = renderBrandingSheetPng({
        serverName,
        serverType,
        colorInput,
        templateId,
        iconSet,
        customPalette,
      });
      const avatarBuf = renderBrandingAvatarPng({
        serverName,
        serverType,
        colorInput,
        templateId,
        iconSet,
        customPalette,
      });

      appendBotLog(
        bot,
        `[Designer] Generated watermark-free pack "${serverName}" (${colorMeta.nameAr} ${colorMeta.primaryHex})`,
        saveCb
      );

      const mentionLine = /^\d{15,22}$/.test(ctx.actorId) ? `<@${ctx.actorId}>` : `**${ctx.actorName}**`;
      return {
        handled: true,
        reply: [
          mentionLine,
          `الاسم: ${serverName}`,
          `اللون: ${colorMeta.nameAr}${secondaryHex ? ` + ${secondaryHex}` : ''}`,
          `نوع السيرفر: ${serverType}`,
        ].join('\n'),
        fileAttachments: [
          { name: 'branding-pack-sheet.png', buffer: sheetBuf, mimeType: 'image/png' },
          { name: 'server-avatar.png', buffer: avatarBuf, mimeType: 'image/png' },
        ],
      };
    }
  }

  // Fallback to full System Command Engine (295+ commands) for discord-system-pro & discord-maker-owner
  if (bot.templateId === 'discord-system-pro' || bot.templateId === 'discord-maker-owner') {
    const curHandle = activeRunners.get(bot.id);
    const sysRes = await executeExtendedSystemCommand({
      bot,
      cmd,
      args,
      argText,
      prefix,
      platform: ctx.platform,
      actorId: ctx.actorId,
      actorName: ctx.actorName,
      guildId: ctx.guildId,
      channelId: ctx.channelId,
      messageId: ctx.messageId,
      token: ctx.token,
      targetUserId: ctx.targetUserId,
      targetRoleId: ctx.targetRoleId,
      targetChannelId: ctx.targetChannelId,
      getVoiceChannelForUser: (gid, uId) =>
        curHandle?.kind === 'discord' ? curHandle.registry.guildVoiceStates.get(gid)?.get(uId) : undefined,
      saveCb,
      appendLog: (line) => appendBotLog(bot, line, saveCb),
      apiFetch: discordApiFetch,
    });
    if (sysRes) {
      return sysRes as CommandExecutionResult;
    }
  }

  return { handled: false, reply: '' };
}

function syncGuildMetaToBot(bot: StoredBot, registry: DiscordGatewayRegistry) {
  const list: BotVoiceGuild[] = [];
  for (const meta of registry.guildVoiceMeta.values()) {
    list.push({
      guildId: meta.guildId,
      guildName: meta.guildName,
      iconUrl: meta.iconUrl,
      memberCount: meta.memberCount,
      voiceChannels: [...meta.voiceChannels],
      textChannels: [...(meta.textChannels || [])],
    });
  }
  bot.liveGuilds = list;
  bot.guildsCount = list.length;
}

function connectDiscordGateway(
  bot: StoredBot,
  token: string,
  saveCb: () => void,
  intentTier: 0 | 1 | 2 = 0
) {
  stopBotRunner(bot.id);

  let wsRef: WebSocket | null = null;
  const registry: DiscordGatewayRegistry = {
    guildVoiceStates: new Map(),
    guildVoiceMeta: new Map(),
    guildMembersCache: new Map(),
    voiceAdapters: new Map(),
    sendGatewayPayload: (payload: unknown) => {
      if (wsRef && wsRef.readyState === WebSocket.OPEN) {
        wsRef.send(JSON.stringify(payload));
      }
    },
  };

  const nowStart = Date.now();
  const handle: ActiveDiscordHandle = {
    kind: 'discord',
    ws: null,
    heartbeatTimer: null,
    reconnectTimer: null,
    stopped: false,
    lastHeartbeatSent: nowStart,
    lastAckAt: nowStart,
    awaitingAck: false,
    connectingSince: nowStart,
    reconnectAttempts: 0,
    lastSeq: null,
    registry,
    intentTier,
    token,
  };
  activeRunners.set(bot.id, handle);

  const openSocket = (preferResume: boolean) => {
    if (handle.stopped || bot.status !== 'running') return;
    if (handle.reconnectTimer) {
      clearTimeout(handle.reconnectTimer);
      handle.reconnectTimer = null;
    }
    if (handle.heartbeatTimer) {
      clearInterval(handle.heartbeatTimer);
      handle.heartbeatTimer = null;
    }

    const baseGateway =
      preferResume && handle.resumeGatewayUrl
        ? handle.resumeGatewayUrl.replace(/\/$/, '')
        : 'wss://gateway.discord.gg';
    const gatewayUrl = `${baseGateway}/?v=10&encoding=json`;

    handle.connectingSince = Date.now();
    handle.awaitingAck = false;
    const ws = new WebSocket(gatewayUrl);
    wsRef = ws;
    handle.ws = ws;

    const scheduleReconnect = (allowResume: boolean, delayOverrideMs?: number) => {
      if (handle.stopped || bot.status !== 'running') return;
      if (handle.reconnectTimer) return;
      const backoffSteps = [1500, 4000, 8000, 15000, 30000];
      const idx = Math.min(handle.reconnectAttempts, backoffSteps.length - 1);
      const delayMs = delayOverrideMs ?? backoffSteps[idx];
      handle.reconnectAttempts += 1;
      handle.reconnectTimer = setTimeout(() => {
        handle.reconnectTimer = null;
        if (!handle.stopped && bot.status === 'running') {
          openSocket(allowResume);
        }
      }, delayMs);
    };

    ws.addEventListener('message', async (ev) => {
      if (handle.stopped || wsRef !== ws) return;
      let pkt: { op: number; d?: unknown; s?: number | null; t?: string | null };
      try {
        pkt = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (typeof pkt.s === 'number') {
        handle.lastSeq = pkt.s;
      }

      if (pkt.op === 1) {
        if (ws.readyState === WebSocket.OPEN) {
          handle.lastHeartbeatSent = Date.now();
          ws.send(JSON.stringify({ op: 1, d: handle.lastSeq }));
        }
        return;
      }

      if (pkt.op === 7) {
        appendBotLog(bot, `[Discord-Gateway] Rebalance requested (OP 7); resuming 24/7 session...`, saveCb);
        try {
          ws.close(4000, 'Discord OP 7 Reconnect');
        } catch {
          // ignore
        }
        return;
      }

      if (pkt.op === 9) {
        const resumable = Boolean(pkt.d);
        if (!resumable) {
          handle.sessionId = undefined;
          handle.resumeGatewayUrl = undefined;
          handle.lastSeq = null;
        }
        appendBotLog(
          bot,
          resumable
            ? `[Discord-Gateway] Invalid Session (resumable); restoring gateway session...`
            : `[Discord-Gateway] Invalid Session; performing fresh Identify...`,
          saveCb
        );
        try {
          ws.close(4000, 'Discord OP 9 Invalid Session');
        } catch {
          // ignore
        }
        return;
      }

      if (pkt.op === 10) {
        const hello = pkt.d as { heartbeat_interval?: number };
        const interval = Math.max(10_000, hello?.heartbeat_interval || 41_250);
        if (handle.heartbeatTimer) clearInterval(handle.heartbeatTimer);
        handle.lastAckAt = Date.now();
        handle.awaitingAck = false;

        const sendHeartbeat = () => {
          if (handle.stopped || wsRef !== ws || ws.readyState !== WebSocket.OPEN) return;
          if (handle.awaitingAck) {
            appendBotLog(bot, `[Discord-Gateway] Missed heartbeat ACK (zombie socket); reconnecting cleanly...`, saveCb);
            try {
              ws.close(4000, 'Heartbeat ACK timeout');
            } catch {
              // ignore
            }
            return;
          }
          handle.awaitingAck = true;
          handle.lastHeartbeatSent = Date.now();
          ws.send(JSON.stringify({ op: 1, d: handle.lastSeq }));
        };

        handle.heartbeatTimer = setInterval(sendHeartbeat, interval);
        setTimeout(sendHeartbeat, Math.min(2500, Math.max(500, Math.round(interval * Math.random() * 0.25))));

        if (preferResume && handle.sessionId && handle.lastSeq !== null) {
          ws.send(
            JSON.stringify({
              op: 6,
              d: {
                token,
                session_id: handle.sessionId,
                seq: handle.lastSeq,
              },
            })
          );
          return;
        }

        // Tier 0: Guilds (1) + GuildMembers (2) + GuildVoiceStates (128) + GuildMessages (512) + DirectMessages (4096) + MessageContent (32768)
        // Tier 1: drop GuildMembers (2)
        // Tier 2: drop MessageContent (32768) as well
        const intents =
          handle.intentTier === 0
            ? 1 | 2 | 128 | 512 | 4096 | 32768
            : handle.intentTier === 1
              ? 1 | 128 | 512 | 4096 | 32768
              : 1 | 128 | 512 | 4096;

        ws.send(
          JSON.stringify({
            op: 2,
            d: {
              token,
              intents,
              properties: { os: 'linux', browser: 'AEGISCloud', device: 'AEGISCloud' },
              presence: {
                activities: [{ name: bot.activityText || 'ايجيس', type: 2 }],
                status: 'online',
                afk: false,
              },
            },
          })
        );
      } else if (pkt.op === 11) {
        handle.awaitingAck = false;
        handle.lastAckAt = Date.now();
        bot.pingMs = Math.max(8, Date.now() - handle.lastHeartbeatSent);
        bot.lastHeartbeatAt = new Date().toISOString();
        saveCb();
      } else if (pkt.op === 0 && pkt.t === 'RESUMED') {
        handle.reconnectAttempts = 0;
        handle.lastAckAt = Date.now();
        bot.status = 'running';
        bot.connectionMode = 'live';
        bot.lastHeartbeatAt = new Date().toISOString();
        appendBotLog(bot, `[Discord-Gateway] Session resumed cleanly (24/7 uninterrupted).`, saveCb);
      } else if (pkt.op === 0 && pkt.t === 'READY') {
        const ready = pkt.d as {
          session_id?: string;
          resume_gateway_url?: string;
          user?: { id?: string; username?: string; avatar?: string };
          guilds?: unknown[];
        };
        if (ready.session_id) handle.sessionId = ready.session_id;
        if (ready.resume_gateway_url) handle.resumeGatewayUrl = ready.resume_gateway_url;
        handle.reconnectAttempts = 0;
        handle.lastAckAt = Date.now();
        bot.status = 'running';
        bot.connectionMode = 'live';
        bot.botId = ready.user?.id || bot.botId;
        bot.botUsername = ready.user?.username || bot.botUsername;
        if (ready.user?.id && ready.user?.avatar) {
          bot.avatarUrl = `https://cdn.discordapp.com/avatars/${ready.user.id}/${ready.user.avatar}.png?size=256`;
        }
        if (Array.isArray(ready.guilds)) {
          bot.guildsCount = ready.guilds.length;
        }
        bot.lastHeartbeatAt = new Date().toISOString();
        appendBotLog(
          bot,
          `[Discord-Gateway] Connected live as @${bot.botUsername || bot.name} (Voice + Slash + ${SYSTEM_TOTAL_COMMANDS_COUNT}+ Commands).`,
          saveCb
        );
        registerDiscordSlashCommands(bot, token).then((ok) => {
          if (ok) {
            appendBotLog(bot, `[Slash] Registered ${bot.templateId} slash command suite.`, saveCb);
          }
        });
        if (bot.templateId === 'discord-music-hd' && bot.musicState?.presenceEnabled && bot.musicState?.isPlaying && bot.musicState?.nowPlaying) {
          void syncAllMusicPresencesForBot(bot, token, saveCb);
        }
      } else if (pkt.op === 0 && pkt.t === 'GUILD_CREATE') {
      const g = pkt.d as {
        id?: string;
        name?: string;
        icon?: string | null;
        member_count?: number;
        channels?: Array<{ id: string; name: string; type: number; parent_id?: string | null; position?: number }>;
        voice_states?: Array<{ user_id: string; channel_id?: string | null }>;
        members?: Array<{ user?: { id?: string; bot?: boolean } }>;
      };
      if (g.id) {
        const vcs = (g.channels || [])
          .filter((c) => c.type === 2 || c.type === 13)
          .sort((a, b) => (a.position || 0) - (b.position || 0))
          .map((c) => ({ id: c.id, name: c.name }));
        const tcs = (g.channels || [])
          .filter((c) => c.type === 0 || c.type === 5)
          .sort((a, b) => (a.position || 0) - (b.position || 0))
          .map((c) => ({ id: c.id, name: c.name, parentId: c.parent_id || null }));
        const categories = (g.channels || [])
          .filter((c) => c.type === 4)
          .sort((a, b) => (a.position || 0) - (b.position || 0))
          .map((c) => ({ id: c.id, name: c.name }));
        const prev = registry.guildVoiceMeta.get(g.id);
        registry.guildVoiceMeta.set(g.id, {
          guildId: g.id,
          guildName: g.name || prev?.guildName || g.id,
          iconUrl: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=128` : prev?.iconUrl,
          memberCount: g.member_count ?? prev?.memberCount,
          voiceChannels: vcs,
          textChannels: tcs,
          categories,
        });

        const vsMap = new Map<string, string>();
        for (const vs of g.voice_states || []) {
          if (vs.user_id && vs.channel_id) vsMap.set(vs.user_id, vs.channel_id);
        }
        registry.guildVoiceStates.set(g.id, vsMap);

        const memSet = new Set<string>();
        for (const m of g.members || []) {
          if (m.user?.id && !m.user.bot) memSet.add(m.user.id);
        }
        registry.guildMembersCache.set(g.id, memSet);

        syncGuildMetaToBot(bot, registry);
        saveCb();

        // Auto-restore 24/7 pinned Voice Channel if configured for this guild
        if (bot.voiceState?.stay247 && bot.voiceState.guildId === g.id && bot.voiceState.channelId) {
          setTimeout(() => {
            void joinBotVoiceForUserOrChannel(bot, saveCb, {
              guildId: g.id,
              channelId: bot.voiceState!.channelId,
              stay247: true,
            });
          }, 1000);
        }
      }
    } else if (pkt.op === 0 && pkt.t === 'GUILD_MEMBER_ADD') {
      const m = pkt.d as { guild_id?: string; user?: { id?: string; username?: string; bot?: boolean } };
      if ((bot.templateId === 'discord-system-pro' || bot.templateId === 'discord-maker-owner') && m.guild_id && m.user?.id && !m.user.bot) {
        const sCfg = ensureBotSystemConfig(bot);
        if (sCfg.autoRoleId && /^\d{15,22}$/.test(sCfg.autoRoleId)) {
          void discordApiFetch(`/guilds/${m.guild_id}/members/${m.user.id}/roles/${sCfg.autoRoleId}`, token, 'PUT');
        }
        if (sCfg.welcomeChannelId && /^\d{15,22}$/.test(sCfg.welcomeChannelId)) {
          const wMsg = (sCfg.welcomeMessage || 'أهلاً بك {user} في السيرفر!')
            .replace(/\{user\}/gi, `<@${m.user.id}>`);
          void discordApiFetch(`/channels/${sCfg.welcomeChannelId}/messages`, token, 'POST', {
            content: wMsg,
          });
        }
      }
    } else if (pkt.op === 0 && pkt.t === 'MESSAGE_DELETE') {
      const del = pkt.d as { id?: string; channel_id?: string };
      if (del.id && del.channel_id) {
        const prev = recentChannelMessagesCache.get(del.id);
        if (prev) {
          recordDeletedChannelMessage(del.channel_id, prev.author, prev.content);
          recentChannelMessagesCache.delete(del.id);
        }
      }
    } else if (pkt.op === 0 && pkt.t === 'MESSAGE_UPDATE') {
      const upd = pkt.d as {
        id?: string;
        channel_id?: string;
        content?: string;
        author?: { username?: string; bot?: boolean };
      };
      if (upd.id && upd.channel_id && upd.content && !upd.author?.bot) {
        const prev = recentChannelMessagesCache.get(upd.id);
        if (prev && prev.content !== upd.content) {
          recordEditedChannelMessage(upd.channel_id, upd.author?.username || prev.author, prev.content, upd.content);
        }
        recentChannelMessagesCache.set(upd.id, {
          author: upd.author?.username || prev?.author || 'Member',
          content: upd.content,
        });
      }
    } else if (pkt.op === 0 && (pkt.t === 'CHANNEL_CREATE' || pkt.t === 'CHANNEL_UPDATE' || pkt.t === 'CHANNEL_DELETE')) {
      const ch = pkt.d as { id?: string; guild_id?: string; name?: string; type?: number };
      if (ch.guild_id && ch.id) {
        const meta = registry.guildVoiceMeta.get(ch.guild_id);
        if (meta && (ch.type === 2 || ch.type === 13)) {
          if (pkt.t === 'CHANNEL_DELETE') {
            meta.voiceChannels = meta.voiceChannels.filter((v) => v.id !== ch.id);
          } else {
            const idx = meta.voiceChannels.findIndex((v) => v.id === ch.id);
            const item = { id: ch.id, name: ch.name || ch.id };
            if (idx === -1) meta.voiceChannels.push(item);
            else meta.voiceChannels[idx] = item;
          }
          syncGuildMetaToBot(bot, registry);
          saveCb();
        } else if (meta && (ch.type === 0 || ch.type === 5)) {
          meta.textChannels = meta.textChannels || [];
          if (pkt.t === 'CHANNEL_DELETE') {
            meta.textChannels = meta.textChannels.filter((t) => t.id !== ch.id);
          } else {
            const idx = meta.textChannels.findIndex((t) => t.id === ch.id);
            const item = { id: ch.id, name: ch.name || ch.id };
            if (idx === -1) meta.textChannels.push(item);
            else meta.textChannels[idx] = item;
          }
          syncGuildMetaToBot(bot, registry);
          saveCb();
        }
      }
    } else if (pkt.op === 0 && pkt.t === 'VOICE_STATE_UPDATE') {
      const d = pkt.d as {
        guild_id?: string;
        user_id?: string;
        channel_id?: string | null;
        mute?: boolean;
        suppress?: boolean;
      };
      if (d.guild_id && d.user_id) {
        let map = registry.guildVoiceStates.get(d.guild_id);
        if (!map) {
          map = new Map();
          registry.guildVoiceStates.set(d.guild_id, map);
        }
        if (d.channel_id) {
          map.set(d.user_id, d.channel_id);
        } else {
          map.delete(d.user_id);
        }

        // Forward ONLY the bot's own VOICE_STATE_UPDATE to @discordjs/voice adapter
        // (forwarding other members' voice state updates corrupts the bot's session_id/channel_id)
        const adapter: DiscordGatewayAdapterLibraryMethods | undefined =
          registry.voiceAdapters.get(d.guild_id);
        if (adapter && d.user_id === bot.botId) {
          adapter.onVoiceStateUpdate(d as never);
          if (d.channel_id && (d.mute || d.suppress)) {
            appendBotLog(
              bot,
              `[Voice-Warning] Bot is ${d.mute ? 'server-muted' : 'suppressed (Stage)'} in Discord VC — unmute/promote bot to hear audio.`,
              saveCb
            );
          }
        }

        // Keep 24/7 voice lock active if bot was kicked/disconnected by a server mod
        if (
          d.user_id === bot.botId &&
          !d.channel_id &&
          bot.voiceState?.stay247 &&
          bot.voiceState.guildId === d.guild_id &&
          bot.voiceState.channelId
        ) {
          setTimeout(() => {
            if (bot.status === 'running' && bot.voiceState?.stay247) {
              void joinBotVoiceForUserOrChannel(bot, saveCb, {
                guildId: d.guild_id,
                channelId: bot.voiceState!.channelId,
                stay247: true,
              });
            }
          }, 1800);
        }
      }
    } else if (pkt.op === 0 && pkt.t === 'VOICE_SERVER_UPDATE') {
      const d = pkt.d as { guild_id?: string };
      if (d.guild_id) {
        const adapter = registry.voiceAdapters.get(d.guild_id);
        if (adapter) {
          adapter.onVoiceServerUpdate(d as never);
        }
      }
    } else if (pkt.op === 0 && pkt.t === 'MESSAGE_CREATE') {
      const msg = pkt.d as {
        id?: string;
        guild_id?: string;
        channel_id?: string;
        content?: string;
        author?: { id?: string; bot?: boolean; username?: string };
        referenced_message?: { author?: { id?: string } } | null;
      };
      if (msg.author?.bot || !msg.channel_id || !msg.content) return;
      if (msg.id) {
        recentChannelMessagesCache.set(msg.id, {
          author: msg.author?.username || 'Member',
          content: msg.content,
        });
        if (recentChannelMessagesCache.size > 1500) {
          const oldest = recentChannelMessagesCache.keys().next().value;
          if (oldest) recentChannelMessagesCache.delete(oldest);
        }
      }

      // System AutoMod Protection (antilink, antiinvite, antimention, wordfilter, antispam, anticaps)
      if (bot.templateId === 'discord-system-pro' || bot.templateId === 'discord-maker-owner') {
        const guard = await enforceSystemProtectionOnMessage({
          bot,
          token,
          guildId: msg.guild_id,
          channelId: msg.channel_id,
          messageId: msg.id,
          authorId: msg.author?.id || 'unknown',
          authorName: msg.author?.username || 'Member',
          content: msg.content,
          saveCb,
          apiFetch: discordApiFetch,
        });
        if (guard.blocked) return;
      }

      // Automatic daily/message streak counter for discord-streak-pro (non-blocking)
      if (bot.templateId === 'discord-streak-pro' && msg.author?.id) {
        const sCfg = ensureStreakDefaults(bot);
        if (sCfg.autoCountMessages) {
          const streakUpdate = recordStreakMessageActivity(
            bot,
            msg.author.id,
            msg.author.username || 'عضو',
            saveCb
          );
          if (streakUpdate.leveledUp && sCfg.announcementChannelId && /^\d{15,22}$/.test(sCfg.announcementChannelId)) {
            void sendDiscordPayload(sCfg.announcementChannelId, token, {
              handled: true,
              reply: streakUpdate.milestoneReached
                ? `إنجاز جديد <@${msg.author.id}> — **${streakUpdate.milestoneReached} يوم** متواصل (+${streakUpdate.rewardGranted} ${sCfg.currencySymbol})`
                : `<@${msg.author.id}> سجّل ستريك اليوم **#${streakUpdate.account.currentStreak}** (+${streakUpdate.rewardGranted} ${sCfg.currencySymbol})`,
            }).catch(() => undefined);
          }
        }
      }

      const prefix = bot.prefix || '!';
      const isMusicBang = bot.templateId === 'discord-music-hd' && msg.content.startsWith('!');
      const isMention = Boolean(bot.botId && new RegExp(`<@!?${bot.botId}>`).test(msg.content));
      const isReplyToBot = Boolean(bot.botId && msg.referenced_message?.author?.id === bot.botId);

      // Owner Maker Auto-Line ("خط تلقائي مصور PNG") on configured channels
      if (
        bot.templateId === 'discord-maker-owner' &&
        bot.autoLineConfig?.enabled &&
        bot.autoLineConfig.channelIds.includes(msg.channel_id) &&
        !msg.content.startsWith(prefix) &&
        !msg.content.startsWith('/')
      ) {
        const now = Date.now();
        const minGapMs = Math.max(1000, (bot.autoLineConfig.cooldownSec ?? 2) * 1000);
        const lastAt = lastAutoLinePerChannel.get(`${bot.id}:${msg.channel_id}`) || 0;
        if (now - lastAt >= minGapMs) {
          lastAutoLinePerChannel.set(`${bot.id}:${msg.channel_id}`, now);
          const alImg = bot.autoLineConfig.lineImageUrl?.trim();
          const alTxtRaw = bot.autoLineConfig.lineText?.trim() || '';
          const alTxt = /^━+$/.test(alTxtRaw) ? '' : alTxtRaw;
          if (alImg && /^https?:\/\//i.test(alImg)) {
            void discordApiFetch(`/channels/${msg.channel_id}/messages`, token, 'POST', {
              ...(alTxt ? { content: alTxt.slice(0, 1500) } : {}),
              embeds: [{ color: 0x336795, image: { url: alImg } }],
            });
          } else {
            const lineBuf = renderAutoLineDividerPng({
              style: bot.autoLineConfig.lineStyle || 'neon',
              primaryHex: bot.autoLineConfig.lineColorHex || '#38bdf8',
              text: alTxt,
            });
            void sendDiscordPayload(msg.channel_id, token, {
              handled: true,
              reply: '',
              fileAttachments: [{ name: 'line.png', buffer: lineBuf, mimeType: 'image/png' }],
            });
          }
        }
      }

      // Open AI Chat Bot auto-reply (prefix OR mention OR reply OR configured open-chat channels)
      if (bot.templateId === 'discord-ai-pro' && !msg.content.startsWith(prefix)) {
        const aiCfg = bot.aiConfig || getDefaultBotAiConfig();
        const inAiChannel = aiCfg.enabledChannelIds.includes(msg.channel_id);
        const triggerByMention = aiCfg.replyOnMention && isMention;
        const triggerByReply = aiCfg.replyOnReply && isReplyToBot;
        if (!inAiChannel && !triggerByMention && !triggerByReply) return;

        const cleanPrompt = bot.botId
          ? msg.content.replace(new RegExp(`<@!?${bot.botId}>`, 'g'), '').trim()
          : msg.content.trim();
        if (!cleanPrompt) return;

        void discordApiFetch(`/channels/${msg.channel_id}/typing`, token, 'POST');
        const aiResult = await executeBotCommand(
          bot,
          `${prefix}ai ${cleanPrompt}`,
          {
            platform: 'discord',
            actorId: msg.author?.id || 'unknown',
            actorName: msg.author?.username || 'Member',
            guildId: msg.guild_id,
            channelId: msg.channel_id,
            messageId: msg.id,
            token,
          },
          saveCb
        );
        if (aiResult.handled) {
          await sendDiscordPayload(msg.channel_id, token, aiResult);
        }
        return;
      }

      const trimmedMsg = msg.content.trim();
      const isMovieBareF =
        bot.templateId === 'discord-movie-owner' && /^(?:f|فلم|فيلم|movie)(?:\s+|$)/i.test(trimmedMsg);
      const isPrefixed = msg.content.startsWith(prefix) || isMusicBang || isMention;

      let isGamesNoPrefixMatch = false;
      if (
        bot.templateId === 'discord-games-hub' &&
        !isPrefixed &&
        !trimmedMsg.startsWith('/') &&
        bot.gamesNoPrefixChannels?.includes(msg.channel_id)
      ) {
        const twoWordPrefix = /^(?:لو\s+خيروك|كت\s+تويت|اكس\s+او|بلاك\s+جاك)(?:\s+|$)/i.test(trimmedMsg);
        const firstToken = trimmedMsg.split(/\s+/)[0]?.toLowerCase() || '';
        const bareGameKeywords = new Set([
          'كت', 'كت_تويت', 'kt', 'cut', 'kut',
          'اسئلة', 'اسئله', 'سؤال', 'اعلام', 'عواصم', 'trivia', 'quiz', 'tv',
          'حساب', 'رياضيات', 'math',
          'صراحة', 'صراحه', 'جرأة', 'جراه', 'لوخيروك', 'لو_خيروك', 'خيروك', 'تحدي', 'wyr', 'tod',
          'كلمة', 'كلمه', 'فكك', 'scramble',
          'اسرع', 'fast', 'type',
          'خمن', 'تخمين', 'guess', 'gs',
          'روليت', 'roulette', 'rl', 'roul',
          'حجر', 'rps',
          'اكس', 'xo', 'ttt', 'tictactoe',
          'بلاك', 'bj', 'blackjack',
          'سلوتس', 'حظ', 'slots', 'slot',
          'عملة', 'عمله', 'coinflip', 'cf', 'flip',
          'نرد', 'dice', 'roll',
          'عمل', 'work', 'wk',
          'سرقة', 'rob', 'steal',
          'رتبتي', 'مستوى', 'rank', 'r', 'level', 'xp',
          'توب', 'top', 'lb', 'leaderboard',
          'رصيدي', 'رصيد', 'balance', 'bal', 'bl',
          'يومي', 'daily', 'd',
          'تحويل', 'transfer', 'tr',
          '8ball', 'choose', 'iq', 'rate', 'ship', 'quote', 'hug', 'slap',
        ]);
        isGamesNoPrefixMatch = twoWordPrefix || bareGameKeywords.has(firstToken);
      }

      if (!isPrefixed && !isMovieBareF && !isGamesNoPrefixMatch) return;

      // Clear AFK if speaker was AFK
      if (msg.author?.id && afkUsers.has(msg.author.id)) {
        afkUsers.delete(msg.author.id);
      }

      if (bot.templateId === 'discord-ai-pro') {
        void discordApiFetch(`/channels/${msg.channel_id}/typing`, token, 'POST');
      }

      const result = await executeBotCommand(
        bot,
        msg.content,
        {
          platform: 'discord',
          actorId: msg.author?.id || 'unknown',
          actorName: msg.author?.username || 'Member',
          guildId: msg.guild_id,
          channelId: msg.channel_id,
          messageId: msg.id,
          token,
        },
        saveCb
      );

      if (result.handled) {
        if (
          bot.templateId === 'discord-games-hub' &&
          isPrefixed &&
          !bot.gamesNoPrefixChannels?.includes(msg.channel_id)
        ) {
          bot.gamesNoPrefixChannels = [...(bot.gamesNoPrefixChannels || []), msg.channel_id].slice(-80);
          saveCb();
        }
        appendBotLog(bot, `[CMD] ${msg.author?.username || 'User'}: "${msg.content.slice(0, 45)}"`, saveCb);
        await sendDiscordPayload(msg.channel_id, token, result);
      }
    } else if (pkt.op === 0 && pkt.t === 'INTERACTION_CREATE') {
      const interaction = pkt.d as {
        id?: string;
        application_id?: string;
        token?: string;
        type?: number;
        guild_id?: string;
        channel_id?: string;
        member?: { user?: { id?: string; username?: string } };
        user?: { id?: string; username?: string };
        data?: {
          name?: string;
          custom_id?: string;
          values?: string[];
          options?: Array<{ name: string; value: string | number | boolean }>;
          components?: Array<{
            components?: Array<{ custom_id?: string; value?: string }>;
          }>;
        };
      };
      const actor = interaction.member?.user || interaction.user;
      if (!interaction.id || !interaction.token) return;
      const actorId = actor?.id || 'unknown';
      const actorName = actor?.username || 'Member';
      const appId = interaction.application_id || bot.botId;
      if (interaction.application_id && !bot.botId) {
        bot.botId = interaction.application_id;
      }

      // Modal Submissions (type 5)
      if (interaction.type === 5 && interaction.data?.custom_id === 'aegis_qsuite_profile_modal') {
        const rawInput =
          interaction.data.components
            ?.flatMap((row) => row.components || [])
            .find((c) => c.custom_id === 'target_user_id')
            ?.value?.trim() || '';
        const cleanId = rawInput.replace(/[<@!>]/g, '').trim();
        if (!/^\d{17,20}$/.test(cleanId)) {
          await replyDiscordInteraction(interaction.id, interaction.token, {
            handled: true,
            ephemeral: true,
            reply: '⚠️ أدخل آيدي دسكورد صحيح مكوّن من 17 إلى 20 رقم (مثال: `1511813970359746692`).',
          });
          return;
        }
        const acked = appId ? await deferDiscordInteraction(interaction.id, interaction.token, true) : false;
        const uRes = await discordApiFetch(`/users/${cleanId}`, token);
        if (!uRes.ok || !uRes.data || typeof uRes.data !== 'object') {
          const failPayload: CommandExecutionResult = {
            handled: true,
            ephemeral: true,
            reply: '❌ لم يتم العثور على هذا المستخدم في دسكورد أو تعذر جلب البيانات.',
          };
          if (acked && appId) await editDeferredDiscordInteraction(appId, interaction.token, failPayload);
          else await replyDiscordInteraction(interaction.id, interaction.token, failPayload);
          return;
        }
        const u = uRes.data as {
          id: string;
          username: string;
          global_name?: string;
          bot?: boolean;
          avatar?: string | null;
          banner?: string | null;
          accent_color?: number | null;
          public_flags?: number;
        };
        const createdMs = Number((BigInt(u.id) >> 22n) + 1420070400000n);
        const createdDate = new Date(createdMs);
        const ageDays = Math.max(0, Math.floor((Date.now() - createdMs) / 86400000));
        const avatarUrl = u.avatar
          ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${u.avatar.startsWith('a_') ? 'gif' : 'png'}?size=512`
          : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(u.id) >> 22n) % 6n)}.png`;
        const bannerUrl = u.banner
          ? `https://cdn.discordapp.com/banners/${u.id}/${u.banner}.${u.banner.startsWith('a_') ? 'gif' : 'png'}?size=1024`
          : undefined;
        const badges = decodeDiscordFlags(Number(u.public_flags ?? 0)).filter((b) => b.unlocked);
        const accentColorNum =
          typeof u.accent_color === 'number' && Number.isFinite(u.accent_color) ? u.accent_color : 0xb91c1c;
        const profilePayload: CommandExecutionResult = {
          handled: true,
          ephemeral: true,
          reply: '',
          embed: {
            title: `👤 ${u.global_name || u.username}${u.bot ? ' [BOT]' : ''}`,
            description: [
              `**اليوزر:** \`@${u.username}\``,
              `**الآيدي:** \`${u.id}\``,
              `**تاريخ الإنشاء:** <t:${Math.floor(createdMs / 1000)}:D> (<t:${Math.floor(createdMs / 1000)}:R>)`,
              `**عمر الحساب:** **${ageDays}** يوم`,
              `**الشارات:** ${badges.length > 0 ? badges.map((b) => `${b.emoji} ${b.nameAr}`).join(' · ') : 'لا توجد شارات عامة'}`,
            ].join('\n'),
            color: accentColorNum,
            thumbnail: { url: avatarUrl },
            ...(bannerUrl ? { image: { url: bannerUrl } } : {}),
            footer: { text: `ايجيس · Created ${createdDate.toISOString().slice(0, 10)}` },
          },
        };
        if (acked && appId) await editDeferredDiscordInteraction(appId, interaction.token, profilePayload);
        else await replyDiscordInteraction(interaction.id, interaction.token, profilePayload);
        return;
      }

      // Interactive Button Clicks & Select Menus (type 3)
      if (interaction.type === 3 && interaction.data?.custom_id) {
        const cid = interaction.data.custom_id;

        // Interactive Quest Suite Panel buttons
        if (cid.startsWith('aegis_qsuite_') && bot.templateId === 'discord-quests-owner') {
          if (cid === 'aegis_qsuite_profile') {
            try {
              await fetch(
                `https://discord.com/api/v10/interactions/${interaction.id}/${interaction.token}/callback`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', 'User-Agent': DISCORD_UA },
                  body: JSON.stringify({
                    type: 9,
                    data: {
                      custom_id: 'aegis_qsuite_profile_modal',
                      title: 'كشف بروفايل دسكورد بالآيدي',
                      components: [
                        {
                          type: 1,
                          components: [
                            {
                              type: 4,
                              custom_id: 'target_user_id',
                              label: 'آيدي الشخص (User ID)',
                              style: 1,
                              min_length: 17,
                              max_length: 22,
                              placeholder: 'مثال: 1511813970359746692',
                              required: true,
                            },
                          ],
                        },
                      ],
                    },
                  }),
                }
              );
            } catch (err) {
              appendBotLog(bot, `[QSuiteModal] ${err instanceof Error ? err.message : 'Modal failed'}`, saveCb);
            }
            return;
          }

          if (cid === 'aegis_qsuite_auto') {
            await replyDiscordInteraction(interaction.id, interaction.token, {
              handled: true,
              ephemeral: true,
              reply: '',
              embed: {
                title: '🔒 ميزة مدفوعة فقط — Auto Quest VIP',
                description: [
                  'ميزة **أوتو كويست (Auto Quest)** متوفرة للمشتركين المدفوعين فقط.',
                  '',
                  '✅ **الكويستات العادية شغالة ومجانية للجميع بالكامل!**',
                  'اضغط زر **الكويستات (مجاني)** أو استخدم الأمر `/completequest` لإكمال مهامك مجاناً.',
                ].join('\n'),
                color: 0xf59e0b,
              },
            });
            return;
          }

          if (cid === 'aegis_qsuite_quests') {
            const acked = appId ? await deferDiscordInteraction(interaction.id, interaction.token, true) : false;
            const res = await executeBotCommand(
              bot,
              'quests',
              {
                platform: 'discord',
                actorId,
                actorName,
                guildId: interaction.guild_id,
                channelId: interaction.channel_id,
                token,
              },
              saveCb
            );
            res.ephemeral = true;
            if (acked && appId) await editDeferredDiscordInteraction(appId, interaction.token, res);
            else await replyDiscordInteraction(interaction.id, interaction.token, res);
            return;
          }

          if (cid === 'aegis_qsuite_boosts') {
            if (!interaction.guild_id) {
              await replyDiscordInteraction(interaction.id, interaction.token, {
                handled: true,
                ephemeral: true,
                reply: '⚠️ استخدم هذا الزر داخل سيرفر دسكورد لعرض بوستات السيرفر.',
              });
              return;
            }
            const acked = appId ? await deferDiscordInteraction(interaction.id, interaction.token, true) : false;
            const gRes = await discordApiFetch(`/guilds/${interaction.guild_id}?with_counts=true`, token);
            const g = gRes.ok && gRes.data && typeof gRes.data === 'object'
              ? (gRes.data as { name?: string; icon?: string | null; premium_tier?: number; premium_subscription_count?: number })
              : null;
            if (!g) {
              const fail: CommandExecutionResult = {
                handled: true,
                ephemeral: true,
                reply: '❌ تعذر قراءة بيانات بوستات هذا السيرفر الآن.',
              };
              if (acked && appId) await editDeferredDiscordInteraction(appId, interaction.token, fail);
              else await replyDiscordInteraction(interaction.id, interaction.token, fail);
              return;
            }
            const level = Number(g.premium_tier ?? 0);
            const count = Number(g.premium_subscription_count ?? 0);
            const nextLevel = level >= 3 ? null : level + 1;
            const target = nextLevel === 1 ? 2 : nextLevel === 2 ? 7 : nextLevel === 3 ? 14 : 14;
            const prev = level === 0 ? 0 : level === 1 ? 2 : level === 2 ? 7 : 14;
            const needed = nextLevel ? Math.max(0, target - count) : 0;
            const pct = nextLevel ? Math.max(0, Math.min(100, Math.round(((count - prev) / Math.max(1, target - prev)) * 100))) : 100;
            const filled = Math.round(pct / 10);
            const bar = `${'█'.repeat(filled)}${'░'.repeat(Math.max(0, 10 - filled))}`;
            const iconUrl = g.icon ? `https://cdn.discordapp.com/icons/${interaction.guild_id}/${g.icon}.png?size=256` : undefined;
            const boostPayload: CommandExecutionResult = {
              handled: true,
              ephemeral: true,
              reply: '',
              embed: {
                title: `🚀 بوستات سيرفر — ${g.name || 'Server'}`,
                description: [
                  `**المستوى الحالي:** Level **${level}**`,
                  `**عدد البوستات الحالي:** **${count}** بوست`,
                  nextLevel
                    ? `**المتبقي لمستوى ${nextLevel}:** **${needed}** بوست`
                    : '🏆 **السيرفر وصل لأعلى مستوى (Level 3)!**',
                  `\n\`[${bar}]\` **${pct}%**`,
                ].join('\n'),
                color: 0xec4899,
                ...(iconUrl ? { thumbnail: { url: iconUrl } } : {}),
                footer: { text: `ايجيس · Server ID: ${interaction.guild_id}` },
              },
            };
            if (acked && appId) await editDeferredDiscordInteraction(appId, interaction.token, boostPayload);
            else await replyDiscordInteraction(interaction.id, interaction.token, boostPayload);
            return;
          }

          if (cid === 'aegis_qsuite_nitro') {
            await replyDiscordInteraction(interaction.id, interaction.token, {
              handled: true,
              ephemeral: true,
              reply: '',
              embed: {
                title: '💎 فحص النيترو والشارة وسلوتات البوست',
                description: [
                  'لفحص **نوع النيترو**، **عدد الأيام المتبقية للتجديد**، **ترقية شارة النيترو القادمة**، و**كول داون سلوتات البوست** لحسابك:',
                  `افتح لوحة الموقع (قسم **الأدوات العامة ← الكويستات** أو **لوحة بوت الكويستات**).`,
                ].join('\n'),
                color: 0x6366f1,
              },
              components: [
                {
                  type: 1,
                  components: [
                    {
                      type: 2,
                      style: 5,
                      label: '🌐 فتح فاحص النيترو في الموقع',
                      url: `${publicAppBaseUrl}/`,
                    },
                  ],
                },
              ],
            });
            return;
          }
        }

        if (cid.startsWith('iraq_movie_pick_') && bot.templateId === 'discord-movie-owner') {
          const cacheKey = cid.replace('iraq_movie_pick_', '');
          const list = movieSearchCache.get(cacheKey) || [];
          const pickedIdx = Number(interaction.data.values?.[0] || 0);
          const pickedMovie = list[pickedIdx];
          if (!pickedMovie) {
            await replyDiscordInteraction(interaction.id, interaction.token, {
              handled: true,
              ephemeral: true,
              reply: '⚠️ انتهت صلاحية قائمة البحث. نفّذ `/movie` مجدداً.',
            });
            return;
          }
          const acked = appId ? await deferDiscordInteraction(interaction.id, interaction.token, false) : false;
          ensureBotStatefulDefaults(bot);
          const mv = bot.movieState!;
          let result: CommandExecutionResult;
          if (!mv.nowPlaying || !mv.isPlaying) {
            await startMoviePlaybackInVoiceAndState(
              bot,
              pickedMovie,
              { actorId, guildId: interaction.guild_id },
              saveCb
            );
            result = buildMovieDiscordPlayerPayload(bot, { notice: `🍿 بدأ تشغيل **${pickedMovie.title}** الآن!` });
          } else {
            mv.queue.push(pickedMovie);
            saveCb();
            result = buildMovieDiscordPlayerPayload(bot, {
              notice: `➕ أضيف **${pickedMovie.title}** إلى قائمة السينما (#${mv.queue.length}).`,
            });
          }
          if (acked && appId) {
            await editDeferredDiscordInteraction(appId, interaction.token, result);
          } else {
            await replyDiscordInteraction(interaction.id, interaction.token, result);
          }
          return;
        }

        if (cid === 'iraq_movie_launch_activity' && bot.templateId === 'discord-movie-owner') {
          ensureBotStatefulDefaults(bot);
          if (interaction.guild_id && !bot.movieState?.guildId) {
            bot.movieState!.guildId = interaction.guild_id;
            saveCb();
          }
          const cinemaUrl = `${publicAppBaseUrl}/?cinema=${encodeURIComponent(bot.id)}`;
          const clientId = appId || bot.botId || 'BOT_APP_ID';
          const mappedHost = publicAppBaseUrl.replace(/^https?:\/\//, '').split('/')[0];
          const embeddedEnabled = await checkBotActivitiesEnabled(token, clientId);

          if (embeddedEnabled) {
            const launchRes = await launchDiscordActivityInteraction(interaction.id, interaction.token);
            if (launchRes.ok) {
              return;
            }
            appendBotLog(
              bot,
              `[ActivityLaunch] HTTP ${launchRes.status}: ${(launchRes.errText || '').slice(0, 120)}`,
              saveCb
            );
          }

          await replyDiscordInteraction(interaction.id, interaction.token, {
            handled: true,
            ephemeral: true,
            reply: [
              embeddedEnabled
                ? `⚠️ **تعذر فتح نافذة الفويس تلقائياً الآن** (تأكد أنك داخل قناة صوتية وأن **URL Mappings** مضبوط في لوحة مطوري دسكورد).`
                : `📺 **لفتح موقعنا مباشرة داخل فويس دسكورد عبر زر Watch Together:**`,
              `1️⃣ افتح لوحة مطوري البوت: https://discord.com/developers/applications/${clientId}/activities`,
              `2️⃣ فعّل **Enable Activities** ثم في **URL Mappings** أضف \`/\` ⬅️ \`${mappedHost}\` (بدون https://)`,
              `3️⃣ تأكد أنك داخل قناة صوتية ثم اضغط الزر مجدداً.`,
              bot.movieState?.activityInviteUrl
                ? `🔗 **رابط دعوة النشاط في الفويس:** ${bot.movieState.activityInviteUrl}`
                : '',
            ]
              .filter(Boolean)
              .join('\n'),
            components: [
              {
                type: 1,
                components: [
                  {
                    type: 2,
                    style: 5,
                    label: '🎥 افتح سينما الموقع والبحث الآن',
                    url: cinemaUrl,
                  },
                ],
              },
            ],
          });
          return;
        }

        if (cid.startsWith('iraq_movie_') && bot.templateId === 'discord-movie-owner') {
          const acked = appId ? await deferUpdateDiscordInteraction(interaction.id, interaction.token) : false;
          ensureBotStatefulDefaults(bot);
          const mv = bot.movieState!;
          let cmdMapped = 'movielist';
          if (cid === 'iraq_movie_toggle') cmdMapped = mv.isPaused ? 'movieresume' : 'moviepause';
          if (cid === 'iraq_movie_voldown') cmdMapped = `movievol ${Math.max(0, (mv.volume ?? 85) - 15)}`;
          if (cid === 'iraq_movie_volup') cmdMapped = `movievol ${Math.min(150, (mv.volume ?? 85) + 15)}`;
          if (cid === 'iraq_movie_skip') cmdMapped = 'movieskip';
          if (cid === 'iraq_movie_stop') cmdMapped = 'moviestop';

          const result = await executeBotCommand(
            bot,
            cmdMapped,
            {
              platform: 'discord',
              actorId,
              actorName,
              guildId: interaction.guild_id,
              channelId: interaction.channel_id,
              token,
            },
            saveCb
          );
          result.updateOriginalMessage = true;
          if (acked && appId) {
            await editDeferredDiscordInteraction(appId, interaction.token, result);
          } else {
            await replyDiscordInteraction(interaction.id, interaction.token, result);
          }
          return;
        }

        if (cid === 'iraq_ticket_select' && bot.templateId === 'discord-tickets-v2') {
          const tCfg = ensureBotTicketConfig(bot);
          const pickedVal = interaction.data.values?.[0] || 'support';
          const opt = tCfg.selectOptions.find((o) => o.id === pickedVal);
          const label = opt ? opt.label : pickedVal;
          const acked = appId ? await deferDiscordInteraction(interaction.id, interaction.token, true) : false;
          const result = await executeBotCommand(
            bot,
            `ticket ${label}::تم فتح التذكرة من قسم (${label})`,
            {
              platform: 'discord',
              actorId,
              actorName,
              guildId: interaction.guild_id,
              channelId: interaction.channel_id,
              token,
            },
            saveCb
          );
          if (acked && appId) {
            await editDeferredDiscordInteraction(appId, interaction.token, result);
          } else {
            await replyDiscordInteraction(interaction.id, interaction.token, { ...result, ephemeral: true });
          }
          return;
        }

        if (cid.startsWith('iraq_selfrole_') && (bot.templateId === 'discord-system-pro' || bot.templateId === 'discord-maker-owner') && interaction.guild_id) {
          const targetRoleId = cid.replace('iraq_selfrole_', '');
          const memRes = await discordApiFetch(`/guilds/${interaction.guild_id}/members/${actorId}`, token);
          const curRoles =
            memRes.ok && memRes.data && typeof memRes.data === 'object' && 'roles' in memRes.data
              ? ((memRes.data as { roles?: string[] }).roles || [])
              : [];
          const hasRole = curRoles.includes(targetRoleId);
          await discordApiFetch(
            `/guilds/${interaction.guild_id}/members/${actorId}/roles/${targetRoleId}`,
            token,
            hasRole ? 'DELETE' : 'PUT'
          );
          await replyDiscordInteraction(interaction.id, interaction.token, {
            handled: true,
            ephemeral: true,
            reply: hasRole ? `➖ تمت إزالة رتبة <@&${targetRoleId}> منك.` : `✅ تم منحك رتبة <@&${targetRoleId}> بنجاح!`,
          });
          return;
        }

        if (cid.startsWith('iraq_gw_join_')) {
          const gwId = cid.replace('iraq_gw_join_', '');
          const gw = bot.giveaways?.find((g) => g.id === gwId);
          if (!gw || gw.ended) {
            await replyDiscordInteraction(interaction.id, interaction.token, {
              handled: true,
              reply: '❌ This giveaway has already ended.',
            });
            return;
          }
          if (!gw.participants.includes(actorId)) {
            gw.participants.push(actorId);
            saveCb();
          }
          const unixEnd = Math.floor(Date.parse(gw.endsAt) / 1000);
          await replyDiscordInteraction(interaction.id, interaction.token, {
            handled: true,
            updateOriginalMessage: true,
            reply: `🎉 **GIVEAWAY ACTIVE** — Latest entry: <@${actorId}>`,
            embed: {
              title: `🎁 ${gw.prize}`,
              description: `Click **🎉 Join Giveaway** below to enter!\nHost: **${gw.hostName}**\nEnds: <t:${unixEnd}:R>\nGiveaway ID: \`${gw.id}\``,
              color: 0xf59e0b,
            },
            components: [
              {
                type: 1,
                components: [
                  {
                    type: 2,
                    style: 3,
                    label: `🎉 Join Giveaway (${gw.participants.length})`,
                    custom_id: `iraq_gw_join_${gw.id}`,
                  },
                ],
              },
            ],
          });
          return;
        }

        if (cid.startsWith('iraq_xo_')) {
          if (bot.templateId !== 'discord-games-hub') return;
          const [, , gid, idxStr] = cid.split('_');
          const game = activeXoGames.get(gid);
          const idx = Number(idxStr);
          if (!game || game.finished || game.board[idx] !== null) {
            await replyDiscordInteraction(interaction.id, interaction.token, {
              handled: true,
              reply: 'This XO board is finished or cell occupied.',
            });
            return;
          }
          game.board[idx] = 'X';
          let winner = checkXoWinner(game.board);
          if (!winner) {
            const emptyIdx = game.board
              .map((v, i) => (v === null ? i : -1))
              .filter((i) => i !== -1);
            if (emptyIdx.length > 0) {
              const botMove = emptyIdx[Math.floor(Math.random() * emptyIdx.length)];
              game.board[botMove] = 'O';
            }
            winner = checkXoWinner(game.board);
          }

          let statusText = `❌⭕ **XO** — <@${game.playerId}>'s turn`;
          if (winner) {
            game.finished = true;
            if (winner === 'X') {
              const prof = getOrCreateProfile(bot, game.playerId);
              prof.coins += 100;
              addXpAndLevel(prof, 40);
              saveCb();
              statusText = `🏆 <@${game.playerId}> won XO (**+100 Coins & +40 XP**)!`;
            } else if (winner === 'O') {
              statusText = `🤖 **${bot.name}** won XO!`;
            } else {
              statusText = `🤝 XO ended in a **Draw**!`;
            }
          }

          await replyDiscordInteraction(interaction.id, interaction.token, {
            handled: true,
            updateOriginalMessage: true,
            reply: statusText,
            components: buildXoBoardComponents(game),
          });
          return;
        }

        if (cid.startsWith('iraq_bj_hit_') || cid.startsWith('iraq_bj_stand_')) {
          if (bot.templateId !== 'discord-games-hub') return;
          const isHit = cid.startsWith('iraq_bj_hit_');
          const gid = cid.replace(isHit ? 'iraq_bj_hit_' : 'iraq_bj_stand_', '');
          const bj = activeBjGames.get(gid);
          if (!bj || bj.finished) {
            await replyDiscordInteraction(interaction.id, interaction.token, {
              handled: true,
              reply: 'Blackjack hand already finished.',
            });
            return;
          }
          if (isHit) {
            bj.playerHand.push(drawCard());
          }
          const pScore = calcBjScore(bj.playerHand);
          let outcomeText = '';
          if (!isHit || pScore >= 21) {
            bj.finished = true;
            while (calcBjScore(bj.dealerHand) < 17) {
              bj.dealerHand.push(drawCard());
            }
            const dScore = calcBjScore(bj.dealerHand);
            const prof = getOrCreateProfile(bot, bj.playerId);
            if (pScore > 21) {
              prof.coins -= bj.bet;
              outcomeText = `💥 Busted (**${pScore}**)! Lost **-${bj.bet} Coins**.`;
            } else if (dScore > 21 || pScore > dScore) {
              prof.coins += bj.bet;
              addXpAndLevel(prof, 35);
              outcomeText = `🎉 You Win (**${pScore}** vs **${dScore}**)! **+${bj.bet} Coins**!`;
            } else if (pScore === dScore) {
              outcomeText = `🤝 Push (**${pScore}** vs **${dScore}**). Bet returned.`;
            } else {
              prof.coins -= bj.bet;
              outcomeText = `🏦 Dealer Wins (**${dScore}** vs **${pScore}**). **-${bj.bet} Coins**.`;
            }
            saveCb();
          }

          await replyDiscordInteraction(interaction.id, interaction.token, {
            handled: true,
            updateOriginalMessage: true,
            reply: bj.finished
              ? `🃏 **Blackjack Result (${bj.bet} Coins)** — <@${bj.playerId}>\nYour Hand: \`[${bj.playerHand.join(', ')}]\` (**${pScore}**)\nDealer Hand: \`[${bj.dealerHand.join(', ')}]\` (**${calcBjScore(bj.dealerHand)}**)\n${outcomeText}`
              : `🃏 **Blackjack (${bj.bet} Coins)** — <@${bj.playerId}>\nYour Hand: \`[${bj.playerHand.join(', ')}]\` (**${pScore}**)\nDealer Shows: \`[${bj.dealerHand[0]}, ?]\``,
            components: bj.finished
              ? []
              : [
                  {
                    type: 1,
                    components: [
                      { type: 2, style: 3, label: '🃏 Hit', custom_id: `iraq_bj_hit_${gid}` },
                      { type: 2, style: 1, label: '🛑 Stand', custom_id: `iraq_bj_stand_${gid}` },
                    ],
                  },
                ],
          });
          return;
        }

        // Special async Music Lyrics button (Music Bot only; deferred ephemeral so external API never times out)
        if (cid === 'iraq_music_lyrics') {
          if (bot.templateId !== 'discord-music-hd') return;
          const acked = appId ? await deferDiscordInteraction(interaction.id, interaction.token, true) : false;
          const result = await executeBotCommand(
            bot,
            'lyrics',
            {
              platform: 'discord',
              actorId,
              actorName,
              guildId: interaction.guild_id,
              channelId: interaction.channel_id,
              token,
            },
            saveCb
          );
          if (acked && appId) {
            await editDeferredDiscordInteraction(appId, interaction.token, result, (err) =>
              appendBotLog(bot, `[Discord-Interaction] ${err}`, saveCb)
            );
          } else {
            await replyDiscordInteraction(interaction.id, interaction.token, { ...result, ephemeral: true }, (err) =>
              appendBotLog(bot, `[Discord-Interaction] ${err}`, saveCb)
            );
          }
          appendBotLog(bot, `[Music-Btn] ${actorName} -> lyrics`, saveCb);
          return;
        }

        // Music Filter & Jump Select Menu handlers (Music Bot only)
        if (cid === 'iraq_music_filter_select') {
          if (bot.templateId !== 'discord-music-hd') return;
          const acked = appId ? await deferDiscordInteraction(interaction.id, interaction.token, true) : false;
          const pickedFilter = interaction.data.values?.[0] || 'off';
          const result = await executeBotCommand(
            bot,
            `filters ${pickedFilter}`,
            {
              platform: 'discord',
              actorId,
              actorName,
              guildId: interaction.guild_id,
              channelId: interaction.channel_id,
              token,
            },
            saveCb
          );
          const payload = {
            ...result,
            ephemeral: true,
            updateOriginalMessage: false,
            reply: `🎛 Audio filter changed to **${pickedFilter.toUpperCase()}**.`,
            embed: undefined,
            components: undefined,
          };
          if (acked && appId) {
            await editDeferredDiscordInteraction(appId, interaction.token, payload, (err) =>
              appendBotLog(bot, `[Discord-Interaction] ${err}`, saveCb)
            );
          } else {
            await replyDiscordInteraction(interaction.id, interaction.token, payload, (err) =>
              appendBotLog(bot, `[Discord-Interaction] ${err}`, saveCb)
            );
          }
          appendBotLog(bot, `[Music-Filter] ${actorName} -> ${pickedFilter}`, saveCb);
          return;
        }

        if (cid === 'iraq_music_jump_select') {
          if (bot.templateId !== 'discord-music-hd') return;
          const acked = appId ? await deferDiscordInteraction(interaction.id, interaction.token, false) : false;
          const pickedIdx = Number(interaction.data.values?.[0] || 0);
          const result = await executeBotCommand(
            bot,
            `jump ${pickedIdx + 1}`,
            {
              platform: 'discord',
              actorId,
              actorName,
              guildId: interaction.guild_id,
              channelId: interaction.channel_id,
              token,
            },
            saveCb
          );
          if (acked && appId) {
            await editDeferredDiscordInteraction(appId, interaction.token, { ...result, updateOriginalMessage: false }, (err) =>
              appendBotLog(bot, `[Discord-Interaction] ${err}`, saveCb)
            );
          } else {
            await replyDiscordInteraction(interaction.id, interaction.token, { ...result, updateOriginalMessage: false }, (err) =>
              appendBotLog(bot, `[Discord-Interaction] ${err}`, saveCb)
            );
          }
          appendBotLog(bot, `[Music-Jump] ${actorName} -> #${pickedIdx + 1}`, saveCb);
          return;
        }

        // All 20 Music Player Buttons + Ticket + RPS
        const inPlaceMusicIds = new Set([
          'iraq_music_toggle',
          'iraq_music_prev',
          'iraq_music_skip',
          'iraq_music_stop',
          'iraq_music_loop',
          'iraq_music_rewind15',
          'iraq_music_forward15',
          'iraq_music_replay',
          'iraq_music_shuffle',
          'iraq_music_np',
          'iraq_music_voldown',
          'iraq_music_volup',
          'iraq_music_mute',
          'iraq_music_clearq',
          'iraq_music_autoplay',
          'iraq_music_voteskip',
          'iraq_music_leave',
        ]);

        if (cid.startsWith('iraq_music_') && bot.templateId !== 'discord-music-hd') {
          return;
        }

        const isInPlaceMusic = inPlaceMusicIds.has(cid);
        const isEphemeralMusicPrompt = cid === 'iraq_music_filters' || cid === 'iraq_music_jump';
        let preAcked: 'update' | 'ephemeral' | false = false;
        if (isInPlaceMusic && appId) {
          preAcked = (await deferUpdateDiscordInteraction(interaction.id, interaction.token)) ? 'update' : false;
        } else if (isEphemeralMusicPrompt && appId) {
          preAcked = (await deferDiscordInteraction(interaction.id, interaction.token, true)) ? 'ephemeral' : false;
        }

        let mapped = '';
        if (cid === 'iraq_open_ticket') mapped = 'ticket Button Support';
        if (cid === 'iraq_ticket_claim') mapped = 'claim';
        if (cid === 'iraq_ticket_close') mapped = 'close';
        if (cid === 'iraq_ticket_transcript') mapped = 'ttranscript';
        if (cid === 'iraq_music_toggle') {
          if (!bot.musicState?.nowPlaying) mapped = 'nowplaying';
          else mapped = bot.musicState.isPlaying ? 'pause' : 'resume';
        }
        if (cid === 'iraq_music_prev') mapped = 'previous';
        if (cid === 'iraq_music_skip') mapped = 'skip';
        if (cid === 'iraq_music_stop') mapped = 'stop';
        if (cid === 'iraq_music_loop') mapped = 'loop';
        if (cid === 'iraq_music_rewind15') mapped = 'rewind 15';
        if (cid === 'iraq_music_forward15') mapped = 'forward 15';
        if (cid === 'iraq_music_replay') mapped = 'replay';
        if (cid === 'iraq_music_shuffle') mapped = 'shuffle';
        if (cid === 'iraq_music_np') mapped = 'nowplaying';
        if (cid === 'iraq_music_voldown') mapped = `volume ${Math.max(0, (bot.musicState?.volume ?? 80) - 10)}`;
        if (cid === 'iraq_music_volup') mapped = `volume ${Math.min(150, (bot.musicState?.volume ?? 80) + 10)}`;
        if (cid === 'iraq_music_mute') mapped = 'musicmute';
        if (cid === 'iraq_music_clearq') mapped = 'clearqueue';
        if (cid === 'iraq_music_autoplay') mapped = 'autoplay';
        if (cid === 'iraq_music_filters') mapped = 'filters';
        if (cid === 'iraq_music_voteskip') mapped = 'voteskip';
        if (cid === 'iraq_music_jump') mapped = 'jump';
        if (cid === 'iraq_music_leave') {
          if (bot.musicState) {
            bot.musicState.isPlaying = false;
            bot.musicState.nowPlaying = null;
            bot.musicState.queue = [];
          }
          mapped = 'leave';
        }
        if (cid.startsWith('iraq_rps_') && bot.templateId === 'discord-games-hub') {
          mapped = `rps ${cid.replace('iraq_rps_', '')}`;
        }

        if (mapped) {
          const isDeferButton =
            cid === 'iraq_open_ticket' || cid === 'iraq_ticket_close' || cid === 'iraq_ticket_transcript';
          if (isDeferButton && appId) {
            preAcked = (await deferDiscordInteraction(
              interaction.id,
              interaction.token,
              cid === 'iraq_open_ticket' || cid === 'iraq_ticket_transcript'
            ))
              ? 'ephemeral'
              : false;
          }
          const result = await executeBotCommand(
            bot,
            mapped,
            {
              platform: 'discord',
              actorId,
              actorName,
              guildId: interaction.guild_id,
              channelId: interaction.channel_id,
              token,
            },
            saveCb
          );
          if (isInPlaceMusic) {
            result.updateOriginalMessage = true;
            if (cid === 'iraq_music_leave') {
              result.embed = {
                title: '🚪 Left Voice Channel',
                description: `Disconnected by **${actorName}**.`,
                color: 0xef4444,
              };
              result.components = [];
            }
          }
          appendBotLog(bot, `[Button] ${actorName} -> ${cid}`, saveCb);
          if (preAcked && appId) {
            await editDeferredDiscordInteraction(appId, interaction.token, result, (err) =>
              appendBotLog(bot, `[Discord-Interaction] ${err}`, saveCb)
            );
          } else {
            await replyDiscordInteraction(interaction.id, interaction.token, result, (err) =>
              appendBotLog(bot, `[Discord-Interaction] ${err}`, saveCb)
            );
          }
        }
        return;
      }

      // Slash Command (type 2)
      if (interaction.type === 2 && interaction.data?.name) {
        const opts = (interaction.data.options || []) as Array<{
          name: string;
          type?: number;
          value?: string | number | boolean;
        }>;
        const slashOptions: Record<string, string | number | boolean> = {};
        for (const o of opts) {
          if (o?.name && o.value !== undefined) {
            slashOptions[o.name] = o.value;
          }
        }
        const targetOpt = opts.find((o) => o.type === 6 || o.name === 'user');
        const roleOpt = opts.find((o) => o.type === 8 || o.name === 'role');
        const channelOpt = opts.find((o) => o.type === 7 || o.name === 'channel');
        const slashName = interaction.data.name.toLowerCase();
        const argParts =
          slashName === 'completequest' || slashName === 'queststop'
            ? []
            : opts.map((o) => String(o.value ?? ''));
        const cmdLine = [interaction.data.name, ...argParts].join(' ');
        const asyncSlashCommands = new Set([
          'play',
          'radio',
          'lyrics',
          'broadcast',
          'onlinebc',
          'rolebc',
          'serverinfo',
          'userinfo',
          'avatar',
          'clear',
          'ticket',
          'close',
          'claim',
          'ttranscript',
          'kick',
          'ban',
          'unban',
          'timeout',
          'untimeout',
          'addrole',
          'removerole',
          'nick',
          'lock',
          'unlock',
          'slowmode',
          'ai',
          'imagine',
          'quests',
          'badge',
          'questnotify',
          'completequest',
          'queststop',
          'questpanel',
          'bc',
          'obc',
          'gstart',
          'autoline',
          'movie',
          'movielist',
          'movievol',
          'moviepause',
          'movieresume',
          'moviestop',
          'movieskip',
          'designpack',
          'designcolors',
        ]);
        const ephemeralSlash =
          slashName === 'lyrics' ||
          slashName === 'ticket' ||
          slashName === 'ttranscript' ||
          slashName === 'completequest' ||
          slashName === 'queststop' ||
          slashName === 'quests';
        const shouldDefer = Boolean(bot.botId && asyncSlashCommands.has(slashName));
        if (shouldDefer) {
          await deferDiscordInteraction(interaction.id, interaction.token, ephemeralSlash);
        }

        const result = await executeBotCommand(
          bot,
          cmdLine,
          {
            platform: 'discord',
            actorId,
            actorName,
            guildId: interaction.guild_id,
            channelId: interaction.channel_id,
            token,
            targetUserId: targetOpt?.value ? String(targetOpt.value) : undefined,
            targetRoleId: roleOpt?.value ? String(roleOpt.value) : undefined,
            targetChannelId: channelOpt?.value ? String(channelOpt.value) : undefined,
            slashOptions,
          },
          saveCb
        );
        const safeLogCmd =
          slashName === 'completequest' ? '/completequest [private-options]' : `/${cmdLine.slice(0, 45)}`;
        appendBotLog(bot, `[Slash] ${safeLogCmd}`, saveCb);
        if (shouldDefer && bot.botId) {
          await editDeferredDiscordInteraction(bot.botId, interaction.token, result);
        } else {
          await replyDiscordInteraction(interaction.id, interaction.token, result);
        }
      }
    }
    });

    ws.addEventListener('close', (ev) => {
      if (wsRef !== ws) return;
      if (handle.heartbeatTimer) {
        clearInterval(handle.heartbeatTimer);
        handle.heartbeatTimer = null;
      }
      if (handle.stopped) return;

      if (ev.code === 4014 && handle.intentTier < 2) {
        const nextTier = (handle.intentTier + 1) as 1 | 2;
        handle.intentTier = nextTier;
        handle.sessionId = undefined;
        handle.resumeGatewayUrl = undefined;
        handle.lastSeq = null;
        appendBotLog(
          bot,
          nextTier === 1
            ? `[Discord-Gateway] Server Members Intent off in Developer Portal; switching to Tier-1 intents (Voice + MessageContent active).`
            : `[Discord-Gateway] Message Content Intent off in Developer Portal; enable "Message Content Intent" in Bot settings so prefix commands like ${bot.prefix}p work!`,
          saveCb
        );
        scheduleReconnect(false, 1200);
        return;
      }

      if (ev.code === 4004) {
        handle.stopped = true;
        activeRunners.delete(bot.id);
        bot.status = 'stopped';
        appendBotLog(bot, `[Discord-Gateway] Authentication failed (Invalid bot token).`, saveCb);
        return;
      }

      const nonResumable = ev.code === 4007 || ev.code === 4009 || ev.code === 4010 || ev.code === 4011 || ev.code === 4013;
      if (nonResumable) {
        handle.sessionId = undefined;
        handle.resumeGatewayUrl = undefined;
        handle.lastSeq = null;
      }

      const canResume = !nonResumable && Boolean(handle.sessionId && handle.lastSeq !== null);
      appendBotLog(
        bot,
        `[Discord-Gateway] Closed (${ev.code}). ${canResume ? 'Resuming 24/7 session' : 'Reconnecting'} automatically...`,
        saveCb
      );
      scheduleReconnect(canResume);
    });

    ws.addEventListener('error', () => {
      // handled cleanly in close listener
    });
  };

  openSocket(false);
}

async function startTelegramPolling(bot: StoredBot, token: string, saveCb: () => void) {
  stopBotRunner(bot.id);

  try {
    const meRes = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    const meData = (await meRes.json().catch(() => ({}))) as {
      ok?: boolean;
      result?: { id?: number; username?: string };
      description?: string;
    };
    if (!meRes.ok || !meData.ok) {
      bot.status = 'stopped';
      appendBotLog(bot, `[Telegram] Token rejected: ${meData.description || `HTTP ${meRes.status}`}`, saveCb);
      return;
    }

    bot.connectionMode = 'live';
    bot.botId = String(meData.result?.id || '');
    bot.botUsername = meData.result?.username;
    bot.status = 'running';
    bot.pingMs = 28;
    bot.lastHeartbeatAt = new Date().toISOString();
    appendBotLog(bot, `[Telegram] Connected live as @${bot.botUsername || bot.name}.`, saveCb);
  } catch (err) {
    bot.status = 'stopped';
    appendBotLog(bot, `[Telegram] Connection error: ${err instanceof Error ? err.message : 'Network error'}`, saveCb);
    return;
  }

  const handle: ActiveTelegramHandle = {
    kind: 'telegram',
    stopped: false,
    timer: null,
    offset: 0,
    lastPollAt: Date.now(),
  };
  activeRunners.set(bot.id, handle);

  const pollOnce = async () => {
    if (handle.stopped || bot.status !== 'running') return;
    handle.lastPollAt = Date.now();
    try {
      const start = Date.now();
      const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates?offset=${handle.offset}&timeout=10`);
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        result?: Array<{
          update_id: number;
          message?: {
            chat?: { id?: number };
            text?: string;
            from?: { id?: number; username?: string; first_name?: string };
          };
          callback_query?: {
            id?: string;
            data?: string;
            message?: { chat?: { id?: number } };
            from?: { id?: number; username?: string };
          };
        }>;
      };
      if (res.ok && data.ok && Array.isArray(data.result)) {
        bot.pingMs = Math.max(12, Math.min(240, Date.now() - start));
        bot.lastHeartbeatAt = new Date().toISOString();
        for (const upd of data.result) {
          handle.offset = Math.max(handle.offset, upd.update_id + 1);

          if (upd.callback_query?.data && upd.callback_query.message?.chat?.id) {
            const cq = upd.callback_query;
            const resCmd = await executeBotCommand(
              bot,
              cq.data!,
              {
                platform: 'telegram',
                actorId: String(cq.from?.id || 'tg'),
                actorName: cq.from?.username || 'TelegramUser',
                token,
              },
              saveCb
            );
            if (resCmd.handled) {
              await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ chat_id: cq.message!.chat!.id, text: resCmd.reply }),
              });
            }
            continue;
          }

          const text = upd.message?.text?.trim();
          const chatId = upd.message?.chat?.id;
          if (!text || !chatId) continue;

          const result = await executeBotCommand(
            bot,
            text,
            {
              platform: 'telegram',
              actorId: String(upd.message?.from?.id || chatId),
              actorName: upd.message?.from?.username || upd.message?.from?.first_name || 'User',
              token,
            },
            saveCb
          );

          if (result.handled) {
            appendBotLog(bot, `[Telegram] Replied to "${text.slice(0, 40)}"`, saveCb);
            if (result.trackPlayed) {
              await fetch(`https://api.telegram.org/bot${token}/sendAudio`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: chatId,
                  audio: result.trackPlayed.streamUrl,
                  title: result.trackPlayed.title,
                  performer: result.trackPlayed.artist,
                  caption: result.reply,
                }),
              });
            } else {
              const payload: Record<string, unknown> = {
                chat_id: chatId,
                text: result.reply,
              };
              if (text.startsWith('/start') || text.startsWith('/menu')) {
                payload.reply_markup = {
                  inline_keyboard: [
                    [
                      { text: '🛒 المتجر', callback_data: 'shop' },
                      { text: '🎁 المكافأة اليومية', callback_data: 'daily' },
                    ],
                    [
                      { text: '🎫 طلب دعم', callback_data: 'order طلب جديد' },
                      { text: '📊 الحالة', callback_data: 'status' },
                    ],
                  ],
                };
              }
              await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
              });
            }
          }
        }
      }
    } catch {
      // transient poll error
    }
    if (!handle.stopped && bot.status === 'running') {
      handle.timer = setTimeout(pollOnce, 1500);
    }
  };

  pollOnce();
}

export async function startBotRunner(
  bot: StoredBot,
  sessionSecret: string | string[],
  saveCb: () => void
) {
  ensureBotStatefulDefaults(bot);
  if (!bot.encryptedToken) {
    bot.connectionMode = 'sandbox';
    bot.status = 'running';
    bot.pingMs = Math.floor(16 + Math.random() * 18);
    bot.lastHeartbeatAt = new Date().toISOString();
    appendBotLog(
      bot,
      `[Sandbox] ${bot.name} running with all ${SYSTEM_TOTAL_COMMANDS_COUNT}+ interactive commands active (attach token for Discord/Telegram).`,
      saveCb
    );
    return;
  }

  const rawToken = decryptBotToken(bot.encryptedToken, sessionSecret);
  if (!rawToken) {
    bot.status = 'stopped';
    appendBotLog(bot, `[Error] Could not decrypt bot token. Please update token in Bot settings.`, saveCb);
    return;
  }

  if (bot.platform === 'discord') {
    const check = await validateDiscordToken(rawToken);
    if (!check.ok) {
      if (check.permanentInvalid) {
        bot.status = 'stopped';
      }
      appendBotLog(bot, `[Discord] ${check.error}${check.permanentInvalid ? '' : ' (Watchdog will retry)'}`, saveCb);
      return;
    }
    bot.botId = check.id;
    bot.botUsername = check.username;
    if (check.avatarUrl) bot.avatarUrl = check.avatarUrl;
    bot.connectionMode = 'live';
    bot.status = 'running';
    // Connect gateway immediately, warm Activity status cache, and populate liveGuilds
    connectDiscordGateway(bot, rawToken, saveCb, 0);
    if (bot.templateId === 'discord-movie-owner' && check.id) {
      void checkBotActivitiesEnabled(rawToken, check.id);
    }
    if (bot.templateId === 'discord-avatar-auto') {
      startAvatarAutoScheduler(
        bot,
        async (channelId, payload) => {
          await sendDiscordPayload(channelId, rawToken, {
            handled: true,
            reply: payload.reply,
            embed: payload.embed,
            fileAttachments: payload.fileAttachments,
          });
        },
        saveCb
      );
    }
    await Promise.race([
      fetchDiscordBotGuildsRest(bot, rawToken, saveCb),
      new Promise<void>((resolve) => setTimeout(resolve, 2500)),
    ]);
  } else {
    await startTelegramPolling(bot, rawToken, saveCb);
  }
}

export function isBotRunnerActive(botId: string): boolean {
  const h = activeRunners.get(botId);
  if (!h || h.stopped) return false;
  const now = Date.now();
  if (h.kind === 'discord') {
    if (h.reconnectTimer) return true;
    const state = h.ws?.readyState;
    if (state === WebSocket.OPEN) {
      if (now - h.lastAckAt > 120_000) {
        try {
          h.ws?.close(4000, 'Stale Discord heartbeat detected by Watchdog');
        } catch {
          // ignore
        }
        return false;
      }
      return true;
    }
    if (state === WebSocket.CONNECTING && now - h.connectingSince < 30_000) {
      return true;
    }
    return false;
  }
  return now - h.lastPollAt < 90_000;
}

export function setLiveBotCustomPresence(botId: string, presencePayload: unknown): boolean {
  const h = activeRunners.get(botId);
  if (!h || h.kind !== 'discord' || h.stopped || !h.ws || h.ws.readyState !== WebSocket.OPEN) {
    return false;
  }
  try {
    h.ws.send(JSON.stringify(presencePayload));
    return true;
  } catch {
    return false;
  }
}

export async function syncBotCommandsLive(
  bot: StoredBot,
  sessionSecret: string | string[],
  saveCb: () => void
) {
  if (bot.platform === 'discord' && bot.encryptedToken) {
    const token = decryptBotToken(bot.encryptedToken, sessionSecret);
    if (token && bot.botId) {
      const ok = await registerDiscordSlashCommands(bot, token);
      appendBotLog(
        bot,
        ok
          ? `[Slash] Synced complete ${bot.templateId} slash command suite with Discord API.`
          : `[Slash] Could not sync Slash commands with Discord API.`,
        saveCb
      );
      return;
    }
  }
  const count = getSlashDefinitionsForTemplate(bot.templateId).length;
  appendBotLog(bot, `[Slash] Synced ${count} live slash commands + ${SYSTEM_TOTAL_COMMANDS_COUNT}+ prefix commands for ${bot.name}.`, saveCb);
}

export function resumeAllRunningBots(
  bots: StoredBot[],
  sessionSecret: string | string[],
  saveCb: () => void
) {
  for (const bot of bots) {
    ensureBotStatefulDefaults(bot);
    if (bot.status === 'running' || bot.status === 'restarting') {
      void startBotRunner(bot, sessionSecret, saveCb);
    }
  }
}

export interface QuestActorTokenHooks {
  resolveForActor: (bot: StoredBot, discordActorId: string) => string | null;
  saveForActor?: (
    bot: StoredBot,
    discordActorId: string,
    rawToken: string,
    account: { id: string; username: string; globalName?: string; avatarUrl?: string }
  ) => void;
  announceCompletion?: (
    bot: StoredBot,
    details: {
      questId?: string;
      title: string;
      questName?: string;
      gameTitle?: string;
      publisher?: string;
      reward?: string;
      rewards?: string[];
      taskType?: string;
      targetSeconds?: number;
      currentSeconds?: number;
      tasks?: DiscordQuestTaskInfo[];
      enrolledAt?: string | null;
      expiresAt?: string;
      thumbnailUrl?: string;
      bannerUrl?: string;
      userId?: string;
      userTag?: string;
      fallbackChannelId?: string;
    }
  ) => Promise<void>;
}

const discordActorQuestTokens = new Map<string, string>();
let questMonitorTokenResolver: ((bot: StoredBot) => string | null) | null = null;
let questActorTokenHooks: QuestActorTokenHooks | null = null;

export function registerQuestUserTokenResolver(resolver: (bot: StoredBot) => string | null) {
  questMonitorTokenResolver = resolver;
}

export function registerQuestActorTokenHooks(hooks: QuestActorTokenHooks) {
  questActorTokenHooks = hooks;
}

function toDiscordUnixTimestamp(iso?: string | null): string | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return null;
  return `<t:${Math.floor(ms / 1000)}:f>`;
}

function buildQuestDropEmbed(
  details: {
    title: string;
    questName?: string;
    gameTitle?: string;
    publisher?: string;
    reward?: string;
    rewards?: string[];
    taskType?: string;
    targetSeconds?: number;
    currentSeconds?: number;
    tasks?: DiscordQuestTaskInfo[];
    enrolledAt?: string | null;
    expiresAt?: string;
    thumbnailUrl?: string;
    bannerUrl?: string;
    forceCompletedProgress?: boolean;
  },
  bot: StoredBot
) {
  const rewardsList = (
    details.rewards && details.rewards.length > 0
      ? details.rewards
      : details.reward
        ? [details.reward]
        : ['Discord Quest Reward']
  ).map((r) => `• **${r}**${/orbs/i.test(r) ? ' 💠' : ''}`);

  const formatFallbackDuration = (sec?: number) => {
    const total = Math.max(60, Math.floor(Number(sec || 180)));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return s > 0 ? `${m} minutes, ${s} seconds` : `${m} minutes`;
  };

  const tasksList =
    details.tasks && details.tasks.length > 0
      ? details.tasks.map((t) => {
          const icon = t.type.includes('VIDEO') ? '🎞️' : t.type.includes('STREAM') ? '📡' : '🎮';
          return `• **${t.label}** ${icon}`;
        })
      : [
          `• **${
            details.taskType === 'WATCH_VIDEO'
              ? `Watch a video for ${formatFallbackDuration(details.targetSeconds)}`
              : details.taskType === 'WATCH_VIDEO_ON_MOBILE'
                ? `Watch a video on mobile for ${formatFallbackDuration(details.targetSeconds)}`
                : details.taskType === 'PLAY_ON_DESKTOP'
                  ? `Play on desktop for ${formatFallbackDuration(details.targetSeconds)}`
                  : details.taskType === 'STREAM_ON_DESKTOP'
                    ? `Stream on desktop for ${formatFallbackDuration(details.targetSeconds)}`
                    : `Complete quest task for ${formatFallbackDuration(details.targetSeconds)}`
          }**`,
        ];

  const enrolledValue = toDiscordUnixTimestamp(details.enrolledAt) || 'Not Enrolled';
  const expiresValue = toDiscordUnixTimestamp(details.expiresAt) || 'Limited Time';
  const progressValue = details.forceCompletedProgress
    ? details.tasks && details.tasks.length > 0
      ? details.tasks
          .slice(0, 3)
          .map((t) => {
            const icon = t.type.includes('VIDEO') ? '🎞️' : t.type.includes('STREAM') ? '📡' : '🎮';
            return `${icon} 100%`;
          })
          .join('\n')
      : `${details.taskType?.includes('VIDEO') ? '🎞️' : '🎮'} 100%`
    : details.tasks && details.tasks.length > 0
      ? details.tasks
          .slice(0, 3)
          .map((t) => {
            const pct =
              t.targetSeconds > 0
                ? Math.min(100, Math.round((t.currentSeconds / t.targetSeconds) * 100))
                : 0;
            const icon = t.type.includes('VIDEO') ? '🎞️' : t.type.includes('STREAM') ? '📡' : '🎮';
            return `${icon} ${pct}%`;
          })
          .join('\n')
      : details.targetSeconds && details.targetSeconds > 0
        ? `${details.taskType?.includes('VIDEO') ? '🎞️' : '🎮'} ${Math.min(100, Math.round(((details.currentSeconds || 0) / details.targetSeconds) * 100))}%`
        : '🎞️ 0%';

  return {
    description: [
      '### Rewards:',
      ...rewardsList,
      '',
      '### Tasks:',
      ...tasksList,
    ].join('\n'),
    color: 0x5865f2,
    ...(details.thumbnailUrl ? { thumbnail: { url: details.thumbnailUrl } } : {}),
    fields: [
      {
        name: 'Game Name:',
        value: (details.gameTitle || details.title || 'Discord Quest').slice(0, 1000),
        inline: true,
      },
      {
        name: 'Publisher:',
        value: (details.publisher || 'Discord').slice(0, 1000),
        inline: true,
      },
      {
        name: 'Quest Name:',
        value: (details.questName || details.title || 'New Quest').slice(0, 1000),
        inline: true,
      },
      {
        name: 'Enrolled At:',
        value: enrolledValue,
        inline: true,
      },
      {
        name: 'Expires At:',
        value: expiresValue,
        inline: true,
      },
      {
        name: 'Progress:',
        value: progressValue,
        inline: true,
      },
    ],
    ...(details.bannerUrl ? { image: { url: details.bannerUrl } } : {}),
    timestamp: new Date().toISOString(),
    footer: { text: `${bot.name} · Quests Notifier · /completequest` },
  };
}

export function buildQuestCompleteEmbeds(
  details: {
    title: string;
    questId?: string;
    questName?: string;
    gameTitle?: string;
    publisher?: string;
    reward?: string;
    rewards?: string[];
    taskType?: string;
    targetSeconds?: number;
    currentSeconds?: number;
    tasks?: DiscordQuestTaskInfo[];
    enrolledAt?: string | null;
    expiresAt?: string;
    thumbnailUrl?: string;
    bannerUrl?: string;
    userTag?: string;
    userId?: string;
  },
  bot: StoredBot,
  solveCount: number
) {
  const summaryEmbed = {
    title: 'Quest Completed',
    description: [
      `• **Username:** \`${details.userTag || 'Member'}\``,
      `• **User ID:** \`${details.userId || 'N/A'}\``,
      `• **Quest:** \`${details.questId || details.questName || details.title}\``,
      `• **Solve Count:** \`${Math.max(1, solveCount)}\``,
    ].join('\n'),
    color: 0x2b2d31,
  };

  const detailEmbed = buildQuestDropEmbed(
    {
      ...details,
      forceCompletedProgress: true,
    },
    bot
  );

  return [summaryEmbed, detailEmbed];
}

export function computeQuestTop10Entries(bot: StoredBot): Array<QuestLeaderboardEntry & { userId?: string }> {
  const logs = bot.questConfig?.completedLogs || [];
  const byUser = new Map<string, { userId?: string; username: string; count: number }>();
  for (const log of logs) {
    const key = log.userId || log.userTag || 'member';
    const cur = byUser.get(key);
    if (cur) {
      cur.count += 1;
    } else {
      byUser.set(key, {
        userId: log.userId,
        username: log.userTag || log.userId || 'Member',
        count: 1,
      });
    }
  }
  return Array.from(byUser.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)
    .map((item, idx) => ({
      rank: idx + 1,
      userId: item.userId,
      username: item.username,
      count: item.count,
    }));
}

export function buildQuestSuitePanelPayload(bot: StoredBot, pngBuffer?: Buffer): CommandExecutionResult {
  const v2Rows: unknown[] = [
    {
      type: 12,
      items: [{ media: { url: 'attachment://top10_quests.png' } }],
    },
    { type: 14, divider: true, spacing: 1 },
    {
      type: 9,
      components: [{ type: 10, content: '🏆 **Quest**' }],
      accessory: { type: 2, style: 2, label: 'Quest', emoji: { name: '🏆' }, custom_id: 'aegis_qsuite_quests' },
    },
    { type: 14, divider: true, spacing: 1 },
    {
      type: 9,
      components: [{ type: 10, content: '🚀 **Auto-Complete**' }],
      accessory: { type: 2, style: 2, label: 'Auto-Complete', emoji: { name: '🚀' }, custom_id: 'aegis_qsuite_auto' },
    },
    { type: 14, divider: true, spacing: 1 },
    {
      type: 9,
      components: [{ type: 10, content: '💎 **Nitro**' }],
      accessory: { type: 2, style: 2, label: 'Nitro', emoji: { name: '💎' }, custom_id: 'aegis_qsuite_nitro' },
    },
    { type: 14, divider: true, spacing: 1 },
    {
      type: 9,
      components: [{ type: 10, content: '🔺 **Boost**' }],
      accessory: { type: 2, style: 2, label: 'Boost', emoji: { name: '🔺' }, custom_id: 'aegis_qsuite_boosts' },
    },
    { type: 14, divider: true, spacing: 1 },
    {
      type: 9,
      components: [{ type: 10, content: '🪪 **Profile**' }],
      accessory: { type: 2, style: 2, label: 'Profile', emoji: { name: '🪪' }, custom_id: 'aegis_qsuite_profile' },
    },
  ];

  const fallbackComponents = [
    {
      type: 1,
      components: [
        { type: 2, style: 2, label: 'Quest', emoji: { name: '🏆' }, custom_id: 'aegis_qsuite_quests' },
        { type: 2, style: 2, label: 'Auto-Complete', emoji: { name: '🚀' }, custom_id: 'aegis_qsuite_auto' },
        { type: 2, style: 2, label: 'Nitro', emoji: { name: '💎' }, custom_id: 'aegis_qsuite_nitro' },
      ],
    },
    {
      type: 1,
      components: [
        { type: 2, style: 2, label: 'Boost', emoji: { name: '🔺' }, custom_id: 'aegis_qsuite_boosts' },
        { type: 2, style: 2, label: 'Profile', emoji: { name: '🪪' }, custom_id: 'aegis_qsuite_profile' },
      ],
    },
  ];

  if (pngBuffer) {
    return {
      handled: true,
      reply: '',
      flags: 32768,
      rawComponentsV2: [
        {
          type: 17,
          accent_color: 0x3b82f6,
          components: v2Rows,
        },
      ],
      components: fallbackComponents,
      embed: {
        title: 'TOP 10 USERS — Quests Control',
        description: '**Quest** · **Auto-Complete** · **Nitro** · **Boost** · **Profile**',
        color: 0x0f172a,
        image: { url: 'attachment://top10_quests.png' },
        footer: { text: `AEGIS — ${bot.name}` },
      },
      fileAttachment: {
        name: 'top10_quests.png',
        buffer: pngBuffer,
        mimeType: 'image/png',
      },
    };
  }

  return {
    handled: true,
    reply: '',
    embed: {
      title: 'TOP 10 USERS — Quests Control',
      description: [
        '🏆 **Quest**',
        '🚀 **Auto-Complete**',
        '💎 **Nitro**',
        '🔺 **Boost**',
        '🪪 **Profile**',
      ].join('\n'),
      color: 0x0f172a,
      footer: { text: `AEGIS — ${bot.name}` },
    },
    components: fallbackComponents,
  };
}

async function sendQuestSuitePanelInternal(
  bot: StoredBot,
  channelId: string,
  botToken: string,
  saveCb: () => void
): Promise<{ ok: boolean; error?: string; messageId?: string; channelId?: string }> {
  const topEntries = computeQuestTop10Entries(bot);
  await Promise.all(
    topEntries.map(async (entry) => {
      if (entry.userId && /^\d{15,22}$/.test(entry.userId)) {
        const uRes = await discordApiFetch(`/users/${entry.userId}`, botToken);
        if (uRes.ok && uRes.data && typeof uRes.data === 'object') {
          const u = uRes.data as { id?: string; username?: string; global_name?: string; avatar?: string | null };
          if (u.global_name || u.username) entry.username = u.global_name || u.username || entry.username;
          if (u.avatar && u.id) {
            entry.avatarUrl = `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=128`;
          }
        }
      }
    })
  );

  let pngBuffer: Buffer | undefined;
  try {
    pngBuffer = await renderQuestTop10Png(topEntries, 'AEGIS — Quest completers');
  } catch (err) {
    appendBotLog(bot, `[QuestPanelPNG] ${err instanceof Error ? err.message : 'PNG render failed'}`, saveCb);
  }

  const v2Payload = buildQuestSuitePanelPayload(bot, pngBuffer);
  const sentV2 = await sendDiscordPayload(channelId, botToken, v2Payload);
  if (sentV2?.id) {
    appendBotLog(bot, `[WebPanel] Sent Quest Panel (Components V2) to #${channelId}`, saveCb);
    return { ok: true, messageId: sentV2.id, channelId };
  }

  // Classic fallback with exact same PNG + 5 exact button labels if Components V2 rejected
  const fallbackPayload: CommandExecutionResult = {
    handled: true,
    reply: '',
    embed: v2Payload.embed,
    components: v2Payload.components,
    fileAttachment: v2Payload.fileAttachment,
  };
  const sentFallback = await sendDiscordPayload(channelId, botToken, fallbackPayload);
  if (sentFallback?.id) {
    appendBotLog(bot, `[WebPanel] Sent Quest Panel (fallback) to #${channelId}`, saveCb);
    return { ok: true, messageId: sentFallback.id, channelId };
  }
  return {
    ok: false,
    error:
      sentFallback?.error ||
      sentV2?.error ||
      'تعذر إرسال اللوحة إلى هذا الروم. تأكد من أن البوت داخل السيرفر ويملك صلاحية Send Messages و Attach Files و Embed Links.',
  };
}

export async function sendQuestSuitePanelToChannel(
  bot: StoredBot,
  channelId: string,
  sessionSecret: string | string[],
  saveCb: () => void
): Promise<{ ok: boolean; error?: string; messageId?: string; channelId?: string }> {
  const cleanChannelId = channelId.trim();
  if (!/^\d{17,20}$/.test(cleanChannelId)) {
    return { ok: false, error: 'أدخل آيدي روم دسكورد صحيح (17 إلى 20 رقم).' };
  }
  if (!bot.encryptedToken) {
    return { ok: false, error: 'اربط توكن بوت الكويستات أولاً قبل إرسال اللوحة.' };
  }
  const botToken = decryptBotToken(bot.encryptedToken, sessionSecret);
  if (!botToken) {
    return { ok: false, error: 'تعذر فك تشفير توكن البوت.' };
  }
  return sendQuestSuitePanelInternal(bot, cleanChannelId, botToken, saveCb);
}

export async function sendOwnerQuestAnnouncement(
  bot: StoredBot,
  eventType: 'drop' | 'complete',
  details: {
    title: string;
    questName?: string;
    gameTitle?: string;
    publisher?: string;
    reward?: string;
    rewards?: string[];
    taskType?: string;
    targetSeconds?: number;
    currentSeconds?: number;
    tasks?: DiscordQuestTaskInfo[];
    enrolledAt?: string | null;
    expiresAt?: string;
    thumbnailUrl?: string;
    bannerUrl?: string;
    userTag?: string;
    userId?: string;
    questId?: string;
    force?: boolean;
  },
  sessionSecret: string | string[],
  saveCb: () => void
): Promise<{ ok: boolean; error?: string; channelId?: string }> {
  ensureBotStatefulDefaults(bot);
  const cfg = bot.questConfig || {
    notifyOnDrop: true,
    notifyOnComplete: true,
    announcedQuestIds: [],
    completedLogs: [],
  };
  bot.questConfig = cfg;

  if (!details.force) {
    if (eventType === 'drop' && cfg.notifyOnDrop === false) {
      return { ok: false, error: 'تنبيهات نزول الكويستات التلقائية موقفة حالياً.' };
    }
    if (eventType === 'complete' && cfg.notifyOnComplete === false) {
      return { ok: false, error: 'إشعارات إكمال الكويستات التلقائية موقفة حالياً.' };
    }
  }

  const targetChannelId =
    eventType === 'drop' ? cfg.questDropChannelId : cfg.questCompleteChannelId;

  let solveCount = 1;
  if (eventType === 'complete') {
    cfg.completedLogs = cfg.completedLogs || [];
    cfg.completedLogs.unshift({
      id: `qlog_${crypto.randomBytes(4).toString('hex')}`,
      userId: details.userId,
      questName: details.title,
      rewardName: details.reward,
      userTag: details.userTag || 'Discord User',
      completedAt: new Date().toISOString(),
    });
    if (cfg.completedLogs.length > 40) {
      cfg.completedLogs = cfg.completedLogs.slice(0, 40);
    }
    solveCount = cfg.completedLogs.filter(
      (l) =>
        (details.userId && l.userId === details.userId) ||
        (details.userTag && l.userTag === details.userTag)
    ).length;
  } else if (details.questId) {
    cfg.announcedQuestIds = cfg.announcedQuestIds || [];
    if (!cfg.announcedQuestIds.includes(details.questId)) {
      cfg.announcedQuestIds.unshift(details.questId);
      if (cfg.announcedQuestIds.length > 150) {
        cfg.announcedQuestIds = cfg.announcedQuestIds.slice(0, 150);
      }
    }
  }

  if (!targetChannelId) {
    saveCb();
    return {
      ok: false,
      error:
        eventType === 'drop'
          ? 'لم يتم تحديد روم تنبيهات نزول الكويستات في إعدادات البوت.'
          : 'لم يتم تحديد روم إشعارات إكمال المهام في إعدادات البوت.',
    };
  }

  if (!bot.encryptedToken) {
    saveCb();
    return { ok: false, error: 'البوت لا يملك توكن Discord نشط لإرسال الإشعار.' };
  }

  const botToken = decryptBotToken(bot.encryptedToken, sessionSecret);
  if (!botToken) {
    saveCb();
    return { ok: false, error: 'تعذر فك تشفير توكن البوت.' };
  }

  const mentionPrefix =
    eventType === 'drop'
      ? cfg.mentionMode === 'everyone'
        ? '@everyone'
        : cfg.mentionMode === 'here'
          ? '@here'
          : cfg.mentionMode === 'role' && cfg.mentionRoleId
            ? `<@&${cfg.mentionRoleId}>`
            : ''
      : '';

  const sent = await sendDiscordPayload(
    targetChannelId,
    botToken,
    eventType === 'drop'
      ? {
          handled: true,
          reply: mentionPrefix,
          embed: buildQuestDropEmbed(details, bot),
        }
      : {
          handled: true,
          reply: '',
          embeds: buildQuestCompleteEmbeds(details, bot, solveCount),
        }
  );

  if (sent?.id) {
    cfg.lastScanError = undefined;
    appendBotLog(
      bot,
      `[Quests:${eventType.toUpperCase()}] Sent "${details.title}" to #${targetChannelId}.`,
      saveCb
    );
    return { ok: true, channelId: targetChannelId };
  }
  saveCb();
  return { ok: false, error: 'تعذر إرسال الرسالة للروم المحدد — تأكد من صلاحية البوت (Send Messages & Embed Links).' };
}

export async function checkOwnerQuestDropsWithToken(
  bot: StoredBot,
  rawUserToken: string,
  sessionSecret: string | string[],
  saveCb: () => void
): Promise<{ discovered: number; announced: number; titles: string[]; error?: string }> {
  ensureBotStatefulDefaults(bot);
  const cfg = bot.questConfig || {
    notifyOnDrop: true,
    notifyOnComplete: true,
    announcedQuestIds: [],
    completedLogs: [],
  };
  bot.questConfig = cfg;
  cfg.announcedQuestIds = cfg.announcedQuestIds || [];

  const fetched = await fetchDiscordQuests(rawUserToken);
  const active = fetched.quests.filter((q) => !q.completed);
  cfg.lastScannedAt = new Date().toISOString();
  cfg.lastScanCount = active.length;

  const fresh = active.filter((q) => !cfg.announcedQuestIds!.includes(q.id));
  const titles: string[] = [];
  let announced = 0;
  let lastError: string | undefined;

  if (!cfg.questDropChannelId) {
    lastError = 'اختر "روم تنبيهات نزول الكويستات" أولاً ليتم النشر فيه تلقائياً.';
    cfg.lastScanError = lastError;
    saveCb();
    return { discovered: active.length, announced: 0, titles: [], error: lastError };
  }

  for (const q of fresh.slice(0, 6)) {
    const res = await sendOwnerQuestAnnouncement(
      bot,
      'drop',
      {
        questId: q.id,
        title: q.questName,
        questName: q.questName,
        gameTitle: q.gameTitle,
        publisher: q.publisher,
        reward: q.rewardName || q.gameTitle,
        rewards: q.rewards,
        taskType: q.taskType,
        targetSeconds: q.targetSeconds,
        currentSeconds: q.currentSeconds,
        tasks: q.tasks,
        enrolledAt: q.enrolledAt,
        expiresAt: q.expiresAt,
        thumbnailUrl: q.thumbnailUrl,
        bannerUrl: q.bannerUrl,
        force: true,
      },
      sessionSecret,
      saveCb
    );
    titles.push(q.questName);
    if (res.ok) {
      announced += 1;
    } else if (res.error) {
      lastError = res.error;
    }
  }

  cfg.lastScanError = lastError;
  saveCb();
  return { discovered: active.length, announced, titles, ...(lastError ? { error: lastError } : {}) };
}

