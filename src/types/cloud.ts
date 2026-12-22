export type Locale = 'ar' | 'en' | 'ku' | 'tr' | 'fr';
export type ThemeMode = 'dark' | 'light';

export type NavSection =
  | 'home'
  | 'host'
  | 'free-host'
  | 'maker'
  | 'tools'
  | 'design'
  | 'database'
  | 'store'
  | 'x'
  | 'cv'
  | 'account';

export type ServiceCategory = 'vps' | 'game' | 'bot-host' | 'web' | 'free';
export type PowerState = 'running' | 'stopped' | 'restarting';

export interface HostPlan {
  id: string;
  category: ServiceCategory;
  nameAr: string;
  nameEn: string;
  badgeAr?: string;
  badgeEn?: string;
  cpu: string;
  ramGb: number;
  storageGb: number;
  bandwidth: string;
  ddos: string;
  priceMonthly: number;
  isFree?: boolean;
  featuresAr: string[];
  featuresEn: string[];
}

export interface BotTemplate {
  id: string;
  platform: 'discord' | 'telegram';
  categoryKey: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  priceMonthly: number;
  defaultPrefix: string;
  modules: string[];
  ownerOnly?: boolean;
}

export interface StoreItem {
  id: string;
  category: 'bot' | 'web' | 'game' | 'script';
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  price: number;
  version: string;
  downloads: number;
  starterHtmlOrCode: string;
  fileName: string;
}

export interface StorePurchase {
  id: string;
  userId: string;
  itemId: string;
  itemName: string;
  pricePaid: number;
  licenseKey: string;
  createdAt: string;
}

export interface StorePurchaseRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userDiscordId?: string;
  itemId: string;
  itemNameAr: string;
  itemNameEn: string;
  price: number;
  note?: string;
  clientIp?: string;
  status: 'pending' | 'approved' | 'rejected';
  ownerNote?: string;
  dmDelivered?: boolean;
  licenseKey?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface UserPrivateMessage {
  id: string;
  userId: string;
  senderName: string;
  kind: 'store_approved' | 'store_rejected' | 'admin_notice' | 'system';
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  itemId?: string;
  licenseKey?: string;
  discordDmSent?: boolean;
  read: boolean;
  createdAt: string;
}

export type UserRole = 'user' | 'owner';

export interface NotificationPrefs {
  securityAlerts: boolean;
  billingInvoices: boolean;
  serviceUpdates: boolean;
}

export interface UserWorkspaceSnapshot {
  section: NavSection;
  accountTab?: string;
  toolsTab?: ToolTab;
  selectedBotId?: string;
  selectedServiceId?: string;
  selectedSavedTokenId?: string;
  lastAiRecordId?: string;
  labelAr: string;
  labelEn: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  discordId?: string;
  discordAuthConnected?: boolean;
  discordPresenceScopeGranted?: boolean;
  googleEmail?: string;
  firebaseUid?: string;
  avatarUrl?: string;
  balance: number;
  preferredRegion: string;
  twoFactorEnabled: boolean;
  emailNotifications?: NotificationPrefs;
  lastWorkspaceState?: UserWorkspaceSnapshot;
  lastIp?: string;
  knownIps?: string[];
  banned?: boolean;
  banReason?: string;
  bannedAt?: string;
  createdAt: string;
}

export interface CloudService {
  id: string;
  userId: string;
  name: string;
  category: ServiceCategory;
  planId: string;
  planName: string;
  region: string;
  status: PowerState;
  ip: string;
  port: number;
  cpuSpec: string;
  ramGb: number;
  storageGb: number;
  cpuUsage: number;
  ramUsageMb: number;
  priceMonthly: number;
  isFree: boolean;
  liveUrl?: string;
  expiresAt: string;
  createdAt: string;
  envVars: Record<string, string>;
  startupCommand?: string;
  mainFile?: string;
  runtime?: 'nodejs-22' | 'nodejs-20' | 'static-web';
  autoRestart?: boolean;
  logs: string[];
}

export interface SiteFileEntry {
  name: string;
  path: string;
  type: 'file' | 'dir';
  size: number;
  updatedAt: string;
}

export interface CustomBotCommand {
  trigger: string;
  reply: string;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  durationSec: number;
  artworkUrl: string;
  streamUrl: string;
  source: 'soundcloud' | 'itunes' | 'audius' | 'deezer';
  transcodingUrl?: string;
  webUrl?: string;
  requestedBy: string;
  addedAt: string;
}

