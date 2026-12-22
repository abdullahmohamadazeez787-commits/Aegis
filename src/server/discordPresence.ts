import type {
  DiscordAccountStatusConfig,
  DiscordActivityType,
  DiscordOnlineStatus,
  DiscordPresencePlatform,
  DiscordVoicePinConfig,
  MusicTrack,
} from '../types/cloud.ts';

interface UserPresenceSocketEntry {
  tokenKey: string;
  rawToken: string;
  isBot: boolean;
  platformHint?: DiscordPresencePlatform;
  ws: WebSocket | null;
  ready: boolean;
  stopped: boolean;
  persistentReconnect: boolean;
  lastSeq: number | null;
  heartbeatTimer: ReturnType<typeof setInterval> | null;
  idleCloseTimer: ReturnType<typeof setTimeout> | null;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  pendingPayload: unknown | null;
  lastPayload: unknown | null;
  onStatus?: (status: string) => void;
}

const activeUserPresences = new Map<string, UserPresenceSocketEntry>();
const externalAssetCache = new Map<string, string>();
let tokenResolver: ((userId: string, savedTokenId: string) => string | null) | null = null;
let liveBotPresenceHook: ((userId: string, savedTokenId: string, payload: unknown) => boolean) | null = null;

export function registerLiveBotPresenceHook(
  fn: (userId: string, savedTokenId: string, payload: unknown) => boolean
) {
  liveBotPresenceHook = fn;
}

export interface OAuthPresenceCredentials {
  accessToken: string;
  scopes: string[];
  appId?: string;
}

interface HeadlessSessionEntry {
  userId: string;
  sessionToken?: string;
  refreshTimer: ReturnType<typeof setInterval> | null;
}

const activeHeadlessSessions = new Map<string, HeadlessSessionEntry>();
let oauthPresenceResolver: ((userId: string) => Promise<OAuthPresenceCredentials | null>) | null = null;

export function registerPresenceTokenResolver(
  fn: (userId: string, savedTokenId: string) => string | null
) {
  tokenResolver = fn;
}

export function registerOAuthPresenceResolver(
  fn: (userId: string) => Promise<OAuthPresenceCredentials | null>
) {
  oauthPresenceResolver = fn;
}

export function resolveSavedUserToken(userId: string, savedTokenId?: string): string | null {
  if (!tokenResolver || !savedTokenId) return null;
  return tokenResolver(userId, savedTokenId);
}

async function stopOAuthHeadlessSession(userId: string, accessToken?: string) {
  const entry = activeHeadlessSessions.get(userId);
  if (!entry) return;
  if (entry.refreshTimer) clearInterval(entry.refreshTimer);
  activeHeadlessSessions.delete(userId);
  if (entry.sessionToken && accessToken) {
    try {
      await fetch('https://discord.com/api/v10/users/@me/headless-sessions/delete', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token: entry.sessionToken }),
        signal: AbortSignal.timeout(4500),
      });
    } catch {
      // ignore cleanup failures
    }
  }
}

