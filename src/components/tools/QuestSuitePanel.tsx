import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  Copy,
  Crown,
  Gamepad2,
  Gem,
  Gift,
  Glasses,
  LayoutDashboard,
  Lock,
  MessageSquare,
  Mic,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Send,
  Server,
  ShieldCheck,
  Trophy,
  UserSearch,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { CloudBot, DiscordGuildSummary, Locale, PublicUser, SavedDiscordToken } from '../../types/cloud';
import { api } from '../../lib/api';
import { QuestsTab } from './QuestsTab';
import { AccountStatusTab } from './AccountStatusTab';
import { MetaVrTab } from './MetaVrTab';
import { VoicePinTab } from './VoicePinTab';
import { DiscordExtendedToolsTab } from './DiscordExtendedToolsTab';

type SuiteSection = 'free' | 'vip' | 'leaderboard' | 'accounts' | 'send-panel' | 'status';
type SuiteCategory = 'all' | 'quests' | 'presence' | 'messages' | 'account' | 'ranking' | 'vip';
type SuiteToolId =
  | 'menu'
  | 'quests'
  | 'auto-quest'
  | 'status'
  | 'vr'
  | 'voice'
  | 'boosts'
  | 'nitro'
  | 'profile'
  | 'badges'
  | 'dmclean';

interface QuestSuitePanelProps {
  locale: Locale;
  user: PublicUser | null;
  linkedBot?: CloudBot | null;
  savedTokens: SavedDiscordToken[];
  selectedSavedTokenId: string;
  onSelectSavedTokenId: (id: string) => void;
  onTokensChanged: () => void;
  onRequireAuth: () => void;
}

interface LookupProfile {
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
}

interface NitroStatus {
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
}

interface ServerBoostStatus {
  guildId: string;
  guildName: string;
  iconUrl: string | null;
  level: number;
  boostsCount: number;
  nextLevel: number | null;
  boostsNeededForNext: number;
  progressPercent: number;
}

const AEGIS_LOGO = '/assets/aistudio/image_6151147f.webp';

