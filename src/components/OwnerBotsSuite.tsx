import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Clapperboard,
  Copy,
  Download,
  ExternalLink,
  Film,
  Hash,
  Key,
  Layers,
  Palette,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  SkipForward,
  Sparkles,
  Square,
  Trash2,
  Tv,
  Volume2,
  Zap,
} from 'lucide-react';
import type {
  AutoLineStyle,
  BotGuildMetaResponse,
  BrandingGradientStyle,
  BrandingIconSet,
  BrandingTemplateId,
  CloudBot,
  DesignPackColor,
  Locale,
  MovieItem,
  SavedDiscordToken,
} from '../types/cloud';
import {
  BRANDING_ICON_CATALOG,
  BRANDING_TEMPLATES_CATALOG,
} from '../data/brandingCatalog';
import { api, getMemoryToken } from '../lib/api';

interface OwnerBotsSuiteProps {
  locale: Locale;
  ownerBots: CloudBot[];
  onBotCreated: (bot: CloudBot) => void;
  onBotUpdated: (bot: CloudBot) => void;
  onBotDeleted: (botId: string) => void;
  onNotice: (msg: string) => void;
}

type StudioTab = 'maker' | 'movie' | 'designer';
type DesignerGradientStyle = BrandingGradientStyle;

const BRANDING_TEMPLATES = BRANDING_TEMPLATES_CATALOG;
const ICON_SET_OPTIONS = BRANDING_ICON_CATALOG;

const TEMPLATE_CATEGORY_FILTERS: Array<{ id: string; labelAr: string; labelEn: string }> = [
  { id: 'all', labelAr: `الكل (${BRANDING_TEMPLATES_CATALOG.length})`, labelEn: `All (${BRANDING_TEMPLATES_CATALOG.length})` },
  { id: 'winter', labelAr: 'شتوي وكرسمس', labelEn: 'Winter & Xmas' },
  { id: 'bank', labelAr: 'بنوك وأرصدة', labelEn: 'Banks & Credit' },
  { id: 'system', labelAr: 'سيستم وبوتات', labelEn: 'System & Bots' },
  { id: 'store', labelAr: 'متاجر', labelEn: 'Stores' },
  { id: 'royal', labelAr: 'ملكي', labelEn: 'Royal' },
  { id: 'cyber', labelAr: 'سايبر', labelEn: 'Cyber' },
  { id: 'gaming', labelAr: 'ألعاب', labelEn: 'Gaming' },
  { id: 'community', labelAr: 'مجتمع', labelEn: 'Community' },
  { id: 'media', labelAr: 'سينما وميديا', labelEn: 'Media' },
  { id: 'minimal', labelAr: 'مينيمال', labelEn: 'Minimal' },
];

const AUTO_LINE_STYLES: Array<{ id: AutoLineStyle; labelAr: string; labelEn: string }> = [
  { id: 'neon', labelAr: 'نيون متوهج', labelEn: 'Neon Glow' },
  { id: 'silk', labelAr: 'حريري متدرج', labelEn: 'Silk Gradient' },
  { id: 'gold', labelAr: 'ذهبي فاخر', labelEn: 'Luxury Gold' },
  { id: 'double', labelAr: 'خط مزدوج', labelEn: 'Double Line' },
  { id: 'wave', labelAr: 'موجي حديث', labelEn: 'Modern Wave' },
];

const DESIGNER_STYLES: Array<{ id: DesignerGradientStyle; labelAr: string; labelEn: string }> = [
  { id: 'silk', labelAr: 'حريري ناعم', labelEn: 'Silk Wave' },
  { id: 'neon', labelAr: 'نيون سايبر', labelEn: 'Neon Cyber' },
  { id: 'gold-luxury', labelAr: 'ملكي ذهبي', labelEn: 'Gold Luxury' },
  { id: 'duotone', labelAr: 'ثنائي اللون', labelEn: 'Duotone' },
  { id: 'minimal', labelAr: 'بسيط نظيف', labelEn: 'Minimal' },
];

const SHORTCUT_PRESETS: Array<{ alias: string; target: string; labelAr: string }> = [
  { alias: 'come', target: 'come', labelAr: 'سحب للفويس' },
  { alias: 'c', target: 'clear 20', labelAr: 'مسح سريع' },
  { alias: 'l', target: 'lock', labelAr: 'قفل الروم' },
  { alias: 'u', target: 'unlock', labelAr: 'فتح الروم' },
  { alias: 'h', target: 'hide', labelAr: 'إخفاء الروم' },
  { alias: 'sh', target: 'show', labelAr: 'إظهار الروم' },
  { alias: 'b', target: 'ban', labelAr: 'باند سريع' },
  { alias: 'addicd', target: 'addicd', labelAr: 'إضافة عملة' },
  { alias: 'si', target: 'serverinfo', labelAr: 'بطاقة السيرفر' },
  { alias: 'gc', target: 'guildcard', labelAr: 'إحصائيات PNG' },
  { alias: 'bots', target: 'bots', labelAr: 'بطاقة البوتات' },
  { alias: 'F', target: 'movie', labelAr: 'تشغيل فلم' },
];

const MAKER_SLASH_COMMANDS = [
  '/addicd',
  '/removeicd',
  '/checkicd',
  '/come',
  '/guildcard',
  '/serverinfo',
  '/bots',
  '/userinfo',
  '/autoline',
  '/bc',
  '/obc',
  '/rolebc',
  '/gstart',
  '/gend',
  '/greroll',
  '/ban',
  '/kick',
  '/timeout',
  '/clear',
  '/lock',
  '/unlock',
  '/hide',
  '/show',
  '/embed',
  '/say',
  '/poll',
  '/antilink',
  '/antiinvite',
  '/setlog',
  '/addrole',
  '/removerole',
  '/avatar',
  '/movie',
  'F <movie>',
];

