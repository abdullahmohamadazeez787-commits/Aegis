import type {
  AccountMusicSyncConfig,
  AutoLineStyle,
  BillingTransaction,
  BotAiConfig,
  BotAvatarConfig,
  BotBankConfig,
  BotGuildMetaResponse,
  BotQuestConfig,
  BotStreakConfig,
  BotSystemConfig,
  BotTicketConfig,
  BrandingGradientStyle,
  BrandingIconSet,
  BrandingTemplateId,
  ChannelDecorPreset,
  CloudBot,
  CloudDatabase,
  CloudService,
  CodeGenerationRecord,
  CustomBotCommand,
  DesignPackColor,
  DeveloperCV,
  DiscordAccountStatusConfig,
  DiscordActivityType,
  DiscordBadgeInfo,
  DiscordCloneResult,
  DiscordEmojiCatalogItem,
  DiscordGuildSummary,
  DiscordOnlineStatus,
  DiscordPresencePlatform,
  DiscordQuestRunStatus,
  DiscordQuestSummary,
  DiscordServerStats,
  DiscordVoicePinConfig,
  MovieItem,
  MusicTrack,
  NotificationPrefs,
  OwnerOverview,
  OwnerUserInspection,
  PublicUser,
  QuestSpeedMode,
  SavedDiscordToken,
  EncryptedVaultTokenBackup,
  ServerBuilderPresetMeta,
  ShortLinkOrPaste,
  SiteFileEntry,
  StoreItem,
  StorePurchase,
  StorePurchaseRequest,
  SupportTicket,
  UserPrivateMessage,
  UserWorkspaceSnapshot,
} from '../types/cloud';

// Keep auth session token in JS memory + browser storage fallback alongside HttpOnly cookie so sessions survive page reloads & mobile Safari/Chrome cookie partitioning.
const SESSION_TOKEN_STORAGE_KEY = 'iraq_cloud_session_token_v2';
let memoryToken: string | null = null;
try {
  if (typeof window !== 'undefined') {
    window.localStorage?.removeItem('iraq_cloud_session_token');
    memoryToken =
      window.localStorage?.getItem(SESSION_TOKEN_STORAGE_KEY) ||
      window.sessionStorage?.getItem(SESSION_TOKEN_STORAGE_KEY) ||
      null;
  }
} catch {
  // ignore storage access errors
}

export function getMemoryToken(): string | null {
  return memoryToken;
}