export type MusicAudioFilter = 'off' | 'bassboost' | 'nightcore' | 'vaporwave' | '8d';

export interface BotMusicState {
  isPlaying: boolean;
  volume: number;
  isMuted?: boolean;
  previousVolume?: number;
  loopMode: 'off' | 'track' | 'queue';
  autoplay?: boolean;
  filter?: MusicAudioFilter;
  playbackTarget?: 'web' | 'voice' | 'both';
  presenceEnabled?: boolean;
  presenceMode?: 'auto' | 'oauth' | 'token';
  presenceTokenId?: string;
  presenceStatus?: string;
  nowPlaying: MusicTrack | null;
  queue: MusicTrack[];
  history?: MusicTrack[];
  voteSkipUsers?: string[];
  positionSec?: number;
  updatedAt?: string;
}

export interface AccountMusicSyncConfig {
  userId: string;
  enabled: boolean;
  mode: 'auto' | 'oauth' | 'token';
  savedTokenId?: string;
  status?: string;
  track?: MusicTrack | null;
  startedAtMs?: number;
  updatedAt: string;
}

export interface BotShopProduct {
  id: string;
  name: string;
  price: number;
  stock: number;
  deliveryPayload: string;
}

export interface BotTicketSelectOption {
  id: string;
  label: string;
  description: string;
  emoji: string;
}

export interface BotTicketConfig {
  guildId?: string;
  panelChannelId?: string;
  categoryId?: string;
  logChannelId?: string;
  adminRoleIds: string[];
  panelMode: 'button' | 'select' | 'normal';
  embedTitle: string;
  embedDescription: string;
  embedFooter: string;
  embedColorHex: string;
  embedThumbnailUrl?: string;
  embedImageUrl?: string;
  buttonLabel: string;
  buttonEmoji: string;
  buttonStyle: 'Primary' | 'Success' | 'Secondary' | 'Danger';
  selectPlaceholder: string;
  selectOptions: BotTicketSelectOption[];
  namingPattern: string;
  welcomeTitle: string;
  welcomeMessage: string;
  maxOpenPerUser: number;
  ticketCounter: number;
  deployedMessageId?: string;
  updatedAt?: string;
}

export interface BotSystemConfig {
  guildId?: string;
  logChannelId?: string;
  welcomeChannelId?: string;
  welcomeMessage?: string;
  goodbyeChannelId?: string;
  autoRoleId?: string;
  suggestionsChannelId?: string;
  taxRate?: number;
  antiLink?: boolean;
  antiInvite?: boolean;
  antiBot?: boolean;
  antiSpam?: boolean;
  antiMention?: boolean;
  antiNuke?: boolean;
  antiCaps?: boolean;
  wordFilterEnabled?: boolean;
  badWords?: string[];
  whitelistIds?: string[];
  blacklistIds?: string[];
  updatedAt?: string;
}

export interface BotAiConfig {
  enabledChannelIds: string[];
  replyOnMention: boolean;
  replyOnReply: boolean;
  allowImageGen: boolean;
  replyLanguage: 'auto' | 'ar' | 'en';
  personaPrompt: string;
  imageStylePrompt: string;
  imageAspectRatio: '1:1' | '16:9' | '9:16' | '4:3';
  updatedAt?: string;
}

export interface BotQuestConfig {
  guildId?: string;
  questDropChannelId?: string;
  questCompleteChannelId?: string;
  notifyOnDrop?: boolean;
  notifyOnComplete?: boolean;
  mentionMode?: 'none' | 'everyone' | 'here' | 'role';
  mentionRoleId?: string;
  autoMonitorUserTokenId?: string;
  autoPollIntervalMin?: number;
  lastScannedAt?: string;
  lastScanCount?: number;
  lastScanError?: string;
  announcedQuestIds?: string[];
  completedLogs?: Array<{
    id: string;
    userId?: string;
    userTag: string;
    questName: string;
    rewardName?: string;
    completedAt: string;
  }>;
  updatedAt?: string;
}

export type AutoLineStyle = 'neon' | 'silk' | 'gold' | 'double' | 'wave';

export interface BotAutoLineConfig {
  enabled: boolean;
  channelIds: string[];
  lineImageUrl?: string;
  lineText?: string;
  lineStyle?: AutoLineStyle;
  lineColorHex?: string;
  cooldownSec: number;
  deleteTrigger?: boolean;
  updatedAt?: string;
}

export interface BotCommandShortcut {
  id: string;
  alias: string;
  targetCommand: string;
  description?: string;
}