export function QuestSuitePanel({
  locale,
  user,
  linkedBot,
  savedTokens,
  selectedSavedTokenId,
  onSelectSavedTokenId,
  onTokensChanged,
  onRequireAuth,
}: QuestSuitePanelProps) {
  const isAr = locale === 'ar' || locale === 'ku';
  const userTokens = useMemo(
    () => savedTokens.filter((t) => t.tokenType === 'user'),
    [savedTokens]
  );
  const activeUserTokenId = userTokens.some((t) => t.id === selectedSavedTokenId)
    ? selectedSavedTokenId
    : userTokens[0]?.id || '';
  const activeTokenObj =
    savedTokens.find((t) => t.id === activeUserTokenId) ||
    savedTokens.find((t) => t.id === selectedSavedTokenId) ||
    userTokens[0] ||
    savedTokens[0] ||
    null;

  const [section, setSection] = useState<SuiteSection>('free');
  const [category, setCategory] = useState<SuiteCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTool, setActiveTool] = useState<SuiteToolId>('menu');
  const [extRawToken, setExtRawToken] = useState('');
  const [pingMs, setPingMs] = useState<number>(186);

  const [autoQuestPaid, setAutoQuestPaid] = useState(user?.role === 'owner');
  const [showPaidModal, setShowPaidModal] = useState(false);
  const [autoStarting, setAutoStarting] = useState(false);
  const [autoMsg, setAutoMsg] = useState<string | null>(null);
  const [autoErr, setAutoErr] = useState<string | null>(null);

  // Boosts & Nitro state
  const [guildIdInput, setGuildIdInput] = useState(linkedBot?.liveGuilds?.[0]?.guildId || '');
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [statusErr, setStatusErr] = useState<string | null>(null);
  const [nitroData, setNitroData] = useState<NitroStatus | null>(null);
  const [boostData, setBoostData] = useState<ServerBoostStatus | null>(null);

  // Profile Lookup state
  const [lookupUserId, setLookupUserId] = useState('');
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [profileResult, setProfileResult] = useState<LookupProfile | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  // Send interactive panel to Discord channel state
  const [panelGuildId, setPanelGuildId] = useState(linkedBot?.liveGuilds?.[0]?.guildId || '');
  const [panelChannels, setPanelChannels] = useState<Array<{ id: string; name: string }>>([]);
  const [panelChannelId, setPanelChannelId] = useState('');
  const [loadingPanelChannels, setLoadingPanelChannels] = useState(false);
  const [sendingPanel, setSendingPanel] = useState(false);
  const [panelSendMsg, setPanelSendMsg] = useState<string | null>(null);
  const [panelSendErr, setPanelSendErr] = useState<string | null>(null);
  const [copiedPanelCmd, setCopiedPanelCmd] = useState<string | null>(null);

  const botGuildSummaries: DiscordGuildSummary[] = useMemo(
    () =>
      (linkedBot?.liveGuilds || []).map((g) => ({
        id: g.guildId,
        name: g.guildName,
        iconUrl: g.iconUrl || undefined,
        owner: false,
        permissions: '0',
        hasAdmin: false,
      })),
    [linkedBot?.liveGuilds]
  );

  useEffect(() => {
    if (!user) {
      setAutoQuestPaid(false);
      return;
    }
    const started = performance.now();
    api
      .getQuestAccess()
      .then((res) => {
        setAutoQuestPaid(Boolean(res.autoQuestPaid));
        setPingMs(Math.max(12, Math.round(performance.now() - started)));
      })
      .catch(() => setAutoQuestPaid(user.role === 'owner'));
  }, [user?.id, user?.role]);

  useEffect(() => {
    if (!linkedBot?.id || !panelGuildId) {
      setPanelChannels([]);
      return;
    }
    let cancelled = false;
    setLoadingPanelChannels(true);
    api
      .getBotGuildMeta(linkedBot.id, panelGuildId)
      .then((res) => {
        if (cancelled) return;
        const chs = (res.meta?.textChannels || []).map((c) => ({ id: c.id, name: c.name }));
        setPanelChannels(chs);
        setPanelChannelId((prev) => (prev && chs.some((c) => c.id === prev) ? prev : chs[0]?.id || prev));
      })
      .catch(() => {
        if (!cancelled) setPanelChannels([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingPanelChannels(false);
      });
    return () => {
      cancelled = true;
    };
  }, [linkedBot?.id, panelGuildId]);

  useEffect(() => {
    if (!panelGuildId && linkedBot?.liveGuilds?.[0]?.guildId) {
      setPanelGuildId(linkedBot.liveGuilds[0].guildId);
    }
  }, [linkedBot?.liveGuilds, panelGuildId]);

  useEffect(() => {
    if (!guildIdInput && linkedBot?.liveGuilds?.[0]?.guildId) {
      setGuildIdInput(linkedBot.liveGuilds[0].guildId);
    }
  }, [linkedBot?.liveGuilds, guildIdInput]);

  // Real Leaderboard / Ranking derived from completedLogs (no fake mock entries)
  const leaderboardEntries = useMemo(() => {
    const logs = linkedBot?.questConfig?.completedLogs || [];
    const byUser = new Map<
      string,
      { key: string; userTag: string; userId?: string; count: number; lastReward: string; lastAt: string }
    >();
    for (const log of logs) {
      const key = log.userId || log.userTag || 'unknown';
      const cur = byUser.get(key);
      if (cur) {
        cur.count += 1;
        if (log.completedAt > cur.lastAt) {
          cur.lastAt = log.completedAt;
          cur.lastReward = log.rewardName || log.questName || cur.lastReward;
        }
      } else {
        byUser.set(key, {
          key,
          userTag: log.userTag || log.userId || 'Member',
          userId: log.userId,
          count: 1,
          lastReward: log.rewardName || log.questName || '—',
          lastAt: log.completedAt,
        });
      }
    }
    return Array.from(byUser.values()).sort((a, b) => b.count - a.count);
  }, [linkedBot?.questConfig?.completedLogs]);

  const CATEGORIES: Array<{ id: SuiteCategory; labelAr: string; labelEn: string }> = [
    { id: 'all', labelAr: 'الكل', labelEn: 'All' },
    { id: 'quests', labelAr: 'الكويست', labelEn: 'Quests' },
    { id: 'presence', labelAr: 'الحالة والنشاط', labelEn: 'Presence & Activity' },
    { id: 'messages', labelAr: 'الرسائل', labelEn: 'Messages' },
    { id: 'account', labelAr: 'الحساب والسيرفرات', labelEn: 'Account & Servers' },
    { id: 'ranking', labelAr: 'التصنيف', labelEn: 'Ranking' },
    { id: 'vip', labelAr: 'المدفوع VIP', labelEn: 'Paid VIP' },
  ];

  const TOOLS: Array<{
    id: Exclude<SuiteToolId, 'menu'>;
    cat: Exclude<SuiteCategory, 'all' | 'ranking'>;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    statusAr: string;
    statusEn: string;
    active?: boolean;
    paidOnly?: boolean;
    icon: typeof Trophy;
  }> = [
    {
      id: 'quests',
      cat: 'quests',
      titleAr: 'الكويستات (Quests)',
      titleEn: 'Discord Quests',
      descAr: 'جلب مهام الكويستات في حسابك وإكمالها مع متابعة نسبة التقدم لكل مهمة.',
      descEn: 'Fetch active quests on your account and complete them freely with live progress.',
      statusAr: 'متاحة · مجانية',
      statusEn: 'Ready · Free',
      active: true,
      icon: Trophy,
    },
    {
      id: 'status',
      cat: 'presence',
      titleAr: 'الحالة (Rich Presence)',
      titleEn: 'Rich Presence',
      descAr: 'اختر الحساب وحالة الحساب ثم أدخل الاسم والوصف وارفع صورة بصيغة PNG.',
      descEn: 'Customize account presence, status text, and activity image in real time.',
      statusAr: activeTokenObj ? 'جاهزة' : 'متوقفة',
      statusEn: activeTokenObj ? 'Ready' : 'Idle',
      active: Boolean(activeTokenObj),
      icon: Gamepad2,
    },
    {
      id: 'vr',
      cat: 'presence',
      titleAr: 'وضع VR',
      titleEn: 'Meta VR Mode',
      descAr: 'اختر الحساب ثم اضغط تشغيل لتفعيل وضع نظارة Meta VR الحقيقية على الحساب.',
      descEn: 'Activate real Meta Quest VR headset presence on your Discord account.',
      statusAr: activeTokenObj ? 'جاهزة' : 'متوقفة',
      statusEn: activeTokenObj ? 'Ready' : 'Idle',
      active: Boolean(activeTokenObj),
      icon: Glasses,
    },
    {
      id: 'dmclean',
      cat: 'messages',
      titleAr: 'أداة رسائل الخاص (DM)',
      titleEn: 'DM Messages Tool',
      descAr: 'اختر الحساب لعرض محادثات الخاص وإدارتها وتنظيف رسائلك بسرعة وأمان.',
      descEn: 'Manage and clean your Discord DM conversations cleanly.',
      statusAr: activeTokenObj ? 'جاهزة' : 'متوقفة',
      statusEn: activeTokenObj ? 'Ready' : 'Idle',
      icon: MessageSquare,
    },
    {
      id: 'voice',
      cat: 'presence',
      titleAr: 'الصوت (Voice)',
      titleEn: 'Voice Pin 24/7',
      descAr: 'اختر الحساب وأدخل آيدي السيرفر وآيدي الصوت ثم شغّل الاتصال الصوتي.',
      descEn: 'Stay connected inside a Discord voice channel with 24/7 stability.',
      statusAr: activeTokenObj ? 'جاهزة' : 'متوقفة',
      statusEn: activeTokenObj ? 'Ready' : 'Idle',
      icon: Mic,
    },
    {
      id: 'boosts',
      cat: 'account',
      titleAr: 'البوستات والمستوى',
      titleEn: 'Server Boosts',
      descAr: 'عرض مستوى بوستات السيرفر وعدد البوستات المتبقية للمستوى القادم ونسبة التقدم.',
      descEn: 'Inspect server boost tier, remaining boosts needed, and progress percentage.',
      statusAr: linkedBot ? 'متصلة بالبوت' : 'جاهزة',
      statusEn: linkedBot ? 'Linked' : 'Ready',
      active: Boolean(linkedBot),
      icon: Rocket,
    },
    {
      id: 'nitro',
      cat: 'account',
      titleAr: 'النيترو والشارة',
      titleEn: 'Nitro & Badge',
      descAr: 'اعرف نوع النيترو وكم باقي على التجديد وكم باقي لترقية شارة النيترو وسلوتات البوست.',
      descEn: 'Track Nitro plan, renewal countdown, next evolving badge, and boost slots.',
      statusAr: activeUserTokenId ? 'جاهزة' : 'متوقفة',
      statusEn: activeUserTokenId ? 'Ready' : 'Idle',
      active: Boolean(activeUserTokenId),
      icon: Gem,
    },
    {
      id: 'profile',
      cat: 'account',
      titleAr: 'كشف البروفايل بالآيدي',
      titleEn: 'Profile Lookup',
      descAr: 'أدخل آيدي أي شخص ليظهر لك الأفتار والبنر والإطار والشارات وتاريخ الإنشاء وعمر الحساب.',
      descEn: 'Lookup any Discord user ID for avatar, banner, frame, badges, and account age.',
      statusAr: linkedBot || activeTokenObj ? 'متصلة' : 'متوقفة',
      statusEn: linkedBot || activeTokenObj ? 'Linked' : 'Idle',
      active: Boolean(linkedBot || activeTokenObj),
      icon: UserSearch,
    },
    {
      id: 'badges',
      cat: 'account',
      titleAr: 'فحص الشارات (Badges)',
      titleEn: 'Account Badges',
      descAr: 'فحص جميع شارات حساب دسكورد الحقيقية وعرض حالة كل شارة وتفاصيل الحساب.',
      descEn: 'Decode all Discord account badges and public flags accurately.',
      statusAr: 'جاهزة',
      statusEn: 'Ready',
      icon: ShieldCheck,
    },
    {
      id: 'auto-quest',
      cat: 'vip',
      titleAr: 'أوتو كويست (Auto Quest)',
      titleEn: 'Auto Quest (VIP)',
      descAr: 'إكمال جميع مهام الكويست غير المكتملة تلقائياً بضغطة واحدة وبسرعة متوازنة.',
      descEn: 'Automatically complete all eligible incomplete quests with one click.',
      statusAr: autoQuestPaid ? 'مفعّلة (VIP)' : 'مدفوع فقط',
      statusEn: autoQuestPaid ? 'Unlocked' : 'Paid Only',
      paidOnly: true,
      active: autoQuestPaid,
      icon: Zap,
    },
  ];

  const visibleTools = TOOLS.filter((tool) => {
    if (section === 'vip' && tool.cat !== 'vip') return false;
    if (section === 'free' && category !== 'all' && category !== 'ranking' && tool.cat !== category) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      tool.titleAr.toLowerCase().includes(q) ||
      tool.titleEn.toLowerCase().includes(q) ||
      tool.descAr.toLowerCase().includes(q) ||
      tool.descEn.toLowerCase().includes(q)
    );
  });

  const handleOpenTool = (toolId: Exclude<SuiteToolId, 'menu'>) => {
    if (toolId === 'auto-quest' && !autoQuestPaid) {
      setShowPaidModal(true);
      return;
    }
    setActiveTool(toolId);
  };

  const handleSelectSidebar = (target: SuiteSection) => {
    setSection(target);
    setActiveTool('menu');
    if (target === 'vip') setCategory('vip');
    else if (target === 'leaderboard') setCategory('ranking');
    else if (target === 'free') setCategory('all');
  };

  const handleSendPanelToChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkedBot) return;
    const cleanCh = panelChannelId.replace(/[<#>]/g, '').trim();
    if (!/^\d{17,20}$/.test(cleanCh)) {
      setPanelSendErr(isAr ? 'اختر روم أو أدخل آيدي روم صحيح (17 إلى 20 رقم).' : 'Select a room or enter a valid Channel ID.');
      return;
    }
    setSendingPanel(true);
    setPanelSendErr(null);
    setPanelSendMsg(null);
    try {
      await api.sendQuestSuitePanel(linkedBot.id, cleanCh);
      setPanelSendMsg(
        isAr ? `تم إرسال اللوحة التفاعلية بنجاح إلى الروم #${cleanCh}!` : `Panel sent to channel #${cleanCh}!`
      );
    } catch (err) {
      setPanelSendErr(err instanceof Error ? err.message : isAr ? 'تعذر إرسال اللوحة.' : 'Failed to send panel.');
    } finally {
      setSendingPanel(false);
    }
  };

  const handleLoadNitroBoost = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setLoadingStatus(true);
    setStatusErr(null);
    try {
      const res = await api.getNitroBoostStatus({
        guildId: guildIdInput.trim() || undefined,
        botId: linkedBot?.id || undefined,
        savedTokenId: activeUserTokenId || undefined,
      });
      setNitroData(res.nitro);
      setBoostData(res.serverBoost);
    } catch (err) {
      setStatusErr(err instanceof Error ? err.message : 'Failed to inspect Nitro/Boost status');
    } finally {
      setLoadingStatus(false);
    }
  };

  const handleLookupProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const cleanId = lookupUserId.trim();
    if (!/^\d{17,20}$/.test(cleanId)) {
      setProfileErr(isAr ? 'أدخل آيدي دسكورد صحيح (17 إلى 20 رقم).' : 'Enter a valid 17-20 digit Discord User ID.');
      return;
    }
    setLoadingProfile(true);
    setProfileErr(null);
    try {
      const res = await api.lookupDiscordProfile({
        userId: cleanId,
        botId: linkedBot?.id || undefined,
        savedTokenId: selectedSavedTokenId || activeUserTokenId || undefined,
      });
      setProfileResult(res.profile);
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Profile lookup failed');
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleTriggerAutoQuest = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!autoQuestPaid) {
      setShowPaidModal(true);
      return;
    }
    if (!activeUserTokenId) {
      setAutoErr(isAr ? 'اختر أو أضف توكن حساب شخصي أولاً من قسم الكويستات.' : 'Select a saved user token first.');
      return;
    }
    setAutoStarting(true);
    setAutoErr(null);
    setAutoMsg(null);
    try {
      const res = await api.startAutoQuestRun({
        savedTokenId: activeUserTokenId,
        speedMode: 'ultra-safe',
      });
      setAutoMsg(
        res.message ||
          (isAr
            ? `تم تشغيل ${res.startedCount} مهمة كويست تلقائياً بأمان تام.`
            : `Auto-started ${res.startedCount} quest(s) safely.`)
      );
    } catch (err) {
      const maybe = err as Error & { code?: string };
      if (maybe.code === 'PAID_ONLY') {
        setShowPaidModal(true);
      } else {
        setAutoErr(maybe.message || 'Auto Quest failed');
      }
    } finally {
      setAutoStarting(false);
    }
  };

  const showRankingView = section === 'leaderboard' || (section === 'free' && category === 'ranking');
  const displayAccountName = activeTokenObj?.username || user?.name || (isAr ? 'غير محدد' : 'None');
  const bannerTitle =
    section === 'vip'
      ? isAr
        ? 'الأدوات المدفوعة (VIP)'
        : 'Paid VIP Tools'
      : section === 'leaderboard' || category === 'ranking'
        ? isAr
          ? 'التصنيف (Leaderboard)'
          : 'Ranking & Leaderboard'
        : section === 'accounts'
          ? isAr
            ? 'إدارة الحسابات'
            : 'Manage Accounts'
          : section === 'send-panel'
            ? isAr
              ? 'إرسال اللوحة إلى روم دسكورد'
              : 'Send Panel to Discord Room'
            : section === 'status'
              ? isAr
                ? 'حالة النظام والبوت'
                : 'System & Bot Status'
              : isAr
                ? 'الأدوات المجانية'
                : 'Free Tools';

  const BannerIcon =
    section === 'vip'
      ? Crown
      : section === 'leaderboard' || category === 'ranking'
        ? Trophy
        : section === 'accounts'
          ? Users
          : section === 'send-panel'
            ? Send
            : section === 'status'
              ? Server
              : Gift;

  return (
    <div
      className="rounded-2xl border border-[#222226] bg-[#09090b] text-zinc-100 overflow-hidden shadow-2xl"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Top Bar (Exact Screenshot Layout) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-[#1d1d21] bg-[#0c0c0e]">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
            {activeTool !== 'menu'
              ? TOOLS.find((t) => t.id === activeTool)?.[isAr ? 'titleAr' : 'titleEn'] || bannerTitle
              : bannerTitle}
          </h2>
          {activeTool !== 'menu' && (
            <button
              type="button"
              onClick={() => setActiveTool('menu')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border border-[#2a2a30] bg-[#16161a] text-zinc-200 hover:bg-[#1f1f25] cursor-pointer"
            >
              <ArrowRight className="w-3 h-3" />
              <span>{isAr ? 'رجوع' : 'Back'}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#25252a] bg-[#121215] text-[11px] font-mono text-zinc-300"
            dir="ltr"
          >
            <Activity className="w-3 h-3 text-zinc-400" />
            <span>{pingMs} ms</span>
          </div>

          <button
            type="button"
            onClick={() => {
              setSection('accounts');
              setActiveTool('menu');
            }}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-white text-black hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'إضافة حساب' : 'Add Account'}</span>
          </button>

          <div className="inline-flex items-center gap-2 ps-1 pe-2.5 py-1 rounded-full border border-[#25252a] bg-[#121215]">
            <img
              src={activeTokenObj?.avatarUrl || user?.avatarUrl || AEGIS_LOGO}
              alt=""
              className="w-5 h-5 rounded-full object-cover bg-zinc-800"
            />
            <span className="text-[11px] font-bold text-zinc-200 max-w-[90px] truncate" dir="ltr">
              {displayAccountName}
            </span>
          </div>
        </div>
      </div>

      {/* Main Split: Right Sidebar + Content Grid */}
      <div className="flex flex-col lg:flex-row min-h-[580px]">
        {/* Sidebar (Matches Screenshot 1:1) */}
        <aside className="lg:w-60 shrink-0 border-b lg:border-b-0 lg:border-e border-[#1d1d21] bg-[#0c0c0e] p-3.5 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            {/* Brand Header */}
            <div className="flex items-center gap-2.5 px-2 pt-1">
              <img
                src={AEGIS_LOGO}
                alt="ايجيس"
                className="w-8 h-8 rounded-lg object-cover border border-[#2b2b30]"
              />
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-white leading-tight truncate">
                  {linkedBot ? linkedBot.name : 'ايجيس'}
                </div>
                <div className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-zinc-300 inline-block" />
                  <span>{isAr ? 'لوحة التحكم' : 'Dashboard'}</span>
                </div>
              </div>
            </div>

            {/* Navigation Groups */}
            <div className="space-y-4">
              <div>
                <div className="px-2.5 mb-1.5 text-[10px] font-bold text-zinc-500">
                  {isAr ? 'الرئيسية' : 'Main'}
                </div>
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => handleSelectSidebar('free')}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      section === 'free' && activeTool === 'menu' && category === 'all'
                        ? 'bg-[#1a1a1f] text-white'
                        : 'text-zinc-400 hover:text-white hover:bg-[#141418]'
                    }`}
                  >
                    <LayoutDashboard className="w-4 h-4 shrink-0" />
                    <span>{isAr ? 'لوحة التحكم' : 'Dashboard'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectSidebar('accounts')}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      section === 'accounts'
                        ? 'bg-[#1a1a1f] text-white'
                        : 'text-zinc-400 hover:text-white hover:bg-[#141418]'
                    }`}
                  >
                    <Users className="w-4 h-4 shrink-0" />
                    <span>{isAr ? 'إدارة الحسابات' : 'Manage Accounts'}</span>
                  </button>
                </div>
              </div>

              <div>
                <div className="px-2.5 mb-1.5 text-[10px] font-bold text-zinc-500">
                  {isAr ? 'الأدوات' : 'Tools'}
                </div>
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => handleSelectSidebar('free')}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      section === 'free'
                        ? 'bg-[#1d1d22] text-white border border-[#2b2b31]'
                        : 'text-zinc-400 hover:text-white hover:bg-[#141418] border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Gift className="w-4 h-4 shrink-0" />
                      <span>{isAr ? 'الأدوات المجانية' : 'Free Tools'}</span>
                    </span>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#27272d] text-zinc-300">
                      {isAr ? 'مجاني' : 'Free'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectSidebar('vip')}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      section === 'vip'
                        ? 'bg-[#1d1d22] text-white border border-[#2b2b31]'
                        : 'text-zinc-400 hover:text-white hover:bg-[#141418] border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Crown className="w-4 h-4 shrink-0" />
                      <span>{isAr ? 'الأدوات المدفوعة' : 'Paid Tools'}</span>
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#27272d] text-zinc-300">
                      VIP
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectSidebar('leaderboard')}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      section === 'leaderboard'
                        ? 'bg-[#1d1d22] text-white border border-[#2b2b31]'
                        : 'text-zinc-400 hover:text-white hover:bg-[#141418] border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Trophy className="w-4 h-4 shrink-0" />
                      <span>{isAr ? 'التصنيف' : 'Ranking'}</span>
                    </span>
                    <span className="text-[10px] font-mono text-zinc-400">{leaderboardEntries.length}</span>
                  </button>
                </div>
              </div>

              <div>
                <div className="px-2.5 mb-1.5 text-[10px] font-bold text-zinc-500">
                  {isAr ? 'النظام' : 'System'}
                </div>
                <div className="space-y-1">
                  {linkedBot && (
                    <button
                      type="button"
                      onClick={() => handleSelectSidebar('send-panel')}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        section === 'send-panel'
                          ? 'bg-[#1d1d22] text-white border border-[#2b2b31]'
                          : 'text-zinc-400 hover:text-white hover:bg-[#141418] border border-transparent'
                      }`}
                    >
                      <Send className="w-4 h-4 shrink-0" />
                      <span>{isAr ? 'إرسال للروم (Panel)' : 'Send Panel'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleSelectSidebar('status')}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      section === 'status'
                        ? 'bg-[#1d1d22] text-white border border-[#2b2b31]'
                        : 'text-zinc-400 hover:text-white hover:bg-[#141418] border border-transparent'
                    }`}
                  >
                    <Server className="w-4 h-4 shrink-0" />
                    <span>{isAr ? 'حالة النظام' : 'System Status'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Account Card + White Add Button */}
          <div className="space-y-2.5 pt-3 border-t border-[#1d1d21]">
            <button
              type="button"
              onClick={() => {
                setSection('accounts');
                setActiveTool('menu');
              }}
              className="w-full py-2.5 rounded-xl bg-white text-black text-xs font-extrabold flex items-center justify-center gap-1.5 hover:bg-zinc-200 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'إضافة حساب' : 'Add Account'}</span>
            </button>

            <div className="flex items-center gap-2.5 p-2 rounded-xl border border-[#222226] bg-[#121215]">
              <img
                src={activeTokenObj?.avatarUrl || user?.avatarUrl || AEGIS_LOGO}
                alt=""
                className="w-8 h-8 rounded-full object-cover bg-zinc-800 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-white truncate" dir="ltr">
                  {displayAccountName}
                </div>
                <div className="text-[10px] text-zinc-500 truncate">
                  {activeTokenObj ? (isAr ? 'حساب دسكورد' : 'Discord Account') : isAr ? 'غير مرتبط' : 'Not linked'}
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content Canvas */}
        <div className="flex-1 min-w-0 p-4 sm:p-5 space-y-4 bg-[#09090b]">
          {/* Banner Header Card */}
          <div className="rounded-2xl border border-[#222226] bg-[#101012] p-5 flex items-center gap-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#18181b] border border-[#27272a] flex items-center justify-center shrink-0">
              <BannerIcon className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-lg sm:text-xl font-extrabold text-white truncate">{bannerTitle}</h3>
              <p className="text-xs text-zinc-400 mt-0.5 truncate">
                {section === 'leaderboard' || category === 'ranking'
                  ? isAr
                    ? `${leaderboardEntries.length} شخص مصنّف · الترتيب المباشر لإنجازات الكويست`
                    : `${leaderboardEntries.length} ranked members`
                  : isAr
                    ? `${TOOLS.length} أداة · الحساب المحدد: ${displayAccountName}`
                    : `${TOOLS.length} tools · Selected account: ${displayAccountName}`}
              </p>
            </div>
          </div>

          {/* Accounts Manager Section */}
          {section === 'accounts' && activeTool === 'menu' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#222226] bg-[#111113] p-4 space-y-3">
                <div className="text-sm font-extrabold text-white">
                  {isAr ? 'الحسابات المحفوظة' : 'Saved Accounts'}
                </div>
                {savedTokens.length === 0 ? (
                  <div className="py-10 text-center rounded-xl border border-dashed border-[#2a2a30] bg-[#0c0c0e] text-xs font-bold text-zinc-400">
                    {isAr ? 'لا يوجد شخص' : 'No accounts found'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {savedTokens.map((tok) => {
                      const selected = tok.id === activeTokenObj?.id;
                      return (
                        <div
                          key={tok.id}
                          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                            selected
                              ? 'border-white/50 bg-[#18181c]'
                              : 'border-[#222226] bg-[#0e0e10]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={tok.avatarUrl || AEGIS_LOGO}
                              alt=""
                              className="w-9 h-9 rounded-full object-cover bg-zinc-800 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">{tok.label}</div>
                              <div className="text-[11px] font-mono text-zinc-400 truncate" dir="ltr">
                                @{tok.username}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectSavedTokenId(tok.id);
                              setSection('free');
                            }}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                              selected
                                ? 'bg-zinc-700 text-white'
                                : 'bg-white text-black hover:bg-zinc-200'
                            }`}
                          >
                            {selected ? (isAr ? 'محدد' : 'Active') : isAr ? 'اختيار' : 'Select'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSection('free');
                    setActiveTool('quests');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-black text-xs font-extrabold hover:bg-zinc-200 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAr ? 'ربط توكن حساب جديد من الكويستات' : 'Add Token via Quests'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Send Interactive Panel to Discord Room */}
          {section === 'send-panel' && linkedBot && activeTool === 'menu' && (
            <form
              onSubmit={handleSendPanelToChannel}
              className="rounded-xl border border-[#222226] bg-[#111113] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold text-white">
                    {isAr ? 'إرسال اللوحة إلى روم دسكورد (من الموقع أو بأمر)' : 'Send Panel to Discord Room'}
                  </h4>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {isAr
                      ? 'اختر السيرفر والروم واضغط إرسال، أو انسخ أحد الأوامر التالية واكتبه في دسكورد:'
                      : 'Choose a server & room or copy a Discord command:'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['/questpanel', `${linkedBot.prefix || '!'}questpanel`, `${linkedBot.prefix || '!'}لوحة`].map((cmdText) => (
                    <button
                      key={cmdText}
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(cmdText);
                        setCopiedPanelCmd(cmdText);
                        window.setTimeout(() => setCopiedPanelCmd(null), 1600);
                      }}
                      dir="ltr"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-bold border border-[#2c2c32] bg-[#18181c] text-white hover:border-white/40 cursor-pointer"
                    >
                      <Copy className="w-3 h-3 text-zinc-400" />
                      <span>{copiedPanelCmd === cmdText ? 'Copied' : cmdText}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                {linkedBot.liveGuilds && linkedBot.liveGuilds.length > 0 && (
                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                      {isAr ? 'السيرفر' : 'Server'}
                    </label>
                    <select
                      value={panelGuildId}
                      onChange={(e) => setPanelGuildId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#2a2a30] bg-[#0c0c0e] text-white"
                    >
                      {linkedBot.liveGuilds.map((g) => (
                        <option key={g.guildId} value={g.guildId}>
                          {g.guildName}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className={linkedBot.liveGuilds && linkedBot.liveGuilds.length > 0 ? 'md:col-span-3' : 'md:col-span-4'}>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    {isAr ? 'اختر الروم' : 'Select Room'}
                  </label>
                  <select
                    value={panelChannels.some((c) => c.id === panelChannelId) ? panelChannelId : ''}
                    onChange={(e) => {
                      if (e.target.value) setPanelChannelId(e.target.value);
                    }}
                    disabled={loadingPanelChannels || panelChannels.length === 0}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#2a2a30] bg-[#0c0c0e] text-white disabled:opacity-60"
                  >
                    <option value="">
                      {loadingPanelChannels
                        ? isAr
                          ? 'جاري التحميل...'
                          : 'Loading...'
                        : panelChannels.length === 0
                          ? isAr
                            ? 'أدخل الآيدي بالجانب'
                            : 'Enter ID'
                          : isAr
                            ? 'اختر روم...'
                            : 'Choose channel...'}
                    </option>
                    {panelChannels.map((c) => (
                      <option key={c.id} value={c.id}>
                        #{c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={linkedBot.liveGuilds && linkedBot.liveGuilds.length > 0 ? 'md:col-span-3' : 'md:col-span-5'}>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    {isAr ? 'أو آيدي الروم مباشرة' : 'Or Channel ID'}
                  </label>
                  <input
                    type="text"
                    value={panelChannelId}
                    onChange={(e) => setPanelChannelId(e.target.value)}
                    placeholder="123456789012345678"
                    dir="ltr"
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[#2a2a30] bg-[#0c0c0e] text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={sendingPanel}
                  className="md:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-extrabold text-black bg-white hover:bg-zinc-200 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingPanel ? '...' : isAr ? 'إرسال اللوحة الآن' : 'Send Panel Now'}</span>
                </button>
              </div>

              {panelSendErr && <div className="text-xs text-red-400">{panelSendErr}</div>}
              {panelSendMsg && <div className="text-xs text-emerald-400 font-semibold">{panelSendMsg}</div>}
            </form>
          )}

          {/* System Status Section */}
          {section === 'status' && activeTool === 'menu' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#222226] bg-[#111113] p-4">
                <div className="text-[11px] text-zinc-400">{isAr ? 'حالة البوت' : 'Bot Status'}</div>
                <div className="text-base font-extrabold text-white mt-1">
                  {linkedBot ? (linkedBot.status === 'running' ? (isAr ? 'متصل الآن' : 'Online') : linkedBot.status) : isAr ? 'بدون بوت مربوط' : 'Unlinked'}
                </div>
              </div>
              <div className="rounded-xl border border-[#222226] bg-[#111113] p-4">
                <div className="text-[11px] text-zinc-400">{isAr ? 'عدد السيرفرات' : 'Connected Servers'}</div>
                <div className="text-base font-extrabold text-white mt-1">
                  {linkedBot?.liveGuilds?.length ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-[#222226] bg-[#111113] p-4">
                <div className="text-[11px] text-zinc-400">{isAr ? 'سرعة الاستجابة' : 'Latency'}</div>
                <div className="text-base font-extrabold text-white mt-1 font-mono" dir="ltr">
                  {pingMs} ms
                </div>
              </div>
            </div>
          )}

          {/* Main Tools Grid & Ranking/Category Bar */}
          {(section === 'free' || section === 'vip' || section === 'leaderboard') && activeTool === 'menu' && (
            <div className="space-y-4">
              {/* Full-Width Search Input (Exact Screenshot Match) */}
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-500 absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isAr ? 'دوّر على أداة...' : 'Search tool...'}
                  className="w-full ps-10 pe-4 py-3 text-sm rounded-xl border border-[#222226] bg-[#0e0e10] text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                />
              </div>

              {/* Category Pills (Exact White Active Pill from Screenshot) */}
              <div className="flex flex-wrap items-center gap-2">
                {CATEGORIES.map((c) => {
                  const active =
                    (section === 'leaderboard' && c.id === 'ranking') ||
                    (section === 'vip' && c.id === 'vip') ||
                    (section === 'free' && category === c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        if (c.id === 'ranking') {
                          setSection('leaderboard');
                          setCategory('ranking');
                        } else if (c.id === 'vip') {
                          setSection('vip');
                          setCategory('vip');
                        } else {
                          setSection('free');
                          setCategory(c.id);
                        }
                      }}
                      className={`px-4 py-1.5 rounded-full text-xs font-extrabold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-black border-white'
                          : 'bg-[#121215] text-zinc-300 border-[#27272d] hover:border-zinc-500 hover:text-white'
                      }`}
                    >
                      {isAr ? c.labelAr : c.labelEn}
                    </button>
                  );
                })}
              </div>

              {/* Exact Replica of Discord Control • Quests Panel (TOP 10 USERS + 5 Action Rows) */}
              {showRankingView ? (
                (() => {
                  const top10 = leaderboardEntries.slice(0, 10);
                  const maxScore = Math.max(1, ...top10.map((e) => e.count));
                  const podium = [
                    { entry: top10[1] || null, rank: 2, ring: 'border-blue-400', card: 'bg-[#121c30] border-[#2d456b]', scoreCls: 'text-slate-200', hCls: 'pt-5 pb-4 min-h-[190px]', avatarCls: 'w-14 h-14' },
                    { entry: top10[0] || null, rank: 1, ring: 'border-amber-400', card: 'bg-[#1b2029] border-amber-600/80 ring-1 ring-amber-400/20', scoreCls: 'text-amber-400', hCls: 'pt-3 pb-4 min-h-[218px]', avatarCls: 'w-16 h-16' },
                    { entry: top10[2] || null, rank: 3, ring: 'border-amber-500', card: 'bg-[#141926] border-[#3b3746]', scoreCls: 'text-slate-100', hCls: 'pt-6 pb-4 min-h-[180px]', avatarCls: 'w-12 h-12' },
                  ];
                  const rows = Array.from({ length: 7 }, (_, i) => ({ rank: i + 4, entry: top10[i + 3] || null }));
                  const actionRows: Array<{ label: string; icon: typeof Trophy; color: string; onClick: () => void }> = [
                    { label: 'Quest', icon: Trophy, color: 'text-sky-300', onClick: () => handleOpenTool('quests') },
                    { label: 'Auto-Complete', icon: Rocket, color: 'text-cyan-300', onClick: () => handleOpenTool('auto-quest') },
                    { label: 'Nitro', icon: Gem, color: 'text-slate-200', onClick: () => handleOpenTool('nitro') },
                    { label: 'Boost', icon: Zap, color: 'text-pink-400', onClick: () => handleOpenTool('boosts') },
                    { label: 'Profile', icon: UserSearch, color: 'text-sky-400', onClick: () => handleOpenTool('profile') },
                  ];
                  return (
                    <div
                      dir="ltr"
                      className="rounded-2xl border border-[#2f3542] border-s-4 border-s-[#3b82f6] bg-[#1e2128] p-4 space-y-3 shadow-xl"
                    >
                      {/* Top 10 Leaderboard Card */}
                      <div className="rounded-2xl border border-[#1e3a5f] bg-gradient-to-br from-[#0b1220] via-[#0f172a] to-[#0a1020] p-4 sm:p-5 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="text-lg sm:text-xl font-black tracking-wide text-slate-50">
                              TOP 10 USERS
                            </h4>
                            <p className="text-[11px] font-semibold text-slate-400">
                              ايجيس — Quest completers
                            </p>
                          </div>
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0f1e36] border border-blue-500/50 text-[11px] font-bold text-sky-200">
                            <span className="w-2 h-2 rounded-full bg-sky-400" />
                            <span>Quests completed</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-end">
                          {/* Left Podium (#2, #1, #3) */}
                          <div className="xl:col-span-6 grid grid-cols-3 gap-2.5 items-end">
                            {podium.map((p) => (
                              <div
                                key={p.rank}
                                className={`relative rounded-2xl border px-2 flex flex-col items-center justify-end text-center overflow-hidden ${p.card} ${p.hCls}`}
                              >
                                {p.rank === 1 && (
                                  <Crown className="w-5 h-5 text-amber-400 fill-amber-400/20 mb-1" />
                                )}
                                <div className="relative mb-2">
                                  <div
                                    className={`${p.avatarCls} rounded-full border-[3px] ${p.ring} bg-slate-800 flex items-center justify-center text-sm font-black text-slate-200`}
                                  >
                                    {p.entry ? p.entry.userTag.replace(/^@/, '').slice(0, 1).toUpperCase() : '—'}
                                  </div>
                                  <span
                                    className={`w-5 h-5 rounded-full bg-slate-950 border ${p.ring} text-[10px] font-black text-white flex items-center justify-center absolute -bottom-1.5 left-1/2 -translate-x-1/2`}
                                  >
                                    {p.rank}
                                  </span>
                                </div>
                                <div className={`text-[11px] font-bold truncate max-w-full mt-1 ${p.entry ? 'text-slate-100' : 'text-slate-500'}`}>
                                  {p.entry ? p.entry.userTag : isAr ? 'لا يوجد شخص' : 'No one'}
                                </div>
                                <div className={`text-xl font-black leading-tight mt-0.5 ${p.entry ? p.scoreCls : 'text-slate-600'}`}>
                                  {p.entry ? p.entry.count : 0}
                                </div>
                                <div className="text-3xl font-black text-slate-700/35 leading-none mt-1 select-none">
                                  {p.rank}
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Right Rows (#4 - #10) */}
                          <div className="xl:col-span-6 space-y-1.5">
                            {rows.map(({ rank, entry }) => {
                              const pct = entry ? Math.max(8, Math.round((entry.count / maxScore) * 100)) : 0;
                              return (
                                <div
                                  key={rank}
                                  className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#101827] border border-[#1e2d45]"
                                >
                                  <span className="w-4 text-center text-[11px] font-bold text-slate-500 shrink-0">
                                    {rank}
                                  </span>
                                  <div
                                    className={`w-5 h-5 rounded-full border shrink-0 flex items-center justify-center text-[9px] font-bold ${
                                      entry
                                        ? 'border-blue-500 bg-slate-800 text-slate-200'
                                        : 'border-slate-700 bg-slate-900 text-slate-600'
                                    }`}
                                  >
                                    {entry ? entry.userTag.replace(/^@/, '').slice(0, 1).toUpperCase() : '·'}
                                  </div>
                                  <div className="flex-1 min-w-0 space-y-1">
                                    <div className={`text-[11px] font-bold truncate ${entry ? 'text-slate-200' : 'text-slate-500'}`}>
                                      {entry ? entry.userTag : 'Empty slot'}
                                    </div>
                                    <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
                                      {pct > 0 && (
                                        <div className="h-full bg-blue-500 rounded-full" style={{ width: `${pct}%` }} />
                                      )}
                                    </div>
                                  </div>
                                  <span className={`text-xs font-black tabular-nums shrink-0 ${entry ? 'text-slate-100' : 'text-slate-600'}`}>
                                    {entry ? entry.count : 0}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                        {top10.length === 0 && (
                          <div className="text-center text-[11px] font-bold text-slate-500 pt-1">
                            {isAr ? 'لا يوجد شخص مكتمل كويستات بعد — يظهر الترتيب تلقائياً فور أول إنجاز.' : 'No users completed quests yet'}
                          </div>
                        )}
                      </div>

                      {/* Exact 5 Control Rows & Buttons */}
                      <div className="divide-y divide-[#2f333c]">
                        {actionRows.map((row) => {
                          const RowIcon = row.icon;
                          return (
                            <div
                              key={row.label}
                              className="flex items-center justify-between gap-3 py-2.5 px-1"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <RowIcon className={`w-5 h-5 shrink-0 ${row.color}`} />
                                <span className="text-sm font-extrabold text-white truncate">
                                  {row.label}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={row.onClick}
                                className="inline-flex items-center justify-center gap-1.5 min-w-[116px] px-3.5 py-1.5 rounded-md bg-[#2b2d31] hover:bg-[#383a40] border border-[#3f424a] text-xs font-bold text-white transition-colors cursor-pointer"
                              >
                                <RowIcon className={`w-3.5 h-3.5 ${row.color}`} />
                                <span>{row.label}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()
              ) : visibleTools.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 rounded-xl border border-[#222226] bg-[#111113]">
                  <Users className="w-7 h-7 text-zinc-600" />
                  <div className="text-sm font-extrabold text-zinc-300">
                    {isAr ? 'لا يوجد شخص' : 'Nothing found'}
                  </div>
                </div>
              ) : (
                /* Exact 4-Column Dark Card Grid matching Screenshot */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {visibleTools.map((tool) => {
                    const Icon = tool.icon;
                    return (
                      <div
                        key={tool.id}
                        className="rounded-xl border border-[#222226] bg-[#111113] p-4 flex flex-col justify-between gap-5 hover:border-[#3f3f46] transition-colors"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h4 className="text-sm font-extrabold text-white leading-snug">
                                {isAr ? tool.titleAr : tool.titleEn}
                              </h4>
                              {tool.paidOnly && !autoQuestPaid && (
                                <Lock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] text-zinc-400 leading-relaxed line-clamp-3">
                              {isAr ? tool.descAr : tool.descEn}
                            </p>
                          </div>

                          <div className="w-10 h-10 rounded-xl bg-[#18181b] border border-[#27272a] flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5 text-white" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span
                            className={`text-[11px] font-bold ${
                              tool.paidOnly && !autoQuestPaid
                                ? 'text-zinc-400'
                                : tool.active
                                  ? 'text-zinc-300'
                                  : 'text-zinc-500'
                            }`}
                          >
                            {isAr ? tool.statusAr : tool.statusEn}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOpenTool(tool.id)}
                            className="px-5 py-1.5 rounded-lg text-xs font-extrabold bg-white text-black hover:bg-zinc-200 transition-colors cursor-pointer"
                          >
                            {isAr ? 'فتح' : 'Open'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Exact Discord Control • Quests Panel Preview under "All" */}
              {!showRankingView && category === 'all' && section === 'free' && (() => {
                const top10 = leaderboardEntries.slice(0, 10);
                const maxScore = Math.max(1, ...top10.map((e) => e.count));
                const actionRows: Array<{ label: string; icon: typeof Trophy; color: string; onClick: () => void }> = [
                  { label: 'Quest', icon: Trophy, color: 'text-sky-300', onClick: () => handleOpenTool('quests') },
                  { label: 'Auto-Complete', icon: Rocket, color: 'text-cyan-300', onClick: () => handleOpenTool('auto-quest') },
                  { label: 'Nitro', icon: Gem, color: 'text-slate-200', onClick: () => handleOpenTool('nitro') },
                  { label: 'Boost', icon: Zap, color: 'text-pink-400', onClick: () => handleOpenTool('boosts') },
                  { label: 'Profile', icon: UserSearch, color: 'text-sky-400', onClick: () => handleOpenTool('profile') },
                ];
                return (
                  <div
                    dir="ltr"
                    className="rounded-2xl border border-[#2f3542] border-s-4 border-s-[#3b82f6] bg-[#1e2128] p-4 space-y-3"
                  >
                    <div className="rounded-xl border border-[#1e3a5f] bg-gradient-to-br from-[#0b1220] via-[#0f172a] to-[#0a1020] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-base font-black text-slate-50 tracking-wide">TOP 10 USERS</div>
                          <div className="text-[11px] font-semibold text-slate-400">ايجيس — Quest completers</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSection('leaderboard');
                            setCategory('ranking');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0f1e36] border border-blue-500/50 text-[11px] font-bold text-sky-200 hover:bg-[#172b4d] cursor-pointer"
                        >
                          <span className="w-2 h-2 rounded-full bg-sky-400" />
                          <span>Quests completed</span>
                        </button>
                      </div>

                      {top10.length === 0 ? (
                        <div className="py-5 text-center rounded-xl border border-dashed border-[#24344d] bg-[#0d1526] text-xs font-bold text-slate-400">
                          {isAr ? 'لا يوجد شخص' : 'No users completed quests yet'}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {top10.slice(0, 6).map((entry, idx) => (
                            <div
                              key={entry.key}
                              className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-[#101827] border border-[#1e2d45]"
                            >
                              <span className={`text-xs font-black w-5 ${idx === 0 ? 'text-amber-400' : 'text-slate-400'}`}>
                                #{idx + 1}
                              </span>
                              <div className="flex-1 min-w-0 space-y-1">
                                <div className="text-[11px] font-bold text-slate-100 truncate">{entry.userTag}</div>
                                <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
                                  <div
                                    className="h-full bg-blue-500 rounded-full"
                                    style={{ width: `${Math.max(8, Math.round((entry.count / maxScore) * 100))}%` }}
                                  />
                                </div>
                              </div>
                              <span className="text-xs font-black text-white tabular-nums">{entry.count}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="divide-y divide-[#2f333c]">
                      {actionRows.map((row) => {
                        const RowIcon = row.icon;
                        return (
                          <div key={row.label} className="flex items-center justify-between gap-3 py-2 px-1">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <RowIcon className={`w-4 h-4 shrink-0 ${row.color}`} />
                              <span className="text-sm font-extrabold text-white truncate">{row.label}</span>
                            </div>
                            <button
                              type="button"
                              onClick={row.onClick}
                              className="inline-flex items-center justify-center gap-1.5 min-w-[116px] px-3 py-1.5 rounded-md bg-[#2b2d31] hover:bg-[#383a40] border border-[#3f424a] text-xs font-bold text-white transition-colors cursor-pointer"
                            >
                              <RowIcon className={`w-3.5 h-3.5 ${row.color}`} />
                              <span>{row.label}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Embedded Working Tool Views */}
          {activeTool === 'quests' && (
            <QuestsTab
              locale={locale}
              user={user}
              savedTokens={savedTokens}
              selectedSavedTokenId={selectedSavedTokenId}
              onSelectSavedTokenId={onSelectSavedTokenId}
              onTokensChanged={onTokensChanged}
              onRequireAuth={onRequireAuth}
            />
          )}

          {activeTool === 'status' && (
            <AccountStatusTab
              locale={locale}
              user={user}
              savedTokens={savedTokens}
              selectedSavedTokenId={selectedSavedTokenId}
              onSelectSavedTokenId={onSelectSavedTokenId}
              onTokensChanged={onTokensChanged}
              onRequireAuth={onRequireAuth}
            />
          )}

          {activeTool === 'vr' && (
            <MetaVrTab
              locale={locale}
              user={user}
              savedTokens={savedTokens}
              selectedSavedTokenId={selectedSavedTokenId}
              onSelectSavedTokenId={onSelectSavedTokenId}
              onTokensChanged={onTokensChanged}
              onRequireAuth={onRequireAuth}
            />
          )}

          {activeTool === 'voice' && (
            <VoicePinTab
              locale={locale}
              user={user}
              savedTokens={savedTokens}
              selectedSavedTokenId={selectedSavedTokenId}
              allGuilds={botGuildSummaries}
              onSelectSavedTokenId={onSelectSavedTokenId}
              onTokensChanged={onTokensChanged}
              onRequireAuth={onRequireAuth}
            />
          )}

          {(activeTool === 'badges' || activeTool === 'dmclean') && (
            <DiscordExtendedToolsTab
              activeTool={activeTool}
              locale={locale}
              user={user}
              savedTokens={savedTokens}
              selectedSavedTokenId={selectedSavedTokenId}
              rawToken={extRawToken}
              allGuilds={botGuildSummaries}
              onSelectSavedTokenId={onSelectSavedTokenId}
              onChangeRawToken={setExtRawToken}
              onInspectToken={() => undefined}
              onTokensChanged={onTokensChanged}
              onRequireAuth={onRequireAuth}
            />
          )}

          {activeTool === 'auto-quest' && (
            <div className="p-5 rounded-xl border border-[#2c2c32] bg-[#111113] space-y-4">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <Crown className="w-4 h-4 text-amber-400" />
                <span>{isAr ? 'أوتو كويست التلقائي (VIP)' : 'Auto Quest Runner (VIP)'}</span>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <select
                  value={activeUserTokenId}
                  onChange={(e) => onSelectSavedTokenId(e.target.value)}
                  className="flex-1 min-w-[220px] px-3 py-2 text-xs rounded-lg border border-[#2a2a30] bg-[#0c0c0e] text-white"
                >
                  <option value="">
                    {userTokens.length === 0
                      ? isAr
                        ? 'أضف توكن حساب شخصي أولاً من قسم الكويستات'
                        : 'No saved user tokens yet'
                      : isAr
                        ? 'اختر توكن الحساب...'
                        : 'Select user token...'}
                  </option>
                  {userTokens.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label} (@{t.username})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={autoStarting}
                  onClick={() => void handleTriggerAutoQuest()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold text-black bg-white hover:bg-zinc-200 cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{autoStarting ? '...' : isAr ? 'تشغيل أوتو كويست الآن' : 'Launch Auto Quest'}</span>
                </button>
              </div>
              {autoErr && <div className="text-xs text-red-400">{autoErr}</div>}
              {autoMsg && <div className="text-xs text-emerald-300">{autoMsg}</div>}
            </div>
          )}

          {(activeTool === 'boosts' || activeTool === 'nitro') && (
            <div className="space-y-4">
              <form
                onSubmit={handleLoadNitroBoost}
                className="p-4 rounded-xl border border-[#222226] bg-[#111113] grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
              >
                <div className="md:col-span-5">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    {isAr ? 'آيدي السيرفر (أو اختر من بوت الكويستات)' : 'Server Guild ID'}
                  </label>
                  <input
                    type="text"
                    value={guildIdInput}
                    onChange={(e) => setGuildIdInput(e.target.value)}
                    placeholder="123456789012345678"
                    dir="ltr"
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[#2a2a30] bg-[#0c0c0e] text-white"
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    {isAr ? 'توكن الحساب الشخصي (للنيترو والسلوتات)' : 'Saved User Token (for Nitro)'}
                  </label>
                  <select
                    value={activeUserTokenId}
                    onChange={(e) => onSelectSavedTokenId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#2a2a30] bg-[#0c0c0e] text-white"
                  >
                    <option value="">{isAr ? '-- بدون توكن حساب --' : '-- Optional --'}</option>
                    {userTokens.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label} (@{t.username})
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={loadingStatus}
                  className="md:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-extrabold text-black bg-white hover:bg-zinc-200 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
                  <span>{loadingStatus ? '...' : isAr ? 'فحص الآن' : 'Inspect Now'}</span>
                </button>
              </form>

              {linkedBot?.liveGuilds && linkedBot.liveGuilds.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {linkedBot.liveGuilds.slice(0, 8).map((g) => (
                    <button
                      key={g.guildId}
                      type="button"
                      onClick={() => setGuildIdInput(g.guildId)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                        guildIdInput === g.guildId
                          ? 'bg-white text-black border-white'
                          : 'border-[#27272d] bg-[#121215] text-zinc-300'
                      }`}
                    >
                      {g.guildName}
                    </button>
                  ))}
                </div>
              )}

              {statusErr && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                  {statusErr}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {boostData && (
                  <div className="p-4 rounded-xl border border-[#2a2a30] bg-[#111113] space-y-3">
                    <div className="flex items-center gap-3">
                      {boostData.iconUrl && (
                        <img src={boostData.iconUrl} alt="" className="w-10 h-10 rounded-full border border-[#2a2a30]" />
                      )}
                      <div>
                        <div className="text-sm font-extrabold text-white">{boostData.guildName}</div>
                        <div className="text-xs text-zinc-300 font-bold">
                          {isAr ? `المستوى الحالي: Level ${boostData.level}` : `Boost Level ${boostData.level}`}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-lg bg-[#0c0c0e] border border-[#222226]">
                        <div className="text-[11px] text-zinc-400">{isAr ? 'عدد البوستات' : 'Total Boosts'}</div>
                        <div className="text-lg font-extrabold text-white">{boostData.boostsCount}</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#0c0c0e] border border-[#222226]">
                        <div className="text-[11px] text-zinc-400">
                          {boostData.nextLevel
                            ? isAr
                              ? `باقي لمستوى ${boostData.nextLevel}`
                              : `Needed for Lv ${boostData.nextLevel}`
                            : isAr
                              ? 'أعلى مستوى!'
                              : 'Max Level'}
                        </div>
                        <div className="text-lg font-extrabold text-white">{boostData.boostsNeededForNext}</div>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="h-2 rounded-full bg-[#1a1a1f] overflow-hidden">
                        <div className="h-full bg-white transition-all" style={{ width: `${boostData.progressPercent}%` }} />
                      </div>
                      <div className="text-[11px] font-mono text-zinc-400 text-end">{boostData.progressPercent}%</div>
                    </div>
                  </div>
                )}

                {nitroData && (
                  <div className="p-4 rounded-xl border border-[#2a2a30] bg-[#111113] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                        <Gem className="w-4 h-4 text-zinc-200" />
                        <span>{nitroData.typeLabel}</span>
                      </div>
                      <span className={`text-xs font-bold ${nitroData.active ? 'text-emerald-400' : 'text-zinc-500'}`}>
                        {nitroData.active ? (isAr ? 'مفعّل' : 'Active') : isAr ? 'غير مفعّل' : 'Inactive'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-lg bg-[#0c0c0e] border border-[#222226]">
                        <div className="text-[11px] text-zinc-400">{isAr ? 'الباقي للتجديد' : 'Renewal In'}</div>
                        <div className="text-base font-extrabold text-white">
                          {nitroData.daysUntilRenewal !== null ? `${nitroData.daysUntilRenewal} ${isAr ? 'يوم' : 'days'}` : '—'}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#0c0c0e] border border-[#222226]">
                        <div className="text-[11px] text-zinc-400">{isAr ? 'ترقية الشارة القادمة' : 'Next Badge'}</div>
                        <div className="text-base font-extrabold text-white">
                          {nitroData.nextBadge
                            ? `${nitroData.nextBadge.daysLeft} ${isAr ? 'يوم' : 'd'} (${nitroData.nextBadge.months}m)`
                            : '—'}
                        </div>
                      </div>
                    </div>

                    {nitroData.slots.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-[#1f1f24]">
                        <div className="text-[11px] font-bold text-zinc-400">
                          {isAr
                            ? `سلوتات البوست (${nitroData.boostSlotsUsed}/${nitroData.boostSlotsTotal}):`
                            : `Boost Slots (${nitroData.boostSlotsUsed}/${nitroData.boostSlotsTotal}):`}
                        </div>
                        {nitroData.slots.map((sl, idx) => (
                          <div
                            key={sl.id || idx}
                            className="flex flex-wrap items-center justify-between gap-2 text-[11px] p-2 rounded-lg bg-[#0c0c0e] border border-[#222226]"
                          >
                            <span className="font-mono text-zinc-200" dir="ltr">
                              #{idx + 1} · {sl.guildId ? `Guild ${sl.guildId}` : isAr ? 'غير مستخدم' : 'Unused'}
                            </span>
                            <span className="text-zinc-300 font-semibold">
                              {sl.cooldownDaysLeft > 0
                                ? isAr
                                  ? `كول داون: ${sl.cooldownDaysLeft} يوم`
                                  : `Cooldown: ${sl.cooldownDaysLeft}d`
                                : sl.nextBoostBadge
                                  ? isAr
                                    ? `الشارة القادمة: ${sl.nextBoostBadge.daysLeft} يوم (${sl.nextBoostBadge.months}m)`
                                    : `Next badge: ${sl.nextBoostBadge.daysLeft}d (${sl.nextBoostBadge.months}m)`
                                  : isAr
                                    ? 'جاهز للنقل'
                                    : 'Ready'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTool === 'profile' && (
            <div className="space-y-4">
              <form
                onSubmit={handleLookupProfile}
                className="p-4 rounded-xl border border-[#222226] bg-[#111113] flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  value={lookupUserId}
                  onChange={(e) => setLookupUserId(e.target.value)}
                  placeholder={isAr ? 'أدخل آيدي الشخص (مثال: 1511813970359746692)' : 'Enter Discord User ID...'}
                  dir="ltr"
                  className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-[#2a2a30] bg-[#0c0c0e] text-white"
                />
                <button
                  type="submit"
                  disabled={loadingProfile}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2 text-xs font-extrabold text-black bg-white hover:bg-zinc-200 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <UserSearch className="w-3.5 h-3.5" />
                  <span>{loadingProfile ? '...' : isAr ? 'عرض البروفايل' : 'Lookup Profile'}</span>
                </button>
              </form>

              {profileErr && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                  {profileErr}
                </div>
              )}

              {profileResult && (
                <div className="rounded-2xl overflow-hidden border border-[#222226] bg-[#111113]">
                  <div
                    className="h-32 w-full bg-cover bg-center"
                    style={{
                      backgroundColor: profileResult.accentColor || '#18181b',
                      ...(profileResult.bannerUrl ? { backgroundImage: `url(${profileResult.bannerUrl})` } : {}),
                    }}
                  />
                  <div className="p-5 pt-0 -mt-12 space-y-4">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div className="relative w-24 h-24 shrink-0">
                        <img
                          src={profileResult.avatarUrl}
                          alt={profileResult.username}
                          className="w-24 h-24 rounded-full object-cover border-4 border-[#111113] bg-[#18181b]"
                        />
                        {profileResult.decorationUrl && (
                          <img
                            src={profileResult.decorationUrl}
                            alt=""
                            className="absolute inset-0 w-24 h-24 pointer-events-none scale-115"
                          />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(profileResult.id);
                          setCopiedId(true);
                          window.setTimeout(() => setCopiedId(false), 1800);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-lg border border-[#2a2a30] bg-[#0c0c0e] text-white cursor-pointer"
                        dir="ltr"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{copiedId ? 'Copied!' : profileResult.id}</span>
                      </button>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-extrabold text-white">{profileResult.globalName}</h3>
                        {profileResult.bot && (
                          <span className="text-[11px] font-bold text-zinc-400">BOT</span>
                        )}
                      </div>
                      <div className="text-xs font-mono text-zinc-400" dir="ltr">
                        @{profileResult.username}
                      </div>
                    </div>

                    {profileResult.bio && (
                      <p className="text-xs text-zinc-200 bg-[#0c0c0e] border border-[#222226] rounded-lg p-3 whitespace-pre-wrap">
                        {profileResult.bio}
                      </p>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="p-3 rounded-lg bg-[#0c0c0e] border border-[#222226]">
                        <div className="text-[11px] text-zinc-400">{isAr ? 'تاريخ الإنشاء' : 'Created At'}</div>
                        <div className="font-mono font-bold text-white" dir="ltr">
                          {profileResult.createdAt.slice(0, 10)}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-[#0c0c0e] border border-[#222226]">
                        <div className="text-[11px] text-zinc-400">{isAr ? 'عمر الحساب' : 'Account Age'}</div>
                        <div className="font-bold text-white">
                          {profileResult.ageDays} {isAr ? 'يوم' : 'days'}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-[#0c0c0e] border border-[#222226]">
                        <div className="text-[11px] text-zinc-400">{isAr ? 'لون البروفايل' : 'Accent Color'}</div>
                        <div className="flex items-center gap-2 font-mono font-bold text-white" dir="ltr">
                          <span className="w-3.5 h-3.5 rounded border border-white/20" style={{ backgroundColor: profileResult.accentColor }} />
                          <span>{profileResult.accentColor}</span>
                        </div>
                      </div>
                    </div>

                    {profileResult.badges.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold text-zinc-400 flex items-center gap-1.5">
                          <Award className="w-3.5 h-3.5 text-white" />
                          <span>{isAr ? 'الشارات:' : 'Badges:'}</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {profileResult.badges.map((badge) => (
                            <span
                              key={badge}
                              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#0c0c0e] border border-[#222226] text-zinc-200"
                            >
                              {badge}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Paid-Only Modal for Auto Quest */}
      {showPaidModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl border border-[#2c2c34] bg-[#111113] p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#18181d] border border-[#2c2c34] flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    {isAr ? 'ميزة مدفوعة فقط' : 'Paid Feature Only'}
                  </h3>
                  <p className="text-xs text-zinc-400">Auto Quest · VIP</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPaidModal(false)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              {isAr
                ? 'ميزة أوتو كويست (Auto Quest) متوفرة للمشتركين المدفوعين فقط. الكويستات العادية (Quests) شغالة ومجانية للجميع بالكامل — يمكنك فتحها واستخدامها الآن فوراً.'
                : 'Auto Quest is exclusively available for paid VIP subscribers. Standard Quests work normally and remain completely free for everyone.'}
            </p>

            <div className="flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowPaidModal(false);
                  setSection('free');
                  setActiveTool('quests');
                }}
                className="px-4 py-2 rounded-lg text-xs font-extrabold text-black bg-white hover:bg-zinc-200 cursor-pointer"
              >
                {isAr ? 'افتح الكويست المجاني' : 'Open Free Quests'}
              </button>
              <button
                type="button"
                onClick={() => setShowPaidModal(false)}
                className="px-4 py-2 rounded-lg text-xs font-bold border border-[#2c2c34] bg-[#18181d] text-white cursor-pointer"
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
