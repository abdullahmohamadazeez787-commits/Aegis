import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  Bot,
  Check,
  Clock,
  Code2,
  Copy,
  Crown,
  Eraser,
  Film,
  Gift,
  Glasses,
  Globe,
  Hammer,
  KeyRound,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Mic,
  Paintbrush,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Send,
  Server,
  Shield,
  Smile,
  Sparkles,
  Trash2,
  Trophy,
  UserCheck,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import type {
  DiscordCloneResult,
  DiscordGuildSummary,
  Locale,
  PublicUser,
  SavedDiscordToken,
  ToolTab,
} from '../types/cloud';
import { COPY } from '../data/i18n';
import { api } from '../lib/api';
import { addLocalDeletedTokenTombstones, notifyWorkspaceMutated } from '../lib/cloudSync';
import { patchResumeState, readResumeState, type ResumeState } from '../lib/resume';
import { AccountStatusTab } from './tools/AccountStatusTab';
import { MetaVrTab } from './tools/MetaVrTab';
import { VoicePinTab } from './tools/VoicePinTab';
import { QuestSuitePanel } from './tools/QuestSuitePanel';
import { ServerStatsTab } from './tools/ServerStatsTab';
import { AiCodeStudiosTab } from './tools/AiCodeStudiosTab';
import { VideoWatermarkTab } from './tools/VideoWatermarkTab';
import { PackageTextTab } from './tools/PackageTextTab';
import { DiscordExtendedToolsTab, type ExtendedToolId } from './tools/DiscordExtendedToolsTab';

type ToolCategory = 'all' | 'vr' | 'quests' | 'presence' | 'messaging' | 'servers' | 'dev';

interface ToolCatalogItem {
  id: ToolTab;
  category: Exclude<ToolCategory, 'all'>;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  icon: typeof Glasses;
}

const GENERAL_TOOLS_CATALOG: ToolCatalogItem[] = [
  {
    id: 'vr',
    category: 'vr',
    titleAr: 'وضع VR / نظارة ميتا',
    titleEn: 'Meta Quest VR Mode',
    descAr: 'اختر حسابك واضغط تفعيل لإظهار علامة نظارة ميتا الحقيقية بجانب اسمك 24/7.',
    descEn: 'Activate real Meta Quest 3 VR headset presence on your Discord account 24/7.',
    icon: Glasses,
  },
  {
    id: 'quests',
    category: 'quests',
    titleAr: 'الكويستات (Quests)',
    titleEn: 'Discord Quests',
    descAr: 'جلب مهام الكويستات في حسابك وإكمالها تلقائياً مع متابعة نسبة التقدم لكل مهمة.',
    descEn: 'Fetch active Discord Quests on your account and complete them automatically.',
    icon: Trophy,
  },
  {
    id: 'status',
    category: 'presence',
    titleAr: 'الحالة (Rich Presence)',
    titleEn: 'Rich Presence 24/7',
    descAr: 'اختر الحساب وحالة الاتصال (Streaming / يلعب / يستمع) وأدخل الاسم والوصف مباشرة.',
    descEn: 'Configure 24/7 Streaming, Playing, Listening, or Custom Status on your account.',
    icon: Radio,
  },
  {
    id: 'voicepin',
    category: 'presence',
    titleAr: 'الصوت (Voice 24/7)',
    titleEn: '24/7 Voice Pin',
    descAr: 'اختر الحساب وأدخل آيدي السيرفر وآيدي الروم الصوتي لتثبيت الاتصال 24/7.',
    descEn: 'Keep your Discord account or bot pinned inside a voice channel continuously.',
    icon: Mic,
  },
  {
    id: 'packagetext',
    category: 'messaging',
    titleAr: 'الكتابة على البكج والبنر',
    titleEn: 'Banner & Package Text',
    descAr: 'أضف نصوصاً وشعارات احترافية على البكجات والبنرات والصور بأي لون ولغة مع تصدير فوري.',
    descEn: 'Overlay crisp multi-language custom typography and logos onto banners and images.',
    icon: Paintbrush,
  },
  {
    id: 'stats',
    category: 'servers',
    titleAr: 'إحصائيات وبطاقة السيرفر',
    titleEn: 'Live Server Stats',
    descAr: 'عرض بيانات السيرفر والأعضاء والبوستات والحالة اللحظية عبر توكن الحساب أو البوت.',
    descEn: 'Inspect live Discord guild analytics, boosts, channels, and online counts.',
    icon: Activity,
  },
  {
    id: 'badges',
    category: 'presence',
    titleAr: 'شارات الحساب و HypeSquad',
    titleEn: 'Badges & HypeSquad',
    descAr: 'فحص الشارات المفعلة في حساب دسكورد وتغيير شارة HypeSquad Bravery/Brilliance/Balance.',
    descEn: 'Inspect account badges and update your Discord HypeSquad house.',
    icon: Award,
  },
  {
    id: 'cloner',
    category: 'servers',
    titleAr: 'نسخ السيرفرات (300+ رتبة)',
    titleEn: 'Full Server Cloner',
    descAr: 'انسخ الرتب والألوان والصلاحيات والأقسام والقنوات والإيموجيات من سيرفر إلى آخر بدقة.',
    descEn: 'Clone up to 300+ roles, permissions, categories, channels, and emojis between guilds.',
    icon: Shield,
  },
  {
    id: 'leave',
    category: 'servers',
    titleAr: 'مغادرة السيرفرات',
    titleEn: 'Server Manager & Leave',
    descAr: 'فصل السيرفرات المملوكة عن غير المملوكة ومغادرة السيرفرات غير المرغوبة دفعة واحدة.',
    descEn: 'Separate owned vs non-owned servers and bulk-leave unwanted Discord guilds.',
    icon: LogOut,
  },
  {
    id: 'dmclean',
    category: 'messaging',
    titleAr: 'تنظيف رسائل الخاص (DM)',
    titleEn: 'DM Message Cleaner',
    descAr: 'حذف رسائلك من المحادثات الخاصة بأمان وسرعة مع تحديد عدد الرسائل.',
    descEn: 'Clean your own sent direct messages safely with configurable limits.',
    icon: Eraser,
  },
  {
    id: 'serverbuilder',
    category: 'servers',
    titleAr: 'منشئ السيرفرات الجاهز',
    titleEn: 'Instant Server Builder',
    descAr: 'تجهيز سيرفرات دسكورد بقوالب متاجر أو قيمنق أو ستريمر مع الرتب والغرف تلقائياً.',
    descEn: 'Bootstrap complete Discord server structures for stores, gaming, or communities.',
    icon: Hammer,
  },
  {
    id: 'emojipack',
    category: 'messaging',
    titleAr: 'حزم 750 إيموجي + ZIP',
    titleEn: '750 Emojis + ZIP',
    descAr: 'سحب وحزم إيموجيات السيرفرات أو حزم التصميم الجاهزة في ملف مضغوط واحد.',
    descEn: 'Export and package server emojis into ready-to-use ZIP bundles.',
    icon: Smile,
  },
  {
    id: 'channeldecor',
    category: 'messaging',
    titleAr: 'زخرفة أسماء الرومات',
    titleEn: 'Channel Name Decorator',
    descAr: 'تنسيق وتزيين أسماء الرومات والأقسام برموز مرتبة وإعادة تسميتها في السيرفر.',
    descEn: 'Decorate and format Discord channel and category names cleanly.',
    icon: Sparkles,
  },
  {
    id: 'linkcheck',
    category: 'servers',
    titleAr: 'فاحص الروابط والتوكنات',
    titleEn: 'Link & Token Checker',
    descAr: 'التحقق من صلاحية روابط الدعوة وتوكنات البوتات والحسابات ومعرفة تفاصيلها.',
    descEn: 'Validate Discord invites, tokens, and inspect account properties.',
    icon: Link2,
  },
  {
    id: 'usergen',
    category: 'servers',
    titleAr: 'سحب يوزرات نادرة',
    titleEn: 'Rare Username Finder',
    descAr: 'توليد وفحص يوزرات دسكورد ثلاثية ورباعية وشبه نادرة متاحة أو مميزة.',
    descEn: 'Generate and check short rare Discord username combinations.',
    icon: UserCheck,
  },
  {
    id: 'videodl',
    category: 'messaging',
    titleAr: 'تحميل فيديو بدون علامة مائية',
    titleEn: 'No-Watermark Video',
    descAr: 'تنزيل مقاطع تيك توك وريلز بجودة أصلية بدون شعارات أو علامة مائية.',
    descEn: 'Download short videos cleanly without watermark overlays.',
    icon: Film,
  },
  {
    id: 'codegen',
    category: 'dev',
    titleAr: 'صانع الأكواد الذكي',
    titleEn: 'AI Code Studio',
    descAr: 'توليد سكربتات وبوتات ومشاريع برمجية متكاملة مع حفظ السجلات.',
    descEn: 'Generate complete production scripts and modules with persistent history.',
    icon: Code2,
  },
  {
    id: 'roblox',
    category: 'dev',
    titleAr: 'ستوديو مابات روبلوكس',
    titleEn: 'Roblox Studio Builder',
    descAr: 'بناء أنظمة Luau وسكربتات مابات روبلوكس جاهزة للتشغيل الفوري.',
    descEn: 'Build Luau game scripts and Roblox map systems ready to deploy.',
    icon: Crown,
  },
  {
    id: 'embed',
    category: 'messaging',
    titleAr: 'صانع Embed و Webhook',
    titleEn: 'Embed & Webhook Builder',
    descAr: 'تصميم رسائل Embed منسقة وإرسالها مباشرة إلى أي قناة عبر Webhook.',
    descEn: 'Design rich Discord embeds and push directly via Webhooks.',
    icon: Send,
  },
  {
    id: 'network',
    category: 'dev',
    titleAr: 'فحص DNS والمنافذ',
    titleEn: 'DNS & Port Probe',
    descAr: 'اختبار الاستجابة وزمن الوصول وسجلات DNS والمنافذ المفتوحة للسيرفرات.',
    descEn: 'Check live TCP port reachability, latency, and DNS A/MX records.',
    icon: Globe,
  },
  {
    id: 'formatter',
    category: 'dev',
    titleAr: 'منسق JSON و ENV',
    titleEn: 'JSON & ENV Formatter',
    descAr: 'تحويل ملفات .env وتنسيق وفحص صحة أكواد JSON في ثوانٍ.',
    descEn: 'Validate, pretty-print, minify JSON and convert .env configurations.',
    icon: Code2,
  },
  {
    id: 'cron',
    category: 'dev',
    titleAr: 'مولد Cron وأوامر التشغيل',
    titleEn: 'Cron & Startup Flags',
    descAr: 'إنشاء تعبيرات الجدولة وأوامر تشغيل Node و Python و Minecraft بذاكرة مخصصة.',
    descEn: 'Build cron schedules and optimized Node/Python/JVM startup commands.',
    icon: Clock,
  },
  {
    id: 'vault',
    category: 'servers',
    titleAr: 'خزنة التوكنات المحفوظة',
    titleEn: 'Encrypted Token Vault',
    descAr: 'حفظ وإدارة جميع توكنات حساباتك وبوتاتك بشكل دائم ومشفر لإعادة الاستخدام.',
    descEn: 'Store and manage encrypted Discord user & bot tokens permanently.',
    icon: KeyRound,
  },
];