export interface BotBankAccount {
  userId: string;
  username: string;
  wallet: number;
  bank: number;
  lastDailyAt?: string;
  lastSalaryAt?: string;
  lastRobAt?: string;
  updatedAt: string;
}

export interface BotBankConfig {
  currencyName: string;
  currencySymbol: string;
  startingBalance: number;
  dailyAmount: number;
  salaryAmount: number;
  transferTaxPct: number;
  robEnabled: boolean;
  robSuccessRatePct: number;
  announcementChannelId?: string;
  shortcuts: {
    balance: string;
    daily: string;
    salary: string;
    deposit: string;
    withdraw: string;
    transfer: string;
    rob: string;
    top: string;
  };
  accounts?: Record<string, BotBankAccount>;
  updatedAt?: string;
}

export interface BotStreakAccount {
  userId: string;
  username: string;
  currentStreak: number;
  bestStreak: number;
  totalMessages: number;
  rewardBalance: number;
  freezesLeft: number;
  lastCheckInAt?: string;
  lastMessageAt?: string;
  updatedAt: string;
}

export interface BotStreakConfig {
  currencyName: string;
  currencySymbol: string;
  dailyReward: number;
  milestoneStep: number;
  milestoneBonus: number;
  announcementChannelId?: string;
  autoCountMessages: boolean;
  defaultFreezes: number;
  shortcuts: {
    streak: string;
    claim: string;
    top: string;
    freeze: string;
    restore: string;
  };
  accounts?: Record<string, BotStreakAccount>;
  updatedAt?: string;
}

export type AvatarCategory = 'all' | 'matching' | 'boys' | 'girls' | 'anime' | 'dark' | 'winter' | 'minimal';

export interface BotAvatarAsset {
  id: string;
  category: Exclude<AvatarCategory, 'all'>;
  title: string;
  avatarUrl: string;
  partnerAvatarUrl?: string;
  bannerUrl?: string;
}

export interface BotAvatarConfig {
  guildId?: string;
  channelId?: string;
  category: AvatarCategory;
  autoEnabled: boolean;
  autoIntervalMin: number;
  includeBanner: boolean;
  includeCaption: boolean;
  lastPublishedAt?: string;
  lastPublishedIndex?: number;
  publishedCount?: number;
  customItems?: BotAvatarAsset[];
  shortcuts: {
    avatar: string;
    profile: string;
    banner: string;
    match: string;
  };
  updatedAt?: string;
}

export interface MovieItem {
  id: string;
  title: string;
  year: string;
  genre: string;
  durationSec: number;
  posterUrl: string;
  streamUrl: string;
  synopsis: string;
  source: 'archive' | 'itunes' | 'custom';
  requestedBy: string;
  addedAt: string;
}

export interface BotMovieState {
  isPlaying: boolean;
  volume: number;
  isPaused?: boolean;
  nowPlaying: MovieItem | null;
  queue: MovieItem[];
  guildId?: string;
  textChannelId?: string;
  voiceChannelId?: string;
  voiceGuildId?: string;
  activityInviteUrl?: string;
  activityMode?: 'custom_site' | 'youtube_fallback';
  updatedAt?: string;
}

export type BrandingTemplateId = string;
export type BrandingIconSet = string;
export type BrandingGradientStyle = 'silk' | 'neon' | 'gold-luxury' | 'duotone' | 'minimal';

export interface BrandingTemplateCatalogItem {
  id: string;
  baseEngine: 'classic-store' | 'vision-bold' | 'vision-pro';
  category:
    | 'store'
    | 'system'
    | 'bank'
    | 'gaming'
    | 'winter'
    | 'royal'
    | 'cyber'
    | 'community'
    | 'media'
    | 'minimal';
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  defaultColorId: string;
  defaultStyle: BrandingGradientStyle;
  defaultIcon: string;
  defaultSub: string;
  defaultStrip: string;
  defaultGreeting: string;
  accentOrnament?: 'snow' | 'crown' | 'cyber' | 'bank' | 'shield' | 'flame' | 'none';
}

export interface BrandingIconCatalogItem {
  id: string;
  category: string;
  labelAr: string;
  labelEn: string;
}

export interface DesignPackColor {
  id: string;
  nameAr: string;
  nameEn: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  borderHex: string;
  textHex?: string;
  bgHex?: string;
  category: string;
}

export interface SiteVisitRecord {
  id: string;
  path: string;
  ip: string;
  userId?: string;
  userName?: string;
  userAgent?: string;
  visitedAt: string;
}

