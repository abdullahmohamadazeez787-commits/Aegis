import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Disc3,
  ExternalLink,
  Gift,
  Globe,
  Hash,
  Headphones,
  ImagePlus,
  KeyRound,
  Lock,
  Music,
  Pause,
  PhoneOff,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Send,
  Server,
  ShoppingBag,
  SkipForward,
  Sliders,
  Square,
  Terminal,
  Ticket,
  Trash2,
  UserCheck,
  Volume2,
} from 'lucide-react';
import type { CloudBot, Locale, MusicTrack, PublicUser, SavedDiscordToken } from '../types/cloud';
import { BOT_TEMPLATES } from '../data/catalog';
import { api, setMemoryToken } from '../lib/api';
import { notifyWorkspaceMutated } from '../lib/cloudSync';
import { TicketStudioPanel } from './TicketStudioPanel';
import { SystemCommandsPanel } from './SystemCommandsPanel';
import { AiBotStudioPanel } from './AiBotStudioPanel';
import { AvatarBotPanel, BankBotPanel, StreakBotPanel } from './EconomyAvatarBotPanels';
import { QuestSuitePanel } from './tools/QuestSuitePanel';

interface BotWorkspacePanelProps {
  locale: Locale;
  bot: CloudBot;
  currentUser?: PublicUser | null;
  onUserChange?: (user: PublicUser) => void;
  onBotUpdated: (updated: CloudBot) => void;
  onBotDeleted: (id: string) => void;
  onRefresh: () => void;
  onNotice: (msg: string) => void;
}

