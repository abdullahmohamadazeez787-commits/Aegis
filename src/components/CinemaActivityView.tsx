import { useCallback, useEffect, useRef, useState } from 'react';
import { DiscordSDK } from '@discord/embedded-app-sdk';
import {
  AlertTriangle,
  Clapperboard,
  ExternalLink,
  Film,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  SkipForward,
  Square,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Locale, MovieItem } from '../types/cloud';

export interface CinemaRoomPayload {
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
  voiceConnected?: boolean;
  connectionMode?: string;
  activityInviteUrl?: string;
  activityMode?: 'custom_site' | 'youtube_fallback';
  updatedAt?: string;
}

function getProxiedMovieUrl(streamUrl: string): string {
  return `/api/movies/stream?url=${encodeURIComponent(streamUrl)}`;
}

function getProxiedPosterUrl(posterUrl: string): string {
  return `/api/cinema/poster?url=${encodeURIComponent(posterUrl)}`;
}

export function CinemaActivityView() {
  const [locale, setLocale] = useState<Locale>(() => {
    try {
      return localStorage.getItem('iraq_cloud_locale') === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });

  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const [cinemaBotId, setCinemaBotId] = useState<string | null>(() => {
    const c = searchParams?.get('cinema');
    return c ? c.trim() : null;
  });
  const discordFrameId = searchParams?.get('frame_id')?.trim() || null;
  const isDiscordActivity = Boolean(
    discordFrameId || (typeof window !== 'undefined' && window.location.hostname.endsWith('.discordsays.com'))
  );

  const [discordGuildId, setDiscordGuildId] = useState<string | null>(() => {
    const g = searchParams?.get('guild_id');
    return g ? g.trim() : null;
  });
  const [discordChannelId, setDiscordChannelId] = useState<string | null>(() => {
    const ch = searchParams?.get('channel_id');
    return ch ? ch.trim() : null;
  });

  const [cinemaData, setCinemaData] = useState<CinemaRoomPayload | null>(null);
  const [cinemaLoading, setCinemaLoading] = useState(true);
  const [cinemaVideoFallbackProxy, setCinemaVideoFallbackProxy] = useState(false);
  const [cinemaVideoBuffering, setCinemaVideoBuffering] = useState(false);
  const [cinemaVideoError, setCinemaVideoError] = useState<string | null>(null);
  const [cinemaMuted, setCinemaMuted] = useState(false);
  const [cinemaSearchQuery, setCinemaSearchQuery] = useState('');
  const [cinemaSearchResults, setCinemaSearchResults] = useState<MovieItem[]>([]);
  const [cinemaSearching, setCinemaSearching] = useState(false);
  const [cinemaControlling, setCinemaControlling] = useState(false);
  const [discordSdkReady, setDiscordSdkReady] = useState(false);

  const discordSdkInitRef = useRef<string | null>(null);
  const cinemaVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);

  // Call DiscordSDK.ready() immediately so Discord dismisses its Activity loading spinner fast
  useEffect(() => {
    if (!isDiscordActivity) return;
    const params = new URLSearchParams(window.location.search);
    const paramAppId = (params.get('application_id') || params.get('client_id') || '').trim();
    const hostAppId = window.location.hostname.endsWith('.discordsays.com')
      ? window.location.hostname.split('.')[0]
      : '';
    const clientId =
      (/^\d{15,22}$/.test(paramAppId) && paramAppId) ||
      (/^\d{15,22}$/.test(hostAppId) && hostAppId) ||
      (cinemaData?.clientId || '').trim();

    if (!/^\d{15,22}$/.test(clientId)) return;
    if (discordSdkInitRef.current === clientId) return;
    discordSdkInitRef.current = clientId;

    let cancelled = false;
    try {
      const sdk = new DiscordSDK(clientId);
      sdk
        .ready()
        .then(() => {
          if (cancelled) return;
          setDiscordSdkReady(true);
          if (sdk.guildId) setDiscordGuildId(sdk.guildId);
          if (sdk.channelId) setDiscordChannelId(sdk.channelId);
        })
        .catch(() => {
          // Ignore outside genuine Discord client frame
        });
    } catch {
      // Safe fallback
    }
    return () => {
      cancelled = true;
    };
  }, [isDiscordActivity, cinemaData?.clientId]);

  useEffect(() => {
    setCinemaVideoFallbackProxy(false);
    setCinemaVideoError(null);
    setCinemaVideoBuffering(Boolean(cinemaData?.nowPlaying?.streamUrl));
  }, [cinemaData?.nowPlaying?.streamUrl]);

  const fetchCinemaState = useCallback(async () => {
    const q = new URLSearchParams();
    if (cinemaBotId) q.set('botId', cinemaBotId);
    if (discordGuildId) q.set('guildId', discordGuildId);
    if (discordChannelId) q.set('channelId', discordChannelId);

    const res = await fetch(`/api/cinema/resolve?${q.toString()}`, { credentials: 'include' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const payload = (await res.json()) as CinemaRoomPayload;
    setCinemaData(payload);
  }, [cinemaBotId, discordGuildId, discordChannelId]);

  useEffect(() => {
    let active = true;
    let firstFetch = true;
    const run = () => {
      if (firstFetch) setCinemaLoading(true);
      fetchCinemaState()
        .catch(() => {
          if (active && firstFetch) setCinemaData(null);
        })
        .finally(() => {
          firstFetch = false;
          if (active) setCinemaLoading(false);
        });
    };
    run();
    const timer = window.setInterval(run, 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [fetchCinemaState]);

  const cinemaSearchQueryRef = useRef(cinemaSearchQuery);
  cinemaSearchQueryRef.current = cinemaSearchQuery;

  const handleCinemaSearch = useCallback(async (queryOverride?: string) => {
    const q = (queryOverride ?? cinemaSearchQueryRef.current).trim() || 'أفلام كاملة';
    setCinemaSearching(true);
    try {
      const res = await fetch(`/api/cinema/search?q=${encodeURIComponent(q)}`, { credentials: 'include' });
      if (res.ok) {
        const data = (await res.json()) as { movies?: MovieItem[] };
        setCinemaSearchResults(data.movies || []);
      }
    } catch {
      // ignore transient error
    } finally {
      setCinemaSearching(false);
    }
  }, []);

  useEffect(() => {
    void handleCinemaSearch('أفلام كاملة');
  }, [handleCinemaSearch]);

  useEffect(() => {
    const vid = cinemaVideoRef.current;
    if (!vid || !cinemaData?.nowPlaying) return;
    vid.volume = Math.min(1, Math.max(0, (cinemaData.volume ?? 100) / 100));
    vid.muted = cinemaMuted;
    if (cinemaData.isPaused && !vid.paused) {
      vid.pause();
    } else if (!cinemaData.isPaused && vid.paused) {
      void vid.play().catch(() => {
        if (!vid.muted) {
          vid.muted = true;
          setCinemaMuted(true);
          void vid.play().catch(() => undefined);
        }
      });
    }
  }, [cinemaData?.nowPlaying?.id, cinemaData?.isPaused, cinemaData?.volume, cinemaMuted]);

  const handleCinemaControl = async (
    action: 'play' | 'queue' | 'pause' | 'resume' | 'skip' | 'stop' | 'volume',
    extra?: { movie?: MovieItem; volume?: number }
  ) => {
    const targetBotId = cinemaData?.botId || cinemaBotId || 'default-cinema';
    setCinemaControlling(true);
    setCinemaVideoError(null);
    try {
      const res = await fetch('/api/cinema/control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          botId: targetBotId,
          guildId: discordGuildId || cinemaData?.guildId || undefined,
          action,
          movie: extra?.movie,
          volume: extra?.volume,
          requestedBy: isDiscordActivity ? 'VC Member' : 'Web Viewer',
        }),
      });
      if (res.ok) {
        const updated = (await res.json()) as CinemaRoomPayload;
        setCinemaData(updated);
      }
    } catch {
      // ignore control error
    } finally {
      setCinemaControlling(false);
    }
  };

  const handleSwitchWorkingMovie = () => {
    const curUrl = cinemaData?.nowPlaying?.streamUrl;
    const alt = cinemaSearchResults.find((m) => m.streamUrl !== curUrl) || cinemaSearchResults[0];
    if (alt) {
      void handleCinemaControl('play', { movie: alt });
    }
  };

  const activeBotIsSandbox =
    cinemaData && cinemaData.botId !== 'default-cinema' && cinemaData.connectionMode === 'sandbox';

  return (
    <div className="min-h-screen bg-[#07090f] text-slate-100">
      <main className={`mx-auto w-full ${isDiscordActivity ? 'max-w-[1180px] px-3 py-3' : 'max-w-[1060px] px-4 py-6'} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
              <Clapperboard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <span>{cinemaData?.botName || 'ايجيس Cinema Room'}</span>
                {isDiscordActivity && (
                  <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-[#5865F2]/25 text-[#a5b0ff] border border-[#5865F2]/40">
                    {discordSdkReady ? 'DISCORD VC LIVE' : 'VC ACTIVITY'}
                  </span>
                )}
              </h1>
              <p className="text-xs text-slate-400">
                {locale === 'ar'
                  ? 'غرفة مشاهدة الأفلام المتزامنة داخل الفويس والموقع — اختر أي فلم أدناه للمشاهدة الفورية'
                  : 'Live synced Cinema Watch Room — pick or search any movie below to watch together'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = locale === 'ar' ? 'en' : 'ar';
                setLocale(next);
                try {
                  localStorage.setItem('iraq_cloud_locale', next);
                } catch {
                  // ignore
                }
              }}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-white/15 bg-white/5 text-slate-200 cursor-pointer"
            >
              {locale === 'ar' ? 'EN' : 'عربي'}
            </button>

            {cinemaData?.nowPlaying && (
              <button
                type="button"
                onClick={() => setCinemaMuted((m) => !m)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-white/15 bg-white/5 text-slate-100 cursor-pointer"
              >
                {cinemaMuted ? <VolumeX className="w-3.5 h-3.5 text-amber-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                <span>{cinemaMuted ? (locale === 'ar' ? 'تشغيل الصوت' : 'Unmute') : (locale === 'ar' ? 'كتم محلي' : 'Mute')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void fetchCinemaState()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-white/15 bg-white/5 text-slate-100 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${cinemaLoading ? 'animate-spin' : ''}`} />
              <span>{locale === 'ar' ? 'تحديث البث' : 'Refresh'}</span>
            </button>

            {!isDiscordActivity && (
              <button
                type="button"
                onClick={() => {
                  if (cinemaBotId) setCinemaBotId(null);
                  const p = new URLSearchParams(window.location.search);
                  p.delete('cinema');
                  window.location.href = `${window.location.pathname}${p.toString() ? `?${p.toString()}` : ''}`;
                }}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
              >
                {locale === 'ar' ? 'العودة للمنصة' : 'Back to ايجيس'}
              </button>
            )}
          </div>
        </div>

        {activeBotIsSandbox && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              {locale === 'ar'
                ? 'ملاحظة: بوت الأفلام يعمل حالياً بدون توكن دسكورد متصل (Sandbox). شاشة الفيديو تعمل هنا مباشرة، ولربط الصوت داخل الروم الصوتي أضف توكن البوت من لوحة التحكم في ايجيس.'
                : 'Movie bot currently has no live Discord token attached (Sandbox). Video playback works here, and attaching the bot token in the dashboard enables VC voice audio.'}
            </div>
          </div>
        )}

        {cinemaData?.nowPlaying ? (
          <div className="rounded-2xl border border-white/15 bg-[#0e1320] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-rose-400" />
                <span className="text-sm sm:text-base font-bold text-white">
                  {cinemaData.nowPlaying.title}
                  {cinemaData.nowPlaying.year ? ` (${cinemaData.nowPlaying.year})` : ''}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!isDiscordActivity && cinemaData.activityInviteUrl && (
                  <a
                    href={cinemaData.activityInviteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#5865F2] hover:bg-[#4752c4] text-white"
                  >
                    <Tv className="w-3.5 h-3.5" />
                    <span>{locale === 'ar' ? 'فتح داخل الفويس' : 'Open VC Activity'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-300">
                  <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                  {cinemaData.isPaused ? 'PAUSED' : 'LIVE'} · {cinemaData.volume}%
                </span>
              </div>
            </div>

            <div className="relative">
              <video
                ref={cinemaVideoRef}
                key={`${cinemaData.nowPlaying.streamUrl}-${cinemaVideoFallbackProxy ? 'px' : 'dir'}`}
                src={
                  isDiscordActivity || cinemaVideoFallbackProxy
                    ? getProxiedMovieUrl(cinemaData.nowPlaying.streamUrl)
                    : cinemaData.nowPlaying.streamUrl
                }
                poster={
                  cinemaData.nowPlaying.posterUrl
                    ? isDiscordActivity
                      ? getProxiedPosterUrl(cinemaData.nowPlaying.posterUrl)
                      : cinemaData.nowPlaying.posterUrl
                    : undefined
                }
                controls
                preload="auto"
                muted={cinemaMuted}
                autoPlay={!cinemaData.isPaused}
                playsInline
                onLoadStart={() => {
                  setCinemaVideoError(null);
                  setCinemaVideoBuffering(true);
                }}
                onLoadedData={() => setCinemaVideoBuffering(false)}
                onWaiting={() => setCinemaVideoBuffering(true)}
                onCanPlay={() => setCinemaVideoBuffering(false)}
                onPlaying={() => setCinemaVideoBuffering(false)}
                onError={() => {
                  if (!isDiscordActivity && !cinemaVideoFallbackProxy) {
                    setCinemaVideoFallbackProxy(true);
                  } else {
                    setCinemaVideoBuffering(false);
                    setCinemaVideoError(
                      locale === 'ar'
                        ? 'تعذر تحميل مصدر الفيديو الحالي — اضغط "تبديل لفلم بديل" لتشغيل مصدر مؤكد فوراً.'
                        : 'Current video stream failed to load — tap Switch to Working Movie.'
                    );
                  }
                }}
                className={`w-full ${isDiscordActivity ? 'max-h-[58vh]' : 'max-h-[500px]'} rounded-xl bg-black border border-white/10`}
              />

              {cinemaVideoBuffering && !cinemaVideoError && (
                <div className="pointer-events-none absolute top-3 start-3 px-2.5 py-1 rounded-md bg-black/80 border border-white/15 text-[11px] text-white flex items-center gap-1.5">
                  <RefreshCw className="w-3 h-3 animate-spin text-sky-400" />
                  <span>{locale === 'ar' ? 'جاري تحميل الفلم...' : 'Loading stream...'}</span>
                </div>
              )}

              {cinemaVideoError && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-rose-500/40 bg-rose-500/15 text-xs text-rose-200">
                  <span>{cinemaVideoError}</span>
                  {cinemaSearchResults.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSwitchWorkingMovie}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer"
                    >
                      {locale === 'ar' ? 'تبديل لفلم بديل شغال' : 'Switch to Working Movie'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {cinemaMuted && (
              <button
                type="button"
                onClick={() => {
                  setCinemaMuted(false);
                  if (cinemaVideoRef.current) {
                    cinemaVideoRef.current.muted = false;
                    void cinemaVideoRef.current.play().catch(() => undefined);
                  }
                }}
                className="w-full py-2 px-3 rounded-lg bg-amber-500/15 border border-amber-400/40 text-xs font-bold text-amber-200 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>
                  {locale === 'ar'
                    ? 'المتصفح كتم الصوت تلقائياً — اضغط هنا لتشغيل صوت الفلم'
                    : 'Browser auto-muted playback — tap to unmute movie audio'}
                </span>
              </button>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={cinemaControlling}
                onClick={() => void handleCinemaControl(cinemaData.isPaused ? 'resume' : 'pause')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white cursor-pointer disabled:opacity-50"
              >
                {cinemaData.isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{cinemaData.isPaused ? (locale === 'ar' ? 'استئناف' : 'Resume') : (locale === 'ar' ? 'إيقاف مؤقت' : 'Pause')}</span>
              </button>
              <button
                type="button"
                disabled={cinemaControlling}
                onClick={() => void handleCinemaControl('volume', { volume: Math.max(0, (cinemaData.volume ?? 100) - 15) })}
                className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-white/15 bg-white/5 text-slate-200 cursor-pointer disabled:opacity-50"
              >
                🔉 -15%
              </button>
              <button
                type="button"
                disabled={cinemaControlling}
                onClick={() => void handleCinemaControl('volume', { volume: Math.min(150, (cinemaData.volume ?? 100) + 15) })}
                className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-white/15 bg-white/5 text-slate-200 cursor-pointer disabled:opacity-50"
              >
                🔊 +15%
              </button>
              <button
                type="button"
                disabled={cinemaControlling}
                onClick={() => void handleCinemaControl('skip')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-white/15 bg-white/5 text-slate-200 cursor-pointer disabled:opacity-50"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>{locale === 'ar' ? 'التالي' : 'Next'}</span>
              </button>
              <button
                type="button"
                disabled={cinemaControlling}
                onClick={() => void handleCinemaControl('stop')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50"
              >
                <Square className="w-3 h-3" />
                <span>{locale === 'ar' ? 'إيقاف' : 'Stop'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/15 bg-[#0e1320] p-5 text-center space-y-2">
            <Film className="w-8 h-8 text-rose-400 mx-auto" />
            <div className="text-sm font-bold text-white">
              {locale === 'ar'
                ? 'اضغط على "شغّل الآن" لأي فلم بالأسفل لبدء المشاهدة فوراً!'
                : 'Tap "Watch" on any movie below to start streaming together!'}
            </div>
            <p className="text-xs text-slate-400">
              {locale === 'ar'
                ? 'كما يمكنك كتابة F <اسم الفلم> أو /movie في شات الدسكورد.'
                : 'You can also send F <movie> or /movie in Discord chat.'}
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-white/15 bg-[#0e1320] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-sky-400" />
              <h2 className="text-sm font-bold text-white">
                {locale === 'ar' ? 'أفلام جاهزة للبث المباشر والبحث الفوري' : 'Ready-to-Stream Movies & Search'}
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['أفلام كاملة', 'أكشن', 'رعب', 'أنمي', 'كوميدي', 'خيال علمي', 'Batman', 'Superman'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    setCinemaSearchQuery(tag);
                    void handleCinemaSearch(tag);
                  }}
                  className="px-2.5 py-1 text-[11px] font-semibold rounded-md border border-white/15 bg-white/5 text-slate-300 hover:text-white cursor-pointer"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleCinemaSearch();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={cinemaSearchQuery}
              onChange={(e) => setCinemaSearchQuery(e.target.value)}
              placeholder={
                locale === 'ar'
                  ? 'ابحث عن أي فلم (عربي / إنجليزي) أو الصق رابط MP4 مباشر...'
                  : 'Search any movie or paste a direct MP4 URL...'
              }
              className="flex-1 px-3.5 py-2 text-xs rounded-lg border border-white/15 bg-[#151c2e] text-white"
            />
            <button
              type="submit"
              disabled={cinemaSearching}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white cursor-pointer disabled:opacity-50"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{cinemaSearching ? '...' : locale === 'ar' ? 'بحث' : 'Search'}</span>
            </button>
          </form>

          {cinemaSearchResults.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {cinemaSearchResults.map((mov) => (
                <div
                  key={mov.id}
                  className="flex gap-3 p-2.5 rounded-xl border border-white/10 bg-[#141b2c]"
                >
                  {mov.posterUrl ? (
                    <img
                      src={isDiscordActivity ? getProxiedPosterUrl(mov.posterUrl) : mov.posterUrl}
                      alt={mov.title}
                      loading="lazy"
                      className="w-16 h-24 object-cover rounded-lg shrink-0 bg-black"
                    />
                  ) : (
                    <div className="w-16 h-24 rounded-lg bg-black/50 flex items-center justify-center shrink-0">
                      <Film className="w-5 h-5 text-slate-400" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-white line-clamp-2">{mov.title}</div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                        <span
                          className={`px-1.5 py-0.5 rounded font-semibold ${
                            mov.source === 'archive' || mov.source === 'custom'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {mov.source === 'archive' || mov.source === 'custom'
                            ? locale === 'ar' ? 'فلم كامل' : 'Full Movie'
                            : locale === 'ar' ? 'معاينة HD' : 'HD Trailer'}
                        </span>
                        <span className="truncate">{mov.year} · {mov.genre}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={cinemaControlling}
                        onClick={() => void handleCinemaControl('play', { movie: mov })}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50"
                      >
                        <Play className="w-3 h-3" />
                        <span>{locale === 'ar' ? 'شغّل الآن' : 'Watch'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={cinemaControlling}
                        onClick={() => void handleCinemaControl('queue', { movie: mov })}
                        className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-semibold rounded-md border border-white/15 bg-white/5 text-slate-200 cursor-pointer disabled:opacity-50"
                        title={locale === 'ar' ? 'إضافة للقائمة' : 'Add to Queue'}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