export interface SiteVisitStats {
  totalVisits: number;
  uniqueIps: number;
  todayVisits: number;
  lastVisitAt?: string;
}

export interface OwnerUserInspection {
  user: PublicUser;
  bots: CloudBot[];
  services: CloudService[];
  databases: CloudDatabase[];
  links: ShortLinkOrPaste[];
  purchases: StorePurchase[];
  tickets: SupportTicket[];
  transactions: BillingTransaction[];
  savedTokensCount: number;
  discordGuilds: Array<{
    guildId: string;
    guildName: string;
    botName: string;
    memberCount?: number;
  }>;
}

export interface BotGuildMetaResponse {
  guildId: string;
  guildName: string;
  roles: Array<{ id: string; name: string; color: number; position: number; managed: boolean }>;
  categories: Array<{ id: string; name: string }>;
  textChannels: Array<{ id: string; name: string; parentId?: string | null }>;
  voiceChannels: Array<{ id: string; name: string }>;
}

export interface BotTicketRecord {
  id: string;
  guildId?: string;
  channelId?: string;
  openerId?: string;
  openedBy: string;
  reason: string;
  categoryLabel?: string;
  status: 'open' | 'claimed' | 'closed';
  claimedBy?: string;
  claimedById?: string;
  closedBy?: string;
  transcriptSummary?: string;
  createdAt: string;
  closedAt?: string;
}

export interface BotGameProfile {
  coins: number;
  xp: number;
  level: number;
  lastDailyAt?: string;
}

export interface BotVoiceGuild {
  guildId: string;
  guildName: string;
  iconUrl?: string;
  memberCount?: number;
  voiceChannels: Array<{ id: string; name: string }>;
  textChannels: Array<{ id: string; name: string; parentId?: string | null }>;
  categories?: Array<{ id: string; name: string }>;
}

export interface BotVoiceState {
  connected: boolean;
  guildId?: string;
  guildName?: string;
  channelId?: string;
  channelName?: string;
  stay247: boolean;
  selfDeaf?: boolean;
  selfMute?: boolean;
  updatedAt?: string;
}

export interface BotGiveawayRecord {
  id: string;
  guildId?: string;
  channelId?: string;
  messageId?: string;
  prize: string;
  winnersCount: number;
  endsAt: string;
  participants: string[];
  ended: boolean;
  paused?: boolean;
  winners?: string[];
  hostName: string;
}

export interface BotWarningRecord {
  id: string;
  userId: string;
  reason: string;
  by: string;
  createdAt: string;
}

export interface CloudBot {
  id: string;
  userId: string;
  name: string;
  platform: 'discord' | 'telegram';
  templateId: string;
  templateName: string;
  prefix: string;
  activityText: string;
  avatarUrl?: string;
  status: PowerState;
  connectionMode: 'live' | 'sandbox';
  botUsername?: string;
  botId?: string;
  tokenMasked: string;
  guildsCount: number;
  pingMs: number;
  priceMonthly: number;
  modulesEnabled: string[];
  customCommands: CustomBotCommand[];
  commandShortcuts?: BotCommandShortcut[];
  musicState?: BotMusicState;
  voiceState?: BotVoiceState;
  liveGuilds?: BotVoiceGuild[];
  shopProducts?: BotShopProduct[];
  botTickets?: BotTicketRecord[];
  ticketConfig?: BotTicketConfig;
  systemConfig?: BotSystemConfig;
  aiConfig?: BotAiConfig;
  aiHistory?: Array<{
    id: string;
    role: 'user' | 'ai';
    text: string;
    imageDataUrl?: string;
    createdAt: string;
  }>;
  questConfig?: BotQuestConfig;
  autoLineConfig?: BotAutoLineConfig;
  bankConfig?: BotBankConfig;
  streakConfig?: BotStreakConfig;
  avatarConfig?: BotAvatarConfig;
  movieState?: BotMovieState;
  giveaways?: BotGiveawayRecord[];
  warnings?: BotWarningRecord[];
  gameProfiles?: Record<string, BotGameProfile>;
  gamesNoPrefixChannels?: string[];
  logs: string[];
  lastHeartbeatAt?: string;
  createdAt: string;
}

export interface DatabaseRecord {
  id: string;
  key: string;
  value: unknown;
  updatedAt: string;
}

export interface CloudDatabase {
  id: string;
  userId: string;
  name: string;
  engine: 'json-doc' | 'kv-store';
  region: string;
  apiKeyMasked: string;
  records: DatabaseRecord[];
  createdAt: string;
}