export function setMemoryToken(token: string | null) {
  memoryToken = token;
  try {
    if (typeof window === 'undefined') return;
    if (token) {
      window.localStorage?.setItem(SESSION_TOKEN_STORAGE_KEY, token);
      window.sessionStorage?.setItem(SESSION_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage?.removeItem(SESSION_TOKEN_STORAGE_KEY);
      window.sessionStorage?.removeItem(SESSION_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage access errors
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && url === '/api/auth/me') {
      setMemoryToken(null);
    }
    if (res.status === 403 && data?.code === 'ACCOUNT_DISABLED') {
      setMemoryToken(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('aegis-account-disabled', {
            detail: {
              message:
                typeof data?.error === 'string'
                  ? data.error
                  : 'حسابك معطل، توجه للدعم',
              reason: typeof data?.banReason === 'string' ? data.banReason : '',
            },
          })
        );
      }
    }
    const err = new Error(
      typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`
    ) as Error & { code?: string; banReason?: string };
    if (typeof data?.code === 'string') err.code = data.code;
    if (typeof data?.banReason === 'string') err.banReason = data.banReason;
    throw err;
  }
  return data as T;
}

export const api = {
  // Auth
  me: () => request<{ user: PublicUser; sessionToken?: string }>('/api/auth/me'),
  login: (email: string, password: string) =>
    request<{ user: PublicUser; sessionToken: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (name: string, email: string, password: string) =>
    request<{ user: PublicUser; sessionToken: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),
  getDiscordAuthUrl: (mode: 'login' | 'presence' = 'login') =>
    request<{ url: string; redirectUri: string; attemptId: string }>(
      `/api/auth/discord/url?origin=${encodeURIComponent(window.location.origin)}${mode === 'presence' ? '&mode=presence' : ''}`
    ),
  getDiscordAuthStatus: (attemptId: string) =>
    request<{ status: 'pending' | 'success' | 'error' | 'expired'; ticket?: string; error?: string }>(
      `/api/auth/discord/status?attempt=${encodeURIComponent(attemptId)}`
    ),
  exchangeDiscordTicket: (ticket: string) =>
    request<{ user: PublicUser; sessionToken: string }>('/api/auth/discord/exchange', {
      method: 'POST',
      body: JSON.stringify({ ticket }),
    }),
  firebaseRestore: (idToken: string) =>
    request<{ user: PublicUser; sessionToken: string }>('/api/auth/firebase-restore', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    }),
  linkGoogle: (idToken: string) =>
    request<{ user: PublicUser; sessionToken?: string }>('/api/auth/link-google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  updateProfile: (payload: {
    name?: string;
    preferredRegion?: string;
    twoFactorEnabled?: boolean;
    emailNotifications?: NotificationPrefs;
    currentPassword?: string;
    newPassword?: string;
  }) =>
    request<{ user: PublicUser }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Site visits & Owner
  recordVisit: (path: string) =>
    request<{ ok: boolean; totalVisits: number }>('/api/visit', {
      method: 'POST',
      body: JSON.stringify({ path }),
    }),
  getOwnerOverview: () => request<OwnerOverview>('/api/owner/overview'),
  inspectOwnerUser: (id: string) =>
    request<OwnerUserInspection>(`/api/owner/users/${encodeURIComponent(id)}/inspect`),
  ownerUpdateUser: (id: string, payload: { balance?: number; role?: 'user' | 'owner' }) =>
    request<{ user: PublicUser }>(`/api/owner/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  ownerBanUser: (
    id: string,
    payload: { reason?: string; banIp?: boolean; banDiscordServer?: boolean; guildId?: string }
  ) =>
    request<{
      user: PublicUser;
      bannedIps: string[];
      discordResults: Array<{ guildId: string; guildName: string; ok: boolean; error?: string }>;
    }>(`/api/owner/users/${encodeURIComponent(id)}/ban`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  ownerUnbanUser: (
    id: string,
    payload?: { unbanDiscordServer?: boolean; guildId?: string }
  ) =>
    request<{ user: PublicUser; bannedIps: string[] }>(
      `/api/owner/users/${encodeURIComponent(id)}/unban`,
      {
        method: 'POST',
        body: JSON.stringify(payload || {}),
      }
    ),
  ownerDeleteBot: (id: string) =>
    request<{ ok: boolean; deletedId: string }>(`/api/owner/bots/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  ownerReplyTicket: (id: string, message: string, close = false) =>
    request<{ ticket: SupportTicket }>(`/api/owner/tickets/${encodeURIComponent(id)}/reply`, {
      method: 'POST',
      body: JSON.stringify({ message, close }),
    }),
  ownerBanIp: (ip: string) =>
    request<{ ok: boolean; bannedIps: string[] }>('/api/owner/ips/ban', {
      method: 'POST',
      body: JSON.stringify({ ip }),
    }),
  ownerUnbanIp: (ip: string) =>
    request<{ ok: boolean; bannedIps: string[] }>('/api/owner/ips/unban', {
      method: 'POST',
      body: JSON.stringify({ ip }),
    }),
  ownerApproveStoreRequest: (id: string, note?: string) =>
    request<{
      ok: boolean;
      request: StorePurchaseRequest;
      purchase: StorePurchase;
      messageRecord?: UserPrivateMessage;
      dmDelivered: boolean;
      dmError?: string;
    }>(`/api/owner/store-requests/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
  ownerRejectStoreRequest: (id: string, note?: string) =>
    request<{
      ok: boolean;
      request: StorePurchaseRequest;
      refundedBalance?: number;
      messageRecord?: UserPrivateMessage;
      dmDelivered: boolean;
      dmError?: string;
    }>(`/api/owner/store-requests/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),

  // Owner-Exclusive Bot Maker Auto-Line, Shortcuts, Movies & Branding Pack Studio
  addBotShortcut: (
    id: string,
    payload: { alias: string; targetCommand: string; description?: string }
  ) =>
    request<{ bot: CloudBot }>(`/api/bots/${encodeURIComponent(id)}/shortcuts`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteBotShortcut: (id: string, shortcutId: string) =>
    request<{ bot: CloudBot }>(
      `/api/bots/${encodeURIComponent(id)}/shortcuts/${encodeURIComponent(shortcutId)}`,
      { method: 'DELETE' }
    ),
  updateBotAutoLine: (
    id: string,
    payload: {
      enabled: boolean;
      channelIds: string[];
      lineText: string;
      lineImageUrl?: string;
      lineStyle?: AutoLineStyle;
      lineColorHex?: string;
      cooldownSec?: number;
    }
  ) =>
    request<{ bot: CloudBot }>(`/api/bots/${encodeURIComponent(id)}/autoline`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  searchBotMovies: (id: string, query: string) =>
    request<{ movies: MovieItem[] }>(
      `/api/bots/${encodeURIComponent(id)}/movies/search?q=${encodeURIComponent(query)}`
    ),
  getProxiedMovieUrl: (streamUrl: string) =>
    `/api/movies/stream?url=${encodeURIComponent(streamUrl)}`,
  controlBotMovies: (
    id: string,
    payload: {
      action: 'play' | 'queue' | 'pause' | 'resume' | 'skip' | 'stop' | 'volume';
      movie?: MovieItem;
      volume?: number;
      guildId?: string;
      voiceChannelId?: string;
      textChannelId?: string;
    }
  ) =>
    request<{
      bot: CloudBot;
      voiceOk?: boolean;
      voiceError?: string;
      activityInviteUrl?: string;
      cinemaUrl?: string;
    }>(
      `/api/bots/${encodeURIComponent(id)}/movies/control`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  createMovieVcActivity: (
    id: string,
    payload: { voiceChannelId?: string; textChannelId?: string }
  ) =>
    request<{
      ok: boolean;
      inviteUrl: string;
      mode?: 'custom_site' | 'youtube_fallback';
      cinemaUrl: string;
      clientId?: string;
    }>(
      `/api/bots/${encodeURIComponent(id)}/movies/activity`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  getCinemaState: (botId: string) =>
    request<{
      botId: string;
      clientId?: string;
      botName: string;
      avatarUrl?: string;
      nowPlaying: MovieItem | null;
      isPlaying: boolean;
      isPaused: boolean;
      volume: number;
      queue: MovieItem[];
      guildId?: string;
      voiceChannelId?: string;
      activityInviteUrl?: string;
      activityMode?: 'custom_site' | 'youtube_fallback';
      updatedAt?: string;
    }>(`/api/cinema/${encodeURIComponent(botId)}`),
  resolveCinemaState: (params: { botId?: string; guildId?: string; channelId?: string }) => {
    const q = new URLSearchParams();
    if (params.botId) q.set('botId', params.botId);
    if (params.guildId) q.set('guildId', params.guildId);
    if (params.channelId) q.set('channelId', params.channelId);
    return request<{
      botId: string;
      clientId?: string;
      botName: string;
      avatarUrl?: string;
      nowPlaying: MovieItem | null;
      isPlaying: boolean;
      isPaused: boolean;
      volume: number;
      queue: MovieItem[];
      guildId?: string;
      voiceChannelId?: string;
      activityInviteUrl?: string;
      activityMode?: 'custom_site' | 'youtube_fallback';
      updatedAt?: string;
    }>(`/api/cinema/resolve?${q.toString()}`);
  },
  searchCinemaMovies: (query: string) =>
    request<{ movies: MovieItem[] }>(`/api/cinema/search?q=${encodeURIComponent(query)}`),
  controlCinemaRoom: (payload: {
    botId: string;
    guildId?: string;
    action: 'play' | 'queue' | 'pause' | 'resume' | 'skip' | 'stop' | 'volume';
    movie?: MovieItem;
    volume?: number;
    requestedBy?: string;
  }) =>
    request<{
      botId: string;
      clientId?: string;
      botName: string;
      avatarUrl?: string;
      nowPlaying: MovieItem | null;
      isPlaying: boolean;
      isPaused: boolean;
      volume: number;
      queue: MovieItem[];
      guildId?: string;
      voiceChannelId?: string;
      activityInviteUrl?: string;
      activityMode?: 'custom_site' | 'youtube_fallback';
      updatedAt?: string;
    }>('/api/cinema/control', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getDesignerColors: () =>
    request<{ colors: DesignPackColor[]; total: number }>('/api/designer/colors'),
  generateDesignerPack: (payload: {
    serverName: string;
    serverType: string;
    color: string;
    templateId?: BrandingTemplateId;
    arabicTag?: string;
    stripText?: string;
    greetingText?: string;
    descriptionText?: string;
    iconSet?: BrandingIconSet;
    primaryHex?: string;
    secondaryHex?: string;
    accentHex?: string;
    borderHex?: string;
    textHex?: string;
    bgHex?: string;
    gradientStyle?: BrandingGradientStyle;
  }) =>
    request<{
      color: DesignPackColor;
      sheetDataUrl: string;
      avatarDataUrl: string;
      bannerDataUrl: string;
      stripDataUrl?: string;
    }>('/api/designer/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  downloadDesignerZip: async (payload: {
    serverName: string;
    serverType: string;
    color: string;
    templateId?: BrandingTemplateId;
    arabicTag?: string;
    stripText?: string;
    greetingText?: string;
    descriptionText?: string;
    iconSet?: BrandingIconSet;
    primaryHex?: string;
    secondaryHex?: string;
    accentHex?: string;
    borderHex?: string;
    textHex?: string;
    bgHex?: string;
    gradientStyle?: BrandingGradientStyle;
  }): Promise<Blob> => {
    const res = await fetch('/api/designer/zip', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(memoryToken ? { Authorization: `Bearer ${memoryToken}` } : {}),
      },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      throw new Error(typeof j?.error === 'string' ? j.error : `ZIP download failed (${res.status})`);
    }
    return await res.blob();
  },
  postDesignerToDiscord: (payload: {
    botId: string;
    channelId: string;
    serverName: string;
    serverType: string;
    color: string;
    templateId?: BrandingTemplateId;
    arabicTag?: string;
    stripText?: string;
    greetingText?: string;
    descriptionText?: string;
    iconSet?: BrandingIconSet;
    primaryHex?: string;
    secondaryHex?: string;
    accentHex?: string;
    borderHex?: string;
    textHex?: string;
    bgHex?: string;
    gradientStyle?: BrandingGradientStyle;
  }) =>
    request<{ ok: boolean; messageId: string; color: DesignPackColor }>(
      '/api/designer/post-discord',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  // Services & File Manager
  listServices: () => request<{ services: CloudService[] }>('/api/services'),
  deployService: (planId: string, region: string, name: string) =>
    request<{ service: CloudService; balance: number }>('/api/services', {
      method: 'POST',
      body: JSON.stringify({ planId, region, name }),
    }),
  powerService: (id: string, action: 'start' | 'stop' | 'restart' | 'renew') =>
    request<{ service: CloudService }>(`/api/services/${encodeURIComponent(id)}/power`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
  runServiceCommand: (id: string, command: string) =>
    request<{ service: CloudService }>(`/api/services/${encodeURIComponent(id)}/command`, {
      method: 'POST',
      body: JSON.stringify({ command }),
    }),
  listServiceFiles: (id: string, dir = '') =>
    request<{ files: SiteFileEntry[]; liveUrl: string; dir: string }>(
      `/api/services/${encodeURIComponent(id)}/files${dir ? `?dir=${encodeURIComponent(dir)}` : ''}`
    ),
  readServiceFile: (id: string, name: string) =>
    request<{ name: string; content: string }>(
      `/api/services/${encodeURIComponent(id)}/file?name=${encodeURIComponent(name)}`
    ),
  saveServiceFile: (id: string, name: string, content: string, dir = '') =>
    request<{ files: SiteFileEntry[] }>(
      `/api/services/${encodeURIComponent(id)}/file`,
      {
        method: 'PUT',
        body: JSON.stringify({ name, content, dir }),
      }
    ),
  uploadServiceFiles: (
    id: string,
    files: Array<{ path: string; contentBase64: string }>,
    dir = ''
  ) =>
    request<{ files: SiteFileEntry[]; uploadedCount: number }>(
      `/api/services/${encodeURIComponent(id)}/upload`,
      {
        method: 'POST',
        body: JSON.stringify({ files, dir }),
      }
    ),
  createServiceFolder: (id: string, folderPath: string, dir = '') =>
    request<{ files: SiteFileEntry[] }>(
      `/api/services/${encodeURIComponent(id)}/folder`,
      {
        method: 'POST',
        body: JSON.stringify({ path: folderPath, dir }),
      }
    ),
  renameServicePath: (id: string, oldPath: string, newPath: string, dir = '') =>
    request<{ files: SiteFileEntry[] }>(
      `/api/services/${encodeURIComponent(id)}/rename`,
      {
        method: 'POST',
        body: JSON.stringify({ oldPath, newPath, dir }),
      }
    ),
  deleteServiceFile: (id: string, name: string, dir = '') =>
    request<{ files: SiteFileEntry[] }>(
      `/api/services/${encodeURIComponent(id)}/file?name=${encodeURIComponent(name)}${dir ? `&dir=${encodeURIComponent(dir)}` : ''}`,
      { method: 'DELETE' }
    ),
  updateServiceSettings: (
    id: string,
    payload: {
      name?: string;
      startupCommand?: string;
      mainFile?: string;
      runtime?: 'nodejs-22' | 'nodejs-20' | 'static-web';
      autoRestart?: boolean;
      envVars?: Record<string, string>;
    }
  ) =>
    request<{ service: CloudService }>(`/api/services/${encodeURIComponent(id)}/settings`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  updateServiceEnv: (id: string, envVars: Record<string, string>) =>
    request<{ service: CloudService }>(`/api/services/${encodeURIComponent(id)}/env`, {
      method: 'PATCH',
      body: JSON.stringify({ envVars }),
    }),
  deleteService: (id: string) =>
    request<{ ok: boolean }>(`/api/services/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Bot Maker + Live Music + Real Command Execution
  listBots: () => request<{ bots: CloudBot[]; deletedBotIds?: string[] }>('/api/bots'),
  createBot: (payload: {
    templateId: string;
    name: string;
    token: string;
    savedTokenId?: string;
    prefix: string;
    activityText: string;
  }) =>
    request<{ bot: CloudBot; balance: number }>('/api/bots', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  powerBot: (id: string, action: 'start' | 'stop' | 'restart' | 'sync-commands') =>
    request<{ bot: CloudBot }>(`/api/bots/${encodeURIComponent(id)}/power`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
  updateBot: (
    id: string,
    payload: {
      name?: string;
      avatarDataUrl?: string;
      prefix?: string;
      activityText?: string;
      modulesEnabled?: string[];
      customCommands?: CustomBotCommand[];
      newToken?: string;
      savedTokenId?: string;
    }
  ) =>
    request<{ bot: CloudBot; warning?: string }>(`/api/bots/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  searchMusic: (query: string) =>
    request<{ tracks: MusicTrack[] }>(
      `/api/music/search?q=${encodeURIComponent(query)}`
    ),
  refreshBotGuilds: (id: string) =>
    request<{ bot: CloudBot }>(`/api/bots/${encodeURIComponent(id)}/guilds/refresh`, {
      method: 'POST',
    }),
  executeBotCommand: (
    id: string,
    command: string,
    target?: { guildId?: string; channelId?: string; voiceChannelId?: string }
  ) =>
    request<{
      bot: CloudBot;
      result: { handled: boolean; reply: string; imageDataUrl?: string };
      discordPosted?: boolean;
    }>(
      `/api/bots/${encodeURIComponent(id)}/execute`,
      {
        method: 'POST',
        body: JSON.stringify({
          command,
          ...(target?.guildId ? { guildId: target.guildId } : {}),
          ...(target?.channelId ? { channelId: target.channelId } : {}),
          ...(target?.voiceChannelId ? { voiceChannelId: target.voiceChannelId } : {}),
        }),
      }
    ),
  controlBotVoice: (
    id: string,
    payload: {
      action: 'join-my-vc' | 'join-channel' | 'toggle-247' | 'leave';
      guildId?: string;
      channelId?: string;
      stay247?: boolean;
    }
  ) =>
    request<{ bot: CloudBot; message?: string }>(`/api/bots/${encodeURIComponent(id)}/voice`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  controlBotMusic: (
    id: string,
    payload: {
      action:
        | 'play-track'
        | 'pause'
        | 'resume'
        | 'skip'
        | 'stop'
        | 'volume'
        | 'remove-queue'
        | 'set-target'
        | 'set-presence';
      track?: unknown;
      queueOnly?: boolean;
      volume?: number;
      trackId?: string;
      playbackTarget?: 'web' | 'voice' | 'both';
      presenceEnabled?: boolean;
      presenceMode?: 'auto' | 'oauth' | 'token';
      presenceTokenId?: string;
      guildId?: string;
      voiceChannelId?: string;
      textChannelId?: string;
    }
  ) =>
    request<{
      bot: CloudBot;
      voiceSync?: { voiceOk: boolean; voiceChannelName?: string; voiceError?: string };
    }>(`/api/bots/${encodeURIComponent(id)}/music`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getBotGuildMeta: (id: string, guildId?: string) =>
    request<{ meta: BotGuildMetaResponse | null }>(
      `/api/bots/${encodeURIComponent(id)}/guild-meta${guildId ? `?guildId=${encodeURIComponent(guildId)}` : ''}`
    ),
  updateBotTicketConfig: (id: string, config: Partial<BotTicketConfig>) =>
    request<{ bot: CloudBot }>(`/api/bots/${encodeURIComponent(id)}/ticket-config`, {
      method: 'PATCH',
      body: JSON.stringify(config),
    }),
  deployBotTicketPanel: (id: string, channelId?: string) =>
    request<{ bot: CloudBot; messageId?: string }>(
      `/api/bots/${encodeURIComponent(id)}/ticket-panel/deploy`,
      {
        method: 'POST',
        body: JSON.stringify(channelId ? { channelId } : {}),
      }
    ),
  performBotTicketAction: (id: string, ticketId: string, action: 'claim' | 'close') =>
    request<{ bot: CloudBot; message: string }>(
      `/api/bots/${encodeURIComponent(id)}/tickets/${encodeURIComponent(ticketId)}/action`,
      {
        method: 'POST',
        body: JSON.stringify({ action }),
      }
    ),
  updateBotSystemConfig: (id: string, config: Partial<BotSystemConfig>) =>
    request<{ bot: CloudBot }>(`/api/bots/${encodeURIComponent(id)}/system-config`, {
      method: 'PATCH',
      body: JSON.stringify(config),
    }),
  getBotSystemCatalog: (id: string) =>
    request<{
      total: number;
      directory: Record<string, Array<{ name: string; usage: string; desc: string }>>;
      commands: Array<{ name: string; category: string; usage: string; desc: string; aliases?: string[] }>;
    }>(`/api/bots/${encodeURIComponent(id)}/system-catalog`),
  updateBotAiConfig: (id: string, config: Partial<BotAiConfig>) =>
    request<{ bot: CloudBot }>(`/api/bots/${encodeURIComponent(id)}/ai-config`, {
      method: 'PATCH',
      body: JSON.stringify(config),
    }),
  testBotAi: (
    id: string,
    payload: { mode: 'chat' | 'image' | 'clear'; prompt?: string }
  ) =>
    request<{ reply: string; imageDataUrl?: string; bot?: CloudBot }>(
      `/api/bots/${encodeURIComponent(id)}/ai-test`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  deleteBot: (id: string) =>
    request<{ ok: boolean; deletedId?: string }>(`/api/bots/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  updateBotQuestConfig: (id: string, config: Partial<BotQuestConfig>) =>
    request<{ bot: CloudBot }>(`/api/bots/${encodeURIComponent(id)}/quest-config`, {
      method: 'PATCH',
      body: JSON.stringify(config),
    }),
  performBotQuestAction: (
    id: string,
    payload: {
      action: 'announce-drop' | 'test-complete' | 'list-quests' | 'scan-drops' | 'run-quest' | 'stop-run';
      title?: string;
      reward?: string;
      savedTokenId?: string;
      token?: string;
      saveToken?: boolean;
      questId?: string;
      runId?: string;
      speedMode?: QuestSpeedMode;
    }
  ) =>
    request<{
      ok?: boolean;
      channelId?: string;
      warning?: string;
      bot?: CloudBot;
      account?: { id: string; username: string; globalName?: string; avatarUrl?: string };
      quests?: DiscordQuestSummary[];
      savedToken?: SavedDiscordToken;
      run?: DiscordQuestRunStatus;
      discovered?: number;
      announced?: number;
      scanned?: number;
      newDrops?: number;
      titles?: string[];
    }>(`/api/bots/${encodeURIComponent(id)}/quest-action`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Databases
  listDatabases: () => request<{ databases: CloudDatabase[] }>('/api/databases'),
  createDatabase: (name: string, engine: 'json-doc' | 'kv-store', region: string) =>
    request<{ database: CloudDatabase; plainApiKey: string }>('/api/databases', {
      method: 'POST',
      body: JSON.stringify({ name, engine, region }),
    }),
  upsertDatabaseRecord: (dbId: string, key: string, value: unknown) =>
    request<{ database: CloudDatabase }>(`/api/databases/${encodeURIComponent(dbId)}/records`, {
      method: 'POST',
      body: JSON.stringify({ key, value }),
    }),
  deleteDatabaseRecord: (dbId: string, recordId: string) =>
    request<{ database: CloudDatabase }>(
      `/api/databases/${encodeURIComponent(dbId)}/records/${encodeURIComponent(recordId)}`,
      { method: 'DELETE' }
    ),
  deleteDatabase: (dbId: string) =>
    request<{ ok: boolean }>(`/api/databases/${encodeURIComponent(dbId)}`, { method: 'DELETE' }),

  // Store & Private Inbox Messages
  getStore: () =>
    request<{
      items: StoreItem[];
      purchases: StorePurchase[];
      requests?: StorePurchaseRequest[];
      unreadMessagesCount?: number;
    }>('/api/store'),
  purchaseStoreItem: (itemId: string, note?: string) =>
    request<{
      pendingApproval?: boolean;
      request?: StorePurchaseRequest;
      purchase?: StorePurchase;
      balance: number;
      item: StoreItem;
      message?: string;
    }>('/api/store/purchase', {
      method: 'POST',
      body: JSON.stringify({ itemId, ...(note ? { note } : {}) }),
    }),
  installStoreItem: (itemId: string, serviceId: string) =>
    request<{ ok: boolean; liveUrl: string }>('/api/store/install', {
      method: 'POST',
      body: JSON.stringify({ itemId, serviceId }),
    }),
  listMessages: () =>
    request<{ messages: UserPrivateMessage[]; unreadCount: number }>('/api/messages'),
  markMessagesRead: (messageId?: string) =>
    request<{ ok: boolean; unreadCount: number }>('/api/messages/read', {
      method: 'POST',
      body: JSON.stringify(messageId ? { messageId } : {}),
    }),

  // IRaQ X (Links & Pastes)
  listXItems: () => request<{ items: ShortLinkOrPaste[] }>('/api/x'),
  createXItem: (payload: {
    kind: 'link' | 'paste';
    slug?: string;
    title?: string;
    targetUrl?: string;
    content?: string;
    language?: string;
  }) =>
    request<{ item: ShortLinkOrPaste }>('/api/x', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteXItem: (id: string) =>
    request<{ ok: boolean }>(`/api/x/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // IRaQ CV
  getCv: () => request<{ cv: DeveloperCV }>('/api/cv'),
  saveCv: (cv: Partial<DeveloperCV>) =>
    request<{ cv: DeveloperCV }>('/api/cv', {
      method: 'PUT',
      body: JSON.stringify(cv),
    }),

  // Billing & Requests
  getBilling: () => request<{ balance: number; transactions: BillingTransaction[] }>('/api/billing'),
  topUp: (amount: number, method: string, userId?: string) =>
    request<{ balance: number; transaction: BillingTransaction }>('/api/billing/topup', {
      method: 'POST',
      body: JSON.stringify({ amount, method, ...(userId ? { userId } : {}) }),
    }),
  requestTopUp: (payload: {
    amountIcd: number;
    method: string;
    transferReference: string;
    notes?: string;
    discordUsername?: string;
  }) =>
    request<{ ok: boolean; ticket?: SupportTicket; message: string }>('/api/billing/topup-request', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitUserRequest: (payload: {
    kind: 'suggestion' | 'problem' | 'inquiry' | 'custom';
    reason: string;
    details: string;
    contactName?: string;
    discordUsername?: string;
    discordId?: string;
  }) =>
    request<{ ok: boolean; ticket?: SupportTicket; message: string }>('/api/requests/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Tickets
  listTickets: () => request<{ tickets: SupportTicket[] }>('/api/tickets'),
  createTicket: (payload: {
    department: 'technical' | 'billing' | 'maker';
    priority: 'normal' | 'high' | 'urgent';
    subject: string;
    message: string;
  }) =>
    request<{ ticket: SupportTicket }>('/api/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  replyTicket: (id: string, payload: { message?: string; close?: boolean }) =>
    request<{ ticket: SupportTicket }>(`/api/tickets/${encodeURIComponent(id)}/reply`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Tools
  dnsPing: (host: string, port: number) =>
    request<{
      host: string;
      port: number;
      addresses: string[];
      mx: string[];
      open: boolean;
      latencyMs: number;
      detail: string;
    }>('/api/tools/dns-ping', {
      method: 'POST',
      body: JSON.stringify({ host, port }),
    }),
  sendWebhook: (webhookUrl: string, payload: unknown) =>
    request<{ ok: boolean; status: number }>('/api/tools/webhook-test', {
      method: 'POST',
      body: JSON.stringify({ webhookUrl, payload }),
    }),

  // Token Vault & Discord Services
  listSavedTokens: () => request<{ tokens: SavedDiscordToken[] }>('/api/tokens'),
  saveDiscordToken: (payload: { token: string; label?: string; tokenType?: 'auto' | 'bot' | 'user' }) =>
    request<{
      tokenEntry: SavedDiscordToken;
      account: { id: string; username: string; globalName?: string; avatarUrl?: string; bot: boolean };
    }>('/api/tokens', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteSavedToken: (id: string) =>
    request<{ ok: boolean; deletedTokenIds?: string[] }>(`/api/tokens/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  inspectDiscordTools: (payload: {
    savedTokenId?: string;
    token?: string;
    tokenType?: 'auto' | 'bot' | 'user';
    saveToken?: boolean;
    label?: string;
  }) =>
    request<{
      account: { id: string; username: string; globalName?: string; avatarUrl?: string; bot: boolean };
      tokenType: 'bot' | 'user';
      savedToken?: SavedDiscordToken;
      guilds: {
        all: DiscordGuildSummary[];
        owned: DiscordGuildSummary[];
        nonOwned: DiscordGuildSummary[];
      };
    }>('/api/discord-tools/inspect', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  leaveDiscordGuilds: (payload: {
    savedTokenId?: string;
    token?: string;
    tokenType?: 'auto' | 'bot' | 'user';
    saveToken?: boolean;
    guildIds: string[];
  }) =>
    request<{
      results: Array<{ guildId: string; guildName: string; ok: boolean; error?: string }>;
      leftCount: number;
      failedCount: number;
      guilds: {
        all: DiscordGuildSummary[];
        owned: DiscordGuildSummary[];
        nonOwned: DiscordGuildSummary[];
      };
    }>('/api/discord-tools/leave-guilds', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  cloneDiscordServer: (payload: {
    savedTokenId?: string;
    token?: string;
    tokenType?: 'auto' | 'bot' | 'user';
    saveToken?: boolean;
    targetSavedTokenId?: string;
    targetToken?: string;
    sourceGuildId: string;
    targetGuildId: string;
    cloneProfile?: boolean;
    cloneRoles?: boolean;
    cloneChannels?: boolean;
    cloneEmojis?: boolean;
    clearTargetFirst?: boolean;
  }) =>
    request<{ result: DiscordCloneResult }>('/api/discord-tools/clone-server', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Standalone 24/7 Discord Account & Bot Status (Streaming / Meta Quest VR / Listening / Watching / Custom)
  getAccountStatuses: () =>
    request<{ statuses: DiscordAccountStatusConfig[] }>('/api/discord-tools/status'),
  saveAccountStatus: (payload: {
    savedTokenId?: string;
    token?: string;
    label?: string;
    enabled: boolean;
    onlineStatus: DiscordOnlineStatus;
    activityType: DiscordActivityType;
    platformHint?: DiscordPresencePlatform;
    name: string;
    details?: string;
    state?: string;
    streamUrl?: string;
    largeImageUrl?: string;
    customEmoji?: string;
    useTimestamps?: boolean;
  }) =>
    request<{ statusConfig: DiscordAccountStatusConfig; savedToken?: SavedDiscordToken }>(
      '/api/discord-tools/status',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  deleteAccountStatus: (tokenId: string) =>
    request<{ ok: boolean }>(`/api/discord-tools/status/${encodeURIComponent(tokenId)}`, {
      method: 'DELETE',
    }),

  // 24/7 Discord Account Voice Pin & Guild Voice Channels & Server Stats
  fetchDiscordGuildVoiceChannels: (payload: {
    savedTokenId?: string;
    token?: string;
    tokenType?: 'auto' | 'bot' | 'user';
    guildId: string;
  }) =>
    request<{
      channels: Array<{ id: string; name: string; type: number; parentId?: string | null }>;
      savedToken?: SavedDiscordToken;
    }>('/api/discord-tools/voice-channels', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getVoicePins: () => request<{ pins: DiscordVoicePinConfig[] }>('/api/discord-tools/voice-pin'),
  saveVoicePin: (payload: {
    savedTokenId?: string;
    token?: string;
    label?: string;
    guildId: string;
    guildName?: string;
    channelId: string;
    channelName?: string;
    enabled: boolean;
    selfMute: boolean;
    selfDeaf: boolean;
  }) =>
    request<{ pinConfig: DiscordVoicePinConfig; savedToken?: SavedDiscordToken }>(
      '/api/discord-tools/voice-pin',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  deleteVoicePin: (tokenId: string) =>
    request<{ ok: boolean }>(`/api/discord-tools/voice-pin/${encodeURIComponent(tokenId)}`, {
      method: 'DELETE',
    }),
  fetchDiscordServerStats: (payload: {
    savedTokenId?: string;
    token?: string;
    tokenType?: 'auto' | 'bot' | 'user';
    guildId: string;
    label?: string;
  }) =>
    request<{
      stats: DiscordServerStats;
      account?: { id: string; username: string; globalName?: string; avatarUrl?: string; bot: boolean };
      savedToken?: SavedDiscordToken;
    }>('/api/discord-tools/server-stats', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Discord Quests Safe Runner
  listDiscordQuests: (payload: { savedTokenId?: string; token?: string; label?: string }) =>
    request<{
      account: { id: string; username: string; globalName?: string; avatarUrl?: string };
      quests: DiscordQuestSummary[];
      savedToken?: SavedDiscordToken;
    }>('/api/discord-tools/quests/list', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getQuestRuns: () =>
    request<{ runs: DiscordQuestRunStatus[] }>('/api/discord-tools/quests/runs'),
  getQuestAccess: () =>
    request<{ autoQuestPaid: boolean; regularQuestsFree: boolean }>('/api/discord-tools/quests/access'),
  sendQuestSuitePanel: (botId: string, channelId: string) =>
    request<{ ok: boolean; messageId?: string; channelId?: string }>(
      `/api/bots/${encodeURIComponent(botId)}/quest-panel-send`,
      { method: 'POST', body: JSON.stringify({ channelId }) }
    ),
  startAutoQuestRun: (payload: { savedTokenId?: string; token?: string; speedMode?: QuestSpeedMode }) =>
    request<{ ok: boolean; startedCount: number; runs: DiscordQuestRunStatus[]; message?: string }>(
      '/api/discord-tools/quests/auto-start',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  lookupDiscordProfile: (payload: {
    userId: string;
    botId?: string;
    savedTokenId?: string;
    token?: string;
  }) =>
    request<{
      ok: boolean;
      profile: {
        id: string;
        username: string;
        globalName: string;
        bot: boolean;
        avatarUrl: string;
        bannerUrl: string | null;
        decorationUrl: string | null;
        accentColor: string;
        badges: string[];
        publicFlags: number;
        bio: string;
        createdAt: string;
        ageDays: number;
        premiumSince: string | null;
        premiumGuildSince: string | null;
      };
    }>('/api/discord-tools/profile-lookup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getNitroBoostStatus: (payload: {
    guildId?: string;
    botId?: string;
    savedTokenId?: string;
    token?: string;
  }) =>
    request<{
      ok: boolean;
      nitro: {
        active: boolean;
        typeLabel: string;
        premiumSince: string | null;
        currentPeriodEnd: string | null;
        daysUntilRenewal: number | null;
        badgeTierMonths: number;
        nextBadge: { months: number; targetDate: string | null; daysLeft: number } | null;
        boostSlotsTotal: number;
        boostSlotsUsed: number;
        slots: Array<{
          id: string;
          guildId: string | null;
          cooldownEndsAt: string | null;
          cooldownDaysLeft: number;
          since: string | null;
          nextBoostBadge: { months: number; targetDate: string | null; daysLeft: number } | null;
        }>;
      } | null;
      serverBoost: {
        guildId: string;
        guildName: string;
        iconUrl: string | null;
        level: number;
        boostsCount: number;
        nextLevel: number | null;
        boostsNeededForNext: number;
        progressPercent: number;
      } | null;
    }>('/api/discord-tools/nitro-boost-status', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  startQuestRun: (payload: {
    savedTokenId?: string;
    token?: string;
    label?: string;
    quest: DiscordQuestSummary;
    speedMode: QuestSpeedMode;
  }) =>
    request<{ run: DiscordQuestRunStatus; savedToken?: SavedDiscordToken }>(
      '/api/discord-tools/quests/start',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  stopQuestRun: (runId: string) =>
    request<{ run: DiscordQuestRunStatus }>('/api/discord-tools/quests/stop', {
      method: 'POST',
      body: JSON.stringify({ runId }),
    }),

  // Server-backed Workspace Resume Snapshot ("حفظ آخر عملك")
  getWorkspaceState: () =>
    request<{ snapshot: UserWorkspaceSnapshot | null }>('/api/workspace/state'),
  saveWorkspaceState: (snapshot: UserWorkspaceSnapshot) =>
    request<{ snapshot: UserWorkspaceSnapshot }>('/api/workspace/state', {
      method: 'PUT',
      body: JSON.stringify(snapshot),
    }),

  // AI Programming & Roblox Map/Luau Code Studios
  listAiHistory: () => request<{ items: CodeGenerationRecord[] }>('/api/ai/history'),
  generateCode: (payload: {
    prompt: string;
    language: string;
    mode: 'build' | 'debug' | 'refactor' | 'explain';
    existingCode?: string;
  }) =>
    request<{ record: CodeGenerationRecord }>('/api/ai/codegen', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  generateRoblox: (payload: {
    prompt: string;
    genre: string;
    includeDataStore: boolean;
    includeUi: boolean;
    includeMapBuilder: boolean;
  }) =>
    request<{ record: CodeGenerationRecord }>('/api/ai/roblox', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteAiHistory: (id: string) =>
    request<{ ok: boolean }>(`/api/ai/history/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Backup Export / Import (Site & Bots Full Backup)
  exportBackup: () =>
    request<{
      version: number;
      exportedAt: string;
      user: PublicUser;
      workspaceState: UserWorkspaceSnapshot | null;
      bots: CloudBot[];
      services: CloudService[];
      deletedBotIds?: string[];
      deletedTokenIds?: string[];
      botEncryptedTokens?: Record<string, string>;
      encryptedTokensVault?: EncryptedVaultTokenBackup[];
      savedTokensMeta: SavedDiscordToken[];
    }>('/api/backup/export'),
  importBackup: (payload: unknown) =>
    request<{
      ok: boolean;
      restoredBotsCount: number;
      restoredTokensCount?: number;
      reconnectedBotsCount?: number;
      skippedDeletedIds?: string[];
      deletedBotIds?: string[];
      deletedTokenIds?: string[];
      bots: CloudBot[];
      savedTokensMeta?: SavedDiscordToken[];
    }>('/api/backup/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Extended Discord & Safety Tools
  getDiscordToolPresets: () =>
    request<{
      channelPresets: ChannelDecorPreset[];
      serverPresets: ServerBuilderPresetMeta[];
    }>('/api/discord-tools/presets'),
  inspectBadges: (payload: {
    savedTokenId?: string;
    token?: string;
    saveToken?: boolean;
  }) =>
    request<{
      ok: boolean;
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
      badges?: DiscordBadgeInfo[];
      savedToken?: SavedDiscordToken;
    }>('/api/discord-tools/badges/inspect', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  setHypeSquad: (payload: {
    savedTokenId?: string;
    token?: string;
    house: 'bravery' | 'brilliance' | 'balance' | 'none';
  }) =>
    request<{
      ok: boolean;
      house: string;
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
      badges?: DiscordBadgeInfo[];
    }>('/api/discord-tools/badges/hypesquad', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getEmojiCatalog: () =>
    request<{ total: number; emojis: DiscordEmojiCatalogItem[] }>('/api/discord-tools/emojis/catalog'),
  downloadEmojiZip: async (payload: {
    emojiIds: string[];
    colorHex: string;
    sizePx: number;
  }): Promise<Blob> => {
    const res = await fetch('/api/discord-tools/emojis/download-zip', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(memoryToken ? { Authorization: `Bearer ${memoryToken}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      let msg = `Download failed (${res.status})`;
      try {
        const j = await res.json();
        if (j?.error) msg = String(j.error);
      } catch {
        // ignore json parse fallback
      }
      throw new Error(msg);
    }
    return await res.blob();
  },
  uploadEmojiPack: (payload: {
    savedTokenId?: string;
    token?: string;
    guildId: string;
    emojiIds: string[];
    colorHex: string;
    sizePx: number;
  }) =>
    request<{
      result: {
        ok: boolean;
        created: number;
        failed: number;
        errors: string[];
        createdNames: string[];
      };
    }>('/api/discord-tools/emojis/upload', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  decorateChannels: (payload: {
    savedTokenId?: string;
    token?: string;
    guildId: string;
    presetId: string;
    scope: 'all' | 'text' | 'voice' | 'categories';
    customPrefix?: string;
  }) =>
    request<{
      result: {
        ok: boolean;
        updated: number;
        failed: number;
        preview: string[];
        error?: string;
      };
    }>('/api/discord-tools/channels/decorate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  buildServerTemplate: (payload: {
    savedTokenId?: string;
    token?: string;
    guildId: string;
    presetId: 'community' | 'academy' | 'gaming' | 'roblox';
    clearExisting?: boolean;
  }) =>
    request<{
      result: {
        ok: boolean;
        rolesCreated: number;
        categoriesCreated: number;
        channelsCreated: number;
        errors: string[];
      };
    }>('/api/discord-tools/server-builder', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listDmChannels: (payload: { savedTokenId?: string; token?: string; saveToken?: boolean }) =>
    request<{
      ok: boolean;
      userId?: string;
      channels: Array<{ id: string; label: string; recipientId?: string; avatarUrl?: string }>;
      savedToken?: SavedDiscordToken;
    }>('/api/discord-tools/dm-clean/channels', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  cleanDmMessages: (payload: {
    savedTokenId?: string;
    token?: string;
    channelId: string;
    delayMs: number;
    maxMessages: number;
  }) =>
    request<{
      result: { ok: boolean; deleted: number; scanned: number; error?: string };
    }>('/api/discord-tools/dm-clean/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  checkLinkSafety: (url: string) =>
    request<{
      result: {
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
      };
    }>('/api/discord-tools/link-check', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
  checkBotTokenHealth: (token: string) =>
    request<{
      result: {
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
      };
    }>('/api/discord-tools/bot-token-check', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
  getRareUsernameCandidates: (payload: {
    length: 3 | 4 | 5;
    style: 'clean' | 'semi' | 'underscore' | 'numeric';
    count?: number;
  }) =>
    request<{
      candidates: Array<{ handle: string; rarityScore: number; pattern: string }>;
    }>('/api/discord-tools/username-candidates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  checkCustomUsernames: (payload: {
    usernames: string[];
    savedTokenId?: string;
    token?: string;
  }) =>
    request<{
      customResults: Array<{
        handle: string;
        validSyntax: boolean;
        reason?: string;
        available: boolean;
        rateLimited?: boolean;
      }>;
      verifiedBy?: string;
      rateLimited?: boolean;
    }>('/api/discord-tools/username-gen', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  generateRareUsernames: (payload: {
    length: 3 | 4 | 5;
    style: 'clean' | 'semi' | 'underscore' | 'numeric';
    count?: number;
    savedTokenId?: string;
    token?: string;
  }) =>
    request<{
      ideas: Array<{ handle: string; rarityScore: number; pattern: string; verifiedAvailable?: boolean }>;
      checkedCount?: number;
      verifiedBy?: string;
      rateLimited?: boolean;
    }>(
      '/api/discord-tools/username-gen',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  getAccountMusicPresence: () =>
    request<{
      config: AccountMusicSyncConfig | null;
      oauthAuthorized: boolean;
      hasPresenceScope: boolean;
    }>('/api/account/music-presence'),
  saveAccountMusicPresence: (payload: {
    action?: 'play' | 'stop' | 'set-permission' | 'sync';
    enabled?: boolean;
    mode?: 'auto' | 'oauth' | 'token';
    savedTokenId?: string;
    token?: string;
    label?: string;
    track?: MusicTrack | null;
    syncToBots?: boolean;
  }) =>
    request<{
      config: AccountMusicSyncConfig;
      oauthAuthorized: boolean;
      hasPresenceScope: boolean;
    }>('/api/account/music-presence', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  fetchNoWatermarkVideo: (url: string) =>
    request<{
      ok: boolean;
      title: string;
      author?: string;
      durationSec?: number;
      coverUrl?: string;
      platform: string;
      downloadUrl: string;
      previewUrl: string;
      candidates?: Array<{
        label: string;
        url: string;
        downloadUrl: string;
        previewUrl: string;
      }>;
    }>('/api/tools/video/fetch-nowm', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
  cleanUploadedVideo: async (
    file: File,
    mode: 'delogo' | 'crop',
    corner: 'tiktok-edges' | 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'
  ): Promise<Blob> => {
    const res = await fetch(
      `/api/tools/video/clean-upload?mode=${encodeURIComponent(mode)}&corner=${encodeURIComponent(corner)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
        },
        body: file,
      }
    );
    if (!res.ok) {
      let errMsg = `HTTP ${res.status}`;
      try {
        const j = (await res.json()) as { error?: string };
        if (j?.error) errMsg = j.error;
      } catch {
        // ignore parse error
      }
      throw new Error(errMsg);
    }
    return await res.blob();
  },
  updateBotBankConfig: (id: string, config: Partial<BotBankConfig>) =>
    request<{ bot: CloudBot }>(`/api/bots/${encodeURIComponent(id)}/bank-config`, {
      method: 'PATCH',
      body: JSON.stringify(config),
    }),
  updateBotStreakConfig: (id: string, config: Partial<BotStreakConfig>) =>
    request<{ bot: CloudBot }>(`/api/bots/${encodeURIComponent(id)}/streak-config`, {
      method: 'PATCH',
      body: JSON.stringify(config),
    }),
  updateBotAvatarConfig: (id: string, config: Partial<BotAvatarConfig>) =>
    request<{ bot: CloudBot }>(`/api/bots/${encodeURIComponent(id)}/avatar-config`, {
      method: 'PATCH',
      body: JSON.stringify(config),
    }),
  publishBotAvatarNow: (
    id: string,
    payload?: { mode?: 'avatar' | 'profile' | 'banner' | 'match'; channelId?: string }
  ) =>
    request<{
      ok: boolean;
      discordSent: boolean;
      title: string;
      previews: Array<{ name: string; dataUrl: string }>;
      customImageUrl?: string;
      bot: CloudBot;
    }>(`/api/bots/${encodeURIComponent(id)}/avatar/publish`, {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),
};