export function BotWorkspacePanel({
  locale,
  bot,
  currentUser,
  onUserChange,
  onBotUpdated,
  onBotDeleted,
  onRefresh,
  onNotice,
}: BotWorkspacePanelProps) {
  const isOwner = currentUser?.role === 'owner';
  const [cmdInput, setCmdInput] = useState('');
  const [executingCmd, setExecutingCmd] = useState(false);
  const [lastCmdOutput, setLastCmdOutput] = useState<string | null>(null);
  const [lastCmdImage, setLastCmdImage] = useState<string | null>(null);

  // Real Music Search + HTML5 Audio Player (strictly for discord-music-hd)
  const isMusicBot = bot.templateId === 'discord-music-hd';
  const [songQuery, setSongQuery] = useState('');
  const [searchingSongs, setSearchingSongs] = useState(false);
  const [songResults, setSongResults] = useState<MusicTrack[]>([]);
  const [audioNeedsUnlock, setAudioNeedsUnlock] = useState(false);
  const [browserAudioPlaying, setBrowserAudioPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const onBotUpdatedRef = useRef(onBotUpdated);
  onBotUpdatedRef.current = onBotUpdated;

  // Voice & Text Channel Selectors + Server Discovery
  const liveGuilds = bot.liveGuilds || [];
  const [selectedGuildId, setSelectedGuildId] = useState(
    bot.voiceState?.guildId || liveGuilds[0]?.guildId || ''
  );
  const [selectedChannelId, setSelectedChannelId] = useState(
    bot.voiceState?.channelId || liveGuilds[0]?.voiceChannels?.[0]?.id || ''
  );
  const [selectedTextChannelId, setSelectedTextChannelId] = useState(
    liveGuilds[0]?.textChannels?.[0]?.id || ''
  );
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [refreshingGuilds, setRefreshingGuilds] = useState(false);
  const [brokenGuildIcons, setBrokenGuildIcons] = useState<Record<string, boolean>>({});

  // Bot Profile (Name & Avatar) + Config
  const [botNameDraft, setBotNameDraft] = useState(bot.name);
  const [avatarDraft, setAvatarDraft] = useState(bot.avatarUrl || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const [prefixDraft, setPrefixDraft] = useState(bot.prefix);
  const [activityDraft, setActivityDraft] = useState(bot.activityText);
  const [botNewTokenDraft, setBotNewTokenDraft] = useState('');
  const [savedBotTokens, setSavedBotTokens] = useState<SavedDiscordToken[]>([]);
  const [savedUserTokens, setSavedUserTokens] = useState<SavedDiscordToken[]>([]);
  const [selectedSavedTokenId, setSelectedSavedTokenId] = useState('');
  const [presenceModeDraft, setPresenceModeDraft] = useState<'oauth' | 'token'>(
    bot.musicState?.presenceMode === 'token' ? 'token' : 'oauth'
  );
  const [presenceTokenDraft, setPresenceTokenDraft] = useState(bot.musicState?.presenceTokenId || '');
  const [userTokenInput, setUserTokenInput] = useState('');
  const [showAddUserToken, setShowAddUserToken] = useState(false);
  const [savingPresence, setSavingPresence] = useState(false);
  const [oauthGrantUrl, setOauthGrantUrl] = useState<string | null>(null);
  const oauthPollRef = useRef<number | null>(null);
  const [newCmdTrigger, setNewCmdTrigger] = useState('');
  const [newCmdReply, setNewCmdReply] = useState('');
  const [deletingBot, setDeletingBot] = useState(false);
  const [copiedUptimeUrl, setCopiedUptimeUrl] = useState(false);
  const [basicAutoSaved, setBasicAutoSaved] = useState(false);
  const lastBasicRef = useRef<string>(JSON.stringify({ prefix: bot.prefix, activityText: bot.activityText }));

  useEffect(() => {
    setPresenceModeDraft(bot.musicState?.presenceMode === 'token' ? 'token' : 'oauth');
  }, [bot.id, bot.musicState?.presenceMode]);

  useEffect(() => {
    return () => {
      if (oauthPollRef.current) window.clearInterval(oauthPollRef.current);
    };
  }, []);

  const reloadSavedTokens = () => {
    api
      .listSavedTokens()
      .then((res) => {
        const botToks = res.tokens.filter((tok) => tok.tokenType === 'bot');
        const userToks = res.tokens.filter((tok) => tok.tokenType === 'user');
        setSavedBotTokens(botToks);
        setSavedUserTokens(userToks);
        const linkedBotTok =
          botToks.find((tok) => tok.linkedBotId === bot.id) || botToks[0];
        setSelectedSavedTokenId((prev) =>
          prev && botToks.some((tok) => tok.id === prev) ? prev : linkedBotTok?.id || ''
        );
        setPresenceTokenDraft((prev) =>
          prev && userToks.some((tok) => tok.id === prev)
            ? prev
            : bot.musicState?.presenceTokenId || userToks[0]?.id || ''
        );
      })
      .catch(() => {
        setSavedBotTokens([]);
        setSavedUserTokens([]);
      });
  };

  useEffect(() => {
    reloadSavedTokens();
  }, [bot.id]);

  useEffect(() => {
    lastBasicRef.current = JSON.stringify({ prefix: bot.prefix, activityText: bot.activityText });
    setPrefixDraft(bot.prefix);
    setActivityDraft(bot.activityText);
    setBotNameDraft(bot.name);
    setAvatarDraft(bot.avatarUrl || '');
    setAvatarError(false);
    setDeletingBot(false);
    setBasicAutoSaved(false);
    setLastCmdOutput(null);
    setLastCmdImage(null);
    const guilds = bot.liveGuilds || [];
    const targetGuild =
      guilds.find((g) => g.guildId === (bot.voiceState?.guildId || selectedGuildId)) || guilds[0];
    if (targetGuild) {
      setSelectedGuildId(targetGuild.guildId);
      setSelectedChannelId((prev) =>
        bot.voiceState?.guildId === targetGuild.guildId && bot.voiceState?.channelId
          ? bot.voiceState.channelId
          : targetGuild.voiceChannels.some((v) => v.id === prev)
            ? prev
            : targetGuild.voiceChannels[0]?.id || ''
      );
      setSelectedTextChannelId((prev) =>
        (targetGuild.textChannels || []).some((t) => t.id === prev)
          ? prev
          : targetGuild.textChannels?.[0]?.id || ''
      );
    } else {
      setSelectedGuildId(bot.voiceState?.guildId || '');
      setSelectedChannelId(bot.voiceState?.channelId || '');
      setSelectedTextChannelId('');
    }
  }, [bot.id, bot.prefix, bot.activityText, bot.name, bot.avatarUrl, bot.liveGuilds, bot.voiceState]);

  useEffect(() => {
    const pClean = prefixDraft.trim();
    const aClean = activityDraft.trim();
    if (!pClean || !aClean) return;
    if (!isOwner && aClean !== bot.activityText && !/^https?:\/\/[^\s]{4,}$/i.test(aClean)) {
      return;
    }
    const snap = JSON.stringify({ prefix: pClean, activityText: aClean });
    if (snap === lastBasicRef.current) return;
    const payload: { prefix?: string; activityText?: string } = {};
    if (pClean !== bot.prefix) payload.prefix = pClean;
    if (aClean !== bot.activityText) payload.activityText = aClean;
    if (!payload.prefix && !payload.activityText) return;
    const timer = window.setTimeout(() => {
      api
        .updateBot(bot.id, payload)
        .then((res) => {
          lastBasicRef.current = JSON.stringify({
            prefix: res.bot.prefix,
            activityText: res.bot.activityText,
          });
          onBotUpdated(res.bot);
          notifyWorkspaceMutated();
          setBasicAutoSaved(true);
        })
        .catch(() => undefined);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [prefixDraft, activityDraft, bot.id, bot.prefix, bot.activityText, isOwner]);

  const music = isMusicBot ? bot.musicState : undefined;
  const nowPlaying = isMusicBot ? music?.nowPlaying || null : null;
  const playbackTarget: 'web' | 'voice' | 'both' = music?.playbackTarget || 'both';
  const isPlaying = Boolean(isMusicBot && music?.isPlaying && nowPlaying);
  const activeGuildObj = liveGuilds.find((g) => g.guildId === selectedGuildId) || liveGuilds[0];
  const activeVcName =
    activeGuildObj?.voiceChannels.find((v) => v.id === selectedChannelId)?.name ||
    bot.voiceState?.channelName ||
    '';

  const SILENT_AUDIO_DATA_URI =
    'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

  const getBrowserAudioUrl = (track: MusicTrack) =>
    `/api/music/stream?url=${encodeURIComponent(track.streamUrl)}`;

  const primeAudioOnGesture = () => {
    const audio = audioRef.current;
    if (!audio || !isMusicBot) return;
    audio.volume = Math.max(0, Math.min(1, (music?.volume ?? 80) / 100));
    audio.muted = Boolean(music?.isMuted);
    if (!audio.src || audio.src === SILENT_AUDIO_DATA_URI || audio.paused) {
      audio.removeAttribute('data-track-id');
      audio.src = SILENT_AUDIO_DATA_URI;
      audio
        .play()
        .then(() => setAudioNeedsUnlock(false))
        .catch(() => setAudioNeedsUnlock(true));
    }
  };

  const playBrowserAudioNow = (track?: MusicTrack | null) => {
    const audio = audioRef.current;
    if (!audio || !isMusicBot) return;
    audio.volume = Math.max(0, Math.min(1, (music?.volume ?? 80) / 100));
    audio.muted = Boolean(music?.isMuted);
    if (track?.streamUrl) {
      const sameTrack = audio.getAttribute('data-track-id') === track.id && !audio.error;
      if (!sameTrack || !audio.src || audio.src === SILENT_AUDIO_DATA_URI) {
        audio.removeAttribute('data-recovered');
        audio.setAttribute('data-track-id', track.id);
        audio.setAttribute('data-raw-src', track.streamUrl);
        audio.src = getBrowserAudioUrl(track);
      }
    }
    if (audio.src && audio.src !== SILENT_AUDIO_DATA_URI) {
      audio
        .play()
        .then(() => setAudioNeedsUnlock(false))
        .catch(() => setAudioNeedsUnlock(true));
    }
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = Math.max(0, Math.min(1, (music?.volume ?? 80) / 100));
    audio.muted = Boolean(music?.isMuted);
  }, [music?.volume, music?.isMuted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!isMusicBot || !nowPlaying?.streamUrl) {
      audio.pause();
      audio.removeAttribute('src');
      audio.removeAttribute('data-raw-src');
      audio.removeAttribute('data-track-id');
      setAudioNeedsUnlock(false);
      setBrowserAudioPlaying(false);
      return;
    }
    const playbackUrl = getBrowserAudioUrl(nowPlaying);
    const sameTrackPlaying =
      audio.getAttribute('data-track-id') === nowPlaying.id &&
      Boolean(audio.src) &&
      audio.src !== SILENT_AUDIO_DATA_URI &&
      !audio.error;
    if (!sameTrackPlaying) {
      audio.removeAttribute('data-recovered');
      audio.setAttribute('data-track-id', nowPlaying.id);
      audio.setAttribute('data-raw-src', nowPlaying.streamUrl);
      audio.src = playbackUrl;
    }
    if (isPlaying && playbackTarget !== 'voice') {
      audio
        .play()
        .then(() => setAudioNeedsUnlock(false))
        .catch(() => {
          setAudioNeedsUnlock(true);
        });
    } else {
      audio.pause();
    }
  }, [isMusicBot, nowPlaying?.id, nowPlaying?.streamUrl, isPlaying, playbackTarget]);

  useEffect(() => {
    if (!isMusicBot || bot.status !== 'running') return;
    const timer = window.setInterval(() => {
      api
        .listBots()
        .then((res) => {
          const fresh = res.bots.find((b) => b.id === bot.id);
          if (fresh) {
            onBotUpdatedRef.current(fresh);
          }
        })
        .catch(() => {
          // ignore background polling failures
        });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isMusicBot, bot.id, bot.status]);

  const templateDef = BOT_TEMPLATES.find((t) => t.id === bot.templateId);
  const p = bot.prefix || '!';

  const shortcutChips: Array<{ label: string; cmd: string }> = (() => {
    if (bot.templateId === 'discord-music-hd') {
      return [
        { label: `${p}p كاظم الساهر`, cmd: `${p}p كاظم الساهر` },
        { label: `${p}p Baghdad Lofi`, cmd: `${p}p Baghdad Lofi` },
        { label: `${p}join (فويس)`, cmd: `${p}join` },
        { label: `${p}247 (تثبيت)`, cmd: `${p}247` },
        { label: `${p}s (تخطي)`, cmd: `${p}s` },
        { label: `${p}q (القائمة)`, cmd: `${p}q` },
        { label: `${p}ps (إيقاف مؤقت)`, cmd: `${p}ps` },
        { label: `${p}rs (استمرار)`, cmd: `${p}rs` },
        { label: `${p}v 90 (الصوت)`, cmd: `${p}v 90` },
        { label: `${p}lv (خروج)`, cmd: `${p}lv` },
      ];
    }
    if (bot.templateId === 'discord-system-pro') {
      return [
        { label: `${p}bc رسالة للجميع`, cmd: `${p}bc مرحباً بكم في السيرفر!` },
        { label: `${p}gstart 5m Nitro`, cmd: `${p}gstart 5m Nitro Monthly` },
        { label: `${p}say إعلان`, cmd: `${p}say أهلاً بالجميع في ايجيس` },
        { label: `${p}embed عنوان | نص`, cmd: `${p}embed إعلان هام | سيرفرنا يعمل بأعلى كفاءة | #336795` },
        { label: `${p}si (السيرفر)`, cmd: `${p}si` },
        { label: `${p}ui (معلوماتي)`, cmd: `${p}ui` },
        { label: `${p}tax 10000`, cmd: `${p}tax 10000` },
        { label: `${p}help mod`, cmd: `${p}help mod` },
        { label: `${p}help bc`, cmd: `${p}help bc` },
        { label: `${p}help giveaway`, cmd: `${p}help giveaway` },
      ];
    }
    if (bot.templateId === 'discord-tickets-v2') {
      return [
        { label: `${p}pn (بانل التذاكر)`, cmd: `${p}pn` },
        { label: `${p}t دعم فني`, cmd: `${p}t دعم فني` },
        { label: `${p}cl (استلام)`, cmd: `${p}cl` },
        { label: `${p}x (إغلاق)`, cmd: `${p}x` },
        { label: `${p}h (الأوامر)`, cmd: `${p}h` },
      ];
    }
    if (bot.templateId === 'discord-shop-auto') {
      return [
        { label: `${p}sh (المتجر)`, cmd: `${p}sh` },
        { label: `${p}d (يومي +250)`, cmd: `${p}d` },
        { label: `${p}bal (الرصيد)`, cmd: `${p}bal` },
        { label: `${p}by VIP`, cmd: `${p}by VIP` },
        { label: `${p}ai 100 Gold`, cmd: `${p}ai 100 Gold` },
        { label: `${p}h (الأوامر)`, cmd: `${p}h` },
      ];
    }
    if (bot.templateId === 'discord-games-hub') {
      return [
        { label: `${p}xo (إكس أو)`, cmd: `${p}xo` },
        { label: `${p}bj 50 (بلاك جاك)`, cmd: `${p}bj 50` },
        { label: `${p}rps (حجر ورقة)`, cmd: `${p}rps` },
        { label: `${p}kut (لعبة كت)`, cmd: `${p}kut` },
        { label: `${p}quiz (أسئلة ذكاء)`, cmd: `${p}quiz` },
        { label: `${p}math (حساب سريع)`, cmd: `${p}math` },
        { label: `${p}tod (صراحة وجرأة)`, cmd: `${p}tod` },
        { label: `${p}scramble (رتب الكلمة)`, cmd: `${p}scramble` },
        { label: `${p}guess (تخمين)`, cmd: `${p}guess` },
        { label: `${p}fast (أسرع كتابة)`, cmd: `${p}fast` },
        { label: `${p}slots 40`, cmd: `${p}slots 40` },
        { label: `${p}work (عمل)`, cmd: `${p}work` },
        { label: `${p}cf heads 50`, cmd: `${p}cf heads 50` },
        { label: `${p}lb (التوب)`, cmd: `${p}lb` },
      ];
    }
    if (bot.templateId === 'discord-quests-owner') {
      return [
        { label: `${p}quests (الكويستات النشطة)`, cmd: `${p}quests` },
        { label: `/questpanel (إرسال اللوحة للروم)`, cmd: `${p}questpanel` },
        { label: `/completequest (إكمال كويست)`, cmd: `${p}completequest` },
        { label: `/queststop (إيقاف المهمة)`, cmd: `${p}queststop` },
        { label: `${p}badge (فحص الشارات)`, cmd: `${p}badge` },
        { label: `${p}questnotify (اختبار التنبيه)`, cmd: `${p}questnotify` },
        { label: `${p}h (الأوامر)`, cmd: `${p}h` },
      ];
    }
    if (bot.templateId === 'discord-ai-pro') {
      return [
        { label: `${p}ai اسأل أي شيء`, cmd: `${p}ai ما هي أفضل أفكار مشاريع بايثون ومواقع ويب؟` },
        { label: `${p}imagine مدينة مستقبلية`, cmd: `${p}imagine futuristic neon Baghdad skyline at night` },
        { label: `${p}رسم قلعة أسطورية`, cmd: `${p}رسم قلعة فوق السحاب مع إضاءة ذهبية` },
        { label: `${p}clearai (مسح الذاكرة)`, cmd: `${p}clearai` },
        { label: `${p}h (مساعدة الـ AI)`, cmd: `${p}h` },
      ];
    }
    if (bot.templateId === 'discord-bank-pro') {
      const sc = bot.bankConfig?.shortcuts;
      return [
        { label: `${p}${sc?.balance || 'فلوس'}`, cmd: `${p}${sc?.balance || 'فلوس'}` },
        { label: `${p}${sc?.daily || 'يومي'}`, cmd: `${p}${sc?.daily || 'يومي'}` },
        { label: `${p}${sc?.salary || 'راتب'}`, cmd: `${p}${sc?.salary || 'راتب'}` },
        { label: `${p}${sc?.deposit || 'ايداع'} 100`, cmd: `${p}${sc?.deposit || 'ايداع'} 100` },
        { label: `${p}${sc?.top || 'توب'}`, cmd: `${p}${sc?.top || 'توب'}` },
        { label: `${p}help`, cmd: `${p}help` },
      ];
    }
    if (bot.templateId === 'discord-streak-pro') {
      const sc = bot.streakConfig?.shortcuts;
      return [
        { label: `${p}${sc?.streak || 'ستريك'}`, cmd: `${p}${sc?.streak || 'ستريك'}` },
        { label: `${p}${sc?.claim || 'يومي'}`, cmd: `${p}${sc?.claim || 'يومي'}` },
        { label: `${p}${sc?.top || 'توب_ستريك'}`, cmd: `${p}${sc?.top || 'توب_ستريك'}` },
        { label: `${p}${sc?.freeze || 'تجميد'}`, cmd: `${p}${sc?.freeze || 'تجميد'}` },
        { label: `${p}help`, cmd: `${p}help` },
      ];
    }
    if (bot.templateId === 'discord-avatar-auto') {
      const sc = bot.avatarConfig?.shortcuts;
      return [
        { label: `${p}${sc?.match || 'ماتش'}`, cmd: `${p}${sc?.match || 'ماتش'}` },
        { label: `${p}${sc?.profile || 'بروفايل'}`, cmd: `${p}${sc?.profile || 'بروفايل'}` },
        { label: `${p}${sc?.avatar || 'افتار'}`, cmd: `${p}${sc?.avatar || 'افتار'}` },
        { label: `${p}${sc?.banner || 'بانر'}`, cmd: `${p}${sc?.banner || 'بانر'}` },
        { label: `${p}help`, cmd: `${p}help` },
      ];
    }
    return [
      { label: '/m (القائمة)', cmd: '/m' },
      { label: '/sh (المتجر)', cmd: '/sh' },
      { label: '/d (يومي)', cmd: '/d' },
      { label: '/o طلب سيرفر', cmd: '/o طلب سيرفر' },
      { label: '/h (الأوامر)', cmd: '/h' },
    ];
  })();

  const handlePower = async (action: 'start' | 'stop' | 'restart' | 'sync-commands') => {
    try {
      const res = await api.powerBot(bot.id, action);
      onBotUpdated(res.bot);
      notifyWorkspaceMutated();
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const handleRefreshGuilds = async () => {
    setRefreshingGuilds(true);
    try {
      const res = await api.refreshBotGuilds(bot.id);
      onBotUpdated(res.bot);
      const count = res.bot.liveGuilds?.length ?? res.bot.guildsCount ?? 0;
      onNotice(
        locale === 'ar'
          ? `تم تحديث السيرفرات والغرف المتصلة (${count} سيرفر).`
          : `Synced live Discord servers and channels (${count} servers).`
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to refresh servers');
    } finally {
      setRefreshingGuilds(false);
    }
  };

  const handleSelectGuild = (guildId: string) => {
    setSelectedGuildId(guildId);
    const g = liveGuilds.find((x) => x.guildId === guildId);
    setSelectedChannelId(g?.voiceChannels?.[0]?.id || '');
    setSelectedTextChannelId(g?.textChannels?.[0]?.id || '');
  };

  const handleVoiceAction = async (
    action: 'join-my-vc' | 'join-channel' | 'toggle-247' | 'leave',
    stay247Override?: boolean
  ) => {
    setVoiceBusy(true);
    try {
      const res = await api.controlBotVoice(bot.id, {
        action,
        guildId: selectedGuildId || activeGuildObj?.guildId,
        channelId: selectedChannelId || activeGuildObj?.voiceChannels?.[0]?.id,
        stay247: stay247Override,
      });
      onBotUpdated(res.bot);
      if (res.message) onNotice(res.message);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Voice action failed');
    } finally {
      setVoiceBusy(false);
    }
  };

  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) {
      onNotice(locale === 'ar' ? 'الحد الأقصى لحجم الصورة 2.5 ميجابايت.' : 'Max image size is 2.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarDraft(reader.result);
        setAvatarError(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const payload: { name?: string; avatarDataUrl?: string } = {
        avatarDataUrl: avatarDraft.trim() || undefined,
      };
      if (isOwner) {
        payload.name = botNameDraft.trim() || bot.name;
      }
      const res = await api.updateBot(bot.id, payload);
      onBotUpdated(res.bot);
      notifyWorkspaceMutated();
      onNotice(
        res.warning
          ? `${locale === 'ar' ? 'تم الحفظ محلياً، تنبيه Discord:' : 'Saved with Discord warning:'} ${res.warning}`
          : locale === 'ar'
            ? 'تم تحديث صورة البوت في Discord والموقع.'
            : 'Bot avatar updated.'
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Profile update failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const runCommand = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (isMusicBot && /^(?:!|-|\/)?(?:p|pl|play|playmusic|song|music|rd|radio|rs|resume|s|skip|rp|replay|شغل|اغنية|ش|راديو)\b/i.test(trimmed)) {
      primeAudioOnGesture();
    }
    setExecutingCmd(true);
    try {
      const res = await api.executeBotCommand(bot.id, trimmed, {
        guildId: selectedGuildId || activeGuildObj?.guildId,
        channelId: selectedTextChannelId || undefined,
        voiceChannelId: selectedChannelId || undefined,
      });
      onBotUpdated(res.bot);
      setLastCmdOutput(res.result.reply || (locale === 'ar' ? 'أمر غير معروف.' : 'Unknown command.'));
      setLastCmdImage(res.result.imageDataUrl || null);
      if (res.discordPosted) {
        onNotice(
          locale === 'ar'
            ? 'تم تنفيذ الأمر وإرسال النتيجة مباشرة إلى قناة Discord المختارة.'
            : 'Command executed and delivered directly to Discord channel.'
        );
      }
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Command failed');
    } finally {
      setExecutingCmd(false);
    }
  };

  const handleSearchSongs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!songQuery.trim()) return;
    setSearchingSongs(true);
    try {
      const res = await api.searchMusic(songQuery.trim());
      setSongResults(res.tracks);
      if (res.tracks.length === 0) {
        onNotice(locale === 'ar' ? 'لم يتم العثور على أغاني مطابقة.' : 'No tracks found.');
      }
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Music search failed');
    } finally {
      setSearchingSongs(false);
    }
  };

  const handleMusicControl = async (
    action:
      | 'play-track'
      | 'pause'
      | 'resume'
      | 'skip'
      | 'stop'
      | 'volume'
      | 'remove-queue'
      | 'set-target',
    opts?: {
      track?: MusicTrack;
      queueOnly?: boolean;
      volume?: number;
      trackId?: string;
      playbackTarget?: 'web' | 'voice' | 'both';
    }
  ) => {
    const nextTarget = opts?.playbackTarget || playbackTarget;
    if (action === 'play-track' && opts?.track && !opts.queueOnly) {
      if (nextTarget === 'voice') {
        audioRef.current?.pause();
      } else {
        playBrowserAudioNow(opts.track);
      }
    } else if (action === 'resume') {
      if (nextTarget !== 'voice') {
        playBrowserAudioNow(nowPlaying);
      }
    } else if (action === 'pause' || action === 'stop' || (action === 'set-target' && nextTarget === 'voice')) {
      audioRef.current?.pause();
    } else if (action === 'set-target' && nextTarget !== 'voice' && isPlaying && nowPlaying) {
      playBrowserAudioNow(nowPlaying);
    }

    try {
      const res = await api.controlBotMusic(bot.id, {
        action,
        ...opts,
        guildId: selectedGuildId || activeGuildObj?.guildId,
        voiceChannelId: selectedChannelId || activeGuildObj?.voiceChannels?.[0]?.id,
        textChannelId: selectedTextChannelId || undefined,
      });
      onBotUpdated(res.bot);
      if (action === 'play-track' && !opts?.queueOnly) {
        if (nextTarget === 'web') {
          onNotice(
            locale === 'ar'
              ? `🌐 يتم تشغيل الأغنية في الموقع فقط.`
              : `🌐 Playing track in Website only.`
          );
        } else if (res.voiceSync?.voiceOk && res.voiceSync.voiceChannelName) {
          onNotice(
            locale === 'ar'
              ? nextTarget === 'voice'
                ? `🔊 يتم تشغيل الأغنية داخل فويس #${res.voiceSync.voiceChannelName} في دسكورد.`
                : `⚡ يتم تشغيل الأغنية الآن في الموقع وفويس #${res.voiceSync.voiceChannelName}.`
              : `🔊 Playing now in ${nextTarget === 'voice' ? 'Voice' : 'Website & Voice'} (#${res.voiceSync.voiceChannelName}).`
          );
        } else if (res.voiceSync && !res.voiceSync.voiceOk && res.voiceSync.voiceError) {
          onNotice(res.voiceSync.voiceError);
        }
      }
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Music control failed');
    }
  };

  const startOAuthPresencePrompt = async () => {
    try {
      const fresh = await api.getDiscordAuthUrl('presence');
      setOauthGrantUrl(fresh.url);
      if (oauthPollRef.current) window.clearInterval(oauthPollRef.current);
      oauthPollRef.current = window.setInterval(async () => {
        try {
          const st = await api.getDiscordAuthStatus(fresh.attemptId);
          if (st.status === 'success' && st.ticket) {
            if (oauthPollRef.current) window.clearInterval(oauthPollRef.current);
            oauthPollRef.current = null;
            setOauthGrantUrl(null);
            const ex = await api.exchangeDiscordTicket(st.ticket);
            setMemoryToken(ex.sessionToken);
            onUserChange?.(ex.user);
            await handlePresenceToggle(true, undefined, 'oauth');
          } else if (st.status === 'error' || st.status === 'expired') {
            if (oauthPollRef.current) window.clearInterval(oauthPollRef.current);
            oauthPollRef.current = null;
            setOauthGrantUrl(null);
            if (st.error) onNotice(st.error);
          }
        } catch {
          // keep polling briefly
        }
      }, 1500);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Unable to start Discord authorization');
    }
  };

  const handlePresenceToggle = async (
    enable: boolean,
    tokenIdOverride?: string,
    modeOverride?: 'oauth' | 'token'
  ) => {
    const mode = modeOverride || presenceModeDraft;
    const tokenId = tokenIdOverride ?? (presenceTokenDraft || music?.presenceTokenId || savedUserTokens[0]?.id || '');

    if (enable && mode === 'token' && !tokenId) {
      setShowAddUserToken(true);
      onNotice(
        locale === 'ar'
          ? 'أضف توكن حساب دسكورد (User Token) أو بدّل إلى "صلاحية حساب دسكورد".'
          : 'Add your Discord User Token or switch to Discord Account OAuth mode.'
      );
      return;
    }

    if (enable && mode === 'oauth' && !currentUser?.discordAuthConnected && !tokenId) {
      await startOAuthPresencePrompt();
      onNotice(
        locale === 'ar'
          ? 'اضغط على رابط تفويض دسكورد بالأسفل لربط حسابك مباشرة بدون توكن.'
          : 'Tap the Discord Authorization link below to link your account without a token.'
      );
      return;
    }

    setSavingPresence(true);
    try {
      const res = await api.controlBotMusic(bot.id, {
        action: 'set-presence',
        presenceEnabled: enable,
        presenceMode: mode,
        ...(mode === 'token' && tokenId ? { presenceTokenId: tokenId } : {}),
      });
      onBotUpdated(res.bot);

      if (!enable) {
        onNotice(
          locale === 'ar'
            ? 'تم إيقاف عرض الأغاني في حسابك بدسكورد.'
            : 'Discord profile Listening sync disabled.'
        );
        return;
      }

      const status = res.bot.musicState?.presenceStatus;
      if (status === 'oauth-scope-needed') {
        await startOAuthPresencePrompt();
        onNotice(
          locale === 'ar'
            ? 'حسابك مربوط! افتح رابط صلاحية دسكورد بالأسفل للموافقة على عرض الأغنية تلقائياً بدون توكن (وحالة الفويس مفعّلة تلقائياً).'
            : 'Click the Discord permission link below to grant song activity permission (or use Voice Status + Token fallback).'
        );
      } else if (status === 'oauth-restricted') {
        onNotice(
          locale === 'ar'
            ? 'دسكورد يحصر صلاحية activities.write في التطبيقات المعتمدة؛ تم عرض الأغنية في روم الفويس وحالة البوت تلقائياً، أو استخدم خيار التوكن المحفوظ.'
            : 'Discord restricts activities.write on unapproved apps; song is mirrored to Voice Status & Bot Presence automatically.'
        );
      } else {
        onNotice(
          locale === 'ar'
            ? mode === 'oauth'
              ? '🎧 تم تفعيل ظهور الأغاني عبر صلاحية حسابك في دسكورد وحالة الفويس!'
              : '🎧 تم تفعيل ظهور الأغاني في بروفايل حسابك بدسكورد.'
            : '🎧 Listening Rich Presence synced to your Discord profile.'
        );
      }
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Presence update failed');
    } finally {
      setSavingPresence(false);
    }
  };

  const handleSaveUserPresenceToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = userTokenInput.trim();
    if (!clean) return;
    setSavingPresence(true);
    try {
      const saved = await api.saveDiscordToken({
        token: clean,
        tokenType: 'user',
      });
      if (saved.tokenEntry.tokenType !== 'user') {
        onNotice(
          locale === 'ar'
            ? 'هذا توكن بوت وليس توكن حساب شخصي. أضف توكن الحساب الشخصي لإظهار Listening على بروفايلك.'
            : 'That is a bot token; please enter your Discord account (User) token.'
        );
        return;
      }
      setUserTokenInput('');
      setShowAddUserToken(false);
      setPresenceModeDraft('token');
      setPresenceTokenDraft(saved.tokenEntry.id);
      reloadSavedTokens();
      const res = await api.controlBotMusic(bot.id, {
        action: 'set-presence',
        presenceEnabled: true,
        presenceMode: 'token',
        presenceTokenId: saved.tokenEntry.id,
      });
      onBotUpdated(res.bot);
      notifyWorkspaceMutated();
      onNotice(
        locale === 'ar'
          ? `✅ تم حفظ توكن حساب (${saved.account.username}) وتفعيل عرض الأغاني على بروفايلك!`
          : `✅ Saved ${saved.account.username} token & enabled profile Listening sync!`
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Could not save Discord user token');
    } finally {
      setSavingPresence(false);
    }
  };

  const handleToggleModule = async (mod: string) => {
    if (!isOwner) {
      onNotice(
        locale === 'ar'
          ? 'تعديل الوحدات الإضافية خاص بالأونر فقط.'
          : 'Module toggles are owner-only.'
      );
      return;
    }
    const exists = bot.modulesEnabled.includes(mod);
    const next = exists ? bot.modulesEnabled.filter((m) => m !== mod) : [...bot.modulesEnabled, mod];
    try {
      const res = await api.updateBot(bot.id, { modulesEnabled: next });
      onBotUpdated(res.bot);
      notifyWorkspaceMutated();
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Module update failed');
    }
  };

  const handleSaveBasicConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPrefix = prefixDraft.trim() || bot.prefix;
    const cleanedActivity = activityDraft.trim();
    if (!isOwner && cleanedActivity && cleanedActivity !== bot.activityText && !/^https?:\/\/[^\s]{4,}$/i.test(cleanedActivity)) {
      onNotice(
        locale === 'ar'
          ? 'في هذا الحقل، يُسمح للعضو بإدخال رابط موقع صحيح يبدأ بـ https:// فقط.'
          : 'Members may only set a website URL starting with https://.'
      );
      return;
    }
    try {
      const payload: { prefix?: string; activityText?: string } = { prefix: cleanedPrefix };
      if (isOwner || !cleanedActivity || /^https?:\/\/[^\s]{4,}$/i.test(cleanedActivity)) {
        if (cleanedActivity) payload.activityText = cleanedActivity;
      }
      const res = await api.updateBot(bot.id, payload);
      onBotUpdated(res.bot);
      notifyWorkspaceMutated();
      onNotice(locale === 'ar' ? 'تم حفظ الإعدادات المسموحة للبوت.' : 'Allowed bot settings saved.');
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleUpdateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!botNewTokenDraft.trim() && !selectedSavedTokenId) return;
    try {
      const res = await api.updateBot(bot.id, {
        ...(botNewTokenDraft.trim() ? { newToken: botNewTokenDraft.trim() } : {}),
        ...(!botNewTokenDraft.trim() && selectedSavedTokenId ? { savedTokenId: selectedSavedTokenId } : {}),
      });
      onBotUpdated(res.bot);
      notifyWorkspaceMutated();
      setBotNewTokenDraft('');
      setSelectedSavedTokenId('');
      reloadSavedTokens();
      onNotice(
        res.warning ||
          (locale === 'ar'
            ? `تم حفظ التوكن بشكل دائم وتشغيل البوت حياً (${res.bot.liveGuilds?.length ?? res.bot.guildsCount} سيرفر).`
            : `Token saved permanently and bot restarted (${res.bot.liveGuilds?.length ?? res.bot.guildsCount} servers).`)
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Token update failed');
    }
  };

  const handleAddCustomCmd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCmdTrigger.trim() || !newCmdReply.trim()) return;
    try {
      const next = [
        ...(bot.customCommands || []).filter((c) => c.trigger !== newCmdTrigger.trim().toLowerCase()),
        { trigger: newCmdTrigger.trim().toLowerCase(), reply: newCmdReply.trim() },
      ];
      const res = await api.updateBot(bot.id, { customCommands: next });
      onBotUpdated(res.bot);
      setNewCmdTrigger('');
      setNewCmdReply('');
      onNotice(locale === 'ar' ? 'تمت إضافة الأمر المخصص.' : 'Custom command added.');
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleRemoveCustomCmd = async (trigger: string) => {
    try {
      const next = (bot.customCommands || []).filter((c) => c.trigger !== trigger);
      const res = await api.updateBot(bot.id, { customCommands: next });
      onBotUpdated(res.bot);
      notifyWorkspaceMutated();
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Remove failed');
    }
  };

  return (
    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-6">

      {/* Header + Avatar + Power Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div className="flex items-center gap-3 min-w-0">
          {bot.avatarUrl && !avatarError ? (
            <img
              src={bot.avatarUrl}
              alt={bot.name}
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="w-12 h-12 rounded-xl object-cover border border-[var(--border-hairline)] shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--brand-accent)] shrink-0">
              <Bot className="w-6 h-6" />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-[var(--text-primary)] truncate">
              {bot.name}{' '}
              {bot.botUsername && (
                <span className="text-xs font-mono text-[var(--brand-accent)]">(@{bot.botUsername})</span>
              )}
            </h3>
            <p className="text-xs font-mono tabular-nums text-[var(--text-muted)]" dir="ltr">
              {bot.templateName} · {bot.connectionMode.toUpperCase()} · Prefix: {bot.prefix} · Servers: {bot.guildsCount}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 inline me-1" />
            {locale === 'ar' ? 'تحديث' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => handlePower('start')}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            {locale === 'ar' ? 'تشغيل' : 'Start'}
          </button>
          <button
            type="button"
            onClick={() => handlePower('restart')}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            {locale === 'ar' ? 'إعادة تشغيل' : 'Restart'}
          </button>
          <button
            type="button"
            onClick={() => handlePower('sync-commands')}
            className="px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            {locale === 'ar' ? 'مزامنة أوامر Slash' : 'Sync Slash'}
          </button>
          <button
            type="button"
            onClick={() => handlePower('stop')}
            className="px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            {locale === 'ar' ? 'إيقاف' : 'Stop'}
          </button>
          {isOwner ? (
            <button
              type="button"
              disabled={deletingBot}
              onClick={() => {
                if (deletingBot) return;
                setDeletingBot(true);
                onBotDeleted(bot.id);
              }}
              className="px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/10 rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {deletingBot ? '...' : locale === 'ar' ? 'حذف' : 'Delete'}
            </button>
          ) : (
            <span className="px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-muted)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg whitespace-nowrap">
              {locale === 'ar' ? 'محمي · بدون حذف' : 'Locked · No Delete'}
            </span>
          )}
        </div>
      </div>

      {!isOwner && (
        <div className="px-4 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-xs text-[var(--text-muted)]">
          {locale === 'ar'
            ? 'صلاحيات العضو (حد 3 بوتات مجانية ثابتة): يمكنك تعديل أوامر بوتك، البادئة (!)، صورة البوت، أو رابط من موقع لبوتك فقط.'
            : 'Member quota (3 free fixed bots): you may edit only commands, prefix (!), bot avatar image, and website URL on your own bot.'}
        </div>
      )}

      {/* Live Connected Discord Servers & Channel Discovery */}
      {bot.platform === 'discord' && (
        <div className="p-4 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Server className="w-4 h-4 text-[var(--brand-accent)]" />
              <span>
                {locale === 'ar'
                  ? `السيرفرات المتصلة للبوت (${liveGuilds.length || bot.guildsCount})`
                  : `Connected Discord Servers (${liveGuilds.length || bot.guildsCount})`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {bot.botId && (
                <a
                  href={`https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(bot.botId)}&permissions=8&scope=bot%20applications.commands`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{locale === 'ar' ? 'دعوة البوت لسيرفرك' : 'Invite Bot'}</span>
                </a>
              )}
              <button
                type="button"
                disabled={refreshingGuilds}
                onClick={handleRefreshGuilds}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshingGuilds ? 'animate-spin' : ''}`} />
                <span>{locale === 'ar' ? 'تحديث السيرفرات والغرف' : 'Refresh Servers'}</span>
              </button>
            </div>
          </div>

          {liveGuilds.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {liveGuilds.map((g) => {
                const isSelected = (activeGuildObj?.guildId || '') === g.guildId;
                const iconFailed = Boolean(brokenGuildIcons[g.guildId]);
                return (
                  <button
                    key={g.guildId}
                    type="button"
                    onClick={() => handleSelectGuild(g.guildId)}
                    className={`flex items-center gap-3 p-2.5 rounded-lg border text-start transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--brand-accent)]/15 border-[var(--brand-accent)]'
                        : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:border-[var(--brand-accent)]/60'
                    }`}
                  >
                    {g.iconUrl && !iconFailed ? (
                      <img
                        src={g.iconUrl}
                        alt={g.guildName}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenGuildIcons((prev) => ({ ...prev, [g.guildId]: true }))
                        }
                        className="w-9 h-9 rounded-lg object-cover border border-[var(--border-hairline)] shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--brand-accent)] shrink-0">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {g.guildName}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] truncate" dir="ltr">
                        {typeof g.memberCount === 'number' ? `${g.memberCount} members · ` : ''}
                        {g.voiceChannels.length} VC · {(g.textChannels || []).length} Text
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
              {bot.connectionMode === 'live'
                ? locale === 'ar'
                  ? 'لم يتم العثور على سيرفرات بعد — ادعُ البوت إلى سيرفرك عبر زر "دعوة البوت" ثم اضغط "تحديث السيرفرات والغرف".'
                  : 'No guilds detected yet — invite your bot to a server and click Refresh Servers.'
                : locale === 'ar'
                  ? 'أدخل توكن البوت بالأسفل لعرض جميع السيرفرات والغرف الصوتية والكتابية التي يتواجد فيها البوت حياً.'
                  : 'Attach your live Discord bot token below to display all connected servers, voice rooms, and text channels.'}
            </div>
          )}
        </div>
      )}

      {/* Discord Voice Channel Connect & 24/7 Lock Panel (Strictly for Music Bot) */}
      {isMusicBot && (
        <div className="p-4 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Headphones className="w-4 h-4 text-[var(--brand-accent)]" />
              <span>
                {locale === 'ar'
                  ? 'التحكم بالفويس والتثبيت 24/7 (اختر أي روم صوتي من الموقع)'
                  : 'Discord Voice Channel & 24/7 Stay Lock'}
              </span>
            </div>
            <div className="text-xs font-mono text-[var(--text-muted)]">
              {bot.voiceState?.connected
                ? `Connected: #${bot.voiceState.channelName || bot.voiceState.channelId}${bot.voiceState.stay247 ? ' · 24/7 Locked' : ''}`
                : locale === 'ar'
                  ? 'غير متصل بروم صوتي حالياً'
                  : 'Not in a voice channel'}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={voiceBusy}
              onClick={() => handleVoiceAction('join-my-vc', true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>
                {locale === 'ar' ? 'صعود للروم الصوتي الحالي تبعي وتثبيته' : 'Join My Voice Channel + 24/7'}
              </span>
            </button>

            <button
              type="button"
              disabled={voiceBusy}
              onClick={() => handleVoiceAction('toggle-247')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                bot.voiceState?.stay247
                  ? 'bg-[var(--brand-accent)] text-white border-[var(--brand-accent)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>
                {bot.voiceState?.stay247
                  ? locale === 'ar'
                    ? 'التثبيت 24/7: مفعّل'
                    : '24/7 Stay: ON'
                  : locale === 'ar'
                    ? 'تثبيت بالروم 24/7'
                    : 'Pin 24/7'}
              </span>
            </button>

            {bot.voiceState?.connected && (
              <button
                type="button"
                disabled={voiceBusy}
                onClick={() => handleVoiceAction('leave')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                <span>{locale === 'ar' ? 'خروج من الفويس' : 'Leave VC'}</span>
              </button>
            )}
          </div>

          {liveGuilds.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
              <select
                value={selectedGuildId}
                onChange={(e) => handleSelectGuild(e.target.value)}
                className="sm:col-span-4 px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                {liveGuilds.map((g) => (
                  <option key={g.guildId} value={g.guildId}>
                    {g.guildName}
                  </option>
                ))}
              </select>

              <select
                value={selectedChannelId}
                onChange={(e) => setSelectedChannelId(e.target.value)}
                className="sm:col-span-4 px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                {(activeGuildObj?.voiceChannels || []).length > 0 ? (
                  (activeGuildObj?.voiceChannels || []).map((vc) => (
                    <option key={vc.id} value={vc.id}>
                      🔊 {vc.name}
                    </option>
                  ))
                ) : (
                  <option value="">
                    {locale === 'ar' ? 'لا توجد غرف صوتية في هذا السيرفر' : 'No voice channels'}
                  </option>
                )}
              </select>

              <button
                type="button"
                disabled={voiceBusy || !selectedChannelId}
                onClick={() => handleVoiceAction('join-channel', false)}
                className="sm:col-span-2 py-2 px-3 text-xs font-semibold text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {locale === 'ar' ? 'دخول فويس' : 'Join VC'}
              </button>

              <button
                type="button"
                disabled={voiceBusy || !selectedChannelId}
                onClick={() => handleVoiceAction('join-channel', true)}
                className="sm:col-span-2 py-2 px-3 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {locale === 'ar' ? 'دخول وتثبيت 24/7' : 'Join & 24/7'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Real Music Audio Player & Live Song Search (Strictly for Music Bot) */}
      {isMusicBot && (
        <div className="frost-tile rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {nowPlaying?.artworkUrl ? (
                <img
                  src={nowPlaying.artworkUrl}
                  alt={nowPlaying.title}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-lg object-cover border border-white/20 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center text-[#8bc9ff] shrink-0">
                  <Disc3 className={`w-7 h-7 ${isPlaying ? 'animate-spin' : ''}`} />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-[#a3cae9] uppercase flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5" />
                  <span>{isPlaying ? 'Luna & SoundCloud Live Audio' : 'Luna & SoundCloud Player Ready'}</span>
                </div>
                <div className="text-sm font-bold text-white truncate">
                  {nowPlaying ? nowPlaying.title : locale === 'ar' ? 'ابحث أو شغّل أي أغنية' : 'Search & play any track'}
                </div>
                <div className="text-xs text-[#b7d6f2] truncate">
                  {nowPlaying
                    ? `${nowPlaying.artist} · ${nowPlaying.durationSec}s · ${nowPlaying.source.toUpperCase()}`
                    : locale === 'ar'
                      ? `اكتب !p في دسكورد أو شغّل من الموقع ليبدأ الصوت مباشرة`
                      : `Run !p in Discord or search here for instant Voice & Web Audio`}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!nowPlaying}
                onClick={() => handleMusicControl(isPlaying ? 'pause' : 'resume')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? (locale === 'ar' ? 'إيقاف مؤقت' : 'Pause') : locale === 'ar' ? 'تشغيل' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleMusicControl('skip')}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>{locale === 'ar' ? 'تخطي' : 'Skip'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleMusicControl('stop')}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-red-500/80 hover:bg-red-500 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                <span>{locale === 'ar' ? 'إيقاف' : 'Stop'}</span>
              </button>
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10">
                <Volume2 className="w-3.5 h-3.5 text-[#d6eeff]" />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={music?.volume ?? 80}
                  onChange={(e) => handleMusicControl('volume', { volume: Number(e.target.value) })}
                  className="w-20 accent-[#7cc4fa]"
                />
                <span className="text-[11px] font-mono tabular-nums text-white w-7 text-end">{music?.volume ?? 80}%</span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#b7d6f2]">
              <span>
                {playbackTarget === 'voice' && isPlaying
                  ? locale === 'ar'
                    ? `🔊 البث يعمل الآن داخل فويس دسكورد فقط${activeVcName ? ` (#${activeVcName})` : ''}`
                    : `🔊 Streaming in Discord Voice Only${activeVcName ? ` (#${activeVcName})` : ''}`
                  : browserAudioPlaying
                    ? locale === 'ar'
                      ? '🔊 صوت المتصفح يعمل الآن'
                      : '🔊 Browser Audio Active'
                    : isPlaying
                      ? locale === 'ar'
                        ? '⏳ جاري تشغيل البث في المتصفح...'
                        : '⏳ Starting browser audio stream...'
                      : locale === 'ar'
                        ? '🎧 مشغل الصوت في الموقع جاهز'
                        : '🎧 Web Audio Player Ready'}
              </span>
              {nowPlaying && (
                <span className="font-mono uppercase text-[#8bc9ff]">{nowPlaying.source}</span>
              )}
            </div>
            {audioNeedsUnlock && nowPlaying && (
              <button
                type="button"
                onClick={() => playBrowserAudioNow(nowPlaying)}
                className="w-full py-2.5 px-3 rounded-lg bg-emerald-600/30 border border-emerald-400/60 text-xs font-semibold text-white hover:bg-emerald-600/45 transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <Volume2 className="w-4 h-4" />
                <span>
                  {locale === 'ar'
                    ? 'اضغط هنا لتشغيل صوت الأغنية مباشرة في المتصفح'
                    : 'Click here to unmute & play audio in your browser'}
                </span>
              </button>
            )}
            <audio
              ref={audioRef}
              controls
              preload="auto"
              playsInline
              onPlay={() => {
                setAudioNeedsUnlock(false);
                setBrowserAudioPlaying(audioRef.current?.src !== SILENT_AUDIO_DATA_URI);
              }}
              onPause={() => setBrowserAudioPlaying(false)}
              onEnded={() => {
                setBrowserAudioPlaying(false);
                const audio = audioRef.current;
                if (!audio || audio.src === SILENT_AUDIO_DATA_URI) return;
                const expectedDur = nowPlaying?.durationSec || 30;
                const playedSec = audio.currentTime || 0;
                // Only advance queue if the track actually finished playing near its full duration
                if (playedSec >= Math.max(12, expectedDur - 6)) {
                  handleMusicControl('skip');
                  return;
                }
                // Premature stream EOF (e.g. mobile chunked buffer cut at ~3s): reload cached seekable MP3 & resume seamlessly
                if (isPlaying && nowPlaying?.streamUrl && !audio.getAttribute('data-recovered')) {
                  audio.setAttribute('data-recovered', '1');
                  const resumeAt = playedSec;
                  audio.src = `${getBrowserAudioUrl(nowPlaying)}&t=${Date.now()}`;
                  audio.addEventListener(
                    'canplay',
                    () => {
                      if (resumeAt > 1 && Number.isFinite(audio.duration) && audio.duration > resumeAt) {
                        try {
                          audio.currentTime = resumeAt;
                        } catch {
                          // ignore seek error on non-seekable streams
                        }
                      }
                      audio.play().catch(() => setAudioNeedsUnlock(true));
                    },
                    { once: true }
                  );
                }
              }}
              onError={() => {
                setBrowserAudioPlaying(false);
                const audio = audioRef.current;
                if (audio && nowPlaying?.streamUrl && audio.src !== nowPlaying.streamUrl) {
                  audio.src = nowPlaying.streamUrl;
                  if (isPlaying) {
                    audio.play().catch(() => setAudioNeedsUnlock(true));
                  }
                }
              }}
              className="w-full h-10 rounded-lg bg-[#0a131d]/70"
            />
          </div>

          {/* Destination Mode (Website vs Specific Discord Voice Channel) + Profile Listening Sync */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
            <div className="p-3 rounded-lg bg-[#0a131d]/70 border border-white/15 space-y-2">
              <div className="text-[11px] font-semibold text-[#b7d6f2] flex items-center justify-between gap-2">
                <span>
                  {locale === 'ar' ? 'وجهة التشغيل (الموقع أو الفويس)' : 'Playback Output Target'}
                </span>
                {activeVcName && (
                  <span className="font-mono text-[10px] text-emerald-300 truncate">
                    #{activeVcName}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    {
                      id: 'web',
                      label: locale === 'ar' ? '🌐 بالموقع' : '🌐 Web Only',
                    },
                    {
                      id: 'voice',
                      label: locale === 'ar' ? '🔊 بفويس' : '🔊 Voice Only',
                    },
                    {
                      id: 'both',
                      label: locale === 'ar' ? '⚡ معاً' : '⚡ Both',
                    },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => handleMusicControl('set-target', { playbackTarget: mode.id })}
                    className={`py-1.5 px-2 text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${
                      playbackTarget === mode.id
                        ? 'bg-[var(--brand-accent)] text-white'
                        : 'bg-white/10 text-[#b7d6f2] hover:bg-white/20'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
              {liveGuilds.length > 0 && (
                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <select
                    value={selectedGuildId}
                    onChange={(e) => handleSelectGuild(e.target.value)}
                    className="px-2 py-1.5 text-[11px] rounded bg-[#0e1b29] border border-white/15 text-white"
                  >
                    {liveGuilds.map((g) => (
                      <option key={g.guildId} value={g.guildId}>
                        {g.guildName}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedChannelId}
                    onChange={(e) => setSelectedChannelId(e.target.value)}
                    className="px-2 py-1.5 text-[11px] rounded bg-[#0e1b29] border border-white/15 text-white"
                  >
                    {(activeGuildObj?.voiceChannels || []).length > 0 ? (
                      (activeGuildObj?.voiceChannels || []).map((vc) => (
                        <option key={vc.id} value={vc.id}>
                          🔊 #{vc.name}
                        </option>
                      ))
                    ) : (
                      <option value="">{locale === 'ar' ? 'بدون فويس' : 'No Voice Channels'}</option>
                    )}
                  </select>
                </div>
              )}
            </div>

            <div className="p-3 rounded-lg bg-[#0a131d]/70 border border-white/15 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-semibold text-[#b7d6f2] flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {locale === 'ar'
                      ? 'إظهار الأغنية بحسابي بدسكورد (صلاحية الحساب)'
                      : 'Show Song on My Discord Profile'}
                  </span>
                </div>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                    music?.presenceEnabled &&
                    (music?.presenceStatus === 'active' || music?.presenceStatus === 'oauth-active')
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : music?.presenceStatus === 'invalid-token' || music?.presenceStatus === 'oauth-restricted'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-white/10 text-[#98abc0]'
                  }`}
                >
                  {music?.presenceEnabled
                    ? music.presenceStatus === 'active' || music.presenceStatus === 'oauth-active'
                      ? locale === 'ar'
                        ? 'متصل بالحساب'
                        : 'Synced'
                      : music.presenceStatus === 'oauth-scope-needed'
                        ? locale === 'ar'
                          ? 'بانتظار موافقة OAuth'
                          : 'Needs OAuth Grant'
                        : music.presenceStatus === 'oauth-restricted'
                          ? locale === 'ar'
                            ? 'حالة الفويس مفعّلة'
                            : 'Voice Status Synced'
                          : music.presenceStatus === 'invalid-token'
                            ? locale === 'ar'
                              ? 'توكن مرفوض'
                              : 'Invalid Token'
                            : locale === 'ar'
                              ? 'جاهز'
                              : 'Ready'
                    : locale === 'ar'
                      ? 'غير مفعل'
                      : 'Off'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPresenceModeDraft('oauth')}
                  className={`flex-1 py-1 px-2 text-[10px] font-semibold rounded border cursor-pointer ${
                    presenceModeDraft === 'oauth'
                      ? 'bg-[var(--brand-accent)]/25 border-[var(--brand-accent)] text-white'
                      : 'bg-[#0e1b29] border-white/15 text-[#98abc0]'
                  }`}
                >
                  {locale === 'ar' ? 'صلاحية الحساب (بدون توكن)' : 'Discord Account (No Token)'}
                </button>
                <button
                  type="button"
                  onClick={() => setPresenceModeDraft('token')}
                  className={`flex-1 py-1 px-2 text-[10px] font-semibold rounded border cursor-pointer ${
                    presenceModeDraft === 'token'
                      ? 'bg-[var(--brand-accent)]/25 border-[var(--brand-accent)] text-white'
                      : 'bg-[#0e1b29] border-white/15 text-[#98abc0]'
                  }`}
                >
                  {locale === 'ar' ? 'توكن حساب محفوظ' : 'Saved User Token'}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {presenceModeDraft === 'oauth' ? (
                  <div className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] rounded bg-[#0e1b29] border border-white/15 text-[#d6eeff] truncate">
                    {currentUser?.discordAuthConnected
                      ? locale === 'ar'
                        ? `حساب دسكورد المصرح: ${currentUser.name}`
                        : `Authorized: ${currentUser.name}`
                      : locale === 'ar'
                        ? 'اضغط تفعيل لربط صلاحية حسابك بدسكورد'
                        : 'Click Sync to authorize Discord account'}
                  </div>
                ) : (
                  <select
                    value={presenceTokenDraft || music?.presenceTokenId || ''}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setPresenceTokenDraft(nextId);
                      if (music?.presenceEnabled && nextId) {
                        void handlePresenceToggle(true, nextId, 'token');
                      }
                    }}
                    className="flex-1 min-w-0 px-2 py-1.5 text-[11px] rounded bg-[#0e1b29] border border-white/15 text-white"
                  >
                    <option value="">
                      {savedUserTokens.length > 0
                        ? locale === 'ar'
                          ? 'اختر حسابك المحفوظ...'
                          : 'Select saved Discord account...'
                        : locale === 'ar'
                          ? 'لا يوجد توكن حساب محفوظ'
                          : 'No account token saved yet'}
                    </option>
                    {savedUserTokens.map((tok) => (
                      <option key={tok.id} value={tok.id}>
                        @{tok.username} ({tok.tokenMasked})
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  disabled={savingPresence}
                  onClick={() => handlePresenceToggle(!music?.presenceEnabled)}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded whitespace-nowrap cursor-pointer ${
                    music?.presenceEnabled
                      ? 'bg-red-500/80 hover:bg-red-500 text-white'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  {savingPresence
                    ? '...'
                    : music?.presenceEnabled
                      ? locale === 'ar'
                        ? 'إيقاف'
                        : 'Disable'
                      : locale === 'ar'
                        ? 'تفعيل'
                        : 'Sync Profile'}
                </button>

                {presenceModeDraft === 'token' && (
                  <button
                    type="button"
                    onClick={() => setShowAddUserToken((v) => !v)}
                    className="px-2 py-1.5 text-[11px] font-semibold bg-white/10 hover:bg-white/20 text-[#d6eeff] rounded cursor-pointer"
                    title={locale === 'ar' ? 'إضافة توكن حساب دسكورد' : 'Add Discord Account Token'}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {oauthGrantUrl && (
                <div className="flex items-center justify-between gap-2 p-2 rounded bg-[var(--brand-accent)]/20 border border-[var(--brand-accent)]/40">
                  <span className="text-[10px] text-[#d6eeff]">
                    {locale === 'ar'
                      ? 'امنح صلاحية عرض الأغاني من حساب دسكورد مباشرة:'
                      : 'Authorize Discord Song Activity:'}
                  </span>
                  <a
                    href={oauthGrantUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold text-white bg-[#5865f2] hover:bg-[#4752c4] rounded shrink-0"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>{locale === 'ar' ? 'موافقة Discord' : 'Authorize'}</span>
                  </a>
                </div>
              )}

              {presenceModeDraft === 'token' && (showAddUserToken || savedUserTokens.length === 0) && (
                <form onSubmit={handleSaveUserPresenceToken} className="flex gap-1.5 pt-0.5">
                  <input
                    type="password"
                    value={userTokenInput}
                    onChange={(e) => setUserTokenInput(e.target.value)}
                    placeholder={
                      locale === 'ar'
                        ? 'الصق توكن حسابك الشخصي في دسكورد لإظهار الأغنية فيه...'
                        : 'Paste your Discord User Token to display Listening...'
                    }
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] rounded bg-[#0e1b29] border border-white/20 text-white placeholder:text-[#7f93a8]"
                  />
                  <button
                    type="submit"
                    disabled={savingPresence || !userTokenInput.trim()}
                    className="px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[var(--brand-accent)] rounded whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {locale === 'ar' ? 'حفظ وربط' : 'Save'}
                  </button>
                </form>
              )}
            </div>
          </div>

          <form onSubmit={handleSearchSongs} className="flex gap-2">
            <input
              type="text"
              value={songQuery}
              onChange={(e) => setSongQuery(e.target.value)}
              placeholder={
                locale === 'ar'
                  ? 'اكتب اسم أي أغنية أو كلمات أو رابط SoundCloud / YouTube / Spotify...'
                  : 'Search any song, lyrics, or paste SoundCloud / YouTube / Spotify URL...'
              }
              className="flex-1 px-3.5 py-2 text-xs rounded-lg bg-[#0a131d]/85 border border-white/20 text-white placeholder:text-[#98abc0]"
            />
            <button
              type="submit"
              disabled={searchingSongs}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{searchingSongs ? '...' : locale === 'ar' ? 'بحث' : 'Search'}</span>
            </button>
          </form>

          {songResults.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto">
              {songResults.map((track) => (
                <div
                  key={track.id}
                  className="flex flex-col gap-2 p-2.5 rounded-lg bg-[#0a131d]/75 border border-white/15"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {track.artworkUrl && (
                      <img src={track.artworkUrl} alt="" referrerPolicy="no-referrer" className="w-10 h-10 rounded object-cover shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white truncate">{track.title}</div>
                      <div className="text-[11px] text-[#98abc0] truncate">
                        {track.artist} · {track.durationSec}s · {track.source.toUpperCase()}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleMusicControl('play-track', { track, playbackTarget: 'web' })}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded cursor-pointer"
                    >
                      <Globe className="w-3 h-3" />
                      <span>{locale === 'ar' ? 'بالموقع' : 'Website'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMusicControl('play-track', { track, playbackTarget: 'voice' })}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded cursor-pointer max-w-[140px] truncate"
                      title={activeVcName ? `#${activeVcName}` : undefined}
                    >
                      <Headphones className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {locale === 'ar'
                          ? activeVcName
                            ? `فويس #${activeVcName}`
                            : 'بالفويس'
                          : activeVcName
                            ? `VC #${activeVcName}`
                            : 'Voice'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMusicControl('play-track', { track, playbackTarget: 'both' })}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded cursor-pointer"
                      title={locale === 'ar' ? 'تشغيل بالموقع والفويس معاً' : 'Play on both'}
                    >
                      <Play className="w-3 h-3" />
                      <span>{locale === 'ar' ? 'معاً' : 'Both'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMusicControl('play-track', { track, queueOnly: true })}
                      className="px-2 py-1 text-[11px] font-semibold text-[#d6eeff] bg-white/10 hover:bg-white/20 rounded cursor-pointer ms-auto"
                      title={locale === 'ar' ? 'إضافة للطابور' : 'Add to Queue'}
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {music && music.queue.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-white/15">
              <div className="text-[11px] font-semibold text-[#b7d6f2]">
                {locale === 'ar' ? `قائمة الانتظار (${music.queue.length})` : `Up Next (${music.queue.length})`}
              </div>
              <div className="space-y-1 max-h-28 overflow-y-auto">
                {music.queue.map((qItem, idx) => (
                  <div
                    key={`${qItem.id}_${idx}`}
                    className="flex items-center justify-between text-xs text-white/90 px-2.5 py-1.5 rounded bg-white/5"
                  >
                    <span className="truncate">
                      {idx + 1}. {qItem.title} — {qItem.artist}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleMusicControl('remove-queue', { trackId: qItem.id })}
                      className="text-red-300 cursor-pointer shrink-0 ms-2"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Specialized Per-Template Control Studios (Strict Isolation) */}
      {bot.templateId === 'discord-tickets-v2' && (
        <TicketStudioPanel
          locale={locale}
          bot={bot}
          selectedGuildId={selectedGuildId}
          onBotUpdated={onBotUpdated}
          onNotice={onNotice}
        />
      )}

      {bot.templateId === 'discord-system-pro' && (
        <SystemCommandsPanel
          locale={locale}
          bot={bot}
          selectedGuildId={selectedGuildId}
          onBotUpdated={onBotUpdated}
          onRunCommand={runCommand}
          onNotice={onNotice}
        />
      )}

      {bot.templateId === 'discord-ai-pro' && (
        <AiBotStudioPanel
          locale={locale}
          bot={bot}
          selectedGuildId={selectedGuildId}
          onBotUpdated={onBotUpdated}
          onNotice={onNotice}
        />
      )}

      {bot.templateId === 'discord-bank-pro' && (
        <BankBotPanel bot={bot} locale={locale} onBotUpdated={onBotUpdated} />
      )}
      {bot.templateId === 'discord-streak-pro' && (
        <StreakBotPanel bot={bot} locale={locale} onBotUpdated={onBotUpdated} />
      )}
      {bot.templateId === 'discord-avatar-auto' && (
        <AvatarBotPanel bot={bot} locale={locale} onBotUpdated={onBotUpdated} />
      )}
      {bot.templateId === 'discord-quests-owner' && (
        <QuestSuitePanel
          locale={locale}
          user={currentUser || null}
          linkedBot={bot}
          savedTokens={[...savedUserTokens, ...savedBotTokens]}
          selectedSavedTokenId={selectedSavedTokenId}
          onSelectSavedTokenId={setSelectedSavedTokenId}
          onTokensChanged={reloadSavedTokens}
          onRequireAuth={() => onNotice(locale === 'ar' ? 'سجّل دخولك أولاً.' : 'Please sign in first.')}
        />
      )}

      {/* Real Interactive Bot Command Console + Shortcut Chips */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
            <Terminal className="w-4 h-4 text-[var(--brand-accent)]" />
            <span>
              {locale === 'ar'
                ? `تنفيذ الأوامر والاختصارات الحقيقية (تعمل من الموقع وداخل Discord بنفس البادئة ${p})`
                : `Live Real Command Executor & Shortcuts (Prefix: ${p})`}
            </span>
          </div>

          {bot.platform === 'discord' && liveGuilds.length > 0 && (
            <div className="flex items-center gap-2">
              <Hash className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
              <select
                value={selectedTextChannelId}
                onChange={(e) => setSelectedTextChannelId(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              >
                <option value="">
                  {locale === 'ar' ? 'لوحة التحكم فقط (بدون إرسال لـ Discord)' : 'Console Only'}
                </option>
                {(activeGuildObj?.textChannels || []).map((tc) => (
                  <option key={tc.id} value={tc.id}>
                    #{tc.name} ({activeGuildObj?.guildName})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {shortcutChips.map((chip) => (
            <button
              key={chip.cmd}
              type="button"
              onClick={() => {
                setCmdInput(chip.cmd);
                runCommand(chip.cmd);
              }}
              className="px-2.5 py-1 rounded-md bg-[var(--bg-soft)] border border-[var(--border-hairline)] hover:border-[var(--brand-accent)] text-[11px] font-mono text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              dir="ltr"
            >
              {chip.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runCommand(cmdInput);
            setCmdInput('');
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={cmdInput}
            onChange={(e) => setCmdInput(e.target.value)}
            placeholder={
              bot.templateId === 'discord-music-hd'
                ? `${p}p فيروز  |  ${p}join  |  ${p}247  |  ${p}s`
                : bot.templateId === 'discord-games-hub'
                  ? `${p}xo  |  ${p}bj 50  |  ${p}rps  |  ${p}slots 40  |  ${p}lb`
                  : bot.templateId === 'discord-tickets-v2'
                    ? `${p}pn  |  ${p}t دعم فني  |  ${p}claim  |  ${p}ttranscript  |  ${p}close`
                    : bot.templateId === 'discord-ai-pro'
                      ? `${p}ai اكتب سؤالك  |  ${p}imagine وصف الصورة  |  ${p}clearai`
                      : bot.templateId === 'discord-shop-auto'
                        ? `${p}sh  |  ${p}d  |  ${p}by VIP  |  ${p}bal`
                        : `${p}h  |  ${p}bc  |  ${p}gstart 10m Nitro  |  ${p}ban  |  ${p}antilink`
            }
            className="flex-1 px-3.5 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
            dir="ltr"
          />
          <button
            type="submit"
            disabled={executingCmd}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{executingCmd ? '...' : locale === 'ar' ? 'تنفيذ الأمر' : 'Execute'}</span>
          </button>
        </form>

        {(lastCmdOutput || lastCmdImage) && (
          <div className="p-3.5 rounded-lg border border-[var(--brand-accent)]/40 bg-[var(--brand-accent)]/10 text-xs text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed space-y-2.5">
            {lastCmdOutput && <div>{lastCmdOutput}</div>}
            {lastCmdImage && (
              <img
                src={lastCmdImage}
                alt="AI Generated"
                className="rounded-lg max-h-64 w-auto border border-[var(--border-hairline)]"
              />
            )}
          </div>
        )}
      </div>

      {/* Live Gateway Logs */}
      <div
        className="h-40 overflow-y-auto rounded-lg bg-[#0a131d] border border-[var(--border-hairline)] p-4 font-mono text-xs text-[#d6e2ef] space-y-1"
        dir="ltr"
      >
        {bot.logs.map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>

      {/* Giveaways / Shop Stock / Tickets */}
      {bot.giveaways && bot.giveaways.length > 0 && (
        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
            <Gift className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
            <span>{locale === 'ar' ? 'الجيفاوي والهدايا النشطة' : 'Live Bot Giveaways'}</span>
          </div>
          <div className="space-y-1.5">
            {bot.giveaways.slice(0, 5).map((gw) => (
              <div
                key={gw.id}
                className="p-2.5 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex items-center justify-between text-xs"
              >
                <span className="truncate">
                  <strong className="font-mono text-[var(--brand-accent)] me-2">{gw.id}</strong>
                  {gw.prize} ({gw.participants.length} {locale === 'ar' ? 'مشارك' : 'entries'})
                </span>
                <span className="font-mono uppercase text-[11px] text-[var(--text-muted)]">
                  {gw.ended ? 'Ended' : 'Active'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {bot.shopProducts && bot.shopProducts.length > 0 && (
        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
            <ShoppingBag className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
            <span>{locale === 'ar' ? 'مخزون متجر البوت الحي' : 'Live Bot Storefront Inventory'}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {bot.shopProducts.map((prod) => (
              <div
                key={prod.id}
                className="p-3 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold text-[var(--text-primary)]">{prod.name}</div>
                  <div className="font-mono text-[11px] text-[var(--text-muted)]" dir="ltr">
                    Stock: {prod.stock} · Key: {prod.deliveryPayload}
                  </div>
                </div>
                <span className="font-mono tabular-nums font-bold text-[var(--brand-accent)]">{prod.price} C</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {bot.botTickets && bot.botTickets.length > 0 && (
        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
            <Ticket className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
            <span>{locale === 'ar' ? 'التذاكر والطلبات المسجلة عبر البوت' : 'Live Bot Tickets & Orders'}</span>
          </div>
          <div className="space-y-1.5">
            {bot.botTickets.slice(0, 6).map((tkt) => (
              <div
                key={tkt.id}
                className="p-2.5 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex items-center justify-between text-xs"
              >
                <span className="truncate">
                  <strong className="font-mono text-[var(--brand-accent)] me-2">{tkt.id}</strong>
                  {tkt.openedBy}: {tkt.reason}
                </span>
                <span className="font-mono uppercase text-[11px] text-[var(--text-muted)]">{tkt.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bot Profile Editor: Change Bot Avatar Image & URL on Discord */}
      <form
        onSubmit={handleSaveIdentity}
        className="pt-4 border-t border-[var(--border-hairline)] space-y-3"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
          <ImagePlus className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
          <span>
            {isOwner
              ? locale === 'ar'
                ? 'تغيير اسم وصورة البوت الحقيقية (يُحدّث مباشرة في Discord)'
                : 'Change Live Bot Name & Avatar (Syncs to Discord)'
              : locale === 'ar'
                ? 'تغيير صورة البوت أو رابط الصورة (يُحدّث مباشرة في Discord)'
                : 'Change Live Bot Avatar Image or URL (Syncs to Discord)'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            minLength={2}
            maxLength={32}
            disabled={!isOwner}
            value={botNameDraft}
            onChange={(e) => setBotNameDraft(e.target.value)}
            placeholder={locale === 'ar' ? 'اسم البوت الجديد...' : 'New bot username...'}
            title={
              !isOwner
                ? locale === 'ar'
                  ? 'تغيير الاسم للأونر فقط'
                  : 'Bot rename is owner-only'
                : undefined
            }
            className="sm:col-span-4 px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] disabled:opacity-55 disabled:cursor-not-allowed"
          />
          <input
            type="text"
            value={avatarDraft.startsWith('data:image/') ? '' : avatarDraft}
            onChange={(e) => {
              setAvatarDraft(e.target.value);
              setAvatarError(false);
            }}
            placeholder={locale === 'ar' ? 'رابط صورة البوت من موقع (https://...)' : 'Avatar image URL (https://...)'}
            className="sm:col-span-4 px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
            dir="ltr"
          />
          <label className="sm:col-span-2 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer whitespace-nowrap">
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{locale === 'ar' ? 'رفع صورة' : 'Upload'}</span>
            <input type="file" accept="image/*" onChange={handleAvatarFile} className="hidden" />
          </label>
          <button
            type="submit"
            disabled={savingProfile}
            className="sm:col-span-2 py-2 px-3 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            {savingProfile ? '...' : locale === 'ar' ? 'حفظ الصورة' : 'Update'}
          </button>
        </div>
      </form>

      {/* Prefix, Website Link & Modules Toggles */}
      <div className="pt-4 border-t border-[var(--border-hairline)] space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
          <Sliders className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
          <span>
            {isOwner
              ? locale === 'ar'
                ? 'الوحدات والبادئة والنشاط (Prefix, Activity & Modules)'
                : 'Prefix, Activity & Modules'
              : locale === 'ar'
                ? 'البادئة (!) ورابط الموقع على البوت'
                : 'Prefix (!) & Website Link'}
          </span>
        </div>

        <form onSubmit={handleSaveBasicConfig} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            maxLength={4}
            value={prefixDraft}
            onChange={(e) => setPrefixDraft(e.target.value)}
            placeholder="Prefix (!)"
            className="sm:col-span-2 px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
            dir="ltr"
          />
          <input
            type="text"
            maxLength={60}
            value={activityDraft}
            onChange={(e) => setActivityDraft(e.target.value)}
            placeholder={
              isOwner
                ? 'Bot Activity Status or Website URL'
                : locale === 'ar'
                  ? 'رابط من موقع (https://...)'
                  : 'Website URL (https://...)'
            }
            dir={!isOwner ? 'ltr' : undefined}
            className="sm:col-span-8 px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
          />
          <button
            type="submit"
            className="sm:col-span-2 py-2 px-3 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg whitespace-nowrap cursor-pointer"
          >
            {basicAutoSaved ? (locale === 'ar' ? '✓ محفوظ' : '✓ Saved') : locale === 'ar' ? 'حفظ' : 'Save'}
          </button>
        </form>

        {isOwner && templateDef && (
          <div className="flex flex-wrap gap-2">
            {templateDef.modules.map((mod) => {
              const active = bot.modulesEnabled.includes(mod);
              return (
                <button
                  key={mod}
                  type="button"
                  onClick={() => handleToggleModule(mod)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--brand-accent)]/20 border-[var(--brand-accent)] text-[var(--text-primary)] font-semibold'
                      : 'bg-[var(--bg-soft)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                  }`}
                >
                  {active ? '✓ ' : ''}
                  {mod}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Attach / Rotate Live Token */}
      <form
        onSubmit={handleUpdateToken}
        className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--text-muted)]">
          <div className="flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
            <span>
              {locale === 'ar'
                ? 'ربط أو تحديث توكن البوت الحقيقي (يُحفظ مشفراً بشكل دائم بعد إعادة التشغيل)'
                : 'Attach or Rotate Live Bot Token (Encrypted & preserved across restarts)'}
            </span>
          </div>
          {bot.connectionMode === 'live' && bot.tokenMasked && (
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono text-[11px]" dir="ltr">
              ✓ Saved ({bot.tokenMasked})
            </span>
          )}
        </div>
        {bot.platform === 'discord' && savedBotTokens.length > 0 && (
          <select
            value={selectedSavedTokenId}
            onChange={(e) => {
              setSelectedSavedTokenId(e.target.value);
              if (e.target.value) setBotNewTokenDraft('');
            }}
            className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
          >
            <option value="">
              {locale === 'ar' ? 'أو اختر توكناً محفوظاً من الخزنة...' : 'Or pick a saved token from vault...'}
            </option>
            {savedBotTokens.map((tok) => (
              <option key={tok.id} value={tok.id}>
                {tok.label} (@{tok.username} · {tok.tokenMasked})
              </option>
            ))}
          </select>
        )}
        <div className="flex gap-2">
          <input
            type="password"
            value={botNewTokenDraft}
            onChange={(e) => {
              setBotNewTokenDraft(e.target.value);
              if (e.target.value.trim()) setSelectedSavedTokenId('');
            }}
            placeholder={
              bot.platform === 'discord'
                ? 'Discord Bot Token...'
                : 'Telegram Bot Token (123456:ABC...)'
            }
            className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
            dir="ltr"
          />
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            {locale === 'ar' ? 'ربط وحفظ وتشغيل' : 'Connect & Save'}
          </button>
        </div>
      </form>

      {/* 24/7 Keep-Alive Uptime Monitor (Prevents Cloud Run Idle Sleep After Closing Site) */}
      <div className="p-4 rounded-xl border border-emerald-500/30 bg-[var(--bg-soft)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Radio className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {locale === 'ar'
                ? 'منع انطفاء البوت بعد إغلاق الموقع (24/7 Keep-Alive)'
                : 'Keep Bot Online 24/7 After Closing Site'}
            </span>
          </div>
          <span className="text-[11px] font-mono text-emerald-400">/api/uptime</span>
        </div>
        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          {locale === 'ar'
            ? 'استضافة Cloud Run تدخل وضع السكون تلقائياً إذا أغلقت الموقع والاستوديو معاً بلا زيارات. لإبقاء بوتاتك شغالة 24/7 للأبد، انسخ الرابط التالي وأضفه كـ Monitor مجاني كل 5 دقائق في موقع UptimeRobot أو cron-job.org:'
            : 'Cloud Run sleeps containers when both the site and studio are closed with zero traffic. To keep bots alive 24/7, copy this endpoint and add a free 5-minute HTTP monitor in UptimeRobot or cron-job.org:'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            readOnly
            dir="ltr"
            value={`${(typeof window !== 'undefined' ? window.location.origin : 'https://ais-pre-vlfrxdyxnnwsqbykbjqou7-839484723719.europe-west2.run.app').replace(/^(https?:\/\/)ais-dev-/i, '$1ais-pre-')}/api/uptime`}
            className="flex-1 min-w-[220px] px-3 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          />
          <button
            type="button"
            onClick={() => {
              const url = `${(typeof window !== 'undefined' ? window.location.origin : 'https://ais-pre-vlfrxdyxnnwsqbykbjqou7-839484723719.europe-west2.run.app').replace(/^(https?:\/\/)ais-dev-/i, '$1ais-pre-')}/api/uptime`;
              void navigator.clipboard?.writeText(url);
              setCopiedUptimeUrl(true);
              window.setTimeout(() => setCopiedUptimeUrl(false), 2000);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedUptimeUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedUptimeUrl ? (locale === 'ar' ? 'تم النسخ' : 'Copied') : locale === 'ar' ? 'نسخ رابط التشغيل 24/7' : 'Copy 24/7 URL'}</span>
          </button>
        </div>
      </div>

      {/* Custom Auto-Reply Commands Editor */}
      <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3">
        <div className="text-xs font-semibold text-[var(--text-muted)]">
          {locale === 'ar'
            ? `الأوامر والردود المخصصة (${p}trigger)`
            : `Custom Bot Commands (${p}trigger)`}
        </div>

        {(bot.customCommands || []).length > 0 && (
          <div className="space-y-2">
            {bot.customCommands.map((cmd) => (
              <div
                key={cmd.trigger}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-xs"
              >
                <div className="min-w-0 truncate">
                  <span className="font-mono font-bold text-[var(--brand-accent)] me-2" dir="ltr">
                    {p}
                    {cmd.trigger}
                  </span>
                  <span className="text-[var(--text-primary)]">{cmd.reply}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveCustomCmd(cmd.trigger)}
                  className="text-red-400 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAddCustomCmd} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="text"
            value={newCmdTrigger}
            onChange={(e) => setNewCmdTrigger(e.target.value)}
            placeholder="rules"
            className="sm:col-span-3 px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
            dir="ltr"
          />
          <input
            type="text"
            value={newCmdReply}
            onChange={(e) => setNewCmdReply(e.target.value)}
            placeholder={locale === 'ar' ? 'نص رد البوت التلقائي...' : 'Bot reply message...'}
            className="sm:col-span-7 px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
          />
          <button
            type="submit"
            className="sm:col-span-2 py-2 px-3 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg whitespace-nowrap cursor-pointer"
          >
            {locale === 'ar' ? 'إضافة أمر' : 'Add Cmd'}
          </button>
        </form>
      </div>
    </div>
  );
}