export interface ShortLinkOrPaste {
  id: string;
  userId: string;
  kind: 'link' | 'paste';
  slug: string;
  title: string;
  targetUrl?: string;
  content?: string;
  language?: string;
  clicks: number;
  createdAt: string;
}

export interface DeveloperCVProject {
  name: string;
  url: string;
  summary: string;
}

export interface DeveloperCV {
  userId: string;
  slug: string;
  fullName: string;
  headline: string;
  location: string;
  bio: string;
  skills: string[];
  emailPublic: string;
  githubUrl: string;
  discordTag: string;
  projects: DeveloperCVProject[];
  updatedAt: string;
}

export interface BillingTransaction {
  id: string;
  userId: string;
  type: 'topup' | 'purchase' | 'renewal';
  method: string;
  descriptionAr: string;
  descriptionEn: string;
  amount: number;
  createdAt: string;
}

export interface TicketMessage {
  id: string;
  sender: 'user' | 'staff';
  senderName: string;
  body: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  department: 'technical' | 'billing' | 'maker';
  priority: 'normal' | 'high' | 'urgent';
  subject: string;
  status: 'open' | 'answered' | 'closed';
  clientIp?: string;
  createdAt: string;
  updatedAt: string;
  messages: TicketMessage[];
}

export interface OwnerMultiIpAlert {
  ip: string;
  users: Array<{
    id: string;
    name: string;
    email: string;
    discordId?: string;
    banned?: boolean;
  }>;
}

export interface DiscordBadgeInfo {
  id: string;
  nameAr: string;
  nameEn: string;
  bit: number;
  unlocked: boolean;
  emoji: string;
  howToGetAr: string;
  howToGetEn: string;
}

export interface DiscordEmojiCatalogItem {
  id: string;
  name: string;
  category: string;
  labelAr: string;
  labelEn: string;
}

export interface ChannelDecorPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  textPrefix: string;
  textSep: string;
  voicePrefix: string;
  categoryPrefix: string;
}

export interface ServerBuilderPresetMeta {
  id: 'community' | 'academy' | 'gaming' | 'roblox';
  nameAr: string;
  nameEn: string;
  roles: Array<{ name: string; color: number; hoist: boolean }>;
  categories: Array<{ name: string; channels: Array<{ name: string; type: 0 | 2 }> }>;
}

export interface OwnerOverview {
  users: PublicUser[];
  services: CloudService[];
  bots: CloudBot[];
  tickets: SupportTicket[];
  transactions: BillingTransaction[];
  storeRequests?: StorePurchaseRequest[];
  bannedIps?: string[];
  multiIpAlerts?: OwnerMultiIpAlert[];
  databasesCount: number;
  linksCount: number;
  purchasesCount: number;
  visitStats?: SiteVisitStats;
  recentVisits?: SiteVisitRecord[];
}

export interface RegionOption {
  id: string;
  nameAr: string;
  nameEn: string;
  pingEstimate: string;
}

export interface SavedDiscordToken {
  id: string;
  userId: string;
  label: string;
  tokenType: 'bot' | 'user';
  discordId: string;
  username: string;
  globalName?: string;
  avatarUrl?: string;
  tokenMasked: string;
  source: 'vault' | 'bot-maker';
  linkedBotId?: string;
  createdAt: string;
  lastUsedAt: string;
}

export interface EncryptedVaultTokenBackup {
  id: string;
  label: string;
  tokenType: 'bot' | 'user';
  discordId: string;
  username: string;
  globalName?: string;
  avatarUrl?: string;
  tokenMasked: string;
  source: 'vault' | 'bot-maker';
  linkedBotId?: string;
  encryptedToken: string;
  createdAt?: string;
  lastUsedAt?: string;
}

export interface DiscordGuildSummary {
  id: string;
  name: string;
  iconUrl?: string;
  owner: boolean;
  permissions: string;
  memberCount?: number;
  hasAdmin: boolean;
}

export interface DiscordCloneResult {
  ok: boolean;
  sourceGuildName: string;
  targetGuildName: string;
  rolesCreated: number;
  categoriesCreated: number;
  channelsCreated: number;
  emojisCreated: number;
  profileUpdated: boolean;
  errors: string[];
  logs: string[];
}

export type DiscordActivityType = 0 | 1 | 2 | 3 | 4 | 5;
export type DiscordOnlineStatus = 'online' | 'idle' | 'dnd' | 'invisible';
export type DiscordPresencePlatform = 'desktop' | 'vr' | 'mobile' | 'embedded';