async function upsertOAuthHeadlessSession(opts: {
  userId: string;
  creds: OAuthPresenceCredentials;
  track: MusicTrack;
  positionSec?: number;
  appId?: string;
  externalAssetPath?: string;
}): Promise<{ ok: boolean; statusCode?: string }> {
  const effectiveAppId = opts.creds.appId || opts.appId || '';
  if (!effectiveAppId) {
    return { ok: false, statusCode: 'oauth-restricted' };
  }
  const now = Date.now();
  const posMs = Math.max(0, Math.floor(opts.positionSec || 0) * 1000);
  const durMs = Math.max(15_000, Math.floor(opts.track.durationSec || 180) * 1000);
  const start = Math.max(0, now - posMs);
  const end = start + durMs;

  const prev = activeHeadlessSessions.get(opts.userId);
  const activity: Record<string, unknown> = {
    name: opts.track.title.slice(0, 128),
    type: 2,
    application_id: effectiveAppId,
    platform: 'desktop',
    details: opts.track.title.slice(0, 128),
    state: opts.track.artist.slice(0, 128),
    timestamps: { start, end },
  };
  if (opts.externalAssetPath) {
    activity.assets = {
      large_image: opts.externalAssetPath,
      large_text: `${opts.track.title} — ${opts.track.artist}`.slice(0, 128),
    };
  }

  try {
    const res = await fetch('https://discord.com/api/v10/users/@me/headless-sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${opts.creds.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        activities: [activity],
        ...(prev?.sessionToken ? { token: prev.sessionToken } : {}),
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          statusCode: opts.creds.scopes.includes('activities.write')
            ? 'oauth-restricted'
            : 'oauth-scope-needed',
        };
      }
      return { ok: false, statusCode: 'oauth-restricted' };
    }

    const data = (await res.json().catch(() => ({}))) as { token?: string };
    const sessionToken = data?.token || prev?.sessionToken;
    if (prev?.refreshTimer) clearInterval(prev.refreshTimer);

    const refreshTimer = setInterval(() => {
      void fetch('https://discord.com/api/v10/users/@me/headless-sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${opts.creds.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          activities: [activity],
          ...(sessionToken ? { token: sessionToken } : {}),
        }),
      }).catch(() => undefined);
    }, 14 * 60 * 1000);

    activeHeadlessSessions.set(opts.userId, {
      userId: opts.userId,
      sessionToken,
      refreshTimer,
    });
    return { ok: true, statusCode: 'oauth-active' };
  } catch {
    return { ok: false, statusCode: 'oauth-restricted' };
  }
}

