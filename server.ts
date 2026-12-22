import express, { type Request, type Response, type NextFunction } from 'express';
import compression from 'compression';
import { createServer as createViteServer } from 'vite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import dns from 'node:dns/promises';
import net from 'node:net';
import dotenv from 'dotenv';
import { HOST_PLANS, BOT_TEMPLATES, REGIONS, STORE_ITEMS } from './src/data/catalog.ts';
import type {
  AccountMusicSyncConfig,
  AutoLineStyle,
  BillingTransaction,
  BotCommandShortcut,
  BrandingGradientStyle,
  BrandingIconSet,
  BrandingTemplateId,
  CloudBot,
  CloudDatabase,
  CloudService,
  CodeGenerationRecord,
  CustomBotCommand,
  DeveloperCV,
  DiscordAccountStatusConfig,
  DiscordActivityType,
  DiscordOnlineStatus,
  DiscordPresencePlatform,
  DiscordQuestSummary,
  DiscordVoicePinConfig,
  MovieItem,
  MusicTrack,
  OwnerUserInspection,
  PublicUser,
  QuestSpeedMode,
  SavedDiscordToken,
  ShortLinkOrPaste,
  SiteVisitRecord,
  SiteVisitStats,
  StorePurchase,
  StorePurchaseRequest,
  SupportTicket,
  ToolTab,
  UserPrivateMessage,
  UserWorkspaceSnapshot,
} from './src/types/cloud.ts';
import { spawn } from 'node:child_process';
import { Readable } from 'node:stream';
import {
  decryptBotToken,
  deployTicketPanelToDiscord,
  encryptBotToken,
  ensureBotStatefulDefaults,
  executeBotCommand,
  fetchDiscordBotGuildsRest,
  fetchGuildLiveMetadataRest,
  isBotRunnerActive,
  joinBotVoiceForUserOrChannel,
  leaveBotVoice,
  refreshSoundCloudTrackUrl,
  registerQuestActorTokenHooks,
  registerQuestUserTokenResolver,
  resumeAllRunningBots,
  searchMusicTracks,
  sendDiscordPayload,
  sendOwnerQuestAnnouncement,
  sendQuestSuitePanelToChannel,
  setLiveBotCustomPresence,
  setPublicAppBaseUrl,
  buildQuestCompleteEmbeds,
  checkOwnerQuestDropsWithToken,
  createMovieWatchTogetherInvite,
  startBotRunner,
  startMoviePlaybackInVoiceAndState,
  stopBotRunner,
  syncAllMusicPresencesForBot,
  syncBotCommandsLive,
  syncDiscordVoiceMusicAction,
  updateDiscordBotIdentity,
  type StoredBot,
} from './src/server/botRunner.ts';
import {
  getVoiceSession,
  pauseBotVoice,
  resumeBotVoice,
  setVoiceVolume,
  stopBotVoicePlayback,
} from './src/server/discordVoice.ts';
import {
  buildAvatarPublishPayload,
  ensureAvatarDefaults,
  ensureBankDefaults,
  ensureStreakDefaults,
  startAvatarAutoScheduler,
  stopAvatarAutoScheduler,
} from './src/server/economyAvatarBots.ts';
import {
  BRANDING_ICON_CATALOG,
  BRANDING_PACK_COLORS,
  BRANDING_TEMPLATES_CATALOG,
  type BrandingPackStyle,
  buildBrandingZipBuffer,
  normalizeHex,
  renderAutoLineDividerPng,
  renderBrandingAvatarPng,
  renderBrandingBannerPng,
  renderBrandingSheetPng,
  renderBrandingStripPng,
  resolveDesignColor,
  resolveIconCatalogItem,
  resolveTemplateCatalogItem,
} from './src/server/discordBrandingPack.ts';
import { searchRealMovies } from './src/server/movieStreamEngine.ts';
import {
  CHANNEL_DECOR_PRESETS,
  EMOJI_PACK_CATALOG,
  SERVER_BUILDER_PRESETS,
  buildDiscordServerTemplate,
  buildEmojiZipBuffer,
  checkCustomDiscordUsernames,
  cleanOwnDmMessages,
  decorateGuildChannels,
  generateRareHandleIdeas,
  generateVerifiedDiscordHandles,
  inspectDiscordAccountBadges,
  inspectLinkSafety,
  inspectOwnBotTokenHealth,
  isValidDiscordUsernameCandidate,
  listOwnDmChannels,
  renderEmojiPngBuffer,
  updateDiscordHypeSquadBadge,
  uploadCustomEmojiPackToGuild,
} from './src/server/discordToolsExtended.ts';
import {
  SYSTEM_COMMAND_CATALOG,
  SYSTEM_COMMAND_DIRECTORY,
  SYSTEM_TOTAL_COMMANDS_COUNT,
} from './src/server/botCommandsCatalog.ts';
import { ensureBotTicketConfig } from './src/server/ticketManager.ts';
import { ensureBotSystemConfig, registerOwnerCurrencyHook } from './src/server/systemCommands.ts';
import {
  clearAiMemoryForScope,
  generateAiBotChatReply,
  generateAiBotImage,
  getDefaultBotAiConfig,
} from './src/server/aiBot.ts';
import {
  registerLiveBotPresenceHook,
  registerOAuthPresenceResolver,
  registerPresenceTokenResolver,
  resumeAllSavedAccountStatuses,
  resumeAllVoicePins,
  syncStandaloneAccountStatus,
  syncUserAccountMusicPresence,
  syncUserAccountVoicePin,
} from './src/server/discordPresence.ts';
import {
  fetchDiscordQuests,
  listDiscordSlashQuestRuns,
  listQuestRunsForUser,
  startSafeQuestRun,
  stopQuestRunForUser,
} from './src/server/discordQuests.ts';
import {
  generateProgrammingCode,
  generateRobloxMapAndScripts,
} from './src/server/aiStudio.ts';
import {
  cloneDiscordServer,
  fetchDiscordGuildsOwnedSplit,
  fetchDiscordGuildStats,
  fetchDiscordGuildVoiceChannels,
  leaveDiscordGuilds,
  resolveAndValidateDiscordToken,
} from './src/server/discordServices.ts';
import {
  createSiteFolder,
  deleteSiteFile,
  ensureSiteScaffold,
  getServiceDir,
  listSiteFiles,
  readSiteFile,
  removeSiteDirectory,
  renameSitePath,
  runSiteCommand,
  uploadSiteFiles,
  writeSiteFile,
} from './src/server/hostFiles.ts';

dotenv.config();

interface StoredUser extends PublicUser {
  passwordHash: string;
  lastWorkspaceState?: UserWorkspaceSnapshot;
  discordOAuthAccessTokenEncrypted?: string;
  discordOAuthRefreshTokenEncrypted?: string;
  discordOAuthExpiresAt?: number;
  discordOAuthScopes?: string[];
}

interface StoredDatabase extends CloudDatabase {
  apiKeyHash: string;
}

interface StoredSavedToken extends SavedDiscordToken {
  encryptedToken: string;
}

interface DatabaseSchema {
  users: StoredUser[];
  services: CloudService[];
  bots: StoredBot[];
  deletedBotIds: string[];
  deletedTokenIds: string[];
  bannedIps: string[];
  savedTokens: StoredSavedToken[];
  discordStatuses: DiscordAccountStatusConfig[];
  discordVoicePins: DiscordVoicePinConfig[];
  codeGenerations: CodeGenerationRecord[];
  transactions: BillingTransaction[];
  tickets: SupportTicket[];
  databases: StoredDatabase[];
  purchases: StorePurchase[];
  storeRequests: StorePurchaseRequest[];
  privateMessages: UserPrivateMessage[];
  links: ShortLinkOrPaste[];
  cvs: DeveloperCV[];
  siteVisits: SiteVisitRecord[];
  totalVisitsCount: number;
  pendingDiscordCredits: Record<string, number>;
  userMusicSync: Record<string, AccountMusicSyncConfig>;
  zeroedNonOwnerBalancesV1?: boolean;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'iraq-cloud-db.json');
const BACKUP_DB_PATH = path.join(DATA_DIR, 'iraq-cloud-db.backup.json');
const SECRET_PATH = path.join(DATA_DIR, '.session-secret');
const OAUTH_PENDING_PATH = path.join(DATA_DIR, 'oauth-pending.json');
const COOKIE_NAME = 'iraq_cloud_session';
const OWNER_DISCORD_ID = '1511813970359746692';
const OWNER_CLOUD_EMAIL = 'abdullahmohamadazeez787@gmail.com';

function isPermanentOwnerAccount(u?: { discordId?: string; email?: string } | null): boolean {
  if (!u) return false;
  if (u.discordId === OWNER_DISCORD_ID) return true;
  if (typeof u.email === 'string' && u.email.trim().toLowerCase() === OWNER_CLOUD_EMAIL) return true;
  return false;
}

function hasVerifiedDiscordOrGoogle(u?: { discordId?: string; googleEmail?: string; firebaseUid?: string } | null): boolean {
  if (!u) return false;
  const hasDiscord = Boolean(u.discordId && /^\d{15,22}$/.test(u.discordId));
  const hasGoogle = Boolean(u.firebaseUid || u.googleEmail);
  return hasDiscord || hasGoogle;
}

const AEGIS_MEMBERSHIP_GUILD_ID = '1540336262819610648';
const UNLIMITED_ACCESS_ROLE_IDS = [
  '1577410043198832671', // Diamond membership
  '1577410046269071430', // Gold membership
  '1577410049284903035', // Regular membership
] as const;

const membershipRoleCache = new Map<
  string,
  { allowed: boolean; matchedRoleIds: string[]; checkedAt: number }
>();

function findGuildLookupBotTokens(): string[] {
  const tokens: string[] = [];
  const preferredOrder = [...db.bots].sort((a, b) => {
    const aHasGuild = (a.liveGuilds || []).some((g) => g.guildId === AEGIS_MEMBERSHIP_GUILD_ID) ? 1 : 0;
    const bHasGuild = (b.liveGuilds || []).some((g) => g.guildId === AEGIS_MEMBERSHIP_GUILD_ID) ? 1 : 0;
    if (aHasGuild !== bHasGuild) return bHasGuild - aHasGuild;
    const aOwner = a.templateId.includes('owner') ? 1 : 0;
    const bOwner = b.templateId.includes('owner') ? 1 : 0;
    return bOwner - aOwner;
  });
  for (const bot of preferredOrder) {
    if (bot.platform !== 'discord' || !bot.encryptedToken) continue;
    const dec = decryptBotToken(bot.encryptedToken, TOKEN_SECRETS);
    if (dec && !tokens.includes(dec)) tokens.push(dec);
    if (tokens.length >= 4) break;
  }
  return tokens;
}

async function checkUserHasUnlimitedMembershipRole(
  user?: StoredUser | null,
  forceRefresh = false
): Promise<{ isOwner: boolean; allowed: boolean; matchedRoleIds: string[]; reason?: string }> {
  if (!user) return { isOwner: false, allowed: false, matchedRoleIds: [], reason: 'auth_required' };
  if (isPermanentOwnerAccount(user) || user.role === 'owner') {
    return { isOwner: true, allowed: true, matchedRoleIds: [...UNLIMITED_ACCESS_ROLE_IDS] };
  }
  if (!user.discordId || !/^\d{15,22}$/.test(user.discordId)) {
    return {
      isOwner: false,
      allowed: false,
      matchedRoleIds: [],
      reason: 'discord_not_linked',
    };
  }
  const cacheKey = user.discordId;
  const cached = membershipRoleCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.checkedAt < 60_000) {
    return { isOwner: false, allowed: cached.allowed, matchedRoleIds: cached.matchedRoleIds };
  }

  const botTokens = findGuildLookupBotTokens();
  if (botTokens.length === 0) {
    return {
      isOwner: false,
      allowed: false,
      matchedRoleIds: [],
      reason: 'no_guild_bot_linked',
    };
  }

  for (const botTok of botTokens) {
    try {
      const mRes = await fetch(
        `https://discord.com/api/v10/guilds/${AEGIS_MEMBERSHIP_GUILD_ID}/members/${user.discordId}`,
        {
          headers: { Authorization: `Bot ${botTok}`, 'User-Agent': 'AEGISCloud/2.0' },
          signal: AbortSignal.timeout(4000),
        }
      );
      if (mRes.ok) {
        const member = (await mRes.json().catch(() => null)) as { roles?: string[] } | null;
        const memberRoles = Array.isArray(member?.roles) ? member.roles : [];
        const matchedRoleIds = UNLIMITED_ACCESS_ROLE_IDS.filter((rid) => memberRoles.includes(rid));
        const allowed = matchedRoleIds.length > 0;
        membershipRoleCache.set(cacheKey, { allowed, matchedRoleIds, checkedAt: Date.now() });
        return { isOwner: false, allowed, matchedRoleIds };
      }
      if (mRes.status === 404) {
        membershipRoleCache.set(cacheKey, { allowed: false, matchedRoleIds: [], checkedAt: Date.now() });
        return { isOwner: false, allowed: false, matchedRoleIds: [], reason: 'not_in_guild' };
      }
    } catch {
      // try next bot token if available
    }
  }
  return { isOwner: false, allowed: false, matchedRoleIds: [], reason: 'lookup_failed' };
}
const REQUESTS_WEBHOOK_URL =
  (process.env.IRAQ_REQUESTS_WEBHOOK_URL || '').trim() ||
  'https://discord.com/api/webhooks/1581622078224867418/frseK93sODEbV1UkghadOMV2GXQJLFd9KJ6FQ3xcVvO_F26YntymaHV_0QPQnOD3wuzX';
const TOPUP_WEBHOOK_URL =
  (process.env.IRAQ_TOPUP_WEBHOOK_URL || '').trim() ||
  'https://discord.com/api/webhooks/1581622072839241894/DCkO_GFSHafBEwUwgwdPDcszCau0qtNBRsvWc7ZaDmnKnqk5oJiuvtAbdiWGUxaPBkOv';

function getFirebaseWebApiKey(): string {
  const fromEnv = (process.env.FIREBASE_WEB_API_KEY || '').trim();
  if (fromEnv) return fromEnv;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
      if (typeof parsed.apiKey === 'string') return parsed.apiKey.trim();
    }
  } catch {
    // ignore
  }
  return '';
}

const fallbackCinemaRoom: {
  nowPlaying: MovieItem | null;
  queue: MovieItem[];
  isPlaying: boolean;
  isPaused: boolean;
  volume: number;
  updatedAt: string;
} = {
  nowPlaying: null,
  queue: [],
  isPlaying: false,
  isPaused: false,
  volume: 100,
  updatedAt: new Date().toISOString(),
};

function sanitizeWebhookText(input: string, maxLen = 1000): string {
  return String(input || '')
    .replace(/@everyone/gi, '@\u200beveryone')
    .replace(/@here/gi, '@\u200bhere')
    .replace(/<@&\d+>/g, '[role]')
    .trim()
    .slice(0, maxLen);
}

function validateExternalHttpUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      isPrivateOrReservedIp(host)
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function resolveDiskSecret(): string {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(SECRET_PATH)) {
      const saved = fs.readFileSync(SECRET_PATH, 'utf8').trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_PATH, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return '';
  }
}

function resolveStableAppletSecret(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        projectId?: string;
        appId?: string;
        firestoreDatabaseId?: string;
      };
      if (cfg.projectId && cfg.appId) {
        return crypto
          .createHash('sha256')
          .update(`iraq-cloud-stable-v2:${cfg.projectId}:${cfg.appId}:${cfg.firestoreDatabaseId || ''}`)
          .digest('hex');
      }
    }
  } catch {
    // ignore
  }
  return '';
}

const STABLE_APP_SECRET = resolveStableAppletSecret();
const DISK_SECRET = resolveDiskSecret();
const ENV_SESSION_SECRET = (process.env.SESSION_SECRET || '').trim();
const SESSION_SECRET = ENV_SESSION_SECRET || STABLE_APP_SECRET || DISK_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_CRYPT_SECRET = ENV_SESSION_SECRET || STABLE_APP_SECRET || DISK_SECRET || SESSION_SECRET;
const TOKEN_SECRETS = Array.from(new Set([ENV_SESSION_SECRET, STABLE_APP_SECRET, DISK_SECRET, SESSION_SECRET].filter(Boolean)));

type OAuthAttemptEntry = { status: 'pending' | 'success' | 'error'; ticket?: string; error?: string; exp: number };
const pendingOAuthTickets = new Map<string, { uid: string; exp: number }>();
const pendingOAuthAttempts = new Map<string, OAuthAttemptEntry>();

function loadPendingOAuth() {
  try {
    if (!fs.existsSync(OAUTH_PENDING_PATH)) return;
    const raw = JSON.parse(fs.readFileSync(OAUTH_PENDING_PATH, 'utf8')) as {
      tickets?: Array<[string, { uid: string; exp: number }]>;
      attempts?: Array<[string, OAuthAttemptEntry]>;
    };
    const now = Date.now();
    if (Array.isArray(raw.tickets)) {
      for (const [k, v] of raw.tickets) {
        if (v && typeof v.exp === 'number' && v.exp > now) pendingOAuthTickets.set(k, v);
      }
    }
    if (Array.isArray(raw.attempts)) {
      for (const [k, v] of raw.attempts) {
        if (v && typeof v.exp === 'number' && v.exp > now) pendingOAuthAttempts.set(k, v);
      }
    }
  } catch {
    // ignore corrupt pending state
  }
}

function savePendingOAuth() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const payload = {
      tickets: Array.from(pendingOAuthTickets.entries()),
      attempts: Array.from(pendingOAuthAttempts.entries()),
    };
    fs.writeFileSync(OAUTH_PENDING_PATH, JSON.stringify(payload), 'utf8');
  } catch {
    // non-fatal
  }
}

loadPendingOAuth();

function prunePendingOAuth() {
  const now = Date.now();
  let changed = false;
  for (const [k, v] of pendingOAuthTickets.entries()) {
    if (v.exp < now) {
      pendingOAuthTickets.delete(k);
      changed = true;
    }
  }
  for (const [k, v] of pendingOAuthAttempts.entries()) {
    if (v.exp < now) {
      pendingOAuthAttempts.delete(k);
      changed = true;
    }
  }
  if (changed) savePendingOAuth();
}

function createEmptyDb(): DatabaseSchema {
  return {
    users: [],
    services: [],
    bots: [],
    deletedBotIds: [],
    deletedTokenIds: [],
    bannedIps: [],
    savedTokens: [],
    discordStatuses: [],
    discordVoicePins: [],
    codeGenerations: [],
    transactions: [],
    tickets: [],
    databases: [],
    purchases: [],
    storeRequests: [],
    privateMessages: [],
    links: [],
    cvs: [],
    siteVisits: [],
    totalVisitsCount: 0,
    pendingDiscordCredits: {},
    userMusicSync: {},
    zeroedNonOwnerBalancesV1: true,
  };
}

function hydrateParsedDb(parsed: Partial<DatabaseSchema>): DatabaseSchema {
  const deletedBotIds = Array.isArray(parsed.deletedBotIds)
    ? parsed.deletedBotIds.filter((x): x is string => typeof x === 'string')
    : [];
  const deletedSet = new Set(deletedBotIds);

  const deletedTokenIds = Array.isArray(parsed.deletedTokenIds)
    ? parsed.deletedTokenIds.filter((x): x is string => typeof x === 'string')
    : [];
  const deletedTokenSet = new Set(deletedTokenIds);

  const users = Array.isArray(parsed.users)
    ? parsed.users.map((u) => {
        const ws = u.lastWorkspaceState
          ? {
              ...u.lastWorkspaceState,
              selectedBotId:
                u.lastWorkspaceState.selectedBotId && deletedSet.has(u.lastWorkspaceState.selectedBotId)
                  ? undefined
                  : u.lastWorkspaceState.selectedBotId,
            }
          : undefined;
        return {
          ...u,
          lastWorkspaceState: ws,
          knownIps: Array.isArray(u.knownIps) ? u.knownIps : [],
          role: isPermanentOwnerAccount(u) ? ('owner' as const) : u.role || ('user' as const),
          emailNotifications: u.emailNotifications || {
            securityAlerts: true,
            billingInvoices: true,
            serviceUpdates: true,
          },
        };
      })
    : [];

  return {
    users,
    services: Array.isArray(parsed.services) ? parsed.services : [],
    bots: Array.isArray(parsed.bots)
      ? parsed.bots
          .filter((b) => b && b.id && !deletedSet.has(b.id))
          .map((b) => ({
            ...b,
            connectionMode: b.connectionMode || 'sandbox',
            customCommands: Array.isArray(b.customCommands) ? b.customCommands : [],
          }))
      : [],
    deletedBotIds: deletedBotIds.slice(-1000),
    deletedTokenIds: deletedTokenIds.slice(-1000),
    bannedIps: Array.isArray(parsed.bannedIps)
      ? Array.from(new Set(parsed.bannedIps.filter((x): x is string => typeof x === 'string')))
      : [],
    savedTokens: Array.isArray(parsed.savedTokens)
      ? parsed.savedTokens.filter((t) => t && typeof t.id === 'string' && !deletedTokenSet.has(t.id))
      : [],
    discordStatuses: Array.isArray(parsed.discordStatuses) ? parsed.discordStatuses : [],
    discordVoicePins: Array.isArray(parsed.discordVoicePins) ? parsed.discordVoicePins : [],
    codeGenerations: Array.isArray(parsed.codeGenerations) ? parsed.codeGenerations : [],
    transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
    databases: Array.isArray(parsed.databases) ? parsed.databases : [],
    purchases: Array.isArray(parsed.purchases) ? parsed.purchases : [],
    storeRequests: Array.isArray(parsed.storeRequests) ? parsed.storeRequests : [],
    privateMessages: Array.isArray(parsed.privateMessages) ? parsed.privateMessages : [],
    links: Array.isArray(parsed.links) ? parsed.links : [],
    cvs: Array.isArray(parsed.cvs) ? parsed.cvs : [],
    siteVisits: Array.isArray(parsed.siteVisits) ? parsed.siteVisits.slice(0, 500) : [],
    totalVisitsCount:
      typeof parsed.totalVisitsCount === 'number' && Number.isFinite(parsed.totalVisitsCount)
        ? Math.max(parsed.totalVisitsCount, Array.isArray(parsed.siteVisits) ? parsed.siteVisits.length : 0)
        : Array.isArray(parsed.siteVisits)
          ? parsed.siteVisits.length
          : 0,
    pendingDiscordCredits:
      parsed.pendingDiscordCredits &&
      typeof parsed.pendingDiscordCredits === 'object' &&
      !Array.isArray(parsed.pendingDiscordCredits)
        ? Object.fromEntries(
            Object.entries(parsed.pendingDiscordCredits).filter(
              ([k, v]) => typeof k === 'string' && typeof v === 'number' && Number.isFinite(v) && v > 0
            )
          )
        : {},
    userMusicSync:
      parsed.userMusicSync &&
      typeof parsed.userMusicSync === 'object' &&
      !Array.isArray(parsed.userMusicSync)
        ? parsed.userMusicSync
        : {},
    zeroedNonOwnerBalancesV1: Boolean(parsed.zeroedNonOwnerBalancesV1),
  };
}

function ensureDb(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const candidateFiles = [DB_PATH, BACKUP_DB_PATH];
  for (const filePath of candidateFiles) {
    if (!fs.existsSync(filePath)) continue;
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
      return hydrateParsedDb(parsed);
    } catch {
      // try next backup
    }
  }
  const empty = createEmptyDb();
  fs.writeFileSync(DB_PATH, JSON.stringify(empty, null, 2), 'utf8');
  return empty;
}

let db: DatabaseSchema = ensureDb();

if (!db.zeroedNonOwnerBalancesV1) {
  let resetCount = 0;
  for (const u of db.users) {
    if (!isPermanentOwnerAccount(u) && u.role !== 'owner') {
      if (u.balance !== 0) {
        u.balance = 0;
        resetCount += 1;
      }
    }
  }
  db.zeroedNonOwnerBalancesV1 = true;
  try {
    saveDb();
  } catch {
    // ignore startup write failure if read-only
  }
  if (resetCount > 0) {
    console.log(`[startup] Zeroed AGC balance for ${resetCount} non-owner user(s).`);
  }
}

registerPresenceTokenResolver((userId, savedTokenId) => {
  const entry = db.savedTokens.find((t) => t.id === savedTokenId && t.userId === userId);
  if (!entry) return null;
  return decryptBotToken(entry.encryptedToken, TOKEN_SECRETS);
});

registerOAuthPresenceResolver(async (userId) => {
  const user = db.users.find((u) => u.id === userId);
  if (!user || !user.discordOAuthAccessTokenEncrypted) return null;

  let accessToken = decryptBotToken(user.discordOAuthAccessTokenEncrypted, TOKEN_SECRETS);
  const scopes = user.discordOAuthScopes || [];
  const clientId = (process.env.DISCORD_CLIENT_ID || '').trim() || undefined;
  const clientSecret = (process.env.DISCORD_CLIENT_SECRET || '').trim() || undefined;

  const isExpiring = Boolean(
    user.discordOAuthExpiresAt && Date.now() > user.discordOAuthExpiresAt - 5 * 60 * 1000
  );
  if ((!accessToken || isExpiring) && user.discordOAuthRefreshTokenEncrypted && clientId && clientSecret) {
    const refreshTok = decryptBotToken(user.discordOAuthRefreshTokenEncrypted, TOKEN_SECRETS);
    if (refreshTok) {
      try {
        const refreshRes = await fetch('https://discord.com/api/oauth2/token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
            'User-Agent': 'AEGISCloud/1.0 (+https://aegis-cloud.app)',
          },
          body: new URLSearchParams({
            client_id: clientId,
            client_secret: clientSecret,
            grant_type: 'refresh_token',
            refresh_token: refreshTok,
          }).toString(),
          signal: AbortSignal.timeout(5000),
        });
        if (refreshRes.ok) {
          const refreshed = (await refreshRes.json().catch(() => ({}))) as {
            access_token?: string;
            refresh_token?: string;
            expires_in?: number;
            scope?: string;
          };
          if (refreshed.access_token) {
            accessToken = refreshed.access_token;
            user.discordOAuthAccessTokenEncrypted = encryptBotToken(refreshed.access_token, TOKEN_CRYPT_SECRET);
            if (refreshed.refresh_token) {
              user.discordOAuthRefreshTokenEncrypted = encryptBotToken(refreshed.refresh_token, TOKEN_CRYPT_SECRET);
            }
            user.discordOAuthExpiresAt = Date.now() + (Number(refreshed.expires_in) || 604800) * 1000;
            if (refreshed.scope) {
              user.discordOAuthScopes = refreshed.scope.split(/\s+/).filter(Boolean);
            }
            scheduleSaveDb();
          }
        }
      } catch {
        // fallback to existing access token if refresh transient error
      }
    }
  }

  if (!accessToken) return null;
  return {
    accessToken,
    scopes: user.discordOAuthScopes || scopes,
    appId: clientId,
  };
});

let pendingSaveTimer: NodeJS.Timeout | null = null;

function saveDb() {
  if (pendingSaveTimer) {
    clearTimeout(pendingSaveTimer);
    pendingSaveTimer = null;
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const serialized = JSON.stringify(db, null, 2);
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, serialized, 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
  try {
    const bakTmp = `${BACKUP_DB_PATH}.tmp`;
    fs.writeFileSync(bakTmp, serialized, 'utf8');
    fs.renameSync(bakTmp, BACKUP_DB_PATH);
  } catch {
    // backup write best effort
  }
}

function scheduleSaveDb() {
  if (pendingSaveTimer) return;
  pendingSaveTimer = setTimeout(() => {
    pendingSaveTimer = null;
    try {
      saveDb();
    } catch {
      // retry next write
    }
  }, 80);
}

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, () => {
    if (pendingSaveTimer) {
      try {
        saveDb();
      } catch {
        // ignore exit flush error
      }
    }
    process.exit(0);
  });
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

interface SessionPayload {
  uid: string;
  email?: string;
  name?: string;
  role?: 'user' | 'owner';
  discordId?: string;
  googleEmail?: string;
  firebaseUid?: string;
  exp: number;
}

const SESSION_TTL_MS = 180 * 24 * 60 * 60 * 1000;

function signToken(uidOrUser: string | StoredUser): string {
  const userObj =
    typeof uidOrUser === 'string' ? db.users.find((u) => u.id === uidOrUser) || null : uidOrUser;
  const uid = typeof uidOrUser === 'string' ? uidOrUser : uidOrUser.id;
  const payload: SessionPayload = {
    uid,
    ...(userObj
      ? {
          email: userObj.email,
          name: userObj.name,
          role: userObj.role,
          discordId: userObj.discordId,
          googleEmail: userObj.googleEmail,
          firebaseUid: userObj.firebaseUid,
        }
      : {}),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function resolveOrRehydrateSessionUser(payload: SessionPayload): StoredUser | null {
  let user = db.users.find((u) => u.id === payload.uid) || null;
  if (!user && payload.firebaseUid) {
    user = db.users.find((u) => u.firebaseUid === payload.firebaseUid) || null;
  }
  if (!user && payload.discordId) {
    user = db.users.find((u) => u.discordId === payload.discordId) || null;
  }
  if (!user && payload.email) {
    user = db.users.find((u) => u.email === payload.email) || null;
  }
  if (!user && payload.email) {
    const cleanEmail = payload.email.trim().toLowerCase();
    const isOwner = isPermanentOwnerAccount({ discordId: payload.discordId, email: cleanEmail });
    user = {
      id: payload.uid,
      name: (payload.name || cleanEmail.split('@')[0] || 'AEGIS User').trim().slice(0, 60),
      email: cleanEmail,
      role: isOwner ? 'owner' : payload.role === 'owner' ? 'owner' : 'user',
      discordId: payload.discordId,
      googleEmail: payload.googleEmail,
      firebaseUid: payload.firebaseUid,
      passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
      balance: isOwner ? 500 : 0,
      preferredRegion: 'bgw-1',
      twoFactorEnabled: false,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    scheduleSaveDb();
  }
  if (user && isPermanentOwnerAccount(user) && user.role !== 'owner') {
    user.role = 'owner';
    scheduleSaveDb();
  }
  return user;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const sigBuf = Buffer.from(sig);
  const matched = TOKEN_SECRETS.some((secret) => {
    const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    const expBuf = Buffer.from(expectedSig);
    return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  });
  if (!matched) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.uid || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = decodeURIComponent(pair.slice(idx + 1).trim());
    if (key) out[key] = val;
  }
  return out;
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${180 * 24 * 60 * 60}`,
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [`${COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  let ip =
    (typeof fwd === 'string' ? fwd.split(',')[0].trim() : Array.isArray(fwd) ? fwd[0]?.trim() : '') ||
    (typeof req.headers['x-real-ip'] === 'string' ? req.headers['x-real-ip'].trim() : '') ||
    req.ip ||
    req.socket.remoteAddress ||
    'unknown';
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  return ip.slice(0, 64);
}

function trackUserIp(req: Request, user: StoredUser) {
  const ip = getClientIp(req);
  if (!ip || ip === 'unknown') return;
  const list = Array.isArray(user.knownIps) ? [...user.knownIps] : [];
  if (!list.includes(ip)) {
    list.unshift(ip);
  }
  const trimmed = list.slice(0, 15);
  const changed = user.lastIp !== ip || trimmed.length !== (user.knownIps?.length || 0);
  user.lastIp = ip;
  user.knownIps = trimmed;
  if (changed) scheduleSaveDb();
}

function isUserOrIpBanned(req: Request, user?: StoredUser | null): boolean {
  if (user && (isPermanentOwnerAccount(user) || user.role === 'owner')) {
    return false;
  }
  if (user?.banned) return true;
  const ip = getClientIp(req);
  if (ip && ip !== 'unknown' && db.bannedIps.includes(ip)) return true;
  return false;
}

function buildAccountDisabledPayload(user?: StoredUser | null) {
  return {
    error: 'حسابك معطل، توجه للدعم',
    code: 'ACCOUNT_DISABLED',
    banReason: user?.banReason || 'تم تعطيل هذا الحساب أو حظر عنوان IP الخاص بك من قِبل الإدارة.',
    supportAvailable: true,
  };
}

async function sendDiscordDirectMessage(
  discordUserId: string | undefined,
  opts: {
    content?: string;
    embed: {
      title: string;
      description: string;
      color: number;
      fields?: Array<{ name: string; value: string; inline?: boolean }>;
      footerText?: string;
    };
  }
): Promise<boolean> {
  if (!discordUserId || !/^\d{15,22}$/.test(discordUserId)) return false;
  const candidateTokens: string[] = [];
  for (const b of db.bots) {
    if (b.platform !== 'discord' || !b.encryptedToken || b.status !== 'running') continue;
    const raw = decryptBotToken(b.encryptedToken, TOKEN_SECRETS);
    if (raw && !candidateTokens.includes(raw)) candidateTokens.push(raw);
  }
  for (const b of db.bots) {
    if (b.platform !== 'discord' || !b.encryptedToken) continue;
    const raw = decryptBotToken(b.encryptedToken, TOKEN_SECRETS);
    if (raw && !candidateTokens.includes(raw)) candidateTokens.push(raw);
  }
  for (const botToken of candidateTokens.slice(0, 6)) {
    try {
      const dmRes = await fetch('https://discord.com/api/v10/users/@me/channels', {
        method: 'POST',
        headers: {
          Authorization: `Bot ${botToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ recipient_id: discordUserId }),
        signal: AbortSignal.timeout(5000),
      });
      if (!dmRes.ok) continue;
      const dmData = (await dmRes.json()) as { id?: string };
      if (!dmData?.id) continue;
      const msgRes = await fetch(`https://discord.com/api/v10/channels/${dmData.id}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bot ${botToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: opts.content || undefined,
          embeds: [
            {
              title: opts.embed.title,
              description: opts.embed.description,
              color: opts.embed.color,
              fields: opts.embed.fields,
              footer: { text: opts.embed.footerText || 'ايجيس Store · Private Notice' },
              timestamp: new Date().toISOString(),
            },
          ],
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (msgRes.ok) return true;
    } catch {
      // try next bot token
    }
  }
  return false;
}

function pushUserPrivateMessage(msg: Omit<UserPrivateMessage, 'id' | 'read' | 'createdAt'>): UserPrivateMessage {
  const entry: UserPrivateMessage = {
    ...msg,
    id: `pm_${crypto.randomBytes(5).toString('hex')}`,
    read: false,
    createdAt: new Date().toISOString(),
  };
  db.privateMessages.unshift(entry);
  if (db.privateMessages.length > 600) {
    db.privateMessages = db.privateMessages.slice(0, 600);
  }
  return entry;
}

function sanitizeUser(user: StoredUser): PublicUser {
  const {
    passwordHash: _ignored,
    discordOAuthAccessTokenEncrypted: _ignoredOAuthAccess,
    discordOAuthRefreshTokenEncrypted: _ignoredOAuthRefresh,
    discordOAuthExpiresAt: _ignoredOAuthExp,
    discordOAuthScopes: scopes,
    lastIp: _ignoredLastIp,
    knownIps: _ignoredKnownIps,
    ...pub
  } = user;
  return {
    ...pub,
    discordAuthConnected: Boolean(user.discordId || user.discordOAuthAccessTokenEncrypted),
    discordPresenceScopeGranted: Boolean(scopes?.includes('activities.write')),
    role: isPermanentOwnerAccount(pub) ? 'owner' : pub.role || 'user',
    emailNotifications: pub.emailNotifications || {
      securityAlerts: true,
      billingInvoices: true,
      serviceUpdates: true,
    },
  };
}

function sanitizeUserForOwner(user: StoredUser): PublicUser {
  return {
    ...sanitizeUser(user),
    lastIp: user.lastIp,
    knownIps: Array.isArray(user.knownIps) ? user.knownIps : [],
  };
}

function sanitizeBot(bot: StoredBot): CloudBot {
  ensureBotStatefulDefaults(bot);
  const { encryptedToken: _ignored, ...pub } = bot;
  return pub;
}

function sanitizeDatabase(database: StoredDatabase): CloudDatabase {
  const { apiKeyHash: _ignored, ...pub } = database;
  return pub;
}

function sanitizeSavedToken(item: StoredSavedToken): SavedDiscordToken {
  const { encryptedToken: _ignored, ...pub } = item;
  return pub;
}

function isDecryptableEncryptedToken(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (trimmed.length < 16 || trimmed.length > 1024) return false;
  return Boolean(decryptBotToken(trimmed, TOKEN_SECRETS));
}

function findMatchingSavedBotToken(userId: string, bot: Pick<StoredBot, 'id' | 'botId'>): StoredSavedToken | undefined {
  return db.savedTokens.find(
    (t) =>
      t.userId === userId &&
      t.tokenType === 'bot' &&
      ((t.linkedBotId && t.linkedBotId === bot.id) || (bot.botId && t.discordId === bot.botId))
  );
}

function upsertSavedTokenForUser(opts: {
  userId: string;
  rawToken: string;
  tokenType: 'bot' | 'user';
  discordId: string;
  username: string;
  globalName?: string;
  avatarUrl?: string;
  label?: string;
  source: 'vault' | 'bot-maker';
  linkedBotId?: string;
}): StoredSavedToken {
  const now = new Date().toISOString();
  const existing = db.savedTokens.find(
    (t) =>
      t.userId === opts.userId &&
      ((opts.discordId && t.discordId === opts.discordId && t.tokenType === opts.tokenType) ||
        (opts.linkedBotId && t.linkedBotId === opts.linkedBotId))
  );
  const encryptedToken = encryptBotToken(opts.rawToken, TOKEN_CRYPT_SECRET);
  if (existing) {
    existing.label = opts.label || existing.label || opts.username;
    existing.username = opts.username || existing.username;
    existing.globalName = opts.globalName || existing.globalName;
    existing.avatarUrl = opts.avatarUrl || existing.avatarUrl;
    existing.tokenMasked = maskToken(opts.rawToken);
    existing.encryptedToken = encryptedToken;
    if (opts.linkedBotId) existing.linkedBotId = opts.linkedBotId;
    existing.lastUsedAt = now;
    return existing;
  }

  const created: StoredSavedToken = {
    id: `tok_${crypto.randomBytes(6).toString('hex')}`,
    userId: opts.userId,
    label: opts.label || opts.username || 'Discord Token',
    tokenType: opts.tokenType,
    discordId: opts.discordId,
    username: opts.username,
    globalName: opts.globalName,
    avatarUrl: opts.avatarUrl,
    tokenMasked: maskToken(opts.rawToken),
    encryptedToken,
    source: opts.source,
    linkedBotId: opts.linkedBotId,
    createdAt: now,
    lastUsedAt: now,
  };
  db.savedTokens.unshift(created);
  return created;
}

async function resolveDiscordServicesAuth(opts: {
  userId: string;
  savedTokenId?: string;
  rawToken?: string;
  preferredType?: 'auto' | 'bot' | 'user';
  saveToken?: boolean;
  label?: string;
}): Promise<{
  ok: boolean;
  authHeader?: string;
  rawToken?: string;
  tokenType?: 'bot' | 'user';
  account?: {
    id: string;
    username: string;
    globalName?: string;
    avatarUrl?: string;
    bot: boolean;
  };
  savedEntry?: SavedDiscordToken;
  error?: string;
}> {
  if (opts.savedTokenId) {
    const entry = db.savedTokens.find((t) => t.id === opts.savedTokenId && t.userId === opts.userId);
    if (!entry) {
      return { ok: false, error: 'التوكن المحفوظ غير موجود أو لا يخص حسابك.' };
    }
    const decrypted = decryptBotToken(entry.encryptedToken, TOKEN_SECRETS);
    if (!decrypted) {
      return { ok: false, error: 'تعذر فك تشفير التوكن المحفوظ. أعد إضافته مرة واحدة.' };
    }
    const check = await resolveAndValidateDiscordToken(decrypted, entry.tokenType);
    if (!check.ok || !check.authHeader || !check.account) {
      return { ok: false, error: check.error || 'التوكن المحفوظ لم يعد صالحاً لدى Discord.' };
    }
    entry.lastUsedAt = new Date().toISOString();
    entry.username = check.account.username;
    entry.avatarUrl = check.account.avatarUrl || entry.avatarUrl;
    saveDb();
    return {
      ok: true,
      authHeader: check.authHeader,
      rawToken: check.rawToken,
      tokenType: check.tokenType,
      account: check.account,
      savedEntry: sanitizeSavedToken(entry),
    };
  }

  const raw = (opts.rawToken || '').trim();
  if (!raw) {
    return { ok: false, error: 'أدخل التوكن أو اختر توكناً محفوظاً من القائمة.' };
  }
  const check = await resolveAndValidateDiscordToken(raw, opts.preferredType || 'auto');
  if (!check.ok || !check.authHeader || !check.account || !check.rawToken || !check.tokenType) {
    return { ok: false, error: check.error || 'فشل التحقق من التوكن.' };
  }

  let savedEntry: SavedDiscordToken | undefined;
  if (opts.saveToken !== false) {
    const stored = upsertSavedTokenForUser({
      userId: opts.userId,
      rawToken: check.rawToken,
      tokenType: check.tokenType,
      discordId: check.account.id,
      username: check.account.username,
      globalName: check.account.globalName,
      avatarUrl: check.account.avatarUrl,
      label: (opts.label || '').trim() || check.account.globalName || check.account.username,
      source: 'vault',
    });
    saveDb();
    savedEntry = sanitizeSavedToken(stored);
  }

  return {
    ok: true,
    authHeader: check.authHeader,
    rawToken: check.rawToken,
    tokenType: check.tokenType,
    account: check.account,
    savedEntry,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface OAuthStatePayload {
  nonce: string;
  attemptId: string;
  redirectUri: string;
  exp: number;
}

function signOAuthState(redirectUri: string, attemptId: string): string {
  const payload: OAuthStatePayload = {
    nonce: crypto.randomBytes(12).toString('hex'),
    attemptId,
    redirectUri,
    exp: Date.now() + 10 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyOAuthState(state: string): OAuthStatePayload | null {
  const parts = state.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as OAuthStatePayload;
    if (!payload.redirectUri || !payload.attemptId || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function resolveDiscordRedirectUri(requestedOrigin?: string): string {
  const envBase = (process.env.APP_URL || '').trim().replace(/\/$/, '');
  if (requestedOrigin) {
    try {
      const parsed = new URL(requestedOrigin);
      const isAllowed =
        (parsed.protocol === 'https:' && parsed.hostname.endsWith('.run.app')) ||
        parsed.origin === 'http://localhost:3000' ||
        parsed.origin === 'http://127.0.0.1:3000' ||
        (envBase && parsed.origin === envBase);
      if (isAllowed) {
        return `${parsed.origin}/auth/discord/callback`;
      }
    } catch {
      // fall back to envBase
    }
  }
  if (envBase) {
    return `${envBase}/auth/discord/callback`;
  }
  return 'http://localhost:3000/auth/discord/callback';
}

function maskToken(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    const suffix = crypto.randomBytes(4).toString('hex');
    return `IC_SANDBOX_****_${suffix}`;
  }
  if (trimmed.length <= 10) return '****' + trimmed.slice(-3);
  return `${trimmed.slice(0, 5)}••••••••${trimmed.slice(-4)}`;
}

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const octets = ip.split('.').map(Number);
    if (octets.length !== 4) return true;
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::' || normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) {
    return true;
  }
  return false;
}

interface AuthedRequest extends Request {
  authUser?: StoredUser;
}

function verifyOriginForCookieMutation(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  let viaCookie = false;

  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[COOKIE_NAME]) {
      token = cookies[COOKIE_NAME];
      viaCookie = true;
    }
  }

  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  if (viaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !verifyOriginForCookieMutation(req)) {
    res.status(403).json({ error: 'Invalid request origin' });
    return;
  }

  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }

  const user = resolveOrRehydrateSessionUser(payload);
  if (!user) {
    res.status(401).json({ error: 'Account not found' });
    return;
  }

  trackUserIp(req, user);
  if (isUserOrIpBanned(req, user)) {
    clearSessionCookie(req, res);
    res.status(403).json(buildAccountDisabledPayload(user));
    return;
  }

  req.authUser = user;
  next();
}

function requireOwner(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.authUser || req.authUser.role !== 'owner') {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  next();
}

function generateNodeIp(regionId: string): string {
  const prefixMap: Record<string, string> = {
    'bgw-1': '185.198.42',
    'fra-1': '91.214.68',
    'dxb-1': '194.233.74',
    'ist-1': '176.235.91',
  };
  const base = prefixMap[regionId] || '185.198.42';
  const octet = Math.floor(20 + Math.random() * 220);
  return `${base}.${octet}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(
    compression({
      threshold: 1024,
      filter: (req, res) => {
        if (
          req.path.startsWith('/api/movies/stream') ||
          req.path.startsWith('/api/cinema/poster') ||
          req.path.startsWith('/api/video/')
        ) {
          return false;
        }
        return compression.filter(req, res);
      },
    })
  );
  app.use(express.json({ limit: '10mb' }));
  app.use((_req, res, next) => {
    res.setHeader(
      'Content-Security-Policy',
      "frame-ancestors 'self' https://discord.com https://*.discord.com https://*.discordsays.com"
    );
    next();
  });

  function resolveOptionalAuthUser(req: Request): StoredUser | null {
    const authHeader = req.headers.authorization;
    let token: string | null = null;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else {
      const cookies = parseCookies(req.headers.cookie);
      if (cookies[COOKIE_NAME]) token = cookies[COOKIE_NAME];
    }
    if (!token) return null;
    const payload = verifyToken(token);
    if (!payload) return null;
    return resolveOrRehydrateSessionUser(payload);
  }

  function recordSiteVisit(req: Request, rawPath: string) {
    const ip = getClientIp(req) || 'unknown';
    const pathClean = String(rawPath || '/').trim().slice(0, 80) || '/';
    const user = resolveOptionalAuthUser(req);
    const nowMs = Date.now();
    const recentSame = db.siteVisits.find(
      (v) => v.ip === ip && v.path === pathClean && nowMs - new Date(v.visitedAt).getTime() < 25_000
    );
    if (recentSame) {
      if (user && !recentSame.userId) {
        recentSame.userId = user.id;
        recentSame.userName = user.name;
        scheduleSaveDb();
      }
      return;
    }
    db.totalVisitsCount = (db.totalVisitsCount || 0) + 1;
    const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'].slice(0, 140) : undefined;
    db.siteVisits.unshift({
      id: `vis_${crypto.randomBytes(4).toString('hex')}`,
      ip,
      path: pathClean,
      userAgent: ua,
      userId: user?.id,
      userName: user?.name,
      visitedAt: new Date(nowMs).toISOString(),
    });
    if (db.siteVisits.length > 500) {
      db.siteVisits = db.siteVisits.slice(0, 500);
    }
    scheduleSaveDb();
  }

  // Public catalog (hide ownerOnly templates unless caller is verified owner)
  app.get('/api/catalog', (req, res) => {
    const caller = resolveOptionalAuthUser(req);
    const isOwnerCaller = caller?.role === 'owner';
    const templates = isOwnerCaller ? BOT_TEMPLATES : BOT_TEMPLATES.filter((t) => !t.ownerOnly);
    res.json({ plans: HOST_PLANS, botTemplates: templates, regions: REGIONS });
  });

  app.post('/api/visit', (req, res) => {
    const sectionPath = typeof req.body?.path === 'string' ? req.body.path : '/';
    recordSiteVisit(req, sectionPath);
    res.json({ ok: true, totalVisits: db.totalVisitsCount || db.siteVisits.length });
  });

  // Auth routes
  app.post('/api/auth/register', (req, res) => {
    if (isUserOrIpBanned(req, null)) {
      res.status(403).json(buildAccountDisabledPayload(null));
      return;
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2 || name.length > 60) {
      res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    if (db.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An AEGIS Account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const isOwnerReg = isPermanentOwnerAccount({ email });
    const user: StoredUser = {
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      name,
      email,
      role: isOwnerReg ? 'owner' : 'user',
      passwordHash: hashPassword(password),
      balance: isOwnerReg ? 500.0 : 0.0,
      preferredRegion: 'bgw-1',
      twoFactorEnabled: false,
      createdAt: now,
    };
    trackUserIp(req, user);

    db.users.push(user);
    if (user.balance > 0) {
      const welcomeTx: BillingTransaction = {
        id: `tx_${crypto.randomBytes(6).toString('hex')}`,
        userId: user.id,
        type: 'topup',
        method: 'ايجيس Credit',
        descriptionAr: 'رصيد المالك الترحيبي (ايجيس Owner)',
        descriptionEn: 'Owner welcome credit (ايجيس Owner)',
        amount: user.balance,
        createdAt: now,
      };
      db.transactions.unshift(welcomeTx);
    }
    saveDb();

    const token = signToken(user.id);
    setSessionCookie(req, res, token);
    res.status(201).json({ user: sanitizeUser(user), sessionToken: token });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = db.users.find((u) => u.email === email);
    if (user && isUserOrIpBanned(req, user)) {
      res.status(403).json(buildAccountDisabledPayload(user));
      return;
    }
    if (!user && isUserOrIpBanned(req, null)) {
      res.status(403).json(buildAccountDisabledPayload(null));
      return;
    }
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (isPermanentOwnerAccount(user) && user.role !== 'owner') {
      user.role = 'owner';
      saveDb();
    }

    trackUserIp(req, user);
    if (isUserOrIpBanned(req, user)) {
      res.status(403).json(buildAccountDisabledPayload(user));
      return;
    }

    const token = signToken(user.id);
    setSessionCookie(req, res, token);
    res.json({ user: sanitizeUser(user), sessionToken: token });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const refreshed = signToken(req.authUser!.id);
    setSessionCookie(req, res, refreshed);
    res.json({ user: sanitizeUser(req.authUser!), sessionToken: refreshed });
  });

  async function verifyFirebaseGoogleIdToken(idToken: string): Promise<{
    ok: true;
    uid: string;
    email: string;
    displayName?: string;
    photoUrl?: string;
  } | { ok: false; status: number; error: string }> {
    const apiKey = getFirebaseWebApiKey();
    if (!apiKey) {
      return { ok: false, status: 503, error: 'Firebase Auth is not configured on the server.' };
    }
    try {
      const verifyRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
          signal: AbortSignal.timeout(6000),
        }
      );
      if (!verifyRes.ok) {
        return { ok: false, status: 401, error: 'Invalid or expired Firebase session.' };
      }
      const verifyData = (await verifyRes.json()) as {
        users?: Array<{
          localId?: string;
          email?: string;
          emailVerified?: boolean;
          displayName?: string;
          photoUrl?: string;
        }>;
      };
      const fbUser = verifyData.users?.[0];
      if (!fbUser?.email || fbUser.emailVerified !== true || !fbUser.localId) {
        return { ok: false, status: 401, error: 'Verified Google email is required.' };
      }
      return {
        ok: true,
        uid: fbUser.localId,
        email: fbUser.email.trim().toLowerCase(),
        displayName: fbUser.displayName,
        photoUrl: fbUser.photoUrl,
      };
    } catch {
      return { ok: false, status: 502, error: 'Unable to verify Google Firebase session.' };
    }
  }

  app.post('/api/auth/firebase-restore', async (req, res) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken || idToken.length > 4096) {
      res.status(400).json({ error: 'Firebase ID token is required.' });
      return;
    }
    const verified = await verifyFirebaseGoogleIdToken(idToken);
    if (!verified.ok) {
      res.status(verified.status).json({ error: verified.error });
      return;
    }

    const { uid: firebaseUid, email, displayName, photoUrl } = verified;
    const isCloudOwner = email === OWNER_CLOUD_EMAIL;
    const now = new Date().toISOString();

    let user =
      db.users.find((u) => u.firebaseUid === firebaseUid) ||
      db.users.find((u) => u.googleEmail === email) ||
      db.users.find((u) => u.email === email) ||
      (isCloudOwner ? db.users.find((u) => u.discordId === OWNER_DISCORD_ID) : undefined);

    if (isUserOrIpBanned(req, user) && !isCloudOwner) {
      res.status(403).json(buildAccountDisabledPayload(user));
      return;
    }

    if (!user) {
      user = {
        id: `usr_${crypto.randomBytes(6).toString('hex')}`,
        name: (displayName || email.split('@')[0] || 'AEGIS User').trim().slice(0, 60),
        email,
        googleEmail: email,
        firebaseUid,
        avatarUrl: typeof photoUrl === 'string' ? photoUrl.slice(0, 500) : undefined,
        role: isCloudOwner ? 'owner' : 'user',
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        balance: isCloudOwner ? 500 : 0,
        preferredRegion: 'bgw-1',
        twoFactorEnabled: false,
        createdAt: now,
      };
      db.users.push(user);
    } else {
      user.firebaseUid = firebaseUid;
      user.googleEmail = email;
      if (isCloudOwner || isPermanentOwnerAccount(user)) user.role = 'owner';
      if (photoUrl && !user.avatarUrl) user.avatarUrl = photoUrl.slice(0, 500);
      // Merge bots from split owner account if owner signed in with both Discord & Google earlier
      if (isCloudOwner) {
        const splitOwner = db.users.find(
          (other) =>
            other.id !== user!.id &&
            (other.discordId === OWNER_DISCORD_ID || other.email === OWNER_CLOUD_EMAIL)
        );
        if (splitOwner) {
          if (!user.discordId && splitOwner.discordId) user.discordId = splitOwner.discordId;
          for (const b of db.bots) {
            if (b.userId === splitOwner.id) b.userId = user.id;
          }
          for (const s of db.services) {
            if (s.userId === splitOwner.id) s.userId = user.id;
          }
          for (const st of db.savedTokens) {
            if (st.userId === splitOwner.id) st.userId = user.id;
          }
        }
      }
    }

    trackUserIp(req, user);
    if (isUserOrIpBanned(req, user)) {
      res.status(403).json(buildAccountDisabledPayload(user));
      return;
    }

    saveDb();
    const token = signToken(user);
    setSessionCookie(req, res, token);
    res.json({ user: sanitizeUser(user), sessionToken: token });
  });

  app.post('/api/auth/link-google', requireAuth, async (req: AuthedRequest, res) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken || idToken.length > 4096) {
      res.status(400).json({ error: 'Firebase ID token is required.' });
      return;
    }
    const verified = await verifyFirebaseGoogleIdToken(idToken);
    if (!verified.ok) {
      res.status(verified.status).json({ error: verified.error });
      return;
    }

    const user = req.authUser!;
    user.firebaseUid = verified.uid;
    user.googleEmail = verified.email;
    if (verified.email === OWNER_CLOUD_EMAIL || isPermanentOwnerAccount(user)) {
      user.role = 'owner';
    }
    if (verified.photoUrl && !user.avatarUrl) {
      user.avatarUrl = verified.photoUrl.slice(0, 500);
    }

    // Move any orphan bots/services from a prior Google-only shell account into the current unified account
    const priorShell = db.users.find(
      (other) =>
        other.id !== user.id &&
        (other.firebaseUid === verified.uid || other.email === verified.email)
    );
    if (priorShell) {
      for (const b of db.bots) {
        if (b.userId === priorShell.id) b.userId = user.id;
      }
      for (const s of db.services) {
        if (s.userId === priorShell.id) s.userId = user.id;
      }
      for (const st of db.savedTokens) {
        if (st.userId === priorShell.id) st.userId = user.id;
      }
    }

    saveDb();
    const token = signToken(user);
    setSessionCookie(req, res, token);
    res.json({ user: sanitizeUser(user), sessionToken: token });
  });

  // Persistent Server-Backed Workspace Resume Snapshot ("حفظ آخر عملك / أكمل من حيث تركت")
  app.get('/api/workspace/state', requireAuth, (req: AuthedRequest, res) => {
    res.json({ snapshot: req.authUser!.lastWorkspaceState || null });
  });

  const handleSaveWorkspaceState = (req: AuthedRequest, res: Response) => {
    const raw = req.body?.snapshot || req.body;
    if (!raw || typeof raw !== 'object' || typeof raw.section !== 'string') {
      res.status(400).json({ error: 'Invalid workspace snapshot payload.' });
      return;
    }
    const allowedSections = new Set([
      'home',
      'host',
      'free-host',
      'maker',
      'tools',
      'database',
      'store',
      'x',
      'cv',
      'account',
    ]);
    if (!allowedSections.has(raw.section)) {
      res.status(400).json({ error: 'Unsupported workspace section.' });
      return;
    }
    const allowedToolTabs = new Set<ToolTab>([
      'status',
      'voicepin',
      'quests',
      'stats',
      'badges',
      'dmclean',
      'emojipack',
      'channeldecor',
      'serverbuilder',
      'linkcheck',
      'usergen',
      'codegen',
      'roblox',
      'leave',
      'cloner',
      'vault',
      'embed',
      'network',
      'formatter',
      'cron',
      'videodl',
      'packagetext',
    ]);
    const cleanStr = (v: unknown, max = 80) =>
      typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;
    const rawToolsTab = cleanStr(raw.toolsTab, 30);
    const snapshot: UserWorkspaceSnapshot = {
      section: raw.section,
      accountTab: cleanStr(raw.accountTab, 30),
      toolsTab:
        rawToolsTab && allowedToolTabs.has(rawToolsTab as ToolTab)
          ? (rawToolsTab as ToolTab)
          : undefined,
      selectedBotId: cleanStr(raw.selectedBotId, 60),
      selectedServiceId: cleanStr(raw.selectedServiceId, 60),
      selectedSavedTokenId: cleanStr(raw.selectedSavedTokenId, 60),
      lastAiRecordId: cleanStr(raw.lastAiRecordId, 60),
      labelAr: cleanStr(raw.labelAr, 120) || 'آخر مساحة عمل',
      labelEn: cleanStr(raw.labelEn, 120) || 'Last workspace',
      updatedAt: cleanStr(raw.updatedAt, 40) || new Date().toISOString(),
    };
    req.authUser!.lastWorkspaceState = snapshot;
    saveDb();
    res.json({ snapshot });
  };

  app.put('/api/workspace/state', requireAuth, handleSaveWorkspaceState);
  app.post('/api/workspace/state', requireAuth, handleSaveWorkspaceState);

  // Discord OAuth: Step 1 - Generate Authorization URL
  app.get('/api/auth/discord/url', (req, res) => {
    prunePendingOAuth();
    const clientId = (process.env.DISCORD_CLIENT_ID || '').trim();
    const clientSecret = (process.env.DISCORD_CLIENT_SECRET || '').trim();
    const requestedOrigin = typeof req.query.origin === 'string' ? req.query.origin : undefined;
    const redirectUri = resolveDiscordRedirectUri(requestedOrigin);

    if (!clientId || !clientSecret) {
      res.status(503).json({
        error: 'Discord OAuth is not configured on the server yet. Add DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET in ايجيس Secrets.',
        redirectUri,
      });
      return;
    }

    const attemptId = crypto.randomBytes(16).toString('base64url');
    pendingOAuthAttempts.set(attemptId, {
      status: 'pending',
      exp: Date.now() + 10 * 60 * 1000,
    });
    savePendingOAuth();

    const mode = req.query.mode === 'presence' ? 'presence' : 'login';
    const state = signOAuthState(redirectUri, attemptId);
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: mode === 'presence' ? 'identify email activities.write' : 'identify email',
      state,
      prompt: 'consent',
    });

    res.json({
      url: `https://discord.com/oauth2/authorize?${params.toString()}`,
      redirectUri,
      attemptId,
    });
  });

  // Discord OAuth: Polling status fallback for mobile browsers where window.opener is null
  app.get('/api/auth/discord/status', (req, res) => {
    prunePendingOAuth();
    const attemptId = typeof req.query.attempt === 'string' ? req.query.attempt : '';
    const entry = pendingOAuthAttempts.get(attemptId);
    if (!entry) {
      res.status(404).json({ status: 'expired' });
      return;
    }
    if (entry.status === 'success' && entry.ticket) {
      res.json({ status: 'success', ticket: entry.ticket });
      return;
    }
    if (entry.status === 'error') {
      res.json({ status: 'error', error: entry.error || 'Discord authentication failed.' });
      return;
    }
    res.json({ status: 'pending' });
  });

  // Discord OAuth: Step 2 - Handle Callback and Exchange Authorization Code
  app.get(['/auth/discord/callback', '/auth/discord/callback/'], async (req, res) => {
    const renderPopupResult = (payload: { type: 'IRAQ_CLOUD_OAUTH_SUCCESS'; ticket: string } | { type: 'IRAQ_CLOUD_OAUTH_ERROR'; error: string }, attemptId?: string) => {
      if (attemptId) {
        pendingOAuthAttempts.set(
          attemptId,
          payload.type === 'IRAQ_CLOUD_OAUTH_SUCCESS'
            ? { status: 'success', ticket: payload.ticket, exp: Date.now() + 120_000 }
            : { status: 'error', error: payload.error, exp: Date.now() + 120_000 }
        );
        savePendingOAuth();
      }

      const fallbackUrl =
        payload.type === 'IRAQ_CLOUD_OAUTH_SUCCESS'
          ? `/?oauth_ticket=${encodeURIComponent(payload.ticket)}`
          : `/?oauth_error=${encodeURIComponent(payload.error)}`;

      const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
      const safeFallback = JSON.stringify(fallbackUrl).replace(/</g, '\\u003c');
      const statusText =
        payload.type === 'IRAQ_CLOUD_OAUTH_SUCCESS'
          ? 'تم تسجيل الدخول عبر Discord بنجاح. جارٍ العودة إلى ايجيس...'
          : payload.error;

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ايجيس · Discord Auth</title>
  </head>
  <body style="background:#0b0608;color:#f5ecee;font-family:sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px;">
    <div style="max-width:440px;background:#190d12;border:1px solid rgba(220,38,38,0.28);border-radius:12px;padding:24px;">
      <p style="font-size:15px;line-height:1.6;margin:0 0 16px 0;" id="status-msg"></p>
      <a href="${fallbackUrl.replace(/"/g, '&quot;')}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#dc2626;color:#fff;text-decoration:none;font-size:14px;font-weight:600;">
        العودة إلى ايجيس
      </a>
      <script>
        (function(){
          var msg = ${safeJson};
          var fallbackUrl = ${safeFallback};
          document.getElementById('status-msg').textContent = ${JSON.stringify(statusText).replace(/</g, '\\u003c')};
          try {
            if (typeof BroadcastChannel !== 'undefined') {
              var bc = new BroadcastChannel('iraq_cloud_oauth');
              bc.postMessage(msg);
              bc.close();
            }
          } catch (e) {}
          if (window.opener && !window.opener.closed) {
            try {
              window.opener.postMessage(msg, '*');
            } catch (e) {}
            try {
              window.close();
            } catch (e) {}
          } else {
            window.location.replace(fallbackUrl);
          }
        })();
      </script>
    </div>
  </body>
</html>`);
    };

    const rawState = typeof req.query.state === 'string' ? req.query.state.trim() : '';
    const verifiedState = rawState ? verifyOAuthState(rawState) : null;
    const attemptId = verifiedState?.attemptId;

    const oauthError = typeof req.query.error === 'string' ? req.query.error : '';
    if (oauthError) {
      const desc = typeof req.query.error_description === 'string' ? ` (${req.query.error_description})` : '';
      const friendlyError =
        oauthError === 'invalid_scope'
          ? 'تطبيق Discord Developer الحالي لم يحصل على صلاحية activities.write (مقصورة على التطبيقات المعتمدة من Discord). يمكنك تفعيل ظهور الأغنية من البوت والفويس مباشرة أو عبر التوكن المحفوظ.'
          : `Discord authorization cancelled: ${oauthError}${desc}`;
      renderPopupResult({ type: 'IRAQ_CLOUD_OAUTH_ERROR', error: friendlyError }, attemptId);
      return;
    }

    const code = typeof req.query.code === 'string' ? req.query.code.trim() : '';
    if (!code || !rawState) {
      renderPopupResult(
        { type: 'IRAQ_CLOUD_OAUTH_ERROR', error: 'Missing authorization code or state from Discord.' },
        attemptId
      );
      return;
    }

    if (!verifiedState) {
      renderPopupResult({ type: 'IRAQ_CLOUD_OAUTH_ERROR', error: 'Invalid or expired OAuth state. Please try again.' });
      return;
    }

    const clientId = (process.env.DISCORD_CLIENT_ID || '').trim();
    const clientSecret = (process.env.DISCORD_CLIENT_SECRET || '').trim();
    if (!clientId || !clientSecret) {
      renderPopupResult(
        { type: 'IRAQ_CLOUD_OAUTH_ERROR', error: 'Server missing DISCORD_CLIENT_ID or DISCORD_CLIENT_SECRET.' },
        attemptId
      );
      return;
    }

    try {
      const bodyParams = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: verifiedState.redirectUri,
      });

      const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'User-Agent': 'AEGISCloud/1.0 (+https://aegis-cloud.app)',
        },
        body: bodyParams.toString(),
      });

      const tokenData = (await tokenRes.json().catch(() => ({}))) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        scope?: string;
        error?: string;
        error_description?: string;
      };

      if (!tokenRes.ok || !tokenData.access_token) {
        const detail = tokenData.error_description || tokenData.error || `HTTP ${tokenRes.status}`;
        console.error('Discord token exchange failed:', {
          status: tokenRes.status,
          detail,
          redirectUri: verifiedState.redirectUri,
        });
        renderPopupResult(
          {
            type: 'IRAQ_CLOUD_OAUTH_ERROR',
            error: `Discord token exchange failed (${detail}). Make sure Redirect URI "${verifiedState.redirectUri}" is added in Discord Developer Portal.`,
          },
          attemptId
        );
        return;
      }

      const profileRes = await fetch('https://discord.com/api/users/@me', {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          'User-Agent': 'AEGISCloud/1.0 (+https://aegis-cloud.app)',
        },
      });

      if (!profileRes.ok) {
        renderPopupResult(
          {
            type: 'IRAQ_CLOUD_OAUTH_ERROR',
            error: `Failed to fetch Discord user profile (HTTP ${profileRes.status}).`,
          },
          attemptId
        );
        return;
      }

      const discordUser = (await profileRes.json()) as {
        id: string;
        username: string;
        global_name?: string | null;
        email?: string | null;
        verified?: boolean;
        avatar?: string | null;
      };

      const email =
        discordUser.email && discordUser.verified
          ? discordUser.email.toLowerCase()
          : `${discordUser.id}@discord.aegis-cloud.local`;
      const isOwner = isPermanentOwnerAccount({ discordId: discordUser.id, email });
      const displayName = (discordUser.global_name || discordUser.username || 'Discord User').slice(0, 60);
      const avatarUrl = discordUser.avatar
        ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png`
        : undefined;

      let user = db.users.find(
        (u) => u.discordId === discordUser.id || (discordUser.verified && u.email === email)
      );

      if (isUserOrIpBanned(req, user) && !isOwner) {
        renderPopupResult(
          {
            type: 'IRAQ_CLOUD_OAUTH_ERROR',
            error: buildAccountDisabledPayload(user).error,
          },
          attemptId
        );
        return;
      }

      const now = new Date().toISOString();
      if (!user) {
        user = {
          id: `usr_${crypto.randomBytes(6).toString('hex')}`,
          name: displayName,
          email,
          role: isOwner ? 'owner' : 'user',
          discordId: discordUser.id,
          avatarUrl,
          passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
          balance: isOwner ? 500.0 : 0.0,
          preferredRegion: 'bgw-1',
          twoFactorEnabled: false,
          createdAt: now,
        };
        db.users.push(user);
        if (user.balance > 0) {
          db.transactions.unshift({
            id: `tx_${crypto.randomBytes(6).toString('hex')}`,
            userId: user.id,
            type: 'topup',
            method: 'Discord OAuth Credit',
            descriptionAr: 'رصيد المالك الترحيبي (ايجيس Owner)',
            descriptionEn: 'Owner welcome credit (ايجيس Owner)',
            amount: user.balance,
            createdAt: now,
          });
        }
      } else {
        user.discordId = discordUser.id;
        user.avatarUrl = avatarUrl || user.avatarUrl;
        if (isOwner) {
          user.role = 'owner';
        }
      }
      user.discordOAuthAccessTokenEncrypted = encryptBotToken(tokenData.access_token, TOKEN_CRYPT_SECRET);
      if (tokenData.refresh_token) {
        user.discordOAuthRefreshTokenEncrypted = encryptBotToken(tokenData.refresh_token, TOKEN_CRYPT_SECRET);
      }
      user.discordOAuthExpiresAt = Date.now() + (Number(tokenData.expires_in) || 604800) * 1000;
      user.discordOAuthScopes = (tokenData.scope || 'identify email').split(/\s+/).filter(Boolean);

      const pendingCredit = Number(db.pendingDiscordCredits?.[discordUser.id] || 0);
      if (pendingCredit > 0) {
        user.balance = Number((user.balance + pendingCredit).toFixed(2));
        delete db.pendingDiscordCredits[discordUser.id];
        db.transactions.unshift({
          id: `tx_${crypto.randomBytes(6).toString('hex')}`,
          userId: user.id,
          type: 'topup',
          method: 'Discord /addagc',
          descriptionAr: `رصيد مضاف من أمر الرصيد (${pendingCredit.toFixed(2)} AGC)`,
          descriptionEn: `Credited via Discord (${pendingCredit.toFixed(2)} AGC)`,
          amount: Number(pendingCredit.toFixed(2)),
          createdAt: now,
        });
      }

      trackUserIp(req, user);
      if (isUserOrIpBanned(req, user)) {
        renderPopupResult(
          {
            type: 'IRAQ_CLOUD_OAUTH_ERROR',
            error: buildAccountDisabledPayload(user).error,
          },
          attemptId
        );
        return;
      }
      saveDb();

      const sessionToken = signToken(user.id);
      setSessionCookie(req, res, sessionToken);

      const ticket = crypto.randomBytes(24).toString('base64url');
      pendingOAuthTickets.set(ticket, { uid: user.id, exp: Date.now() + 120_000 });
      savePendingOAuth();

      renderPopupResult({ type: 'IRAQ_CLOUD_OAUTH_SUCCESS', ticket }, attemptId);
    } catch (err) {
      console.error('Discord callback error:', err);
      renderPopupResult(
        {
          type: 'IRAQ_CLOUD_OAUTH_ERROR',
          error: 'Network error while contacting Discord OAuth servers.',
        },
        attemptId
      );
    }
  });

  // Discord OAuth: Step 3 - Exchange short-lived one-time ticket for Bearer token
  app.post('/api/auth/discord/exchange', (req, res) => {
    const ticket = typeof req.body?.ticket === 'string' ? req.body.ticket : '';
    const entry = pendingOAuthTickets.get(ticket);
    if (entry) {
      pendingOAuthTickets.delete(ticket);
      savePendingOAuth();
    }

    if (!entry || entry.exp < Date.now()) {
      res.status(401).json({ error: 'Expired or invalid Discord login ticket.' });
      return;
    }

    const user = db.users.find((u) => u.id === entry.uid);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    if (user.discordId && Number(db.pendingDiscordCredits?.[user.discordId] || 0) > 0) {
      const pendingCredit = Number(db.pendingDiscordCredits[user.discordId] || 0);
      user.balance = Number((user.balance + pendingCredit).toFixed(2));
      delete db.pendingDiscordCredits[user.discordId];
      db.transactions.unshift({
        id: `tx_${crypto.randomBytes(6).toString('hex')}`,
        userId: user.id,
        type: 'topup',
        method: 'Discord /addagc',
        descriptionAr: `رصيد مضاف من أمر الرصيد (${pendingCredit.toFixed(2)} AGC)`,
        descriptionEn: `Credited via Discord (${pendingCredit.toFixed(2)} AGC)`,
        amount: Number(pendingCredit.toFixed(2)),
        createdAt: new Date().toISOString(),
      });
      saveDb();
    }

    trackUserIp(req, user);
    if (isUserOrIpBanned(req, user)) {
      res.status(403).json(buildAccountDisabledPayload(user));
      return;
    }

    const token = signToken(user.id);
    setSessionCookie(req, res, token);
    res.json({ user: sanitizeUser(user), sessionToken: token });
  });

  app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : user.name;
    const preferredRegion = typeof req.body?.preferredRegion === 'string' ? req.body.preferredRegion : user.preferredRegion;
    const twoFactorEnabled = typeof req.body?.twoFactorEnabled === 'boolean' ? req.body.twoFactorEnabled : user.twoFactorEnabled;

    if (name.length < 2 || name.length > 60) {
      res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
      return;
    }
    if (!REGIONS.some((r) => r.id === preferredRegion)) {
      res.status(400).json({ error: 'Invalid region selection.' });
      return;
    }

    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
      const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
      if (!verifyPassword(currentPassword, user.passwordHash)) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }
      if (req.body.newPassword.length < 8) {
        res.status(400).json({ error: 'New password must be at least 8 characters.' });
        return;
      }
      user.passwordHash = hashPassword(req.body.newPassword);
    }

    if (typeof req.body?.emailNotifications === 'object' && req.body.emailNotifications !== null) {
      const n = req.body.emailNotifications as Record<string, unknown>;
      user.emailNotifications = {
        securityAlerts: typeof n.securityAlerts === 'boolean' ? n.securityAlerts : user.emailNotifications?.securityAlerts ?? true,
        billingInvoices: typeof n.billingInvoices === 'boolean' ? n.billingInvoices : user.emailNotifications?.billingInvoices ?? true,
        serviceUpdates: typeof n.serviceUpdates === 'boolean' ? n.serviceUpdates : user.emailNotifications?.serviceUpdates ?? true,
      };
    }

    user.name = name;
    user.preferredRegion = preferredRegion;
    user.twoFactorEnabled = twoFactorEnabled;
    saveDb();
    res.json({ user: sanitizeUser(user) });
  });

  // Services (Host & Free Host)
  app.get('/api/services', requireAuth, (req: AuthedRequest, res) => {
    const list = db.services.filter((s) => s.userId === req.authUser!.id);
    res.json({ services: list });
  });

  app.get('/api/auth/membership-status', requireAuth, async (req: AuthedRequest, res) => {
    const force = req.query.refresh === '1' || req.query.refresh === 'true';
    const status = await checkUserHasUnlimitedMembershipRole(req.authUser!, force);
    res.json({
      ...status,
      guildId: AEGIS_MEMBERSHIP_GUILD_ID,
      requiredRoleIds: [...UNLIMITED_ACCESS_ROLE_IDS],
    });
  });

  app.post('/api/services', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const planId = typeof req.body?.planId === 'string' ? req.body.planId : '';
    const region = typeof req.body?.region === 'string' ? req.body.region : user.preferredRegion;
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';

    const plan = HOST_PLANS.find((p) => p.id === planId);
    if (!plan) {
      res.status(404).json({ error: 'Selected hosting plan does not exist.' });
      return;
    }
    if (!REGIONS.some((r) => r.id === region)) {
      res.status(400).json({ error: 'Invalid deployment region.' });
      return;
    }

    const membership = await checkUserHasUnlimitedMembershipRole(user);
    if (!membership.allowed) {
      res.status(403).json({
        error: 'الاستضافة والخدمات مفتوحة بحد غير محدود فقط لأصحاب رتب العضوية المعتمدة (Diamond / Gold / Regular) في سيرفر ايجيس.',
        code: 'MEMBERSHIP_ROLE_REQUIRED',
        requiredRoleIds: [...UNLIMITED_ACCESS_ROLE_IDS],
      });
      return;
    }

    const effectivePrice = membership.allowed ? 0 : plan.priceMonthly;
    if (effectivePrice > user.balance) {
      res.status(402).json({ error: 'Insufficient wallet balance. Please top up your AEGIS Account wallet.' });
      return;
    }

    const now = new Date();
    const expires = new Date(now.getTime() + (plan.isFree ? 24 * 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000));
    const serviceName = rawName.length >= 2 ? rawName.slice(0, 40) : `${plan.nameEn.split(' ')[0]}-${crypto.randomBytes(2).toString('hex')}`;
    const port = plan.category === 'game' ? 25565 + Math.floor(Math.random() * 400) : plan.category === 'vps' ? 22 : 3000 + Math.floor(Math.random() * 5000);

    if (effectivePrice > 0) {
      user.balance = Number((user.balance - effectivePrice).toFixed(2));
      db.transactions.unshift({
        id: `tx_${crypto.randomBytes(6).toString('hex')}`,
        userId: user.id,
        type: 'purchase',
        method: 'AEGIS Wallet',
        descriptionAr: `نشر خادم: ${serviceName} (${plan.nameAr})`,
        descriptionEn: `Provisioned server: ${serviceName} (${plan.nameEn})`,
        amount: -effectivePrice,
        createdAt: now.toISOString(),
      });
    }

    const srvId = `srv_${crypto.randomBytes(6).toString('hex')}`;
    const service: CloudService = {
      id: srvId,
      userId: user.id,
      name: serviceName,
      category: plan.category,
      planId: plan.id,
      planName: plan.nameEn,
      region,
      status: 'running',
      ip: generateNodeIp(region),
      port,
      cpuSpec: plan.cpu,
      ramGb: plan.ramGb,
      storageGb: plan.storageGb,
      cpuUsage: Math.floor(8 + Math.random() * 14),
      ramUsageMb: Math.round(plan.ramGb * 1024 * 0.28),
      priceMonthly: plan.priceMonthly,
      isFree: Boolean(plan.isFree),
      liveUrl: `/sites/${srvId}/`,
      expiresAt: expires.toISOString(),
      createdAt: now.toISOString(),
      envVars: {
        NODE_ENV: 'production',
        PORT: String(port),
        REGION: region.toUpperCase(),
      },
      logs: [
        `[${now.toISOString().slice(11, 19)}] [AEGIS-Daemon] Pulling container image for ${plan.nameEn}...`,
        `[${now.toISOString().slice(11, 19)}] [AEGIS-Net] Assigned Anycast DDoS shield & endpoint ${generateNodeIp(region)}:${port}`,
        `[${now.toISOString().slice(11, 19)}] [Web] Live URL provisioned at /sites/${srvId}/`,
        `[${now.toISOString().slice(11, 19)}] [System] Instance "${serviceName}" is ONLINE and accepting connections.`,
      ],
    };

    ensureSiteScaffold(service);
    db.services.unshift(service);
    saveDb();
    res.status(201).json({ service, balance: user.balance });
  });

  app.post('/api/services/:id/power', requireAuth, (req: AuthedRequest, res) => {
    const service = db.services.find((s) => s.id === req.params.id && s.userId === req.authUser!.id);
    if (!service) {
      res.status(404).json({ error: 'Server not found' });
      return;
    }

    const action = req.body?.action;
    const stamp = new Date().toISOString().slice(11, 19);

    if (action === 'start') {
      service.status = 'running';
      service.cpuUsage = Math.floor(10 + Math.random() * 16);
      service.ramUsageMb = Math.round(service.ramGb * 1024 * 0.31);
      service.logs.push(`[${stamp}] [Power] Server started cleanly.`);
    } else if (action === 'stop') {
      service.status = 'stopped';
      service.cpuUsage = 0;
      service.ramUsageMb = 0;
      service.logs.push(`[${stamp}] [Power] Server stopped by owner.`);
    } else if (action === 'restart') {
      service.status = 'running';
      service.cpuUsage = Math.floor(14 + Math.random() * 18);
      service.ramUsageMb = Math.round(service.ramGb * 1024 * 0.34);
      service.logs.push(`[${stamp}] [Power] Graceful restart completed in 1.4s.`);
    } else if (action === 'renew' && service.isFree) {
      const nextExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
      service.expiresAt = nextExpiry.toISOString();
      service.logs.push(`[${stamp}] [FreeHost] Extended free lease for +24 hours.`);
    } else {
      res.status(400).json({ error: 'Invalid power action' });
      return;
    }

    if (service.logs.length > 60) {
      service.logs = service.logs.slice(-60);
    }
    saveDb();
    res.json({ service });
  });

  app.post('/api/services/:id/command', requireAuth, async (req: AuthedRequest, res) => {
    const service = db.services.find((s) => s.id === req.params.id && s.userId === req.authUser!.id);
    if (!service) {
      res.status(404).json({ error: 'Server not found' });
      return;
    }
    const cmd = typeof req.body?.command === 'string' ? req.body.command.trim().slice(0, 120) : '';
    if (!cmd) {
      res.status(400).json({ error: 'Command cannot be empty' });
      return;
    }

    const stamp = new Date().toISOString().slice(11, 19);
    service.logs.push(`> ${cmd}`);

    if (service.status === 'stopped' && cmd !== 'start') {
      service.logs.push(`[${stamp}] [Error] Instance is stopped. Start the server before running commands.`);
    } else {
      const result = await runSiteCommand(service, cmd);
      if (result.clear) {
        service.logs = result.outputLines.map((line) => `[${stamp}] ${line}`);
      } else {
        for (const line of result.outputLines) {
          service.logs.push(`[${stamp}] ${line}`);
        }
      }
    }

    if (service.logs.length > 80) {
      service.logs = service.logs.slice(-80);
    }
    saveDb();
    res.json({ service });
  });

  // Hosted Site File Manager & Server Settings APIs
  app.get('/api/services/:id/files', requireAuth, (req: AuthedRequest, res) => {
    const service = db.services.find((s) => s.id === req.params.id && s.userId === req.authUser!.id);
    if (!service) {
      res.status(404).json({ error: 'Server not found' });
      return;
    }
    const dir = typeof req.query.dir === 'string' ? req.query.dir : '';
    ensureSiteScaffold(service);
    try {
      res.json({ files: listSiteFiles(service.id, dir), liveUrl: `/sites/${service.id}/`, dir });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to list files' });
    }
  });

  app.get('/api/services/:id/file', requireAuth, (req: AuthedRequest, res) => {
    const service = db.services.find((s) => s.id === req.params.id && s.userId === req.authUser!.id);
    if (!service) {
      res.status(404).json({ error: 'Server not found' });
      return;
    }
    const name = typeof req.query.name === 'string' ? req.query.name : '';
    try {
      const content = readSiteFile(service.id, name);
      res.json({ name, content });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'File not found' });
    }
  });

  app.put('/api/services/:id/file', requireAuth, (req: AuthedRequest, res) => {
    const service = db.services.find((s) => s.id === req.params.id && s.userId === req.authUser!.id);
    if (!service) {
      res.status(404).json({ error: 'Server not found' });
      return;
    }
    const name = typeof req.body?.name === 'string' ? req.body.name : '';
    const content = typeof req.body?.content === 'string' ? req.body.content : '';
    const dir = typeof req.body?.dir === 'string' ? req.body.dir : '';
    try {
      const files = writeSiteFile(service.id, name, content, dir);
      service.logs.push(`[${new Date().toISOString().slice(11, 19)}] [Files] Saved "${name}" (${content.length} B)`);
      saveDb();
      res.json({ files });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save file' });
    }
  });

  app.post('/api/services/:id/upload', requireAuth, (req: AuthedRequest, res) => {
    const service = db.services.find((s) => s.id === req.params.id && s.userId === req.authUser!.id);
    if (!service) {
      res.status(404).json({ error: 'Server not found' });
      return;
    }
    const uploads = Array.isArray(req.body?.files) ? req.body.files : [];
    const dir = typeof req.body?.dir === 'string' ? req.body.dir : '';
    try {
      const result = uploadSiteFiles(service.id, uploads, dir);
      service.logs.push(
        `[${new Date().toISOString().slice(11, 19)}] [Files] Uploaded ${result.uploadedCount} file(s)${dir ? ` into /${dir}` : ''}.`
      );
      saveDb();
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed' });
    }
  });

  app.post('/api/services/:id/folder', requireAuth, (req: AuthedRequest, res) => {
    const service = db.services.find((s) => s.id === req.params.id && s.userId === req.authUser!.id);
    if (!service) {
      res.status(404).json({ error: 'Server not found' });
      return;
    }
    const folderPath = typeof req.body?.path === 'string' ? req.body.path : '';
    const dir = typeof req.body?.dir === 'string' ? req.body.dir : '';
    try {
      const files = createSiteFolder(service.id, folderPath, dir);
      service.logs.push(`[${new Date().toISOString().slice(11, 19)}] [Files] Created folder "${folderPath}"`);
      saveDb();
      res.json({ files });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Folder creation failed' });
    }
  });

  app.post('/api/services/:id/rename', requireAuth, (req: AuthedRequest, res) => {
    const service = db.services.find((s) => s.id === req.params.id && s.userId === req.authUser!.id);
    if (!service) {
      res.status(404).json({ error: 'Server not found' });
      return;
    }
    const oldPath = typeof req.body?.oldPath === 'string' ? req.body.oldPath : '';
    const newPath = typeof req.body?.newPath === 'string' ? req.body.newPath : '';
    const dir = typeof req.body?.dir === 'string' ? req.body.dir : '';
    try {
      const files = renameSitePath(service.id, oldPath, newPath, dir);
      service.logs.push(`[${new Date().toISOString().slice(11, 19)}] [Files] Renamed "${oldPath}" -> "${newPath}"`);
      saveDb();
      res.json({ files });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Rename failed' });
    }
  });

  app.delete('/api/services/:id/file', requireAuth, (req: AuthedRequest, res) => {
    const service = db.services.find((s) => s.id === req.params.id && s.userId === req.authUser!.id);
    if (!service) {
      res.status(404).json({ error: 'Server not found' });
      return;
    }
    const name = typeof req.query.name === 'string' ? req.query.name : '';
    const dir = typeof req.query.dir === 'string' ? req.query.dir : '';
    try {
      const files = deleteSiteFile(service.id, name, dir);
      service.logs.push(`[${new Date().toISOString().slice(11, 19)}] [Files] Deleted "${name}"`);
      saveDb();
      res.json({ files });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to delete file' });
    }
  });

  app.patch('/api/services/:id/settings', requireAuth, (req: AuthedRequest, res) => {
    const service = db.services.find((s) => s.id === req.params.id && s.userId === req.authUser!.id);
    if (!service) {
      res.status(404).json({ error: 'Server not found' });
      return;
    }
    const nextName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (nextName && nextName.length >= 2 && nextName.length <= 40) {
      service.name = nextName;
    }
    const nextStartup = typeof req.body?.startupCommand === 'string' ? req.body.startupCommand.trim() : '';
    if (nextStartup && nextStartup.length <= 140) {
      service.startupCommand = nextStartup;
    }
    const nextMain = typeof req.body?.mainFile === 'string' ? req.body.mainFile.trim() : '';
    if (nextMain && nextMain.length <= 120 && !nextMain.includes('..')) {
      service.mainFile = nextMain.replace(/^\/+/, '');
    }
    if (
      req.body?.runtime === 'nodejs-22' ||
      req.body?.runtime === 'nodejs-20' ||
      req.body?.runtime === 'static-web'
    ) {
      service.runtime = req.body.runtime;
    }
    if (typeof req.body?.autoRestart === 'boolean') {
      service.autoRestart = req.body.autoRestart;
    }
    if (req.body?.envVars && typeof req.body.envVars === 'object' && !Array.isArray(req.body.envVars)) {
      const cleaned: Record<string, string> = {};
      const entries = Object.entries(req.body.envVars as Record<string, unknown>).slice(0, 30);
      for (const [k, v] of entries) {
        if (typeof k === 'string' && typeof v === 'string' && /^[A-Za-z0-9_.-]{1,50}$/.test(k)) {
          cleaned[k] = v.slice(0, 500);
        }
      }
      service.envVars = cleaned;
    }
    service.logs.push(
      `[${new Date().toISOString().slice(11, 19)}] [Settings] Updated server configuration (${service.startupCommand || `node ${service.mainFile || 'app.js'}`}).`
    );
    saveDb();
    res.json({ service });
  });

  app.patch('/api/services/:id/env', requireAuth, (req: AuthedRequest, res) => {
    const service = db.services.find((s) => s.id === req.params.id && s.userId === req.authUser!.id);
    if (!service) {
      res.status(404).json({ error: 'Server not found' });
      return;
    }
    const rawVars = req.body?.envVars;
    if (!rawVars || typeof rawVars !== 'object' || Array.isArray(rawVars)) {
      res.status(400).json({ error: 'Invalid environment variables payload' });
      return;
    }

    const cleaned: Record<string, string> = {};
    const entries = Object.entries(rawVars as Record<string, unknown>).slice(0, 30);
    for (const [k, v] of entries) {
      if (typeof k === 'string' && typeof v === 'string' && /^[A-Za-z0-9_.-]{1,50}$/.test(k)) {
        cleaned[k] = v.slice(0, 500);
      }
    }
    service.envVars = cleaned;
    service.logs.push(`[${new Date().toISOString().slice(11, 19)}] [Config] Updated ${Object.keys(cleaned).length} environment variables.`);
    saveDb();
    res.json({ service });
  });

  app.delete('/api/services/:id', requireAuth, (req: AuthedRequest, res) => {
    const idx = db.services.findIndex((s) => s.id === req.params.id && s.userId === req.authUser!.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Server not found' });
      return;
    }
    const [removed] = db.services.splice(idx, 1);
    removeSiteDirectory(removed.id);
    saveDb();
    res.json({ ok: true });
  });

  // Bot Maker routes (Real live Discord Gateway & Telegram polling + sandbox mode)
  app.get('/api/bots', requireAuth, async (req: AuthedRequest, res) => {
    const userBots = db.bots.filter((b) => b.userId === req.authUser!.id);
    await Promise.all(
      userBots.map(async (bot) => {
        ensureBotStatefulDefaults(bot);
        if (bot.platform === 'discord' && !bot.encryptedToken) {
          const matchedVault = findMatchingSavedBotToken(bot.userId, bot);
          if (matchedVault && isDecryptableEncryptedToken(matchedVault.encryptedToken)) {
            const rawRestored = decryptBotToken(matchedVault.encryptedToken, TOKEN_SECRETS);
            if (rawRestored) {
              bot.encryptedToken = matchedVault.encryptedToken;
              bot.tokenMasked = maskToken(rawRestored);
              bot.connectionMode = 'live';
              if (!matchedVault.linkedBotId) matchedVault.linkedBotId = bot.id;
            }
          }
        }
        if (bot.platform === 'discord' && bot.encryptedToken) {
          const raw = decryptBotToken(bot.encryptedToken, TOKEN_SECRETS);
          if (!raw) return;

          if (!db.savedTokens.some((t) => t.userId === bot.userId && t.linkedBotId === bot.id)) {
            upsertSavedTokenForUser({
              userId: bot.userId,
              rawToken: raw,
              tokenType: 'bot',
              discordId: bot.botId || bot.id,
              username: bot.botUsername || bot.name,
              avatarUrl: bot.avatarUrl,
              label: `${bot.name} (Bot)`,
              source: 'bot-maker',
              linkedBotId: bot.id,
            });
          }

          if (bot.status === 'running' && !isBotRunnerActive(bot.id)) {
            await Promise.race([
              startBotRunner(bot, TOKEN_SECRETS, saveDb),
              new Promise<void>((r) => setTimeout(r, 2500)),
            ]);
          } else if (!bot.liveGuilds || bot.liveGuilds.length === 0) {
            await Promise.race([
              fetchDiscordBotGuildsRest(bot, raw, saveDb),
              new Promise<void>((r) => setTimeout(r, 2000)),
            ]);
          }
        }
      })
    );
    saveDb();
    res.json({ bots: userBots.map(sanitizeBot), deletedBotIds: db.deletedBotIds });
  });

  app.post('/api/bots', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const templateId = typeof req.body?.templateId === 'string' ? req.body.templateId : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const savedTokenId = typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId.trim() : '';
    let rawToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    if (!rawToken && savedTokenId) {
      const saved = db.savedTokens.find((t) => t.id === savedTokenId && t.userId === user.id);
      if (!saved) {
        res.status(404).json({ error: 'Selected saved token was not found.' });
        return;
      }
      const decrypted = decryptBotToken(saved.encryptedToken, TOKEN_SECRETS);
      if (!decrypted) {
        res.status(400).json({ error: 'Could not decrypt selected saved token.' });
        return;
      }
      rawToken = decrypted;
      saved.lastUsedAt = new Date().toISOString();
    }
    const prefix = typeof req.body?.prefix === 'string' ? req.body.prefix.trim().slice(0, 4) : '';
    const activityText = typeof req.body?.activityText === 'string' ? req.body.activityText.trim().slice(0, 60) : '';

    if (templateId === 'discord-designer-owner') {
      res.status(400).json({
        error: 'تم إلغاء بوت إنشاء البكجات ونقل جميع أدواته إلى قسم خدمات التصميم ← إنشاء بكج في الموقع مباشرة.',
      });
      return;
    }

    const template = BOT_TEMPLATES.find((t) => t.id === templateId);
    if (!template) {
      res.status(404).json({ error: 'Bot template not found' });
      return;
    }
    if (template.ownerOnly && user.role !== 'owner') {
      res.status(403).json({ error: 'هذا البوت حصري للأونر فقط من داخل لوحة الأونر.' });
      return;
    }
    if (name.length < 2 || name.length > 40) {
      res.status(400).json({ error: 'Bot name must be between 2 and 40 characters.' });
      return;
    }
    const membership = await checkUserHasUnlimitedMembershipRole(user);
    if (!membership.allowed) {
      res.status(403).json({
        error: 'إنشاء البوتات مفتوح بحد غير محدود فقط لأصحاب رتب العضوية المعتمدة (Diamond / Gold / Regular) في سيرفر ايجيس.',
        code: 'MEMBERSHIP_ROLE_REQUIRED',
        requiredRoleIds: [...UNLIMITED_ACCESS_ROLE_IDS],
      });
      return;
    }
    const effectivePrice = membership.allowed ? 0 : Math.max(0, Number(template.priceMonthly) || 0);
    if (effectivePrice > user.balance) {
      res.status(402).json({ error: 'Insufficient wallet balance for this bot template.' });
      return;
    }

    const now = new Date();
    const bot: StoredBot = {
      id: `bot_${crypto.randomBytes(6).toString('hex')}`,
      userId: user.id,
      name,
      platform: template.platform,
      templateId: template.id,
      templateName: template.nameEn,
      prefix: prefix || template.defaultPrefix,
      activityText: activityText || 'Powered by ايجيس',
      status: 'running',
      connectionMode: rawToken ? 'live' : 'sandbox',
      tokenMasked: maskToken(rawToken),
      encryptedToken: rawToken ? encryptBotToken(rawToken, TOKEN_CRYPT_SECRET) : undefined,
      guildsCount: rawToken ? 0 : 1,
      pingMs: 0,
      priceMonthly: template.priceMonthly,
      modulesEnabled: [...template.modules],
      customCommands: [
        { trigger: 'website', reply: 'Hosted 24/7 on ايجيس!' },
      ],
      logs: [
        `[${now.toISOString().slice(11, 19)}] [AEGIS-Maker] Loaded template "${template.nameEn}" (${template.platform})`,
      ],
      createdAt: now.toISOString(),
    };

    ensureBotStatefulDefaults(bot);
    await startBotRunner(bot, TOKEN_SECRETS, saveDb);

    if (rawToken && bot.status === 'stopped') {
      const errLine = bot.logs[bot.logs.length - 1] || 'Bot token rejected by provider.';
      res.status(400).json({ error: errLine });
      return;
    }

    if (rawToken && bot.platform === 'discord') {
      upsertSavedTokenForUser({
        userId: user.id,
        rawToken,
        tokenType: 'bot',
        discordId: bot.botId || bot.id,
        username: bot.botUsername || bot.name,
        avatarUrl: bot.avatarUrl,
        label: `${bot.name} (Bot)`,
        source: 'bot-maker',
        linkedBotId: bot.id,
      });
    }

    if (template.priceMonthly > 0) {
      user.balance = Number((user.balance - template.priceMonthly).toFixed(2));
      db.transactions.unshift({
        id: `tx_${crypto.randomBytes(6).toString('hex')}`,
        userId: user.id,
        type: 'purchase',
        method: 'AEGIS Wallet',
        descriptionAr: `إنشاء بوت: ${name} (${template.nameAr})`,
        descriptionEn: `Created bot: ${name} (${template.nameEn})`,
        amount: -template.priceMonthly,
        createdAt: now.toISOString(),
      });
    }

    db.bots.unshift(bot);
    saveDb();
    res.status(201).json({ bot: sanitizeBot(bot), balance: user.balance });
  });

  app.post('/api/bots/:id/power', requireAuth, async (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }

    const action = req.body?.action;
    const stamp = new Date().toISOString().slice(11, 19);

    if (action === 'start') {
      await startBotRunner(bot, TOKEN_SECRETS, saveDb);
    } else if (action === 'stop') {
      stopBotRunner(bot.id);
      bot.status = 'stopped';
      bot.pingMs = 0;
      bot.logs.push(`[${stamp}] [Gateway] Bot disconnected cleanly.`);
    } else if (action === 'restart') {
      stopBotRunner(bot.id);
      await startBotRunner(bot, TOKEN_SECRETS, saveDb);
    } else if (action === 'sync-commands') {
      await syncBotCommandsLive(bot, TOKEN_SECRETS, saveDb);
    } else {
      res.status(400).json({ error: 'Invalid bot action' });
      return;
    }

    if (bot.logs.length > 80) bot.logs = bot.logs.slice(-80);
    saveDb();
    res.json({ bot: sanitizeBot(bot) });
  });

  app.patch('/api/bots/:id', requireAuth, async (req: AuthedRequest, res) => {
    const authUser = req.authUser!;
    const isOwner = authUser.role === 'owner';
    const bot = db.bots.find((b) => b.id === req.params.id && (b.userId === authUser.id || isOwner));
    if (!bot) {
      res.status(404).json({ error: 'Bot not found or does not belong to your account.' });
      return;
    }
    const nextName =
      typeof req.body?.name === 'string' && req.body.name.trim().length >= 2
        ? req.body.name.trim().slice(0, 40)
        : undefined;
    const nextAvatar =
      typeof req.body?.avatarDataUrl === 'string' && req.body.avatarDataUrl.trim()
        ? req.body.avatarDataUrl.trim()
        : undefined;
    const nextActivity =
      typeof req.body?.activityText === 'string' && req.body.activityText.trim()
        ? req.body.activityText.trim().slice(0, 60)
        : undefined;

    if (!isOwner) {
      if (nextName && nextName !== bot.name) {
        res.status(403).json({
          error: 'العضو يقدر يعدل فقط على الأوامر أو صورة البوت أو رابط من موقع أو البادئة (!) لبوته فقط.',
        });
        return;
      }
      if (Array.isArray(req.body?.modulesEnabled)) {
        res.status(403).json({
          error: 'تعديل الوحدات الإضافية خاص بالأونر فقط. العضو يعدل الأوامر، الصورة، الرابط، والبادئة (!).',
        });
        return;
      }
      if (
        nextActivity &&
        nextActivity !== bot.activityText &&
        !/^https?:\/\/[^\s]{4,}$/i.test(nextActivity)
      ) {
        res.status(403).json({
          error: 'في حقل الرابط/الحالة، يُسمح للعضو بإدخال رابط موقع يبدأ بـ https:// فقط.',
        });
        return;
      }
    }

    if (isOwner && nextName) bot.name = nextName;
    if (nextAvatar && /^https?:\/\//i.test(nextAvatar)) {
      bot.avatarUrl = nextAvatar;
    } else if (nextAvatar && nextAvatar.startsWith('data:image/')) {
      bot.avatarUrl = nextAvatar;
    }
    if (typeof req.body?.prefix === 'string' && req.body.prefix.trim()) {
      const cleanedPrefix = req.body.prefix.trim().slice(0, 4);
      if (!isOwner && !/^[!/?$.~#%^&*+-]{1,4}$/.test(cleanedPrefix)) {
        res.status(400).json({ error: 'البادئة المسموحة للعضو هي رمز مثل ! أو / أو ?.' });
        return;
      }
      bot.prefix = cleanedPrefix;
    }
    if (nextActivity && (isOwner || /^https?:\/\/[^\s]{4,}$/i.test(nextActivity))) {
      bot.activityText = nextActivity;
    }
    if (isOwner && Array.isArray(req.body?.modulesEnabled)) {
      const tpl = BOT_TEMPLATES.find((t) => t.id === bot.templateId);
      const allowed = new Set(tpl ? tpl.modules : bot.modulesEnabled);
      bot.modulesEnabled = req.body.modulesEnabled.filter((m: unknown): m is string => typeof m === 'string' && allowed.has(m));
    }
    if (Array.isArray(req.body?.customCommands)) {
      const cleaned: CustomBotCommand[] = [];
      for (const item of req.body.customCommands.slice(0, 25)) {
        if (item && typeof item.trigger === 'string' && typeof item.reply === 'string') {
          const trigger = item.trigger.trim().slice(0, 24);
          const reply = item.reply.trim().slice(0, 500);
          if (trigger && reply) cleaned.push({ trigger, reply });
        }
      }
      bot.customCommands = cleaned;
    }

    let warning: string | undefined;
    const savedTokenId = typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId.trim() : '';
    let resolvedNewToken = typeof req.body?.newToken === 'string' ? req.body.newToken.trim() : '';
    if (!resolvedNewToken && savedTokenId) {
      const saved = db.savedTokens.find((t) => t.id === savedTokenId && t.userId === req.authUser!.id);
      if (saved) {
        resolvedNewToken = decryptBotToken(saved.encryptedToken, TOKEN_SECRETS) || '';
      }
    }

    if (resolvedNewToken) {
      bot.encryptedToken = encryptBotToken(resolvedNewToken, TOKEN_CRYPT_SECRET);
      bot.tokenMasked = maskToken(resolvedNewToken);
      bot.connectionMode = 'live';
      stopBotRunner(bot.id);
      await startBotRunner(bot, TOKEN_SECRETS, saveDb);
      if (bot.status === 'stopped') {
        const errLine = bot.logs[bot.logs.length - 1] || 'تعذر التحقق من التوكن لدى Discord.';
        saveDb();
        res.status(400).json({ error: errLine, bot: sanitizeBot(bot) });
        return;
      }
      if (bot.platform === 'discord') {
        upsertSavedTokenForUser({
          userId: req.authUser!.id,
          rawToken: resolvedNewToken,
          tokenType: 'bot',
          discordId: bot.botId || bot.id,
          username: bot.botUsername || bot.name,
          avatarUrl: bot.avatarUrl,
          label: `${bot.name} (Bot)`,
          source: 'bot-maker',
          linkedBotId: bot.id,
        });
      }
    } else if ((nextName || nextAvatar || nextActivity) && bot.encryptedToken) {
      const token = decryptBotToken(bot.encryptedToken, TOKEN_SECRETS);
      if (token) {
        const idRes = await updateDiscordBotIdentity(
          bot,
          token,
          { name: nextName, avatarUrlOrData: nextAvatar, activityText: nextActivity },
          saveDb
        );
        if (!idRes.ok && idRes.warning) {
          warning = idRes.warning;
        }
      }
    }

    bot.logs.push(`[${new Date().toISOString().slice(11, 19)}] [Config] Saved updated bot settings.`);
    saveDb();
    res.json({ bot: sanitizeBot(bot), ...(warning ? { warning } : {}) });
  });

  app.get('/api/music/search', requireAuth, async (req: AuthedRequest, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q || q.length > 220) {
      res.status(400).json({ error: 'Provide a song, artist query, or SoundCloud/YouTube/Spotify link.' });
      return;
    }
    const tracks = await searchMusicTracks(q, req.authUser!.name);
    res.json({ tracks });
  });

  const MUSIC_CDN_ALLOWLIST = [
    'sndcdn.com',
    'soundcloud.com',
    'soundcloud.cloud',
    'mzstatic.com',
    'itunes.apple.com',
    'dzcdn.net',
    'audius.co',
  ];

  const MUSIC_CACHE_DIR = path.join(os.tmpdir(), 'iraq-music-cache');
  const inFlightHlsCache = new Map<string, Promise<string | null>>();

  function ensureCachedHlsMp3(safeTarget: string): Promise<string | null> {
    if (!safeTarget.includes('.m3u8')) return Promise.resolve(null);
    const key = crypto.createHash('sha256').update(safeTarget).digest('hex').slice(0, 24);
    const mp3Path = path.join(MUSIC_CACHE_DIR, `${key}.mp3`);
    try {
      if (fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 4096) {
        return Promise.resolve(mp3Path);
      }
    } catch {
      // ignore stat errors
    }

    const existing = inFlightHlsCache.get(key);
    if (existing) return existing;

    const job = new Promise<string | null>((resolve) => {
      try {
        if (!fs.existsSync(MUSIC_CACHE_DIR)) {
          fs.mkdirSync(MUSIC_CACHE_DIR, { recursive: true });
        }
        // Keep cache compact (max 14 tracks)
        const files = fs
          .readdirSync(MUSIC_CACHE_DIR)
          .filter((f) => f.endsWith('.mp3'))
          .map((f) => ({ name: f, mtime: fs.statSync(path.join(MUSIC_CACHE_DIR, f)).mtimeMs }))
          .sort((a, b) => a.mtime - b.mtime);
        while (files.length >= 14) {
          const oldest = files.shift();
          if (oldest) {
            try {
              fs.unlinkSync(path.join(MUSIC_CACHE_DIR, oldest.name));
            } catch {
              // ignore
            }
          }
        }
      } catch {
        // ignore cache prep errors
      }

      const tmpPath = path.join(MUSIC_CACHE_DIR, `${key}.${process.pid}.tmp.mp3`);
      const ff = spawn(
        'ffmpeg',
        [
          '-y',
          '-reconnect',
          '1',
          '-reconnect_streamed',
          '1',
          '-reconnect_delay_max',
          '5',
          '-i',
          safeTarget,
          '-vn',
          '-c:a',
          'libmp3lame',
          '-b:a',
          '128k',
          '-ar',
          '44100',
          '-ac',
          '2',
          '-f',
          'mp3',
          '-loglevel',
          'error',
          tmpPath,
        ],
        { stdio: ['ignore', 'ignore', 'ignore'] }
      );
      const killTimer = setTimeout(() => {
        try {
          ff.kill('SIGKILL');
        } catch {
          // ignore
        }
      }, 90_000);
      ff.on('error', () => {
        clearTimeout(killTimer);
        inFlightHlsCache.delete(key);
        resolve(null);
      });
      ff.on('close', (code) => {
        clearTimeout(killTimer);
        inFlightHlsCache.delete(key);
        try {
          if (code === 0 && fs.existsSync(tmpPath) && fs.statSync(tmpPath).size > 4096) {
            fs.renameSync(tmpPath, mp3Path);
            resolve(mp3Path);
            return;
          }
          if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
        } catch {
          // ignore
        }
        resolve(null);
      });
    });

    inFlightHlsCache.set(key, job);
    return job;
  }

  function serveCachedMp3File(filePath: string, req: Request, res: Response) {
    const stat = fs.statSync(filePath);
    const total = stat.size;
    const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
    if (rangeHeader) {
      const m = rangeHeader.match(/bytes=(\d*)-(\d*)/);
      if (m) {
        const start = m[1] ? Math.min(total - 1, Math.max(0, Number(m[1]))) : 0;
        const end = m[2] ? Math.min(total - 1, Math.max(start, Number(m[2]))) : total - 1;
        res.status(206);
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        res.setHeader('Cache-Control', 'no-store');
        const stream = fs.createReadStream(filePath, { start, end });
        stream.pipe(res);
        req.on('close', () => stream.destroy());
        return;
      }
    }
    res.status(200);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Length', String(total));
    res.setHeader('Cache-Control', 'no-store');
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
    req.on('close', () => stream.destroy());
  }

  app.get('/api/music/stream', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid stream URL.' });
      return;
    }

    const host = parsed.hostname.toLowerCase();
    const isAllowedHost = MUSIC_CDN_ALLOWLIST.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`)
    );
    if (parsed.protocol !== 'https:' || !isAllowedHost) {
      res.status(403).json({ error: 'Audio CDN host is not allowlisted.' });
      return;
    }

    try {
      const resolvedIps = await dns.lookup(host, { all: true });
      if (!resolvedIps.length || resolvedIps.some((entry) => isPrivateOrReservedIp(entry.address))) {
        res.status(403).json({ error: 'Blocked private audio CDN target.' });
        return;
      }
    } catch {
      res.status(502).json({ error: 'Unable to resolve audio CDN host.' });
      return;
    }

    const safeTarget = parsed.toString();
    if (safeTarget.includes('.m3u8')) {
      const key = crypto.createHash('sha256').update(safeTarget).digest('hex').slice(0, 24);
      const cachedPath = path.join(MUSIC_CACHE_DIR, `${key}.mp3`);
      if (fs.existsSync(cachedPath) && fs.statSync(cachedPath).size > 4096) {
        serveCachedMp3File(cachedPath, req, res);
        return;
      }

      const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
      const rangeMatch = rangeHeader.match(/bytes=(\d*)-(\d*)/);
      const rangeStart = rangeMatch?.[1] ? Number(rangeMatch[1]) : 0;
      const rangeEnd = rangeMatch?.[2] ? Number(rangeMatch[2]) : null;
      const isTinyProbeOrSeek =
        Boolean(rangeMatch) && ((rangeEnd !== null && rangeEnd - rangeStart <= 8) || rangeStart > 0);

      if (isTinyProbeOrSeek) {
        const readyPath = await ensureCachedHlsMp3(safeTarget);
        if (readyPath && fs.existsSync(readyPath)) {
          serveCachedMp3File(readyPath, req, res);
          return;
        }
      }

      void ensureCachedHlsMp3(safeTarget);

      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Accept-Ranges', 'none');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      const ff = spawn(
        'ffmpeg',
        [
          '-reconnect',
          '1',
          '-reconnect_streamed',
          '1',
          '-reconnect_delay_max',
          '5',
          '-i',
          safeTarget,
          '-vn',
          '-c:a',
          'libmp3lame',
          '-b:a',
          '128k',
          '-ar',
          '44100',
          '-ac',
          '2',
          '-write_xing',
          '0',
          '-id3v2_version',
          '0',
          '-flush_packets',
          '1',
          '-f',
          'mp3',
          '-loglevel',
          'error',
          'pipe:1',
        ],
        { stdio: ['ignore', 'pipe', 'ignore'] }
      );
      ff.stdout.pipe(res);
      req.on('close', () => {
        try {
          ff.kill('SIGKILL');
        } catch {
          // ignore
        }
      });
      ff.on('error', () => {
        if (!res.headersSent) res.status(502).end();
      });
      ff.on('exit', () => {
        if (!res.writableEnded) res.end();
      });
      return;
    }

    try {
      const upstreamHeaders: Record<string, string> = {};
      if (typeof req.headers.range === 'string' && req.headers.range.trim()) {
        upstreamHeaders.Range = req.headers.range;
      }
      const upstream = await fetch(safeTarget, {
        headers: upstreamHeaders,
        signal: AbortSignal.timeout(15_000),
      });
      if ((!upstream.ok && upstream.status !== 206) || !upstream.body) {
        res.status(upstream.status || 502).end();
        return;
      }
      res.status(upstream.status);
      const cType = upstream.headers.get('content-type') || 'audio/mpeg';
      res.setHeader('Content-Type', cType);
      const contentLen = upstream.headers.get('content-length');
      if (contentLen) res.setHeader('Content-Length', contentLen);
      const contentRange = upstream.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);
      const acceptRanges = upstream.headers.get('accept-ranges') || 'bytes';
      res.setHeader('Accept-Ranges', acceptRanges);
      res.setHeader('Cache-Control', 'no-store');
      const nodeStream = Readable.fromWeb(upstream.body as unknown as import('node:stream/web').ReadableStream);
      nodeStream.pipe(res);
      req.on('close', () => {
        nodeStream.destroy();
      });
    } catch {
      if (!res.headersSent) res.status(502).end();
    }
  });

  const MOVIE_CDN_ALLOWLIST = [
    'archive.org',
    'itunes.apple.com',
    'video-ssl.itunes.apple.com',
    'apple.com',
    'aaplimg.com',
    'akamaized.net',
    'mzstatic.com',
    'commondatastorage.googleapis.com',
    'storage.googleapis.com',
    'googleapis.com',
  ];

  async function verifyMovieProxyHop(rawUrl: string, allowRegisteredBotUrl: boolean): Promise<URL | null> {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      return null;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      isPrivateOrReservedIp(host)
    ) {
      return null;
    }

    const isCdnAllowlisted = MOVIE_CDN_ALLOWLIST.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`)
    );
    let matchesRegisteredMovie = false;
    if (allowRegisteredBotUrl) {
      const normalized = parsed.toString();
      matchesRegisteredMovie = db.bots.some(
        (b) =>
          b.templateId === 'discord-movie-owner' &&
          (b.movieState?.nowPlaying?.streamUrl === normalized ||
            (b.movieState?.queue || []).some((q) => q.streamUrl === normalized))
      );
    }
    if (!isCdnAllowlisted && !matchesRegisteredMovie) {
      return null;
    }

    try {
      const resolvedIps = await dns.lookup(host, { all: true });
      if (!resolvedIps.length || resolvedIps.some((entry) => isPrivateOrReservedIp(entry.address))) {
        return null;
      }
    } catch {
      return null;
    }
    return parsed;
  }

  const movieRedirectCache = new Map<string, { finalUrl: string; expiresAt: number }>();

  app.head('/api/movies/stream', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const initialUrl = await verifyMovieProxyHop(rawUrl, true);
    if (!initialUrl) {
      res.status(403).end();
      return;
    }
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.status(200).end();
  });

  app.get('/api/movies/stream', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const initialUrl = await verifyMovieProxyHop(rawUrl, true);
    if (!initialUrl) {
      res.status(403).json({ error: 'Movie stream host is not allowlisted or failed safety check.' });
      return;
    }
    res.setHeader('Access-Control-Allow-Origin', '*');

    try {
      const MAX_PROXY_CHUNK_BYTES = 4 * 1024 * 1024; // 4 MB fast-start chunks (well below Cloud Run 32 MB cap)
      const upstreamHeaders: Record<string, string> = {
        'User-Agent': 'Mozilla/5.0 (compatible; AEGISCloudCinema/1.0)',
        Connection: 'keep-alive',
      };
      const rawRange = typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
      const rangeMatch = rawRange.match(/^bytes=(\d+)-(\d*)$/i);
      if (rangeMatch) {
        const start = Number.parseInt(rangeMatch[1], 10);
        const parsedEnd = rangeMatch[2] ? Number.parseInt(rangeMatch[2], 10) : NaN;
        if (Number.isFinite(start) && start >= 0) {
          const cappedEnd =
            Number.isFinite(parsedEnd) && parsedEnd >= start
              ? Math.min(parsedEnd, start + MAX_PROXY_CHUNK_BYTES - 1)
              : start + MAX_PROXY_CHUNK_BYTES - 1;
          upstreamHeaders.Range = `bytes=${start}-${cappedEnd}`;
        }
      }

      const cacheKey = initialUrl.toString();
      const cachedHop = movieRedirectCache.get(cacheKey);
      let currentUrl =
        cachedHop && cachedHop.expiresAt > Date.now() ? cachedHop.finalUrl : cacheKey;

      const streamAbort = new AbortController();
      let clientClosed = false;
      req.on('close', () => {
        clientClosed = true;
        streamAbort.abort();
      });

      const fetchHeadersOnlyTimeout = async (urlStr: string) => {
        const headerTimer = setTimeout(() => streamAbort.abort(), 12_000);
        try {
          return await fetch(urlStr, {
            headers: upstreamHeaders,
            redirect: 'manual',
            signal: streamAbort.signal,
          });
        } finally {
          clearTimeout(headerTimer);
        }
      };

      let upstream: globalThis.Response | null = null;
      for (let hop = 0; hop < 5; hop++) {
        if (clientClosed) return;
        const resp = await fetchHeadersOnlyTimeout(currentUrl);
        if (resp.status >= 300 && resp.status < 400) {
          const loc = resp.headers.get('location');
          if (!loc) break;
          const nextAbs = new URL(loc, currentUrl).toString();
          const verifiedHop = await verifyMovieProxyHop(nextAbs, true);
          if (!verifiedHop) {
            res.status(403).json({ error: 'Redirected video host is blocked.' });
            return;
          }
          currentUrl = verifiedHop.toString();
          continue;
        }
        upstream = resp;
        if (currentUrl !== cacheKey && (resp.ok || resp.status === 206)) {
          movieRedirectCache.set(cacheKey, {
            finalUrl: currentUrl,
            expiresAt: Date.now() + 5 * 60_000,
          });
          if (movieRedirectCache.size > 100) {
            const oldest = movieRedirectCache.keys().next().value;
            if (oldest) movieRedirectCache.delete(oldest);
          }
        }
        break;
      }

      if (!upstream || (!upstream.ok && upstream.status !== 206) || !upstream.body) {
        if (cachedHop) movieRedirectCache.delete(cacheKey);
        if (!res.headersSent) res.status(upstream?.status || 502).end();
        return;
      }

      res.status(upstream.status);
      let cType = (upstream.headers.get('content-type') || '').toLowerCase();
      if (!cType || cType.includes('octet-stream') || cType.includes('x-m4v') || currentUrl.toLowerCase().includes('.m4v')) {
        cType = 'video/mp4';
      }
      res.setHeader('Content-Type', cType);
      const contentLen = upstream.headers.get('content-length');
      if (contentLen) res.setHeader('Content-Length', contentLen);
      const contentRange = upstream.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);
      res.setHeader('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('X-Content-Type-Options', 'nosniff');

      const nodeStream = Readable.fromWeb(upstream.body as unknown as import('node:stream/web').ReadableStream);
      nodeStream.on('error', () => {
        if (!res.writableEnded) res.end();
      });
      nodeStream.pipe(res);
      req.on('close', () => {
        nodeStream.destroy();
      });
    } catch {
      if (!res.headersSent) res.status(502).end();
    }
  });

  app.post('/api/bots/:id/guilds/refresh', requireAuth, async (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    if (bot.platform === 'discord' && bot.encryptedToken) {
      const token = decryptBotToken(bot.encryptedToken, TOKEN_SECRETS);
      if (token) {
        await fetchDiscordBotGuildsRest(bot, token, saveDb);
      }
    }
    saveDb();
    res.json({ bot: sanitizeBot(bot) });
  });

  app.post('/api/bots/:id/execute', requireAuth, async (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    const command = typeof req.body?.command === 'string' ? req.body.command.trim().slice(0, 300) : '';
    if (!command) {
      res.status(400).json({ error: 'Command input required.' });
      return;
    }

    const token = bot.encryptedToken ? decryptBotToken(bot.encryptedToken, TOKEN_SECRETS) || undefined : undefined;
    const requestedGuildId =
      typeof req.body?.guildId === 'string' && req.body.guildId.trim() ? req.body.guildId.trim() : undefined;
    const requestedChannelId =
      typeof req.body?.channelId === 'string' && req.body.channelId.trim() ? req.body.channelId.trim() : undefined;
    const requestedVoiceChannelId =
      typeof req.body?.voiceChannelId === 'string' && req.body.voiceChannelId.trim()
        ? req.body.voiceChannelId.trim()
        : undefined;

    const targetGuildId = requestedGuildId || bot.voiceState?.guildId || bot.liveGuilds?.[0]?.guildId;
    const isDiscordContext = Boolean(bot.platform === 'discord' && token && (req.authUser!.discordId || requestedChannelId || targetGuildId));

    const result = await executeBotCommand(
      bot,
      command,
      {
        platform: isDiscordContext ? 'discord' : 'console',
        actorId: req.authUser!.discordId || req.authUser!.id,
        actorName: req.authUser!.name,
        guildId: targetGuildId,
        channelId: requestedChannelId,
        voiceChannelId: requestedVoiceChannelId,
        token,
      },
      saveDb
    );

    let discordPosted = false;
    if (bot.platform === 'discord' && token && requestedChannelId && result.handled) {
      const sent = await sendDiscordPayload(requestedChannelId, token, result);
      discordPosted = Boolean(sent?.id);
    }

    const stamp = new Date().toISOString().slice(11, 19);
    const consoleReply =
      result.reply.trim() ||
      (result.embed?.title
        ? `${result.embed.title}${result.embed.description ? ` — ${result.embed.description.split('\n')[0]}` : ''}`
        : '');
    bot.logs.push(`[${stamp}] > ${command}`);
    if (result.handled) {
      for (const line of consoleReply.split('\n').filter(Boolean).slice(0, 8)) {
        bot.logs.push(`[${stamp}] ${line}`);
      }
      if (discordPosted) {
        bot.logs.push(`[${stamp}] [Discord] Delivered output to channel #${requestedChannelId}.`);
      }
    } else {
      bot.logs.push(
        `[${stamp}] Unknown command "${command}". Try "${bot.prefix}help" or "${bot.prefix}h".`
      );
    }
    if (bot.templateId === 'discord-music-hd') {
      if (bot.musicState?.nowPlaying?.streamUrl?.includes('.m3u8')) {
        void ensureCachedHlsMp3(bot.musicState.nowPlaying.streamUrl);
      }
      void syncAllMusicPresencesForBot(bot, token, saveDb);
    }
    if (bot.logs.length > 120) bot.logs = bot.logs.slice(-120);
    saveDb();
    const attachmentList = [
      ...(result.fileAttachment ? [result.fileAttachment] : []),
      ...(Array.isArray(result.fileAttachments) ? result.fileAttachments : []),
    ];
    const imageDataUrls = attachmentList
      .filter((a) => a && a.mimeType.startsWith('image/') && Buffer.isBuffer(a.buffer))
      .map((a) => `data:${a.mimeType};base64,${a.buffer.toString('base64')}`);
    const imageDataUrl = imageDataUrls[0];
    const {
      fileAttachment: _discardAttachment,
      fileAttachments: _discardAttachments,
      ...cleanResult
    } = result;
    res.json({
      bot: sanitizeBot(bot),
      result: {
        ...cleanResult,
        reply: result.reply || consoleReply,
        ...(imageDataUrl ? { imageDataUrl } : {}),
        ...(imageDataUrls.length > 0 ? { imageDataUrls } : {}),
      },
      discordPosted,
    });
  });

  app.post('/api/bots/:id/voice', requireAuth, async (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    const action = req.body?.action;

    if (action === 'leave') {
      leaveBotVoice(bot, saveDb);
      saveDb();
      res.json({ bot: sanitizeBot(bot), message: 'Bot left the voice channel.' });
      return;
    }

    if (action === 'join-my-vc' || action === 'join-channel' || action === 'toggle-247') {
      const stay247 =
        typeof req.body?.stay247 === 'boolean'
          ? req.body.stay247
          : action === 'toggle-247'
            ? !bot.voiceState?.stay247
            : Boolean(bot.voiceState?.stay247);

      const joinRes = await joinBotVoiceForUserOrChannel(bot, saveDb, {
        guildId: typeof req.body?.guildId === 'string' ? req.body.guildId : undefined,
        channelId: typeof req.body?.channelId === 'string' ? req.body.channelId : undefined,
        userDiscordId: action === 'join-my-vc' ? req.authUser!.discordId : undefined,
        stay247,
      });

      if (!joinRes.ok) {
        if (action === 'toggle-247' && bot.voiceState) {
          bot.voiceState.stay247 = stay247;
          saveDb();
        }
        res.status(400).json({ error: joinRes.error || 'Could not join voice channel', bot: sanitizeBot(bot) });
        return;
      }

      saveDb();
      res.json({
        bot: sanitizeBot(bot),
        message: `Connected to #${joinRes.channelName}${stay247 ? ' (24/7 Locked)' : ''}`,
      });
      return;
    }

    res.status(400).json({ error: 'Invalid voice action.' });
  });

  app.post('/api/bots/:id/music', requireAuth, async (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    if (bot.templateId !== 'discord-music-hd') {
      res.status(400).json({ error: 'Music playback is only enabled on the Music Bot template.' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    const music = bot.musicState!;
    const action = req.body?.action;

    const botToken = bot.encryptedToken ? decryptBotToken(bot.encryptedToken, TOKEN_SECRETS) || undefined : undefined;
    const syncOptions = {
      guildId: typeof req.body?.guildId === 'string' && req.body.guildId.trim() ? req.body.guildId.trim() : undefined,
      voiceChannelId:
        typeof req.body?.voiceChannelId === 'string' && req.body.voiceChannelId.trim()
          ? req.body.voiceChannelId.trim()
          : undefined,
      textChannelId:
        typeof req.body?.textChannelId === 'string' && req.body.textChannelId.trim()
          ? req.body.textChannelId.trim()
          : undefined,
      token: botToken,
    };
    let voiceSync: { voiceOk: boolean; voiceChannelName?: string; voiceError?: string } | undefined;

    const requestedTarget =
      req.body?.playbackTarget === 'web' ||
      req.body?.playbackTarget === 'voice' ||
      req.body?.playbackTarget === 'both'
        ? req.body.playbackTarget
        : undefined;
    if (requestedTarget) {
      music.playbackTarget = requestedTarget;
    }
    const effectiveTarget = music.playbackTarget || 'both';

    if (action === 'set-target') {
      if (!requestedTarget) {
        res.status(400).json({ error: 'Invalid playbackTarget (expected web, voice, or both).' });
        return;
      }
      if (effectiveTarget === 'web') {
        stopBotVoicePlayback(bot.id);
      } else if (music.nowPlaying && music.isPlaying) {
        voiceSync = await syncDiscordVoiceMusicAction(bot, 'resume', req.authUser!.discordId, saveDb, syncOptions);
      }
    } else if (action === 'set-presence') {
      const wantEnabled = Boolean(req.body?.presenceEnabled);
      const requestedMode =
        req.body?.presenceMode === 'token' || req.body?.presenceMode === 'oauth' || req.body?.presenceMode === 'auto'
          ? req.body.presenceMode
          : undefined;
      if (requestedMode) {
        music.presenceMode = requestedMode;
      }

      let tokenIdRaw =
        typeof req.body?.presenceTokenId === 'string' ? req.body.presenceTokenId.trim() : undefined;
      if (tokenIdRaw) {
        const match = db.savedTokens.find(
          (t) => t.id === tokenIdRaw && t.userId === req.authUser!.id && t.tokenType === 'user'
        );
        if (!match) {
          res.status(400).json({ error: 'اختر توكن حساب دسكورد (User Token) صالحاً من قائمة التوكنات المحفوظة.' });
          return;
        }
        music.presenceTokenId = match.id;
      } else if (req.body?.presenceTokenId === '') {
        music.presenceTokenId = undefined;
      } else if (!music.presenceTokenId) {
        const fallbackTok = db.savedTokens.find(
          (t) => t.userId === req.authUser!.id && t.tokenType === 'user'
        );
        if (fallbackTok) {
          music.presenceTokenId = fallbackTok.id;
        }
      }

      const activeMode = music.presenceMode || (music.presenceTokenId ? 'auto' : 'oauth');
      const hasOAuthLinked = Boolean(
        req.authUser!.discordId || req.authUser!.discordOAuthAccessTokenEncrypted
      );
      if (wantEnabled && activeMode === 'token' && !music.presenceTokenId) {
        res.status(400).json({ error: 'اختر توكن حساب دسكورد (User Token) أولاً أو بدّل الوضع إلى صلاحية الحساب.' });
        return;
      }
      if (wantEnabled && !hasOAuthLinked && !music.presenceTokenId) {
        res.status(400).json({
          error: 'سجّل الدخول بحساب Discord أولاً ليتم استخدام صلاحية حسابك بدون توكن أو أضف توكن الحساب.',
        });
        return;
      }
      music.presenceEnabled = wantEnabled;
      music.presenceStatus = wantEnabled ? 'connecting' : 'disabled';
      saveDb();
      await syncAllMusicPresencesForBot(bot, botToken, saveDb);
    } else if (action === 'play-track' && req.body?.track && typeof req.body.track.streamUrl === 'string') {
      const tr = req.body.track;
      const validSource =
        tr.source === 'soundcloud' || tr.source === 'audius' || tr.source === 'deezer' || tr.source === 'itunes'
          ? tr.source
          : ('itunes' as const);
      let cleanTrack = {
        id: String(tr.id || `trk_${crypto.randomBytes(4).toString('hex')}`),
        title: String(tr.title || 'Unknown Title').slice(0, 120),
        artist: String(tr.artist || 'Unknown Artist').slice(0, 80),
        durationSec: Number(tr.durationSec) || 30,
        artworkUrl: typeof tr.artworkUrl === 'string' ? tr.artworkUrl : '',
        streamUrl: String(tr.streamUrl),
        ...(typeof tr.transcodingUrl === 'string' ? { transcodingUrl: tr.transcodingUrl } : {}),
        ...(typeof tr.webUrl === 'string' ? { webUrl: tr.webUrl } : {}),
        source: validSource,
        requestedBy: req.authUser!.name,
        addedAt: typeof tr.addedAt === 'string' ? tr.addedAt : new Date().toISOString(),
      };
      if (cleanTrack.source === 'soundcloud' && cleanTrack.transcodingUrl) {
        cleanTrack = await refreshSoundCloudTrackUrl(cleanTrack);
      }
      if (cleanTrack.streamUrl.includes('.m3u8')) {
        void ensureCachedHlsMp3(cleanTrack.streamUrl);
      }
      const queuedBehindExisting = Boolean(req.body?.queueOnly && music.nowPlaying);
      if (queuedBehindExisting) {
        music.queue.push(cleanTrack);
      } else {
        music.nowPlaying = cleanTrack;
        music.isPlaying = true;
        music.positionSec = 0;
      }
      const targetTag = effectiveTarget === 'web' ? 'Web Only' : effectiveTarget === 'voice' ? 'Voice Only' : 'Web + Voice';
      bot.logs.push(
        `[${new Date().toISOString().slice(11, 19)}] [Music:${targetTag}] ${queuedBehindExisting ? 'Queued' : 'Playing'} "${cleanTrack.title}" — ${cleanTrack.artist}`
      );
      if (!queuedBehindExisting) {
        if (effectiveTarget === 'web') {
          stopBotVoicePlayback(bot.id);
        } else {
          voiceSync = await syncDiscordVoiceMusicAction(bot, 'play-track', req.authUser!.discordId, saveDb, syncOptions);
        }
        void syncAllMusicPresencesForBot(bot, botToken, saveDb);
      }
    } else if (action === 'pause') {
      music.isPlaying = false;
      if (effectiveTarget !== 'web') {
        voiceSync = await syncDiscordVoiceMusicAction(bot, 'pause', req.authUser!.discordId, saveDb, syncOptions);
      }
      void syncAllMusicPresencesForBot(bot, botToken, saveDb);
    } else if (action === 'resume') {
      if (music.nowPlaying) music.isPlaying = true;
      if (effectiveTarget !== 'web') {
        voiceSync = await syncDiscordVoiceMusicAction(bot, 'resume', req.authUser!.discordId, saveDb, syncOptions);
      }
      void syncAllMusicPresencesForBot(bot, botToken, saveDb);
    } else if (action === 'skip') {
      const next = music.queue.shift() || null;
      music.nowPlaying = next;
      music.isPlaying = Boolean(next);
      music.positionSec = 0;
      if (effectiveTarget === 'web') {
        stopBotVoicePlayback(bot.id);
      } else {
        voiceSync = await syncDiscordVoiceMusicAction(bot, 'skip', req.authUser!.discordId, saveDb, syncOptions);
      }
      void syncAllMusicPresencesForBot(bot, botToken, saveDb);
    } else if (action === 'stop') {
      music.isPlaying = false;
      music.nowPlaying = null;
      music.queue = [];
      music.positionSec = 0;
      if (effectiveTarget === 'web') {
        stopBotVoicePlayback(bot.id);
      } else {
        voiceSync = await syncDiscordVoiceMusicAction(bot, 'stop', req.authUser!.discordId, saveDb, syncOptions);
      }
      void syncAllMusicPresencesForBot(bot, botToken, saveDb);
    } else if (action === 'volume') {
      const v = Math.max(0, Math.min(100, Math.round(Number(req.body?.volume ?? 80))));
      music.volume = v;
      voiceSync = await syncDiscordVoiceMusicAction(bot, 'volume', req.authUser!.discordId, saveDb, syncOptions);
    } else if (action === 'remove-queue' && typeof req.body?.trackId === 'string') {
      music.queue = music.queue.filter((item) => item.id !== req.body.trackId);
    } else {
      res.status(400).json({ error: 'Invalid music player action.' });
      return;
    }

    music.updatedAt = new Date().toISOString();
    if (bot.logs.length > 120) bot.logs = bot.logs.slice(-120);
    saveDb();
    res.json({ bot: sanitizeBot(bot), ...(voiceSync ? { voiceSync } : {}) });
  });

  app.get('/api/bots/:id/guild-meta', requireAuth, async (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    if (bot.templateId === 'discord-quests-owner' && req.authUser!.role !== 'owner') {
      res.status(403).json({ error: 'Owner access required for Quests Bot.' });
      return;
    }
    const token = bot.encryptedToken ? decryptBotToken(bot.encryptedToken, TOKEN_SECRETS) : null;
    const guildId =
      typeof req.query?.guildId === 'string' && req.query.guildId.trim()
        ? req.query.guildId.trim()
        : bot.liveGuilds?.[0]?.guildId || '';
    if (!token || !guildId) {
      const localGuild = bot.liveGuilds?.find((g) => g.guildId === guildId) || bot.liveGuilds?.[0];
      res.json({
        meta: localGuild
          ? {
              guildId: localGuild.guildId,
              guildName: localGuild.guildName,
              roles: [],
              categories: localGuild.categories || [],
              textChannels: localGuild.textChannels || [],
              voiceChannels: localGuild.voiceChannels || [],
            }
          : null,
      });
      return;
    }
    const meta = await fetchGuildLiveMetadataRest(
      token,
      guildId,
      bot.liveGuilds?.find((g) => g.guildId === guildId)?.guildName || guildId
    );
    if (meta) {
      bot.liveGuilds = bot.liveGuilds || [];
      const idx = bot.liveGuilds.findIndex((g) => g.guildId === meta.guildId);
      const updatedGuild = {
        guildId: meta.guildId,
        guildName: meta.guildName,
        iconUrl: idx >= 0 ? bot.liveGuilds[idx].iconUrl : undefined,
        memberCount: idx >= 0 ? bot.liveGuilds[idx].memberCount : undefined,
        categories: meta.categories,
        textChannels: meta.textChannels,
        voiceChannels: meta.voiceChannels,
      };
      if (idx >= 0) bot.liveGuilds[idx] = updatedGuild;
      else bot.liveGuilds.push(updatedGuild);
      scheduleSaveDb();
    }
    res.json({ meta });
  });

  app.patch('/api/bots/:id/ticket-config', requireAuth, (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    if (bot.templateId !== 'discord-tickets-v2') {
      res.status(400).json({ error: 'Ticket configuration is only available for the Ticket Bot template.' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    const cur = ensureBotTicketConfig(bot);
    const b = req.body || {};

    if (typeof b.guildId === 'string') cur.guildId = b.guildId.trim() || undefined;
    if (typeof b.panelChannelId === 'string') cur.panelChannelId = b.panelChannelId.trim() || undefined;
    if (typeof b.categoryId === 'string') cur.categoryId = b.categoryId.trim() || undefined;
    if (typeof b.logChannelId === 'string') cur.logChannelId = b.logChannelId.trim() || undefined;
    if (Array.isArray(b.adminRoleIds)) {
      cur.adminRoleIds = b.adminRoleIds
        .map((r: unknown) => String(r).replace(/[<@&>]/g, '').trim())
        .filter((r: string) => /^\d{15,22}$/.test(r))
        .slice(0, 25);
    }
    if (b.panelMode === 'button' || b.panelMode === 'select' || b.panelMode === 'normal') {
      cur.panelMode = b.panelMode;
    }
    if (typeof b.embedTitle === 'string' && b.embedTitle.trim()) cur.embedTitle = b.embedTitle.trim().slice(0, 240);
    if (typeof b.embedDescription === 'string') cur.embedDescription = b.embedDescription.trim().slice(0, 3800);
    if (typeof b.embedFooter === 'string') cur.embedFooter = b.embedFooter.trim().slice(0, 200);
    if (typeof b.embedColorHex === 'string' && /^#?[0-9a-f]{6}$/i.test(b.embedColorHex.trim())) {
      const hex = b.embedColorHex.trim();
      cur.embedColorHex = hex.startsWith('#') ? hex : `#${hex}`;
    }
    if (typeof b.embedThumbnailUrl === 'string') cur.embedThumbnailUrl = b.embedThumbnailUrl.trim() || undefined;
    if (typeof b.embedImageUrl === 'string') cur.embedImageUrl = b.embedImageUrl.trim() || undefined;
    if (typeof b.buttonLabel === 'string' && b.buttonLabel.trim()) cur.buttonLabel = b.buttonLabel.trim().slice(0, 75);
    if (typeof b.buttonEmoji === 'string') cur.buttonEmoji = b.buttonEmoji.trim().slice(0, 64);
    if (
      b.buttonStyle === 'Primary' ||
      b.buttonStyle === 'Success' ||
      b.buttonStyle === 'Secondary' ||
      b.buttonStyle === 'Danger'
    ) {
      cur.buttonStyle = b.buttonStyle;
    }
    if (typeof b.selectPlaceholder === 'string' && b.selectPlaceholder.trim()) {
      cur.selectPlaceholder = b.selectPlaceholder.trim().slice(0, 140);
    }
    if (Array.isArray(b.selectOptions)) {
      const cleaned = b.selectOptions
        .filter((opt: unknown) => opt && typeof opt === 'object')
        .map((opt: Record<string, unknown>, idx: number) => ({
          id: String(opt.id || `opt_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
          label: String(opt.label || `قسم ${idx + 1}`).trim().slice(0, 80),
          description: String(opt.description || '').trim().slice(0, 95),
          emoji: String(opt.emoji || '🎫').trim().slice(0, 64),
        }))
        .slice(0, 15);
      if (cleaned.length > 0) cur.selectOptions = cleaned;
    }
    if (typeof b.namingPattern === 'string' && b.namingPattern.trim()) {
      cur.namingPattern = b.namingPattern.trim().slice(0, 48);
    }
    if (typeof b.welcomeTitle === 'string' && b.welcomeTitle.trim()) {
      cur.welcomeTitle = b.welcomeTitle.trim().slice(0, 200);
    }
    if (typeof b.welcomeMessage === 'string' && b.welcomeMessage.trim()) {
      cur.welcomeMessage = b.welcomeMessage.trim().slice(0, 2000);
    }
    if (typeof b.maxOpenPerUser === 'number' && Number.isFinite(b.maxOpenPerUser)) {
      cur.maxOpenPerUser = Math.max(1, Math.min(10, Math.round(b.maxOpenPerUser)));
    }
    cur.updatedAt = new Date().toISOString();
    bot.ticketConfig = cur;
    saveDb();
    res.json({ bot: sanitizeBot(bot) });
  });

  app.post('/api/bots/:id/ticket-panel/deploy', requireAuth, async (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    if (bot.templateId !== 'discord-tickets-v2') {
      res.status(400).json({ error: 'Ticket panel deployment is only available on Ticket Bot.' });
      return;
    }
    const token = bot.encryptedToken ? decryptBotToken(bot.encryptedToken, TOKEN_SECRETS) : null;
    if (!token) {
      res.status(400).json({ error: 'اربط توكن بوت التذاكر أولاً لإرسال البانل مباشرة إلى دسكورد.' });
      return;
    }
    const channelId = typeof req.body?.channelId === 'string' ? req.body.channelId.trim() : undefined;
    const out = await deployTicketPanelToDiscord(bot, token, saveDb, channelId);
    saveDb();
    if (!out.ok) {
      res.status(400).json({ error: out.error || 'Failed to deploy ticket panel', bot: sanitizeBot(bot) });
      return;
    }
    res.json({ bot: sanitizeBot(bot), messageId: out.messageId });
  });

  app.post('/api/bots/:id/tickets/:ticketId/action', requireAuth, async (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    const tkt = (bot.botTickets || []).find((t) => t.id === req.params.ticketId);
    if (!tkt) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }
    const action = req.body?.action;
    if (action !== 'claim' && action !== 'close') {
      res.status(400).json({ error: 'Invalid ticket action.' });
      return;
    }
    const token = bot.encryptedToken ? decryptBotToken(bot.encryptedToken, TOKEN_SECRETS) || undefined : undefined;
    const result = await executeBotCommand(
      bot,
      action,
      {
        platform: token && tkt.channelId ? 'discord' : 'console',
        actorId: req.authUser!.discordId || req.authUser!.id,
        actorName: req.authUser!.name,
        guildId: tkt.guildId || bot.liveGuilds?.[0]?.guildId,
        channelId: tkt.channelId,
        token,
      },
      saveDb
    );
    saveDb();
    res.json({ bot: sanitizeBot(bot), message: result.reply });
  });

  app.patch('/api/bots/:id/system-config', requireAuth, (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    if (bot.templateId !== 'discord-system-pro') {
      res.status(400).json({ error: 'System configuration is only available on the System Bot template.' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    const cfg = ensureBotSystemConfig(bot);
    const b = req.body || {};
    if (typeof b.guildId === 'string') cfg.guildId = b.guildId.trim() || undefined;
    if (typeof b.logChannelId === 'string') cfg.logChannelId = b.logChannelId.trim() || undefined;
    if (typeof b.welcomeChannelId === 'string') cfg.welcomeChannelId = b.welcomeChannelId.trim() || undefined;
    if (typeof b.welcomeMessage === 'string') cfg.welcomeMessage = b.welcomeMessage.slice(0, 1500);
    if (typeof b.goodbyeChannelId === 'string') cfg.goodbyeChannelId = b.goodbyeChannelId.trim() || undefined;
    if (typeof b.autoRoleId === 'string') cfg.autoRoleId = b.autoRoleId.trim() || undefined;
    if (typeof b.suggestionsChannelId === 'string') cfg.suggestionsChannelId = b.suggestionsChannelId.trim() || undefined;
    if (typeof b.taxRate === 'number' && Number.isFinite(b.taxRate)) {
      cfg.taxRate = Math.max(0, Math.min(50, b.taxRate));
    }
    const boolKeys = [
      'antiLink',
      'antiInvite',
      'antiBot',
      'antiSpam',
      'antiMention',
      'antiNuke',
      'antiCaps',
      'wordFilterEnabled',
    ] as const;
    for (const k of boolKeys) {
      if (typeof b[k] === 'boolean') {
        cfg[k] = b[k];
      }
    }
    if (Array.isArray(b.badWords)) {
      cfg.badWords = b.badWords.map((w: unknown) => String(w).trim()).filter(Boolean).slice(0, 80);
    }
    cfg.updatedAt = new Date().toISOString();
    bot.systemConfig = cfg;
    saveDb();
    res.json({ bot: sanitizeBot(bot) });
  });

  app.get('/api/bots/:id/system-catalog', requireAuth, (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    res.json({
      total: SYSTEM_TOTAL_COMMANDS_COUNT,
      directory: SYSTEM_COMMAND_DIRECTORY,
      commands: SYSTEM_COMMAND_CATALOG,
    });
  });

  app.patch('/api/bots/:id/ai-config', requireAuth, (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    if (bot.templateId !== 'discord-ai-pro') {
      res.status(400).json({ error: 'AI configuration is only available on the Open AI Bot template.' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    const cfg = bot.aiConfig || getDefaultBotAiConfig();
    const b = req.body || {};
    if (Array.isArray(b.enabledChannelIds)) {
      cfg.enabledChannelIds = b.enabledChannelIds
        .map((id: unknown) => String(id).trim())
        .filter((id: string) => /^\d{15,22}$/.test(id))
        .slice(0, 30);
    }
    if (typeof b.replyOnMention === 'boolean') cfg.replyOnMention = b.replyOnMention;
    if (typeof b.replyOnReply === 'boolean') cfg.replyOnReply = b.replyOnReply;
    if (typeof b.allowImageGen === 'boolean') cfg.allowImageGen = b.allowImageGen;
    if (b.replyLanguage === 'auto' || b.replyLanguage === 'ar' || b.replyLanguage === 'en') {
      cfg.replyLanguage = b.replyLanguage;
    }
    if (typeof b.personaPrompt === 'string' && b.personaPrompt.trim()) {
      cfg.personaPrompt = b.personaPrompt.trim().slice(0, 2000);
    }
    if (typeof b.imageStylePrompt === 'string') {
      cfg.imageStylePrompt = b.imageStylePrompt.trim().slice(0, 500);
    }
    if (
      b.imageAspectRatio === '1:1' ||
      b.imageAspectRatio === '16:9' ||
      b.imageAspectRatio === '9:16' ||
      b.imageAspectRatio === '4:3'
    ) {
      cfg.imageAspectRatio = b.imageAspectRatio;
    }
    cfg.updatedAt = new Date().toISOString();
    bot.aiConfig = cfg;
    saveDb();
    res.json({ bot: sanitizeBot(bot) });
  });

  app.post('/api/bots/:id/ai-test', requireAuth, async (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    if (bot.templateId !== 'discord-ai-pro') {
      res.status(400).json({ error: 'Open AI testing is only enabled on the Open AI Bot template.' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    const mode = req.body?.mode === 'image' || req.body?.mode === 'clear' ? req.body.mode : 'chat';
    const scopeKey = `web_${req.authUser!.id}`;
    if (mode === 'clear') {
      clearAiMemoryForScope(bot.id, scopeKey);
      bot.aiHistory = [];
      saveDb();
      res.json({ reply: 'تم مسح ذاكرة المحادثة بنجاح.', bot: sanitizeBot(bot) });
      return;
    }
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 2000) : '';
    if (!prompt) {
      res.status(400).json({ error: 'Prompt text is required.' });
      return;
    }
    const cfg = bot.aiConfig || getDefaultBotAiConfig();
    bot.aiHistory = Array.isArray(bot.aiHistory) ? bot.aiHistory : [];
    try {
      if (mode === 'image') {
        const img = await generateAiBotImage({ prompt, config: cfg });
        const imageDataUrl = `data:${img.mimeType};base64,${img.buffer.toString('base64')}`;
        const reply = img.caption || `تم إنشاء الصورة: ${prompt}`;
        const nowIso = new Date().toISOString();
        bot.aiHistory.push(
          { id: `ai_u_${crypto.randomBytes(4).toString('hex')}`, role: 'user', text: prompt, createdAt: nowIso },
          { id: `ai_a_${crypto.randomBytes(4).toString('hex')}`, role: 'ai', text: reply, imageDataUrl, createdAt: nowIso }
        );
        if (bot.aiHistory.length > 40) bot.aiHistory = bot.aiHistory.slice(-40);
        bot.logs.push(`[${nowIso.slice(11, 19)}] [AI-Web:Image] "${prompt.slice(0, 40)}"`);
        if (bot.logs.length > 120) bot.logs = bot.logs.slice(-120);
        saveDb();
        res.json({
          reply,
          imageDataUrl,
          bot: sanitizeBot(bot),
        });
        return;
      }

      const reply = await generateAiBotChatReply({
        botId: bot.id,
        botName: bot.name,
        scopeKey,
        actorName: req.authUser!.name,
        prompt,
        config: cfg,
      });
      const nowIso = new Date().toISOString();
      bot.aiHistory.push(
        { id: `ai_u_${crypto.randomBytes(4).toString('hex')}`, role: 'user', text: prompt, createdAt: nowIso },
        { id: `ai_a_${crypto.randomBytes(4).toString('hex')}`, role: 'ai', text: reply, createdAt: nowIso }
      );
      if (bot.aiHistory.length > 40) bot.aiHistory = bot.aiHistory.slice(-40);
      bot.logs.push(`[${nowIso.slice(11, 19)}] [AI-Web:Chat] "${prompt.slice(0, 40)}"`);
      if (bot.logs.length > 120) bot.logs = bot.logs.slice(-120);
      saveDb();
      res.json({ reply, bot: sanitizeBot(bot) });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'AI generation failed',
      });
    }
  });

  app.patch('/api/bots/:id/quest-config', requireAuth, requireOwner, (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    if (bot.templateId !== 'discord-quests-owner') {
      res.status(400).json({ error: 'Quest config is exclusive to Owner Quests Bot.' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    const cur = bot.questConfig || {
      notifyOnDrop: true,
      notifyOnComplete: true,
      autoPollIntervalMin: 2,
      announcedQuestIds: [],
      completedLogs: [],
    };
    const nextGuildId =
      typeof req.body?.guildId === 'string' ? req.body.guildId.trim() || undefined : cur.guildId;
    const guildChanged = Boolean(nextGuildId && cur.guildId && nextGuildId !== cur.guildId);
    const mentionModeRaw = req.body?.mentionMode;
    const nextMentionMode =
      mentionModeRaw === 'everyone' ||
      mentionModeRaw === 'here' ||
      mentionModeRaw === 'role' ||
      mentionModeRaw === 'none'
        ? mentionModeRaw
        : cur.mentionMode || 'none';
    const nextPollMin =
      typeof req.body?.autoPollIntervalMin === 'number' && Number.isFinite(req.body.autoPollIntervalMin)
        ? Math.max(1, Math.min(30, Math.round(req.body.autoPollIntervalMin)))
        : cur.autoPollIntervalMin || 2;

    const next = {
      ...cur,
      guildId: nextGuildId,
      questDropChannelId:
        typeof req.body?.questDropChannelId === 'string'
          ? req.body.questDropChannelId.trim() || undefined
          : guildChanged
            ? undefined
            : cur.questDropChannelId,
      questCompleteChannelId:
        typeof req.body?.questCompleteChannelId === 'string'
          ? req.body.questCompleteChannelId.trim() || undefined
          : guildChanged
            ? undefined
            : cur.questCompleteChannelId,
      mentionRoleId:
        typeof req.body?.mentionRoleId === 'string'
          ? req.body.mentionRoleId.trim() || undefined
          : guildChanged
            ? undefined
            : cur.mentionRoleId,
      mentionMode: nextMentionMode,
      notifyOnDrop:
        typeof req.body?.notifyOnDrop === 'boolean' ? req.body.notifyOnDrop : cur.notifyOnDrop !== false,
      notifyOnComplete:
        typeof req.body?.notifyOnComplete === 'boolean'
          ? req.body.notifyOnComplete
          : cur.notifyOnComplete !== false,
      autoMonitorUserTokenId:
        typeof req.body?.autoMonitorUserTokenId === 'string'
          ? req.body.autoMonitorUserTokenId.trim() || undefined
          : cur.autoMonitorUserTokenId,
      autoPollIntervalMin: nextPollMin,
      updatedAt: new Date().toISOString(),
    };
    bot.questConfig = next;
    saveDb();

    // If drop notifications are active & room just configured, trigger an immediate auto-scan if user token exists
    if (
      bot.status === 'running' &&
      next.notifyOnDrop !== false &&
      next.questDropChannelId &&
      typeof req.body?.questDropChannelId === 'string' &&
      next.questDropChannelId !== cur.questDropChannelId
    ) {
      const tokEntry =
        (next.autoMonitorUserTokenId
          ? db.savedTokens.find(
              (t) => t.id === next.autoMonitorUserTokenId && t.userId === bot.userId && t.tokenType === 'user'
            )
          : undefined) ||
        db.savedTokens.find((t) => t.userId === bot.userId && t.tokenType === 'user');
      const rawUserToken = tokEntry ? decryptBotToken(tokEntry.encryptedToken, TOKEN_SECRETS) : null;
      if (rawUserToken) {
        void checkOwnerQuestDropsWithToken(bot, rawUserToken, TOKEN_SECRETS, scheduleSaveDb).catch(() => undefined);
      }
    }

    res.json({ bot: sanitizeBot(bot) });
  });

  app.post('/api/bots/:id/quest-panel-send', requireAuth, async (req: AuthedRequest, res) => {
    const authUser = req.authUser!;
    const bot = db.bots.find(
      (b) => b.id === req.params.id && (b.userId === authUser.id || authUser.role === 'owner')
    );
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    if (bot.templateId !== 'discord-quests-owner') {
      res.status(400).json({ error: 'هذه اللوحة خاصة ببوت الكويستات فقط.' });
      return;
    }
    const channelId = typeof req.body?.channelId === 'string' ? req.body.channelId.replace(/[<#>]/g, '').trim() : '';
    const out = await sendQuestSuitePanelToChannel(bot, channelId, TOKEN_SECRETS, saveDb);
    if (!out.ok) {
      res.status(400).json({ error: out.error || 'تعذر إرسال اللوحة إلى الروم.' });
      return;
    }
    res.json({ ok: true, messageId: out.messageId, channelId: out.channelId });
  });

  app.post('/api/bots/:id/quest-action', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    if (bot.templateId !== 'discord-quests-owner') {
      res.status(400).json({ error: 'Quest action is exclusive to Owner Quests Bot.' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    const action = typeof req.body?.action === 'string' ? req.body.action : '';

    if (action === 'announce-drop') {
      const title =
        typeof req.body?.title === 'string' && req.body.title.trim()
          ? req.body.title.trim().slice(0, 120)
          : 'New Discord Quest Available';
      const reward = typeof req.body?.reward === 'string' && req.body.reward.trim()
        ? req.body.reward.trim().slice(0, 120)
        : '200 Orbs';
      const out = await sendOwnerQuestAnnouncement(
        bot,
        'drop',
        {
          title,
          questName: title,
          gameTitle: title,
          publisher: 'Discord',
          reward,
          rewards: [reward],
          taskType: 'WATCH_VIDEO',
          targetSeconds: 180,
          thumbnailUrl: bot.avatarUrl,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          force: true,
        },
        TOKEN_SECRETS,
        saveDb
      );
      if (!out.ok) {
        res.status(400).json({ error: out.error || 'تعذر إرسال التنبيه.', bot: sanitizeBot(bot) });
        return;
      }
      res.json({ ok: true, channelId: out.channelId, bot: sanitizeBot(bot) });
      return;
    }

    if (action === 'test-complete') {
      const out = await sendOwnerQuestAnnouncement(
        bot,
        'complete',
        {
          questId: '1575505398306185350',
          title: 'Test Quest Completion',
          questName: 'Test Quest Completion',
          gameTitle: 'Discord Quests',
          publisher: 'Discord',
          reward: '700 Orbs',
          rewards: ['700 Orbs'],
          taskType: 'PLAY_ON_DESKTOP',
          targetSeconds: 900,
          thumbnailUrl: bot.avatarUrl,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          userTag: req.authUser!.name,
          userId: req.authUser!.discordId || req.authUser!.id,
          force: true,
        },
        TOKEN_SECRETS,
        saveDb
      );
      if (!out.ok) {
        res.status(400).json({ error: out.error || 'تعذر إرسال إشعار الإكمال.', bot: sanitizeBot(bot) });
        return;
      }
      res.json({ ok: true, channelId: out.channelId, bot: sanitizeBot(bot) });
      return;
    }

    if (action === 'stop-run') {
      const runId = typeof req.body?.runId === 'string' ? req.body.runId.trim() : '';
      if (!runId) {
        res.status(400).json({ error: 'runId is required' });
        return;
      }
      const run = stopQuestRunForUser(req.authUser!.id, runId);
      if (!run) {
        res.status(404).json({ error: 'Quest run not found.' });
        return;
      }
      res.json({ ok: true, run });
      return;
    }

    if (action === 'list-quests' || action === 'scan-drops' || action === 'run-quest') {
      const fallbackTokenId = bot.questConfig?.autoMonitorUserTokenId;
      const resolved = await resolveDiscordServicesAuth({
        userId: req.authUser!.id,
        savedTokenId:
          typeof req.body?.savedTokenId === 'string' && req.body.savedTokenId.trim()
            ? req.body.savedTokenId.trim()
            : fallbackTokenId,
        rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
        preferredType: 'user',
        saveToken: req.body?.saveToken !== false,
      });
      if (!resolved.ok || !resolved.rawToken || !resolved.account || resolved.account.bot) {
        res.status(400).json({ error: resolved.error || 'أدخل توكن حساب شخصي (User Token) صالح لـ Quests.' });
        return;
      }

      if (resolved.savedEntry && bot.questConfig && !bot.questConfig.autoMonitorUserTokenId) {
        bot.questConfig.autoMonitorUserTokenId = resolved.savedEntry.id;
        scheduleSaveDb();
      }

      if (action === 'scan-drops') {
        try {
          const scanRes = await checkOwnerQuestDropsWithToken(bot, resolved.rawToken, TOKEN_SECRETS, saveDb);
          if (scanRes.error && scanRes.announced === 0 && !bot.questConfig?.questDropChannelId) {
            res.status(400).json({ error: scanRes.error, bot: sanitizeBot(bot) });
            return;
          }
          res.json({
            ...scanRes,
            scanned: scanRes.discovered,
            newDrops: scanRes.announced,
            warning: scanRes.error,
            bot: sanitizeBot(bot),
          });
        } catch (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Quest scan failed' });
        }
        return;
      }

      const fetched = await fetchDiscordQuests(resolved.rawToken);
      if (action === 'list-quests') {
        res.json({ account: fetched.account, quests: fetched.quests, savedToken: resolved.savedEntry });
        return;
      }

      const questId = typeof req.body?.questId === 'string' ? req.body.questId.trim() : '';
      const targetQuest = fetched.quests.find((q) => q.id === questId);
      if (!targetQuest) {
        res.status(404).json({ error: 'لم يتم العثور على هذه المهمة لهذا الحساب.' });
        return;
      }
      const speedMode: QuestSpeedMode = req.body?.speedMode === 'balanced-safe' ? 'balanced-safe' : 'ultra-safe';
      try {
        const run = await startSafeQuestRun({
          userId: req.authUser!.id,
          savedTokenId: resolved.savedEntry?.id || 'owner-direct',
          rawToken: resolved.rawToken,
          accountTag: fetched.account.username,
          quest: targetQuest,
          speedMode,
          onCompleted: () => {
            void sendOwnerQuestAnnouncement(
              bot,
              'complete',
              {
                questId: targetQuest.id,
                title: targetQuest.questName,
                questName: targetQuest.questName,
                gameTitle: targetQuest.gameTitle,
                publisher: targetQuest.publisher,
                reward: targetQuest.rewardName || targetQuest.gameTitle,
                rewards: targetQuest.rewards,
                taskType: targetQuest.taskType,
                targetSeconds: targetQuest.targetSeconds,
                currentSeconds: targetQuest.targetSeconds,
                tasks: targetQuest.tasks,
                enrolledAt: targetQuest.enrolledAt,
                expiresAt: targetQuest.expiresAt,
                thumbnailUrl: targetQuest.thumbnailUrl,
                bannerUrl: targetQuest.bannerUrl,
                userTag: fetched.account.username,
                userId: fetched.account.id,
              },
              TOKEN_SECRETS,
              saveDb
            );
          },
        });
        res.status(201).json({ run, bot: sanitizeBot(bot) });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to start quest' });
      }
      return;
    }

    res.status(400).json({ error: 'Unknown quest action.' });
  });

  app.delete('/api/bots/:id', requireAuth, (req: AuthedRequest, res) => {
    const authUser = req.authUser!;
    if (authUser.role !== 'owner') {
      res.status(403).json({
        error: 'حذف البوتات متاح للأونر فقط. حد العضو المجاني هو 3 بوتات ثابتة (ممنوع الحذف أو النقصان).',
      });
      return;
    }
    const idx = db.bots.findIndex((b) => b.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Bot not found' });
      return;
    }
    const botId = db.bots[idx].id;
    stopBotRunner(botId);
    stopBotVoicePlayback(botId);
    if (!db.deletedBotIds.includes(botId)) {
      db.deletedBotIds.push(botId);
      if (db.deletedBotIds.length > 1000) db.deletedBotIds = db.deletedBotIds.slice(-1000);
    }
    db.bots.splice(idx, 1);
    for (const tok of db.savedTokens) {
      if (tok.linkedBotId === botId) {
        delete tok.linkedBotId;
      }
    }
    for (const u of db.users) {
      if (u.lastWorkspaceState?.selectedBotId === botId) {
        delete u.lastWorkspaceState.selectedBotId;
      }
    }
    saveDb();
    res.json({ ok: true, deletedId: botId });
  });

  // Billing & Wallet
  app.get('/api/billing', requireAuth, (req: AuthedRequest, res) => {
    const transactions = db.transactions.filter((t) => t.userId === req.authUser!.id);
    res.json({ balance: req.authUser!.balance, transactions });
  });

  app.post('/api/billing/topup', requireAuth, requireOwner, (req: AuthedRequest, res) => {
    const targetUserId = typeof req.body?.userId === 'string' && req.body.userId.trim() ? req.body.userId.trim() : req.authUser!.id;
    const user = db.users.find((u) => u.id === targetUserId);
    if (!user) {
      res.status(404).json({ error: 'Target user not found.' });
      return;
    }
    const amount = Number(req.body?.amount);
    const method = typeof req.body?.method === 'string' ? req.body.method.trim().slice(0, 32) : 'Owner Credit (AGC)';

    if (!Number.isFinite(amount) || amount < 1 || amount > 1000000) {
      res.status(400).json({ error: 'Top-up amount must be between 1 AGC and 1,000,000 AGC.' });
      return;
    }

    user.balance = Number((user.balance + amount).toFixed(2));
    const tx: BillingTransaction = {
      id: `tx_${crypto.randomBytes(6).toString('hex')}`,
      userId: user.id,
      type: 'topup',
      method,
      descriptionAr: `شحن رصيد ايجيس Credit (${method})`,
      descriptionEn: `AGC wallet top-up (${method})`,
      amount,
      createdAt: new Date().toISOString(),
    };

    db.transactions.unshift(tx);
    saveDb();
    res.json({ balance: user.balance, transaction: tx });
  });

  app.post('/api/billing/topup-request', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const amountIcd = Number(req.body?.amountIcd ?? req.body?.amount);
    const method = typeof req.body?.method === 'string' ? sanitizeWebhookText(req.body.method, 60) : 'ZainCash';
    const transferRef = sanitizeWebhookText(
      typeof req.body?.transferReference === 'string' ? req.body.transferReference : '',
      140
    );
    const notes = sanitizeWebhookText(typeof req.body?.notes === 'string' ? req.body.notes : '', 600);
    const senderDiscord = sanitizeWebhookText(
      typeof req.body?.discordUsername === 'string' ? req.body.discordUsername : '',
      60
    );

    if (!Number.isFinite(amountIcd) || amountIcd < 1 || amountIcd > 100000) {
      res.status(400).json({ error: 'حدد مبلغ شحن صحيح بين 1 و 100,000 AGC.' });
      return;
    }
    if (!transferRef && !notes) {
      res.status(400).json({ error: 'أدخل رقم الحوالة / المرسل أو تفاصيل الدفع.' });
      return;
    }

    const discordMention =
      user.discordId && /^\d{15,22}$/.test(user.discordId) ? `<@${user.discordId}>` : 'غير مربوط';
    const embed = {
      title: '💳 طلب شحن رصيد ايجيس Credit (AGC)',
      color: 0xdc2626,
      description: 'تم استلام طلب شحن رصيد جديد عبر الموقع وبانتظار مراجعة الأونر واعتماد المبلغ:',
      fields: [
        { name: '👤 الاسم في الموقع', value: sanitizeWebhookText(user.name, 80), inline: true },
        { name: '🆔 آيدي الحساب', value: `\`${user.id}\``, inline: true },
        { name: '📧 البريد / المعرّف', value: sanitizeWebhookText(user.email, 120), inline: true },
        {
          name: '🟣 الدسكورد والمنشن',
          value: `${discordMention}${user.discordId ? `\nID: \`${user.discordId}\`` : ''}${senderDiscord ? `\nUser: @${senderDiscord}` : ''}`,
          inline: true,
        },
        { name: '💵 المبلغ المطلوب', value: `**${amountIcd.toFixed(2)} AGC**`, inline: true },
        { name: '🏦 طريقة الدفع', value: method || 'غير محدد', inline: true },
        { name: '💰 الرصيد الحالي', value: `${user.balance.toFixed(2)} AGC`, inline: true },
        { name: '🧾 رقم الحوالة / المرسل', value: transferRef || '—', inline: true },
        { name: '🌐 IP المستخدم', value: `\`${getClientIp(req)}\``, inline: true },
        { name: '📝 ملاحظات وتفاصيل التحويل', value: notes || 'لا توجد ملاحظات إضافية.', inline: false },
      ],
      footer: { text: 'ايجيس · AGC Wallet Top-Up Desk' },
      timestamp: new Date().toISOString(),
    };

    try {
      const hookRes = await fetch(TOPUP_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content:
            discordMention !== 'غير مربوط'
              ? `📥 **طلب شحن AGC جديد من:** ${discordMention} (**${amountIcd.toFixed(2)} AGC**)`
              : `📥 **طلب شحن AGC جديد من:** ${sanitizeWebhookText(user.name, 80)} (**${amountIcd.toFixed(2)} AGC**)`,
          embeds: [embed],
          allowed_mentions: { parse: ['users'] },
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!hookRes.ok) {
        res.status(502).json({ error: `تعذر إرسال طلب الشحن إلى دسكورد (HTTP ${hookRes.status}).` });
        return;
      }
    } catch {
      res.status(502).json({ error: 'تعذر الاتصال بخدمة دسكورد لإرسال طلب الشحن.' });
      return;
    }

    const now = new Date().toISOString();
    const ticket: SupportTicket = {
      id: `top_${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      userId: user.id,
      department: 'billing',
      priority: 'high',
      subject: `طلب شحن ${amountIcd.toFixed(2)} AGC عبر ${method}`,
      status: 'open',
      createdAt: now,
      updatedAt: now,
      messages: [
        {
          id: `msg_${crypto.randomBytes(4).toString('hex')}`,
          sender: 'user',
          senderName: user.name,
          body: `المبلغ: ${amountIcd.toFixed(2)} AGC | الطريقة: ${method} | المرجع: ${transferRef} | ${notes}`.trim(),
          createdAt: now,
        },
        {
          id: `msg_${crypto.randomBytes(4).toString('hex')}`,
          sender: 'staff',
          senderName: 'AEGIS Wallet Desk',
          body: 'تم إرسال طلب الشحن بنجاح إلى سيرفر الأونر وسيتم إضافة رصيد AGC فور التحقق.',
          createdAt: now,
        },
      ],
    };
    db.tickets.unshift(ticket);
    saveDb();
    res.status(201).json({ ok: true, ticket, message: 'تم إرسال طلب الشحن إلى الأونر بنجاح.' });
  });

  app.post('/api/requests/submit', async (req: Request, res: Response) => {
    const user = resolveOptionalAuthUser(req);
    if (!user) {
      res.status(401).json({
        error: 'يجب تسجيل الدخول بحساب دسكورد أو جوجل حقيقي أولاً لتقديم شكوى أو طلب.',
        code: 'VERIFIED_AUTH_REQUIRED',
      });
      return;
    }
    if (!hasVerifiedDiscordOrGoogle(user)) {
      res.status(403).json({
        error: 'لتقديم شكوى أو بلاغ أو استفسار، يجب تسجيل الدخول أو ربط حسابك بدسكورد أو جوجل حقيقي.',
        code: 'VERIFIED_AUTH_REQUIRED',
      });
      return;
    }
    const kindRaw = typeof req.body?.kind === 'string' ? req.body.kind.trim() : 'inquiry';
    const kindMap: Record<string, { labelAr: string; color: number; emoji: string }> = {
      suggestion: { labelAr: 'اقتراح تطوير', color: 0x3b82f6, emoji: '💡' },
      problem: { labelAr: 'بلاغ مشكلة / عطل', color: 0xef4444, emoji: '🚨' },
      inquiry: { labelAr: 'استفسار عام', color: 0x06b6d4, emoji: '❓' },
      custom: { labelAr: 'طلب خاص / خدمة', color: 0x8b5cf6, emoji: '📩' },
    };
    const kindMeta = kindMap[kindRaw] || kindMap.inquiry;

    const reason = sanitizeWebhookText(typeof req.body?.reason === 'string' ? req.body.reason : '', 220);
    const details = sanitizeWebhookText(typeof req.body?.details === 'string' ? req.body.details : '', 1500);
    const discordUsernameInput = sanitizeWebhookText(
      typeof req.body?.discordUsername === 'string' ? req.body.discordUsername : '',
      60
    );

    if (reason.length < 3 || details.length < 5) {
      res.status(400).json({ error: 'أدخل سبب الطلب والتفاصيل بشكل واضح (5 أحرف على الأقل).' });
      return;
    }

    const displayName = sanitizeWebhookText(user.name, 80);
    const accountId = user.id;
    const userHandleOrEmail = sanitizeWebhookText(user.googleEmail || user.email, 120);
    const resolvedDiscordId =
      user.discordId && /^\d{15,22}$/.test(user.discordId) ? user.discordId : '';
    const discordMention = resolvedDiscordId ? `<@${resolvedDiscordId}>` : 'غير مربوط';

    const embed = {
      title: `${kindMeta.emoji} ${kindMeta.labelAr} — ايجيس`,
      color: kindMeta.color,
      description: `**السبب:** ${reason}`,
      fields: [
        { name: '👤 الاسم', value: displayName, inline: true },
        { name: '🪪 اليوزر / الإيميل', value: discordUsernameInput ? `@${discordUsernameInput} (${userHandleOrEmail})` : userHandleOrEmail, inline: true },
        { name: '🆔 آيدي الموقع', value: `\`${accountId}\``, inline: true },
        {
          name: '🟣 آيدي الدسكورد والمنشن',
          value: resolvedDiscordId ? `${discordMention}\nID: \`${resolvedDiscordId}\`` : discordUsernameInput ? `@${discordUsernameInput}` : 'غير مربوط',
          inline: true,
        },
        { name: '📌 نوع الطلب', value: kindMeta.labelAr, inline: true },
        { name: '🌐 IP', value: `\`${getClientIp(req)}\``, inline: true },
        { name: '📄 التفاصيل الكاملة', value: details, inline: false },
      ],
      footer: { text: 'ايجيس · Submissions & Support Webhook' },
      timestamp: new Date().toISOString(),
    };

    try {
      const hookRes = await fetch(REQUESTS_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: resolvedDiscordId
            ? `${kindMeta.emoji} **طلب جديد (${kindMeta.labelAr}) من:** ${discordMention}`
            : `${kindMeta.emoji} **طلب جديد (${kindMeta.labelAr}) من:** ${displayName}`,
          embeds: [embed],
          allowed_mentions: { parse: ['users'] },
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!hookRes.ok) {
        res.status(502).json({ error: `تعذر إرسال الطلب إلى سيرفر دسكورد (HTTP ${hookRes.status}).` });
        return;
      }
    } catch {
      res.status(502).json({ error: 'تعذر الاتصال بخدمة دسكورد لإرسال الطلب.' });
      return;
    }

    const now = new Date().toISOString();
    const senderLabel = user.name;
    const ticket: SupportTicket = {
      id: `req_${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      userId: user.id,
      department: 'technical',
      priority: kindRaw === 'problem' || user?.banned ? 'high' : 'normal',
      subject: `[${user?.banned ? 'طلب دعم / فك حظر' : kindMeta.labelAr}] ${reason.slice(0, 80)}`,
      status: 'open',
      clientIp: getClientIp(req),
      createdAt: now,
      updatedAt: now,
      messages: [
        {
          id: `msg_${crypto.randomBytes(4).toString('hex')}`,
          sender: 'user',
          senderName: senderLabel,
          body: `${details}\n\n—\nالتواصل: ${userHandleOrEmail}${resolvedDiscordId ? ` · Discord: ${resolvedDiscordId}` : ''}`,
          createdAt: now,
        },
        {
          id: `msg_${crypto.randomBytes(4).toString('hex')}`,
          sender: 'staff',
          senderName: 'ايجيس Desk',
          body: 'تم استلام طلب الدعم وإرساله مباشرة إلى لوحة الإدارة وسيرفر الدسكورد.',
          createdAt: now,
        },
      ],
    };
    db.tickets.unshift(ticket);
    saveDb();

    const { clientIp: _hiddenReqIp, ...publicTicket } = ticket;
    res.status(201).json({ ok: true, ticket: publicTicket, message: 'تم إرسال طلبك إلى سيرفر الإدارة بنجاح.' });
  });

  // Support Tickets
  app.get('/api/tickets', requireAuth, (req: AuthedRequest, res) => {
    const list = db.tickets
      .filter((t) => t.userId === req.authUser!.id)
      .map(({ clientIp: _hidden, ...rest }) => rest);
    res.json({ tickets: list });
  });

  app.post('/api/tickets', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    if (!hasVerifiedDiscordOrGoogle(user)) {
      res.status(403).json({
        error: 'لفتح تذكرة دعم أو تقديم شكوى، يجب تسجيل الدخول أو ربط حسابك بدسكورد أو جوجل حقيقي.',
        code: 'VERIFIED_AUTH_REQUIRED',
      });
      return;
    }
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim().slice(0, 120) : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 2000) : '';
    const department = req.body?.department === 'billing' || req.body?.department === 'maker' ? req.body.department : 'technical';
    const priority = req.body?.priority === 'high' || req.body?.priority === 'urgent' ? req.body.priority : 'normal';

    if (subject.length < 3 || message.length < 5) {
      res.status(400).json({ error: 'Please provide a clear subject and message.' });
      return;
    }

    const now = new Date().toISOString();
    const ticket: SupportTicket = {
      id: `tkt_${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      userId: user.id,
      department,
      priority,
      subject,
      status: 'answered',
      clientIp: getClientIp(req),
      createdAt: now,
      updatedAt: now,
      messages: [
        {
          id: `msg_${crypto.randomBytes(4).toString('hex')}`,
          sender: 'user',
          senderName: user.name,
          body: message,
          createdAt: now,
        },
        {
          id: `msg_${crypto.randomBytes(4).toString('hex')}`,
          sender: 'staff',
          senderName: 'ايجيس Support',
          body: `تم استلام تذكرتك (${department}) بنجاح. فريق الدعم يراجع طلبك وسيتم تحديثك هنا فوراً. / Your ticket has been received and routed to our ${department} engineering desk.`,
          createdAt: now,
        },
      ],
    };

    db.tickets.unshift(ticket);
    saveDb();
    const { clientIp: _hiddenIp, ...publicTicket } = ticket;
    res.status(201).json({ ticket: publicTicket });
  });

  app.post('/api/tickets/:id/reply', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const ticket = db.tickets.find((t) => t.id === req.params.id && t.userId === user.id);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }

    if (req.body?.close === true) {
      ticket.status = 'closed';
      ticket.updatedAt = new Date().toISOString();
      saveDb();
      res.json({ ticket });
      return;
    }

    const body = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 2000) : '';
    if (body.length < 2) {
      res.status(400).json({ error: 'Reply message is too short.' });
      return;
    }

    const now = new Date().toISOString();
    ticket.status = 'open';
    ticket.updatedAt = now;
    ticket.messages.push({
      id: `msg_${crypto.randomBytes(4).toString('hex')}`,
      sender: 'user',
      senderName: user.name,
      body,
      createdAt: now,
    });
    saveDb();
    res.json({ ticket });
  });

  // Real Developer Tools Endpoints (SSRF-hardened)
  app.post('/api/tools/dns-ping', async (req, res) => {
    const rawHost = typeof req.body?.host === 'string' ? req.body.host.trim().toLowerCase() : '';
    const port = Number(req.body?.port || 443);

    if (!/^[a-z0-9.-]{3,120}$/.test(rawHost) || rawHost === 'localhost' || rawHost.endsWith('.local')) {
      res.status(400).json({ error: 'Enter a valid public domain name (e.g. discord.com).' });
      return;
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      res.status(400).json({ error: 'Port must be between 1 and 65535.' });
      return;
    }

    try {
      const addresses = await dns.resolve4(rawHost);
      if (!addresses.length || addresses.some((ip) => isPrivateOrReservedIp(ip))) {
        res.status(400).json({ error: 'Target resolves to a restricted or non-public address.' });
        return;
      }

      const targetIp = addresses[0];
      const start = performance.now();
      const reachable = await new Promise<{ open: boolean; latencyMs: number; detail: string }>((resolve) => {
        const socket = net.createConnection({ host: targetIp, port, timeout: 2500 });
        socket.on('connect', () => {
          const latencyMs = Math.round(performance.now() - start);
          socket.destroy();
          resolve({ open: true, latencyMs, detail: 'TCP handshake succeeded' });
        });
        socket.on('timeout', () => {
          socket.destroy();
          resolve({ open: false, latencyMs: 2500, detail: 'Connection timed out' });
        });
        socket.on('error', (err) => {
          socket.destroy();
          resolve({ open: false, latencyMs: Math.round(performance.now() - start), detail: err.message });
        });
      });

      let mx: string[] = [];
      try {
        const mxRecords = await dns.resolveMx(rawHost);
        mx = mxRecords.slice(0, 4).map((r) => `${r.exchange} (prio ${r.priority})`);
      } catch {
        mx = [];
      }

      res.json({
        host: rawHost,
        port,
        addresses: addresses.slice(0, 5),
        mx,
        ...reachable,
      });
    } catch {
      res.status(400).json({ error: 'Could not resolve DNS A records for this domain.' });
    }
  });

  app.post('/api/tools/webhook-test', async (req, res) => {
    const webhookUrl = typeof req.body?.webhookUrl === 'string' ? req.body.webhookUrl.trim() : '';
    const payload = req.body?.payload;

    let parsed: URL;
    try {
      parsed = new URL(webhookUrl);
    } catch {
      res.status(400).json({ error: 'Invalid webhook URL.' });
      return;
    }

    const allowedHosts = ['discord.com', 'discordapp.com'];
    if (parsed.protocol !== 'https:' || !allowedHosts.includes(parsed.hostname) || !parsed.pathname.startsWith('/api/webhooks/')) {
      res.status(400).json({ error: 'Only official https://discord.com/api/webhooks/... URLs are allowed.' });
      return;
    }

    try {
      const upstream = await fetch(parsed.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: `Discord returned HTTP ${upstream.status}` });
        return;
      }
      res.json({ ok: true, status: upstream.status });
    } catch {
      res.status(502).json({ error: 'Failed to reach Discord webhook endpoint.' });
    }
  });

  // Encrypted Persistent Discord Token Vault (survives server restarts & reusable across Maker + Services)
  app.get('/api/tokens', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    let changed = false;
    for (const bot of db.bots) {
      if (bot.userId === userId && bot.platform === 'discord' && bot.encryptedToken) {
        const raw = decryptBotToken(bot.encryptedToken, TOKEN_SECRETS);
        if (raw) {
          const already = db.savedTokens.some((t) => t.userId === userId && t.linkedBotId === bot.id);
          if (!already) {
            upsertSavedTokenForUser({
              userId,
              rawToken: raw,
              tokenType: 'bot',
              discordId: bot.botId || bot.id,
              username: bot.botUsername || bot.name,
              avatarUrl: bot.avatarUrl,
              label: `${bot.name} (Bot)`,
              source: 'bot-maker',
              linkedBotId: bot.id,
            });
            changed = true;
          }
        }
      }
    }
    if (changed) saveDb();
    const tokens = db.savedTokens.filter((t) => t.userId === userId).map(sanitizeSavedToken);
    res.json({ tokens });
  });

  app.post('/api/tokens', requireAuth, async (req: AuthedRequest, res) => {
    const rawToken = typeof req.body?.token === 'string' ? req.body.token : '';
    const label = typeof req.body?.label === 'string' ? req.body.label.trim().slice(0, 60) : undefined;
    const preferredType =
      req.body?.tokenType === 'bot' || req.body?.tokenType === 'user' ? req.body.tokenType : 'auto';

    const resolved = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      rawToken,
      preferredType,
      saveToken: true,
      label,
    });
    if (!resolved.ok || !resolved.savedEntry) {
      res.status(400).json({ error: resolved.error || 'Unable to save Discord token.' });
      return;
    }
    res.status(201).json({ tokenEntry: resolved.savedEntry, account: resolved.account });
  });

  app.delete('/api/tokens/:id', requireAuth, (req: AuthedRequest, res) => {
    const idx = db.savedTokens.findIndex((t) => t.id === req.params.id && t.userId === req.authUser!.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Saved token not found.' });
      return;
    }
    const removedToken = db.savedTokens[idx];
    db.savedTokens.splice(idx, 1);

    const statusIdx = db.discordStatuses.findIndex(
      (s) => s.userId === req.authUser!.id && s.savedTokenId === removedToken.id
    );
    if (statusIdx !== -1) {
      const cfg = db.discordStatuses[statusIdx];
      cfg.enabled = false;
      void syncStandaloneAccountStatus({ config: cfg });
      db.discordStatuses.splice(statusIdx, 1);
    }

    const pinIdx = db.discordVoicePins.findIndex(
      (p) => p.userId === req.authUser!.id && p.savedTokenId === removedToken.id
    );
    if (pinIdx !== -1) {
      const pinCfg = db.discordVoicePins[pinIdx];
      pinCfg.enabled = false;
      void syncUserAccountVoicePin({ config: pinCfg });
      db.discordVoicePins.splice(pinIdx, 1);
    }

    if (!db.deletedTokenIds.includes(removedToken.id)) {
      db.deletedTokenIds.push(removedToken.id);
      if (db.deletedTokenIds.length > 1000) db.deletedTokenIds = db.deletedTokenIds.slice(-1000);
    }

    saveDb();
    res.json({ ok: true, deletedTokenIds: db.deletedTokenIds });
  });

  // Real Discord Services: Inspect Owned vs Non-Owned Servers, Leave Servers, Clone Server
  app.post('/api/discord-tools/inspect', requireAuth, async (req: AuthedRequest, res) => {
    const resolved = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
      rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
      preferredType: req.body?.tokenType === 'bot' || req.body?.tokenType === 'user' ? req.body.tokenType : 'auto',
      saveToken: req.body?.saveToken !== false,
      label: typeof req.body?.label === 'string' ? req.body.label : undefined,
    });
    if (!resolved.ok || !resolved.authHeader || !resolved.account) {
      res.status(400).json({ error: resolved.error || 'Token validation failed.' });
      return;
    }

    const guilds = await fetchDiscordGuildsOwnedSplit(resolved.authHeader);
    if (!guilds.ok) {
      res.status(400).json({ error: guilds.error || 'Failed to fetch Discord guilds.' });
      return;
    }

    res.json({
      account: resolved.account,
      tokenType: resolved.tokenType,
      savedToken: resolved.savedEntry,
      guilds: {
        all: guilds.all,
        owned: guilds.owned,
        nonOwned: guilds.nonOwned,
      },
    });
  });

  app.post('/api/discord-tools/leave-guilds', requireAuth, async (req: AuthedRequest, res) => {
    const guildIds = Array.isArray(req.body?.guildIds)
      ? req.body.guildIds.filter((x: unknown): x is string => typeof x === 'string')
      : [];
    if (guildIds.length === 0) {
      res.status(400).json({ error: 'اختر سيرفراً واحداً على الأقل للمغادرة.' });
      return;
    }

    const resolved = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
      rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
      preferredType: req.body?.tokenType === 'bot' || req.body?.tokenType === 'user' ? req.body.tokenType : 'auto',
      saveToken: req.body?.saveToken !== false,
    });
    if (!resolved.ok || !resolved.authHeader) {
      res.status(400).json({ error: resolved.error || 'Invalid Discord token.' });
      return;
    }

    const outcome = await leaveDiscordGuilds(resolved.authHeader, guildIds);
    const refreshed = await fetchDiscordGuildsOwnedSplit(resolved.authHeader);

    // Sync any managed bot using the same Discord bot ID
    if (resolved.account?.id) {
      const matchedBots = db.bots.filter((b) => b.userId === req.authUser!.id && b.botId === resolved.account!.id);
      for (const b of matchedBots) {
        const leftSet = new Set(outcome.results.filter((r) => r.ok).map((r) => r.guildId));
        if (b.liveGuilds) {
          b.liveGuilds = b.liveGuilds.filter((g) => !leftSet.has(g.guildId));
          b.guildsCount = b.liveGuilds.length;
        }
      }
      saveDb();
    }

    res.json({
      ...outcome,
      savedToken: resolved.savedEntry,
      guilds: {
        all: refreshed.all,
        owned: refreshed.owned,
        nonOwned: refreshed.nonOwned,
      },
    });
  });

  app.post('/api/discord-tools/clone-server', requireAuth, async (req: AuthedRequest, res) => {
    const sourceGuildId = typeof req.body?.sourceGuildId === 'string' ? req.body.sourceGuildId.trim() : '';
    const targetGuildId = typeof req.body?.targetGuildId === 'string' ? req.body.targetGuildId.trim() : '';
    if (!sourceGuildId || !targetGuildId) {
      res.status(400).json({ error: 'حدد السيرفر المصدر والسيرفر الهدف (أو أدخل الـ ID يدوياً).' });
      return;
    }

    const sourceAuth = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
      rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
      preferredType: req.body?.tokenType === 'bot' || req.body?.tokenType === 'user' ? req.body.tokenType : 'auto',
      saveToken: req.body?.saveToken !== false,
    });
    if (!sourceAuth.ok || !sourceAuth.authHeader) {
      res.status(400).json({ error: sourceAuth.error || 'تعذر التحقق من توكن السيرفر المصدر.' });
      return;
    }

    let targetHeader = sourceAuth.authHeader;
    const hasCustomTargetAuth =
      (typeof req.body?.targetSavedTokenId === 'string' && req.body.targetSavedTokenId.trim()) ||
      (typeof req.body?.targetToken === 'string' && req.body.targetToken.trim());

    if (hasCustomTargetAuth) {
      const targetAuth = await resolveDiscordServicesAuth({
        userId: req.authUser!.id,
        savedTokenId: typeof req.body?.targetSavedTokenId === 'string' ? req.body.targetSavedTokenId : undefined,
        rawToken: typeof req.body?.targetToken === 'string' ? req.body.targetToken : undefined,
        saveToken: true,
      });
      if (!targetAuth.ok || !targetAuth.authHeader) {
        res.status(400).json({ error: targetAuth.error || 'تعذر التحقق من توكن السيرفر الهدف.' });
        return;
      }
      targetHeader = targetAuth.authHeader;
    }

    const result = await cloneDiscordServer({
      sourceAuthHeader: sourceAuth.authHeader,
      targetAuthHeader: targetHeader,
      sourceGuildId,
      targetGuildId,
      cloneProfile: req.body?.cloneProfile !== false,
      cloneRoles: req.body?.cloneRoles !== false,
      cloneChannels: req.body?.cloneChannels !== false,
      cloneEmojis: Boolean(req.body?.cloneEmojis),
      clearTargetFirst: Boolean(req.body?.clearTargetFirst),
    });

    if (!result.ok && result.errors.length > 0 && result.rolesCreated === 0 && result.channelsCreated === 0 && !result.profileUpdated) {
      res.status(400).json({ error: result.errors[0], result });
      return;
    }

    res.json({ result });
  });

  // Standalone 24/7 Discord Account Status & Rich Presence (Streaming / Playing / Listening / Watching / Custom)
  app.get('/api/discord-tools/status', requireAuth, (req: AuthedRequest, res) => {
    const statuses = db.discordStatuses.filter((s) => s.userId === req.authUser!.id);
    res.json({ statuses });
  });

  app.post('/api/discord-tools/status', requireAuth, async (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const savedTokenIdInput =
      typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId.trim() : '';
    const rawTokenInput = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const labelInput = typeof req.body?.label === 'string' ? req.body.label.trim().slice(0, 60) : undefined;

    const resolved = await resolveDiscordServicesAuth({
      userId,
      savedTokenId: savedTokenIdInput || undefined,
      rawToken: rawTokenInput || undefined,
      preferredType: 'auto',
      saveToken: true,
      label: labelInput,
    });
    if (!resolved.ok || !resolved.savedEntry) {
      res.status(400).json({ error: resolved.error || 'تعذر التحقق من التوكن.' });
      return;
    }

    const validOnline = new Set<DiscordOnlineStatus>(['online', 'idle', 'dnd', 'invisible']);
    const validActivity = new Set<number>([0, 1, 2, 3, 4, 5]);
    const validPlatforms = new Set<DiscordPresencePlatform>(['desktop', 'vr', 'mobile', 'embedded']);
    const onlineStatus: DiscordOnlineStatus = validOnline.has(req.body?.onlineStatus)
      ? req.body.onlineStatus
      : 'online';
    const rawActType = Number(req.body?.activityType ?? 1);
    const activityType: DiscordActivityType = (validActivity.has(rawActType) ? rawActType : 1) as DiscordActivityType;
    const platformHint: DiscordPresencePlatform = validPlatforms.has(req.body?.platformHint)
      ? req.body.platformHint
      : 'desktop';
    const tokenType: 'bot' | 'user' = resolved.tokenType === 'bot' ? 'bot' : 'user';
    const enabled = req.body?.enabled !== false;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
    const details = typeof req.body?.details === 'string' ? req.body.details.trim().slice(0, 128) : '';
    const state = typeof req.body?.state === 'string' ? req.body.state.trim().slice(0, 128) : '';
    const streamUrl =
      typeof req.body?.streamUrl === 'string' ? req.body.streamUrl.trim().slice(0, 300) : '';
    const largeImageUrl =
      typeof req.body?.largeImageUrl === 'string' ? req.body.largeImageUrl.trim().slice(0, 400) : '';
    const customEmoji =
      typeof req.body?.customEmoji === 'string' ? req.body.customEmoji.trim().slice(0, 24) : '';
    const useTimestamps = Boolean(req.body?.useTimestamps);

    if (enabled && !name && activityType !== 4) {
      res.status(400).json({ error: 'أدخل عنوان الحالة / النشاط (Activity Name) على الأقل.' });
      return;
    }
    if (enabled && activityType === 4 && !state && !name && !customEmoji) {
      res.status(400).json({ error: 'أدخل نص الحالة المخصصة أو الإيموجي.' });
      return;
    }

    const now = new Date().toISOString();
    let cfg = db.discordStatuses.find(
      (s) => s.userId === userId && s.savedTokenId === resolved.savedEntry!.id
    );
    if (!cfg) {
      cfg = {
        id: `dstat_${crypto.randomBytes(5).toString('hex')}`,
        userId,
        savedTokenId: resolved.savedEntry.id,
        tokenType,
        platformHint,
        enabled,
        onlineStatus,
        activityType,
        name: name || 'ايجيس',
        details,
        state,
        streamUrl,
        largeImageUrl,
        customEmoji,
        useTimestamps,
        statusState: enabled ? 'connecting' : 'disabled',
        updatedAt: now,
      };
      db.discordStatuses.unshift(cfg);
    } else {
      cfg.tokenType = tokenType;
      cfg.platformHint = platformHint;
      cfg.enabled = enabled;
      cfg.onlineStatus = onlineStatus;
      cfg.activityType = activityType;
      cfg.name = name || 'ايجيس';
      cfg.details = details;
      cfg.state = state;
      cfg.streamUrl = streamUrl;
      cfg.largeImageUrl = largeImageUrl;
      cfg.customEmoji = customEmoji;
      cfg.useTimestamps = useTimestamps;
      cfg.statusState = enabled ? 'connecting' : 'disabled';
      cfg.updatedAt = now;
    }

    const helperBot = db.bots.find(
      (b) => b.userId === userId && b.platform === 'discord' && b.botId && b.encryptedToken
    );
    const helperBotToken =
      tokenType === 'bot'
        ? resolved.rawToken
        : helperBot?.encryptedToken
          ? decryptBotToken(helperBot.encryptedToken, TOKEN_SECRETS) || undefined
          : undefined;

    await syncStandaloneAccountStatus({
      config: cfg,
      isBotToken: tokenType === 'bot',
      appId: tokenType === 'bot' ? resolved.account?.id : helperBot?.botId,
      botToken: helperBotToken,
      onStatusChange: (statusState) => {
        cfg!.statusState = statusState;
        if (statusState === 'invalid-token') {
          cfg!.enabled = false;
        }
        scheduleSaveDb();
      },
    });

    saveDb();
    res.json({
      statusConfig: cfg,
      savedToken: resolved.savedEntry,
    });
  });

  // Website & Account Music Listening Presence Sync (Permissions: Discord OAuth or Saved User Token)
  app.get('/api/account/music-presence', requireAuth, (req: AuthedRequest, res) => {
    const u = req.authUser!;
    const cfg = db.userMusicSync[u.id] || null;
    res.json({
      config: cfg,
      oauthAuthorized: Boolean(u.discordId || u.discordOAuthAccessTokenEncrypted),
      hasPresenceScope: Boolean(u.discordOAuthScopes?.includes('activities.write')),
    });
  });

  app.post('/api/account/music-presence', requireAuth, async (req: AuthedRequest, res) => {
    const u = req.authUser!;
    const action = typeof req.body?.action === 'string' ? req.body.action : 'sync';
    const rawToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const requestedTokenId =
      typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId.trim() : '';
    const requestedMode =
      req.body?.mode === 'oauth' || req.body?.mode === 'token' || req.body?.mode === 'auto'
        ? req.body.mode
        : undefined;

    let resolvedSavedTokenId = requestedTokenId || db.userMusicSync[u.id]?.savedTokenId || '';
    if (rawToken) {
      const resolved = await resolveDiscordServicesAuth({
        userId: u.id,
        rawToken,
        preferredType: 'user',
        saveToken: true,
        label: typeof req.body?.label === 'string' ? req.body.label.trim().slice(0, 60) : undefined,
      });
      if (!resolved.ok || !resolved.savedEntry) {
        res.status(400).json({ error: resolved.error || 'تعذر التحقق من توكن الحساب.' });
        return;
      }
      if (resolved.tokenType !== 'user') {
        res.status(400).json({ error: 'لإظهار الأغنية على حسابك الشخصي أضف توكن حساب دسكورد (User Token) أو امنح صلاحية الحساب.' });
        return;
      }
      resolvedSavedTokenId = resolved.savedEntry.id;
    } else if (resolvedSavedTokenId) {
      const own = db.savedTokens.find(
        (t) => t.id === resolvedSavedTokenId && t.userId === u.id && t.tokenType === 'user'
      );
      if (!own) resolvedSavedTokenId = '';
    }
    if (!resolvedSavedTokenId) {
      const fallbackUserTok = db.savedTokens.find((t) => t.userId === u.id && t.tokenType === 'user');
      if (fallbackUserTok) resolvedSavedTokenId = fallbackUserTok.id;
    }

    const prev = db.userMusicSync[u.id];
    const mode: 'auto' | 'oauth' | 'token' =
      requestedMode || prev?.mode || (resolvedSavedTokenId ? 'auto' : 'oauth');
    const enabled =
      action === 'stop'
        ? false
        : typeof req.body?.enabled === 'boolean'
          ? req.body.enabled
          : true;

    let track: MusicTrack | null = prev?.track || null;
    if (action === 'stop') {
      track = null;
    } else if (req.body?.track && typeof req.body.track.title === 'string') {
      const tr = req.body.track;
      track = {
        id: String(tr.id || `m_${crypto.randomBytes(4).toString('hex')}`),
        title: String(tr.title || 'Unknown Song').slice(0, 120),
        artist: String(tr.artist || 'AEGIS Music').slice(0, 80),
        durationSec: Math.max(15, Number(tr.durationSec) || 180),
        artworkUrl: typeof tr.artworkUrl === 'string' ? tr.artworkUrl : '',
        streamUrl: typeof tr.streamUrl === 'string' ? tr.streamUrl : '',
        source:
          tr.source === 'soundcloud' || tr.source === 'audius' || tr.source === 'deezer'
            ? tr.source
            : 'itunes',
        requestedBy: u.name,
        addedAt: new Date().toISOString(),
      };
    }

    if (enabled && mode === 'token' && !resolvedSavedTokenId) {
      res.status(400).json({ error: 'أضف توكن حساب دسكورد أو اختر حساباً محفوظاً لإظهار الأغنية في البروفايل.' });
      return;
    }

    const cfg: AccountMusicSyncConfig = {
      userId: u.id,
      enabled,
      mode,
      savedTokenId: resolvedSavedTokenId || undefined,
      status: enabled ? 'connecting' : 'disabled',
      track,
      startedAtMs: track ? Date.now() : undefined,
      updatedAt: new Date().toISOString(),
    };
    db.userMusicSync[u.id] = cfg;

    // Mirror permissions cleanly to user's music bots if requested
    if (req.body?.syncToBots !== false) {
      for (const b of db.bots) {
        if (b.userId === u.id && b.templateId === 'discord-music-hd') {
          ensureBotStatefulDefaults(b);
          if (b.musicState) {
            b.musicState.presenceEnabled = enabled;
            b.musicState.presenceMode = mode;
            if (resolvedSavedTokenId) b.musicState.presenceTokenId = resolvedSavedTokenId;
          }
        }
      }
    }

    const helperBot = db.bots.find(
      (b) => b.userId === u.id && b.platform === 'discord' && b.botId && b.encryptedToken
    );
    const helperBotToken = helperBot?.encryptedToken
      ? decryptBotToken(helperBot.encryptedToken, TOKEN_SECRETS) || undefined
      : undefined;

    await syncUserAccountMusicPresence({
      userId: u.id,
      presenceMode: mode,
      savedTokenId: resolvedSavedTokenId || undefined,
      enabled,
      isPlaying: Boolean(enabled && track),
      track,
      positionSec: 0,
      appId: helperBot?.botId,
      botToken: helperBotToken,
      onStatusChange: (status) => {
        if (db.userMusicSync[u.id]) {
          db.userMusicSync[u.id].status = status;
          scheduleSaveDb();
        }
      },
    });

    saveDb();
    res.json({
      config: db.userMusicSync[u.id],
      oauthAuthorized: Boolean(u.discordId || u.discordOAuthAccessTokenEncrypted),
      hasPresenceScope: Boolean(u.discordOAuthScopes?.includes('activities.write')),
    });
  });

  app.delete('/api/discord-tools/status/:tokenId', requireAuth, async (req: AuthedRequest, res) => {
    const idx = db.discordStatuses.findIndex(
      (s) => s.userId === req.authUser!.id && s.savedTokenId === req.params.tokenId
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Status configuration not found.' });
      return;
    }
    const cfg = db.discordStatuses[idx];
    cfg.enabled = false;
    await syncStandaloneAccountStatus({ config: cfg });
    db.discordStatuses.splice(idx, 1);
    saveDb();
    res.json({ ok: true });
  });

  // Live Voice Channels Lookup for any guild via Saved/New Token
  app.post('/api/discord-tools/voice-channels', requireAuth, async (req: AuthedRequest, res) => {
    const guildId = typeof req.body?.guildId === 'string' ? req.body.guildId.trim() : '';
    if (!guildId) {
      res.status(400).json({ error: 'أدخل أو اختر معرّف السيرفر (Guild ID) أولاً.' });
      return;
    }
    const resolved = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
      rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
      preferredType: req.body?.tokenType === 'bot' || req.body?.tokenType === 'user' ? req.body.tokenType : 'auto',
      saveToken: true,
    });
    if (!resolved.ok || !resolved.authHeader) {
      res.status(400).json({ error: resolved.error || 'تعذر التحقق من التوكن.' });
      return;
    }
    const vcRes = await fetchDiscordGuildVoiceChannels(resolved.authHeader, guildId);
    if (!vcRes.ok) {
      res.status(400).json({ error: vcRes.error || 'تعذر جلب الغرف الصوتية.' });
      return;
    }
    res.json({
      channels: vcRes.channels,
      savedToken: resolved.savedEntry,
    });
  });

  // 24/7 Discord Account Voice Channel Pin ("تثبيت الحساب في الفويس 24/7")
  app.get('/api/discord-tools/voice-pin', requireAuth, (req: AuthedRequest, res) => {
    const pins = db.discordVoicePins.filter((p) => p.userId === req.authUser!.id);
    res.json({ pins });
  });

  app.post('/api/discord-tools/voice-pin', requireAuth, async (req: AuthedRequest, res) => {
    const userId = req.authUser!.id;
    const savedTokenIdInput =
      typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId.trim() : '';
    const rawTokenInput = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const labelInput = typeof req.body?.label === 'string' ? req.body.label.trim().slice(0, 60) : undefined;
    const guildId = typeof req.body?.guildId === 'string' ? req.body.guildId.trim() : '';
    const channelId = typeof req.body?.channelId === 'string' ? req.body.channelId.trim() : '';
    const guildNameInput =
      typeof req.body?.guildName === 'string' ? req.body.guildName.trim().slice(0, 100) : '';
    const channelNameInput =
      typeof req.body?.channelName === 'string' ? req.body.channelName.trim().slice(0, 100) : '';
    const enabled = req.body?.enabled !== false;
    const selfMute = req.body?.selfMute !== false;
    const selfDeaf = Boolean(req.body?.selfDeaf);

    const resolved = await resolveDiscordServicesAuth({
      userId,
      savedTokenId: savedTokenIdInput || undefined,
      rawToken: rawTokenInput || undefined,
      preferredType: 'auto',
      saveToken: true,
      label: labelInput,
    });
    if (!resolved.ok || !resolved.savedEntry || !resolved.authHeader) {
      res.status(400).json({ error: resolved.error || 'تعذر التحقق من التوكن.' });
      return;
    }
    if (enabled && (!guildId || !channelId)) {
      res.status(400).json({ error: 'حدد السيرفر والروم الصوتي (أو أدخل الـ ID) لتثبيت الحساب 24/7.' });
      return;
    }

    let resolvedGuildName = guildNameInput;
    let resolvedChannelName = channelNameInput;
    if (enabled && (!resolvedChannelName || !resolvedGuildName)) {
      try {
        const vcRes = await fetchDiscordGuildVoiceChannels(resolved.authHeader, guildId);
        const match = vcRes.channels.find((c) => c.id === channelId);
        if (match && !resolvedChannelName) resolvedChannelName = match.name;
      } catch {
        // non-fatal
      }
    }

    const now = new Date().toISOString();
    let cfg = db.discordVoicePins.find(
      (p) => p.userId === userId && p.savedTokenId === resolved.savedEntry!.id
    );
    if (!cfg) {
      cfg = {
        id: `vpin_${crypto.randomBytes(5).toString('hex')}`,
        userId,
        savedTokenId: resolved.savedEntry.id,
        enabled,
        guildId,
        guildName: resolvedGuildName || guildId,
        channelId,
        channelName: resolvedChannelName || channelId,
        selfMute,
        selfDeaf,
        statusState: enabled ? 'connecting' : 'disabled',
        updatedAt: now,
      };
      db.discordVoicePins.unshift(cfg);
    } else {
      cfg.enabled = enabled;
      if (guildId) cfg.guildId = guildId;
      if (resolvedGuildName) cfg.guildName = resolvedGuildName;
      if (channelId) cfg.channelId = channelId;
      if (resolvedChannelName) cfg.channelName = resolvedChannelName;
      cfg.selfMute = selfMute;
      cfg.selfDeaf = selfDeaf;
      cfg.statusState = enabled ? 'connecting' : 'disabled';
      cfg.updatedAt = now;
    }

    const activePinCfg = cfg;
    await syncUserAccountVoicePin({
      config: activePinCfg,
      onStatusChange: (nextStatus) => {
        activePinCfg.statusState = nextStatus;
        if (nextStatus === 'invalid-token') {
          activePinCfg.enabled = false;
        }
        scheduleSaveDb();
      },
    });

    saveDb();
    res.json({
      pinConfig: activePinCfg,
      savedToken: resolved.savedEntry,
    });
  });

  app.delete('/api/discord-tools/voice-pin/:tokenId', requireAuth, async (req: AuthedRequest, res) => {
    const idx = db.discordVoicePins.findIndex(
      (p) => p.userId === req.authUser!.id && p.savedTokenId === req.params.tokenId
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Voice pin configuration not found.' });
      return;
    }
    const cfg = db.discordVoicePins[idx];
    cfg.enabled = false;
    await syncUserAccountVoicePin({ config: cfg });
    db.discordVoicePins.splice(idx, 1);
    saveDb();
    res.json({ ok: true });
  });

  // Real Live Discord Server Statistics via Token (Auto-Saves Token Permanently)
  app.post('/api/discord-tools/server-stats', requireAuth, async (req: AuthedRequest, res) => {
    const guildId = typeof req.body?.guildId === 'string' ? req.body.guildId.trim() : '';
    if (!guildId) {
      res.status(400).json({ error: 'اختر السيرفر أو أدخل الـ Server ID لجلب إحصائياته.' });
      return;
    }
    const resolved = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
      rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
      preferredType: req.body?.tokenType === 'bot' || req.body?.tokenType === 'user' ? req.body.tokenType : 'auto',
      saveToken: true,
      label: typeof req.body?.label === 'string' ? req.body.label : undefined,
    });
    if (!resolved.ok || !resolved.authHeader) {
      res.status(400).json({ error: resolved.error || 'تعذر التحقق من التوكن.' });
      return;
    }

    const statsRes = await fetchDiscordGuildStats(resolved.authHeader, guildId);
    if (!statsRes.ok || !statsRes.stats) {
      res.status(400).json({ error: statsRes.error || 'تعذر جلب إحصائيات السيرفر.' });
      return;
    }

    res.json({
      stats: statsRes.stats,
      account: resolved.account,
      savedToken: resolved.savedEntry,
    });
  });

  // Discord Quests Safe Human-Paced Runner APIs
  app.post('/api/discord-tools/quests/list', requireAuth, async (req: AuthedRequest, res) => {
    const resolved = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
      rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
      preferredType: 'user',
      saveToken: true,
      label: typeof req.body?.label === 'string' ? req.body.label : undefined,
    });
    if (!resolved.ok || !resolved.rawToken) {
      res.status(400).json({ error: resolved.error || 'أدخل توكن حساب شخصي صالح أولاً.' });
      return;
    }
    try {
      const data = await fetchDiscordQuests(resolved.rawToken);
      res.json({
        account: data.account,
        quests: data.quests,
        savedToken: resolved.savedEntry,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر جلب مهام كويست.' });
    }
  });

  app.get('/api/discord-tools/quests/runs', requireAuth, (req: AuthedRequest, res) => {
    const userRuns = listQuestRunsForUser(req.authUser!.id);
    if (req.authUser!.role === 'owner') {
      const merged = [...userRuns, ...listDiscordSlashQuestRuns()]
        .filter((run, idx, arr) => arr.findIndex((x) => x.id === run.id) === idx)
        .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
        .slice(0, 15);
      res.json({ runs: merged });
      return;
    }
    res.json({ runs: userRuns });
  });

  app.post('/api/discord-tools/quests/start', requireAuth, async (req: AuthedRequest, res) => {
    const resolved = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
      rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
      preferredType: 'user',
      saveToken: true,
      label: typeof req.body?.label === 'string' ? req.body.label : undefined,
    });
    if (!resolved.ok || !resolved.rawToken || !resolved.savedEntry) {
      res.status(400).json({ error: resolved.error || 'تعذر التحقق من التوكن.' });
      return;
    }
    const quest = req.body?.quest as DiscordQuestSummary | undefined;
    if (!quest || typeof quest.id !== 'string' || typeof quest.taskType !== 'string') {
      res.status(400).json({ error: 'بيانات مهمة كويست غير صالحة.' });
      return;
    }
    const speedMode: QuestSpeedMode =
      req.body?.speedMode === 'balanced-safe' ? 'balanced-safe' : 'ultra-safe';

    try {
      const accountTag =
        resolved.account?.globalName ||
        resolved.account?.username ||
        resolved.savedEntry.username;
      const run = await startSafeQuestRun({
        userId: req.authUser!.id,
        savedTokenId: resolved.savedEntry.id,
        rawToken: resolved.rawToken,
        accountTag,
        quest,
        speedMode,
        onCompleted: () => {
          const ownerQuestBots = db.bots.filter(
            (b) =>
              b.templateId === 'discord-quests-owner' &&
              b.status === 'running' &&
              b.questConfig?.notifyOnComplete !== false &&
              b.questConfig?.questCompleteChannelId
          );
          for (const qBot of ownerQuestBots) {
            void sendOwnerQuestAnnouncement(
              qBot,
              'complete',
              {
                questId: quest.id,
                title: quest.questName,
                questName: quest.questName,
                gameTitle: quest.gameTitle,
                publisher: quest.publisher,
                reward: quest.rewardName || quest.gameTitle,
                rewards: quest.rewards,
                taskType: quest.taskType,
                targetSeconds: quest.targetSeconds,
                currentSeconds: quest.targetSeconds,
                tasks: quest.tasks,
                enrolledAt: quest.enrolledAt,
                expiresAt: quest.expiresAt,
                thumbnailUrl: quest.thumbnailUrl,
                bannerUrl: quest.bannerUrl,
                userTag: resolved.account?.username || accountTag,
                userId: resolved.account?.id,
              },
              TOKEN_SECRETS,
              scheduleSaveDb
            );
          }
        },
      });
      res.json({ run, savedToken: resolved.savedEntry });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر بدء المهمة.' });
    }
  });

  // Helper: check if caller has Paid Auto-Quest access (Owner or active VIP/Auto-Quest store purchase)
  function hasPaidAutoQuestAccess(user: PublicUser): boolean {
    if (user.role === 'owner') return true;
    return db.purchases.some(
      (p) =>
        p.userId === user.id &&
        /quest|auto|vip|كويست|اوتو/i.test(`${p.itemId} ${p.itemName}`)
    );
  }

  app.get('/api/discord-tools/quests/access', requireAuth, (req: AuthedRequest, res) => {
    res.json({
      autoQuestPaid: hasPaidAutoQuestAccess(req.authUser!),
      regularQuestsFree: true,
    });
  });

  // Paid-Only Auto Quest (runs all incomplete supported quests automatically with human pacing)
  app.post('/api/discord-tools/quests/auto-start', requireAuth, async (req: AuthedRequest, res) => {
    if (!hasPaidAutoQuestAccess(req.authUser!)) {
      res.status(403).json({
        code: 'PAID_ONLY',
        error: 'ميزة أوتو كويست (Auto Quest) متوفرة للمشتركين المدفوعين فقط. الكويستات العادية متاحة مجاناً للجميع.',
      });
      return;
    }
    const resolved = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
      rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
      preferredType: 'user',
      saveToken: true,
    });
    if (!resolved.ok || !resolved.rawToken || !resolved.savedEntry) {
      res.status(400).json({ error: resolved.error || 'تعذر التحقق من توكن الحساب.' });
      return;
    }
    try {
      const data = await fetchDiscordQuests(resolved.rawToken);
      const eligible = data.quests.filter((q) => !q.completed && q.supported);
      if (eligible.length === 0) {
        res.json({ ok: true, startedCount: 0, runs: [], message: 'لا توجد مهام كويست غير مكتملة حالياً.' });
        return;
      }
      const speedMode: QuestSpeedMode =
        req.body?.speedMode === 'balanced-safe' ? 'balanced-safe' : 'ultra-safe';
      const startedRuns = [];
      for (const q of eligible.slice(0, 3)) {
        try {
          const run = await startSafeQuestRun({
            userId: req.authUser!.id,
            savedTokenId: resolved.savedEntry.id,
            rawToken: resolved.rawToken,
            accountTag: data.account.username,
            quest: q,
            speedMode,
          });
          startedRuns.push(run);
        } catch {
          // continue starting other eligible quests
        }
      }
      res.json({ ok: true, startedCount: startedRuns.length, runs: startedRuns });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر تشغيل أوتو كويست.' });
    }
  });

  // Real Discord Profile Lookup by User ID (works via linked Quest Bot token OR saved/raw Bot/User token)
  app.post('/api/discord-tools/profile-lookup', requireAuth, async (req: AuthedRequest, res) => {
    const rawUserId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    if (!/^\d{17,20}$/.test(rawUserId)) {
      res.status(400).json({ error: 'أدخل آيدي دسكورد صحيح (17 إلى 20 رقم).' });
      return;
    }

    let authHeader = '';
    let isUserToken = false;

    const botId = typeof req.body?.botId === 'string' ? req.body.botId.trim() : '';
    if (botId) {
      const bot = db.bots.find((b) => b.id === botId && b.userId === req.authUser!.id);
      if (bot?.encryptedToken) {
        const dec = decryptBotToken(bot.encryptedToken, TOKEN_SECRETS);
        if (dec) {
          authHeader = `Bot ${dec}`;
          isUserToken = false;
        }
      }
    }

    if (!authHeader && (req.body?.savedTokenId || req.body?.token)) {
      const resolved = await resolveDiscordServicesAuth({
        userId: req.authUser!.id,
        savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
        rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
        preferredType: 'auto',
        saveToken: false,
      });
      if (resolved.ok && resolved.authHeader) {
        authHeader = resolved.authHeader;
        isUserToken = resolved.tokenType === 'user';
      }
    }

    // Fallback to any connected Discord bot owned by this user or system owner
    if (!authHeader) {
      const anyUserBot = db.bots.find((b) => b.userId === req.authUser!.id && b.platform === 'discord' && b.encryptedToken);
      const dec = anyUserBot?.encryptedToken ? decryptBotToken(anyUserBot.encryptedToken, TOKEN_SECRETS) : null;
      if (dec) {
        authHeader = `Bot ${dec}`;
      }
    }

    // Calculate Discord account creation date from snowflake even before remote call
    const createdTimestampMs = Number((BigInt(rawUserId) >> 22n) + 1420070400000n);
    const createdAtIso = new Date(createdTimestampMs).toISOString();
    const ageDays = Math.max(0, Math.floor((Date.now() - createdTimestampMs) / 86400000));

    if (!authHeader) {
      res.status(400).json({
        error: 'اربط بوت كويستات بتوكن أو اختر توكن محفوظ لجلب بيانات البروفايل الكاملة من دسكورد.',
      });
      return;
    }

    try {
      const userResp = await fetch(`https://discord.com/api/v10/users/${encodeURIComponent(rawUserId)}`, {
        headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
      });
      if (!userResp.ok) {
        const txt = await userResp.text().catch(() => '');
        res.status(userResp.status === 404 ? 404 : 400).json({
          error: userResp.status === 404 ? 'لم يتم العثور على هذا الآيدي في دسكورد.' : `تعذر جلب البروفايل (${userResp.status}). ${txt.slice(0, 80)}`,
        });
        return;
      }
      const u = (await userResp.json()) as Record<string, unknown>;
      const id = String(u.id || rawUserId);
      const avatarHash = typeof u.avatar === 'string' ? u.avatar : null;
      const bannerHash = typeof u.banner === 'string' ? u.banner : null;
      const avatarUrl = avatarHash
        ? `https://cdn.discordapp.com/avatars/${id}/${avatarHash}.${avatarHash.startsWith('a_') ? 'gif' : 'png'}?size=512`
        : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(id) >> 22n) % 6n)}.png`;
      const bannerUrl = bannerHash
        ? `https://cdn.discordapp.com/banners/${id}/${bannerHash}.${bannerHash.startsWith('a_') ? 'gif' : 'png'}?size=1024`
        : null;
      const accentColor =
        typeof u.accent_color === 'number'
          ? `#${u.accent_color.toString(16).padStart(6, '0')}`
          : typeof u.banner_color === 'string'
            ? u.banner_color
            : '#dc2626';
      const decData = u.avatar_decoration_data as { asset?: string } | null | undefined;
      const decorationUrl = decData?.asset
        ? `https://cdn.discordapp.com/avatar-decoration-presets/${decData.asset}.png?size=240&passthrough=true`
        : null;
      const flagsNum = typeof u.public_flags === 'number' ? u.public_flags : 0;
      const BADGE_DEFS: Array<[number, string]> = [
        [1 << 0, 'Discord Staff'],
        [1 << 1, 'Partner'],
        [1 << 2, 'HypeSquad Events'],
        [1 << 3, 'Bug Hunter Lv1'],
        [1 << 6, 'HypeSquad Bravery'],
        [1 << 7, 'HypeSquad Brilliance'],
        [1 << 8, 'HypeSquad Balance'],
        [1 << 9, 'Early Supporter'],
        [1 << 14, 'Bug Hunter Lv2'],
        [1 << 17, 'Verified Bot Dev'],
        [1 << 18, 'Certified Mod'],
        [1 << 22, 'Active Developer'],
      ];
      const badges = BADGE_DEFS.filter(([bit]) => (flagsNum & bit) !== 0).map(([, name]) => name);

      let bio = '';
      let premiumSince: string | null = null;
      let premiumGuildSince: string | null = null;
      if (isUserToken) {
        const profResp = await fetch(
          `https://discord.com/api/v10/users/${encodeURIComponent(rawUserId)}/profile?with_mutual_guilds=false`,
          { headers: { Authorization: authHeader } }
        ).catch(() => null);
        if (profResp?.ok) {
          const pj = (await profResp.json().catch(() => null)) as Record<string, unknown> | null;
          if (pj) {
            const pUser = pj.user as Record<string, unknown> | undefined;
            if (typeof pj.user_profile === 'object' && pj.user_profile && typeof (pj.user_profile as Record<string, unknown>).bio === 'string') {
              bio = String((pj.user_profile as Record<string, unknown>).bio).slice(0, 300);
            } else if (typeof pUser?.bio === 'string') {
              bio = pUser.bio.slice(0, 300);
            }
            if (typeof pj.premium_since === 'string') premiumSince = pj.premium_since;
            if (typeof pj.premium_guild_since === 'string') premiumGuildSince = pj.premium_guild_since;
          }
        }
      }

      res.json({
        ok: true,
        profile: {
          id,
          username: String(u.username || ''),
          globalName: typeof u.global_name === 'string' && u.global_name ? u.global_name : String(u.username || ''),
          bot: Boolean(u.bot),
          avatarUrl,
          bannerUrl,
          decorationUrl,
          accentColor,
          badges,
          publicFlags: flagsNum,
          bio,
          createdAt: createdAtIso,
          ageDays,
          premiumSince,
          premiumGuildSince,
        },
      });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to reach Discord API.' });
    }
  });

  // Real Nitro Subscription & Server Boost Level/Countdown Tracker
  app.post('/api/discord-tools/nitro-boost-status', requireAuth, async (req: AuthedRequest, res) => {
    const guildId = typeof req.body?.guildId === 'string' ? req.body.guildId.trim() : '';
    const botId = typeof req.body?.botId === 'string' ? req.body.botId.trim() : '';

    let userTokenRaw = '';
    let botTokenRaw = '';

    if (botId) {
      const bot = db.bots.find((b) => b.id === botId && b.userId === req.authUser!.id);
      if (bot?.encryptedToken) {
        botTokenRaw = decryptBotToken(bot.encryptedToken, TOKEN_SECRETS) || '';
      }
    }

    if (req.body?.savedTokenId || req.body?.token) {
      const resolved = await resolveDiscordServicesAuth({
        userId: req.authUser!.id,
        savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
        rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
        preferredType: 'auto',
        saveToken: false,
      });
      if (resolved.ok && resolved.rawToken) {
        if (resolved.tokenType === 'user') userTokenRaw = resolved.rawToken;
        else if (!botTokenRaw) botTokenRaw = resolved.rawToken;
      }
    }

    const computeNextMilestone = (sinceIso: string | null, milestonesMonths: number[]) => {
      if (!sinceIso) return null;
      const start = new Date(sinceIso).getTime();
      if (!Number.isFinite(start)) return null;
      const now = Date.now();
      for (const mo of milestonesMonths) {
        const dt = new Date(start);
        dt.setMonth(dt.getMonth() + mo);
        if (dt.getTime() > now) {
          const daysLeft = Math.max(0, Math.ceil((dt.getTime() - now) / 86400000));
          return { months: mo, targetDate: dt.toISOString(), daysLeft };
        }
      }
      return { months: milestonesMonths[milestonesMonths.length - 1], targetDate: null, daysLeft: 0 };
    };

    let nitro: {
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
    } | null = null;

    if (userTokenRaw) {
      try {
        const [meResp, subResp, slotResp] = await Promise.all([
          fetch('https://discord.com/api/v10/users/@me', { headers: { Authorization: userTokenRaw } }),
          fetch('https://discord.com/api/v10/users/@me/billing/subscriptions', { headers: { Authorization: userTokenRaw } }).catch(() => null),
          fetch('https://discord.com/api/v10/users/@me/guilds/premium/subscription-slots', { headers: { Authorization: userTokenRaw } }).catch(() => null),
        ]);
        if (meResp.ok) {
          const me = (await meResp.json()) as Record<string, unknown>;
          const pType = Number(me.premium_type || 0);
          const typeLabel = pType === 2 ? 'Nitro Boost' : pType === 3 ? 'Nitro Basic' : pType === 1 ? 'Nitro Classic' : 'No Active Nitro';

          let premiumSince: string | null = null;
          let currentPeriodEnd: string | null = null;
          if (subResp?.ok) {
            const subs = (await subResp.json().catch(() => [])) as Array<Record<string, unknown>>;
            const activeSub = subs.find((s) => Number(s.status) === 1 || Number(s.status) === 4) || subs[0];
            if (activeSub) {
              if (typeof activeSub.created_at === 'string') premiumSince = activeSub.created_at;
              if (typeof activeSub.current_period_end === 'string') currentPeriodEnd = activeSub.current_period_end;
            }
          }

          const profResp = await fetch(
            `https://discord.com/api/v10/users/${encodeURIComponent(String(me.id || '@me'))}/profile?with_mutual_guilds=false`,
            { headers: { Authorization: userTokenRaw } }
          ).catch(() => null);
          let slotGuildSince: string | null = null;
          if (profResp?.ok) {
            const pf = (await profResp.json().catch(() => null)) as Record<string, unknown> | null;
            if (pf) {
              if (typeof pf.premium_since === 'string') premiumSince = pf.premium_since;
              if (typeof pf.premium_guild_since === 'string') slotGuildSince = pf.premium_guild_since;
            }
          }

          const slotsRaw = slotResp?.ok ? ((await slotResp.json().catch(() => [])) as Array<Record<string, unknown>>) : [];
          const slots = slotsRaw.map((sl) => {
            const ps = (sl.premium_guild_subscription as Record<string, unknown> | null) || null;
            const cooldownEndsAt = typeof sl.cooldown_ends_at === 'string' ? sl.cooldown_ends_at : null;
            const cdMs = cooldownEndsAt ? new Date(cooldownEndsAt).getTime() - Date.now() : 0;
            const since = slotGuildSince;
            return {
              id: String(sl.id || ''),
              guildId: typeof ps?.guild_id === 'string' ? ps.guild_id : null,
              cooldownEndsAt,
              cooldownDaysLeft: cdMs > 0 ? Math.ceil(cdMs / 86400000) : 0,
              since,
              nextBoostBadge: computeNextMilestone(since, [1, 2, 3, 6, 9, 12, 15, 18, 24]),
            };
          });

          const monthsHeld = premiumSince
            ? Math.max(0, Math.floor((Date.now() - new Date(premiumSince).getTime()) / (86400000 * 30.44)))
            : 0;
          const renewMs = currentPeriodEnd ? new Date(currentPeriodEnd).getTime() - Date.now() : 0;

          nitro = {
            active: pType > 0,
            typeLabel,
            premiumSince,
            currentPeriodEnd,
            daysUntilRenewal: currentPeriodEnd ? Math.max(0, Math.ceil(renewMs / 86400000)) : null,
            badgeTierMonths: monthsHeld,
            nextBadge: computeNextMilestone(premiumSince, [1, 3, 6, 12, 24, 36, 60, 72]),
            boostSlotsTotal: slots.length,
            boostSlotsUsed: slots.filter((s) => Boolean(s.guildId)).length,
            slots,
          };
        }
      } catch {
        // non-fatal
      }
    }

    let serverBoost: {
      guildId: string;
      guildName: string;
      iconUrl: string | null;
      level: number;
      boostsCount: number;
      nextLevel: number | null;
      boostsNeededForNext: number;
      progressPercent: number;
    } | null = null;

    if (/^\d{17,20}$/.test(guildId)) {
      const authForGuild = botTokenRaw ? `Bot ${botTokenRaw}` : userTokenRaw;
      if (authForGuild) {
        try {
          const gResp = await fetch(`https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}?with_counts=true`, {
            headers: { Authorization: authForGuild },
          });
          if (gResp.ok) {
            const g = (await gResp.json()) as Record<string, unknown>;
            const level = Number(g.premium_tier || 0);
            const count = Number(g.premium_subscription_count || 0);
            const nextLevel = level >= 3 ? null : level + 1;
            const target = level === 0 ? 2 : level === 1 ? 7 : 14;
            const needed = level >= 3 ? 0 : Math.max(0, target - count);
            const progressPercent = level >= 3 ? 100 : Math.min(100, Math.round((count / target) * 100));
            const iconHash = typeof g.icon === 'string' ? g.icon : null;
            serverBoost = {
              guildId: String(g.id || guildId),
              guildName: String(g.name || 'Discord Server'),
              iconUrl: iconHash
                ? `https://cdn.discordapp.com/icons/${g.id}/${iconHash}.${iconHash.startsWith('a_') ? 'gif' : 'png'}?size=128`
                : null,
              level,
              boostsCount: count,
              nextLevel,
              boostsNeededForNext: needed,
              progressPercent,
            };
          }
        } catch {
          // non-fatal
        }
      }
    }

    if (!nitro && !serverBoost) {
      res.status(400).json({
        error: 'أضف آيدي السيرفر لفحص البوستات أو اختر توكن حساب شخصي لفحص النيترو وسلوتات البوست.',
      });
      return;
    }

    res.json({ ok: true, nitro, serverBoost });
  });

  app.post('/api/discord-tools/quests/stop', requireAuth, (req: AuthedRequest, res) => {
    const runId = typeof req.body?.runId === 'string' ? req.body.runId.trim() : '';
    if (!runId) {
      res.status(400).json({ error: 'runId is required' });
      return;
    }
    const run = stopQuestRunForUser(req.authUser!.id, runId);
    if (!run) {
      res.status(404).json({ error: 'Quest run not found.' });
      return;
    }
    res.json({ run });
  });

  // AI Programming Studio & Roblox Map/Luau Generator
  app.get('/api/ai/history', requireAuth, (req: AuthedRequest, res) => {
    const items = db.codeGenerations
      .filter((g) => g.userId === req.authUser!.id)
      .slice(0, 30);
    res.json({ items });
  });

  app.post('/api/ai/codegen', requireAuth, async (req: AuthedRequest, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 4000) : '';
    const language =
      typeof req.body?.language === 'string' && req.body.language.trim()
        ? req.body.language.trim().slice(0, 60)
        : 'TypeScript';
    const validModes = new Set(['build', 'debug', 'refactor', 'explain']);
    const mode = (validModes.has(req.body?.mode) ? req.body.mode : 'build') as
      | 'build'
      | 'debug'
      | 'refactor'
      | 'explain';
    const existingCode =
      typeof req.body?.existingCode === 'string' ? req.body.existingCode.slice(0, 12000) : undefined;

    if (prompt.length < 4) {
      res.status(400).json({ error: 'اكتب وصفاً أو طلباً برمجياً واضحاً (4 أحرف على الأقل).' });
      return;
    }

    try {
      const output = await generateProgrammingCode({
        prompt,
        language,
        mode,
        existingCode,
      });

      const record: CodeGenerationRecord = {
        id: `ai_${crypto.randomBytes(5).toString('hex')}`,
        userId: req.authUser!.id,
        studio: 'general',
        prompt,
        language,
        title: output.title,
        summary: output.summary,
        files: output.files,
        setupSteps: output.setupSteps,
        createdAt: new Date().toISOString(),
      };

      db.codeGenerations.unshift(record);
      const userGenerations = db.codeGenerations.filter((g) => g.userId === req.authUser!.id);
      if (userGenerations.length > 30) {
        const dropIds = new Set(userGenerations.slice(30).map((g) => g.id));
        db.codeGenerations = db.codeGenerations.filter((g) => !dropIds.has(g.id));
      }
      saveDb();
      res.status(201).json({ record });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Code generation failed.';
      const status = msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/ai/roblox', requireAuth, async (req: AuthedRequest, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 4000) : '';
    const genre =
      typeof req.body?.genre === 'string' && req.body.genre.trim()
        ? req.body.genre.trim().slice(0, 80)
        : 'Obby & Adventure Map';
    const includeDataStore = req.body?.includeDataStore !== false;
    const includeUi = req.body?.includeUi !== false;
    const includeMapBuilder = req.body?.includeMapBuilder !== false;

    if (prompt.length < 4) {
      res.status(400).json({ error: 'اكتب وصف ماب روبلوكس أو السكربت المطلوب (4 أحرف على الأقل).' });
      return;
    }

    try {
      const output = await generateRobloxMapAndScripts({
        prompt,
        genre,
        includeDataStore,
        includeUi,
        includeMapBuilder,
      });

      const record: CodeGenerationRecord = {
        id: `rbx_${crypto.randomBytes(5).toString('hex')}`,
        userId: req.authUser!.id,
        studio: 'roblox',
        prompt,
        language: `Roblox Luau (${genre})`,
        title: output.title,
        summary: output.summary,
        files: output.files,
        setupSteps: output.setupSteps,
        createdAt: new Date().toISOString(),
      };

      db.codeGenerations.unshift(record);
      const userGenerations = db.codeGenerations.filter((g) => g.userId === req.authUser!.id);
      if (userGenerations.length > 30) {
        const dropIds = new Set(userGenerations.slice(30).map((g) => g.id));
        db.codeGenerations = db.codeGenerations.filter((g) => !dropIds.has(g.id));
      }
      saveDb();
      res.status(201).json({ record });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Roblox script generation failed.';
      const status = msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.delete('/api/ai/history/:id', requireAuth, (req: AuthedRequest, res) => {
    const idx = db.codeGenerations.findIndex(
      (g) => g.id === req.params.id && g.userId === req.authUser!.id
    );
    if (idx === -1) {
      res.status(404).json({ error: 'History item not found.' });
      return;
    }
    db.codeGenerations.splice(idx, 1);
    saveDb();
    res.json({ ok: true });
  });

  // AEGIS Database (Managed Cloud KV / JSON Databases + live REST API)
  app.get('/api/databases', requireAuth, (req: AuthedRequest, res) => {
    const list = db.databases.filter((d) => d.userId === req.authUser!.id).map(sanitizeDatabase);
    res.json({ databases: list });
  });

  app.post('/api/databases', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const membership = await checkUserHasUnlimitedMembershipRole(user);
    if (!membership.allowed) {
      res.status(403).json({
        error: 'قواعد البيانات والخدمات مفتوحة فقط لأصحاب رتب العضوية المعتمدة (Diamond / Gold / Regular) في سيرفر ايجيس.',
        code: 'MEMBERSHIP_ROLE_REQUIRED',
        requiredRoleIds: [...UNLIMITED_ACCESS_ROLE_IDS],
      });
      return;
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 40) : '';
    const engine = req.body?.engine === 'kv-store' ? 'kv-store' : 'json-doc';
    const region = typeof req.body?.region === 'string' && REGIONS.some((r) => r.id === req.body.region) ? req.body.region : user.preferredRegion;
    if (name.length < 2) {
      res.status(400).json({ error: 'Database name must be at least 2 characters.' });
      return;
    }
    const plainApiKey = `aegisdb_${crypto.randomBytes(16).toString('hex')}`;
    const apiKeyHash = crypto.createHash('sha256').update(plainApiKey).digest('hex');
    const database: StoredDatabase = {
      id: `db_${crypto.randomBytes(5).toString('hex')}`,
      userId: user.id,
      name,
      engine,
      region,
      apiKeyMasked: maskToken(plainApiKey),
      apiKeyHash,
      records: [
        {
          id: `rec_${crypto.randomBytes(4).toString('hex')}`,
          key: 'welcome',
          value: { message: 'Connected to ايجيس Database', region },
          updatedAt: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
    };
    db.databases.unshift(database);
    saveDb();
    res.status(201).json({ database: sanitizeDatabase(database), plainApiKey });
  });

  app.post('/api/databases/:id/records', requireAuth, (req: AuthedRequest, res) => {
    const database = db.databases.find((d) => d.id === req.params.id && d.userId === req.authUser!.id);
    if (!database) {
      res.status(404).json({ error: 'Database not found' });
      return;
    }
    const key = typeof req.body?.key === 'string' ? req.body.key.trim().slice(0, 80) : '';
    if (!key) {
      res.status(400).json({ error: 'Record key is required.' });
      return;
    }
    const value = req.body?.value !== undefined ? req.body.value : null;
    const now = new Date().toISOString();
    const existing = database.records.find((r) => r.key === key);
    if (existing) {
      existing.value = value;
      existing.updatedAt = now;
    } else {
      database.records.unshift({
        id: `rec_${crypto.randomBytes(4).toString('hex')}`,
        key,
        value,
        updatedAt: now,
      });
    }
    saveDb();
    res.json({ database: sanitizeDatabase(database) });
  });

  app.delete('/api/databases/:id/records/:recordId', requireAuth, (req: AuthedRequest, res) => {
    const database = db.databases.find((d) => d.id === req.params.id && d.userId === req.authUser!.id);
    if (!database) {
      res.status(404).json({ error: 'Database not found' });
      return;
    }
    database.records = database.records.filter((r) => r.id !== req.params.recordId);
    saveDb();
    res.json({ database: sanitizeDatabase(database) });
  });

  app.delete('/api/databases/:id', requireAuth, (req: AuthedRequest, res) => {
    const idx = db.databases.findIndex((d) => d.id === req.params.id && d.userId === req.authUser!.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Database not found' });
      return;
    }
    db.databases.splice(idx, 1);
    saveDb();
    res.json({ ok: true });
  });

  // Live Scoped Database REST API (accessible by user bots & sites via x-db-key header)
  app.all('/api/db-public/:id/records', (req, res) => {
    const keyHeader = typeof req.headers['x-db-key'] === 'string' ? req.headers['x-db-key'].trim() : '';
    const database = db.databases.find((d) => d.id === req.params.id);
    if (!database || !keyHeader) {
      res.status(401).json({ error: 'Missing database or x-db-key header' });
      return;
    }
    const incomingHash = Buffer.from(crypto.createHash('sha256').update(keyHeader).digest('hex'));
    const storedHash = Buffer.from(database.apiKeyHash);
    if (incomingHash.length !== storedHash.length || !crypto.timingSafeEqual(incomingHash, storedHash)) {
      res.status(403).json({ error: 'Invalid database API key' });
      return;
    }
    if (req.method === 'GET') {
      res.json({ database: database.name, records: database.records });
      return;
    }
    if (req.method === 'POST') {
      const k = typeof req.body?.key === 'string' ? req.body.key.trim().slice(0, 80) : '';
      if (!k) {
        res.status(400).json({ error: 'Body requires key' });
        return;
      }
      const now = new Date().toISOString();
      const existing = database.records.find((r) => r.key === k);
      if (existing) {
        existing.value = req.body?.value ?? null;
        existing.updatedAt = now;
      } else {
        database.records.unshift({ id: `rec_${crypto.randomBytes(4).toString('hex')}`, key: k, value: req.body?.value ?? null, updatedAt: now });
      }
      saveDb();
      res.json({ ok: true, records: database.records });
      return;
    }
    res.status(405).json({ error: 'Method not allowed' });
  });

  // AEGIS Store (Digital scripts, bot packs, landing templates) + Approval Requests + Private Messages
  app.get('/api/store', (req, res) => {
    let userPurchases: StorePurchase[] = [];
    let userRequests: StorePurchaseRequest[] = [];
    let unreadMessagesCount = 0;
    const caller = resolveOptionalAuthUser(req);
    if (caller) {
      userPurchases = db.purchases.filter((p) => p.userId === caller.id);
      userRequests = db.storeRequests
        .filter((r) => r.userId === caller.id)
        .map(({ clientIp: _hidden, ...rest }) => rest);
      unreadMessagesCount = db.privateMessages.filter((m) => m.userId === caller.id && !m.read).length;
    }
    res.json({
      items: STORE_ITEMS,
      purchases: userPurchases,
      requests: userRequests,
      unreadMessagesCount,
    });
  });

  app.post('/api/store/purchase', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId : '';
    const buyerNote = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : '';
    const item = STORE_ITEMS.find((i) => i.id === itemId);
    if (!item) {
      res.status(404).json({ error: 'Store item not found' });
      return;
    }
    const existing = db.purchases.find((p) => p.userId === user.id && p.itemId === item.id);
    if (existing) {
      res.json({ purchase: existing, balance: user.balance, item });
      return;
    }

    const now = new Date().toISOString();

    // Owner purchases fulfill immediately; members submit a purchase approval request
    if (user.role === 'owner') {
      if (item.price > user.balance) {
        res.status(402).json({ error: 'Insufficient wallet balance.' });
        return;
      }
      if (item.price > 0) {
        user.balance = Number((user.balance - item.price).toFixed(2));
        db.transactions.unshift({
          id: `tx_${crypto.randomBytes(6).toString('hex')}`,
          userId: user.id,
          type: 'purchase',
          method: 'AEGIS Store',
          descriptionAr: `شراء من المتجر: ${item.nameAr}`,
          descriptionEn: `Store purchase: ${item.nameEn}`,
          amount: -item.price,
          createdAt: now,
        });
      }
      const purchase: StorePurchase = {
        id: `pur_${crypto.randomBytes(5).toString('hex')}`,
        userId: user.id,
        itemId: item.id,
        itemName: item.nameEn,
        pricePaid: item.price,
        licenseKey: `AEGIS-${crypto.randomBytes(3).toString('hex').toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        createdAt: now,
      };
      db.purchases.unshift(purchase);
      saveDb();
      res.status(201).json({ purchase, balance: user.balance, item });
      return;
    }

    const existingPending = db.storeRequests.find(
      (r) => r.userId === user.id && r.itemId === item.id && r.status === 'pending'
    );
    if (existingPending) {
      res.status(409).json({ error: 'لديك طلب شراء قيد المراجعة لهذا المنتج بالفعل.' });
      return;
    }

    if (item.price > user.balance) {
      res.status(402).json({ error: 'رصيدك غير كافٍ لإرسال طلب الشراء هذا.' });
      return;
    }

    if (item.price > 0) {
      user.balance = Number((user.balance - item.price).toFixed(2));
      db.transactions.unshift({
        id: `tx_${crypto.randomBytes(6).toString('hex')}`,
        userId: user.id,
        type: 'purchase',
        method: 'AEGIS Store (Pending)',
        descriptionAr: `حجز مبلغ طلب شراء: ${item.nameAr}`,
        descriptionEn: `Reserved for store order: ${item.nameEn}`,
        amount: -item.price,
        createdAt: now,
      });
    }

    const reqClientIp = getClientIp(req);
    const reqEntry: StorePurchaseRequest = {
      id: `ord_${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      userDiscordId: user.discordId,
      itemId: item.id,
      itemNameAr: item.nameAr,
      itemNameEn: item.nameEn,
      price: item.price,
      note: buyerNote || undefined,
      clientIp: reqClientIp,
      status: 'pending',
      createdAt: now,
    };
    db.storeRequests.unshift(reqEntry);
    saveDb();

    // Best-effort owner webhook notification
    void fetch(TOPUP_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        embeds: [
          {
            title: '🛒 طلب شراء جديد بانتظار موافقة الأونر — AEGIS Store',
            color: 0xdc2626,
            fields: [
              { name: '👤 المشتري', value: `${user.name} (${user.discordId ? `<@${user.discordId}>` : user.email})`, inline: true },
              { name: '📦 المنتج', value: item.nameAr, inline: true },
              { name: '💰 السعر', value: `${item.price.toFixed(2)} AGC`, inline: true },
              { name: '🌐 IP الطلب', value: `\`${reqClientIp}\``, inline: true },
              ...(buyerNote ? [{ name: '📝 ملاحظة المشتري', value: buyerNote, inline: false }] : []),
            ],
            footer: { text: `Order ID: ${reqEntry.id}` },
            timestamp: now,
          },
        ],
      }),
      signal: AbortSignal.timeout(5000),
    }).catch(() => undefined);

    const { clientIp: _hiddenOrderIp, ...publicReqEntry } = reqEntry;
    res.status(202).json({
      pendingApproval: true,
      request: publicReqEntry,
      balance: user.balance,
      item,
      message: 'تم إرسال طلب الشراء إلى الأونر وبانتظار الموافقة أو الرفض.',
    });
  });

  app.get('/api/messages', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const messages = db.privateMessages.filter((m) => m.userId === uid);
    const unreadCount = messages.filter((m) => !m.read).length;
    res.json({ messages, unreadCount });
  });

  app.post('/api/messages/read', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const msgId = typeof req.body?.messageId === 'string' ? req.body.messageId.trim() : '';
    let updated = 0;
    for (const m of db.privateMessages) {
      if (m.userId === uid && !m.read && (!msgId || m.id === msgId)) {
        m.read = true;
        updated += 1;
      }
    }
    if (updated > 0) saveDb();
    res.json({ ok: true, updated });
  });

  app.post('/api/store/install', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId : '';
    const serviceId = typeof req.body?.serviceId === 'string' ? req.body.serviceId : '';
    const item = STORE_ITEMS.find((i) => i.id === itemId);
    const service = db.services.find((s) => s.id === serviceId && s.userId === user.id);
    if (!item || !service) {
      res.status(404).json({ error: 'Item or target server not found' });
      return;
    }
    const owns = db.purchases.some((p) => p.userId === user.id && p.itemId === item.id);
    if (!owns) {
      res.status(403).json({ error: 'بانتظار موافقة الأونر وإكمال الشراء أولاً.' });
      return;
    }
    ensureSiteScaffold(service);
    writeSiteFile(service.id, item.fileName, item.starterHtmlOrCode);
    service.logs.push(`[${new Date().toISOString().slice(11, 19)}] [Store] Installed "${item.fileName}" from ${item.nameEn}`);
    saveDb();
    res.json({ ok: true, liveUrl: `/sites/${service.id}/` });
  });

  // IRaQ X (URL Shortener & Code Pastebin)
  app.get('/api/x', requireAuth, (req: AuthedRequest, res) => {
    const list = db.links.filter((l) => l.userId === req.authUser!.id);
    res.json({ items: list });
  });

  app.post('/api/x', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const kind = req.body?.kind === 'paste' ? 'paste' : 'link';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 80) : '';
    const rawSlug = typeof req.body?.slug === 'string' ? req.body.slug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '') : '';
    const slug = rawSlug.length >= 2 ? rawSlug.slice(0, 32) : crypto.randomBytes(3).toString('hex');

    if (db.links.some((l) => l.slug === slug)) {
      res.status(409).json({ error: `Slug "${slug}" is already taken.` });
      return;
    }

    if (kind === 'link') {
      const targetUrl = typeof req.body?.targetUrl === 'string' ? req.body.targetUrl.trim() : '';
      let parsed: URL;
      try {
        parsed = new URL(targetUrl);
      } catch {
        res.status(400).json({ error: 'Please enter a valid http/https URL.' });
        return;
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        res.status(400).json({ error: 'Only http:// and https:// URLs are allowed.' });
        return;
      }
      const item: ShortLinkOrPaste = {
        id: `x_${crypto.randomBytes(5).toString('hex')}`,
        userId: user.id,
        kind: 'link',
        slug,
        title: title || parsed.hostname,
        targetUrl: parsed.toString(),
        clicks: 0,
        createdAt: new Date().toISOString(),
      };
      db.links.unshift(item);
      saveDb();
      res.status(201).json({ item });
      return;
    }

    const content = typeof req.body?.content === 'string' ? req.body.content : '';
    const language = typeof req.body?.language === 'string' ? req.body.language.slice(0, 24) : 'text';
    if (!content.trim() || content.length > 100_000) {
      res.status(400).json({ error: 'Paste content must be between 1 and 100,000 characters.' });
      return;
    }
    const item: ShortLinkOrPaste = {
      id: `p_${crypto.randomBytes(5).toString('hex')}`,
      userId: user.id,
      kind: 'paste',
      slug,
      title: title || `Paste #${slug}`,
      content,
      language,
      clicks: 0,
      createdAt: new Date().toISOString(),
    };
    db.links.unshift(item);
    saveDb();
    res.status(201).json({ item });
  });

  app.delete('/api/x/:id', requireAuth, (req: AuthedRequest, res) => {
    const idx = db.links.findIndex((l) => l.id === req.params.id && l.userId === req.authUser!.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }
    db.links.splice(idx, 1);
    saveDb();
    res.json({ ok: true });
  });

  // Public Short Link Redirect
  app.get('/x/:slug', (req, res) => {
    const item = db.links.find((l) => l.kind === 'link' && l.slug === req.params.slug);
    if (!item || !item.targetUrl) {
      res.status(404).send('Short link not found');
      return;
    }
    item.clicks += 1;
    saveDb();
    res.redirect(302, item.targetUrl);
  });

  // Public Code Paste Viewer
  app.get('/p/:slug', (req, res) => {
    const item = db.links.find((l) => l.kind === 'paste' && l.slug === req.params.slug);
    if (!item) {
      res.status(404).send('Paste not found');
      return;
    }
    item.clicks += 1;
    saveDb();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(item.title)} · AEGIS X</title></head>
<body style="margin:0;background:#0b0608;color:#f5ecee;font-family:sans-serif;padding:24px;">
  <div style="max-width:900px;margin:0 auto;background:#190d12;border:1px solid #341922;border-radius:12px;padding:24px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;border-bottom:1px solid #341922;padding-bottom:12px;">
      <strong>${escapeHtml(item.title)}</strong>
      <span style="font-size:12px;color:#b89ca4;font-family:monospace;">${escapeHtml(item.language || 'text')} · ${item.clicks} views</span>
    </div>
    <pre style="margin:0;overflow:auto;background:#12080c;padding:16px;border-radius:8px;font-family:monospace;font-size:13px;line-height:1.5;color:#f1d7dc;">${escapeHtml(item.content || '')}</pre>
  </div>
</body></html>`);
  });

  // AEGIS CV (Developer Resume & Public Portfolio Builder)
  app.get('/api/cv', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    let cv = db.cvs.find((c) => c.userId === user.id);
    if (!cv) {
      const baseSlug = (user.name.toLowerCase().replace(/[^a-z0-9]/g, '') || user.id.slice(4, 10)).slice(0, 24);
      cv = {
        userId: user.id,
        slug: baseSlug,
        fullName: user.name,
        headline: 'Full-Stack Developer & Discord Bot Architect',
        location: 'Baghdad, Iraq',
        bio: 'Building resilient cloud infrastructure, automated bots, and fast web apps on ايجيس.',
        skills: ['TypeScript', 'Node.js', 'Discord.js', 'React', 'Linux VPS'],
        emailPublic: user.email,
        githubUrl: '',
        discordTag: user.discordId ? `Discord ID: ${user.discordId}` : '',
        projects: [
          { name: 'ايجيس Deployment', url: '/', summary: 'Managed cloud services and automation suite.' },
        ],
        updatedAt: new Date().toISOString(),
      };
    }
    res.json({ cv });
  });

  app.put('/api/cv', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const rawSlug = typeof req.body?.slug === 'string' ? req.body.slug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '') : '';
    const slug = rawSlug.length >= 2 ? rawSlug.slice(0, 32) : user.id.slice(4, 12);
    if (db.cvs.some((c) => c.slug === slug && c.userId !== user.id)) {
      res.status(409).json({ error: `Handle "${slug}" is already claimed.` });
      return;
    }

    const skills = Array.isArray(req.body?.skills)
      ? req.body.skills.filter((s: unknown): s is string => typeof s === 'string').map((s: string) => s.trim().slice(0, 30)).filter(Boolean).slice(0, 20)
      : [];

    const projects = Array.isArray(req.body?.projects)
      ? req.body.projects
          .filter((p: unknown): p is { name: string; url: string; summary: string } => Boolean(p && typeof p === 'object'))
          .slice(0, 10)
          .map((p: { name?: unknown; url?: unknown; summary?: unknown }) => ({
            name: typeof p.name === 'string' ? p.name.trim().slice(0, 60) : 'Project',
            url: typeof p.url === 'string' ? p.url.trim().slice(0, 200) : '',
            summary: typeof p.summary === 'string' ? p.summary.trim().slice(0, 240) : '',
          }))
      : [];

    const updated: DeveloperCV = {
      userId: user.id,
      slug,
      fullName: typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 80) : user.name,
      headline: typeof req.body?.headline === 'string' ? req.body.headline.trim().slice(0, 120) : '',
      location: typeof req.body?.location === 'string' ? req.body.location.trim().slice(0, 60) : '',
      bio: typeof req.body?.bio === 'string' ? req.body.bio.trim().slice(0, 1000) : '',
      skills,
      emailPublic: typeof req.body?.emailPublic === 'string' ? req.body.emailPublic.trim().slice(0, 120) : '',
      githubUrl: typeof req.body?.githubUrl === 'string' ? req.body.githubUrl.trim().slice(0, 200) : '',
      discordTag: typeof req.body?.discordTag === 'string' ? req.body.discordTag.trim().slice(0, 80) : '',
      projects,
      updatedAt: new Date().toISOString(),
    };

    const idx = db.cvs.findIndex((c) => c.userId === user.id);
    if (idx === -1) db.cvs.unshift(updated);
    else db.cvs[idx] = updated;
    saveDb();
    res.json({ cv: updated });
  });

  app.get('/cv/:slug', (req, res) => {
    const cv = db.cvs.find((c) => c.slug === req.params.slug.toLowerCase());
    if (!cv) {
      res.status(404).send('CV profile not found');
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(cv.fullName)} · AEGIS CV</title></head>
<body style="margin:0;background:#0b0608;color:#f5ecee;font-family:system-ui,sans-serif;padding:32px 18px;">
  <main style="max-width:780px;margin:0 auto;background:#190d12;border:1px solid #341922;border-radius:16px;padding:32px;">
    <h1 style="margin:0 0 6px;font-size:28px;">${escapeHtml(cv.fullName)}</h1>
    <div style="color:#ef4444;font-weight:600;margin-bottom:8px;">${escapeHtml(cv.headline)}</div>
    <div style="color:#b89ca4;font-size:13px;margin-bottom:20px;">${escapeHtml(cv.location)}${cv.emailPublic ? ' · ' + escapeHtml(cv.emailPublic) : ''}${cv.discordTag ? ' · ' + escapeHtml(cv.discordTag) : ''}</div>
    <p style="line-height:1.7;color:#f1d7dc;">${escapeHtml(cv.bio)}</p>
    <h2 style="font-size:15px;margin-top:24px;border-top:1px solid #341922;padding-top:18px;">Skills</h2>
    <div style="color:#b89ca4;font-size:14px;">${cv.skills.map(escapeHtml).join(' · ')}</div>
    <h2 style="font-size:15px;margin-top:24px;border-top:1px solid #341922;padding-top:18px;">Projects</h2>
    <div>${cv.projects.map((p) => `<div style="margin-bottom:12px;"><strong>${escapeHtml(p.name)}</strong><div style="font-size:13px;color:#b89ca4;">${escapeHtml(p.summary)}</div></div>`).join('')}</div>
  </main>
</body></html>`);
  });

  // Real Live Hosted Sites Static Serving (/sites/:id/)
  app.use('/sites/:id', (req, res, next) => {
    const service = db.services.find((s) => s.id === req.params.id);
    if (!service) {
      res.status(404).send('Hosted instance not found on ايجيس.');
      return;
    }
    if (service.status === 'stopped') {
      res.status(503).send('This AEGIS Host instance is currently stopped. Start it from your Account dashboard.');
      return;
    }
    ensureSiteScaffold(service);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    express.static(getServiceDir(service.id), { index: 'index.html' })(req, res, next);
  });

  // Extended Discord & Utility Tools + Backup Export/Import
  app.get('/api/backup/export', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const userBotsRaw = db.bots.filter((b) => b.userId === uid);
    const bots = userBotsRaw.map(sanitizeBot);
    const botEncryptedTokens: Record<string, string> = {};
    for (const bot of userBotsRaw) {
      if (bot.encryptedToken && isDecryptableEncryptedToken(bot.encryptedToken)) {
        botEncryptedTokens[bot.id] = bot.encryptedToken;
      }
    }
    const userTokensRaw = db.savedTokens.filter((t) => t.userId === uid);
    const encryptedTokensVault = userTokensRaw
      .filter((t) => isDecryptableEncryptedToken(t.encryptedToken))
      .map((t) => ({
        id: t.id,
        label: t.label,
        tokenType: t.tokenType,
        discordId: t.discordId,
        username: t.username,
        globalName: t.globalName,
        avatarUrl: t.avatarUrl,
        tokenMasked: t.tokenMasked,
        source: t.source,
        linkedBotId: t.linkedBotId,
        encryptedToken: t.encryptedToken,
        createdAt: t.createdAt,
        lastUsedAt: t.lastUsedAt,
      }));
    const services = db.services.filter((s) => s.userId === uid);
    const snapshot = req.authUser!.lastWorkspaceState || null;
    res.json({
      version: 2,
      exportedAt: new Date().toISOString(),
      user: sanitizeUser(req.authUser!),
      workspaceState: snapshot,
      bots,
      services,
      deletedBotIds: db.deletedBotIds,
      deletedTokenIds: db.deletedTokenIds,
      botEncryptedTokens,
      encryptedTokensVault,
      savedTokensMeta: userTokensRaw.map(sanitizeSavedToken),
    });
  });

  app.post('/api/backup/import', requireAuth, async (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const payload = req.body;
    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ error: 'Invalid backup JSON payload.' });
      return;
    }
    const deletedSet = new Set(db.deletedBotIds);
    const deletedTokenSet = new Set(db.deletedTokenIds);
    const skippedDeletedIds: string[] = [];
    let restoredBotsCount = 0;
    let restoredTokensCount = 0;
    let reconnectedBotsCount = 0;

    // 1. Restore AES-256-GCM encrypted bot & account tokens into db.savedTokens (skipping permanently deleted token IDs)
    if (Array.isArray(payload.encryptedTokensVault)) {
      const nowIso = new Date().toISOString();
      for (const item of payload.encryptedTokensVault.slice(0, 60)) {
        if (!item || typeof item !== 'object') continue;
        const rawId = typeof item.id === 'string' && /^[a-zA-Z0-9_-]{3,80}$/.test(item.id) ? item.id : '';
        if (rawId && deletedTokenSet.has(rawId)) continue;
        if (!isDecryptableEncryptedToken(item.encryptedToken)) continue;
        const decrypted = decryptBotToken(item.encryptedToken, TOKEN_SECRETS);
        if (!decrypted) continue;
        const tokenType: 'bot' | 'user' = item.tokenType === 'user' ? 'user' : 'bot';
        const discordId = typeof item.discordId === 'string' ? item.discordId.slice(0, 64) : '';
        const username = typeof item.username === 'string' ? item.username.slice(0, 80) : 'Discord Account';
        const label = typeof item.label === 'string' && item.label.trim() ? item.label.trim().slice(0, 60) : username;
        const linkedBotId =
          typeof item.linkedBotId === 'string' && item.linkedBotId.trim() && !deletedSet.has(item.linkedBotId.trim())
            ? item.linkedBotId.trim().slice(0, 80)
            : undefined;
        const source: 'vault' | 'bot-maker' = item.source === 'bot-maker' ? 'bot-maker' : 'vault';

        const existingTok = db.savedTokens.find(
          (t) =>
            t.userId === uid &&
            ((rawId && t.id === rawId) ||
              (discordId && t.discordId === discordId && t.tokenType === tokenType) ||
              (linkedBotId && t.linkedBotId === linkedBotId))
        );
        if (existingTok) {
          if (!isDecryptableEncryptedToken(existingTok.encryptedToken)) {
            existingTok.encryptedToken = item.encryptedToken;
            existingTok.tokenMasked = maskToken(decrypted);
            restoredTokensCount += 1;
          }
          if (!existingTok.linkedBotId && linkedBotId) existingTok.linkedBotId = linkedBotId;
          if (!existingTok.avatarUrl && typeof item.avatarUrl === 'string') existingTok.avatarUrl = item.avatarUrl.slice(0, 300);
          continue;
        }
        const safeTokId =
          rawId && !db.savedTokens.some((t) => t.id === rawId)
            ? rawId
            : `tok_${crypto.randomBytes(6).toString('hex')}`;
        db.savedTokens.unshift({
          id: safeTokId,
          userId: uid,
          label,
          tokenType,
          discordId,
          username,
          globalName: typeof item.globalName === 'string' ? item.globalName.slice(0, 80) : undefined,
          avatarUrl: typeof item.avatarUrl === 'string' ? item.avatarUrl.slice(0, 300) : undefined,
          tokenMasked: maskToken(decrypted),
          encryptedToken: item.encryptedToken,
          source,
          linkedBotId,
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : nowIso,
          lastUsedAt: typeof item.lastUsedAt === 'string' ? item.lastUsedAt : nowIso,
        });
        restoredTokensCount += 1;
      }
    }

    const incomingBotEncTokens =
      payload.botEncryptedTokens && typeof payload.botEncryptedTokens === 'object' && !Array.isArray(payload.botEncryptedTokens)
        ? (payload.botEncryptedTokens as Record<string, unknown>)
        : {};

    const resolveRestoredBotEncryptedToken = (botId: string, discordBotId?: string): string | undefined => {
      const fromMap = incomingBotEncTokens[botId];
      if (isDecryptableEncryptedToken(fromMap)) return fromMap.trim();
      const matched = db.savedTokens.find(
        (t) =>
          t.userId === uid &&
          t.tokenType === 'bot' &&
          !deletedTokenSet.has(t.id) &&
          ((t.linkedBotId && t.linkedBotId === botId) || (discordBotId && t.discordId === discordBotId))
      );
      if (matched && isDecryptableEncryptedToken(matched.encryptedToken)) {
        return matched.encryptedToken;
      }
      return undefined;
    };

    if (Array.isArray(payload.bots)) {
      for (const item of payload.bots.slice(0, 40)) {
        if (!item || typeof item !== 'object' || typeof item.id !== 'string') continue;
        if (deletedSet.has(item.id)) {
          skippedDeletedIds.push(item.id);
          continue;
        }
        const existing = db.bots.find((b) => b.id === item.id && b.userId === uid);
        if (existing) {
          if (typeof item.prefix === 'string') existing.prefix = item.prefix.slice(0, 4);
          if (typeof item.activityText === 'string') existing.activityText = item.activityText.slice(0, 60);
          if (Array.isArray(item.modulesEnabled)) existing.modulesEnabled = item.modulesEnabled;
          if (Array.isArray(item.customCommands)) existing.customCommands = item.customCommands;
          if (item.ticketConfig && typeof item.ticketConfig === 'object') existing.ticketConfig = item.ticketConfig;
          if (item.systemConfig && typeof item.systemConfig === 'object') existing.systemConfig = item.systemConfig;
          if (item.aiConfig && typeof item.aiConfig === 'object') existing.aiConfig = item.aiConfig;
          if (item.questConfig && typeof item.questConfig === 'object') existing.questConfig = item.questConfig;
          if (item.autoLineConfig && typeof item.autoLineConfig === 'object') existing.autoLineConfig = item.autoLineConfig;
          if (item.bankConfig && typeof item.bankConfig === 'object') {
            existing.bankConfig = { ...(existing.bankConfig || {}), ...item.bankConfig, accounts: existing.bankConfig?.accounts || {} };
          }
          if (item.streakConfig && typeof item.streakConfig === 'object') {
            existing.streakConfig = { ...(existing.streakConfig || {}), ...item.streakConfig, accounts: existing.streakConfig?.accounts || {} };
          }
          if (item.avatarConfig && typeof item.avatarConfig === 'object') {
            existing.avatarConfig = { ...(existing.avatarConfig || {}), ...item.avatarConfig };
          }
          if (Array.isArray(item.commandShortcuts)) existing.commandShortcuts = item.commandShortcuts;
          if (Array.isArray(item.gamesNoPrefixChannels)) {
            existing.gamesNoPrefixChannels = item.gamesNoPrefixChannels.filter(
              (c: unknown): c is string => typeof c === 'string' && c.length > 0
            );
          }
          if (item.voiceState && typeof item.voiceState === 'object') {
            const vs = item.voiceState as Record<string, unknown>;
            if (typeof vs.channelId === 'string' && vs.channelId.trim()) {
              existing.voiceState = {
                ...(existing.voiceState || { connected: false, selfMute: false, selfDeaf: false, stay247: false }),
                connected: false,
                guildId: typeof vs.guildId === 'string' ? vs.guildId.slice(0, 60) : existing.voiceState?.guildId,
                guildName: typeof vs.guildName === 'string' ? vs.guildName.slice(0, 80) : existing.voiceState?.guildName,
                channelId: vs.channelId.slice(0, 60),
                channelName: typeof vs.channelName === 'string' ? vs.channelName.slice(0, 80) : existing.voiceState?.channelName,
                stay247: Boolean(vs.stay247),
              };
            }
          }
          if (item.movieState && typeof item.movieState === 'object') {
            const ms = item.movieState as Record<string, unknown>;
            ensureBotStatefulDefaults(existing);
            if (existing.movieState) {
              if (typeof ms.guildId === 'string') existing.movieState.guildId = ms.guildId.slice(0, 60);
              if (typeof ms.voiceChannelId === 'string') existing.movieState.voiceChannelId = ms.voiceChannelId.slice(0, 60);
              if (typeof ms.textChannelId === 'string') existing.movieState.textChannelId = ms.textChannelId.slice(0, 60);
            }
          }
          if (!existing.encryptedToken && existing.platform === 'discord') {
            const restoredEnc = resolveRestoredBotEncryptedToken(existing.id, existing.botId || (typeof item.botId === 'string' ? item.botId : undefined));
            const rawDec = restoredEnc ? decryptBotToken(restoredEnc, TOKEN_SECRETS) : null;
            if (restoredEnc && rawDec) {
              existing.encryptedToken = restoredEnc;
              existing.tokenMasked = maskToken(rawDec);
              existing.connectionMode = 'live';
              existing.status = 'running';
              existing.logs.push(`[${new Date().toISOString().slice(11, 19)}] [CloudSync] Re-linked encrypted bot token permanently & reconnecting live.`);
              void startBotRunner(existing, TOKEN_SECRETS, saveDb);
              reconnectedBotsCount += 1;
            }
          } else if (existing.encryptedToken && existing.status === 'running' && !isBotRunnerActive(existing.id)) {
            void startBotRunner(existing, TOKEN_SECRETS, saveDb);
            reconnectedBotsCount += 1;
          }
          restoredBotsCount += 1;
        } else if (typeof item.templateId === 'string' && typeof item.name === 'string') {
          const backupMembership = await checkUserHasUnlimitedMembershipRole(req.authUser!);
          if (!backupMembership.allowed) {
            continue;
          }
          const tpl = BOT_TEMPLATES.find((t) => t.id === item.templateId);
          if (tpl && (!tpl.ownerOnly || req.authUser!.role === 'owner')) {
            const safeRestoredId =
              typeof item.id === 'string' &&
              /^[a-zA-Z0-9_-]{3,80}$/.test(item.id) &&
              !db.bots.some((b) => b.id === item.id)
                ? item.id
                : `bot_${crypto.randomBytes(6).toString('hex')}`;
            const restoredEnc =
              tpl.platform === 'discord'
                ? resolveRestoredBotEncryptedToken(item.id, typeof item.botId === 'string' ? item.botId : undefined) ||
                  resolveRestoredBotEncryptedToken(safeRestoredId, typeof item.botId === 'string' ? item.botId : undefined)
                : undefined;
            const rawDec = restoredEnc ? decryptBotToken(restoredEnc, TOKEN_SECRETS) : null;
            const recreated: StoredBot = {
              id: safeRestoredId,
              userId: uid,
              name: String(item.name).trim().slice(0, 40) || tpl.nameEn,
              platform: tpl.platform,
              templateId: tpl.id,
              templateName: tpl.nameEn,
              botId: typeof item.botId === 'string' ? item.botId.slice(0, 60) : undefined,
              botUsername: typeof item.botUsername === 'string' ? item.botUsername.slice(0, 80) : undefined,
              avatarUrl: typeof item.avatarUrl === 'string' ? item.avatarUrl.slice(0, 300) : undefined,
              prefix: typeof item.prefix === 'string' ? item.prefix.slice(0, 4) : tpl.defaultPrefix,
              activityText: typeof item.activityText === 'string' ? item.activityText.slice(0, 60) : 'Powered by ايجيس',
              status: 'running',
              connectionMode: rawDec ? 'live' : 'sandbox',
              tokenMasked: maskToken(rawDec || ''),
              encryptedToken: rawDec ? restoredEnc : undefined,
              guildsCount: typeof item.guildsCount === 'number' ? item.guildsCount : 1,
              pingMs: 18,
              priceMonthly: tpl.priceMonthly,
              modulesEnabled: Array.isArray(item.modulesEnabled) ? item.modulesEnabled : [...tpl.modules],
              customCommands: Array.isArray(item.customCommands) ? item.customCommands : [],
              logs: [
                rawDec
                  ? `[${new Date().toISOString().slice(11, 19)}] [Backup] Restored bot configuration & encrypted live token.`
                  : `[${new Date().toISOString().slice(11, 19)}] [Backup] Restored bot configuration.`,
              ],
              createdAt: new Date().toISOString(),
            };
            if (item.ticketConfig && typeof item.ticketConfig === 'object') recreated.ticketConfig = item.ticketConfig;
            if (item.systemConfig && typeof item.systemConfig === 'object') recreated.systemConfig = item.systemConfig;
            if (item.aiConfig && typeof item.aiConfig === 'object') recreated.aiConfig = item.aiConfig;
            if (item.questConfig && typeof item.questConfig === 'object') recreated.questConfig = item.questConfig;
            if (item.autoLineConfig && typeof item.autoLineConfig === 'object') recreated.autoLineConfig = item.autoLineConfig;
            if (item.bankConfig && typeof item.bankConfig === 'object') recreated.bankConfig = item.bankConfig;
            if (item.streakConfig && typeof item.streakConfig === 'object') recreated.streakConfig = item.streakConfig;
            if (item.avatarConfig && typeof item.avatarConfig === 'object') recreated.avatarConfig = item.avatarConfig;
            if (Array.isArray(item.commandShortcuts)) recreated.commandShortcuts = item.commandShortcuts;
            if (Array.isArray(item.gamesNoPrefixChannels)) {
              recreated.gamesNoPrefixChannels = item.gamesNoPrefixChannels.filter(
                (c: unknown): c is string => typeof c === 'string' && c.length > 0
              );
            }
            if (item.voiceState && typeof item.voiceState === 'object') {
              const vs = item.voiceState as Record<string, unknown>;
              if (typeof vs.channelId === 'string' && vs.channelId.trim()) {
                recreated.voiceState = {
                  connected: false,
                  guildId: typeof vs.guildId === 'string' ? vs.guildId.slice(0, 60) : undefined,
                  guildName: typeof vs.guildName === 'string' ? vs.guildName.slice(0, 80) : undefined,
                  channelId: vs.channelId.slice(0, 60),
                  channelName: typeof vs.channelName === 'string' ? vs.channelName.slice(0, 80) : undefined,
                  selfMute: Boolean(vs.selfMute),
                  selfDeaf: Boolean(vs.selfDeaf),
                  stay247: Boolean(vs.stay247),
                };
              }
            }
            ensureBotStatefulDefaults(recreated);
            if (item.movieState && typeof item.movieState === 'object' && recreated.movieState) {
              const ms = item.movieState as Record<string, unknown>;
              if (typeof ms.guildId === 'string') recreated.movieState.guildId = ms.guildId.slice(0, 60);
              if (typeof ms.voiceChannelId === 'string') recreated.movieState.voiceChannelId = ms.voiceChannelId.slice(0, 60);
              if (typeof ms.textChannelId === 'string') recreated.movieState.textChannelId = ms.textChannelId.slice(0, 60);
            }
            if (rawDec && recreated.platform === 'discord') {
              upsertSavedTokenForUser({
                userId: uid,
                rawToken: rawDec,
                tokenType: 'bot',
                discordId: recreated.botId || recreated.id,
                username: recreated.botUsername || recreated.name,
                avatarUrl: recreated.avatarUrl,
                label: `${recreated.name} (Bot)`,
                source: 'bot-maker',
                linkedBotId: recreated.id,
              });
              reconnectedBotsCount += 1;
            }
            db.bots.unshift(recreated);
            void startBotRunner(recreated, TOKEN_SECRETS, saveDb);
            restoredBotsCount += 1;
          }
        }
      }
    }

    // 2. Even if payload.bots was omitted, reconnect any existing Discord bot whose encrypted token just arrived
    for (const existing of db.bots) {
      if (existing.userId !== uid || existing.platform !== 'discord') continue;
      if (!existing.encryptedToken) {
        const restoredEnc = resolveRestoredBotEncryptedToken(existing.id, existing.botId);
        const rawDec = restoredEnc ? decryptBotToken(restoredEnc, TOKEN_SECRETS) : null;
        if (restoredEnc && rawDec) {
          existing.encryptedToken = restoredEnc;
          existing.tokenMasked = maskToken(rawDec);
          existing.connectionMode = 'live';
          existing.status = 'running';
          void startBotRunner(existing, TOKEN_SECRETS, saveDb);
          reconnectedBotsCount += 1;
        }
      }
    }

    if (payload.workspaceState && typeof payload.workspaceState === 'object') {
      req.authUser!.lastWorkspaceState = payload.workspaceState as UserWorkspaceSnapshot;
    }
    saveDb();
    res.json({
      ok: true,
      restoredBotsCount,
      restoredTokensCount,
      reconnectedBotsCount,
      skippedDeletedIds,
      deletedBotIds: db.deletedBotIds,
      deletedTokenIds: db.deletedTokenIds,
      bots: db.bots.filter((b) => b.userId === uid).map(sanitizeBot),
      savedTokensMeta: db.savedTokens.filter((t) => t.userId === uid).map(sanitizeSavedToken),
    });
  });

  app.get('/api/discord-tools/presets', requireAuth, (_req, res) => {
    res.json({
      channelPresets: CHANNEL_DECOR_PRESETS,
      serverPresets: SERVER_BUILDER_PRESETS,
    });
  });

  app.post('/api/discord-tools/badges/inspect', requireAuth, async (req: AuthedRequest, res) => {
    const resolved = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
      rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
      preferredType: 'auto',
      saveToken: req.body?.saveToken !== false,
    });
    if (!resolved.ok || !resolved.rawToken) {
      res.status(400).json({ error: resolved.error || 'تعذر التحقق من التوكن.' });
      return;
    }
    const result = await inspectDiscordAccountBadges(resolved.rawToken);
    if (!result.ok) {
      res.status(400).json({ error: result.error || 'Failed to inspect badges.' });
      return;
    }
    res.json({ ...result, savedToken: resolved.savedEntry });
  });

  app.post('/api/discord-tools/badges/hypesquad', requireAuth, async (req: AuthedRequest, res) => {
    const resolved = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
      rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
      preferredType: 'user',
      saveToken: req.body?.saveToken !== false,
    });
    if (!resolved.ok || !resolved.rawToken) {
      res.status(400).json({ error: resolved.error || 'يتطلب توكن حساب شخصي صالح.' });
      return;
    }
    const house =
      req.body?.house === 'bravery' ||
      req.body?.house === 'brilliance' ||
      req.body?.house === 'balance' ||
      req.body?.house === 'none'
        ? req.body.house
        : 'bravery';
    const result = await updateDiscordHypeSquadBadge(resolved.rawToken, house);
    if (!result.ok) {
      res.status(400).json({ error: result.error || 'Failed to update HypeSquad.' });
      return;
    }
    const refreshed = await inspectDiscordAccountBadges(resolved.rawToken);
    res.json({ ok: true, house, account: refreshed.account, badges: refreshed.badges });
  });

  app.get('/api/discord-tools/emojis/catalog', (_req, res) => {
    res.json({ total: EMOJI_PACK_CATALOG.length, emojis: EMOJI_PACK_CATALOG });
  });

  app.get('/api/discord-tools/emojis/preview/:id', (req, res) => {
    const item = EMOJI_PACK_CATALOG.find((e) => e.id === req.params.id);
    if (!item) {
      res.status(404).end();
      return;
    }
    const color = typeof req.query.color === 'string' ? req.query.color : '#336795';
    const size = Math.max(32, Math.min(256, Number(req.query.size || 64)));
    const buf = renderEmojiPngBuffer(item, color, size);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buf);
  });

  app.post('/api/discord-tools/emojis/download-zip', (req, res) => {
    const emojiIds = Array.isArray(req.body?.emojiIds)
      ? req.body.emojiIds.filter((x: unknown): x is string => typeof x === 'string')
      : [];
    const colorHex = typeof req.body?.colorHex === 'string' ? req.body.colorHex : '#336795';
    const rawSize = Number(req.body?.sizePx || 128);
    const sizePx = Math.max(32, Math.min(256, Number.isFinite(rawSize) ? Math.round(rawSize) : 128));
    const { zip, count } = buildEmojiZipBuffer({ emojiIds, colorHex, sizePx });
    const safeColor = colorHex.replace(/[^0-9a-fA-F]/g, '').slice(0, 6) || '336795';
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Length', String(zip.length));
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="iraq-cloud-${count}-emojis-${sizePx}px-${safeColor}.zip"`
    );
    res.send(zip);
  });

  app.post('/api/discord-tools/emojis/upload', requireAuth, async (req: AuthedRequest, res) => {
    const resolved = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
      rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
      preferredType: 'auto',
      saveToken: req.body?.saveToken !== false,
    });
    if (!resolved.ok || !resolved.authHeader) {
      res.status(400).json({ error: resolved.error || 'Invalid token.' });
      return;
    }
    const guildId = typeof req.body?.guildId === 'string' ? req.body.guildId.trim() : '';
    const emojiIds = Array.isArray(req.body?.emojiIds)
      ? req.body.emojiIds.filter((x: unknown): x is string => typeof x === 'string')
      : [];
    const colorHex = typeof req.body?.colorHex === 'string' ? req.body.colorHex : '#336795';
    const sizePx = Number(req.body?.sizePx || 96);
    if (!guildId || emojiIds.length === 0) {
      res.status(400).json({ error: 'اختر السيرفر وإيموجي واحد على الأقل.' });
      return;
    }
    const result = await uploadCustomEmojiPackToGuild({
      authHeader: resolved.authHeader,
      guildId,
      emojiIds,
      colorHex,
      sizePx,
    });
    res.json({ result });
  });

  app.post('/api/discord-tools/channels/decorate', requireAuth, async (req: AuthedRequest, res) => {
    const resolved = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
      rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
      preferredType: 'auto',
      saveToken: req.body?.saveToken !== false,
    });
    if (!resolved.ok || !resolved.authHeader) {
      res.status(400).json({ error: resolved.error || 'Invalid token.' });
      return;
    }
    const guildId = typeof req.body?.guildId === 'string' ? req.body.guildId.trim() : '';
    const presetId = typeof req.body?.presetId === 'string' ? req.body.presetId : 'luxury-gold';
    const scope =
      req.body?.scope === 'text' || req.body?.scope === 'voice' || req.body?.scope === 'categories'
        ? req.body.scope
        : 'all';
    const customPrefix = typeof req.body?.customPrefix === 'string' ? req.body.customPrefix : undefined;
    if (!guildId) {
      res.status(400).json({ error: 'اختر السيرفر المطلوب زخرفته.' });
      return;
    }
    const result = await decorateGuildChannels({
      authHeader: resolved.authHeader,
      guildId,
      presetId,
      scope,
      customPrefix,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error || 'Decorate failed.' });
      return;
    }
    res.json({ result });
  });

  app.post('/api/discord-tools/server-builder', requireAuth, async (req: AuthedRequest, res) => {
    const resolved = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
      rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
      preferredType: 'auto',
      saveToken: req.body?.saveToken !== false,
    });
    if (!resolved.ok || !resolved.authHeader) {
      res.status(400).json({ error: resolved.error || 'Invalid token.' });
      return;
    }
    const guildId = typeof req.body?.guildId === 'string' ? req.body.guildId.trim() : '';
    const presetId =
      req.body?.presetId === 'academy' ||
      req.body?.presetId === 'gaming' ||
      req.body?.presetId === 'roblox'
        ? req.body.presetId
        : 'community';
    const clearExisting = Boolean(req.body?.clearExisting);
    if (!guildId) {
      res.status(400).json({ error: 'اختر السيرفر المراد تجهيزه.' });
      return;
    }
    const result = await buildDiscordServerTemplate({
      authHeader: resolved.authHeader,
      guildId,
      presetId,
      clearExisting,
    });
    res.json({ result });
  });

  app.post('/api/discord-tools/dm-clean/channels', requireAuth, async (req: AuthedRequest, res) => {
    const resolved = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
      rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
      preferredType: 'user',
      saveToken: req.body?.saveToken !== false,
    });
    if (!resolved.ok || !resolved.rawToken) {
      res.status(400).json({ error: resolved.error || 'يتطلب توكن حساب شخصي.' });
      return;
    }
    const result = await listOwnDmChannels(resolved.rawToken);
    if (!result.ok) {
      res.status(400).json({ error: result.error || 'Failed to fetch DM channels.' });
      return;
    }
    res.json({ ...result, savedToken: resolved.savedEntry });
  });

  app.post('/api/discord-tools/dm-clean/run', requireAuth, async (req: AuthedRequest, res) => {
    const resolved = await resolveDiscordServicesAuth({
      userId: req.authUser!.id,
      savedTokenId: typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId : undefined,
      rawToken: typeof req.body?.token === 'string' ? req.body.token : undefined,
      preferredType: 'user',
      saveToken: req.body?.saveToken !== false,
    });
    if (!resolved.ok || !resolved.rawToken) {
      res.status(400).json({ error: resolved.error || 'يتطلب توكن حساب شخصي.' });
      return;
    }
    const channelId = typeof req.body?.channelId === 'string' ? req.body.channelId.trim() : '';
    const delayMs = Number(req.body?.delayMs || 1500);
    const maxMessages = Number(req.body?.maxMessages || 30);
    if (!channelId) {
      res.status(400).json({ error: 'اختر محادثة الخاص المطلوبة.' });
      return;
    }
    const result = await cleanOwnDmMessages({
      rawUserToken: resolved.rawToken,
      channelId,
      delayMs,
      maxMessages,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error || 'Clean failed.' });
      return;
    }
    res.json({ result });
  });

  app.post('/api/discord-tools/link-check', requireAuth, async (req: AuthedRequest, res) => {
    const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!url) {
      res.status(400).json({ error: 'أدخل الرابط المطلوب فحصه.' });
      return;
    }
    const result = await inspectLinkSafety(url);
    res.json({ result });
  });

  app.post('/api/discord-tools/bot-token-check', requireAuth, async (req: AuthedRequest, res) => {
    const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    if (!token) {
      res.status(400).json({ error: 'أدخل توكن البوت للفحص.' });
      return;
    }
    const result = await inspectOwnBotTokenHealth(token);
    res.json({ result });
  });

  app.post('/api/discord-tools/username-candidates', requireAuth, (req: AuthedRequest, res) => {
    const rawLen = Number(req.body?.length);
    const length: 3 | 4 | 5 = rawLen === 3 ? 3 : rawLen === 5 ? 5 : 4;
    const style =
      req.body?.style === 'semi' || req.body?.style === 'underscore' || req.body?.style === 'numeric'
        ? req.body.style
        : 'clean';
    const count = Math.max(8, Math.min(40, Number(req.body?.count || 24)));
    const candidates = generateRareHandleIdeas({ length, style, count }).filter((item) =>
      isValidDiscordUsernameCandidate(item.handle)
    );
    res.json({ candidates });
  });

  app.post('/api/discord-tools/username-gen', requireAuth, async (req: AuthedRequest, res) => {
    let userToken: string | undefined;
    const savedTokenId = typeof req.body?.savedTokenId === 'string' ? req.body.savedTokenId.trim() : '';
    const pastedToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    if (pastedToken) {
      userToken = pastedToken;
    } else if (savedTokenId) {
      const saved = db.savedTokens.find((t) => t.id === savedTokenId && t.userId === req.authUser!.id && t.tokenType === 'user');
      if (saved) userToken = decryptBotToken(saved.encryptedToken, TOKEN_SECRETS) || undefined;
    } else {
      const autoSaved = db.savedTokens.find((t) => t.userId === req.authUser!.id && t.tokenType === 'user');
      if (autoSaved) userToken = decryptBotToken(autoSaved.encryptedToken, TOKEN_SECRETS) || undefined;
    }

    const rawCustomList = Array.isArray(req.body?.usernames)
      ? req.body.usernames.filter((x: unknown): x is string => typeof x === 'string')
      : typeof req.body?.customUsernames === 'string'
        ? req.body.customUsernames.split(/[\s,،\n]+/).filter(Boolean)
        : null;

    if (rawCustomList && rawCustomList.length > 0) {
      const checked = await checkCustomDiscordUsernames(rawCustomList, userToken);
      res.json({
        customResults: checked.results,
        verifiedBy: checked.verifiedBy,
        rateLimited: checked.rateLimited,
      });
      return;
    }

    const rawLen = Number(req.body?.length);
    const length: 3 | 4 | 5 = rawLen === 3 ? 3 : rawLen === 5 ? 5 : 4;
    const style =
      req.body?.style === 'semi' || req.body?.style === 'underscore' || req.body?.style === 'numeric'
        ? req.body.style
        : 'clean';
    const count = Math.max(4, Math.min(24, Number(req.body?.count || 12)));
    const verified = await generateVerifiedDiscordHandles({ length, style, count, userToken });
    res.json({
      ideas: verified.handles.map((h) => ({ ...h, verifiedAvailable: h.available })),
      checkedCount: verified.checkedCount,
      verifiedBy: verified.verifiedBy,
      rateLimited: verified.rateLimited,
    });
  });

  // Owner Management Console API (strictly restricted to role === 'owner')
  app.get('/api/owner/overview', requireAuth, requireOwner, (_req, res) => {
    const ipToUsers = new Map<
      string,
      Array<{ id: string; name: string; email: string; discordId?: string; banned?: boolean }>
    >();
    for (const u of db.users) {
      const ips = Array.from(new Set([...(u.knownIps || []), ...(u.lastIp ? [u.lastIp] : [])])).filter(
        (x) => x && x !== 'unknown'
      );
      for (const ip of ips) {
        const arr = ipToUsers.get(ip) || [];
        arr.push({
          id: u.id,
          name: u.name,
          email: u.email,
          discordId: u.discordId,
          banned: Boolean(u.banned),
        });
        ipToUsers.set(ip, arr);
      }
    }
    const multiIpAlerts = Array.from(ipToUsers.entries())
      .filter(([, arr]) => arr.length >= 2)
      .map(([ip, users]) => ({ ip, users }));

    const todayPrefix = new Date().toISOString().slice(0, 10);
    const visits = Array.isArray(db.siteVisits) ? db.siteVisits : [];
    const uniqueIps = new Set(visits.map((v) => v.ip).filter((x) => x && x !== 'unknown')).size;
    const todayVisits = visits.filter((v) => v.visitedAt.startsWith(todayPrefix)).length;
    const visitStats: SiteVisitStats = {
      totalVisits: Math.max(db.totalVisitsCount || 0, visits.length),
      uniqueIps,
      todayVisits,
      lastVisitAt: visits[0]?.visitedAt,
    };

    res.json({
      users: db.users.map(sanitizeUserForOwner),
      services: db.services,
      bots: db.bots.map(sanitizeBot),
      tickets: db.tickets,
      transactions: db.transactions.slice(0, 50),
      storeRequests: db.storeRequests.slice(0, 100),
      databasesCount: db.databases.length,
      linksCount: db.links.length,
      purchasesCount: db.purchases.length,
      bannedIps: db.bannedIps,
      multiIpAlerts,
      visitStats,
      recentVisits: visits.slice(0, 50),
    });
  });

  app.get('/api/owner/users/:id/inspect', requireAuth, requireOwner, (req, res) => {
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const userBots = db.bots.filter((b) => b.userId === target.id);
    const userServices = db.services.filter((s) => s.userId === target.id);
    const userDatabases = db.databases.filter((d) => d.userId === target.id).map(sanitizeDatabase);
    const userLinks = db.links.filter((l) => l.userId === target.id);
    const userPurchases = db.purchases.filter((p) => p.userId === target.id);
    const userTickets = db.tickets.filter((t) => t.userId === target.id);
    const userTransactions = db.transactions.filter((tx) => tx.userId === target.id).slice(0, 30);

    const guildMap = new Map<string, { guildId: string; guildName: string; botName: string; memberCount?: number }>();
    for (const b of userBots) {
      for (const g of b.liveGuilds || []) {
        if (!guildMap.has(g.guildId)) {
          guildMap.set(g.guildId, {
            guildId: g.guildId,
            guildName: g.guildName,
            botName: b.name,
            memberCount: g.memberCount,
          });
        }
      }
    }

    const inspection: OwnerUserInspection = {
      user: sanitizeUserForOwner(target),
      bots: userBots.map(sanitizeBot),
      services: userServices,
      databases: userDatabases,
      links: userLinks,
      purchases: userPurchases,
      tickets: userTickets,
      transactions: userTransactions,
      savedTokensCount: db.savedTokens.filter((t) => t.userId === target.id).length,
      discordGuilds: Array.from(guildMap.values()),
    };
    res.json(inspection);
  });

  app.patch('/api/owner/users/:id', requireAuth, requireOwner, (req, res) => {
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (typeof req.body?.balance === 'number' && Number.isFinite(req.body.balance) && req.body.balance >= 0 && req.body.balance <= 100000) {
      target.balance = Number(req.body.balance.toFixed(2));
    }
    if (req.body?.role === 'user' || req.body?.role === 'owner') {
      if (isPermanentOwnerAccount(target) && req.body.role !== 'owner') {
        res.status(400).json({ error: 'Primary Owner account cannot be downgraded.' });
        return;
      }
      target.role = req.body.role;
    }
    saveDb();
    res.json({ user: sanitizeUserForOwner(target) });
  });

  app.post('/api/owner/users/:id/ban', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (isPermanentOwnerAccount(target) || target.role === 'owner') {
      res.status(400).json({ error: 'Cannot ban Owner account.' });
      return;
    }
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 180)
        : 'Banned by ايجيس Owner';
    const banIp = req.body?.banIp !== false;
    const banDiscordServer = req.body?.banDiscordServer !== false;
    const specificGuildId = typeof req.body?.guildId === 'string' ? req.body.guildId.trim() : '';

    target.banned = true;
    target.banReason = reason;
    target.bannedAt = new Date().toISOString();

    if (banIp) {
      const ips = Array.from(new Set([...(target.knownIps || []), ...(target.lastIp ? [target.lastIp] : [])])).filter(
        (x) => x && x !== 'unknown'
      );
      for (const ip of ips) {
        if (!db.bannedIps.includes(ip)) db.bannedIps.push(ip);
      }
    }

    const discordResults: Array<{ guildId: string; guildName: string; ok: boolean; error?: string }> = [];
    if (banDiscordServer && target.discordId) {
      const guildTokenMap = new Map<string, { guildName: string; token: string }>();
      for (const b of db.bots) {
        if (b.platform !== 'discord' || !b.encryptedToken) continue;
        const t = decryptBotToken(b.encryptedToken, TOKEN_SECRETS);
        if (!t) continue;
        for (const g of b.liveGuilds || []) {
          if (specificGuildId && g.guildId !== specificGuildId) continue;
          if (!guildTokenMap.has(g.guildId)) {
            guildTokenMap.set(g.guildId, { guildName: g.guildName, token: t });
          }
        }
      }
      for (const [gid, info] of guildTokenMap.entries()) {
        try {
          const banRes = await fetch(`https://discord.com/api/v10/guilds/${gid}/bans/${target.discordId}`, {
            method: 'PUT',
            headers: {
              Authorization: `Bot ${info.token}`,
              'Content-Type': 'application/json',
              'X-Audit-Log-Reason': encodeURIComponent(reason),
            },
            body: JSON.stringify({ delete_message_seconds: 0 }),
          });
          discordResults.push({
            guildId: gid,
            guildName: info.guildName,
            ok: banRes.ok || banRes.status === 204,
            error: banRes.ok || banRes.status === 204 ? undefined : `HTTP ${banRes.status}`,
          });
        } catch (err) {
          discordResults.push({
            guildId: gid,
            guildName: info.guildName,
            ok: false,
            error: err instanceof Error ? err.message : 'Network error',
          });
        }
      }
    }

    saveDb();
    res.json({
      user: sanitizeUserForOwner(target),
      bannedIps: db.bannedIps,
      discordResults,
    });
  });

  app.post('/api/owner/users/:id/unban', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    target.banned = false;
    delete target.banReason;
    delete target.bannedAt;

    const targetIps = new Set([...(target.knownIps || []), ...(target.lastIp ? [target.lastIp] : [])]);
    db.bannedIps = db.bannedIps.filter((ip) => {
      if (!targetIps.has(ip)) return true;
      return db.users.some((other) => other.id !== target.id && other.banned && other.knownIps?.includes(ip));
    });

    if (req.body?.unbanDiscordServer !== false && target.discordId) {
      const specificGuildId = typeof req.body?.guildId === 'string' ? req.body.guildId.trim() : '';
      const seenGuilds = new Set<string>();
      for (const b of db.bots) {
        if (b.platform !== 'discord' || !b.encryptedToken) continue;
        const t = decryptBotToken(b.encryptedToken, TOKEN_SECRETS);
        if (!t) continue;
        for (const g of b.liveGuilds || []) {
          if (specificGuildId && g.guildId !== specificGuildId) continue;
          if (seenGuilds.has(g.guildId)) continue;
          seenGuilds.add(g.guildId);
          await fetch(`https://discord.com/api/v10/guilds/${g.guildId}/bans/${target.discordId}`, {
            method: 'DELETE',
            headers: { Authorization: `Bot ${t}` },
          }).catch(() => {});
        }
      }
    }

    saveDb();
    res.json({ user: sanitizeUserForOwner(target), bannedIps: db.bannedIps });
  });

  app.post('/api/owner/ips/ban', requireAuth, requireOwner, (req: AuthedRequest, res) => {
    const rawIp = typeof req.body?.ip === 'string' ? req.body.ip.trim() : '';
    if (!rawIp || rawIp === 'unknown' || rawIp.length > 64) {
      res.status(400).json({ error: 'Invalid IP address.' });
      return;
    }
    const callerIp = getClientIp(req);
    if (rawIp === callerIp) {
      res.status(400).json({ error: 'لا يمكن حظر عنوان IP الخاص بك حالياً.' });
      return;
    }
    if (!db.bannedIps.includes(rawIp)) {
      db.bannedIps.push(rawIp);
    }
    for (const u of db.users) {
      if (!isPermanentOwnerAccount(u) && u.role !== 'owner' && (u.lastIp === rawIp || u.knownIps?.includes(rawIp))) {
        u.banned = true;
        u.banReason = u.banReason || 'تم حظر عنوان IP من الإدارة';
        u.bannedAt = u.bannedAt || new Date().toISOString();
      }
    }
    saveDb();
    res.json({ bannedIps: db.bannedIps, users: db.users.map(sanitizeUserForOwner) });
  });

  app.post('/api/owner/ips/unban', requireAuth, requireOwner, (req: AuthedRequest, res) => {
    const rawIp = typeof req.body?.ip === 'string' ? req.body.ip.trim() : '';
    db.bannedIps = db.bannedIps.filter((ip) => ip !== rawIp);
    saveDb();
    res.json({ bannedIps: db.bannedIps });
  });

  app.post('/api/owner/store-requests/:id/approve', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    const order = db.storeRequests.find((r) => r.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Purchase request not found.' });
      return;
    }
    if (order.status !== 'pending') {
      res.status(400).json({ error: 'Request has already been processed.' });
      return;
    }
    const buyer = db.users.find((u) => u.id === order.userId);
    const item = STORE_ITEMS.find((i) => i.id === order.itemId);
    if (!buyer || !item) {
      res.status(404).json({ error: 'Buyer or item not found.' });
      return;
    }

    const ownerNote = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : '';
    const now = new Date().toISOString();
    let purchase = db.purchases.find((p) => p.userId === buyer.id && p.itemId === item.id);
    if (!purchase) {
      purchase = {
        id: `pur_${crypto.randomBytes(5).toString('hex')}`,
        userId: buyer.id,
        itemId: item.id,
        itemName: item.nameEn,
        pricePaid: order.price,
        licenseKey: `AEGIS-${crypto.randomBytes(3).toString('hex').toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        createdAt: now,
      };
      db.purchases.unshift(purchase);
      item.downloads += 1;
    }

    order.status = 'approved';
    order.ownerNote = ownerNote || undefined;
    order.licenseKey = purchase.licenseKey;
    order.reviewedBy = req.authUser!.name;
    order.reviewedAt = now;

    const dmSent = await sendDiscordDirectMessage(buyer.discordId || order.userDiscordId, {
      content: buyer.discordId ? `<@${buyer.discordId}>` : undefined,
      embed: {
        title: '✅ تمت الموافقة على طلب الشراء — AEGIS Store',
        description: `تمت الموافقة على طلبك وتوصيل المنتج لحسابك فوراً!`,
        color: 0x16a34a,
        fields: [
          { name: '📦 المنتج', value: item.nameAr, inline: true },
          { name: '🔑 مفتاح الترخيص', value: `\`${purchase.licenseKey}\``, inline: true },
          { name: '📁 اسم الملف', value: `\`${item.fileName}\``, inline: true },
          ...(ownerNote ? [{ name: '💬 رسالة الأونر', value: ownerNote, inline: false }] : []),
        ],
        footerText: 'ايجيس Store · Instant Delivery',
      },
    });
    order.dmDelivered = dmSent;

    pushUserPrivateMessage({
      userId: buyer.id,
      senderName: `${req.authUser!.name} (Owner)`,
      kind: 'store_approved',
      titleAr: `✅ تمت الموافقة وتوصيل: ${item.nameAr}`,
      titleEn: `✅ Approved & Delivered: ${item.nameEn}`,
      bodyAr: `تمت الموافقة على طلب الشراء وتوصيله فوراً إلى حسابك في المتجر. مفتاح الترخيص: ${purchase.licenseKey}${ownerNote ? ` · ملاحظة الأونر: ${ownerNote}` : ''}`,
      bodyEn: `Your store order has been approved and delivered immediately. License Key: ${purchase.licenseKey}${ownerNote ? ` · Owner note: ${ownerNote}` : ''}`,
      itemId: item.id,
      licenseKey: purchase.licenseKey,
      discordDmSent: dmSent,
    });

    saveDb();
    res.json({ request: order, purchase, dmSent });
  });

  app.post('/api/owner/store-requests/:id/reject', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    const order = db.storeRequests.find((r) => r.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Purchase request not found.' });
      return;
    }
    if (order.status !== 'pending') {
      res.status(400).json({ error: 'Request has already been processed.' });
      return;
    }
    const buyer = db.users.find((u) => u.id === order.userId);
    const ownerNote =
      typeof req.body?.note === 'string' && req.body.note.trim()
        ? req.body.note.trim().slice(0, 300)
        : 'تم رفض طلب الشراء من قِبل الإدارة.';
    const now = new Date().toISOString();

    if (buyer && order.price > 0) {
      buyer.balance = Number((buyer.balance + order.price).toFixed(2));
      db.transactions.unshift({
        id: `tx_${crypto.randomBytes(6).toString('hex')}`,
        userId: buyer.id,
        type: 'topup',
        method: 'AEGIS Store Refund',
        descriptionAr: `استرداد تلقائي لرفض طلب شراء: ${order.itemNameAr}`,
        descriptionEn: `Refund for rejected order: ${order.itemNameEn}`,
        amount: order.price,
        createdAt: now,
      });
    }

    order.status = 'rejected';
    order.ownerNote = ownerNote;
    order.reviewedBy = req.authUser!.name;
    order.reviewedAt = now;

    const discordId = buyer?.discordId || order.userDiscordId;
    const dmSent = await sendDiscordDirectMessage(discordId, {
      content: discordId ? `<@${discordId}>` : undefined,
      embed: {
        title: '❌ تم رفض طلب الشراء — AEGIS Store',
        description: 'نأسف، لم تتم الموافقة على طلب الشراء الخاص بك.',
        color: 0xdc2626,
        fields: [
          { name: '📦 المنتج', value: order.itemNameAr, inline: true },
          ...(order.price > 0
            ? [{ name: '💰 الرصيد', value: `تم استرداد ${order.price.toFixed(2)} AGC لحسابك`, inline: true }]
            : []),
          { name: '💬 رسالة الأونر', value: ownerNote, inline: false },
        ],
        footerText: 'ايجيس Store · Order Notice',
      },
    });
    order.dmDelivered = dmSent;

    if (buyer) {
      pushUserPrivateMessage({
        userId: buyer.id,
        senderName: `${req.authUser!.name} (Owner)`,
        kind: 'store_rejected',
        titleAr: `❌ تم رفض طلب شراء: ${order.itemNameAr}`,
        titleEn: `❌ Order Rejected: ${order.itemNameEn}`,
        bodyAr: `سبب الرفض: ${ownerNote}${order.price > 0 ? ` · تم استرداد ${order.price.toFixed(2)} AGC لرصيدك.` : ''}`,
        bodyEn: `Reason: ${ownerNote}${order.price > 0 ? ` · Refunded ${order.price.toFixed(2)} AGC.` : ''}`,
        itemId: order.itemId,
        discordDmSent: dmSent,
      });
    }

    saveDb();
    res.json({ request: order, dmSent, buyerBalance: buyer?.balance });
  });

  app.delete('/api/owner/bots/:id', requireAuth, requireOwner, (req, res) => {
    const idx = db.bots.findIndex((b) => b.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Bot not found.' });
      return;
    }
    const botId = db.bots[idx].id;
    stopBotRunner(botId);
    stopBotVoicePlayback(botId);
    if (!db.deletedBotIds.includes(botId)) {
      db.deletedBotIds.push(botId);
      if (db.deletedBotIds.length > 1000) db.deletedBotIds = db.deletedBotIds.slice(-1000);
    }
    db.bots.splice(idx, 1);
    for (const tok of db.savedTokens) {
      if (tok.linkedBotId === botId) delete tok.linkedBotId;
    }
    for (const u of db.users) {
      if (u.lastWorkspaceState?.selectedBotId === botId) {
        delete u.lastWorkspaceState.selectedBotId;
      }
    }
    saveDb();
    res.json({ ok: true, deletedId: botId });
  });

  app.post('/api/owner/tickets/:id/reply', requireAuth, requireOwner, (req: AuthedRequest, res) => {
    const ticket = db.tickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    const body = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 2000) : '';
    if (body.length < 2) {
      res.status(400).json({ error: 'Reply message is too short.' });
      return;
    }
    const now = new Date().toISOString();
    ticket.status = req.body?.close === true ? 'closed' : 'answered';
    ticket.updatedAt = now;
    ticket.messages.push({
      id: `msg_${crypto.randomBytes(4).toString('hex')}`,
      sender: 'staff',
      senderName: `${req.authUser!.name} (Owner)`,
      body,
      createdAt: now,
    });
    saveDb();
    res.json({ ticket });
  });

  // Command Shortcuts Studio (Add/Update/Delete custom command aliases per bot)
  app.post('/api/bots/:id/shortcuts', requireAuth, (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found.' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    const alias = typeof req.body?.alias === 'string'
      ? req.body.alias.trim().replace(/^[/!.?$]+/, '').toLowerCase().slice(0, 24)
      : '';
    const targetCommand = typeof req.body?.targetCommand === 'string'
      ? req.body.targetCommand.trim().replace(/^[/!.?$]+/, '').slice(0, 120)
      : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 80) : '';
    if (!alias || !targetCommand || /\s/.test(alias)) {
      res.status(400).json({ error: 'أدخل اختصاراً صحيحاً (بدون مسافات) مع الأمر المستهدف.' });
      return;
    }
    const shortcuts = Array.isArray(bot.commandShortcuts) ? [...bot.commandShortcuts] : [];
    const existingIdx = shortcuts.findIndex((s) => s.alias.toLowerCase() === alias);
    const item: BotCommandShortcut = {
      id: existingIdx >= 0 ? shortcuts[existingIdx].id : `sc_${crypto.randomBytes(4).toString('hex')}`,
      alias,
      targetCommand,
      ...(description ? { description } : {}),
    };
    if (existingIdx >= 0) {
      shortcuts[existingIdx] = item;
    } else {
      shortcuts.unshift(item);
    }
    bot.commandShortcuts = shortcuts.slice(0, 40);
    saveDb();
    res.json({ bot: sanitizeBot(bot) });
  });

  app.delete('/api/bots/:id/shortcuts/:shortcutId', requireAuth, (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found.' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    bot.commandShortcuts = (bot.commandShortcuts || []).filter((s) => s.id !== req.params.shortcutId);
    saveDb();
    res.json({ bot: sanitizeBot(bot) });
  });

  // Owner-Exclusive Bot Maker Auto-Line, Movie Cinema Control, and Branding Pack Studio APIs
  app.patch('/api/bots/:id/autoline', requireAuth, (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found.' });
      return;
    }
    const tpl = BOT_TEMPLATES.find((t) => t.id === bot.templateId);
    if (tpl?.ownerOnly && req.authUser!.role !== 'owner') {
      res.status(403).json({ error: 'Owner permissions required.' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    const channelIds = Array.isArray(req.body?.channelIds)
      ? req.body.channelIds
          .filter((x: unknown): x is string => typeof x === 'string')
          .map((x: string) => x.trim())
          .filter((x: string) => /^\d{15,22}$/.test(x))
          .slice(0, 30)
      : bot.autoLineConfig?.channelIds || [];
    const rawLineImg = typeof req.body?.lineImageUrl === 'string' ? req.body.lineImageUrl.trim() : '';
    const lineImageUrl = rawLineImg ? validateExternalHttpUrl(rawLineImg) || undefined : undefined;
    const validLineStyles = new Set<AutoLineStyle>(['neon', 'silk', 'gold', 'double', 'wave']);
    const lineStyle: AutoLineStyle = validLineStyles.has(req.body?.lineStyle)
      ? req.body.lineStyle
      : bot.autoLineConfig?.lineStyle || 'neon';
    const rawHex = typeof req.body?.lineColorHex === 'string' ? req.body.lineColorHex.trim() : '';
    const lineColorHex = rawHex
      ? normalizeHex(rawHex, bot.autoLineConfig?.lineColorHex || '#38bdf8')
      : bot.autoLineConfig?.lineColorHex || '#38bdf8';

    bot.autoLineConfig = {
      enabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : Boolean(bot.autoLineConfig?.enabled),
      channelIds,
      lineText:
        typeof req.body?.lineText === 'string' && req.body.lineText.trim()
          ? req.body.lineText.trim().slice(0, 400)
          : bot.autoLineConfig?.lineText || '━━━━━━━━━━━━━━━━━━━━━━',
      lineImageUrl,
      lineStyle,
      lineColorHex,
      cooldownSec: Math.max(2, Math.min(120, Number(req.body?.cooldownSec || bot.autoLineConfig?.cooldownSec || 4))),
    };
    saveDb();
    res.json({ bot: sanitizeBot(bot) });
  });

  app.get('/api/bots/:id/movies/search', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found.' });
      return;
    }
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q || q.length > 220) {
      res.status(400).json({ error: 'أدخل اسم الفلم أو رابط MP4 مباشر.' });
      return;
    }
    if (/^https?:\/\//i.test(q) && !validateExternalHttpUrl(q)) {
      res.status(400).json({ error: 'الرابط غير مسموح به أو يشير إلى عنوان داخلي.' });
      return;
    }
    const movies = await searchRealMovies(q, req.authUser!.name);
    res.json({ movies });
  });

  app.post('/api/bots/:id/movies/control', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found.' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    const ms = bot.movieState!;
    const action = req.body?.action;
    const token = bot.encryptedToken ? decryptBotToken(bot.encryptedToken, TOKEN_SECRETS) || undefined : undefined;

    if (action === 'play' || action === 'queue') {
      const rawMovie = req.body?.movie as (Partial<MovieItem> & { videoUrl?: string; description?: string }) | undefined;
      const rawUrl = rawMovie?.streamUrl || rawMovie?.videoUrl;
      if (!rawMovie || typeof rawMovie.title !== 'string' || typeof rawUrl !== 'string') {
        res.status(400).json({ error: 'Invalid movie item payload.' });
        return;
      }
      const safeVideo = validateExternalHttpUrl(rawUrl);
      if (!safeVideo) {
        res.status(400).json({ error: 'Movie video URL must be a valid public HTTP/HTTPS URL.' });
        return;
      }
      const safePoster = rawMovie.posterUrl ? validateExternalHttpUrl(rawMovie.posterUrl) || '' : '';
      const movie: MovieItem = {
        id: typeof rawMovie.id === 'string' ? rawMovie.id.slice(0, 64) : `mov_${crypto.randomBytes(4).toString('hex')}`,
        title: rawMovie.title.trim().slice(0, 120),
        year: typeof rawMovie.year === 'string' ? rawMovie.year.slice(0, 16) : '2025',
        genre: typeof rawMovie.genre === 'string' ? rawMovie.genre.slice(0, 48) : 'Cinema',
        durationSec:
          typeof rawMovie.durationSec === 'number' && Number.isFinite(rawMovie.durationSec)
            ? rawMovie.durationSec
            : 120,
        synopsis:
          typeof rawMovie.synopsis === 'string'
            ? rawMovie.synopsis.slice(0, 500)
            : typeof rawMovie.description === 'string'
              ? rawMovie.description.slice(0, 500)
              : '',
        posterUrl: safePoster,
        streamUrl: safeVideo,
        source:
          rawMovie.source === 'itunes' || rawMovie.source === 'custom' ? rawMovie.source : 'archive',
        requestedBy: req.authUser!.name,
        addedAt: new Date().toISOString(),
      };
      const guildId = typeof req.body?.guildId === 'string' ? req.body.guildId.trim() : ms.guildId || bot.liveGuilds?.[0]?.guildId;
      const voiceChannelId =
        typeof req.body?.voiceChannelId === 'string' ? req.body.voiceChannelId.trim() : ms.voiceChannelId || bot.voiceState?.channelId;
      const textChannelId =
        typeof req.body?.textChannelId === 'string' ? req.body.textChannelId.trim() : ms.textChannelId;
      if (guildId) ms.guildId = guildId;
      if (voiceChannelId) ms.voiceChannelId = voiceChannelId;
      if (textChannelId) ms.textChannelId = textChannelId;

      if (action === 'queue' && ms.nowPlaying) {
        ms.queue.push(movie);
        saveDb();
        res.json({ bot: sanitizeBot(bot) });
        return;
      }

      const voiceInfo = await startMoviePlaybackInVoiceAndState(
        bot,
        movie,
        {
          actorId: req.authUser!.discordId,
          guildId,
          voiceChannelId,
        },
        saveDb
      );
      const rawAppUrl =
        (process.env.PUBLIC_URL || process.env.APP_URL || '').trim().replace(/\/$/, '') ||
        'https://ais-pre-vlfrxdyxnnwsqbykbjqou7-839484723719.europe-west2.run.app';
      const baseAppUrl = rawAppUrl.replace(/^(https?:\/\/)ais-dev-/i, '$1ais-pre-');
      const cinemaUrl = `${baseAppUrl}/?cinema=${encodeURIComponent(bot.id)}`;
      if (token && textChannelId) {
        await sendDiscordPayload(textChannelId, token, {
          handled: true,
          reply: `🎬 **بدأ بث الفلم:** ${movie.title}${movie.year ? ` (${movie.year})` : ''}`,
          embeds: [
            {
              title: `🎬 ${movie.title}`,
              url: cinemaUrl,
              description: [
                movie.synopsis || '',
                `🔊 مستوى الصوت: **${ms.volume}%** | الحالة: **${ms.isPaused ? 'متوقف مؤقتاً' : 'يعمل الآن'}**`,
                voiceInfo.voiceOk && voiceInfo.voiceChannelId
                  ? `🎙️ بث صوت الفويس: <#${voiceInfo.voiceChannelId}>`
                  : voiceInfo.voiceError
                    ? `⚠️ الصوت بالفويس: ${voiceInfo.voiceError}`
                    : '',
                ms.activityInviteUrl ? `📺 [فتح شاشة Watch Together في الفويس](${ms.activityInviteUrl})` : '',
                `🎥 [فتح غرفة السينما HD المباشرة](${cinemaUrl})`,
              ]
                .filter(Boolean)
                .join('\n'),
              color: 0xe11d48,
              ...(movie.posterUrl ? { thumbnail: { url: movie.posterUrl }, image: { url: movie.posterUrl } } : {}),
            },
          ],
        }).catch(() => undefined);
      }
      saveDb();
      res.json({
        bot: sanitizeBot(bot),
        voiceOk: voiceInfo.voiceOk,
        voiceError: voiceInfo.voiceError,
        activityInviteUrl: ms.activityInviteUrl,
        cinemaUrl,
      });
      return;
    }

    if (action === 'volume') {
      const vol = Math.max(0, Math.min(200, Number(req.body?.volume ?? 100)));
      ms.volume = vol;
      ms.updatedAt = new Date().toISOString();
      setVoiceVolume(bot.id, vol);
      saveDb();
      res.json({ bot: sanitizeBot(bot) });
      return;
    }

    if (action === 'pause') {
      ms.isPaused = true;
      ms.updatedAt = new Date().toISOString();
      pauseBotVoice(bot.id);
      saveDb();
      res.json({ bot: sanitizeBot(bot) });
      return;
    }

    if (action === 'resume') {
      ms.isPaused = false;
      ms.updatedAt = new Date().toISOString();
      const resumed = resumeBotVoice(bot.id);
      if (!resumed && ms.nowPlaying) {
        await startMoviePlaybackInVoiceAndState(
          bot,
          ms.nowPlaying,
          { actorId: req.authUser!.discordId, guildId: ms.guildId, voiceChannelId: ms.voiceChannelId },
          saveDb
        );
      }
      saveDb();
      res.json({ bot: sanitizeBot(bot) });
      return;
    }

    if (action === 'skip') {
      const next = ms.queue.shift() || null;
      if (next) {
        await startMoviePlaybackInVoiceAndState(
          bot,
          next,
          { actorId: req.authUser!.discordId, guildId: ms.guildId, voiceChannelId: ms.voiceChannelId },
          saveDb
        );
      } else {
        ms.nowPlaying = null;
        ms.isPlaying = false;
        ms.isPaused = false;
        ms.activityInviteUrl = undefined;
        ms.updatedAt = new Date().toISOString();
        stopBotVoicePlayback(bot.id);
      }
      saveDb();
      res.json({ bot: sanitizeBot(bot) });
      return;
    }

    if (action === 'stop') {
      ms.nowPlaying = null;
      ms.queue = [];
      ms.isPlaying = false;
      ms.isPaused = false;
      ms.activityInviteUrl = undefined;
      ms.updatedAt = new Date().toISOString();
      stopBotVoicePlayback(bot.id);
      saveDb();
      res.json({ bot: sanitizeBot(bot) });
      return;
    }

    res.status(400).json({ error: 'Invalid movie control action.' });
  });

  app.post('/api/bots/:id/movies/activity', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id && b.userId === req.authUser!.id);
    if (!bot) {
      res.status(404).json({ error: 'Bot not found.' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    const ms = bot.movieState!;
    const voiceChannelId =
      (typeof req.body?.voiceChannelId === 'string' ? req.body.voiceChannelId.trim() : '') ||
      ms.voiceChannelId ||
      bot.voiceState?.channelId;
    const textChannelId =
      (typeof req.body?.textChannelId === 'string' ? req.body.textChannelId.trim() : '') || ms.textChannelId;
    if (!voiceChannelId || !/^\d{15,22}$/.test(voiceChannelId)) {
      res.status(400).json({ error: 'اختر روم صوتي (Voice Channel) أولاً لإنشاء جلسة المشاهدة.' });
      return;
    }
    const token = bot.encryptedToken ? decryptBotToken(bot.encryptedToken, TOKEN_SECRETS) : null;
    if (!token) {
      res.status(400).json({ error: 'توكن بوت الأفلام غير متوفر.' });
      return;
    }

    const rawAppUrl =
      (process.env.PUBLIC_URL || process.env.APP_URL || '').trim().replace(/\/$/, '') ||
      'https://ais-pre-vlfrxdyxnnwsqbykbjqou7-839484723719.europe-west2.run.app';
    const baseAppUrl = rawAppUrl.replace(/^(https?:\/\/)ais-dev-/i, '$1ais-pre-');
    const cinemaUrl = `${baseAppUrl}/?cinema=${encodeURIComponent(bot.id)}`;

    try {
      const inv = await createMovieWatchTogetherInvite(voiceChannelId, token, bot.botId);
      if (!inv) {
        res.status(400).json({
          error: 'تعذر إنشاء نشاط Watch Together من Discord. تأكد من صلاحية Create Invite للبوت في الروم الصوتي وتفعيل Activities في Discord Developer Portal.',
          cinemaUrl,
        });
        return;
      }
      const inviteUrl = inv.url;
      ms.voiceChannelId = voiceChannelId;
      ms.activityInviteUrl = inviteUrl;
      ms.activityMode = inv.mode;
      if (textChannelId) ms.textChannelId = textChannelId;
      ms.updatedAt = new Date().toISOString();
      saveDb();

      if (textChannelId && /^\d{15,22}$/.test(textChannelId)) {
        await sendDiscordPayload(textChannelId, token, {
          handled: true,
          reply:
            inv.mode === 'custom_site'
              ? `🎥 **جلسة مشاهدة موقعنا داخل الفويس جاهزة!**\n📺 **افتح موقعنا داخل الفويس الآن:** ${inviteUrl}\n🍿 **رابط المتصفح المباشر:** ${cinemaUrl}`
              : `🎥 **جلسة مشاهدة الفويس جاهزة!**\n📺 **Watch Together في الفويس:** ${inviteUrl}\n🍿 **غرفة السينما المتزامنة HD:** ${cinemaUrl}`,
          embeds: [
            {
              title: ms.nowPlaying ? `🎬 ${ms.nowPlaying.title}` : '🎥 غرفة مشاهدة الأفلام المباشرة',
              description:
                inv.mode === 'custom_site'
                  ? `اضغط على دعوة النشاط لفتح **موقعنا مباشرة** داخل الروم الصوتي <#${voiceChannelId}> ومشاهدة الفلم مع الأعضاء.`
                  : `اضغط على دعوة النشاط أدناه لفتح المشاهدة المشتركة داخل الروم الصوتي <#${voiceChannelId}> أو ادخل لغرفة السينما المتزامنة.`,
              color: 0xe11d48,
              ...(ms.nowPlaying?.posterUrl ? { thumbnail: { url: ms.nowPlaying.posterUrl } } : {}),
            },
          ],
        }).catch(() => undefined);
      }

      res.json({ ok: true, inviteUrl, mode: inv.mode, cinemaUrl, clientId: bot.botId });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'فشل الاتصال بخادم Discord لإنشاء جلسة الفويس.',
        cinemaUrl,
      });
    }
  });

  app.get('/api/cinema/resolve', (req, res) => {
    const botId = typeof req.query.botId === 'string' ? req.query.botId.trim() : '';
    const guildId = typeof req.query.guildId === 'string' ? req.query.guildId.trim() : '';
    const channelId = typeof req.query.channelId === 'string' ? req.query.channelId.trim() : '';
    const movieBots = db.bots.filter((b) => b.templateId === 'discord-movie-owner');

    let bot: StoredBot | undefined;
    if (botId) {
      bot = movieBots.find((b) => b.id === botId);
    }
    if (!bot && guildId) {
      const guildMatches = movieBots.filter(
        (b) =>
          b.movieState?.guildId === guildId ||
          b.movieState?.voiceGuildId === guildId ||
          b.voiceState?.guildId === guildId ||
          b.liveGuilds?.some((g) => g.guildId === guildId)
      );
      if (channelId) {
        bot = guildMatches.find(
          (b) => b.movieState?.voiceChannelId === channelId || b.voiceState?.channelId === channelId
        );
      }
      bot =
        bot ||
        guildMatches.find((b) => Boolean(b.movieState?.isPlaying && b.movieState?.nowPlaying)) ||
        guildMatches.find((b) => Boolean(b.movieState?.nowPlaying)) ||
        guildMatches[0];
    }
    if (!bot) {
      bot =
        movieBots.find((b) => Boolean(b.movieState?.isPlaying && b.movieState?.nowPlaying)) ||
        movieBots.find((b) => Boolean(b.movieState?.nowPlaying)) ||
        movieBots.find((b) => b.status === 'running') ||
        movieBots[0];
    }

    if (!bot) {
      const fallbackClientId =
        (process.env.DISCORD_CLIENT_ID || '').trim() ||
        db.bots.find((b) => b.platform === 'discord' && b.botId && /^\d{15,22}$/.test(b.botId))?.botId ||
        undefined;
      res.json({
        botId: 'default-cinema',
        clientId: fallbackClientId,
        botName: 'ايجيس Watch Together',
        nowPlaying: fallbackCinemaRoom.nowPlaying,
        isPlaying: fallbackCinemaRoom.isPlaying,
        isPaused: fallbackCinemaRoom.isPaused,
        volume: fallbackCinemaRoom.volume,
        queue: fallbackCinemaRoom.queue,
        guildId: guildId || undefined,
        voiceChannelId: channelId || undefined,
        updatedAt: fallbackCinemaRoom.updatedAt,
      });
      return;
    }
    ensureBotStatefulDefaults(bot);
    res.json({
      botId: bot.id,
      clientId: bot.botId,
      botName: bot.name,
      avatarUrl: bot.avatarUrl,
      nowPlaying: bot.movieState?.nowPlaying || null,
      isPlaying: Boolean(bot.movieState?.isPlaying),
      isPaused: Boolean(bot.movieState?.isPaused),
      volume: bot.movieState?.volume ?? 100,
      queue: bot.movieState?.queue || [],
      guildId: bot.movieState?.guildId,
      voiceChannelId: bot.movieState?.voiceChannelId,
      voiceConnected: Boolean(getVoiceSession(bot.id)),
      connectionMode: bot.connectionMode,
      activityInviteUrl: bot.movieState?.activityInviteUrl,
      activityMode: bot.movieState?.activityMode,
      updatedAt: bot.movieState?.updatedAt,
    });
  });

  app.get('/api/cinema/search', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
    const q = rawQ || 'batman';
    try {
      const movies = await searchRealMovies(q, 'Cinema Room');
      res.json({ movies });
    } catch {
      res.status(502).json({ movies: [], error: 'Failed to search movies.' });
    }
  });

  app.get('/api/cinema/poster', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const verified = await verifyMovieProxyHop(rawUrl, false);
    if (!verified) {
      res.status(403).end();
      return;
    }
    try {
      let currentUrl = verified.toString();
      let upstream: globalThis.Response | null = null;
      for (let hop = 0; hop < 4; hop++) {
        const resp = await fetch(currentUrl, { redirect: 'manual', signal: AbortSignal.timeout(8000) });
        if (resp.status >= 300 && resp.status < 400) {
          const loc = resp.headers.get('location');
          if (!loc) break;
          const nextHop = await verifyMovieProxyHop(new URL(loc, currentUrl).toString(), false);
          if (!nextHop) {
            res.status(403).end();
            return;
          }
          currentUrl = nextHop.toString();
          continue;
        }
        upstream = resp;
        break;
      }
      if (!upstream || !upstream.ok || !upstream.body) {
        res.status(502).end();
        return;
      }
      const ct = (upstream.headers.get('content-type') || '').toLowerCase();
      if (!ct.startsWith('image/')) {
        res.status(415).end();
        return;
      }
      res.setHeader('Content-Type', ct);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      const nodeStream = Readable.fromWeb(upstream.body as unknown as import('node:stream/web').ReadableStream);
      nodeStream.pipe(res);
    } catch {
      if (!res.headersSent) res.status(502).end();
    }
  });

  app.post('/api/cinema/control', async (req, res) => {
    const botId = typeof req.body?.botId === 'string' ? req.body.botId.trim() : '';
    const guildId = typeof req.body?.guildId === 'string' ? req.body.guildId.trim() : '';
    const action = typeof req.body?.action === 'string' ? req.body.action.trim() : '';
    const requestedBy =
      typeof req.body?.requestedBy === 'string' && req.body.requestedBy.trim()
        ? req.body.requestedBy.trim().slice(0, 48)
        : 'VC Viewer';

    if (botId === 'default-cinema') {
      if (action === 'play' || action === 'queue') {
        const rawMovie = req.body?.movie as MovieItem | undefined;
        if (!rawMovie?.streamUrl || !rawMovie?.title) {
          res.status(400).json({ error: 'Movie data required.' });
          return;
        }
        const verifiedStream = await verifyMovieProxyHop(rawMovie.streamUrl, true);
        if (!verifiedStream) {
          res.status(403).json({ error: 'Movie stream host is not allowlisted.' });
          return;
        }
        const cleanMovie: MovieItem = {
          id: String(rawMovie.id || `mov_${Date.now()}`).slice(0, 80),
          title: String(rawMovie.title).slice(0, 140),
          year: String(rawMovie.year || '2024').slice(0, 12),
          genre: String(rawMovie.genre || 'Cinema').slice(0, 40),
          durationSec: Math.max(30, Math.min(24000, Number(rawMovie.durationSec || 120))),
          posterUrl: typeof rawMovie.posterUrl === 'string' ? rawMovie.posterUrl.slice(0, 500) : '',
          streamUrl: verifiedStream.toString(),
          synopsis: typeof rawMovie.synopsis === 'string' ? rawMovie.synopsis.slice(0, 600) : '',
          source: rawMovie.source === 'archive' || rawMovie.source === 'itunes' ? rawMovie.source : 'custom',
          requestedBy,
          addedAt: new Date().toISOString(),
        };
        if (action === 'queue' && fallbackCinemaRoom.nowPlaying) {
          fallbackCinemaRoom.queue.push(cleanMovie);
        } else {
          fallbackCinemaRoom.nowPlaying = cleanMovie;
          fallbackCinemaRoom.isPlaying = true;
          fallbackCinemaRoom.isPaused = false;
        }
        fallbackCinemaRoom.updatedAt = new Date().toISOString();
      } else if (action === 'pause') {
        fallbackCinemaRoom.isPaused = true;
        fallbackCinemaRoom.updatedAt = new Date().toISOString();
      } else if (action === 'resume') {
        fallbackCinemaRoom.isPaused = false;
        fallbackCinemaRoom.updatedAt = new Date().toISOString();
      } else if (action === 'skip') {
        const next = fallbackCinemaRoom.queue.shift() || null;
        fallbackCinemaRoom.nowPlaying = next;
        fallbackCinemaRoom.isPlaying = Boolean(next);
        fallbackCinemaRoom.isPaused = false;
        fallbackCinemaRoom.updatedAt = new Date().toISOString();
      } else if (action === 'stop') {
        fallbackCinemaRoom.nowPlaying = null;
        fallbackCinemaRoom.queue = [];
        fallbackCinemaRoom.isPlaying = false;
        fallbackCinemaRoom.isPaused = false;
        fallbackCinemaRoom.updatedAt = new Date().toISOString();
      } else if (action === 'volume') {
        fallbackCinemaRoom.volume = Math.max(0, Math.min(200, Number(req.body?.volume ?? 100)));
        fallbackCinemaRoom.updatedAt = new Date().toISOString();
      }
      const fallbackClientId =
        (process.env.DISCORD_CLIENT_ID || '').trim() ||
        db.bots.find((b) => b.platform === 'discord' && b.botId && /^\d{15,22}$/.test(b.botId))?.botId ||
        undefined;
      res.json({
        botId: 'default-cinema',
        clientId: fallbackClientId,
        botName: 'ايجيس Watch Together',
        nowPlaying: fallbackCinemaRoom.nowPlaying,
        isPlaying: fallbackCinemaRoom.isPlaying,
        isPaused: fallbackCinemaRoom.isPaused,
        volume: fallbackCinemaRoom.volume,
        queue: fallbackCinemaRoom.queue,
        guildId: guildId || undefined,
        updatedAt: fallbackCinemaRoom.updatedAt,
      });
      return;
    }

    const bot = db.bots.find((b) => b.id === botId && b.templateId === 'discord-movie-owner');
    if (!bot) {
      res.status(404).json({ error: 'Cinema bot not found.' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    const ms = bot.movieState!;

    if (guildId && (bot.liveGuilds || []).length > 0) {
      const knownGuilds = new Set(
        [
          ms.guildId,
          ms.voiceGuildId,
          bot.voiceState?.guildId,
          ...(bot.liveGuilds || []).map((g) => g.guildId),
        ].filter(Boolean)
      );
      if (knownGuilds.size > 0 && !knownGuilds.has(guildId)) {
        res.status(403).json({ error: 'Guild mismatch for this Cinema room.' });
        return;
      }
    }

    if (action === 'play' || action === 'queue') {
      const rawMovie = req.body?.movie as MovieItem | undefined;
      if (!rawMovie?.streamUrl || !rawMovie?.title) {
        res.status(400).json({ error: 'Movie data required.' });
        return;
      }
      const verifiedStream = await verifyMovieProxyHop(rawMovie.streamUrl, true);
      if (!verifiedStream) {
        res.status(403).json({ error: 'Movie stream host is not allowlisted.' });
        return;
      }
      const cleanMovie: MovieItem = {
        id: String(rawMovie.id || `mov_${Date.now()}`).slice(0, 80),
        title: String(rawMovie.title).slice(0, 140),
        year: String(rawMovie.year || '2024').slice(0, 12),
        genre: String(rawMovie.genre || 'Cinema').slice(0, 40),
        durationSec: Math.max(30, Math.min(24000, Number(rawMovie.durationSec || 120))),
        posterUrl: typeof rawMovie.posterUrl === 'string' ? rawMovie.posterUrl.slice(0, 500) : '',
        streamUrl: verifiedStream.toString(),
        synopsis: typeof rawMovie.synopsis === 'string' ? rawMovie.synopsis.slice(0, 600) : '',
        source: rawMovie.source === 'archive' || rawMovie.source === 'itunes' ? rawMovie.source : 'custom',
        requestedBy,
        addedAt: new Date().toISOString(),
      };
      if (action === 'queue' && ms.nowPlaying) {
        ms.queue.push(cleanMovie);
        ms.updatedAt = new Date().toISOString();
        saveDb();
      } else {
        await startMoviePlaybackInVoiceAndState(
          bot,
          cleanMovie,
          {
            guildId: guildId || ms.guildId,
            voiceChannelId: ms.voiceChannelId || bot.voiceState?.channelId,
          },
          saveDb
        );
      }
    } else if (action === 'pause') {
      ms.isPaused = true;
      ms.updatedAt = new Date().toISOString();
      pauseBotVoice(bot.id);
      saveDb();
    } else if (action === 'resume') {
      ms.isPaused = false;
      ms.updatedAt = new Date().toISOString();
      const resumed = resumeBotVoice(bot.id);
      if (!resumed && ms.nowPlaying) {
        await startMoviePlaybackInVoiceAndState(
          bot,
          ms.nowPlaying,
          { guildId: guildId || ms.guildId, voiceChannelId: ms.voiceChannelId },
          saveDb
        );
      }
      saveDb();
    } else if (action === 'skip') {
      const next = ms.queue.shift() || null;
      if (next) {
        await startMoviePlaybackInVoiceAndState(
          bot,
          next,
          { guildId: guildId || ms.guildId, voiceChannelId: ms.voiceChannelId },
          saveDb
        );
      } else {
        ms.nowPlaying = null;
        ms.isPlaying = false;
        ms.isPaused = false;
        ms.activityInviteUrl = undefined;
        ms.activityMode = undefined;
        ms.updatedAt = new Date().toISOString();
        stopBotVoicePlayback(bot.id);
      }
      saveDb();
    } else if (action === 'stop') {
      ms.nowPlaying = null;
      ms.queue = [];
      ms.isPlaying = false;
      ms.isPaused = false;
      ms.activityInviteUrl = undefined;
      ms.activityMode = undefined;
      ms.updatedAt = new Date().toISOString();
      stopBotVoicePlayback(bot.id);
      saveDb();
    } else if (action === 'volume') {
      const vol = Math.max(0, Math.min(200, Number(req.body?.volume ?? 100)));
      ms.volume = vol;
      ms.updatedAt = new Date().toISOString();
      setVoiceVolume(bot.id, vol);
      saveDb();
    } else {
      res.status(400).json({ error: 'Invalid cinema control action.' });
      return;
    }

    res.json({
      botId: bot.id,
      clientId: bot.botId,
      botName: bot.name,
      avatarUrl: bot.avatarUrl,
      nowPlaying: ms.nowPlaying || null,
      isPlaying: Boolean(ms.isPlaying),
      isPaused: Boolean(ms.isPaused),
      volume: ms.volume ?? 100,
      queue: ms.queue || [],
      guildId: ms.guildId,
      voiceChannelId: ms.voiceChannelId,
      voiceConnected: Boolean(getVoiceSession(bot.id)),
      connectionMode: bot.connectionMode,
      activityInviteUrl: ms.activityInviteUrl,
      activityMode: ms.activityMode,
      updatedAt: ms.updatedAt,
    });
  });

  app.get('/api/cinema/:botId', (req, res) => {
    const bot = db.bots.find((b) => b.id === req.params.botId && b.templateId === 'discord-movie-owner');
    if (!bot) {
      res.status(404).json({ error: 'Cinema room not found.' });
      return;
    }
    ensureBotStatefulDefaults(bot);
    res.json({
      botId: bot.id,
      clientId: bot.botId,
      botName: bot.name,
      avatarUrl: bot.avatarUrl,
      nowPlaying: bot.movieState?.nowPlaying || null,
      isPlaying: Boolean(bot.movieState?.isPlaying),
      isPaused: Boolean(bot.movieState?.isPaused),
      volume: bot.movieState?.volume ?? 100,
      queue: bot.movieState?.queue || [],
      guildId: bot.movieState?.guildId,
      voiceChannelId: bot.movieState?.voiceChannelId,
      activityInviteUrl: bot.movieState?.activityInviteUrl,
      activityMode: bot.movieState?.activityMode,
      updatedAt: bot.movieState?.updatedAt,
    });
  });

  const handleAutolinePreview = (req: Request, res: Response) => {
    const rawStyle = typeof req.query.style === 'string' ? req.query.style.trim() : 'neon';
    const style = (['neon', 'silk', 'gold', 'double', 'wave'].includes(rawStyle) ? rawStyle : 'neon') as AutoLineStyle;
    const color = typeof req.query.color === 'string' ? req.query.color.trim() : '#38bdf8';
    const text = typeof req.query.text === 'string' ? req.query.text.trim().slice(0, 34) : '';
    const pngBuf = renderAutoLineDividerPng({ style, primaryHex: color, text });
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'no-store');
    res.send(pngBuf);
  };
  app.get('/api/owner/designer/autoline-preview', requireAuth, handleAutolinePreview);
  app.get('/api/designer/autoline-preview', handleAutolinePreview);

  const handleDesignerColors = (_req: Request, res: Response) => {
    res.json({
      colors: BRANDING_PACK_COLORS,
      templates: BRANDING_TEMPLATES_CATALOG,
      icons: BRANDING_ICON_CATALOG,
      total: BRANDING_PACK_COLORS.length,
    });
  };
  app.get('/api/owner/designer/colors', handleDesignerColors);
  app.get('/api/designer/colors', handleDesignerColors);

  const handleDesignerTemplates = (_req: Request, res: Response) => {
    res.json({
      templates: BRANDING_TEMPLATES_CATALOG,
      icons: BRANDING_ICON_CATALOG,
      colors: BRANDING_PACK_COLORS,
    });
  };
  app.get('/api/owner/designer/templates', handleDesignerTemplates);
  app.get('/api/designer/templates', handleDesignerTemplates);

  const parseDesignerInput = (body: Record<string, unknown> | undefined) => {
    const requestedTemplateId =
      typeof body?.templateId === 'string' && body.templateId.trim() ? body.templateId.trim() : 'classic-store';
    const tplMeta = resolveTemplateCatalogItem(requestedTemplateId);
    const templateId: BrandingTemplateId = tplMeta.id;

    const requestedIconId =
      typeof body?.iconSet === 'string' && body.iconSet.trim() ? body.iconSet.trim() : tplMeta.defaultIcon;
    const iconMeta = resolveIconCatalogItem(requestedIconId);
    const iconSet: BrandingIconSet = iconMeta.id;

    const resolvedColor = resolveDesignColor(
      typeof body?.color === 'string' && body.color.trim() ? body.color : tplMeta.defaultColorId
    );
    const validStyles = new Set<BrandingGradientStyle>(['silk', 'neon', 'gold-luxury', 'duotone', 'minimal']);
    const gradientStyle: BrandingPackStyle = validStyles.has(body?.gradientStyle as BrandingGradientStyle)
      ? (body?.gradientStyle as BrandingPackStyle)
      : tplMeta.defaultStyle || 'silk';

    const serverName =
      typeof body?.serverName === 'string' && body.serverName.trim()
        ? body.serverName.trim().slice(0, 32)
        : tplMeta.nameEn;
    const serverType =
      typeof body?.serverType === 'string' && body.serverType.trim()
        ? body.serverType.trim().slice(0, 28)
        : tplMeta.defaultSub;
    const arabicTag =
      typeof body?.arabicTag === 'string' ? body.arabicTag.trim().slice(0, 22) : tplMeta.nameAr;
    const stripText =
      typeof body?.stripText === 'string' ? body.stripText.trim().slice(0, 26) : tplMeta.defaultStrip;
    const greetingText =
      typeof body?.greetingText === 'string' ? body.greetingText.trim().slice(0, 36) : tplMeta.defaultGreeting;
    const descriptionText =
      typeof body?.descriptionText === 'string' ? body.descriptionText.trim().slice(0, 96) : tplMeta.descEn;

    const customPalette = {
      primaryHex:
        typeof body?.primaryHex === 'string' && body.primaryHex.trim()
          ? normalizeHex(body.primaryHex, resolvedColor.primaryHex)
          : resolvedColor.primaryHex,
      secondaryHex:
        typeof body?.secondaryHex === 'string' && body.secondaryHex.trim()
          ? normalizeHex(body.secondaryHex, resolvedColor.secondaryHex)
          : resolvedColor.secondaryHex,
      accentHex:
        typeof body?.accentHex === 'string' && body.accentHex.trim()
          ? normalizeHex(body.accentHex, resolvedColor.accentHex)
          : resolvedColor.accentHex,
      borderHex:
        typeof body?.borderHex === 'string' && body.borderHex.trim()
          ? normalizeHex(body.borderHex, resolvedColor.borderHex)
          : resolvedColor.borderHex,
      textHex:
        typeof body?.textHex === 'string' && body.textHex.trim()
          ? normalizeHex(body.textHex, '#ffffff')
          : '#ffffff',
      bgHex:
        typeof body?.bgHex === 'string' && body.bgHex.trim()
          ? normalizeHex(body.bgHex, '#0d0608')
          : '#0d0608',
      gradientStyle,
    };

    const renderInput = {
      serverName,
      serverType,
      colorInput: customPalette.primaryHex,
      templateId,
      arabicTag,
      stripText,
      greetingText,
      descriptionText,
      iconSet,
      customPalette,
    };
    return { resolvedColor, customPalette, renderInput };
  };

  const handleDesignerGenerate = (req: Request, res: Response) => {
    const { resolvedColor, customPalette, renderInput } = parseDesignerInput(req.body);
    const sheetBuf = renderBrandingSheetPng(renderInput);
    const avatarBuf = renderBrandingAvatarPng(renderInput);
    const bannerBuf = renderBrandingBannerPng(renderInput);
    const stripBuf = renderBrandingStripPng(renderInput);
    res.json({
      color: resolvedColor,
      customPalette,
      sheetDataUrl: `data:image/png;base64,${sheetBuf.toString('base64')}`,
      avatarDataUrl: `data:image/png;base64,${avatarBuf.toString('base64')}`,
      bannerDataUrl: `data:image/png;base64,${bannerBuf.toString('base64')}`,
      stripDataUrl: `data:image/png;base64,${stripBuf.toString('base64')}`,
    });
  };
  app.post('/api/owner/designer/generate', handleDesignerGenerate);
  app.post('/api/designer/generate', handleDesignerGenerate);

  const handleDesignerZip = (req: Request, res: Response) => {
    const { renderInput } = parseDesignerInput(req.body);
    const zip = buildBrandingZipBuffer(renderInput);
    const slug = renderInput.serverName.toLowerCase().replace(/[^a-z0-9-_]+/g, '-') || 'server-pack';
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Length', String(zip.length));
    res.setHeader('Content-Disposition', `attachment; filename="${slug}-branding-pack.zip"`);
    res.send(zip);
  };
  app.post('/api/owner/designer/zip', handleDesignerZip);
  app.post('/api/designer/zip', handleDesignerZip);

  const handleDesignerPostDiscord = async (req: AuthedRequest, res: Response) => {
    const botId = typeof req.body?.botId === 'string' ? req.body.botId.trim() : '';
    const channelId = typeof req.body?.channelId === 'string' ? req.body.channelId.trim() : '';
    if (!botId || !channelId) {
      res.status(400).json({ error: 'اختر البوت والروم المستهدف في الدسكورد.' });
      return;
    }
    const bot = db.bots.find((b) => b.id === botId && b.userId === req.authUser!.id);
    if (!bot || !bot.encryptedToken) {
      res.status(404).json({ error: 'البوت أو التوكن غير متاح.' });
      return;
    }
    const token = decryptBotToken(bot.encryptedToken, TOKEN_SECRETS);
    if (!token) {
      res.status(400).json({ error: 'تعذر فك تشفير توكن البوت.' });
      return;
    }
    const { resolvedColor, customPalette, renderInput } = parseDesignerInput(req.body);
    const sheetBuf = renderBrandingSheetPng(renderInput);
    const avatarBuf = renderBrandingAvatarPng(renderInput);
    const bannerBuf = renderBrandingBannerPng(renderInput);
    const stripBuf = renderBrandingStripPng(renderInput);
    const mentionId = req.authUser!.discordId && /^\d{15,22}$/.test(req.authUser!.discordId)
      ? `<@${req.authUser!.discordId}>`
      : req.authUser!.name;

    const sent = await sendDiscordPayload(channelId, token, {
      handled: true,
      reply: `${mentionId}\nالاسم: **${renderInput.serverName}**\nاللون: **${resolvedColor.nameAr} (${customPalette.primaryHex})**\nالقالب: **${renderInput.templateId}** · النمط: **${customPalette.gradientStyle}** | نوع السيرفر: **${renderInput.serverType}**`,
      fileAttachments: [
        { name: 'branding-pack-sheet.png', buffer: sheetBuf, mimeType: 'image/png' },
        { name: 'server-avatar.png', buffer: avatarBuf, mimeType: 'image/png' },
        { name: 'server-banner.png', buffer: bannerBuf, mimeType: 'image/png' },
        { name: 'channel-strip.png', buffer: stripBuf, mimeType: 'image/png' },
      ],
    });
    if (!sent?.id) {
      res.status(502).json({ error: 'فشل إرسال البكج إلى الروم المحدد (تأكد من صلاحيات البوت).' });
      return;
    }
    res.json({ ok: true, messageId: sent.id, color: resolvedColor });
  };
  app.post('/api/owner/designer/post-discord', requireAuth, handleDesignerPostDiscord);
  app.post('/api/designer/post-discord', requireAuth, handleDesignerPostDiscord);

  // ===== Bank Bot Config API =====
  app.patch('/api/bots/:id/bank-config', requireAuth, (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id);
    if (!bot || (bot.userId !== req.authUser!.id && req.authUser!.role !== 'owner')) {
      res.status(404).json({ error: 'البوت غير موجود.' });
      return;
    }
    if (bot.templateId !== 'discord-bank-pro') {
      res.status(400).json({ error: 'هذا الإعداد خاص ببوت البنك فقط.' });
      return;
    }
    const cfg = ensureBankDefaults(bot);
    const body = (req.body || {}) as Record<string, unknown>;
    if (typeof body.currencyName === 'string' && body.currencyName.trim()) {
      cfg.currencyName = body.currencyName.trim().slice(0, 24);
    }
    if (typeof body.currencySymbol === 'string' && body.currencySymbol.trim()) {
      cfg.currencySymbol = body.currencySymbol.trim().slice(0, 10);
    }
    if (body.startingBalance !== undefined) {
      cfg.startingBalance = Math.max(0, Math.min(1000000, Math.floor(Number(body.startingBalance) || 0)));
    }
    if (body.dailyAmount !== undefined) {
      cfg.dailyAmount = Math.max(10, Math.min(1000000, Math.floor(Number(body.dailyAmount) || 350)));
    }
    if (body.salaryAmount !== undefined) {
      cfg.salaryAmount = Math.max(10, Math.min(1000000, Math.floor(Number(body.salaryAmount) || 650)));
    }
    if (body.transferTaxPct !== undefined) {
      cfg.transferTaxPct = Math.max(0, Math.min(50, Math.floor(Number(body.transferTaxPct) || 0)));
    }
    if (typeof body.robEnabled === 'boolean') cfg.robEnabled = body.robEnabled;
    if (body.robSuccessRatePct !== undefined) {
      cfg.robSuccessRatePct = Math.max(5, Math.min(90, Math.floor(Number(body.robSuccessRatePct) || 45)));
    }
    if (typeof body.announcementChannelId === 'string') {
      cfg.announcementChannelId = body.announcementChannelId.trim().slice(0, 32);
    }
    if (body.shortcuts && typeof body.shortcuts === 'object') {
      const sc = body.shortcuts as Record<string, unknown>;
      for (const k of ['balance', 'daily', 'salary', 'deposit', 'withdraw', 'transfer', 'rob', 'top'] as const) {
        if (typeof sc[k] === 'string' && sc[k]!.trim()) {
          cfg.shortcuts[k] = sc[k]!.trim().slice(0, 20);
        }
      }
    }
    cfg.updatedAt = new Date().toISOString();
    saveDb();
    res.json({ bot: sanitizeBot(bot) });
  });

  // ===== Streak Bot Config API =====
  app.patch('/api/bots/:id/streak-config', requireAuth, (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id);
    if (!bot || (bot.userId !== req.authUser!.id && req.authUser!.role !== 'owner')) {
      res.status(404).json({ error: 'البوت غير موجود.' });
      return;
    }
    if (bot.templateId !== 'discord-streak-pro') {
      res.status(400).json({ error: 'هذا الإعداد خاص ببوت الستريك فقط.' });
      return;
    }
    const cfg = ensureStreakDefaults(bot);
    const body = (req.body || {}) as Record<string, unknown>;
    if (typeof body.currencyName === 'string' && body.currencyName.trim()) {
      cfg.currencyName = body.currencyName.trim().slice(0, 24);
    }
    if (typeof body.currencySymbol === 'string' && body.currencySymbol.trim()) {
      cfg.currencySymbol = body.currencySymbol.trim().slice(0, 10);
    }
    if (body.dailyReward !== undefined) {
      cfg.dailyReward = Math.max(1, Math.min(100000, Math.floor(Number(body.dailyReward) || 50)));
    }
    if (body.milestoneStep !== undefined) {
      cfg.milestoneStep = Math.max(2, Math.min(365, Math.floor(Number(body.milestoneStep) || 7)));
    }
    if (body.milestoneBonus !== undefined) {
      cfg.milestoneBonus = Math.max(0, Math.min(1000000, Math.floor(Number(body.milestoneBonus) || 250)));
    }
    if (typeof body.autoCountMessages === 'boolean') cfg.autoCountMessages = body.autoCountMessages;
    if (body.defaultFreezes !== undefined) {
      cfg.defaultFreezes = Math.max(0, Math.min(20, Math.floor(Number(body.defaultFreezes) || 2)));
    }
    if (typeof body.announcementChannelId === 'string') {
      cfg.announcementChannelId = body.announcementChannelId.trim().slice(0, 32);
    }
    if (body.shortcuts && typeof body.shortcuts === 'object') {
      const sc = body.shortcuts as Record<string, unknown>;
      for (const k of ['streak', 'claim', 'top', 'freeze', 'restore'] as const) {
        if (typeof sc[k] === 'string' && sc[k]!.trim()) {
          cfg.shortcuts[k] = sc[k]!.trim().slice(0, 20);
        }
      }
    }
    cfg.updatedAt = new Date().toISOString();
    saveDb();
    res.json({ bot: sanitizeBot(bot) });
  });

  // ===== Avatar & Auto-5min Profile Bot API =====
  app.patch('/api/bots/:id/avatar-config', requireAuth, (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id);
    if (!bot || (bot.userId !== req.authUser!.id && req.authUser!.role !== 'owner')) {
      res.status(404).json({ error: 'البوت غير موجود.' });
      return;
    }
    if (bot.templateId !== 'discord-avatar-auto') {
      res.status(400).json({ error: 'هذا الإعداد خاص ببوت الأفتار فقط.' });
      return;
    }
    const cfg = ensureAvatarDefaults(bot);
    const body = (req.body || {}) as Record<string, unknown>;
    if (typeof body.guildId === 'string') cfg.guildId = body.guildId.trim().slice(0, 32);
    if (typeof body.channelId === 'string') cfg.channelId = body.channelId.trim().slice(0, 32);
    const validCats = new Set(['all', 'matching', 'boys', 'girls', 'anime', 'dark', 'winter', 'minimal']);
    if (typeof body.category === 'string' && validCats.has(body.category)) {
      cfg.category = body.category as typeof cfg.category;
    }
    if (typeof body.autoEnabled === 'boolean') cfg.autoEnabled = body.autoEnabled;
    if (body.autoIntervalMin !== undefined) {
      cfg.autoIntervalMin = Math.max(5, Math.min(1440, Math.floor(Number(body.autoIntervalMin) || 5)));
    }
    if (typeof body.includeBanner === 'boolean') cfg.includeBanner = body.includeBanner;
    if (typeof body.includeCaption === 'boolean') cfg.includeCaption = body.includeCaption;
    if (body.shortcuts && typeof body.shortcuts === 'object') {
      const sc = body.shortcuts as Record<string, unknown>;
      for (const k of ['avatar', 'profile', 'banner', 'match'] as const) {
        if (typeof sc[k] === 'string' && sc[k]!.trim()) {
          cfg.shortcuts[k] = sc[k]!.trim().slice(0, 20);
        }
      }
    }
    if (Array.isArray(body.customItems)) {
      cfg.customItems = body.customItems
        .slice(0, 50)
        .map((raw, i) => {
          const item = raw as Record<string, unknown>;
          const avatarUrl = typeof item?.avatarUrl === 'string' ? item.avatarUrl.trim() : '';
          if (!/^https:\/\/[^\s]+$/i.test(avatarUrl)) return null;
          const cat = typeof item?.category === 'string' && validCats.has(item.category) && item.category !== 'all'
            ? item.category
            : 'matching';
          const bannerUrl =
            typeof item?.bannerUrl === 'string' && /^https:\/\/[^\s]+$/i.test(item.bannerUrl.trim())
              ? item.bannerUrl.trim()
              : undefined;
          return {
            id: typeof item?.id === 'string' && item.id ? item.id.slice(0, 40) : `av_${Date.now()}_${i}`,
            category: cat as Exclude<typeof cfg.category, 'all'>,
            title: typeof item?.title === 'string' && item.title.trim() ? item.title.trim().slice(0, 60) : `Profile #${i + 1}`,
            avatarUrl,
            bannerUrl,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));
    }
    cfg.updatedAt = new Date().toISOString();
    saveDb();

    // Hot-restart auto-5min scheduler immediately
    stopAvatarAutoScheduler(bot.id);
    if (cfg.autoEnabled && cfg.channelId && bot.status === 'running' && bot.encryptedToken) {
      const rawToken = decryptBotToken(bot.encryptedToken, TOKEN_SECRETS);
      if (rawToken) {
        startAvatarAutoScheduler(
          bot,
          async (chId, payload) => {
            await sendDiscordPayload(chId, rawToken, {
              handled: true,
              reply: payload.reply,
              embed: payload.embed,
              fileAttachments: payload.fileAttachments,
            });
          },
          saveDb
        );
      }
    }

    res.json({ bot: sanitizeBot(bot) });
  });

  app.post('/api/bots/:id/avatar/publish', requireAuth, async (req: AuthedRequest, res) => {
    const bot = db.bots.find((b) => b.id === req.params.id);
    if (!bot || (bot.userId !== req.authUser!.id && req.authUser!.role !== 'owner')) {
      res.status(404).json({ error: 'البوت غير موجود.' });
      return;
    }
    if (bot.templateId !== 'discord-avatar-auto') {
      res.status(400).json({ error: 'هذا الإجراء خاص ببوت الأفتار فقط.' });
      return;
    }
    const cfg = ensureAvatarDefaults(bot);
    const mode = (['avatar', 'profile', 'banner', 'match'].includes(req.body?.mode)
      ? req.body.mode
      : cfg.category === 'matching'
        ? 'match'
        : 'profile') as 'avatar' | 'profile' | 'banner' | 'match';
    const targetChannel = typeof req.body?.channelId === 'string' && req.body.channelId.trim()
      ? req.body.channelId.trim()
      : cfg.channelId || '';
    const payload = buildAvatarPublishPayload(bot, cfg.category, mode);
    saveDb();

    let discordSent = false;
    if (targetChannel && bot.encryptedToken) {
      const rawToken = decryptBotToken(bot.encryptedToken, TOKEN_SECRETS);
      if (rawToken) {
        const sent = await sendDiscordPayload(targetChannel, rawToken, {
          handled: true,
          reply: payload.reply,
          embed: payload.embed,
          fileAttachments: payload.fileAttachments,
        });
        discordSent = Boolean(sent?.id);
      }
    }

    res.json({
      ok: true,
      discordSent,
      title: payload.embed.title || 'Profile Pack',
      previews: payload.fileAttachments.map((f) => ({
        name: f.name,
        dataUrl: `data:${f.mimeType};base64,${f.buffer.toString('base64')}`,
      })),
      customImageUrl: payload.customItem?.avatarUrl,
      bot: sanitizeBot(bot),
    });
  });

  const verifiedVideoDownloadUrls = new Map<
    string,
    { url: string; filename: string; isHls?: boolean; expiresAt: number }
  >();

  async function verifyPublicHttpUrlForVideo(rawUrl: string): Promise<URL | null> {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      return null;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      isPrivateOrReservedIp(host)
    ) {
      return null;
    }
    try {
      const resolvedIps = await dns.lookup(host, { all: true });
      if (!resolvedIps.length || resolvedIps.some((entry) => isPrivateOrReservedIp(entry.address))) {
        return null;
      }
    } catch {
      return null;
    }
    return parsed;
  }

  async function fetchPublicSafeWithRedirects(
    startUrl: string,
    opts?: { method?: 'GET' | 'HEAD'; maxBytes?: number; timeoutMs?: number }
  ): Promise<{ finalUrl: string; contentType: string; text?: string; status: number } | null> {
    let current = startUrl;
    for (let hop = 0; hop < 5; hop++) {
      const verified = await verifyPublicHttpUrlForVideo(current);
      if (!verified) return null;
      const resp = await fetch(verified.toString(), {
        method: opts?.method || 'GET',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/json,video/*;q=0.9,*/*;q=0.8',
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(opts?.timeoutMs || 10_000),
      });
      if (resp.status >= 300 && resp.status < 400) {
        const loc = resp.headers.get('location');
        if (!loc) return null;
        current = new URL(loc, verified.toString()).toString();
        continue;
      }
      const ctype = (resp.headers.get('content-type') || '').toLowerCase();
      if (!resp.ok) {
        return { finalUrl: verified.toString(), contentType: ctype, status: resp.status };
      }
      if (opts?.method === 'HEAD' || ctype.startsWith('video/')) {
        return { finalUrl: verified.toString(), contentType: ctype, status: resp.status };
      }
      const reader = resp.body?.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      const cap = opts?.maxBytes || 1_200_000;
      if (reader) {
        while (total < cap) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            total += value.byteLength;
          }
        }
        try {
          await reader.cancel();
        } catch {
          // ignore
        }
      }
      const text = Buffer.concat(chunks).toString('utf8');
      return { finalUrl: verified.toString(), contentType: ctype, text, status: resp.status };
    }
    return null;
  }

  function extractVideoUrlsFromHtml(html: string, baseUrl: string) {
    const decodeHtmlEntities = (s: string) =>
      s
        .replace(/&amp;/g, '&')
        .replace(/&#x2F;/gi, '/')
        .replace(/&quot;/g, '"')
        .replace(/\\u002F/gi, '/')
        .replace(/\\u0026/gi, '&')
        .replace(/\\\//g, '/');

    const titleMatch =
      html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i) ||
      html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const coverMatch =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);

    const rawCandidates: Array<{ url: string; label: string }> = [];
    const seen = new Set<string>();
    const pushUrl = (raw: string, label: string) => {
      const cleaned = decodeHtmlEntities(raw).trim();
      if (!cleaned || cleaned.startsWith('data:') || cleaned.startsWith('blob:')) return;
      try {
        const abs = new URL(cleaned, baseUrl).toString();
        if (!/^https?:\/\//i.test(abs) || seen.has(abs)) return;
        seen.add(abs);
        rawCandidates.push({ url: abs, label });
      } catch {
        // ignore invalid relative url
      }
    };

    const metaPatterns = [
      /<meta[^>]+property=["']og:video:secure_url["'][^>]+content=["']([^"']+)["']/gi,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:video:secure_url["']/gi,
      /<meta[^>]+property=["']og:video(?::url)?["'][^>]+content=["']([^"']+)["']/gi,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:video(?::url)?["']/gi,
      /<meta[^>]+name=["']twitter:player:stream["'][^>]+content=["']([^"']+)["']/gi,
      /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:player:stream["']/gi,
    ];
    for (const pat of metaPatterns) {
      let m: RegExpExecArray | null;
      while ((m = pat.exec(html)) !== null) {
        pushUrl(m[1], 'Page Meta Video');
      }
    }

    const tagPatterns = [
      /<(?:video|source)[^>]+src=["']([^"']+)["']/gi,
      /"contentUrl"\s*:\s*"([^"]+)"/gi,
      /(https?:\\?\/\\?\/[^\s"'<>]+?\.(?:mp4|webm|m4v|mov|m3u8)(?:\?[^\s"'<>\\]*)?)/gi,
    ];
    for (const pat of tagPatterns) {
      let m: RegExpExecArray | null;
      while ((m = pat.exec(html)) !== null) {
        const u = m[1];
        const isHls = /\.m3u8/i.test(u);
        pushUrl(u, isHls ? 'HLS Stream -> MP4' : 'Extracted MP4 Video');
      }
    }

    const pageTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]).trim().slice(0, 90) : '';
    let coverUrl: string | undefined;
    if (coverMatch) {
      try {
        coverUrl = new URL(decodeHtmlEntities(coverMatch[1]).trim(), baseUrl).toString();
      } catch {
        // ignore invalid cover
      }
    }
    return { pageTitle, coverUrl, candidates: rawCandidates.slice(0, 12) };
  }

  function registerVerifiedVideoEntry(url: string, filename = 'aegis-cloud-nowatermark.mp4') {
    const dlId = crypto.randomBytes(8).toString('hex');
    const now = Date.now();
    for (const [k, v] of verifiedVideoDownloadUrls.entries()) {
      if (v.expiresAt < now) verifiedVideoDownloadUrls.delete(k);
    }
    const isHls = /\.m3u8(\?|$)/i.test(url);
    verifiedVideoDownloadUrls.set(dlId, {
      url,
      filename,
      isHls,
      expiresAt: now + 15 * 60_000,
    });
    return {
      downloadUrl: `/api/tools/video/download/${dlId}`,
      previewUrl: `/api/tools/video/download/${dlId}?preview=1`,
    };
  }

  app.post('/api/tools/video/fetch-nowm', async (req, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    const parsed = await verifyPublicHttpUrlForVideo(rawUrl);
    if (!parsed) {
      res.status(400).json({ error: 'الرابط غير صالح أو غير مسموح به.' });
      return;
    }

    const host = parsed.hostname.toLowerCase();
    const isTikTok = host === 'tiktok.com' || host.endsWith('.tiktok.com');
    const isTwitterX =
      host === 'x.com' ||
      host === 'twitter.com' ||
      host === 'www.twitter.com' ||
      host === 'mobile.twitter.com' ||
      host === 'fxtwitter.com' ||
      host === 'vxtwitter.com';

    try {
      let cleanTargetUrl = '';
      let title = 'Clean Video';
      let author: string | undefined;
      let durationSec: number | undefined;
      let coverUrl: string | undefined;
      let platform = 'Direct Video';
      const extraCandidates: Array<{ label: string; url: string; downloadUrl: string; previewUrl: string }> = [];

      if (isTikTok) {
        platform = 'TikTok (No Watermark)';
        const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(parsed.toString())}&hd=1`;
        const tikRes = await fetch(apiUrl, {
          headers: { 'User-Agent': 'AEGISCloud-Tools/1.0' },
          signal: AbortSignal.timeout(9000),
        });
        if (!tikRes.ok) {
          res.status(502).json({ error: 'تعذر الاتصال بخدمة سحب فيديو تيك توك حالياً.' });
          return;
        }
        const tikJson = (await tikRes.json()) as {
          code?: number;
          msg?: string;
          data?: {
            title?: string;
            duration?: number;
            cover?: string;
            play?: string;
            hdplay?: string;
            author?: { nickname?: string; unique_id?: string };
          };
        };
        const rawPlay = tikJson.data?.hdplay || tikJson.data?.play || '';
        if (tikJson.code !== 0 || !rawPlay) {
          res.status(422).json({ error: 'لم يتم العثور على فيديو صالح في هذا الرابط (تأكد أن الحساب عام).' });
          return;
        }
        const absPlay = new URL(rawPlay, 'https://www.tikwm.com').toString();
        const verifiedPlay = await verifyPublicHttpUrlForVideo(absPlay);
        if (!verifiedPlay) {
          res.status(403).json({ error: 'رابط الفيديو الناتج محظور أمنياً.' });
          return;
        }
        cleanTargetUrl = verifiedPlay.toString();
        title = (tikJson.data?.title || 'TikTok Clean Video').trim().slice(0, 90) || 'TikTok Clean Video';
        author = tikJson.data?.author?.nickname || tikJson.data?.author?.unique_id;
        durationSec = tikJson.data?.duration ? Math.round(tikJson.data.duration) : undefined;
        coverUrl = tikJson.data?.cover
          ? new URL(tikJson.data.cover, 'https://www.tikwm.com').toString()
          : undefined;
      } else if (isTwitterX) {
        const statusMatch = parsed.pathname.match(/\/([^/]+)\/status\/(\d+)/i);
        if (statusMatch) {
          const fxRes = await fetch(`https://api.fxtwitter.com/${statusMatch[1]}/status/${statusMatch[2]}`, {
            headers: { 'User-Agent': 'AEGISCloud-Tools/1.0' },
            signal: AbortSignal.timeout(9000),
          }).catch(() => null);
          if (fxRes?.ok) {
            const fxJson = (await fxRes.json().catch(() => ({}))) as {
              tweet?: {
                text?: string;
                author?: { name?: string; screen_name?: string };
                media?: {
                  videos?: Array<{ url?: string; thumbnail_url?: string; duration?: number }>;
                };
              };
            };
            const vids = fxJson.tweet?.media?.videos || [];
            if (vids.length > 0 && vids[0].url) {
              const verifiedVid = await verifyPublicHttpUrlForVideo(vids[0].url);
              if (verifiedVid) {
                cleanTargetUrl = verifiedVid.toString();
                platform = 'X / Twitter (Clean MP4)';
                title = (fxJson.tweet?.text || 'X Video').trim().slice(0, 90);
                author = fxJson.tweet?.author?.name || fxJson.tweet?.author?.screen_name;
                durationSec = vids[0].duration ? Math.round(vids[0].duration) : undefined;
                coverUrl = vids[0].thumbnail_url;
              }
            }
          }
        }
      } else if (/\.(mp4|m4v|webm|mov|m3u8)(\?|$)/i.test(parsed.pathname)) {
        cleanTargetUrl = parsed.toString();
        title = parsed.pathname.split('/').pop()?.slice(0, 80) || 'Direct Video';
        platform = /\.m3u8/i.test(cleanTargetUrl) ? 'HLS Stream -> MP4' : 'Direct Video';
      }

      // Universal Website / Video Page Extractor fallback
      if (!cleanTargetUrl) {
        const page = await fetchPublicSafeWithRedirects(parsed.toString(), { method: 'GET', maxBytes: 1_200_000, timeoutMs: 12_000 });
        if (page) {
          if (page.contentType.startsWith('video/')) {
            cleanTargetUrl = page.finalUrl;
            platform = 'Direct Video Stream';
            title = new URL(page.finalUrl).pathname.split('/').pop()?.slice(0, 80) || 'Direct Video';
          } else if (page.text) {
            const extracted = extractVideoUrlsFromHtml(page.text, page.finalUrl);
            const verifiedList: Array<{ label: string; url: string }> = [];
            for (const c of extracted.candidates) {
              const v = await verifyPublicHttpUrlForVideo(c.url);
              if (v) verifiedList.push({ label: c.label, url: v.toString() });
            }
            // Prefer MP4/WebM/MOV before M3U8
            verifiedList.sort((a, b) => {
              const aMp4 = /\.(mp4|m4v|webm|mov)(\?|$)/i.test(a.url) ? 0 : 1;
              const bMp4 = /\.(mp4|m4v|webm|mov)(\?|$)/i.test(b.url) ? 0 : 1;
              return aMp4 - bMp4;
            });
            if (verifiedList.length > 0) {
              cleanTargetUrl = verifiedList[0].url;
              platform = `Website Extractor (${parsed.hostname})`;
              title = extracted.pageTitle || `Video from ${parsed.hostname}`;
              coverUrl = extracted.coverUrl;
              for (const item of verifiedList.slice(0, 6)) {
                const links = registerVerifiedVideoEntry(item.url);
                extraCandidates.push({
                  label: item.label,
                  url: item.url,
                  ...links,
                });
              }
            }
          }
        }
      }

      if (!cleanTargetUrl) {
        res.status(422).json({
          error:
            'لم يتم العثور على ملف فيديو قابل للاستخراج في هذا الرابط. جرّب رابط تيك توك أو X أو رابط موقع يحتوي على مشغل فيديو مباشر، أو ارفع ملف الفيديو لإزالة العلامة.',
        });
        return;
      }

      const primaryLinks =
        extraCandidates.length > 0
          ? { downloadUrl: extraCandidates[0].downloadUrl, previewUrl: extraCandidates[0].previewUrl }
          : registerVerifiedVideoEntry(cleanTargetUrl);

      res.json({
        ok: true,
        title,
        author,
        durationSec,
        coverUrl,
        platform,
        downloadUrl: primaryLinks.downloadUrl,
        previewUrl: primaryLinks.previewUrl,
        ...(extraCandidates.length > 1 ? { candidates: extraCandidates } : {}),
      });
    } catch {
      res.status(502).json({ error: 'حدث خطأ أثناء جلب الفيديو بدون علامة مائية.' });
    }
  });

  app.get('/api/tools/video/download/:id', async (req, res) => {
    const entry = verifiedVideoDownloadUrls.get(req.params.id);
    if (!entry || entry.expiresAt < Date.now()) {
      res.status(404).json({ error: 'رابط التحميل منتهي الصلاحية، أعد الجلب مجدداً.' });
      return;
    }

    if (entry.isHls) {
      const verified = await verifyPublicHttpUrlForVideo(entry.url);
      if (!verified) {
        res.status(403).end();
        return;
      }
      res.status(200);
      res.setHeader('Content-Type', 'video/mp4');
      if (req.query.preview !== '1') {
        res.setHeader('Content-Disposition', `attachment; filename="${entry.filename}"`);
      }
      res.setHeader('Cache-Control', 'no-store');
      const ff = spawn(
        'ffmpeg',
        [
          '-y',
          '-i',
          verified.toString(),
          '-c',
          'copy',
          '-bsf:a',
          'aac_adtstoasc',
          '-movflags',
          'frag_keyframe+empty_moov',
          '-f',
          'mp4',
          'pipe:1',
        ],
        { shell: false }
      );
      ff.stdout.pipe(res);
      const killTimer = setTimeout(() => {
        try {
          ff.kill('SIGKILL');
        } catch {
          // ignore
        }
      }, 60_000);
      ff.on('close', () => {
        clearTimeout(killTimer);
        if (!res.writableEnded) res.end();
      });
      ff.on('error', () => {
        clearTimeout(killTimer);
        if (!res.headersSent) res.status(502).end();
      });
      req.on('close', () => {
        clearTimeout(killTimer);
        try {
          ff.kill('SIGKILL');
        } catch {
          // ignore
        }
      });
      return;
    }

    try {
      let currentUrl = entry.url;
      let upstream: globalThis.Response | null = null;
      const headers: Record<string, string> = {
        'User-Agent': 'Mozilla/5.0 (compatible; AEGISCloud-Tools/1.0)',
      };
      if (typeof req.headers.range === 'string' && /^bytes=\d*-\d*$/i.test(req.headers.range.trim())) {
        headers.Range = req.headers.range.trim();
      }
      for (let hop = 0; hop < 4; hop++) {
        const verified = await verifyPublicHttpUrlForVideo(currentUrl);
        if (!verified) {
          res.status(403).end();
          return;
        }
        const resp = await fetch(verified.toString(), {
          headers,
          redirect: 'manual',
          signal: AbortSignal.timeout(20_000),
        });
        if (resp.status >= 300 && resp.status < 400) {
          const loc = resp.headers.get('location');
          if (!loc) break;
          currentUrl = new URL(loc, verified.toString()).toString();
          continue;
        }
        upstream = resp;
        break;
      }

      if (!upstream || (!upstream.ok && upstream.status !== 206) || !upstream.body) {
        res.status(upstream?.status || 502).end();
        return;
      }

      res.status(upstream.status);
      res.setHeader('Content-Type', 'video/mp4');
      const len = upstream.headers.get('content-length');
      if (len) res.setHeader('Content-Length', len);
      const range = upstream.headers.get('content-range');
      if (range) res.setHeader('Content-Range', range);
      res.setHeader('Accept-Ranges', 'bytes');
      if (req.query.preview !== '1') {
        res.setHeader('Content-Disposition', `attachment; filename="${entry.filename}"`);
      }
      res.setHeader('Cache-Control', 'no-store');
      const stream = Readable.fromWeb(upstream.body as unknown as import('node:stream/web').ReadableStream);
      stream.pipe(res);
      req.on('close', () => stream.destroy());
    } catch {
      if (!res.headersSent) res.status(502).end();
    }
  });

  app.post(
    '/api/tools/video/clean-upload',
    express.raw({ type: ['application/octet-stream', 'video/*'], limit: '42mb' }),
    async (req, res) => {
      if (!Buffer.isBuffer(req.body) || req.body.length < 1024 || req.body.length > 42 * 1024 * 1024) {
        res.status(400).json({ error: 'حجم ملف الفيديو غير صالح (الحد الأقصى 40MB).' });
        return;
      }

      const mode = req.query.mode === 'crop' ? 'crop' : 'delogo';
      const rawCorner = typeof req.query.corner === 'string' ? req.query.corner : 'tiktok-edges';
      const corner = ['tiktok-edges', 'bottom-right', 'bottom-left', 'top-right', 'top-left'].includes(rawCorner)
        ? rawCorner
        : 'tiktok-edges';

      const baseDir = path.resolve(os.tmpdir(), 'iraq-video-clean');
      fs.mkdirSync(baseDir, { recursive: true });
      const tokenId = crypto.randomBytes(10).toString('hex');
      const inPath = path.resolve(baseDir, `${tokenId}-in.mp4`);
      const outPath = path.resolve(baseDir, `${tokenId}-out.mp4`);
      if (!inPath.startsWith(baseDir + path.sep) || !outPath.startsWith(baseDir + path.sep)) {
        res.status(400).json({ error: 'Invalid temporary file path.' });
        return;
      }

      try {
        fs.writeFileSync(inPath, req.body);

        const dims = await new Promise<{ w: number; h: number }>((resolve) => {
          const ffprobe = spawn(
            'ffprobe',
            ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'json', inPath],
            { shell: false }
          );
          let out = '';
          ffprobe.stdout.on('data', (d) => {
            out += d.toString();
          });
          ffprobe.on('close', () => {
            try {
              const parsed = JSON.parse(out) as { streams?: Array<{ width?: number; height?: number }> };
              const w = Math.max(160, Math.min(3840, Number(parsed.streams?.[0]?.width || 720)));
              const h = Math.max(160, Math.min(3840, Number(parsed.streams?.[0]?.height || 1280)));
              resolve({ w, h });
            } catch {
              resolve({ w: 720, h: 1280 });
            }
          });
          ffprobe.on('error', () => resolve({ w: 720, h: 1280 }));
        });

        let vf = 'crop=trunc(iw*0.88/2)*2:trunc(ih*0.88/2)*2';
        if (mode === 'delogo') {
          const boxW = Math.max(40, Math.min(dims.w - 16, Math.round(dims.w * 0.28)));
          const boxH = Math.max(24, Math.min(dims.h - 16, Math.round(dims.h * 0.09)));
          const padX = Math.max(4, Math.round(dims.w * 0.02));
          const padY = Math.max(4, Math.round(dims.h * 0.02));
          const rightX = Math.max(2, dims.w - boxW - padX);
          const bottomY = Math.max(2, dims.h - boxH - padY);
          if (corner === 'top-left') {
            vf = `delogo=x=${padX}:y=${padY}:w=${boxW}:h=${boxH}`;
          } else if (corner === 'top-right') {
            vf = `delogo=x=${rightX}:y=${padY}:w=${boxW}:h=${boxH}`;
          } else if (corner === 'bottom-left') {
            vf = `delogo=x=${padX}:y=${bottomY}:w=${boxW}:h=${boxH}`;
          } else if (corner === 'bottom-right') {
            vf = `delogo=x=${rightX}:y=${bottomY}:w=${boxW}:h=${boxH}`;
          } else {
            vf = `delogo=x=${padX}:y=${padY}:w=${boxW}:h=${boxH},delogo=x=${rightX}:y=${bottomY}:w=${boxW}:h=${boxH}`;
          }
        }

        const exitCode = await new Promise<number>((resolve, reject) => {
          const ff = spawn(
            'ffmpeg',
            [
              '-y',
              '-i',
              inPath,
              '-vf',
              vf,
              '-c:v',
              'libx264',
              '-preset',
              'ultrafast',
              '-crf',
              '22',
              '-c:a',
              'aac',
              '-movflags',
              '+faststart',
              outPath,
            ],
            { shell: false }
          );
          const killer = setTimeout(() => {
            try {
              ff.kill('SIGKILL');
            } catch {
              // ignore
            }
          }, 45_000);
          ff.on('error', (err) => {
            clearTimeout(killer);
            reject(err);
          });
          ff.on('close', (code) => {
            clearTimeout(killer);
            resolve(code ?? 1);
          });
        });

        if (exitCode !== 0 || !fs.existsSync(outPath)) {
          res.status(422).json({ error: 'تعذر معالجة الفيديو (تأكد أنه ملف MP4/MOV/WebM سليم).' });
          return;
        }

        const outStat = fs.statSync(outPath);
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Length', String(outStat.size));
        res.setHeader('Content-Disposition', 'attachment; filename="aegis-cloud-clean.mp4"');
        res.setHeader('Cache-Control', 'no-store');
        const readStream = fs.createReadStream(outPath);
        readStream.pipe(res);
        await new Promise<void>((resolve) => {
          readStream.on('close', () => resolve());
          readStream.on('error', () => resolve());
          res.on('close', () => resolve());
        });
      } catch {
        if (!res.headersSent) {
          res.status(500).json({ error: 'فشل تنظيف الفيديو على الخادم.' });
        }
      } finally {
        try {
          if (fs.existsSync(inPath)) fs.unlinkSync(inPath);
        } catch {
          // ignore
        }
        try {
          if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
        } catch {
          // ignore
        }
      }
    }
  );

  let wakeBotsHook: (() => void) | null = null;

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/uptime', (_req, res) => {
    wakeBotsHook?.();
    const runningBots = db.bots.filter((b) => b.status === 'running' || b.status === 'restarting').length;
    const activeRunners = db.bots.filter((b) => isBotRunnerActive(b.id)).length;
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      service: 'ايجيس 24/7 Keep-Alive',
      runningBots,
      activeRunners,
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // Vite middleware in dev / static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use((req, _res, next) => {
      if (req.method === 'GET' && req.path === '/' && !req.headers['sec-fetch-dest']?.toString().includes('script')) {
        recordSiteVisit(req, '/');
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '30d',
        immutable: true,
      })
    );
    app.use(
      express.static(distDir, {
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      recordSiteVisit(req, req.path || '/');
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(3000, '0.0.0.0', () => {
    console.log('ايجيس server listening on http://0.0.0.0:3000');
    const rawBaseUrl =
      (process.env.PUBLIC_URL || process.env.APP_URL || '').trim().replace(/\/$/, '') ||
      'https://ais-pre-vlfrxdyxnnwsqbykbjqou7-839484723719.europe-west2.run.app';
    const publicBaseUrl = rawBaseUrl.replace(/^(https?:\/\/)ais-dev-/i, '$1ais-pre-');
    setPublicAppBaseUrl(publicBaseUrl);

    registerLiveBotPresenceHook((userId, savedTokenId, payload) => {
      const saved = db.savedTokens.find((t) => t.id === savedTokenId && t.userId === userId);
      if (!saved || saved.tokenType !== 'bot') return false;
      const bot = db.bots.find(
        (b) =>
          b.userId === userId &&
          (b.id === saved.linkedBotId || (saved.discordId && b.botId === saved.discordId))
      );
      if (!bot) return false;
      return setLiveBotCustomPresence(bot.id, payload);
    });

    registerOwnerCurrencyHook(({ actorDiscordId, targetDiscordId, action, amount, reason, actorName, fromConsole }) => {
      const actorUser = db.users.find((u) => u.discordId === actorDiscordId || u.id === actorDiscordId);
      const isOwnerActor =
        Boolean(fromConsole) ||
        actorDiscordId === OWNER_DISCORD_ID ||
        isPermanentOwnerAccount(actorUser) ||
        actorUser?.role === 'owner';
      if (!isOwnerActor) {
        return { ok: false, error: 'هذا الأمر حصري لمالك منصة ايجيس فقط.' };
      }

      const targetUser = db.users.find((u) => u.discordId === targetDiscordId);
      if (action === 'check') {
        const pending = Number(db.pendingDiscordCredits?.[targetDiscordId] || 0);
        const liveBal = targetUser ? Number(targetUser.balance.toFixed(2)) : 0;
        return {
          ok: true,
          newBalance: Number((liveBal + pending).toFixed(2)),
          totalPending: pending,
          userName: targetUser?.name,
          registeredOnSite: Boolean(targetUser),
        };
      }

      const safeAmt = Number(Math.abs(amount || 0).toFixed(2));
      if (!Number.isFinite(safeAmt) || safeAmt <= 0 || safeAmt > 1000000) {
        return { ok: false, error: 'أدخل مبلغاً صحيحاً أكبر من 0.' };
      }

      const now = new Date().toISOString();
      if (targetUser) {
        targetUser.balance =
          action === 'add'
            ? Number((targetUser.balance + safeAmt).toFixed(2))
            : Number(Math.max(0, targetUser.balance - safeAmt).toFixed(2));
        db.transactions.unshift({
          id: `tx_${crypto.randomBytes(6).toString('hex')}`,
          userId: targetUser.id,
          type: action === 'add' ? 'topup' : 'purchase',
          method: 'Discord /addagc',
          descriptionAr:
            action === 'add'
              ? `إضافة ${safeAmt.toFixed(2)} AGC (${reason}) — ${actorName}`
              : `خصم ${safeAmt.toFixed(2)} AGC (${reason}) — ${actorName}`,
          descriptionEn:
            action === 'add'
              ? `Credited ${safeAmt.toFixed(2)} AGC (${reason}) by ${actorName}`
              : `Deducted ${safeAmt.toFixed(2)} AGC (${reason}) by ${actorName}`,
          amount: action === 'add' ? safeAmt : -safeAmt,
          createdAt: now,
        });
        saveDb();
        return {
          ok: true,
          newBalance: targetUser.balance,
          userName: targetUser.name,
          registeredOnSite: true,
        };
      }

      const curPending = Number(db.pendingDiscordCredits[targetDiscordId] || 0);
      const nextPending =
        action === 'add'
          ? Number((curPending + safeAmt).toFixed(2))
          : Number(Math.max(0, curPending - safeAmt).toFixed(2));
      if (nextPending > 0) {
        db.pendingDiscordCredits[targetDiscordId] = nextPending;
      } else {
        delete db.pendingDiscordCredits[targetDiscordId];
      }
      saveDb();
      return {
        ok: true,
        newBalance: nextPending,
        pendingAdded: action === 'add' ? safeAmt : 0,
        totalPending: nextPending,
        registeredOnSite: false,
      };
    });

    resumeAllRunningBots(db.bots, TOKEN_SECRETS, scheduleSaveDb);
    resumeAllSavedAccountStatuses(
      db.discordStatuses,
      (uid) => {
        const helperBot = db.bots.find(
          (b) => b.userId === uid && b.platform === 'discord' && b.botId && b.encryptedToken
        );
        return {
          appId: helperBot?.botId,
          botToken: helperBot?.encryptedToken
            ? decryptBotToken(helperBot.encryptedToken, TOKEN_SECRETS) || undefined
            : undefined,
        };
      },
      scheduleSaveDb
    );
    resumeAllVoicePins(db.discordVoicePins, scheduleSaveDb);

    for (const [uid, msync] of Object.entries(db.userMusicSync || {})) {
      if (!msync?.enabled || !msync.track) continue;
      const helperBot = db.bots.find(
        (b) => b.userId === uid && b.platform === 'discord' && b.botId && b.encryptedToken
      );
      const helperBotToken = helperBot?.encryptedToken
        ? decryptBotToken(helperBot.encryptedToken, TOKEN_SECRETS) || undefined
        : undefined;
      void syncUserAccountMusicPresence({
        userId: uid,
        presenceMode: msync.mode,
        savedTokenId: msync.savedTokenId,
        enabled: true,
        isPlaying: true,
        track: msync.track,
        positionSec: 0,
        appId: helperBot?.botId,
        botToken: helperBotToken,
        onStatusChange: (status) => {
          if (db.userMusicSync[uid]) {
            db.userMusicSync[uid].status = status;
            scheduleSaveDb();
          }
        },
      });
    }

    const resolveQuestMonitorTokenForBot = (bot: StoredBot): string | null => {
      const cfgTokId = bot.questConfig?.autoMonitorUserTokenId;
      const entry =
        (cfgTokId
          ? db.savedTokens.find(
              (t) => t.id === cfgTokId && t.userId === bot.userId && t.tokenType === 'user'
            )
          : undefined) ||
        db.savedTokens.find((t) => t.userId === bot.userId && t.tokenType === 'user');
      return entry ? decryptBotToken(entry.encryptedToken, TOKEN_SECRETS) : null;
    };

    registerQuestUserTokenResolver(resolveQuestMonitorTokenForBot);

    registerQuestActorTokenHooks({
      resolveForActor: (bot, discordActorId) => {
        const matchedSaved = db.savedTokens.find(
          (t) =>
            t.tokenType === 'user' &&
            t.discordId === discordActorId &&
            t.userId === bot.userId
        ) || db.savedTokens.find((t) => t.tokenType === 'user' && t.discordId === discordActorId);
        if (matchedSaved) {
          return decryptBotToken(matchedSaved.encryptedToken, TOKEN_SECRETS);
        }
        const botOwner = db.users.find((u) => u.id === bot.userId);
        if (botOwner?.discordId && botOwner.discordId === discordActorId) {
          return resolveQuestMonitorTokenForBot(bot);
        }
        return null;
      },
      saveForActor: (bot, _discordActorId, rawToken, account) => {
        const botOwner = db.users.find((u) => u.id === bot.userId);
        // Only persist into owner's savedTokens vault when this token belongs to the bot owner (not other server members)
        if (!botOwner || (botOwner.discordId && botOwner.discordId !== account.id)) {
          return;
        }
        upsertSavedTokenForUser({
          userId: bot.userId,
          rawToken,
          tokenType: 'user',
          discordId: account.id,
          username: account.username,
          globalName: account.globalName,
          avatarUrl: account.avatarUrl,
          source: 'vault',
        });
        scheduleSaveDb();
      },
      announceCompletion: async (bot, details) => {
        const res = await sendOwnerQuestAnnouncement(
          bot,
          'complete',
          {
            ...details,
            force: true,
          },
          TOKEN_SECRETS,
          scheduleSaveDb
        );
        if (!res.ok && details.fallbackChannelId && bot.encryptedToken) {
          const botTok = decryptBotToken(bot.encryptedToken, TOKEN_SECRETS);
          if (botTok) {
            const solveCount =
              (bot.questConfig?.completedLogs || []).filter(
                (l) =>
                  (details.userId && l.userId === details.userId) ||
                  (details.userTag && l.userTag === details.userTag)
              ).length || 1;
            await sendDiscordPayload(details.fallbackChannelId, botTok, {
              handled: true,
              reply: '',
              embeds: buildQuestCompleteEmbeds(details, bot, solveCount),
            });
          }
        }
      },
    });

    const activeQuestSweepIds = new Set<string>();
    const runAutoQuestDropSweep = async () => {
      const now = Date.now();
      for (const qBot of db.bots) {
        if (qBot.templateId !== 'discord-quests-owner') continue;
        if (qBot.status !== 'running' || !qBot.encryptedToken) continue;
        const owner = db.users.find((u) => u.id === qBot.userId);
        if (!owner || owner.role !== 'owner') continue;
        ensureBotStatefulDefaults(qBot);
        const cfg = qBot.questConfig;
        if (!cfg || cfg.notifyOnDrop === false || !cfg.questDropChannelId) continue;
        if (activeQuestSweepIds.has(qBot.id)) continue;

        const pollMin = Math.max(1, Math.min(30, Number(cfg.autoPollIntervalMin || 2)));
        const lastMs = cfg.lastScannedAt ? new Date(cfg.lastScannedAt).getTime() : 0;
        if (now - lastMs < pollMin * 60_000 - 5000) continue;

        const userTok = resolveQuestMonitorTokenForBot(qBot);
        if (!userTok) continue;

        activeQuestSweepIds.add(qBot.id);
        try {
          await checkOwnerQuestDropsWithToken(qBot, userTok, TOKEN_SECRETS, scheduleSaveDb);
        } catch (err) {
          if (qBot.questConfig) {
            qBot.questConfig.lastScannedAt = new Date().toISOString();
            qBot.questConfig.lastScanError = err instanceof Error ? err.message : 'Auto-scan error';
            scheduleSaveDb();
          }
        } finally {
          activeQuestSweepIds.delete(qBot.id);
        }
      }
    };

    setTimeout(() => void runAutoQuestDropSweep(), 12_000);
    setInterval(() => void runAutoQuestDropSweep(), 60_000);

    // 24/7 Bot Runner & Discord Presence Watchdog: keeps active bots alive across transient drops
    const lastWatchdogAttempt = new Map<string, number>();
    const runBotWatchdog = () => {
      const now = Date.now();
      for (const bot of db.bots) {
        if (bot.status !== 'running' && bot.status !== 'restarting') continue;
        if (isBotRunnerActive(bot.id)) continue;
        const prev = lastWatchdogAttempt.get(bot.id) || 0;
        if (now - prev < 15_000) continue;
        lastWatchdogAttempt.set(bot.id, now);
        void startBotRunner(bot, TOKEN_SECRETS, saveDb);
      }
    };
    wakeBotsHook = runBotWatchdog;
    setTimeout(runBotWatchdog, 4_000);
    setInterval(runBotWatchdog, 15_000);
  });
}

startServer();