interface ToolsViewProps {
  locale: Locale;
  user: PublicUser | null;
  initialTab?: ToolTab;
  onWorkspaceUpdated?: (snap: ResumeState | null) => void;
  onRequireAuth: () => void;
}

export function ToolsView({
  locale,
  user,
  initialTab,
  onWorkspaceUpdated,
  onRequireAuth,
}: ToolsViewProps) {
  const t = COPY[locale];
  const [activeTab, setActiveTab] = useState<ToolTab>(() => {
    const candidate = initialTab || readResumeState()?.toolsTab || 'vr';
    return candidate;
  });
  const [viewMode, setViewMode] = useState<'catalog' | 'tool'>(() => (initialTab ? 'tool' : 'catalog'));
  const [toolSearch, setToolSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ToolCategory>('all');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showAddAccountModal, setShowAddAccountModal] = useState(false);
  const [pingMs, setPingMs] = useState<number>(42);
  const [activeStatusMap, setActiveStatusMap] = useState<{ vr: boolean; status: boolean; voicepin: boolean }>({
    vr: false,
    status: false,
    voicepin: false,
  });

  const [lastAiRecordId, setLastAiRecordId] = useState<string | undefined>(
    () => readResumeState()?.lastAiRecordId
  );

  // Shared Saved Discord Tokens Vault + Active Service Token
  const [savedTokens, setSavedTokens] = useState<SavedDiscordToken[]>([]);
  const [loadingTokens, setLoadingTokens] = useState(false);
  const [activeTokenSource, setActiveTokenSource] = useState<'saved' | 'new'>('saved');
  const [selectedSavedTokenId, setSelectedSavedTokenId] = useState('');
  const [serviceTokenInput, setServiceTokenInput] = useState('');
  const [serviceTokenType, setServiceTokenType] = useState<'auto' | 'bot' | 'user'>('auto');
  const [saveNewTokenOnInspect, setSaveNewTokenOnInspect] = useState(true);

  // Vault Add Form
  const [vaultLabel, setVaultLabel] = useState('');
  const [vaultToken, setVaultToken] = useState('');
  const [vaultType, setVaultType] = useState<'auto' | 'bot' | 'user'>('auto');
  const [vaultBusy, setVaultBusy] = useState(false);
  const [serviceNotice, setServiceNotice] = useState<string | null>(null);
  const [serviceError, setServiceError] = useState<string | null>(null);

  // Inspected Account & Guilds Split (Owned vs Non-Owned)
  const [inspectedAccount, setInspectedAccount] = useState<{
    id: string;
    username: string;
    globalName?: string;
    avatarUrl?: string;
    bot: boolean;
  } | null>(null);
  const [allGuilds, setAllGuilds] = useState<DiscordGuildSummary[]>([]);
  const [ownedGuilds, setOwnedGuilds] = useState<DiscordGuildSummary[]>([]);
  const [nonOwnedGuilds, setNonOwnedGuilds] = useState<DiscordGuildSummary[]>([]);
  const [guildSearch, setGuildSearch] = useState('');
  const [selectedLeaveIds, setSelectedLeaveIds] = useState<string[]>([]);
  const [inspectingGuilds, setInspectingGuilds] = useState(false);
  const [leavingGuilds, setLeavingGuilds] = useState(false);
  const [leaveOutcome, setLeaveOutcome] = useState<{
    leftCount: number;
    failedCount: number;
    results: Array<{ guildId: string; guildName: string; ok: boolean; error?: string }>;
  } | null>(null);
  const [brokenIcons, setBrokenIcons] = useState<Record<string, boolean>>({});

  // Server Cloner State
  const [sourceMode, setSourceMode] = useState<'list' | 'manual'>('list');
  const [targetMode, setTargetMode] = useState<'list' | 'manual'>('list');
  const [sourceGuildId, setSourceGuildId] = useState('');
  const [targetGuildId, setTargetGuildId] = useState('');
  const [useSeparateTargetToken, setUseSeparateTargetToken] = useState(false);
  const [targetSavedTokenId, setTargetSavedTokenId] = useState('');
  const [targetRawToken, setTargetRawToken] = useState('');
  const [cloneProfile, setCloneProfile] = useState(true);
  const [cloneRoles, setCloneRoles] = useState(true);
  const [cloneChannels, setCloneChannels] = useState(true);
  const [cloneEmojis, setCloneEmojis] = useState(false);
  const [clearTargetFirst, setClearTargetFirst] = useState(false);
  const [cloningServer, setCloningServer] = useState(false);
  const [cloneResult, setCloneResult] = useState<DiscordCloneResult | null>(null);

  // 1. Discord Embed Builder state
  const [embedAuthor, setEmbedAuthor] = useState('ايجيس System');
  const [embedTitle, setEmbedTitle] = useState(
    locale === 'ar' ? 'تحديث الخوادم والخدمات السحابية' : 'Cloud Cluster Status Update'
  );
  const [embedDesc, setEmbedDesc] = useState(
    locale === 'ar'
      ? 'تم ترقية عقدة AEGIS السحابية بأقراص NVMe Gen4 وحماية DDoS مطوّرة.'
      : 'ايجيس compute node has been upgraded with NVMe Gen4 storage and enhanced L7 mitigation.'
  );
  const [embedColor, setEmbedColor] = useState('#dc2626');
  const [embedFooter, setEmbedFooter] = useState('Powered by ايجيس');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookStatus, setWebhookStatus] = useState<string | null>(null);
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  // 2. Network DNS & Port Checker state
  const [targetHost, setTargetHost] = useState('discord.com');
  const [targetPort, setTargetPort] = useState('443');
  const [checkingNet, setCheckingNet] = useState(false);
  const [netError, setNetError] = useState<string | null>(null);
  const [netResult, setNetResult] = useState<{
    host: string;
    port: number;
    addresses: string[];
    mx: string[];
    open: boolean;
    latencyMs: number;
    detail: string;
  } | null>(null);

  // 3. JSON / ENV Formatter state
  const [rawCode, setRawCode] = useState(
    '{\n  "service": "aegis-cloud-bot",\n  "region": "eu-west2",\n  "uptimeGuard": true\n}'
  );
  const [formatOutput, setFormatOutput] = useState<string | null>(null);
  const [formatError, setFormatError] = useState<string | null>(null);

  // 4. Cron & Startup Builder state
  const [cronMinute, setCronMinute] = useState('0');
  const [cronHour, setCronHour] = useState('*/6');
  const [cronDay, setCronDay] = useState('*');
  const [runtimeType, setRuntimeType] = useState<'node' | 'python' | 'minecraft'>('node');
  const [entryFile, setEntryFile] = useState('index.js');
  const [ramLimitGb, setRamLimitGb] = useState('4');

  const inspectByPayload = useCallback(
    async (payload: { savedTokenId?: string; token?: string; tokenType?: 'auto' | 'bot' | 'user'; saveToken?: boolean }) => {
      if (!user) return;
      setInspectingGuilds(true);
      setServiceError(null);
      setServiceNotice(null);
      setLeaveOutcome(null);
      try {
        const res = await api.inspectDiscordTools(payload);
        setInspectedAccount(res.account);
        setAllGuilds(res.guilds.all);
        setOwnedGuilds(res.guilds.owned);
        setNonOwnedGuilds(res.guilds.nonOwned);
        setSelectedLeaveIds([]);
        if (res.guilds.all.length > 0) {
          setSourceGuildId((prev) =>
            prev && res.guilds.all.some((g) => g.id === prev) ? prev : res.guilds.all[0].id
          );
        }
        const adminTargets = res.guilds.all.filter((g) => g.hasAdmin || g.owner);
        if (adminTargets.length > 0) {
          setTargetGuildId((prev) => {
            if (prev && adminTargets.some((g) => g.id === prev)) return prev;
            const pick = adminTargets.find((g) => g.id !== res.guilds.all[0]?.id) || adminTargets[0];
            return pick.id;
          });
        }
        if (res.savedToken) {
          setSavedTokens((prev) => {
            const exists = prev.some((t) => t.id === res.savedToken!.id);
            return exists
              ? prev.map((t) => (t.id === res.savedToken!.id ? res.savedToken! : t))
              : [res.savedToken!, ...prev];
          });
          setSelectedSavedTokenId(res.savedToken.id);
          setActiveTokenSource('saved');
          setServiceTokenInput('');
          notifyWorkspaceMutated();
        }
      } catch (err) {
        setServiceError(err instanceof Error ? err.message : 'Failed to inspect servers');
      } finally {
        setInspectingGuilds(false);
      }
    },
    [user]
  );

  const loadVaultTokens = useCallback(async (autoInspect = true) => {
    if (!user) {
      setSavedTokens([]);
      return;
    }
    setLoadingTokens(true);
    try {
      const res = await api.listSavedTokens();
      setSavedTokens(res.tokens);
      if (res.tokens.length > 0) {
        const resumeTokId = readResumeState()?.selectedSavedTokenId;
        const chosenId =
          (resumeTokId && res.tokens.some((t) => t.id === resumeTokId) ? resumeTokId : '') ||
          res.tokens[0].id;
        setSelectedSavedTokenId((prev) => (prev && res.tokens.some((t) => t.id === prev) ? prev : chosenId));
        setActiveTokenSource('saved');
        if (autoInspect) {
          void inspectByPayload({ savedTokenId: chosenId });
        }
      } else {
        setActiveTokenSource('new');
      }
    } catch {
      setSavedTokens([]);
    } finally {
      setLoadingTokens(false);
    }
  }, [user?.id, inspectByPayload]);

  useEffect(() => {
    loadVaultTokens(true);
  }, [loadVaultTokens]);

  useEffect(() => {
    let active = true;
    const measurePing = async () => {
      const started = performance.now();
      try {
        await fetch('/api/uptime', { cache: 'no-store' });
        if (active) setPingMs(Math.max(12, Math.round(performance.now() - started)));
      } catch {
        // ignore ping failure
      }
    };
    void measurePing();
    const timer = window.setInterval(() => void measurePing(), 20000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setActiveStatusMap({ vr: false, status: false, voicepin: false });
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const [stRes, vpRes] = await Promise.all([
          api.getAccountStatuses().catch(() => ({ statuses: [] })),
          api.getVoicePins().catch(() => ({ pins: [] })),
        ]);
        if (cancelled) return;
        const vrOn = stRes.statuses.some((s) => s.enabled && s.platformHint === 'vr');
        const stOn = stRes.statuses.some((s) => s.enabled && s.platformHint !== 'vr');
        const vpOn = vpRes.pins.some((p) => p.enabled);
        setActiveStatusMap({ vr: vrOn, status: stOn, voicepin: vpOn });
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, viewMode]);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
      setViewMode('tool');
    }
  }, [initialTab]);

  useEffect(() => {
    if (!user) return;
    const snap = patchResumeState({
      userId: user.id,
      section: 'tools',
      toolsTab: activeTab,
      ...(selectedSavedTokenId ? { selectedSavedTokenId } : {}),
      ...(lastAiRecordId ? { lastAiRecordId } : {}),
    });
    if (snap) onWorkspaceUpdated?.(snap);
  }, [user?.id, activeTab, selectedSavedTokenId, lastAiRecordId]);

  const buildAuthPayload = () => {
    if (activeTokenSource === 'saved' && selectedSavedTokenId) {
      return { savedTokenId: selectedSavedTokenId };
    }
    return {
      token: serviceTokenInput.trim(),
      tokenType: serviceTokenType,
      saveToken: saveNewTokenOnInspect,
    };
  };

  const handleSaveVaultToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!vaultToken.trim()) return;
    setVaultBusy(true);
    setServiceError(null);
    setServiceNotice(null);
    try {
      const res = await api.saveDiscordToken({
        token: vaultToken.trim(),
        label: vaultLabel.trim() || undefined,
        tokenType: vaultType,
      });
      setVaultLabel('');
      setVaultToken('');
      await loadVaultTokens(false);
      setSelectedSavedTokenId(res.tokenEntry.id);
      setActiveTokenSource('saved');
      notifyWorkspaceMutated();
      await inspectByPayload({ savedTokenId: res.tokenEntry.id });
      setShowAddAccountModal(false);
      setServiceNotice(
        locale === 'ar'
          ? `تم حفظ التوكن بنجاح في الخادم والسحابة الدائمة (${res.account.username}) وجلب سيرفراته تلقائياً.`
          : `Saved token permanently on server & cloud for @${res.account.username} and loaded servers.`
      );
    } catch (err) {
      setServiceError(err instanceof Error ? err.message : 'Failed to save token');
    } finally {
      setVaultBusy(false);
    }
  };

  const handleDeleteVaultToken = async (id: string) => {
    try {
      const delRes = await api.deleteSavedToken(id);
      if (user?.firebaseUid) {
        addLocalDeletedTokenTombstones(user.firebaseUid, delRes.deletedTokenIds || [id]);
      }
      notifyWorkspaceMutated();
      if (selectedSavedTokenId === id) {
        setSelectedSavedTokenId('');
        setInspectedAccount(null);
        setAllGuilds([]);
        setOwnedGuilds([]);
        setNonOwnedGuilds([]);
      }
      await loadVaultTokens(true);
    } catch (err) {
      setServiceError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleInspectGuilds = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    await inspectByPayload(buildAuthPayload());
  };

  const handleLeaveGuilds = async (idsToLeave: string[]) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (idsToLeave.length === 0) return;
    setLeavingGuilds(true);
    setServiceError(null);
    setServiceNotice(null);
    try {
      const res = await api.leaveDiscordGuilds({
        ...buildAuthPayload(),
        guildIds: idsToLeave,
      });
      setLeaveOutcome({
        leftCount: res.leftCount,
        failedCount: res.failedCount,
        results: res.results,
      });
      setAllGuilds(res.guilds.all);
      setOwnedGuilds(res.guilds.owned);
      setNonOwnedGuilds(res.guilds.nonOwned);
      setSelectedLeaveIds([]);
      setServiceNotice(
        locale === 'ar'
          ? `تمت مغادرة ${res.leftCount} سيرفر بنجاح${res.failedCount > 0 ? ` (فشل ${res.failedCount})` : ''}.`
          : `Left ${res.leftCount} server(s)${res.failedCount > 0 ? ` (${res.failedCount} failed)` : ''}.`
      );
    } catch (err) {
      setServiceError(err instanceof Error ? err.message : 'Leave operation failed');
    } finally {
      setLeavingGuilds(false);
    }
  };

  const handleCloneServer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!sourceGuildId.trim() || !targetGuildId.trim()) {
      setServiceError(
        locale === 'ar'
          ? 'حدد السيرفر المصدر والسيرفر الهدف أو أدخل الـ ID يدوياً.'
          : 'Select or enter both Source and Target Server IDs.'
      );
      return;
    }
    setCloningServer(true);
    setServiceError(null);
    setServiceNotice(null);
    setCloneResult(null);
    try {
      const res = await api.cloneDiscordServer({
        ...buildAuthPayload(),
        ...(useSeparateTargetToken
          ? targetSavedTokenId
            ? { targetSavedTokenId }
            : { targetToken: targetRawToken.trim() }
          : {}),
        sourceGuildId: sourceGuildId.trim(),
        targetGuildId: targetGuildId.trim(),
        cloneProfile,
        cloneRoles,
        cloneChannels,
        cloneEmojis,
        clearTargetFirst,
      });
      setCloneResult(res.result);
      setServiceNotice(
        locale === 'ar'
          ? `اكتمل نسخ السيرفر "${res.result.sourceGuildName}" -> "${res.result.targetGuildName}" بنجاح.`
          : `Cloned "${res.result.sourceGuildName}" -> "${res.result.targetGuildName}" successfully.`
      );
    } catch (err) {
      setServiceError(err instanceof Error ? err.message : 'Server cloning failed');
    } finally {
      setCloningServer(false);
    }
  };

  const embedPayload = {
    username: 'ايجيس',
    embeds: [
      {
        author: embedAuthor ? { name: embedAuthor } : undefined,
        title: embedTitle,
        description: embedDesc,
        color: parseInt(embedColor.replace('#', ''), 16) || 3368853,
        footer: embedFooter ? { text: embedFooter } : undefined,
        timestamp: new Date().toISOString(),
      },
    ],
  };

  const handleCopyEmbedJson = async () => {
    await navigator.clipboard.writeText(JSON.stringify(embedPayload, null, 2));
    setCopiedEmbed(true);
    setTimeout(() => setCopiedEmbed(false), 1800);
  };

  const handleSendWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setWebhookStatus(null);
    try {
      await api.sendWebhook(webhookUrl, embedPayload);
      setWebhookStatus(locale === 'ar' ? 'تم إرسال الرسالة إلى Discord بنجاح.' : 'Embed delivered to Discord.');
    } catch (err) {
      setWebhookStatus(err instanceof Error ? err.message : 'Failed to send');
    }
  };

  const handleCheckDnsPing = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckingNet(true);
    setNetError(null);
    try {
      const res = await api.dnsPing(targetHost, Number(targetPort));
      setNetResult(res);
    } catch (err) {
      setNetError(err instanceof Error ? err.message : 'Lookup failed');
      setNetResult(null);
    } finally {
      setCheckingNet(false);
    }
  };

  const handleFormatJson = (minify: boolean) => {
    setFormatError(null);
    try {
      const parsed = JSON.parse(rawCode);
      setFormatOutput(JSON.stringify(parsed, null, minify ? 0 : 2));
    } catch (err) {
      setFormatError(err instanceof Error ? err.message : 'Invalid JSON');
      setFormatOutput(null);
    }
  };

  const handleEnvToJson = () => {
    setFormatError(null);
    const out: Record<string, string> = {};
    for (const line of rawCode.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (key) out[key] = val;
    }
    setFormatOutput(JSON.stringify(out, null, 2));
  };

  const startupCommand =
    runtimeType === 'node'
      ? `node --max-old-space-size=${Number(ramLimitGb) * 1024} ${entryFile || 'index.js'}`
      : runtimeType === 'python'
        ? `python3 -u ${entryFile || 'main.py'}`
        : `java -Xms${Number(ramLimitGb) * 1024}M -Xmx${Number(ramLimitGb) * 1024}M -XX:+UseG1GC -jar server.jar nogui`;

  const qLower = guildSearch.trim().toLowerCase();
  const visibleOwnedGuilds = ownedGuilds.filter(
    (g) => !qLower || g.name.toLowerCase().includes(qLower) || g.id.includes(qLower)
  );
  const visibleNonOwnedGuilds = nonOwnedGuilds.filter(
    (g) => !qLower || g.name.toLowerCase().includes(qLower) || g.id.includes(qLower)
  );
  const adminTargetGuilds = allGuilds.filter((g) => g.hasAdmin || g.owner);

  const renderTokenPickerBlock = (submitLabelAr: string, submitLabelEn: string) => (
    <div className="p-4 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
          <KeyRound className="w-4 h-4 text-[var(--brand-accent)]" />
          <span>
            {locale === 'ar'
              ? 'اختيار التوكن (استخدام توكن محفوظ أو إضافة توكن جديد)'
              : 'Select Discord Token (Reuse Saved Token or Add New)'}
          </span>
        </div>

        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={() => setActiveTokenSource('saved')}
            className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
              activeTokenSource === 'saved'
                ? 'bg-[var(--brand-accent)] text-white'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {locale === 'ar' ? `توكن محفوظ (${savedTokens.length})` : `Saved (${savedTokens.length})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveTokenSource('new')}
            className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
              activeTokenSource === 'new'
                ? 'bg-[var(--brand-accent)] text-white'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {locale === 'ar' ? 'إضافة توكن جديد' : 'Add New Token'}
          </button>
        </div>
      </div>

      {!user ? (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
          <span>
            {locale === 'ar'
              ? 'سجّل الدخول لحفظ توكناتك واستخدام خدمات السيرفرات والنسخ الكاملة.'
              : 'Sign in to save your tokens and run live Discord server tools.'}
          </span>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg whitespace-nowrap cursor-pointer"
          >
            {locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
          </button>
        </div>
      ) : activeTokenSource === 'saved' ? (
        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={selectedSavedTokenId}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedSavedTokenId(nextId);
              if (nextId) {
                void inspectByPayload({ savedTokenId: nextId });
              }
            }}
            className="flex-1 px-3 py-2.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          >
            <option value="">
              {loadingTokens
                ? '...'
                : savedTokens.length === 0
                  ? locale === 'ar'
                    ? 'لا توجد توكنات محفوظة بعد — اضغط إضافة توكن جديد'
                    : 'No saved tokens yet — switch to Add New Token'
                  : locale === 'ar'
                    ? 'اختر توكناً محفوظاً...'
                    : 'Select saved token...'}
            </option>
            {savedTokens.map((tok) => (
              <option key={tok.id} value={tok.id}>
                [{tok.tokenType.toUpperCase()}] {tok.label} · @{tok.username} ({tok.tokenMasked})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={inspectingGuilds || !selectedSavedTokenId}
            onClick={() => handleInspectGuilds()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${inspectingGuilds ? 'animate-spin' : ''}`} />
            <span>{inspectingGuilds ? '...' : locale === 'ar' ? submitLabelAr : submitLabelEn}</span>
          </button>
        </div>
      ) : (
        <form onSubmit={handleInspectGuilds} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="password"
              required
              value={serviceTokenInput}
              onChange={(e) => setServiceTokenInput(e.target.value)}
              placeholder={
                locale === 'ar' ? 'أدخل توكن البوت أو الحساب هنا...' : 'Paste Discord Bot or Account Token...'
              }
              className="sm:col-span-7 px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              dir="ltr"
            />
            <select
              value={serviceTokenType}
              onChange={(e) => setServiceTokenType(e.target.value as 'auto' | 'bot' | 'user')}
              className="sm:col-span-2 px-2.5 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            >
              <option value="auto">{locale === 'ar' ? 'تلقائي' : 'Auto'}</option>
              <option value="bot">Bot</option>
              <option value="user">User</option>
            </select>
            <button
              type="submit"
              disabled={inspectingGuilds}
              className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${inspectingGuilds ? 'animate-spin' : ''}`} />
              <span>{inspectingGuilds ? '...' : locale === 'ar' ? submitLabelAr : submitLabelEn}</span>
            </button>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer">
            <input
              type="checkbox"
              checked={saveNewTokenOnInspect}
              onChange={(e) => setSaveNewTokenOnInspect(e.target.checked)}
              className="accent-[var(--brand-accent)]"
            />
            <span>
              {locale === 'ar'
                ? 'حفظ هذا التوكن مشفراً في حسابي لاستخدامه لاحقاً وبعد إعادة التشغيل'
                : 'Save this token encrypted in my vault for future reuse across restarts'}
            </span>
          </label>
        </form>
      )}
    </div>
  );

  const activeTokenObj = savedTokens.find((t) => t.id === selectedSavedTokenId) || savedTokens[0] || null;
  const activeAccountDisplay =
    inspectedAccount?.globalName ||
    inspectedAccount?.username ||
    activeTokenObj?.label ||
    activeTokenObj?.username ||
    user?.name ||
    (locale === 'ar' ? 'بدون حساب محدد' : 'No Account');
  const activeAccountAvatar = inspectedAccount?.avatarUrl || activeTokenObj?.avatarUrl || '';

  const ownerFilteredTools = GENERAL_TOOLS_CATALOG;
  const toolSearchLower = toolSearch.trim().toLowerCase();
  const visibleCatalogTools = ownerFilteredTools.filter((item) => {
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    if (!matchesCategory) return false;
    if (!toolSearchLower) return true;
    return (
      item.titleAr.toLowerCase().includes(toolSearchLower) ||
      item.titleEn.toLowerCase().includes(toolSearchLower) ||
      item.descAr.toLowerCase().includes(toolSearchLower) ||
      item.descEn.toLowerCase().includes(toolSearchLower)
    );
  });

  const openToolWorkspace = (tabId: ToolTab) => {
    setActiveTab(tabId);
    setViewMode('tool');
    setMobileSidebarOpen(false);
    setServiceError(null);
    setServiceNotice(null);
  };

  const activeToolMeta = GENERAL_TOOLS_CATALOG.find((item) => item.id === activeTab);

  const isToolLive = (tabId: ToolTab) => {
    if (tabId === 'vr') return activeStatusMap.vr;
    if (tabId === 'status') return activeStatusMap.status;
    if (tabId === 'voicepin') return activeStatusMap.voicepin;
    return false;
  };

  return (
    <section className="mx-auto max-w-[1380px] px-4 sm:px-6 py-6">
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[760px]">
        {/* Right Sidebar (RTL start) */}
        <aside
          className={`lg:col-span-3 xl:col-span-2 border-b lg:border-b-0 lg:border-e border-[var(--border-hairline)] bg-[var(--bg-soft)] flex flex-col justify-between p-4 gap-5 ${
            mobileSidebarOpen ? 'block' : 'hidden lg:flex'
          }`}
        >
          <div className="space-y-6">
            {/* Sidebar Brand Header */}
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--border-hairline)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/assets/aistudio/7cbe0d6d1db7ed70_0a8f399d.webp"
                  alt="ايجيس"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-xl object-cover border border-[var(--border-hairline)] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--text-primary)] truncate">ايجيس</div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    {locale === 'ar' ? 'لوحة التحكم' : 'Control Console'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                className="lg:hidden p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                aria-label="Close sidebar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Section: الرئيسية */}
            <div className="space-y-1.5">
              <div className="px-2.5 text-[11px] font-semibold text-[var(--text-muted)]">
                {locale === 'ar' ? 'الرئيسية' : 'Main'}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setViewMode('catalog');
                  setMobileSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
                  viewMode === 'catalog' && selectedCategory === 'all'
                    ? 'bg-[var(--brand-accent)]/15 text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" />
                <span>{locale === 'ar' ? 'لوحة التحكم' : 'Dashboard'}</span>
              </button>
              <button
                type="button"
                onClick={() => openToolWorkspace('vault')}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
                  viewMode === 'tool' && activeTab === 'vault'
                    ? 'bg-[var(--brand-accent)]/15 text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 shrink-0" />
                  <span>{locale === 'ar' ? 'إدارة الحسابات' : 'Accounts Vault'}</span>
                </span>
                <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                  {savedTokens.length}
                </span>
              </button>
            </div>

            {/* Section: الأدوات */}
            <div className="space-y-1.5">
              <div className="px-2.5 text-[11px] font-semibold text-[var(--text-muted)]">
                {locale === 'ar' ? 'الأدوات' : 'Tools'}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setViewMode('catalog');
                  setMobileSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
                  viewMode === 'catalog'
                    ? 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Gift className="w-4 h-4 text-[var(--brand-accent)] shrink-0" />
                  <span>{locale === 'ar' ? 'الأدوات العامة' : 'General Tools'}</span>
                </span>
                <span className="text-[10px] font-semibold text-[var(--brand-accent)]">
                  {locale === 'ar' ? 'مجاني' : 'Free'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => openToolWorkspace('vr')}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
                  viewMode === 'tool' && activeTab === 'vr'
                    ? 'bg-[var(--brand-accent)]/15 text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Glasses className="w-4 h-4 shrink-0" />
                  <span>{locale === 'ar' ? 'نظارة ميتا VR' : 'Meta Quest VR'}</span>
                </span>
                {activeStatusMap.vr && (
                  <span className="text-[10px] font-semibold text-emerald-400">
                    {locale === 'ar' ? 'نشط' : 'ON'}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => openToolWorkspace('packagetext')}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
                  viewMode === 'tool' && activeTab === 'packagetext'
                    ? 'bg-[var(--brand-accent)]/15 text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <Paintbrush className="w-4 h-4 shrink-0" />
                <span>{locale === 'ar' ? 'تصميم البكجات والبنرات' : 'Package & Banner Designer'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('dev');
                  setViewMode('catalog');
                  setMobileSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
                  viewMode === 'catalog' && selectedCategory === 'dev'
                    ? 'bg-[var(--brand-accent)]/15 text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <Code2 className="w-4 h-4 shrink-0" />
                <span>{locale === 'ar' ? 'السكربتات والأكواد' : 'Scripts & Code'}</span>
              </button>
            </div>

            {/* Section: النظام */}
            <div className="space-y-1.5">
              <div className="px-2.5 text-[11px] font-semibold text-[var(--text-muted)]">
                {locale === 'ar' ? 'النظام' : 'System'}
              </div>
              <button
                type="button"
                onClick={() => openToolWorkspace('network')}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
                  viewMode === 'tool' && activeTab === 'network'
                    ? 'bg-[var(--brand-accent)]/15 text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                <Server className="w-4 h-4 shrink-0" />
                <span>{locale === 'ar' ? 'حالة النظام والشبكة' : 'System Status'}</span>
              </button>
            </div>
          </div>

          {/* Bottom Add Account CTA + Active Account Card */}
          <div className="space-y-3 pt-4 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  onRequireAuth();
                } else {
                  setShowAddAccountModal(true);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold bg-white text-neutral-950 hover:bg-neutral-200 rounded-lg cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{locale === 'ar' ? 'إضافة حساب' : 'Add Account'}</span>
            </button>

            <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center gap-2.5">
              {activeAccountAvatar ? (
                <img
                  src={activeAccountAvatar}
                  alt={activeAccountDisplay}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                />
              ) : (
                <img
                  src="/assets/aistudio/7cbe0d6d1db7ed70_0a8f399d.webp"
                  alt="AEGIS Account"
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                  {activeAccountDisplay}
                </div>
                <div className="text-[10px] text-[var(--text-muted)] truncate">
                  {locale === 'ar' ? 'حساب دسكورد' : 'Discord Account'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => openToolWorkspace('leave')}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                title={locale === 'ar' ? 'إدارة السيرفرات' : 'Inspect Servers'}
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Workspace Viewport */}
        <div className="lg:col-span-9 xl:col-span-10 flex flex-col min-w-0">
          {/* Top Bar */}
          <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen((v) => !v)}
                className="lg:hidden p-2 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
                aria-label="Open tools sidebar"
              >
                <Menu className="w-4 h-4" />
              </button>

              {viewMode === 'tool' && (
                <button
                  type="button"
                  onClick={() => setViewMode('catalog')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--brand-accent)] cursor-pointer whitespace-nowrap"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>{locale === 'ar' ? 'العودة إلى الأدوات العامة' : 'Back to General Tools'}</span>
                </button>
              )}

              <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] truncate">
                {viewMode === 'catalog'
                  ? locale === 'ar'
                    ? 'الأدوات العامة'
                    : 'General Tools'
                  : locale === 'ar'
                    ? activeToolMeta?.titleAr || t.tools.heading
                    : activeToolMeta?.titleEn || t.tools.heading}
              </h1>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-xs font-mono tabular-nums text-[var(--text-muted)]"
                dir="ltr"
              >
                <span>{pingMs} ms</span>
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    onRequireAuth();
                  } else {
                    setShowAddAccountModal(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white text-neutral-950 hover:bg-neutral-200 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{locale === 'ar' ? 'إضافة حساب' : 'Add Account'}</span>
              </button>

              <button
                type="button"
                onClick={() => openToolWorkspace('vault')}
                className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] cursor-pointer max-w-[180px]"
              >
                {activeAccountAvatar ? (
                  <img
                    src={activeAccountAvatar}
                    alt={activeAccountDisplay}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-[var(--brand-accent)]/20 text-[var(--brand-accent)] flex items-center justify-center text-[10px] font-bold shrink-0">
                    AE
                  </span>
                )}
                <span className="truncate font-medium">{activeAccountDisplay}</span>
              </button>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5 flex-1">
            {serviceError && (
              <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                {serviceError}
              </div>
            )}
            {serviceNotice && (
              <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                {serviceNotice}
              </div>
            )}

            {/* Quick Add Discord Account Modal */}
            {showAddAccountModal && (
              <form
                onSubmit={handleSaveVaultToken}
                className="p-5 rounded-xl bg-[var(--bg-soft)] border border-[var(--brand-accent)]/40 space-y-3.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                    <KeyRound className="w-4 h-4 text-[var(--brand-accent)]" />
                    <span>
                      {locale === 'ar'
                        ? 'إضافة حساب دسكورد أو توكن بوت (يُحفظ مشفراً 24/7)'
                        : 'Add Discord Account or Bot Token (Saved Encrypted 24/7)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddAccountModal(false)}
                    className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    maxLength={50}
                    value={vaultLabel}
                    onChange={(e) => setVaultLabel(e.target.value)}
                    placeholder={locale === 'ar' ? 'اسم التمييز (مثلاً: حسابي الرئيسي)' : 'Account Label'}
                    className="sm:col-span-3 px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  />
                  <input
                    type="password"
                    required
                    value={vaultToken}
                    onChange={(e) => setVaultToken(e.target.value)}
                    placeholder="Discord Account / Bot Token..."
                    className="sm:col-span-5 px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    dir="ltr"
                  />
                  <select
                    value={vaultType}
                    onChange={(e) => setVaultType(e.target.value as 'auto' | 'bot' | 'user')}
                    className="sm:col-span-2 px-2.5 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  >
                    <option value="auto">{locale === 'ar' ? 'تلقائي' : 'Auto'}</option>
                    <option value="user">{locale === 'ar' ? 'حساب شخصي' : 'User'}</option>
                    <option value="bot">{locale === 'ar' ? 'بوت دسكورد' : 'Bot'}</option>
                  </select>
                  <button
                    type="submit"
                    disabled={vaultBusy}
                    className="sm:col-span-2 py-2 px-3 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {vaultBusy ? '...' : locale === 'ar' ? 'تحقق وحفظ' : 'Save'}
                  </button>
                </div>
              </form>
            )}

            {/* Catalog Grid View ("الأدوات العامة") */}
            {viewMode === 'catalog' && (
              <div className="space-y-5">
                {/* Banner Header Card */}
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-[var(--brand-accent)]/15 border border-[var(--brand-accent)]/30 flex items-center justify-center text-[var(--brand-accent)] shrink-0">
                      <Gift className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-[var(--text-primary)]">
                        {locale === 'ar' ? 'الأدوات العامة' : 'General Tools'}
                      </h2>
                      <div className="text-xs text-[var(--text-muted)]">
                        {locale === 'ar'
                          ? `${ownerFilteredTools.length} أداة متاحة · الحساب المحدد: ${activeAccountDisplay}`
                          : `${ownerFilteredTools.length} tools ready · Active account: ${activeAccountDisplay}`}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Search Input */}
                <div className="relative">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute top-3.5 start-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={toolSearch}
                    onChange={(e) => setToolSearch(e.target.value)}
                    placeholder={locale === 'ar' ? 'ابحث عن أداة (مثل: نظارة ميتا، كويست، حالة، باكج)...' : 'Search for a tool...'}
                    className="w-full ps-10 pe-4 py-3 text-xs rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-accent)]"
                  />
                </div>

                {/* Category Filter Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: 'all', ar: 'الكل', en: 'All' },
                      { id: 'vr', ar: 'الميتا والـ VR', en: 'Meta VR' },
                      { id: 'quests', ar: 'الكويست', en: 'Quests' },
                      { id: 'presence', ar: 'الحالة والنشاط', en: 'Presence & Badges' },
                      { id: 'messaging', ar: 'الرسائل والباقات', en: 'Messaging & Design' },
                      { id: 'servers', ar: 'الحساب والسيرفرات', en: 'Account & Servers' },
                      { id: 'dev', ar: 'الأكواد والاستضافة', en: 'Code & Host' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap cursor-pointer transition-colors ${
                        selectedCategory === cat.id
                          ? 'bg-white text-neutral-950 border-white font-bold'
                          : 'bg-[var(--bg-soft)] border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {locale === 'ar' ? cat.ar : cat.en}
                    </button>
                  ))}
                </div>

                {/* Tool Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {visibleCatalogTools.map((tool) => {
                    const Icon = tool.icon;
                    const live = isToolLive(tool.id);
                    return (
                      <div
                        key={tool.id}
                        className="frost-tile rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] p-4 flex flex-col justify-between gap-4 hover:border-[var(--brand-accent)]/60 transition-colors"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                              <Icon className="w-4 h-4" />
                            </div>
                            <h3 className="text-xs font-bold text-[var(--text-primary)] line-clamp-1">
                              {locale === 'ar' ? tool.titleAr : tool.titleEn}
                            </h3>
                          </div>
                          <p className="text-[11px] leading-relaxed text-[var(--text-muted)] line-clamp-2">
                            {locale === 'ar' ? tool.descAr : tool.descEn}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-hairline)]">
                          <button
                            type="button"
                            onClick={() => openToolWorkspace(tool.id)}
                            className="px-4 py-1.5 text-xs font-bold rounded-md bg-white text-neutral-950 hover:bg-neutral-200 cursor-pointer transition-colors whitespace-nowrap"
                          >
                            {locale === 'ar' ? 'فتح' : 'Open'}
                          </button>
                          <span
                            className={`text-[11px] font-medium ${
                              live ? 'text-emerald-400' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {live
                              ? locale === 'ar'
                                ? 'نشطة'
                                : 'Active'
                              : locale === 'ar'
                                ? 'جاهزة'
                                : 'Ready'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Open Tool Workspace */}
            {viewMode === 'tool' && (
              <div className="space-y-5">
                {/* New Tab: Real Meta Quest VR Badge & Status */}
                {activeTab === 'vr' && (
                  <MetaVrTab
                    locale={locale}
                    user={user}
                    savedTokens={savedTokens}
                    selectedSavedTokenId={selectedSavedTokenId}
                    onSelectSavedTokenId={(id) => {
                      setSelectedSavedTokenId(id);
                      setActiveTokenSource('saved');
                    }}
                    onTokensChanged={() => loadVaultTokens(false)}
                    onRequireAuth={onRequireAuth}
                  />
                )}

                {/* Tab: 24/7 Discord Account Status (Streaming / Playing / Listening / Watching / Custom) */}
                {activeTab === 'status' && (
                  <AccountStatusTab
                    locale={locale}
                    user={user}
                    savedTokens={savedTokens}
                    selectedSavedTokenId={selectedSavedTokenId}
                    onSelectSavedTokenId={(id) => {
                      setSelectedSavedTokenId(id);
                      setActiveTokenSource('saved');
                    }}
                    onTokensChanged={() => loadVaultTokens(false)}
                    onRequireAuth={onRequireAuth}
                  />
                )}

      {/* New Tab: 24/7 Discord Account Voice Pin */}
      {activeTab === 'voicepin' && (
        <VoicePinTab
          locale={locale}
          user={user}
          savedTokens={savedTokens}
          selectedSavedTokenId={selectedSavedTokenId}
          allGuilds={allGuilds}
          onSelectSavedTokenId={(id) => {
            setSelectedSavedTokenId(id);
            setActiveTokenSource('saved');
          }}
          onTokensChanged={() => loadVaultTokens(false)}
          onRequireAuth={onRequireAuth}
        />
      )}

      {/* New Tab: Categorized Quests, Boosts, Nitro & Profile Suite */}
      {activeTab === 'quests' && (
        <QuestSuitePanel
          locale={locale}
          user={user}
          savedTokens={savedTokens}
          selectedSavedTokenId={selectedSavedTokenId}
          onSelectSavedTokenId={(id) => {
            setSelectedSavedTokenId(id);
            setActiveTokenSource('saved');
          }}
          onTokensChanged={() => loadVaultTokens(false)}
          onRequireAuth={onRequireAuth}
        />
      )}

      {/* New Tab: Real Discord Server Statistics via Token */}
      {activeTab === 'stats' && (
        <ServerStatsTab
          locale={locale}
          user={user}
          savedTokens={savedTokens}
          selectedSavedTokenId={selectedSavedTokenId}
          allGuilds={allGuilds}
          onSelectSavedTokenId={(id) => {
            setSelectedSavedTokenId(id);
            setActiveTokenSource('saved');
          }}
          onTokensChanged={() => loadVaultTokens(false)}
          onRequireAuth={onRequireAuth}
        />
      )}

      {/* New Tabs: AI Programming Studio & Roblox Map/Luau Studio */}
      {activeTab === 'codegen' && (
        <AiCodeStudiosTab
          studio="codegen"
          locale={locale}
          user={user}
          lastAiRecordId={lastAiRecordId}
          onRecordSelected={setLastAiRecordId}
          onRequireAuth={onRequireAuth}
        />
      )}
      {activeTab === 'roblox' && (
        <AiCodeStudiosTab
          studio="roblox"
          locale={locale}
          user={user}
          lastAiRecordId={lastAiRecordId}
          onRecordSelected={setLastAiRecordId}
          onRequireAuth={onRequireAuth}
        />
      )}

      {activeTab === 'videodl' && <VideoWatermarkTab locale={locale} />}
      {activeTab === 'packagetext' && <PackageTextTab locale={locale} />}

      {(activeTab === 'badges' ||
        activeTab === 'dmclean' ||
        activeTab === 'emojipack' ||
        activeTab === 'channeldecor' ||
        activeTab === 'serverbuilder' ||
        activeTab === 'linkcheck' ||
        activeTab === 'usergen') && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <DiscordExtendedToolsTab
            activeTool={activeTab as ExtendedToolId}
            locale={locale}
            user={user}
            savedTokens={savedTokens}
            selectedSavedTokenId={selectedSavedTokenId}
            rawToken={serviceTokenInput}
            allGuilds={allGuilds}
            onSelectSavedTokenId={(id) => {
              setSelectedSavedTokenId(id);
              setActiveTokenSource('saved');
            }}
            onChangeRawToken={setServiceTokenInput}
            onInspectToken={() => void handleInspectGuilds()}
            onTokensChanged={() => void loadVaultTokens(false)}
            onRequireAuth={onRequireAuth}
          />
        </div>
      )}

      {/* Tab A: Leave Servers (Owned vs Non-Owned Split) */}
      {activeTab === 'leave' && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-6">
          {renderTokenPickerBlock('جلب السيرفرات (المملوكة والغير مملوكة)', 'Fetch Owned & Non-Owned Servers')}

          {inspectedAccount && (
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
              <div className="flex items-center gap-3 min-w-0">
                {inspectedAccount.avatarUrl ? (
                  <img
                    src={inspectedAccount.avatarUrl}
                    alt={inspectedAccount.username}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-xl object-cover border border-[var(--border-hairline)] shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--brand-accent)] shrink-0">
                    <Bot className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                    {inspectedAccount.globalName || inspectedAccount.username}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[var(--text-muted)]" dir="ltr">
                    @{inspectedAccount.username} · ID: {inspectedAccount.id} · {inspectedAccount.bot ? 'BOT' : 'ACCOUNT'}
                  </div>
                </div>
              </div>

              <div className="text-xs font-mono tabular-nums text-[var(--text-muted)]" dir="ltr">
                Total: {allGuilds.length} · Owned: {ownedGuilds.length} · Non-Owned: {nonOwnedGuilds.length}
              </div>
            </div>
          )}

          {allGuilds.length > 0 && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute top-3 start-3" />
                  <input
                    type="text"
                    value={guildSearch}
                    onChange={(e) => setGuildSearch(e.target.value)}
                    placeholder={locale === 'ar' ? 'ابحث باسم السيرفر أو الـ ID...' : 'Search server name or ID...'}
                    className="w-full ps-9 pe-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  />
                </div>

                {visibleNonOwnedGuilds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedLeaveIds(
                          selectedLeaveIds.length === visibleNonOwnedGuilds.length
                            ? []
                            : visibleNonOwnedGuilds.map((g) => g.id)
                        )
                      }
                      className="px-3 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      {selectedLeaveIds.length === visibleNonOwnedGuilds.length
                        ? locale === 'ar'
                          ? 'إلغاء تحديد الكل'
                          : 'Deselect All'
                        : locale === 'ar'
                          ? `تحديد جميع الغير مملوكة (${visibleNonOwnedGuilds.length})`
                          : `Select All Non-Owned (${visibleNonOwnedGuilds.length})`}
                    </button>

                    <button
                      type="button"
                      disabled={leavingGuilds || selectedLeaveIds.length === 0}
                      onClick={() => handleLeaveGuilds(selectedLeaveIds)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-40"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>
                        {leavingGuilds
                          ? '...'
                          : locale === 'ar'
                            ? `مغادرة المحدد (${selectedLeaveIds.length})`
                            : `Leave Selected (${selectedLeaveIds.length})`}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Owned Servers Section */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
                  <Crown className="w-4 h-4" />
                  <span>
                    {locale === 'ar'
                      ? `السيرفرات المملوكة (${visibleOwnedGuilds.length}) — لا يمكن مغادرتها مباشرة بدون نقل الملكية`
                      : `Owned Servers (${visibleOwnedGuilds.length}) — Owner cannot leave without transferring ownership`}
                  </span>
                </div>

                {visibleOwnedGuilds.length === 0 ? (
                  <div className="p-3 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
                    {locale === 'ar' ? 'لا توجد سيرفرات مملوكة لهذا التوكن.' : 'No owned servers found.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {visibleOwnedGuilds.map((g) => (
                      <div
                        key={g.id}
                        className="p-3 rounded-lg bg-[var(--bg-soft)] border border-amber-500/30 flex items-center gap-3"
                      >
                        {g.iconUrl && !brokenIcons[g.id] ? (
                          <img
                            src={g.iconUrl}
                            alt={g.name}
                            referrerPolicy="no-referrer"
                            onError={() => setBrokenIcons((prev) => ({ ...prev, [g.id]: true }))}
                            className="w-9 h-9 rounded-lg object-cover border border-[var(--border-hairline)] shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center text-amber-400 shrink-0">
                            <Crown className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[var(--text-primary)] truncate">{g.name}</div>
                          <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] truncate" dir="ltr">
                            OWNER · {typeof g.memberCount === 'number' ? `${g.memberCount} members · ` : ''}
                            {g.id}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Non-Owned Servers Section */}
              <div className="space-y-3 pt-4 border-t border-[var(--border-hairline)]">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                  <Server className="w-4 h-4 text-[var(--brand-accent)]" />
                  <span>
                    {locale === 'ar'
                      ? `السيرفرات الغير مملوكة (${visibleNonOwnedGuilds.length}) — جاهزة للمغادرة`
                      : `Non-Owned Servers (${visibleNonOwnedGuilds.length}) — Ready to Leave`}
                  </span>
                </div>

                {visibleNonOwnedGuilds.length === 0 ? (
                  <div className="p-3 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
                    {locale === 'ar' ? 'لا توجد سيرفرات غير مملوكة.' : 'No non-owned servers found.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {visibleNonOwnedGuilds.map((g) => {
                      const checked = selectedLeaveIds.includes(g.id);
                      return (
                        <div
                          key={g.id}
                          className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                            checked
                              ? 'bg-red-500/10 border-red-500/40'
                              : 'bg-[var(--bg-soft)] border-[var(--border-hairline)]'
                          }`}
                        >
                          <label className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedLeaveIds((prev) =>
                                  prev.includes(g.id) ? prev.filter((x) => x !== g.id) : [...prev, g.id]
                                )
                              }
                              className="accent-red-500 shrink-0"
                            />
                            {g.iconUrl && !brokenIcons[g.id] ? (
                              <img
                                src={g.iconUrl}
                                alt={g.name}
                                referrerPolicy="no-referrer"
                                onError={() => setBrokenIcons((prev) => ({ ...prev, [g.id]: true }))}
                                className="w-9 h-9 rounded-lg object-cover border border-[var(--border-hairline)] shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--brand-accent)] shrink-0">
                                <Server className="w-4 h-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[var(--text-primary)] truncate">{g.name}</div>
                              <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] truncate" dir="ltr">
                                {typeof g.memberCount === 'number' ? `${g.memberCount} members · ` : ''}
                                {g.id}
                              </div>
                            </div>
                          </label>

                          <button
                            type="button"
                            disabled={leavingGuilds}
                            onClick={() => handleLeaveGuilds([g.id])}
                            className="px-2.5 py-1.5 text-[11px] font-semibold text-red-300 bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {locale === 'ar' ? 'خروج' : 'Leave'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {leaveOutcome && leaveOutcome.results.length > 0 && (
                <div className="p-4 rounded-lg bg-[#0a131d] border border-[var(--border-hairline)] font-mono text-xs text-[#d6e2ef] space-y-1 max-h-48 overflow-y-auto" dir="ltr">
                  {leaveOutcome.results.map((r) => (
                    <div key={r.guildId}>
                      {r.ok ? '✅ LEFT' : '❌ FAILED'} · {r.guildName} ({r.guildId})
                      {r.error ? ` — ${r.error}` : ''}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tab B: Real Discord Server Cloner */}
      {activeTab === 'cloner' && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-6">
          {renderTokenPickerBlock('جلب السيرفرات للنسخ', 'Load Servers for Cloning')}

          <form onSubmit={handleCloneServer} className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Source Server Selection */}
              <div className="p-4 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    {locale === 'ar' ? '1. السيرفر المصدر (النسخ منه)' : '1. Source Server (Copy From)'}
                  </span>
                  <div className="flex items-center gap-1 p-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px]">
                    <button
                      type="button"
                      onClick={() => setSourceMode('list')}
                      className={`px-2 py-1 rounded cursor-pointer ${sourceMode === 'list' ? 'bg-[var(--brand-accent)] text-white' : 'text-[var(--text-muted)]'}`}
                    >
                      {locale === 'ar' ? 'سيرفراتي' : 'My Servers'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceMode('manual')}
                      className={`px-2 py-1 rounded cursor-pointer ${sourceMode === 'manual' ? 'bg-[var(--brand-accent)] text-white' : 'text-[var(--text-muted)]'}`}
                    >
                      {locale === 'ar' ? 'ID يدوي' : 'Manual ID'}
                    </button>
                  </div>
                </div>

                {sourceMode === 'list' ? (
                  <select
                    value={sourceGuildId}
                    onChange={(e) => setSourceGuildId(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  >
                    <option value="">
                      {allGuilds.length === 0
                        ? locale === 'ar'
                          ? 'اضغط "جلب السيرفرات للنسخ" أولاً أو اختر ID يدوي'
                          : 'Load servers above or switch to Manual ID'
                        : locale === 'ar'
                          ? 'اختر السيرفر المصدر...'
                          : 'Select source server...'}
                    </option>
                    {allGuilds.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.owner ? '👑 ' : ''}
                        {g.name} ({g.id})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={sourceGuildId}
                    onChange={(e) => setSourceGuildId(e.target.value)}
                    placeholder="Source Server ID (e.g. 123456789012345678)"
                    className="w-full px-3 py-2.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    dir="ltr"
                  />
                )}
                <p className="text-[11px] text-[var(--text-muted)]">
                  {locale === 'ar'
                    ? 'يمكنك اختيار أي سيرفر ظاهر من توكنك أو كتابة الـ ID الخاص بالسيرفر المصدر يدوياً.'
                    : 'Pick any server your token belongs to, or paste a Source Guild ID manually.'}
                </p>
              </div>

              {/* Target Server Selection */}
              <div className="p-4 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    {locale === 'ar' ? '2. السيرفر الهدف (النسخ إليه)' : '2. Target Server (Clone Into)'}
                  </span>
                  <div className="flex items-center gap-1 p-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px]">
                    <button
                      type="button"
                      onClick={() => setTargetMode('list')}
                      className={`px-2 py-1 rounded cursor-pointer ${targetMode === 'list' ? 'bg-[var(--brand-accent)] text-white' : 'text-[var(--text-muted)]'}`}
                    >
                      {locale === 'ar' ? 'سيرفراتي' : 'My Servers'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetMode('manual')}
                      className={`px-2 py-1 rounded cursor-pointer ${targetMode === 'manual' ? 'bg-[var(--brand-accent)] text-white' : 'text-[var(--text-muted)]'}`}
                    >
                      {locale === 'ar' ? 'ID يدوي' : 'Manual ID'}
                    </button>
                  </div>
                </div>

                {targetMode === 'list' ? (
                  <select
                    value={targetGuildId}
                    onChange={(e) => setTargetGuildId(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  >
                    <option value="">
                      {adminTargetGuilds.length === 0
                        ? locale === 'ar'
                          ? 'اضغط "جلب السيرفرات للنسخ" أولاً أو اختر ID يدوي'
                          : 'Load servers above or switch to Manual ID'
                        : locale === 'ar'
                          ? 'اختر السيرفر الهدف (يتطلب صلاحية إدارة)...'
                          : 'Select target server (admin required)...'}
                    </option>
                    {(adminTargetGuilds.length > 0 ? adminTargetGuilds : allGuilds).map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.owner ? '👑 ' : '🛡️ '}
                        {g.name} ({g.id})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={targetGuildId}
                    onChange={(e) => setTargetGuildId(e.target.value)}
                    placeholder="Target Server ID (e.g. 987654321098765432)"
                    className="w-full px-3 py-2.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    dir="ltr"
                  />
                )}

                <label className="inline-flex items-center gap-2 text-[11px] text-[var(--text-muted)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useSeparateTargetToken}
                    onChange={(e) => setUseSeparateTargetToken(e.target.checked)}
                    className="accent-[var(--brand-accent)]"
                  />
                  <span>
                    {locale === 'ar'
                      ? 'استخدام توكن مختلف للسيرفر الهدف (الافتراضي: نفس التوكن)'
                      : 'Use a separate token for target server (default: same token)'}
                  </span>
                </label>

                {useSeparateTargetToken && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={targetSavedTokenId}
                      onChange={(e) => {
                        setTargetSavedTokenId(e.target.value);
                        if (e.target.value) setTargetRawToken('');
                      }}
                      className="px-2.5 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    >
                      <option value="">{locale === 'ar' ? 'اختر توكن محفوظ...' : 'Pick saved token...'}</option>
                      {savedTokens.map((tok) => (
                        <option key={tok.id} value={tok.id}>
                          {tok.label} (@{tok.username})
                        </option>
                      ))}
                    </select>
                    <input
                      type="password"
                      value={targetRawToken}
                      onChange={(e) => {
                        setTargetRawToken(e.target.value);
                        if (e.target.value.trim()) setTargetSavedTokenId('');
                      }}
                      placeholder="Target Token..."
                      className="px-2.5 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      dir="ltr"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Clone Options */}
            <div className="p-4 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex flex-wrap gap-4 text-xs text-[var(--text-primary)]">
              {[
                {
                  key: 'roles',
                  val: cloneRoles,
                  set: setCloneRoles,
                  ar: 'نسخ جميع الرتب (حتى 300+ رتبة بالألوان والصلاحيات والترتيب)',
                  en: 'Clone Up to 300+ Roles, Colors & Exact Order',
                },
                {
                  key: 'channels',
                  val: cloneChannels,
                  set: setCloneChannels,
                  ar: 'نسخ الأقسام والغرف (حتى 400 قناة بصلاحيات الرتب)',
                  en: 'Clone Up to 400 Categories & Channels + Permissions',
                },
                {
                  key: 'profile',
                  val: cloneProfile,
                  set: setCloneProfile,
                  ar: 'نسخ اسم وصورة وإعدادات السيرفر',
                  en: 'Clone Server Name, Icon & Settings',
                },
                {
                  key: 'emojis',
                  val: cloneEmojis,
                  set: setCloneEmojis,
                  ar: 'نسخ الإيموجيز (حتى 50 إيموجي)',
                  en: 'Clone Emojis (up to 50)',
                },
                {
                  key: 'clear',
                  val: clearTargetFirst,
                  set: setClearTargetFirst,
                  ar: 'مسح غرف ورتب السيرفر الهدف بالكامل قبل النسخ',
                  en: 'Clear Target Channels & Roles First',
                },
              ].map((opt) => (
                <label key={opt.key} className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={opt.val}
                    onChange={(e) => opt.set(e.target.checked)}
                    className="accent-[var(--brand-accent)]"
                  />
                  <span>{locale === 'ar' ? opt.ar : opt.en}</span>
                </label>
              ))}
            </div>

            <button
              type="submit"
              disabled={cloningServer}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Shield className="w-4 h-4" />
              <span>
                {cloningServer
                  ? locale === 'ar'
                    ? 'جارٍ النسخ الحقيقي للسيرفر...'
                    : 'Cloning Discord Server...'
                  : locale === 'ar'
                    ? 'بدء نسخ السيرفر الآن'
                    : 'Start Live Server Clone'}
              </span>
            </button>
          </form>

          {cloneResult && (
            <div className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
              <div className="text-xs font-mono tabular-nums text-[var(--text-primary)]" dir="ltr">
                {cloneResult.sourceGuildName} -&gt; {cloneResult.targetGuildName} · Roles: {cloneResult.rolesCreated} · Categories: {cloneResult.categoriesCreated} · Channels: {cloneResult.channelsCreated} · Emojis: {cloneResult.emojisCreated}
              </div>
              <div className="p-4 rounded-lg bg-[#0a131d] border border-[var(--border-hairline)] font-mono text-xs text-[#d6e2ef] space-y-1 max-h-56 overflow-y-auto">
                {cloneResult.logs.map((line, i) => (
                  <div key={`log_${i}`}>✅ {line}</div>
                ))}
                {cloneResult.errors.map((errLine, i) => (
                  <div key={`err_${i}`} className="text-amber-300">
                    ⚠️ {errLine}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab C: Persistent Encrypted Token Vault */}
      {activeTab === 'vault' && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-6">
          {!user ? (
            <div className="p-6 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-4">
              <div className="text-sm text-[var(--text-muted)]">
                {locale === 'ar'
                  ? 'سجّل الدخول لعرض وإدارة توكناتك المحفوظة بشكل دائم ومشفر.'
                  : 'Sign in to view and manage your persistent encrypted tokens.'}
              </div>
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
              >
                {locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
              </button>
            </div>
          ) : (
            <>
              <form onSubmit={handleSaveVaultToken} className="p-4 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <Plus className="w-4 h-4 text-[var(--brand-accent)]" />
                  <span>
                    {locale === 'ar'
                      ? 'إضافة توكن جديد للخزنة (يُحفظ بعد إطفاء أو إعادة تشغيل السيرفر)'
                      : 'Add New Discord Token to Persistent Vault'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    maxLength={50}
                    value={vaultLabel}
                    onChange={(e) => setVaultLabel(e.target.value)}
                    placeholder={locale === 'ar' ? 'تسمية (مثلاً: بوت الميوزك الرئيسي)' : 'Label (e.g. Main Music Bot)'}
                    className="sm:col-span-3 px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  />
                  <input
                    type="password"
                    required
                    value={vaultToken}
                    onChange={(e) => setVaultToken(e.target.value)}
                    placeholder="Discord Bot / User Token..."
                    className="sm:col-span-5 px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    dir="ltr"
                  />
                  <select
                    value={vaultType}
                    onChange={(e) => setVaultType(e.target.value as 'auto' | 'bot' | 'user')}
                    className="sm:col-span-2 px-2.5 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  >
                    <option value="auto">{locale === 'ar' ? 'كشف تلقائي' : 'Auto Detect'}</option>
                    <option value="bot">Bot Token</option>
                    <option value="user">User Token</option>
                  </select>
                  <button
                    type="submit"
                    disabled={vaultBusy}
                    className="sm:col-span-2 py-2 px-3 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {vaultBusy ? '...' : locale === 'ar' ? 'تحقق وحفظ' : 'Verify & Save'}
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                {savedTokens.length === 0 ? (
                  <div className="p-4 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
                    {locale === 'ar'
                      ? 'لا توجد توكنات محفوظة بعد. أي بوت تنشئه من Maker أو توكن تضيفه هنا سيُحفظ تلقائياً.'
                      : 'No saved tokens yet. Bots created in Maker or tokens added here are saved automatically.'}
                  </div>
                ) : (
                  savedTokens.map((tok) => (
                    <div
                      key={tok.id}
                      className="p-3.5 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {tok.avatarUrl ? (
                          <img
                            src={tok.avatarUrl}
                            alt={tok.username}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-lg object-cover border border-[var(--border-hairline)] shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--brand-accent)] shrink-0">
                            <KeyRound className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                            {tok.label}
                          </div>
                          <div className="text-[11px] font-mono text-[var(--text-muted)] truncate" dir="ltr">
                            {tok.tokenType.toUpperCase()} · @{tok.username} · {tok.tokenMasked}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSavedTokenId(tok.id);
                            setActiveTokenSource('saved');
                            setActiveTab('leave');
                          }}
                          className="px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg cursor-pointer"
                        >
                          {locale === 'ar' ? 'استخدام في الخدمات' : 'Use in Services'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVaultToken(tok.id)}
                          className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg cursor-pointer"
                          title="Delete saved token"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab 1: Discord Embed & Webhook */}
      {activeTab === 'embed' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-muted)]">Author</label>
                <input
                  type="text"
                  value={embedAuthor}
                  onChange={(e) => setEmbedAuthor(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-muted)]">Accent Color</label>
                <input
                  type="color"
                  value={embedColor}
                  onChange={(e) => setEmbedColor(e.target.value)}
                  className="w-full h-[38px] px-1 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] cursor-pointer"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-muted)]">Title</label>
              <input
                type="text"
                value={embedTitle}
                onChange={(e) => setEmbedTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-muted)]">Description</label>
              <textarea
                rows={3}
                value={embedDesc}
                onChange={(e) => setEmbedDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-muted)]">Footer</label>
              <input
                type="text"
                value={embedFooter}
                onChange={(e) => setEmbedFooter(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
            </div>

            <form onSubmit={handleSendWebhook} className="pt-3 border-t border-[var(--border-hairline)] space-y-3">
              <label className="block text-xs font-medium text-[var(--text-muted)]">
                {locale === 'ar'
                  ? 'إرسال مباشر عبر Discord Webhook URL'
                  : 'Send directly via Discord Webhook URL'}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://discord.com/api/webhooks/..."
                  className="flex-1 px-3 py-2 text-sm font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{locale === 'ar' ? 'إرسال' : 'Send'}</span>
                </button>
              </div>
              {webhookStatus && (
                <p className="text-xs text-[var(--text-muted)]">{webhookStatus}</p>
              )}
            </form>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[#1e1f22] p-5 text-[#dbdee1] space-y-3" dir="ltr">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <span>ايجيس</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#5865f2] text-white font-medium">
                  APP
                </span>
              </div>
              <div
                className="rounded-md bg-[#2b2d31] p-4 space-y-2 border border-white/5"
                style={{ boxShadow: `inset 3px 0 0 0 ${embedColor}` }}
              >
                {embedAuthor && <div className="text-xs font-semibold text-white/90">{embedAuthor}</div>}
                {embedTitle && <div className="text-sm font-bold text-white">{embedTitle}</div>}
                {embedDesc && <div className="text-sm text-[#dbdee1] whitespace-pre-wrap">{embedDesc}</div>}
                {embedFooter && <div className="text-xs text-[#949ba4] pt-1">{embedFooter}</div>}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-muted)]">JSON Payload</span>
                <button
                  type="button"
                  onClick={handleCopyEmbedJson}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--brand-accent)] cursor-pointer"
                >
                  {copiedEmbed ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedEmbed ? (locale === 'ar' ? 'تم النسخ' : 'Copied') : locale === 'ar' ? 'نسخ JSON' : 'Copy JSON'}</span>
                </button>
              </div>
              <pre className="text-xs font-mono overflow-x-auto p-3 rounded-lg bg-[var(--bg-soft)] text-[var(--text-primary)]" dir="ltr">
                {JSON.stringify(embedPayload, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Live DNS & Port Checker */}
      {activeTab === 'network' && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-6">
          <form onSubmit={handleCheckDnsPing} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-6 space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-muted)]">
                {locale === 'ar' ? 'اسم النطاق (Domain / Host)' : 'Public Hostname / Domain'}
              </label>
              <input
                type="text"
                required
                value={targetHost}
                onChange={(e) => setTargetHost(e.target.value)}
                placeholder="discord.com"
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                dir="ltr"
              />
            </div>
            <div className="md:col-span-3 space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-muted)]">
                {locale === 'ar' ? 'المنفذ (Port)' : 'TCP Port'}
              </label>
              <input
                type="number"
                min={1}
                max={65535}
                value={targetPort}
                onChange={(e) => setTargetPort(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                dir="ltr"
              />
            </div>
            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={checkingNet}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer disabled:opacity-50"
              >
                <Globe className="w-4 h-4" />
                <span>
                  {checkingNet
                    ? locale === 'ar'
                      ? 'جاري الفحص...'
                      : 'Probing...'
                    : locale === 'ar'
                      ? 'فحص DNS والمنفذ'
                      : 'Run Live Probe'}
                </span>
              </button>
            </div>
          </form>

          {netError && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
              {netError}
            </div>
          )}

          {netResult && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[var(--border-hairline)]">
              <div className="p-4 rounded-lg bg-[var(--bg-soft)] space-y-1">
                <div className="text-xs text-[var(--text-muted)]">TCP Port {netResult.port}</div>
                <div className="text-base font-bold font-mono tabular-nums text-[var(--text-primary)]">
                  {netResult.open ? 'OPEN' : 'CLOSED'} · {netResult.latencyMs} ms
                </div>
                <div className="text-xs text-[var(--text-muted)]">{netResult.detail}</div>
              </div>
              <div className="p-4 rounded-lg bg-[var(--bg-soft)] space-y-1">
                <div className="text-xs text-[var(--text-muted)]">DNS A Records (IPv4)</div>
                <div className="text-xs font-mono text-[var(--text-primary)] space-y-0.5" dir="ltr">
                  {netResult.addresses.map((ip) => (
                    <div key={ip}>{ip}</div>
                  ))}
                </div>
              </div>
              <div className="p-4 rounded-lg bg-[var(--bg-soft)] space-y-1">
                <div className="text-xs text-[var(--text-muted)]">MX Mail Records</div>
                <div className="text-xs font-mono text-[var(--text-primary)] space-y-0.5" dir="ltr">
                  {netResult.mx.length > 0 ? netResult.mx.map((m) => <div key={m}>{m}</div>) : <div>None</div>}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: JSON / ENV Formatter */}
      {activeTab === 'formatter' && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Code2 className="w-4 h-4 text-[var(--brand-accent)]" />
              <span>{locale === 'ar' ? 'إدخال JSON أو ENV' : 'Input JSON or .env'}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleFormatJson(false)}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
              >
                Pretty JSON
              </button>
              <button
                type="button"
                onClick={() => handleFormatJson(true)}
                className="px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer"
              >
                Minify JSON
              </button>
              <button
                type="button"
                onClick={handleEnvToJson}
                className="px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer"
              >
                .env to JSON
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <textarea
              rows={10}
              value={rawCode}
              onChange={(e) => setRawCode(e.target.value)}
              className="w-full p-3.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              dir="ltr"
            />
            <div className="p-3.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] min-h-[210px]">
              {formatError ? (
                <div className="text-xs font-mono text-red-400">{formatError}</div>
              ) : (
                <pre className="text-xs font-mono text-[var(--text-primary)] whitespace-pre-wrap" dir="ltr">
                  {formatOutput ?? '// Output will appear here'}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Cron & Startup Command Builder */}
      {activeTab === 'cron' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
              <Clock className="w-4 h-4 text-[var(--brand-accent)]" />
              <span>{locale === 'ar' ? 'مولد تعبير Cron' : 'Cron Schedule Expression'}</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">Minute</label>
                <input
                  type="text"
                  value={cronMinute}
                  onChange={(e) => setCronMinute(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">Hour</label>
                <input
                  type="text"
                  value={cronHour}
                  onChange={(e) => setCronHour(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">Day of Month</label>
                <input
                  type="text"
                  value={cronDay}
                  onChange={(e) => setCronDay(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  dir="ltr"
                />
              </div>
            </div>
            <div className="p-4 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] font-mono text-sm text-[var(--text-primary)]" dir="ltr">
              {cronMinute || '*'} {cronHour || '*'} {cronDay || '*'} * *
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="text-sm font-bold text-[var(--text-primary)]">
              {locale === 'ar' ? 'مولد أمر تشغيل السيرفر' : 'Server Startup Flag Generator'}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <select
                value={runtimeType}
                onChange={(e) => setRuntimeType(e.target.value as 'node' | 'python' | 'minecraft')}
                className="px-3 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              >
                <option value="node">Node.js</option>
                <option value="python">Python</option>
                <option value="minecraft">Minecraft JVM</option>
              </select>
              <input
                type="text"
                value={entryFile}
                onChange={(e) => setEntryFile(e.target.value)}
                placeholder="index.js"
                className="px-3 py-2 text-sm font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                dir="ltr"
              />
              <input
                type="number"
                min={1}
                max={64}
                value={ramLimitGb}
                onChange={(e) => setRamLimitGb(e.target.value)}
                className="px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                dir="ltr"
              />
            </div>
            <div className="p-4 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] font-mono text-xs text-[var(--text-primary)] break-all" dir="ltr">
              {startupCommand}
            </div>
          </div>
        </div>
      )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