export interface DiscordAccountStatusConfig {
  id: string;
  userId: string;
  savedTokenId: string;
  tokenType?: 'user' | 'bot';
  platformHint?: DiscordPresencePlatform;
  enabled: boolean;
  onlineStatus: DiscordOnlineStatus;
  activityType: DiscordActivityType;
  name: string;
  details: string;
  state: string;
  streamUrl?: string;
  largeImageUrl?: string;
  customEmoji?: string;
  useTimestamps: boolean;
  statusState?: 'active' | 'connecting' | 'invalid-token' | 'disabled';
  updatedAt: string;
}

export interface CodeGenerationFile {
  name: string;
  language: string;
  robloxPath?: string;
  scriptType?: 'Script' | 'LocalScript' | 'ModuleScript' | 'MapBuilder';
  code: string;
}

export interface CodeGenerationRecord {
  id: string;
  userId?: string;
  studio: 'general' | 'roblox';
  prompt: string;
  language: string;
  title: string;
  summary: string;
  files: CodeGenerationFile[];
  setupSteps: string[];
  createdAt: string;
}

export interface DiscordVoicePinConfig {
  id: string;
  userId: string;
  savedTokenId: string;
  enabled: boolean;
  guildId: string;
  guildName?: string;
  channelId: string;
  channelName?: string;
  selfMute: boolean;
  selfDeaf: boolean;
  statusState?: 'pinned' | 'connecting' | 'invalid-token' | 'disabled';
  updatedAt: string;
}

export interface DiscordServerStats {
  id: string;
  name: string;
  description?: string;
  iconUrl?: string;
  bannerUrl?: string;
  ownerId?: string;
  createdAt: string;
  vanityUrlCode?: string;
  verificationLevel: number;
  boostCount: number;
  boostTier: number;
  memberCount: number;
  onlineCount: number;
  offlineCount: number;
  rolesCount: number;
  topRoles: Array<{ id: string; name: string; colorHex: string; hoist: boolean; position: number }>;
  channelsTotal: number;
  categoriesCount: number;
  textChannelsCount: number;
  voiceChannelsCount: number;
  stageChannelsCount: number;
  forumChannelsCount: number;
  announcementChannelsCount: number;
  emojisCount: number;
  animatedEmojisCount: number;
  stickersCount: number;
  invitesCount?: number | null;
  bansCount?: number | null;
  features: string[];
}

export type QuestSpeedMode = 'ultra-safe' | 'balanced-safe';

export interface DiscordQuestTaskInfo {
  type: string;
  label: string;
  targetSeconds: number;
  currentSeconds: number;
}

export interface DiscordQuestSummary {
  id: string;
  questName: string;
  gameTitle: string;
  publisher?: string;
  appId: string;
  taskType:
    | 'WATCH_VIDEO'
    | 'WATCH_VIDEO_ON_MOBILE'
    | 'PLAY_ON_DESKTOP'
    | 'PLAY_ON_MOBILE'
    | 'STREAM_ON_DESKTOP'
    | 'PLAY_ACTIVITY'
    | string;
  targetSeconds: number;
  currentSeconds: number;
  enrolled: boolean;
  enrolledAt?: string | null;
  completed: boolean;
  claimed: boolean;
  expiresAt: string;
  rewardName?: string;
  rewards?: string[];
  tasks?: DiscordQuestTaskInfo[];
  thumbnailUrl?: string;
  bannerUrl?: string;
  supported: boolean;
}

export interface DiscordQuestRunStatus {
  id: string;
  userId: string;
  savedTokenId: string;
  accountTag: string;
  questId: string;
  questName: string;
  taskType: string;
  speedMode: QuestSpeedMode;
  state: 'running' | 'completed' | 'stopped' | 'error';
  currentSeconds: number;
  targetSeconds: number;
  intervalSec: number;
  lastHeartbeatAt?: string;
  startedAt: string;
  finishedAt?: string;
  error?: string;
  logs: string[];
}

export type ToolTab =
  | 'vr'
  | 'status'
  | 'voicepin'
  | 'quests'
  | 'badges'
  | 'stats'
  | 'emojipack'
  | 'channeldecor'
  | 'serverbuilder'
  | 'dmclean'
  | 'linkcheck'
  | 'usergen'
  | 'videodl'
  | 'packagetext'
  | 'codegen'
  | 'roblox'
  | 'leave'
  | 'cloner'
  | 'vault'
  | 'embed'
  | 'network'
  | 'formatter'
  | 'cron';