export function OwnerBotsSuite({
  locale,
  ownerBots,
  onBotCreated,
  onBotUpdated,
  onBotDeleted,
  onNotice,
}: OwnerBotsSuiteProps) {
  const isAr = locale === 'ar';
  const [studioTab, setStudioTab] = useState<StudioTab>('maker');
  const [savedBotTokens, setSavedBotTokens] = useState<SavedDiscordToken[]>([]);

  useEffect(() => {
    api
      .listSavedTokens()
      .then((res) => setSavedBotTokens(res.tokens.filter((t) => t.tokenType === 'bot')))
      .catch(() => undefined);
  }, [ownerBots.length]);

  const makerBots = useMemo(
    () => ownerBots.filter((b) => b.templateId === 'discord-maker-owner'),
    [ownerBots]
  );
  const movieBots = useMemo(
    () => ownerBots.filter((b) => b.templateId === 'discord-movie-owner'),
    [ownerBots]
  );
  const designerBots = useMemo(
    () => ownerBots.filter((b) => b.templateId === 'discord-designer-owner'),
    [ownerBots]
  );

  // Deploy modal / quick inline creator
  const [deployTemplate, setDeployTemplate] = useState<
    'discord-maker-owner' | 'discord-movie-owner' | 'discord-designer-owner' | null
  >(null);
  const [deployName, setDeployName] = useState('');
  const [deployToken, setDeployToken] = useState('');
  const [deploySavedTokenId, setDeploySavedTokenId] = useState('');
  const [deploying, setDeploying] = useState(false);

  const openQuickDeploy = (
    tpl: 'discord-maker-owner' | 'discord-movie-owner' | 'discord-designer-owner'
  ) => {
    setDeployTemplate(tpl);
    setDeployName(
      tpl === 'discord-maker-owner'
        ? 'AEGIS Owner Maker'
        : tpl === 'discord-movie-owner'
          ? 'AEGIS Cinema Bot'
          : 'AEGIS Designer Bot'
    );
    setDeployToken('');
    setDeploySavedTokenId('');
  };

  const handleQuickDeploy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deployTemplate) return;
    setDeploying(true);
    try {
      const res = await api.createBot({
        templateId: deployTemplate,
        name: deployName.trim() || 'AEGIS Owner Bot',
        token: deployToken.trim(),
        savedTokenId: deploySavedTokenId || undefined,
        prefix: '!',
        activityText: 'ايجيس Owner Suite',
      });
      onBotCreated(res.bot);
      setDeployTemplate(null);
      onNotice(
        isAr
          ? `✅ تم تشغيل البوت "${res.bot.name}" وتسجيل جميع أوامر Slash بنجاح!`
          : `✅ Bot "${res.bot.name}" deployed cleanly!`
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Deploy failed');
    } finally {
      setDeploying(false);
    }
  };

  // --- 1. MAKER + AUTO-LINE + SHORTCUTS STATE ---
  const [selectedMakerId, setSelectedMakerId] = useState(makerBots[0]?.id || '');
  const activeMaker = makerBots.find((b) => b.id === selectedMakerId) || makerBots[0] || null;
  const [makerMeta, setMakerMeta] = useState<BotGuildMetaResponse | null>(null);
  const [makerGuildId, setMakerGuildId] = useState('');
  const [autoLineEnabled, setAutoLineEnabled] = useState(true);
  const [autoLineChannels, setAutoLineChannels] = useState<string[]>([]);
  const [autoLineManualChannel, setAutoLineManualChannel] = useState('');
  const [autoLineText, setAutoLineText] = useState('━━━━━━━━━━━━━━━━━━━━━━');
  const [autoLineImage, setAutoLineImage] = useState('');
  const [autoLineStyle, setAutoLineStyle] = useState<AutoLineStyle>('neon');
  const [autoLineColorHex, setAutoLineColorHex] = useState('#38bdf8');
  const [autoLinePreviewUrl, setAutoLinePreviewUrl] = useState<string>('');
  const [autoLineCooldown, setAutoLineCooldown] = useState(4);
  const [savingAutoLine, setSavingAutoLine] = useState(false);

  const [shortcutAlias, setShortcutAlias] = useState('');
  const [shortcutTarget, setShortcutTarget] = useState('');
  const [savingShortcut, setSavingShortcut] = useState(false);

  useEffect(() => {
    if (activeMaker) {
      setSelectedMakerId(activeMaker.id);
      setAutoLineEnabled(activeMaker.autoLineConfig?.enabled ?? true);
      setAutoLineChannels(activeMaker.autoLineConfig?.channelIds || []);
      setAutoLineText(activeMaker.autoLineConfig?.lineText || '━━━━━━━━━━━━━━━━━━━━━━');
      setAutoLineImage(activeMaker.autoLineConfig?.lineImageUrl || '');
      setAutoLineStyle(activeMaker.autoLineConfig?.lineStyle || 'neon');
      setAutoLineColorHex(activeMaker.autoLineConfig?.lineColorHex || '#38bdf8');
      setAutoLineCooldown(activeMaker.autoLineConfig?.cooldownSec ?? 4);
      const gid = activeMaker.liveGuilds?.[0]?.guildId || '';
      setMakerGuildId(gid);
      if (gid) {
        api
          .getBotGuildMeta(activeMaker.id, gid)
          .then((res) => setMakerMeta(res.meta))
          .catch(() => setMakerMeta(null));
      }
    }
  }, [activeMaker?.id]);

  // Live Auto-Line PNG preview rendered from backend with auth header
  useEffect(() => {
    if (studioTab !== 'maker' || !activeMaker) return;
    let active = true;
    let objectUrl = '';
    const token = getMemoryToken();
    const qs = new URLSearchParams({
      style: autoLineStyle,
      color: autoLineColorHex,
      text: autoLineText.replace(/[━─═]+/g, '').trim().slice(0, 34),
    });
    fetch(`/api/owner/designer/autoline-preview?${qs.toString()}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then((r) => (r.ok ? r.blob() : null))
      .then((blob) => {
        if (!active || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setAutoLinePreviewUrl(objectUrl);
      })
      .catch(() => undefined);

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [studioTab, activeMaker?.id, autoLineStyle, autoLineColorHex, autoLineText]);

  const handleSaveAutoLine = async () => {
    if (!activeMaker) return;
    setSavingAutoLine(true);
    try {
      const res = await api.updateBotAutoLine(activeMaker.id, {
        enabled: autoLineEnabled,
        channelIds: autoLineChannels,
        lineText: autoLineText,
        lineImageUrl: autoLineImage.trim() || undefined,
        lineStyle: autoLineStyle,
        lineColorHex: autoLineColorHex,
        cooldownSec: autoLineCooldown,
      });
      onBotUpdated(res.bot);
      onNotice(
        isAr
          ? `✅ تم حفظ إعدادات الخط التلقائي المصوّر (${autoLineChannels.length} روم)!`
          : `✅ Saved graphical Auto-Line (${autoLineChannels.length} channels)!`
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Auto-Line save failed');
    } finally {
      setSavingAutoLine(false);
    }
  };

  const handleAddShortcut = async (aliasInput?: string, targetInput?: string) => {
    if (!activeMaker) return;
    const alias = (aliasInput ?? shortcutAlias).trim().replace(/^[!/]+/, '');
    const targetCommand = (targetInput ?? shortcutTarget).trim();
    if (!alias || !targetCommand) return;
    setSavingShortcut(true);
    try {
      const res = await api.addBotShortcut(activeMaker.id, { alias, targetCommand });
      onBotUpdated(res.bot);
      if (!aliasInput) {
        setShortcutAlias('');
        setShortcutTarget('');
      }
      onNotice(isAr ? `✅ تم إضافة الاختصار "${alias}" -> "${targetCommand}"` : `✅ Shortcut "${alias}" saved!`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Shortcut save failed');
    } finally {
      setSavingShortcut(false);
    }
  };

  const handleDeleteShortcut = async (shortcutId: string) => {
    if (!activeMaker) return;
    try {
      const res = await api.deleteBotShortcut(activeMaker.id, shortcutId);
      onBotUpdated(res.bot);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Delete shortcut failed');
    }
  };

  // --- 2. MOVIE CINEMA BOT STATE ---
  const [selectedMovieBotId, setSelectedMovieBotId] = useState(movieBots[0]?.id || '');
  const activeMovieBot = movieBots.find((b) => b.id === selectedMovieBotId) || movieBots[0] || null;
  const [movieMeta, setMovieMeta] = useState<BotGuildMetaResponse | null>(null);
  const [movieGuildId, setMovieGuildId] = useState('');
  const [movieVoiceChannelId, setMovieVoiceChannelId] = useState('');
  const [movieTextChannelId, setMovieTextChannelId] = useState('');
  const [movieQuery, setMovieQuery] = useState('');
  const [movieResults, setMovieResults] = useState<MovieItem[]>([]);
  const [searchingMovies, setSearchingMovies] = useState(false);
  const [controllingMovie, setControllingMovie] = useState(false);
  const [volumeDraft, setVolumeDraft] = useState(100);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityLinks, setActivityLinks] = useState<{ inviteUrl: string; cinemaUrl: string } | null>(null);
  const [movieVideoUseProxy, setMovieVideoUseProxy] = useState(false);
  const [movieVideoMuted, setMovieVideoMuted] = useState(false);
  const [movieVideoBuffering, setMovieVideoBuffering] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setMovieVideoUseProxy(false);
    setMovieVideoBuffering(Boolean(activeMovieBot?.movieState?.nowPlaying?.streamUrl));
  }, [activeMovieBot?.movieState?.nowPlaying?.streamUrl]);

  useEffect(() => {
    if (activeMovieBot) {
      setSelectedMovieBotId(activeMovieBot.id);
      setVolumeDraft(activeMovieBot.movieState?.volume ?? 100);
      setActivityLinks(
        activeMovieBot.movieState?.activityInviteUrl
          ? {
              inviteUrl: activeMovieBot.movieState.activityInviteUrl,
              cinemaUrl: `${window.location.origin}/?cinema=${activeMovieBot.id}`,
            }
          : null
      );
      const gid =
        activeMovieBot.movieState?.guildId || activeMovieBot.liveGuilds?.[0]?.guildId || '';
      setMovieGuildId(gid);
      if (gid) {
        api
          .getBotGuildMeta(activeMovieBot.id, gid)
          .then((res) => {
            setMovieMeta(res.meta);
            if (!movieVoiceChannelId && res.meta?.voiceChannels[0]) {
              setMovieVoiceChannelId(
                activeMovieBot.movieState?.voiceChannelId || res.meta.voiceChannels[0].id
              );
            }
            if (!movieTextChannelId && res.meta?.textChannels[0]) {
              setMovieTextChannelId(
                activeMovieBot.movieState?.textChannelId || res.meta.textChannels[0].id
              );
            }
          })
          .catch(() => setMovieMeta(null));
      }
    }
  }, [activeMovieBot?.id]);

  // Live poll Discord -> Website sync so running /movie or F <movie> in Discord opens & streams inside site immediately
  useEffect(() => {
    if (studioTab !== 'movie' || !activeMovieBot) return;
    let active = true;
    const poll = () => {
      api
        .getCinemaState(activeMovieBot.id)
        .then((c) => {
          if (!active) return;
          const prev = activeMovieBot.movieState;
          const changed =
            prev?.nowPlaying?.id !== c.nowPlaying?.id ||
            prev?.nowPlaying?.streamUrl !== c.nowPlaying?.streamUrl ||
            Boolean(prev?.isPaused) !== Boolean(c.isPaused) ||
            Boolean(prev?.isPlaying) !== Boolean(c.isPlaying) ||
            (prev?.volume ?? 100) !== c.volume ||
            (prev?.queue?.length ?? 0) !== c.queue.length ||
            prev?.activityInviteUrl !== c.activityInviteUrl;

          if (c.activityInviteUrl) {
            setActivityLinks({
              inviteUrl: c.activityInviteUrl,
              cinemaUrl: `${window.location.origin}/?cinema=${activeMovieBot.id}`,
            });
          }

          if (changed) {
            setVolumeDraft(c.volume);
            onBotUpdated({
              ...activeMovieBot,
              movieState: {
                nowPlaying: c.nowPlaying,
                queue: c.queue,
                isPlaying: c.isPlaying,
                isPaused: c.isPaused,
                volume: c.volume,
                guildId: c.guildId || activeMovieBot.movieState?.guildId,
                voiceChannelId: c.voiceChannelId || activeMovieBot.movieState?.voiceChannelId,
                textChannelId: activeMovieBot.movieState?.textChannelId,
                activityInviteUrl: c.activityInviteUrl,
                updatedAt: c.updatedAt || new Date().toISOString(),
              },
            });
          }
        })
        .catch(() => undefined);
    };
    poll();
    const timer = window.setInterval(poll, 4000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [
    studioTab,
    activeMovieBot?.id,
    activeMovieBot?.movieState?.nowPlaying?.id,
    activeMovieBot?.movieState?.nowPlaying?.streamUrl,
    activeMovieBot?.movieState?.isPaused,
    activeMovieBot?.movieState?.isPlaying,
    activeMovieBot?.movieState?.volume,
    activeMovieBot?.movieState?.queue?.length,
    activeMovieBot?.movieState?.activityInviteUrl,
  ]);

  // Reload guild voice/text channels whenever user switches target guild
  useEffect(() => {
    if (!activeMovieBot || !movieGuildId) return;
    api
      .getBotGuildMeta(activeMovieBot.id, movieGuildId)
      .then((res) => {
        setMovieMeta(res.meta);
        if (res.meta?.voiceChannels[0]) setMovieVoiceChannelId(res.meta.voiceChannels[0].id);
        if (res.meta?.textChannels[0]) setMovieTextChannelId(res.meta.textChannels[0].id);
      })
      .catch(() => setMovieMeta(null));
  }, [movieGuildId]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !activeMovieBot?.movieState) return;
    vid.volume = Math.min(1, Math.max(0, (activeMovieBot.movieState.volume ?? 100) / 100));
    vid.muted = movieVideoMuted;
    if (activeMovieBot.movieState.isPaused && !vid.paused) {
      vid.pause();
    } else if (!activeMovieBot.movieState.isPaused && vid.paused && activeMovieBot.movieState.nowPlaying) {
      void vid.play().catch(() => {
        if (!vid.muted) {
          vid.muted = true;
          setMovieVideoMuted(true);
          void vid.play().catch(() => undefined);
        }
      });
    }
  }, [
    activeMovieBot?.movieState?.nowPlaying?.id,
    activeMovieBot?.movieState?.isPaused,
    activeMovieBot?.movieState?.volume,
    movieVideoMuted,
  ]);

  const handleSearchMovies = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMovieBot || !movieQuery.trim()) return;
    setSearchingMovies(true);
    try {
      const res = await api.searchBotMovies(activeMovieBot.id, movieQuery.trim());
      setMovieResults(res.movies);
      if (res.movies.length === 0) {
        onNotice(isAr ? 'لم يتم العثور على أفلام مطابقة.' : 'No matching movies found.');
      }
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Movie search failed');
    } finally {
      setSearchingMovies(false);
    }
  };

  const handleMovieAction = async (
    action: 'play' | 'queue' | 'pause' | 'resume' | 'skip' | 'stop' | 'volume',
    extra?: { movie?: MovieItem; volume?: number }
  ) => {
    if (!activeMovieBot) return;
    setControllingMovie(true);
    try {
      const res = await api.controlBotMovies(activeMovieBot.id, {
        action,
        ...(extra?.movie ? { movie: extra.movie } : {}),
        ...(typeof extra?.volume === 'number' ? { volume: extra.volume } : {}),
        ...(movieGuildId ? { guildId: movieGuildId } : {}),
        ...(movieVoiceChannelId ? { voiceChannelId: movieVoiceChannelId } : {}),
        ...(movieTextChannelId ? { textChannelId: movieTextChannelId } : {}),
      });
      onBotUpdated(res.bot);
      if (res.activityInviteUrl && res.cinemaUrl) {
        setActivityLinks({ inviteUrl: res.activityInviteUrl, cinemaUrl: res.cinemaUrl });
      }
      if (action === 'play' && extra?.movie) {
        onNotice(
          isAr
            ? `🎬 تم تشغيل "${extra.movie.title}"${res.voiceOk ? ' + بث الصوت بالفويس' : res.voiceError ? ` (${res.voiceError})` : ''}${res.activityInviteUrl ? ' + تجهيز شاشة Watch Together!' : ' + شاشة الموقع HD'}`
            : `🎬 Playing "${extra.movie.title}"${res.voiceError ? ` (${res.voiceError})` : ''}`
        );
      }
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Movie control failed');
    } finally {
      setControllingMovie(false);
    }
  };

  const handleCreateVcActivity = async () => {
    if (!activeMovieBot) return;
    setActivityLoading(true);
    try {
      const res = await api.createMovieVcActivity(activeMovieBot.id, {
        voiceChannelId: movieVoiceChannelId || undefined,
        textChannelId: movieTextChannelId || undefined,
      });
      setActivityLinks({ inviteUrl: res.inviteUrl, cinemaUrl: res.cinemaUrl });
      onNotice(
        isAr
          ? '🎥 تم إنشاء رابط بث Watch Together داخل الروم الصوتي وإرساله في الشات!'
          : '🎥 Created Watch Together VC Activity invite!'
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to create VC Watch Together invite');
    } finally {
      setActivityLoading(false);
    }
  };

  const copyCinemaUrl = async () => {
    if (!activeMovieBot) return;
    const url = activityLinks?.cinemaUrl || `${window.location.origin}/?cinema=${activeMovieBot.id}`;
    await navigator.clipboard?.writeText(url).catch(() => undefined);
    onNotice(isAr ? '✅ تم نسخ رابط غرفة السينما التفاعلية!' : '✅ Cinema room link copied!');
  };

  // --- 3. BRANDING PACK DESIGNER STUDIO (44 TEMPLATES, 46 LOGOS, 138+ COLORS, ZERO WATERMARK) ---
  const [colors, setColors] = useState<DesignPackColor[]>([]);
  const [colorQuery, setColorQuery] = useState('');
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<string>('all');
  const [templateSearch, setTemplateSearch] = useState('');
  const [iconSearch, setIconSearch] = useState('');
  const [designerBotNameInput, setDesignerBotNameInput] = useState('AEGIS Designer Bot');
  const [designerBotTokenInput, setDesignerBotTokenInput] = useState('');
  const [designerBotSavedTokenId, setDesignerBotSavedTokenId] = useState('');
  const [savingDesignerBot, setSavingDesignerBot] = useState(false);

  const [templateId, setTemplateId] = useState<BrandingTemplateId>('aegis-crimson-winter');
  const [iconSet, setIconSet] = useState<BrandingIconSet>('snowflake');
  const [selectedColor, setSelectedColor] = useState('#b91c1c');
  const [secondaryColor, setSecondaryColor] = useState('#3b0712');
  const [accentColor, setAccentColor] = useState('#fca5a5');
  const [borderColor, setBorderColor] = useState('#fecaca');
  const [textColor, setTextColor] = useState('#ffffff');
  const [bgColor, setBgColor] = useState('#0b0608');
  const [gradientStyle, setGradientStyle] = useState<DesignerGradientStyle>('silk');
  const [serverName, setServerName] = useState('AEGIS Winter');
  const [serverType, setServerType] = useState('WINTER EDITION');
  const [arabicTag, setArabicTag] = useState('شتاء إيجيس');
  const [stripText, setStripText] = useState('Happy Winter');
  const [greetingText, setGreetingText] = useState('ايجيس');
  const [descriptionText, setDescriptionText] = useState('Crimson Christmas & Winter edition community branding kit.');
  const [generatingPack, setGeneratingPack] = useState(false);
  const [packPreview, setPackPreview] = useState<{
    color: DesignPackColor;
    sheetDataUrl: string;
    avatarDataUrl: string;
    bannerDataUrl: string;
    stripDataUrl?: string;
  } | null>(null);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [postBotId, setPostBotId] = useState('');
  const [postGuildId, setPostGuildId] = useState('');
  const [postChannelId, setPostChannelId] = useState('');
  const [postMeta, setPostMeta] = useState<BotGuildMetaResponse | null>(null);
  const [postingDiscord, setPostingDiscord] = useState(false);

  const activeDesignerBot = useMemo(
    () => designerBots.find((b) => b.id === postBotId) || designerBots[0] || null,
    [designerBots, postBotId]
  );

  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    return BRANDING_TEMPLATES.filter((tpl) => {
      if (templateCategoryFilter !== 'all' && tpl.category !== templateCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        tpl.nameAr.toLowerCase().includes(q) ||
        tpl.nameEn.toLowerCase().includes(q) ||
        tpl.defaultSub.toLowerCase().includes(q) ||
        tpl.id.toLowerCase().includes(q)
      );
    });
  }, [templateCategoryFilter, templateSearch]);

  const filteredIcons = useMemo(() => {
    const q = iconSearch.trim().toLowerCase();
    if (!q) return ICON_SET_OPTIONS;
    return ICON_SET_OPTIONS.filter(
      (ic) =>
        ic.labelAr.toLowerCase().includes(q) ||
        ic.labelEn.toLowerCase().includes(q) ||
        ic.category.toLowerCase().includes(q) ||
        ic.id.toLowerCase().includes(q)
    );
  }, [iconSearch]);

  const handleSaveDesignerBotToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawTok = designerBotTokenInput.trim();
    if (!rawTok && !designerBotSavedTokenId) {
      onNotice(isAr ? 'أدخل توكن بوت البكجات أو اختر توكناً محفوظاً.' : 'Paste a bot token or select a saved token.');
      return;
    }
    setSavingDesignerBot(true);
    try {
      if (activeDesignerBot) {
        const res = await api.updateBot(activeDesignerBot.id, {
          name: designerBotNameInput.trim() || activeDesignerBot.name,
          ...(rawTok ? { newToken: rawTok } : {}),
          ...(designerBotSavedTokenId ? { savedTokenId: designerBotSavedTokenId } : {}),
        });
        onBotUpdated(res.bot);
        setDesignerBotTokenInput('');
        setPostBotId(res.bot.id);
        onNotice(
          isAr
            ? `✅ تم ربط وتحديث توكن بوت البكجات "${res.bot.name}" وتشغيله بنجاح!`
            : `✅ Designer bot "${res.bot.name}" token updated & connected!`
        );
      } else {
        const res = await api.createBot({
          templateId: 'discord-designer-owner',
          name: designerBotNameInput.trim() || 'AEGIS Designer Bot',
          token: rawTok,
          savedTokenId: designerBotSavedTokenId || undefined,
          prefix: '!',
          activityText: 'AEGIS Branding Studio',
        });
        onBotCreated(res.bot);
        setDesignerBotTokenInput('');
        setPostBotId(res.bot.id);
        onNotice(
          isAr
            ? `✅ تم إنشاء وتشغيل بوت البكجات "${res.bot.name}" مع أوامر /designpack بنجاح!`
            : `✅ Designer bot "${res.bot.name}" created and live!`
        );
      }
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to connect designer bot token');
    } finally {
      setSavingDesignerBot(false);
    }
  };

  const selectBrandingTemplate = (tplId: BrandingTemplateId) => {
    const preset = BRANDING_TEMPLATES.find((t) => t.id === tplId) || BRANDING_TEMPLATES[0];
    const matchedColor = colors.find((c) => c.id === preset.defaultColorId);
    setTemplateId(preset.id);
    setServerName(preset.nameEn);
    setServerType(preset.defaultSub);
    setArabicTag(preset.nameAr);
    setStripText(preset.defaultStrip);
    setGreetingText(preset.defaultGreeting);
    setDescriptionText(isAr ? preset.descAr : preset.descEn);
    setIconSet(preset.defaultIcon);
    setGradientStyle(preset.defaultStyle);
    if (matchedColor) {
      setSelectedColor(matchedColor.primaryHex);
      setSecondaryColor(matchedColor.secondaryHex);
      setAccentColor(matchedColor.accentHex);
      setBorderColor(matchedColor.borderHex);
    } else {
      setSelectedColor('#dc2626');
      setSecondaryColor('#3b0712');
      setAccentColor('#fca5a5');
      setBorderColor('#fecaca');
    }
    setTextColor('#ffffff');
    setBgColor('#0b0608');
  };

  const loadDesignerPalette = useCallback(() => {
    if (colors.length > 0) return;
    api
      .getDesignerColors()
      .then((res) => setColors(res.colors))
      .catch(() => undefined);
  }, [colors.length]);

  useEffect(() => {
    if (studioTab === 'designer') {
      loadDesignerPalette();
    }
  }, [studioTab, loadDesignerPalette]);

  const runningOwnerDiscordBots = useMemo(
    () => ownerBots.filter((b) => b.platform === 'discord' && b.status === 'running'),
    [ownerBots]
  );

  useEffect(() => {
    const preferred = designerBots[0]?.id || runningOwnerDiscordBots[0]?.id || '';
    if (!postBotId && preferred) setPostBotId(preferred);
  }, [designerBots, runningOwnerDiscordBots, postBotId]);

  useEffect(() => {
    if (!postBotId) return;
    const b = ownerBots.find((x) => x.id === postBotId);
    const gid = postGuildId || b?.liveGuilds?.[0]?.guildId || '';
    if (gid && gid !== postGuildId) setPostGuildId(gid);
    if (gid) {
      api
        .getBotGuildMeta(postBotId, gid)
        .then((res) => {
          setPostMeta(res.meta);
          if (!postChannelId && res.meta?.textChannels[0]) {
            setPostChannelId(res.meta.textChannels[0].id);
          }
        })
        .catch(() => setPostMeta(null));
    }
  }, [postBotId, postGuildId]);

  const filteredColors = useMemo(() => {
    const q = colorQuery.trim().toLowerCase();
    if (!q) return colors;
    return colors.filter(
      (c) =>
        c.nameAr.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.primaryHex.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
    );
  }, [colors, colorQuery]);

  const buildDesignerPayload = () => ({
    serverName: serverName.trim() || 'Over Store',
    serverType: serverType.trim() || 'store',
    templateId,
    iconSet,
    arabicTag: arabicTag.trim() || undefined,
    stripText: stripText.trim() || undefined,
    greetingText: greetingText.trim() || undefined,
    descriptionText: descriptionText.trim() || undefined,
    color: selectedColor,
    primaryHex: /^#[0-9a-fA-F]{6}$/.test(selectedColor) ? selectedColor : undefined,
    secondaryHex: /^#[0-9a-fA-F]{6}$/.test(secondaryColor) ? secondaryColor : undefined,
    accentHex: /^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : undefined,
    borderHex: /^#[0-9a-fA-F]{6}$/.test(borderColor) ? borderColor : undefined,
    textHex: /^#[0-9a-fA-F]{6}$/.test(textColor) ? textColor : undefined,
    bgHex: /^#[0-9a-fA-F]{6}$/.test(bgColor) ? bgColor : undefined,
    gradientStyle,
  });

  const handleGeneratePack = async () => {
    setGeneratingPack(true);
    try {
      const res = await api.generateDesignerPack(buildDesignerPayload());
      setPackPreview(res);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Design generation failed');
    } finally {
      setGeneratingPack(false);
    }
  };

  const handleDownloadPackZip = async () => {
    setDownloadingZip(true);
    try {
      const blob = await api.downloadDesignerZip(buildDesignerPayload());
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(serverName || 'server').toLowerCase().replace(/[^a-z0-9-_]+/g, '-')}-branding-pack.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      onNotice(isAr ? '✅ تم تحميل ملف ZIP للبكج الكامل بدون أي حقوق.' : '✅ Branding pack ZIP downloaded.');
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'ZIP download failed');
    } finally {
      setDownloadingZip(false);
    }
  };

  const handlePostDesignerToDiscord = async () => {
    if (!postBotId || !postChannelId) {
      onNotice(isAr ? 'اختر البوت والروم المستهدف أولاً.' : 'Select bot & channel first.');
      return;
    }
    setPostingDiscord(true);
    try {
      await api.postDesignerToDiscord({
        botId: postBotId,
        channelId: postChannelId,
        ...buildDesignerPayload(),
      });
      onNotice(isAr ? '✅ تم إرسال البكج والمنشن والصور إلى روم الدسكورد بنجاح!' : '✅ Posted pack to Discord!');
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to post to Discord');
    } finally {
      setPostingDiscord(false);
    }
  };

  return (
    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>
              {isAr
                ? 'ترسانة الأونر الحصرية (ميكر 295+ أمر + بث أفلام دسكورد)'
                : 'Owner Exclusive Bot Suite (295+ Cmds Maker + Movies)'}
            </span>
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {isAr
              ? 'بوتات خاصة بحساب الأونر فقط — لا تظهر في صانع البوتات العام وتعمل على السيرفر باستمرار مع خط تلقائي مصوّر واختصارات سريعة.'
              : 'Strictly owner-only bots running 24/7 with full slash command suites.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
          {(
            [
              { id: 'maker' as const, labelAr: 'الميكر والخط والاختصارات', labelEn: 'Owner Maker', icon: Bot },
              { id: 'movie' as const, labelAr: 'بث الأفلام (F)', labelEn: 'Movie Bot', icon: Film },
            ] as const
          ).map((tItem) => {
            const Icon = tItem.icon;
            return (
              <button
                key={tItem.id}
                type="button"
                onClick={() => setStudioTab(tItem.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  studioTab === tItem.id
                    ? 'bg-[var(--brand-accent)] text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{isAr ? tItem.labelAr : tItem.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline Quick Bot Deploy Modal */}
      {deployTemplate && (
        <form
          onSubmit={handleQuickDeploy}
          className="p-4 rounded-xl border border-[var(--brand-accent)]/50 bg-[var(--bg-soft)] space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {isAr ? `تفعيل بوت أونر جديد (${deployTemplate})` : `Deploy ${deployTemplate}`}
            </span>
            <button
              type="button"
              onClick={() => setDeployTemplate(null)}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <input
              type="text"
              required
              value={deployName}
              onChange={(e) => setDeployName(e.target.value)}
              placeholder={isAr ? 'اسم البوت' : 'Bot name'}
              className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            />
            <select
              value={deploySavedTokenId}
              onChange={(e) => setDeploySavedTokenId(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            >
              <option value="">{isAr ? '-- اختيار توكن محفوظ --' : '-- Saved Bot Token --'}</option>
              {savedBotTokens.map((tok) => (
                <option key={tok.id} value={tok.id}>
                  {tok.label} (@{tok.username})
                </option>
              ))}
            </select>
            <input
              type="password"
              value={deployToken}
              onChange={(e) => setDeployToken(e.target.value)}
              placeholder={isAr ? 'أو الصق توكن البوت هنا' : 'Or paste bot token'}
              className="px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              dir="ltr"
            />
          </div>
          <button
            type="submit"
            disabled={deploying}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
          >
            {deploying ? '...' : isAr ? 'تشغيل وتسجيل أوامر Slash فوراً' : 'Launch & Sync Slash Commands'}
          </button>
        </form>
      )}

      {/* TAB 1: OWNER MAKER + AUTO-LINE */}
      {studioTab === 'maker' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {makerBots.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedMakerId(b.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                    activeMaker?.id === b.id
                      ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--text-primary)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)]'
                  }`}
                >
                  {b.name} ({b.status})
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => openQuickDeploy('discord-maker-owner')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'إنشاء بوت ميكر أونر جديد' : 'New Owner Maker Bot'}</span>
            </button>
          </div>

          {activeMaker ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">
                      {activeMaker.name} · {activeMaker.liveGuilds?.length ?? activeMaker.guildsCount}{' '}
                      {isAr ? 'سيرفر' : 'guilds'}
                    </div>
                    <div className="text-xs font-mono text-[var(--text-muted)]">
                      {activeMaker.botUsername ? `@${activeMaker.botUsername}` : activeMaker.templateId} ·{' '}
                      {activeMaker.pingMs} ms
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void api
                          .powerBot(activeMaker.id, 'sync-commands')
                          .then((r) => {
                            onBotUpdated(r.bot);
                            onNotice(isAr ? '✅ تم تحديث ومزامنة أوامر / بنجاح.' : '✅ Slash synced.');
                          })
                          .catch((e) => onNotice(e.message))
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>{isAr ? 'تحديث أوامر /' : 'Sync /'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onBotDeleted(activeMaker.id)}
                      className="p-1.5 text-red-400 hover:bg-red-500/10 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Auto-Line Configuration (Graphical PNG Divider) */}
                <div className="pt-3 border-t border-[var(--border-hairline)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
                      <span>
                        {isAr
                          ? 'إعدادات الخط التلقائي المصوّر (Auto-Line PNG) — يرسل صورة خط تلقائياً عند كل رسالة'
                          : 'Graphical Auto-Line PNG Channels'}
                      </span>
                    </span>
                    <label className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoLineEnabled}
                        onChange={(e) => setAutoLineEnabled(e.target.checked)}
                      />
                      <span>{isAr ? 'تفعيل الخط التلقائي' : 'Enabled'}</span>
                    </label>
                  </div>

                  {/* Style Selector + Line Color + Live PNG Preview */}
                  <div className="space-y-2 p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {AUTO_LINE_STYLES.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setAutoLineStyle(st.id)}
                            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border cursor-pointer transition-colors ${
                              autoLineStyle === st.id
                                ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--text-primary)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)]'
                            }`}
                          >
                            {isAr ? st.labelAr : st.labelEn}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[var(--text-muted)]">{isAr ? 'لون الخط:' : 'Color:'}</span>
                        <input
                          type="color"
                          value={/^#[0-9a-fA-F]{6}$/.test(autoLineColorHex) ? autoLineColorHex : '#38bdf8'}
                          onChange={(e) => setAutoLineColorHex(e.target.value)}
                          className="w-8 h-7 rounded border border-[var(--border-hairline)] cursor-pointer bg-transparent"
                        />
                        <span className="text-[11px] font-mono text-[var(--text-muted)]" dir="ltr">
                          {autoLineColorHex}
                        </span>
                      </div>
                    </div>

                    {autoLinePreviewUrl && (
                      <div className="pt-1">
                        <img
                          src={autoLinePreviewUrl}
                          alt="Auto-Line PNG Preview"
                          className="w-full h-11 object-contain rounded-lg bg-[#0b1220] border border-[var(--border-hairline)]"
                        />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={autoLineText}
                      onChange={(e) => setAutoLineText(e.target.value)}
                      placeholder={isAr ? 'نص وسط الخط (مثال: AEGIS Store) أو اتركه فاصلاً' : 'Center text or divider'}
                      className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    />
                    <input
                      type="url"
                      value={autoLineImage}
                      onChange={(e) => setAutoLineImage(e.target.value)}
                      placeholder={isAr ? 'رابط صورة خط خارجي (اختياري HTTPS)' : 'Custom line image URL (optional)'}
                      className="px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      dir="ltr"
                    />
                    <input
                      type="number"
                      min={2}
                      max={120}
                      value={autoLineCooldown}
                      onChange={(e) => setAutoLineCooldown(Number(e.target.value) || 4)}
                      placeholder="Cooldown sec"
                      className="px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    />
                  </div>

                  {/* Quick Channel Selector + Manual Channel ID */}
                  <div className="flex flex-wrap items-center gap-2">
                    {makerMeta && makerMeta.textChannels.length > 0 && (
                      <select
                        value=""
                        onChange={(e) => {
                          const cid = e.target.value;
                          if (cid && !autoLineChannels.includes(cid)) {
                            setAutoLineChannels((prev) => [...prev, cid]);
                          }
                        }}
                        className="px-3 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      >
                        <option value="">{isAr ? '+ إضافة روم من السيرفر...' : '+ Add Guild Channel...'}</option>
                        {makerMeta.textChannels.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            #{ch.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <input
                      type="text"
                      value={autoLineManualChannel}
                      onChange={(e) => setAutoLineManualChannel(e.target.value)}
                      placeholder={isAr ? 'أو أضف Channel ID...' : 'Or Channel ID...'}
                      className="px-3 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const cid = autoLineManualChannel.trim();
                        if (/^\d{15,22}$/.test(cid) && !autoLineChannels.includes(cid)) {
                          setAutoLineChannels((prev) => [...prev, cid]);
                          setAutoLineManualChannel('');
                        }
                      }}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
                    >
                      {isAr ? 'إضافة روم' : 'Add'}
                    </button>
                    <button
                      type="button"
                      disabled={savingAutoLine}
                      onClick={() => void handleSaveAutoLine()}
                      className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      {savingAutoLine ? '...' : isAr ? 'حفظ الخط التلقائي' : 'Save Auto-Line'}
                    </button>
                  </div>

                  {autoLineChannels.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {autoLineChannels.map((cid) => {
                        const name = makerMeta?.textChannels.find((c) => c.id === cid)?.name;
                        return (
                          <button
                            key={cid}
                            type="button"
                            onClick={() =>
                              setAutoLineChannels((prev) => prev.filter((x) => x !== cid))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono rounded-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-red-400 cursor-pointer"
                          >
                            <Hash className="w-3 h-3 text-[var(--brand-accent)]" />
                            <span>{name ? `#${name}` : cid}</span>
                            <span className="text-red-400">×</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Command Shortcuts Studio */}
                <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        {isAr
                          ? 'مكان اختصارات الأوامر السريعة (تعمل مباشرة بدون برفكس مثل come · c · l · u · h · F)'
                          : 'Fast Command Shortcuts Studio'}
                      </span>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {SHORTCUT_PRESETS.map((p) => (
                      <button
                        key={p.alias}
                        type="button"
                        disabled={savingShortcut}
                        onClick={() => void handleAddShortcut(p.alias, p.target)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--brand-accent)] cursor-pointer"
                      >
                        <span className="font-mono font-bold text-[var(--brand-accent)]">{p.alias}</span>
                        <span className="text-[var(--text-muted)]">→ {p.labelAr}</span>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={shortcutAlias}
                      onChange={(e) => setShortcutAlias(e.target.value)}
                      placeholder={isAr ? 'الاختصار (مثال: تعال أو cc)' : 'Alias (e.g. cc)'}
                      className="px-3 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    />
                    <input
                      type="text"
                      value={shortcutTarget}
                      onChange={(e) => setShortcutTarget(e.target.value)}
                      placeholder={isAr ? 'الأمر الأصلي (مثال: come أو clear 30)' : 'Target (e.g. clear 30)'}
                      className="px-3 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      disabled={savingShortcut || !shortcutAlias.trim() || !shortcutTarget.trim()}
                      onClick={() => void handleAddShortcut()}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      {savingShortcut ? '...' : isAr ? '+ حفظ الاختصار' : '+ Add Shortcut'}
                    </button>
                  </div>

                  {(activeMaker.commandShortcuts || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(activeMaker.commandShortcuts || []).map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => void handleDeleteShortcut(sc.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono rounded-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-red-400 cursor-pointer"
                        >
                          <span className="text-amber-300 font-bold">{sc.alias}</span>
                          <span className="text-[var(--text-muted)]">→ {sc.targetCommand}</span>
                          <span className="text-red-400">×</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Supported Slash Commands */}
                <div className="pt-3 border-t border-[var(--border-hairline)] space-y-1.5">
                  <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {isAr
                      ? 'أكثر من 295+ أمر سلاش وبرفكس فعّال (إضافة عملة AGC، إحصائيات السيرفر PNG، سحب الأعضاء come، برودكاست، جيف أواي، حماية، خط تلقائي):'
                      : '295+ Active Slash & Fast Commands:'}
                  </div>
                  <div className="text-xs font-mono text-[var(--text-primary)] leading-relaxed" dir="ltr">
                    {MAKER_SLASH_COMMANDS.join(' · ')}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-center text-xs text-[var(--text-muted)]">
              {isAr
                ? 'لم تنشئ بوت الميكر الشامل للأونر بعد — اضغط "إنشاء بوت ميكر أونر جديد" بالأعلى.'
                : 'Deploy your Owner Maker Bot above to manage Auto-Line and slash commands.'}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MOVIE CINEMA STREAM BOT */}
      {studioTab === 'movie' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {movieBots.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedMovieBotId(b.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                    activeMovieBot?.id === b.id
                      ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--text-primary)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)]'
                  }`}
                >
                  {b.name} ({b.status})
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => openQuickDeploy('discord-movie-owner')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'إنشاء بوت بث أفلام جديد' : 'New Movie Bot'}</span>
            </button>
          </div>

          {activeMovieBot ? (
            <div className="space-y-4">
              {/* Target Channels & Search + VC Watch Together + F Trigger */}
              <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs">
                  <div className="space-y-1">
                    <div className="text-[var(--text-primary)] font-semibold">
                      {isAr
                        ? 'اختصار التشغيل السريع داخل الشات: اكتب F اسم_الفلم (أو /movie) وسيربط الصوت بالفويس + يظهر زر Watch Together (موقعنا بالفويس)!'
                        : 'Fast trigger in Discord chat: type F <movie> or /movie to stream VC audio + Watch Together button!'}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {(() => {
                        const rawHost = typeof window !== 'undefined' ? window.location.host : 'ais-pre-vlfrxdyxnnwsqbykbjqou7-839484723719.europe-west2.run.app';
                        const publicHost = rawHost.replace(/^ais-dev-/i, 'ais-pre-');
                        return isAr
                          ? `لفتح موقعنا مباشرة داخل فويس دسكورد عند ضغط Watch Together: فعّل Activities لبوتك (${activeMovieBot.botId || 'App ID'}) في Discord Developer Portal واربط URL Mapping المسار (/) بـ ${publicHost}.`
                          : `To launch this site inside Discord VC via Watch Together: enable Activities for App ID ${activeMovieBot.botId || ''} and map (/) -> ${publicHost}.`;
                      })()}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={activityLoading || !movieVoiceChannelId}
                      onClick={() => void handleCreateVcActivity()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-[#5865F2] hover:bg-[#4752c4] rounded-md cursor-pointer disabled:opacity-50"
                    >
                      <Tv className="w-3 h-3" />
                      <span>
                        {activityLoading
                          ? '...'
                          : isAr
                            ? 'فتح Watch Together في الفويس'
                            : 'Launch VC Watch Together'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyCinemaUrl()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{isAr ? 'نسخ رابط السينما' : 'Copy Cinema Link'}</span>
                    </button>
                  </div>
                </div>

                {activityLinks && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs">
                    <span className="text-emerald-300 font-semibold">
                      {isAr
                        ? '✅ رابط Watch Together جاهز داخل الروم الصوتي:'
                        : '✅ Watch Together VC Invite Ready:'}
                    </span>
                    <div className="flex items-center gap-2">
                      <a
                        href={activityLinks.inviteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold"
                      >
                        <span>{isAr ? 'دخول البث الآن' : 'Open Activity'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <a
                        href={activityLinks.cinemaUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      >
                        <span>{isAr ? 'غرفة السينما' : 'Cinema Room'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <select
                    value={movieGuildId}
                    onChange={(e) => setMovieGuildId(e.target.value)}
                    className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  >
                    <option value="">{isAr ? 'اختر السيرفر...' : 'Select guild...'}</option>
                    {(activeMovieBot.liveGuilds || []).map((g) => (
                      <option key={g.guildId} value={g.guildId}>
                        {g.guildName}
                      </option>
                    ))}
                  </select>
                  <select
                    value={movieVoiceChannelId}
                    onChange={(e) => setMovieVoiceChannelId(e.target.value)}
                    className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  >
                    <option value="">{isAr ? 'اختر الروم الصوتي (VC)...' : 'Select Voice Channel...'}</option>
                    {(movieMeta?.voiceChannels || []).map((vc) => (
                      <option key={vc.id} value={vc.id}>
                        🔊 {vc.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={movieTextChannelId}
                    onChange={(e) => setMovieTextChannelId(e.target.value)}
                    className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  >
                    <option value="">{isAr ? 'اختر روم إعلان الفلم...' : 'Select Text Channel...'}</option>
                    {(movieMeta?.textChannels || []).map((tc) => (
                      <option key={tc.id} value={tc.id}>
                        #{tc.name}
                      </option>
                    ))}
                  </select>
                </div>

                <form onSubmit={handleSearchMovies} className="flex gap-2">
                  <input
                    type="text"
                    value={movieQuery}
                    onChange={(e) => setMovieQuery(e.target.value)}
                    placeholder={
                      isAr
                        ? 'ابحث عن اسم فلم (أو الصق رابط MP4 مباشر)... مثال: Inception, Batman, Dune'
                        : 'Search movie title or direct MP4 URL...'
                    }
                    className="flex-1 px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  />
                  <button
                    type="submit"
                    disabled={searchingMovies}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{searchingMovies ? '...' : isAr ? 'بحث' : 'Search'}</span>
                  </button>
                </form>
              </div>

              {/* Active Movie Video Player + Volume + Queue */}
              {activeMovieBot.movieState?.nowPlaying && (
                <div className="p-4 rounded-xl border border-[var(--brand-accent)]/40 bg-[var(--bg-soft)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Clapperboard className="w-4 h-4 text-rose-400" />
                      <span className="text-sm font-bold text-[var(--text-primary)]">
                        {activeMovieBot.movieState.nowPlaying.title}
                        {activeMovieBot.movieState.nowPlaying.year
                          ? ` (${activeMovieBot.movieState.nowPlaying.year})`
                          : ''}
                      </span>
                    </div>
                    <span className="text-xs font-mono text-[var(--text-muted)]">
                      {activeMovieBot.movieState.isPaused ? 'PAUSED' : 'NOW PLAYING'} ·{' '}
                      {activeMovieBot.movieState.volume}%
                    </span>
                  </div>

                  <div className="relative">
                    <video
                      ref={videoRef}
                      key={`${activeMovieBot.movieState.nowPlaying.streamUrl}-${movieVideoUseProxy ? 'px' : 'dir'}`}
                      src={
                        movieVideoUseProxy
                          ? api.getProxiedMovieUrl(activeMovieBot.movieState.nowPlaying.streamUrl)
                          : activeMovieBot.movieState.nowPlaying.streamUrl
                      }
                      poster={activeMovieBot.movieState.nowPlaying.posterUrl}
                      controls
                      preload="auto"
                      muted={movieVideoMuted}
                      autoPlay={!activeMovieBot.movieState.isPaused}
                      playsInline
                      onLoadStart={() => setMovieVideoBuffering(true)}
                      onWaiting={() => setMovieVideoBuffering(true)}
                      onCanPlay={() => setMovieVideoBuffering(false)}
                      onPlaying={() => setMovieVideoBuffering(false)}
                      onError={() => {
                        if (!movieVideoUseProxy) {
                          setMovieVideoUseProxy(true);
                        } else {
                          setMovieVideoBuffering(false);
                        }
                      }}
                      className="w-full max-h-[380px] rounded-xl bg-black border border-[var(--border-hairline)]"
                    />
                    {movieVideoBuffering && (
                      <div className="pointer-events-none absolute top-3 start-3 px-2.5 py-1 rounded-md bg-black/75 border border-white/15 text-[11px] text-white flex items-center gap-1.5">
                        <RefreshCw className="w-3 h-3 animate-spin text-[var(--brand-accent)]" />
                        <span>{isAr ? 'جاري تحميل البث...' : 'Buffering stream...'}</span>
                      </div>
                    )}
                  </div>
                  {movieVideoMuted && (
                    <button
                      type="button"
                      onClick={() => {
                        setMovieVideoMuted(false);
                        if (videoRef.current) {
                          videoRef.current.muted = false;
                          void videoRef.current.play().catch(() => undefined);
                        }
                      }}
                      className="w-full py-2 px-3 rounded-lg bg-amber-500/15 border border-amber-400/40 text-xs font-bold text-amber-200 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>
                        {isAr
                          ? 'اضغط هنا لتشغيل صوت الفلم'
                          : 'Tap here to unmute movie audio'}
                      </span>
                    </button>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={controllingMovie}
                        onClick={() =>
                          void handleMovieAction(
                            activeMovieBot.movieState?.isPaused ? 'resume' : 'pause'
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
                      >
                        {activeMovieBot.movieState.isPaused ? (
                          <Play className="w-3.5 h-3.5" />
                        ) : (
                          <Pause className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {activeMovieBot.movieState.isPaused
                            ? isAr
                              ? 'استئناف'
                              : 'Resume'
                            : isAr
                              ? 'إيقاف مؤقت'
                              : 'Pause'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={controllingMovie}
                        onClick={() => void handleMovieAction('skip')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
                      >
                        <SkipForward className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تخطي' : 'Skip'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={controllingMovie}
                        onClick={() => void handleMovieAction('stop')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 cursor-pointer"
                      >
                        <Square className="w-3.5 h-3.5" />
                        <span>{isAr ? 'إيقاف' : 'Stop'}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-[var(--brand-accent)]" />
                      <input
                        type="range"
                        min={0}
                        max={200}
                        step={5}
                        value={volumeDraft}
                        onChange={(e) => setVolumeDraft(Number(e.target.value))}
                        onMouseUp={() => void handleMovieAction('volume', { volume: volumeDraft })}
                        onTouchEnd={() => void handleMovieAction('volume', { volume: volumeDraft })}
                        className="w-32"
                      />
                      <span className="text-xs font-mono tabular-nums w-12 text-end">
                        {volumeDraft}%
                      </span>
                    </div>
                  </div>

                  {activeMovieBot.movieState.queue.length > 0 && (
                    <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1">
                      <div className="text-[11px] font-bold text-[var(--text-muted)]">
                        {isAr
                          ? `قائمة الانتظار (${activeMovieBot.movieState.queue.length})`
                          : `Up Next (${activeMovieBot.movieState.queue.length})`}
                      </div>
                      {activeMovieBot.movieState.queue.map((qm, i) => (
                        <div key={`${qm.id}-${i}`} className="text-xs text-[var(--text-primary)]">
                          {i + 1}. {qm.title} {qm.year ? `(${qm.year})` : ''}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Search Results */}
              {movieResults.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {movieResults.map((mov) => (
                    <div
                      key={mov.id}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] p-3.5 flex gap-3"
                    >
                      {mov.posterUrl && (
                        <img
                          src={mov.posterUrl}
                          alt={mov.title}
                          referrerPolicy="no-referrer"
                          className="w-16 h-24 rounded-lg object-cover shrink-0 border border-[var(--border-hairline)]"
                        />
                      )}
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                            {mov.title}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {mov.year || ''} {mov.genre ? `· ${mov.genre}` : ''}
                          </div>
                          {mov.synopsis && (
                            <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 mt-1">
                              {mov.synopsis}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={controllingMovie}
                            onClick={() => void handleMovieAction('play', { movie: mov })}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            <span>{isAr ? 'تشغيل وبث' : 'Watch'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={controllingMovie}
                            onClick={() => void handleMovieAction('queue', { movie: mov })}
                            className="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
                          >
                            {isAr ? '+ قائمة' : '+ Queue'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="p-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-center text-xs text-[var(--text-muted)]">
              {isAr
                ? 'أنشئ بوت بث الأفلام أولاً لتشغيل أمر /movie في سيرفرك ومشاهدة الأفلام هنا.'
                : 'Deploy your Owner Movie Bot above to use /movie and watch streams live.'}
            </div>
          )}
        </div>
      )}

      {/* Package creation moved exclusively to Design Services -> إنشاء بكج */}
      {studioTab === 'designer' && (
        <div className="p-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-center text-xs text-[var(--text-muted)] space-y-2">
          <div className="font-bold text-[var(--text-primary)]">
            {isAr ? 'تم نقل إنشاء البكجات إلى خدمات التصميم' : 'Package creation moved to Design Services'}
          </div>
          <p>
            {isAr
              ? 'جميع أدوات إنشاء البكجات متاحة الآن داخل قسم خدمات التصميم ← إنشاء بكج بدون أي بوت.'
              : 'All package creation tools are now available exclusively under Design Services → Create Package.'}
          </p>
        </div>
      )}
    </div>
  );
}