async function resolveDiscordExternalAsset(
  appId: string | undefined,
  botToken: string | undefined,
  artworkUrl: string | undefined
): Promise<string | undefined> {
  if (!appId || !botToken || !artworkUrl || !/^https?:\/\//i.test(artworkUrl)) {
    return undefined;
  }
  const cacheKey = `${appId}:${artworkUrl}`;
  const cached = externalAssetCache.get(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetch(`https://discord.com/api/v10/applications/${appId}/external-assets`, {
      method: 'POST',
      headers: {
        Authorization: `Bot ${botToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ urls: [artworkUrl] }),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return undefined;
    const arr = (await res.json().catch(() => [])) as Array<{ external_asset_path?: string }>;
    const rawPath = arr?.[0]?.external_asset_path;
    if (!rawPath) return undefined;
    const formatted = rawPath.startsWith('mp:') ? rawPath : `mp:${rawPath}`;
    if (externalAssetCache.size > 200) {
      externalAssetCache.clear();
    }
    externalAssetCache.set(cacheKey, formatted);
    return formatted;
  } catch {
    return undefined;
  }
}

export function normalizeDiscordStreamUrl(url?: string): string {
  const clean = (url || '').trim();
  if (/^https:\/\/(www\.)?twitch\.tv\/[a-zA-Z0-9_]{2,}/i.test(clean)) {
    return clean;
  }
  if (/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(clean)) {
    return clean;
  }
  return 'https://www.twitch.tv/aegiscloud';
}

export function buildListeningPresencePayload(opts: {
  isPlaying: boolean;
  track: MusicTrack | null;
  positionSec?: number;
  appId?: string;
  externalAssetPath?: string;
}) {
  if (!opts.isPlaying || !opts.track) {
    return {
      op: 3,
      d: {
        since: null,
        activities: [],
        status: 'online',
        afk: false,
      },
    };
  }

  const now = Date.now();
  const posMs = Math.max(0, Math.floor(opts.positionSec || 0) * 1000);
  const durMs = Math.max(15_000, Math.floor(opts.track.durationSec || 180) * 1000);
  const start = Math.max(0, now - posMs);
  const end = start + durMs;

  return {
    op: 3,
    d: {
      since: now,
      activities: [
        {
          name: opts.track.title.slice(0, 128),
          type: 2, // Listening
          ...(opts.appId ? { application_id: opts.appId } : {}),
          details: opts.track.title.slice(0, 128),
          state: opts.track.artist.slice(0, 128),
          timestamps: {
            start,
            end,
          },
          ...(opts.externalAssetPath
            ? {
                assets: {
                  large_image: opts.externalAssetPath,
                  large_text: `${opts.track.title} — ${opts.track.artist}`.slice(0, 128),
                },
              }
            : {}),
        },
      ],
      status: 'online',
      afk: false,
    },
  };
}

export function buildAccountActivityPresencePayload(opts: {
  enabled: boolean;
  onlineStatus: DiscordOnlineStatus;
  activityType: DiscordActivityType;
  name: string;
  details?: string;
  state?: string;
  streamUrl?: string;
  customEmoji?: string;
  useTimestamps?: boolean;
  platformHint?: DiscordPresencePlatform;
  appId?: string;
  externalAssetPath?: string;
}) {
  if (!opts.enabled) {
    return {
      op: 3,
      d: {
        since: null,
        activities: [],
        status: 'online',
        afk: false,
      },
    };
  }

  const now = Date.now();
  const status = opts.onlineStatus || 'online';
  const cleanName = (opts.name || (opts.platformHint === 'vr' ? 'Meta Quest 3' : 'ايجيس')).trim().slice(0, 128);
  const cleanDetails = (opts.details || '').trim().slice(0, 128);
  const cleanState = (opts.state || '').trim().slice(0, 128);

  if (opts.activityType === 4) {
    return {
      op: 3,
      d: {
        since: null,
        activities: [
          {
            name: 'Custom Status',
            type: 4,
            state: (cleanState || cleanDetails || cleanName).slice(0, 128),
            ...(opts.customEmoji ? { emoji: { name: opts.customEmoji.trim().slice(0, 32) } } : {}),
          },
        ],
        status,
        afk: status === 'idle',
      },
    };
  }

  const activity: Record<string, unknown> = {
    name: cleanName,
    type: opts.activityType,
    ...(opts.platformHint && opts.platformHint !== 'desktop' ? { platform: opts.platformHint } : {}),
    ...(opts.appId ? { application_id: opts.appId } : {}),
    ...(cleanDetails ? { details: cleanDetails } : {}),
    ...(cleanState ? { state: cleanState } : {}),
  };

  if (opts.activityType === 1) {
    activity.url = normalizeDiscordStreamUrl(opts.streamUrl);
  }

  if (opts.useTimestamps) {
    activity.timestamps = { start: now };
  }

  if (opts.externalAssetPath) {
    activity.assets = {
      large_image: opts.externalAssetPath,
      large_text: (cleanDetails || cleanName).slice(0, 128),
    };
  }

  return {
    op: 3,
    d: {
      since: now,
      activities: [activity],
      status,
      afk: status === 'idle',
    },
  };
}

function closeUserPresenceEntry(tokenKey: string) {
  const entry = activeUserPresences.get(tokenKey);
  if (!entry) return;
  entry.stopped = true;
  if (entry.heartbeatTimer) clearInterval(entry.heartbeatTimer);
  if (entry.idleCloseTimer) clearTimeout(entry.idleCloseTimer);
  if (entry.reconnectTimer) clearTimeout(entry.reconnectTimer);
  try {
    entry.ws?.close(1000);
  } catch {
    // ignore
  }
  activeUserPresences.delete(tokenKey);
}

function ensureUserPresenceSocket(
  tokenKey: string,
  rawToken: string,
  initialPayload: unknown,
  onStatus?: (status: string) => void,
  persistentReconnect = false,
  isBot = false,
  platformHint?: DiscordPresencePlatform
) {
  const existing = activeUserPresences.get(tokenKey);
  if (
    existing &&
    !existing.stopped &&
    existing.ws &&
    existing.ws.readyState <= WebSocket.OPEN &&
    existing.isBot === isBot &&
    existing.platformHint === platformHint
  ) {
    existing.rawToken = rawToken;
    existing.onStatus = onStatus;
    existing.persistentReconnect = persistentReconnect;
    existing.lastPayload = initialPayload;
    if (existing.idleCloseTimer) {
      clearTimeout(existing.idleCloseTimer);
      existing.idleCloseTimer = null;
    }
    if (existing.ready && existing.ws.readyState === WebSocket.OPEN) {
      try {
        existing.ws.send(JSON.stringify(initialPayload));
      } catch {
        existing.pendingPayload = initialPayload;
      }
    } else {
      existing.pendingPayload = initialPayload;
    }
    return;
  }

  closeUserPresenceEntry(tokenKey);

  const entry: UserPresenceSocketEntry = {
    tokenKey,
    rawToken,
    isBot,
    platformHint,
    ws: null,
    ready: false,
    stopped: false,
    persistentReconnect,
    lastSeq: null,
    heartbeatTimer: null,
    idleCloseTimer: null,
    reconnectTimer: null,
    pendingPayload: initialPayload,
    lastPayload: initialPayload,
    onStatus,
  };
  activeUserPresences.set(tokenKey, entry);

  const ws = new WebSocket('wss://gateway.discord.gg/?v=10&encoding=json');
  entry.ws = ws;

  ws.addEventListener('message', (ev) => {
    if (entry.stopped) return;
    let pkt: { op: number; d?: unknown; s?: number | null; t?: string | null };
    try {
      pkt = JSON.parse(String(ev.data));
    } catch {
      return;
    }
    if (typeof pkt.s === 'number') {
      entry.lastSeq = pkt.s;
    }

    if (pkt.op === 10) {
      const hello = pkt.d as { heartbeat_interval?: number };
      const interval = Math.max(10_000, hello?.heartbeat_interval || 41_250);
      if (entry.heartbeatTimer) clearInterval(entry.heartbeatTimer);
      const sendHb = () => {
        if (entry.stopped || ws.readyState !== WebSocket.OPEN) return;
        ws.send(JSON.stringify({ op: 1, d: entry.lastSeq }));
      };
      entry.heartbeatTimer = setInterval(sendHb, interval);
      setTimeout(sendHb, 1000);

      const formattedToken = isBot
        ? rawToken.trim().startsWith('Bot ')
          ? rawToken.trim()
          : `Bot ${rawToken.trim()}`
        : rawToken.replace(/^Bot\s+/i, '').trim();

      const properties =
        platformHint === 'vr'
          ? { os: 'android', browser: 'Discord VR', device: 'Meta Quest 3' }
          : platformHint === 'mobile'
            ? { os: 'iOS', browser: 'Discord iOS', device: 'iPhone' }
            : isBot
              ? { os: 'linux', browser: 'AEGISCloud', device: 'AEGISCloud' }
              : { os: 'Windows', browser: 'Chrome', device: '' };

      ws.send(
        JSON.stringify({
          op: 2,
          d: {
            token: formattedToken,
            ...(isBot ? { intents: 1 } : {}),
            properties,
            presence:
              (entry.pendingPayload as { d?: unknown })?.d || {
                since: null,
                activities: [],
                status: 'online',
                afk: false,
              },
          },
        })
      );
    } else if (pkt.op === 1) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ op: 1, d: entry.lastSeq }));
      }
    } else if (pkt.op === 0 && pkt.t === 'READY') {
      entry.ready = true;
      if (entry.pendingPayload && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(entry.pendingPayload));
        entry.pendingPayload = null;
      }
      entry.onStatus?.('active');
    } else if (pkt.op === 7 || pkt.op === 9) {
      try {
        ws.close(4000);
      } catch {
        // ignore
      }
    }
  });

  ws.addEventListener('close', (ev) => {
    if (entry.heartbeatTimer) clearInterval(entry.heartbeatTimer);
    if (entry.idleCloseTimer) clearTimeout(entry.idleCloseTimer);
    const wasStopped = entry.stopped;
    if (activeUserPresences.get(tokenKey) === entry) {
      activeUserPresences.delete(tokenKey);
    }
    if (ev.code === 4004) {
      entry.onStatus?.('invalid-token');
      return;
    }
    if (!wasStopped && entry.persistentReconnect && entry.lastPayload) {
      entry.reconnectTimer = setTimeout(() => {
        ensureUserPresenceSocket(
          tokenKey,
          rawToken,
          entry.lastPayload,
          entry.onStatus,
          true,
          isBot,
          platformHint
        );
      }, 4500);
    }
  });

  ws.addEventListener('error', () => {
    entry.onStatus?.('connecting');
  });
}

export async function syncUserAccountMusicPresence(opts: {
  userId: string;
  presenceMode?: 'auto' | 'oauth' | 'token';
  savedTokenId?: string;
  enabled?: boolean;
  isPlaying: boolean;
  track: MusicTrack | null;
  positionSec?: number;
  appId?: string;
  botToken?: string;
  onStatusChange?: (status: string) => void;
}) {
  const mode = opts.presenceMode || (opts.savedTokenId ? 'auto' : 'oauth');
  const tokenKey = `music:${opts.userId}:${opts.savedTokenId || 'none'}`;
  const oauthCreds = oauthPresenceResolver ? await oauthPresenceResolver(opts.userId) : null;

  if (!opts.enabled) {
    await stopOAuthHeadlessSession(opts.userId, oauthCreds?.accessToken);
    const existing = activeUserPresences.get(tokenKey);
    if (existing) {
      const clearPayload = buildListeningPresencePayload({ isPlaying: false, track: null });
      if (existing.ws && existing.ws.readyState === WebSocket.OPEN) {
        try {
          existing.ws.send(JSON.stringify(clearPayload));
        } catch {
          // ignore
        }
      }
      closeUserPresenceEntry(tokenKey);
    }
    return;
  }

  const externalAssetPath =
    opts.isPlaying && opts.track
      ? await resolveDiscordExternalAsset(opts.appId, opts.botToken, opts.track.artworkUrl)
      : undefined;

  // 1) Try Discord Account OAuth Headless Session FIRST when mode is 'oauth' or 'auto'
  if (mode === 'oauth' || mode === 'auto') {
    if (!opts.isPlaying || !opts.track) {
      await stopOAuthHeadlessSession(opts.userId, oauthCreds?.accessToken);
      if (mode === 'oauth' || !opts.savedTokenId) {
        if (!oauthCreds) {
          opts.onStatusChange?.('oauth-scope-needed');
        } else if (!oauthCreds.scopes.includes('activities.write')) {
          opts.onStatusChange?.('oauth-scope-needed');
        } else {
          opts.onStatusChange?.('oauth-ready');
        }
        return;
      }
    } else if (oauthCreds) {
      if (oauthCreds.scopes.includes('activities.write')) {
        const res = await upsertOAuthHeadlessSession({
          userId: opts.userId,
          creds: oauthCreds,
          track: opts.track,
          positionSec: opts.positionSec,
          appId: opts.appId,
          externalAssetPath,
        });
        if (res.ok) {
          closeUserPresenceEntry(tokenKey);
          opts.onStatusChange?.('oauth-active');
          return;
        }
        if (mode === 'oauth' || !opts.savedTokenId) {
          opts.onStatusChange?.(res.statusCode || 'oauth-restricted');
          return;
        }
      } else if (mode === 'oauth' || !opts.savedTokenId) {
        opts.onStatusChange?.('oauth-scope-needed');
        return;
      }
    } else if (mode === 'oauth' || !opts.savedTokenId) {
      opts.onStatusChange?.('oauth-scope-needed');
      return;
    }
  }

  // 2) Saved User Token Gateway Presence fallback or explicit token mode
  if (!opts.savedTokenId) {
    opts.onStatusChange?.('missing-token');
    return;
  }

  const rawToken = resolveSavedUserToken(opts.userId, opts.savedTokenId);
  if (!rawToken) {
    opts.onStatusChange?.('missing-token');
    return;
  }

  const cleanUserToken = rawToken.replace(/^Bot\s+/i, '').trim();
  const payload = buildListeningPresencePayload({
    isPlaying: opts.isPlaying,
    track: opts.track,
    positionSec: opts.positionSec,
    appId: opts.appId,
    externalAssetPath,
  });

  ensureUserPresenceSocket(tokenKey, cleanUserToken, payload, opts.onStatusChange, Boolean(opts.isPlaying));

  if (!opts.isPlaying || !opts.track) {
    const entry = activeUserPresences.get(tokenKey);
    if (entry) {
      entry.idleCloseTimer = setTimeout(() => {
        closeUserPresenceEntry(tokenKey);
      }, 120_000);
    }
  }
}

export async function syncStandaloneAccountStatus(opts: {
  config: DiscordAccountStatusConfig;
  isBotToken?: boolean;
  appId?: string;
  botToken?: string;
  onStatusChange?: (status: 'active' | 'connecting' | 'invalid-token' | 'disabled') => void;
}) {
  const { config } = opts;
  const tokenKey = `status:${config.userId}:${config.savedTokenId}`;
  const isBot = Boolean(opts.isBotToken ?? config.tokenType === 'bot');

  if (!config.enabled) {
    const clearPayload = buildAccountActivityPresencePayload({
      enabled: false,
      onlineStatus: 'online',
      activityType: 0,
      name: '',
    });
    if (isBot && liveBotPresenceHook?.(config.userId, config.savedTokenId, clearPayload)) {
      closeUserPresenceEntry(tokenKey);
      opts.onStatusChange?.('disabled');
      return;
    }
    const existing = activeUserPresences.get(tokenKey);
    if (existing) {
      if (existing.ws && existing.ws.readyState === WebSocket.OPEN) {
        try {
          existing.ws.send(JSON.stringify(clearPayload));
        } catch {
          // ignore
        }
      }
      closeUserPresenceEntry(tokenKey);
    }
    opts.onStatusChange?.('disabled');
    return;
  }

  const externalAssetPath = config.largeImageUrl
    ? await resolveDiscordExternalAsset(opts.appId, opts.botToken, config.largeImageUrl)
    : undefined;

  const payload = buildAccountActivityPresencePayload({
    enabled: true,
    onlineStatus: config.onlineStatus,
    activityType: config.activityType,
    name: config.name,
    details: config.details,
    state: config.state,
    streamUrl: config.streamUrl,
    customEmoji: config.customEmoji,
    useTimestamps: config.useTimestamps,
    platformHint: config.platformHint,
    appId: opts.appId,
    externalAssetPath,
  });

  if (isBot && liveBotPresenceHook?.(config.userId, config.savedTokenId, payload)) {
    closeUserPresenceEntry(tokenKey);
    opts.onStatusChange?.('active');
    return;
  }

  const rawToken = resolveSavedUserToken(config.userId, config.savedTokenId);
  if (!rawToken) {
    opts.onStatusChange?.('invalid-token');
    return;
  }

  const cleanToken = isBot
    ? rawToken.trim().startsWith('Bot ')
      ? rawToken.trim()
      : `Bot ${rawToken.trim()}`
    : rawToken.replace(/^Bot\s+/i, '').trim();

  ensureUserPresenceSocket(
    tokenKey,
    cleanToken,
    payload,
    (st) => {
      if (st === 'active' || st === 'invalid-token' || st === 'connecting') {
        opts.onStatusChange?.(st);
      }
    },
    true,
    isBot,
    config.platformHint
  );
}

export function resumeAllSavedAccountStatuses(
  configs: DiscordAccountStatusConfig[],
  getBotAppCredentials: (userId: string) => { appId?: string; botToken?: string },
  saveCb: () => void
) {
  for (const cfg of configs) {
    if (!cfg.enabled) continue;
    const creds = getBotAppCredentials(cfg.userId);
    void syncStandaloneAccountStatus({
      config: cfg,
      appId: creds.appId,
      botToken: creds.botToken,
      onStatusChange: (statusState) => {
        cfg.statusState = statusState;
        if (statusState === 'invalid-token') {
          cfg.enabled = false;
        }
        saveCb();
      },
    });
  }
}

interface VoicePinSocketEntry {
  tokenKey: string;
  rawToken: string;
  ws: WebSocket | null;
  ready: boolean;
  stopped: boolean;
  selfUserId?: string;
  lastSeq: number | null;
  heartbeatTimer: ReturnType<typeof setInterval> | null;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  config: DiscordVoicePinConfig;
  onStatusChange?: (status: 'pinned' | 'connecting' | 'invalid-token' | 'disabled') => void;
}

const activeVoicePins = new Map<string, VoicePinSocketEntry>();

function closeVoicePinEntry(tokenKey: string) {
  const entry = activeVoicePins.get(tokenKey);
  if (!entry) return;
  entry.stopped = true;
  if (entry.heartbeatTimer) clearInterval(entry.heartbeatTimer);
  if (entry.reconnectTimer) clearTimeout(entry.reconnectTimer);
  try {
    if (entry.ws && entry.ws.readyState === WebSocket.OPEN && entry.config.guildId) {
      entry.ws.send(
        JSON.stringify({
          op: 4,
          d: {
            guild_id: entry.config.guildId,
            channel_id: null,
            self_mute: false,
            self_deaf: false,
          },
        })
      );
    }
    entry.ws?.close(1000);
  } catch {
    // ignore
  }
  activeVoicePins.delete(tokenKey);
}

function sendVoicePinState(entry: VoicePinSocketEntry) {
  if (!entry.ws || entry.ws.readyState !== WebSocket.OPEN || entry.stopped) return;
  entry.ws.send(
    JSON.stringify({
      op: 4,
      d: {
        guild_id: entry.config.guildId,
        channel_id: entry.config.channelId,
        self_mute: Boolean(entry.config.selfMute),
        self_deaf: Boolean(entry.config.selfDeaf),
      },
    })
  );
}

function connectVoicePinSocket(entry: VoicePinSocketEntry) {
  if (entry.stopped) return;
  const ws = new WebSocket('wss://gateway.discord.gg/?v=10&encoding=json');
  entry.ws = ws;
  entry.ready = false;

  ws.addEventListener('message', (ev) => {
    if (entry.stopped) return;
    let pkt: { op: number; d?: unknown; s?: number | null; t?: string | null };
    try {
      pkt = JSON.parse(String(ev.data));
    } catch {
      return;
    }
    if (typeof pkt.s === 'number') {
      entry.lastSeq = pkt.s;
    }

    if (pkt.op === 10) {
      const hello = pkt.d as { heartbeat_interval?: number };
      const interval = Math.max(10_000, hello?.heartbeat_interval || 41_250);
      if (entry.heartbeatTimer) clearInterval(entry.heartbeatTimer);
      const sendHb = () => {
        if (entry.stopped || ws.readyState !== WebSocket.OPEN) return;
        ws.send(JSON.stringify({ op: 1, d: entry.lastSeq }));
      };
      entry.heartbeatTimer = setInterval(sendHb, interval);
      setTimeout(sendHb, 1000);

      ws.send(
        JSON.stringify({
          op: 2,
          d: {
            token: entry.rawToken,
            properties: {
              os: 'Windows',
              browser: 'Chrome',
              device: '',
            },
          },
        })
      );
    } else if (pkt.op === 1) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ op: 1, d: entry.lastSeq }));
      }
    } else if (pkt.op === 0 && pkt.t === 'READY') {
      const readyData = pkt.d as { user?: { id?: string } };
      entry.selfUserId = readyData?.user?.id;
      entry.ready = true;
      sendVoicePinState(entry);
      entry.onStatusChange?.('pinned');
    } else if (pkt.op === 0 && pkt.t === 'VOICE_STATE_UPDATE') {
      const d = pkt.d as { user_id?: string; guild_id?: string; channel_id?: string | null };
      if (
        entry.config.enabled &&
        entry.selfUserId &&
        d.user_id === entry.selfUserId &&
        d.guild_id === entry.config.guildId &&
        d.channel_id !== entry.config.channelId
      ) {
        setTimeout(() => {
          if (!entry.stopped && entry.config.enabled) {
            sendVoicePinState(entry);
          }
        }, 1400);
      }
    } else if (pkt.op === 7 || pkt.op === 9) {
      try {
        ws.close(4000);
      } catch {
        // ignore
      }
    }
  });

  ws.addEventListener('close', (ev) => {
    if (entry.heartbeatTimer) clearInterval(entry.heartbeatTimer);
    if (entry.stopped) return;
    if (ev.code === 4004) {
      activeVoicePins.delete(entry.tokenKey);
      entry.onStatusChange?.('invalid-token');
      return;
    }
    entry.onStatusChange?.('connecting');
    entry.reconnectTimer = setTimeout(() => {
      if (!entry.stopped) connectVoicePinSocket(entry);
    }, 4500);
  });

  ws.addEventListener('error', () => {
    entry.onStatusChange?.('connecting');
  });
}

export async function syncUserAccountVoicePin(opts: {
  config: DiscordVoicePinConfig;
  onStatusChange?: (status: 'pinned' | 'connecting' | 'invalid-token' | 'disabled') => void;
}) {
  const { config } = opts;
  const tokenKey = `voicepin:${config.userId}:${config.savedTokenId}`;

  if (!config.enabled || !config.guildId || !config.channelId) {
    closeVoicePinEntry(tokenKey);
    opts.onStatusChange?.('disabled');
    return;
  }

  const rawToken = resolveSavedUserToken(config.userId, config.savedTokenId);
  if (!rawToken) {
    closeVoicePinEntry(tokenKey);
    opts.onStatusChange?.('invalid-token');
    return;
  }

  const cleanUserToken = rawToken.replace(/^Bot\s+/i, '').trim();
  const existing = activeVoicePins.get(tokenKey);
  if (existing && !existing.stopped && existing.ws && existing.ws.readyState <= WebSocket.OPEN) {
    existing.config = { ...config };
    existing.rawToken = cleanUserToken;
    existing.onStatusChange = opts.onStatusChange;
    if (existing.ready && existing.ws.readyState === WebSocket.OPEN) {
      sendVoicePinState(existing);
      opts.onStatusChange?.('pinned');
    } else {
      opts.onStatusChange?.('connecting');
    }
    return;
  }

  closeVoicePinEntry(tokenKey);

  const entry: VoicePinSocketEntry = {
    tokenKey,
    rawToken: cleanUserToken,
    ws: null,
    ready: false,
    stopped: false,
    lastSeq: null,
    heartbeatTimer: null,
    reconnectTimer: null,
    config: { ...config },
    onStatusChange: opts.onStatusChange,
  };
  activeVoicePins.set(tokenKey, entry);
  opts.onStatusChange?.('connecting');
  connectVoicePinSocket(entry);
}

export function resumeAllVoicePins(
  pins: DiscordVoicePinConfig[],
  saveCb: () => void
) {
  for (const pin of pins) {
    if (!pin.enabled) continue;
    void syncUserAccountVoicePin({
      config: pin,
      onStatusChange: (statusState) => {
        pin.statusState = statusState;
        if (statusState === 'invalid-token') {
          pin.enabled = false;
        }
        saveCb();
      },
    });
  }
}
