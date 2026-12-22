import { useCallback, useEffect, useState } from 'react';
import {
  Disc3,
  ExternalLink,
  Headphones,
  KeyRound,
  Music,
  Play,
  Power,
  Radio,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import type {
  AccountMusicSyncConfig,
  DiscordAccountStatusConfig,
  DiscordActivityType,
  DiscordOnlineStatus,
  DiscordPresencePlatform,
  Locale,
  MusicTrack,
  PublicUser,
  SavedDiscordToken,
} from '../../types/cloud';
import { api } from '../../lib/api';

interface AccountStatusTabProps {
  locale: Locale;
  user: PublicUser | null;
  savedTokens: SavedDiscordToken[];
  selectedSavedTokenId: string;
  onSelectSavedTokenId: (id: string) => void;
  onTokensChanged: () => void;
  onRequireAuth: () => void;
}

const ACTIVITY_OPTIONS: Array<{
  type: DiscordActivityType;
  ar: string;
  en: string;
  verbEn: string;
  verbAr: string;
}> = [
  { type: 1, ar: 'بث مباشر (Streaming)', en: 'Streaming (Purple)', verbEn: 'Streaming', verbAr: 'يبث الآن' },
  { type: 0, ar: 'يلعب (Playing)', en: 'Playing', verbEn: 'Playing', verbAr: 'يلعب' },
  { type: 2, ar: 'يستمع (Listening)', en: 'Listening', verbEn: 'Listening to', verbAr: 'يستمع إلى' },
  { type: 3, ar: 'يشاهد (Watching)', en: 'Watching', verbEn: 'Watching', verbAr: 'يشاهد' },
  { type: 5, ar: 'ينافس (Competing)', en: 'Competing', verbEn: 'Competing in', verbAr: 'ينافس في' },
  { type: 4, ar: 'حالة مخصصة (Custom)', en: 'Custom Status', verbEn: '', verbAr: '' },
];

export function AccountStatusTab({
  locale,
  user,
  savedTokens,
  selectedSavedTokenId,
  onSelectSavedTokenId,
  onTokensChanged,
  onRequireAuth,
}: AccountStatusTabProps) {
  const availableTokens = savedTokens;
  const [tokenSource, setTokenSource] = useState<'saved' | 'new'>(() =>
    availableTokens.length > 0 ? 'saved' : 'new'
  );
  const [pickedTokenId, setPickedTokenId] = useState<string>(() => {
    if (selectedSavedTokenId && availableTokens.some((t) => t.id === selectedSavedTokenId)) {
      return selectedSavedTokenId;
    }
    return availableTokens[0]?.id || '';
  });
  const [rawToken, setRawToken] = useState('');
  const [tokenLabel, setTokenLabel] = useState('');

  const [onlineStatus, setOnlineStatus] = useState<DiscordOnlineStatus>('online');
  const [activityType, setActivityType] = useState<DiscordActivityType>(1);
  const [platformHint, setPlatformHint] = useState<DiscordPresencePlatform>('desktop');
  const [name, setName] = useState('ايجيس');
  const [details, setDetails] = useState('Building bots & servers');
  const [state, setState] = useState('aegis-cloud.io');
  const [streamUrl, setStreamUrl] = useState('https://twitch.tv/aegiscloud');
  const [largeImageUrl, setLargeImageUrl] = useState('');
  const [customEmoji, setCustomEmoji] = useState('⚡');
  const [useTimestamps, setUseTimestamps] = useState(true);

  const [statuses, setStatuses] = useState<DiscordAccountStatusConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Music Listening Profile Sync (Website + Bots)
  const [musicSync, setMusicSync] = useState<AccountMusicSyncConfig | null>(null);
  const [musicMode, setMusicMode] = useState<'auto' | 'oauth' | 'token'>('auto');
  const [musicTokenId, setMusicTokenId] = useState('');
  const [musicQuery, setMusicQuery] = useState('');
  const [musicTracks, setMusicTracks] = useState<MusicTrack[]>([]);
  const [searchingMusic, setSearchingMusic] = useState(false);
  const [syncingMusic, setSyncingMusic] = useState(false);
  const [musicOAuthUrl, setMusicOAuthUrl] = useState<string | null>(null);
  const [hasPresenceScope, setHasPresenceScope] = useState(false);

  const loadStatuses = useCallback(async () => {
    if (!user) {
      setStatuses([]);
      setMusicSync(null);
      return;
    }
    setLoading(true);
    try {
      const [statusRes, musicRes] = await Promise.all([
        api.getAccountStatuses(),
        api.getAccountMusicPresence().catch(() => null),
      ]);
      setStatuses(statusRes.statuses);
      if (musicRes) {
        setMusicSync(musicRes.config);
        setHasPresenceScope(musicRes.hasPresenceScope);
        if (musicRes.config?.mode) setMusicMode(musicRes.config.mode);
        if (musicRes.config?.savedTokenId) setMusicTokenId(musicRes.config.savedTokenId);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadStatuses();
  }, [loadStatuses]);

  useEffect(() => {
    if (availableTokens.length > 0) {
      if (!pickedTokenId || !availableTokens.some((t) => t.id === pickedTokenId)) {
        const match =
          selectedSavedTokenId && availableTokens.some((t) => t.id === selectedSavedTokenId)
            ? selectedSavedTokenId
            : availableTokens[0].id;
        setPickedTokenId(match);
      }
      setTokenSource('saved');
    } else {
      setTokenSource('new');
    }
  }, [savedTokens.length, selectedSavedTokenId]);

  useEffect(() => {
    if (!pickedTokenId) return;
    const match = statuses.find((s) => s.savedTokenId === pickedTokenId);
    if (match) {
      setOnlineStatus(match.onlineStatus);
      setActivityType(match.activityType);
      setPlatformHint(match.platformHint || 'desktop');
      setName(match.name);
      setDetails(match.details || '');
      setState(match.state || '');
      setStreamUrl(match.streamUrl || 'https://twitch.tv/aegiscloud');
      setLargeImageUrl(match.largeImageUrl || '');
      setCustomEmoji(match.customEmoji || '');
      setUseTimestamps(Boolean(match.useTimestamps));
    }
  }, [pickedTokenId, statuses]);

  const applyPreset = (
    preset: 'streaming' | 'vr' | 'listening' | 'watching' | 'playing' | 'custom'
  ) => {
    if (preset === 'streaming') {
      setOnlineStatus('online');
      setActivityType(1);
      setPlatformHint('desktop');
      setName('ايجيس Live');
      setDetails('24/7 Discord Streaming');
      setState('Twitch Purple Status');
      setStreamUrl('https://twitch.tv/aegiscloud');
      setUseTimestamps(true);
    } else if (preset === 'vr') {
      setOnlineStatus('online');
      setActivityType(0);
      setPlatformHint('vr');
      setName('Meta Quest 3 VR');
      setDetails('Virtual Reality World');
      setState('Playing on Meta Quest');
      setUseTimestamps(true);
    } else if (preset === 'listening') {
      setOnlineStatus('online');
      setActivityType(2);
      setPlatformHint('desktop');
      setName('Spotify');
      setDetails('Winter & Global Hits');
      setState('24/7 Lo-Fi & Beats');
      setUseTimestamps(true);
    } else if (preset === 'watching') {
      setOnlineStatus('online');
      setActivityType(3);
      setPlatformHint('desktop');
      setName('AEGIS Cinema HD');
      setDetails('Streaming 4K Movies');
      setState('Cinema Theater');
      setUseTimestamps(true);
    } else if (preset === 'playing') {
      setOnlineStatus('online');
      setActivityType(0);
      setPlatformHint('desktop');
      setName('ايجيس Bot');
      setDetails('Discord Automation');
      setState('/help · 295+ Commands');
      setUseTimestamps(true);
    } else {
      setOnlineStatus('dnd');
      setActivityType(4);
      setPlatformHint('desktop');
      setCustomEmoji('❄️');
      setState('Powered by ايجيس 24/7');
      setUseTimestamps(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const payload =
        tokenSource === 'saved' && pickedTokenId
          ? { savedTokenId: pickedTokenId }
          : { token: rawToken.trim(), label: tokenLabel.trim() || undefined };

      const res = await api.saveAccountStatus({
        ...payload,
        enabled: true,
        onlineStatus,
        activityType,
        platformHint,
        name: name.trim() || 'ايجيس',
        details: details.trim(),
        state: state.trim(),
        streamUrl: streamUrl.trim(),
        largeImageUrl: largeImageUrl.trim(),
        customEmoji: customEmoji.trim(),
        useTimestamps,
      });

      if (res.savedToken) {
        setPickedTokenId(res.savedToken.id);
        onSelectSavedTokenId(res.savedToken.id);
        setTokenSource('saved');
        setRawToken('');
        setTokenLabel('');
        onTokensChanged();
      }
      await loadStatuses();
      setNotice(
        locale === 'ar'
          ? 'تم تفعيل الحالة 24/7 للحساب/البوت وحفظ التوكن تلقائياً.'
          : '24/7 Account/Bot status activated and saved.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to activate account status');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleOff = async (cfg: DiscordAccountStatusConfig) => {
    try {
      await api.saveAccountStatus({
        savedTokenId: cfg.savedTokenId,
        enabled: !cfg.enabled,
        onlineStatus: cfg.onlineStatus,
        activityType: cfg.activityType,
        platformHint: cfg.platformHint,
        name: cfg.name,
        details: cfg.details,
        state: cfg.state,
        streamUrl: cfg.streamUrl,
        largeImageUrl: cfg.largeImageUrl,
        customEmoji: cfg.customEmoji,
        useTimestamps: cfg.useTimestamps,
      });
      await loadStatuses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  const handleDelete = async (tokenId: string) => {
    try {
      await api.deleteAccountStatus(tokenId);
      await loadStatuses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const userTypeTokens = savedTokens.filter((t) => t.tokenType === 'user');

  const handleGrantMusicOAuth = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.getDiscordAuthUrl('presence');
      setMusicOAuthUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not prepare Discord OAuth URL');
    }
  };

  const handleMusicProfileSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!musicQuery.trim()) return;
    setSearchingMusic(true);
    setError(null);
    try {
      const res = await api.searchMusic(musicQuery.trim());
      setMusicTracks(res.tracks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Music search failed');
    } finally {
      setSearchingMusic(false);
    }
  };

  const handlePlayMusicOnProfile = async (track: MusicTrack) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setSyncingMusic(true);
    setError(null);
    setNotice(null);
    try {
      const effectiveTokenId = musicTokenId || pickedTokenId || userTypeTokens[0]?.id || undefined;
      const res = await api.saveAccountMusicPresence({
        action: 'play',
        enabled: true,
        mode: musicMode,
        ...(effectiveTokenId ? { savedTokenId: effectiveTokenId } : {}),
        track,
        syncToBots: true,
      });
      setMusicSync(res.config);
      setHasPresenceScope(res.hasPresenceScope);
      setNotice(
        locale === 'ar'
          ? `🎧 تم إظهار الأغنية (${track.title}) في بروفايل حسابك بدسكورد ومزامنتها مع بوتات الميوزك.`
          : `🎧 Synced "${track.title}" to your Discord profile & music bots.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync song to Discord profile');
    } finally {
      setSyncingMusic(false);
    }
  };

  const handleStopMusicOnProfile = async () => {
    if (!user) return;
    setSyncingMusic(true);
    try {
      const res = await api.saveAccountMusicPresence({
        action: 'stop',
        enabled: false,
        mode: musicMode,
        syncToBots: true,
      });
      setMusicSync(res.config);
      setNotice(
        locale === 'ar'
          ? 'تم إيقاف عرض الأغنية في بروفايل دسكورد.'
          : 'Stopped music presence on Discord profile.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to stop song sync');
    } finally {
      setSyncingMusic(false);
    }
  };

  const selectedActMeta = ACTIVITY_OPTIONS.find((a) => a.type === activityType) || ACTIVITY_OPTIONS[0];
  const selectedTokenObj = availableTokens.find((t) => t.id === pickedTokenId);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-[var(--brand-accent)]" />
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                {locale === 'ar'
                  ? 'حالة حسابك وبوتك 24/7 (Streaming / Meta Quest VR / يسمع)'
                  : '24/7 Account & Bot Status (Streaming / Meta Quest VR / Listening)'}
              </h2>
            </div>

            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-xs">
              <button
                type="button"
                onClick={() => setTokenSource('saved')}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap cursor-pointer ${
                  tokenSource === 'saved'
                    ? 'bg-[var(--brand-accent)] text-white font-semibold'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {locale === 'ar' ? `محفوظ (${availableTokens.length})` : `Saved (${availableTokens.length})`}
              </button>
              <button
                type="button"
                onClick={() => setTokenSource('new')}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap cursor-pointer ${
                  tokenSource === 'new'
                    ? 'bg-[var(--brand-accent)] text-white font-semibold'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {locale === 'ar' ? 'توكن جديد (بوت أو حساب)' : 'New Bot / User Token'}
              </button>
            </div>
          </div>

          {/* Quick 1-Click Presets */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-muted)]">
              {locale === 'ar' ? 'قوالب حالة جاهزة بضغطة زر' : '1-Click Quick Status Presets'}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'streaming', ar: '🟣 بث مباشر Streaming', en: '🟣 Streaming Purple' },
                  { id: 'vr', ar: '🥽 نظارة ميتا Meta Quest VR', en: '🥽 Meta Quest VR' },
                  { id: 'listening', ar: '🎧 يستمع Spotify', en: '🎧 Listening Spotify' },
                  { id: 'watching', ar: '🎬 يشاهد أفلام', en: '🎬 Watching Cinema' },
                  { id: 'playing', ar: '🎮 يلعب لعبة', en: '🎮 Playing' },
                  { id: 'custom', ar: '✨ حالة مخصصة', en: '✨ Custom Status' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] hover:border-[var(--brand-accent)] cursor-pointer"
                >
                  {locale === 'ar' ? p.ar : p.en}
                </button>
              ))}
            </div>
          </div>

          {!user ? (
            <div className="p-4 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-[var(--text-muted)]">
                {locale === 'ar'
                  ? 'سجّل الدخول لحفظ توكن البوت أو الحساب وتشغيل حالة 24/7.'
                  : 'Sign in to save your Bot/User Token and run 24/7 Discord status.'}
              </span>
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-3.5 py-1.5 font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
              >
                {locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
              </button>
            </div>
          ) : tokenSource === 'saved' && availableTokens.length > 0 ? (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-muted)]">
                {locale === 'ar' ? 'اختر توكن البوت أو الحساب المحفوظ' : 'Saved Bot or User Token'}
              </label>
              <select
                value={pickedTokenId}
                onChange={(e) => {
                  setPickedTokenId(e.target.value);
                  if (e.target.value) onSelectSavedTokenId(e.target.value);
                }}
                className="w-full px-3 py-2.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              >
                {availableTokens.map((tok) => (
                  <option key={tok.id} value={tok.id}>
                    [{tok.tokenType === 'bot' ? 'BOT' : 'USER'}] {tok.label} · @{tok.username} ({tok.tokenMasked})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="password"
                required
                value={rawToken}
                onChange={(e) => setRawToken(e.target.value)}
                placeholder={
                  locale === 'ar'
                    ? 'توكن البوت أو الحساب الشخصي (يُحفظ تلقائياً في خزنتك)...'
                    : 'Paste Bot or User Token (auto-saved)...'
                }
                className="sm:col-span-8 px-3 py-2.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                dir="ltr"
              />
              <input
                type="text"
                maxLength={40}
                value={tokenLabel}
                onChange={(e) => setTokenLabel(e.target.value)}
                placeholder={locale === 'ar' ? 'اسم اختياري' : 'Optional Label'}
                className="sm:col-span-4 px-3 py-2.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
            </div>
          )}

          {/* Online Status */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[var(--text-muted)]">
              {locale === 'ar' ? 'وضع الاتصال (Online Status)' : 'Online Presence'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'online', labelAr: 'متصل (Online)', labelEn: 'Online', dot: '#23a55a' },
                  { id: 'idle', labelAr: 'خامل (Idle)', labelEn: 'Idle', dot: '#f0b232' },
                  { id: 'dnd', labelAr: 'عدم الإزعاج (DND)', labelEn: 'Do Not Disturb', dot: '#f23f43' },
                  { id: 'invisible', labelAr: 'مخفي (Invisible)', labelEn: 'Invisible', dot: '#80848e' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setOnlineStatus(st.id)}
                  className={`flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                    onlineStatus === st.id
                      ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--text-primary)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: st.dot }}
                  />
                  <span>{locale === 'ar' ? st.labelAr : st.labelEn}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Activity Type */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[var(--text-muted)]">
              {locale === 'ar' ? 'نوع النشاط (Activity)' : 'Activity Mode'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ACTIVITY_OPTIONS.map((opt) => (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => setActivityType(opt.type)}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border text-start cursor-pointer whitespace-nowrap truncate ${
                    activityType === opt.type
                      ? opt.type === 1
                        ? 'border-purple-500 bg-purple-600/20 text-purple-200 font-semibold'
                        : 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--text-primary)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)]'
                  }`}
                >
                  {locale === 'ar' ? opt.ar : opt.en}
                </button>
              ))}
            </div>
          </div>

          {/* Device / Platform Hint (Desktop, Meta Quest VR, Mobile, Embedded) */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[var(--text-muted)]">
              {locale === 'ar' ? 'منصة / جهاز العرض (Meta Quest VR / كمبيوتر / جوال)' : 'Display Device / Platform'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'desktop', ar: '💻 كمبيوتر (Desktop)', en: '💻 Desktop' },
                  { id: 'vr', ar: '🥽 نظارة ميتا VR', en: '🥽 Meta Quest VR' },
                  { id: 'mobile', ar: '📱 جوال (Mobile)', en: '📱 Mobile' },
                  { id: 'embedded', ar: '🎮 كونسول (Console)', en: '🎮 Console' },
                ] as const
              ).map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => setPlatformHint(pl.id)}
                  className={`px-2.5 py-2 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap truncate ${
                    platformHint === pl.id
                      ? pl.id === 'vr'
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-semibold'
                        : 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--text-primary)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)]'
                  }`}
                >
                  {locale === 'ar' ? pl.ar : pl.en}
                </button>
              ))}
            </div>
          </div>

          {/* Activity Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-muted)]">
                {activityType === 4
                  ? locale === 'ar'
                    ? 'إيموجي الحالة'
                    : 'Custom Emoji'
                  : locale === 'ar'
                    ? 'اسم النشاط (Name)'
                    : 'Activity Name'}
              </label>
              {activityType === 4 ? (
                <input
                  type="text"
                  maxLength={24}
                  value={customEmoji}
                  onChange={(e) => setCustomEmoji(e.target.value)}
                  placeholder="⚡"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
              ) : (
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ايجيس / Spotify / Valorant"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
              )}
            </div>

            {activityType === 1 ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-muted)]">
                  {locale === 'ar' ? 'رابط البث (Twitch / YouTube للون البنفسجي)' : 'Twitch / YouTube Stream URL'}
                </label>
                <input
                  type="url"
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  placeholder="https://twitch.tv/aegiscloud"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  dir="ltr"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-muted)]">
                  {locale === 'ar' ? 'السطر الأول (Details)' : 'Details (Line 1)'}
                </label>
                <input
                  type="text"
                  maxLength={128}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder={locale === 'ar' ? 'مثلاً: خادم AEGIS السحابي' : 'Details line'}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-muted)]">
                {activityType === 4
                  ? locale === 'ar'
                    ? 'نص الحالة المخصصة'
                    : 'Custom Status Text'
                  : locale === 'ar'
                    ? 'السطر الثاني (State)'
                    : 'State (Line 2)'}
              </label>
              <input
                type="text"
                maxLength={128}
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="aegis-cloud.io"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
            </div>

            {activityType !== 4 && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-muted)]">
                  {locale === 'ar' ? 'رابط صورة مصغرة (اختياري)' : 'Large Image URL (Optional)'}
                </label>
                <input
                  type="url"
                  value={largeImageUrl}
                  onChange={(e) => setLargeImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  dir="ltr"
                />
              </div>
            )}
          </div>

          {activityType !== 4 && (
            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={useTimestamps}
                onChange={(e) => setUseTimestamps(e.target.checked)}
                className="accent-[var(--brand-accent)]"
              />
              <span>
                {locale === 'ar'
                  ? 'عرض مؤقت الزمن النشط (00:00 elapsed) في البروفايل'
                  : 'Show live elapsed timer in Discord Rich Presence'}
              </span>
            </label>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
              {error}
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {saving
                ? '...'
                : locale === 'ar'
                  ? 'تشغيل وحفظ حالة الحساب 24/7'
                  : 'Activate & Save 24/7 Status'}
            </span>
          </button>
        </form>

        {/* Live Discord Preview + Saved Active Statuses */}
        <div className="lg:col-span-5 space-y-5">
          {/* Discord Card Mock Preview */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[#111214] p-5 text-[#dbdee1] space-y-4">
            <div className="text-[11px] font-mono uppercase text-[#949ba4]">
              {locale === 'ar' ? 'معاينة الحالة على حسابك بدسكورد' : 'Live Discord Profile Preview'}
            </div>

            <div className="rounded-xl bg-[#1e1f22] p-4 space-y-3 border border-white/10">
              <div className="flex items-center gap-3">
                <div className="relative">
                  {selectedTokenObj?.avatarUrl ? (
                    <img
                      src={selectedTokenObj.avatarUrl}
                      alt={selectedTokenObj.username}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[var(--brand-accent)] flex items-center justify-center text-white font-bold">
                      {selectedTokenObj?.username?.slice(0, 2).toUpperCase() || 'AE'}
                    </div>
                  )}
                  <span
                    className="w-3.5 h-3.5 rounded-full border-2 border-[#1e1f22] absolute bottom-0 end-0"
                    style={{
                      backgroundColor:
                        activityType === 1
                          ? '#593695'
                          : onlineStatus === 'online'
                            ? '#23a55a'
                            : onlineStatus === 'idle'
                              ? '#f0b232'
                              : onlineStatus === 'dnd'
                                ? '#f23f43'
                                : '#80848e',
                    }}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-white truncate">
                      {selectedTokenObj?.label || selectedTokenObj?.username || 'Your Account'}
                    </span>
                    {selectedTokenObj?.tokenType === 'bot' && (
                      <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-[#5865F2] text-white">
                        BOT
                      </span>
                    )}
                    {platformHint === 'vr' && (
                      <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-cyan-600/80 text-white">
                        VR
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#949ba4]">
                    {activityType === 4
                      ? `${customEmoji ? `${customEmoji} ` : ''}${state || name}`
                      : `${selectedActMeta.verbEn} ${name}`}
                  </div>
                </div>
              </div>

              {activityType !== 4 && (
                <div className="rounded-lg bg-[#2b2d31] p-3 flex items-center gap-3 border border-white/5">
                  {largeImageUrl ? (
                    <img
                      src={largeImageUrl}
                      alt="Presence"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-lg object-cover shrink-0"
                    />
                  ) : (
                    <div
                      className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 ${
                        activityType === 1 ? 'bg-purple-600/30 text-purple-300' : 'bg-[#336795]/30 text-[#8bc9ff]'
                      }`}
                    >
                      <Radio className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0 text-xs space-y-0.5">
                    <div className="font-bold text-white truncate">{name || 'ايجيس'}</div>
                    {details && <div className="text-[#dbdee1] truncate">{details}</div>}
                    {state && <div className="text-[#949ba4] truncate">{state}</div>}
                    {useTimestamps && <div className="text-[11px] font-mono text-emerald-400">00:12 elapsed</div>}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Active Saved Statuses List */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                <KeyRound className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>
                  {locale === 'ar'
                    ? `الحالات المحفوظة 24/7 (${statuses.length})`
                    : `Saved 24/7 Statuses (${statuses.length})`}
                </span>
              </div>
              <button
                type="button"
                onClick={loadStatuses}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {statuses.length === 0 ? (
              <div className="p-3 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
                {locale === 'ar'
                  ? 'لا توجد حالات حساب مفعلة بعد. أضف توكن حسابك واضغط تشغيل لتثبيتها 24/7.'
                  : 'No active 24/7 account statuses yet.'}
              </div>
            ) : (
              <div className="space-y-2">
                {statuses.map((s) => {
                  const tok = savedTokens.find((t) => t.id === s.savedTokenId);
                  return (
                    <div
                      key={s.id}
                      className="p-3 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[var(--text-primary)] truncate">
                          {tok ? `@${tok.username}` : s.savedTokenId} · {s.name}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)] truncate" dir="ltr">
                          {s.onlineStatus.toUpperCase()} · {s.statusState}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleOff(s)}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                            s.enabled
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          <Power className="w-3 h-3 inline me-1" />
                          {s.enabled ? (locale === 'ar' ? 'يعمل' : 'ON') : locale === 'ar' ? 'متوقف' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(s.savedTokenId)}
                          className="p-1 text-red-400 hover:bg-red-500/10 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Website & Bot Song Profile Sync Panel */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--brand-accent)]/15 border border-[var(--brand-accent)]/30 flex items-center justify-center text-[var(--brand-accent)] shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {locale === 'ar'
                  ? 'صلاحية عرض الأغاني على بروفايل دسكورد (من الموقع والبوت)'
                  : 'Discord Profile Music Sync (Site & Bot Permissions)'}
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {locale === 'ar'
                  ? 'امنح صلاحية دسكورد أو اختر توكن حسابك، وشغّل أي أغنية من الموقع أو البوت لتظهر مباشرة في بروفايلك (Listening to...).'
                  : 'Grant Discord song permission or select your saved account token so played songs appear live on your Discord profile.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded text-[11px] font-mono border ${
                musicSync?.enabled && (musicSync.status === 'active' || musicSync.status === 'oauth-active')
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)]'
              }`}
            >
              {musicSync?.enabled
                ? musicSync.track
                  ? `Listening: ${musicSync.track.title}`
                  : 'Listening Sync ON'
                : locale === 'ar'
                  ? 'متوقف'
                  : 'OFF'}
            </span>
            {musicSync?.enabled && (
              <button
                type="button"
                disabled={syncingMusic}
                onClick={() => void handleStopMusicOnProfile()}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-red-600/85 hover:bg-red-600 rounded cursor-pointer disabled:opacity-50"
              >
                <Square className="w-3 h-3" />
                <span>{locale === 'ar' ? 'إيقاف' : 'Stop'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 flex items-center gap-1.5">
            {(
              [
                { id: 'auto', ar: 'تلقائي (الأفضل)', en: 'Auto' },
                { id: 'oauth', ar: 'صلاحية دسكورد', en: 'Discord OAuth' },
                { id: 'token', ar: 'توكن الحساب', en: 'Account Token' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMusicMode(opt.id)}
                className={`flex-1 py-2 px-2.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                  musicMode === opt.id
                    ? 'bg-[var(--brand-accent)]/20 border-[var(--brand-accent)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-soft)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                }`}
              >
                {locale === 'ar' ? opt.ar : opt.en}
              </button>
            ))}
          </div>

          <div className="md:col-span-4">
            <select
              value={musicTokenId}
              onChange={(e) => setMusicTokenId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
            >
              <option value="">
                {userTypeTokens.length > 0
                  ? locale === 'ar'
                    ? 'اختر توكن حساب دسكورد (اختياري)...'
                    : 'Pick Saved User Token (Optional)...'
                  : locale === 'ar'
                    ? 'بدون توكن حساب محفوظ'
                    : 'No saved User Token'}
              </option>
              {userTypeTokens.map((tok) => (
                <option key={tok.id} value={tok.id}>
                  @{tok.username} ({tok.tokenMasked})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex justify-end">
            {musicOAuthUrl ? (
              <a
                href={musicOAuthUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-[#5865F2] hover:bg-[#4752c4] rounded-lg"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{locale === 'ar' ? 'فتح موافقة دسكورد' : 'Authorize Discord'}</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => void handleGrantMusicOAuth()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#5865F2] hover:bg-[#4752c4] rounded-lg cursor-pointer"
              >
                <Music className="w-3.5 h-3.5" />
                <span>
                  {hasPresenceScope
                    ? locale === 'ar'
                      ? 'صلاحية دسكورد مفعّلة ✓'
                      : 'OAuth Active ✓'
                    : locale === 'ar'
                      ? 'منح صلاحية دسكورد للأغاني'
                      : 'Grant Discord Song Scope'}
                </span>
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleMusicProfileSearch} className="flex gap-2">
          <input
            type="text"
            value={musicQuery}
            onChange={(e) => setMusicQuery(e.target.value)}
            placeholder={
              locale === 'ar'
                ? 'ابحث عن أي أغنية لإظهارها الآن في بروفايل حسابك بدسكورد...'
                : 'Search any song to display live on your Discord profile...'
            }
            className="flex-1 px-3.5 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
          />
          <button
            type="submit"
            disabled={searchingMusic}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Search className="w-3.5 h-3.5" />
            <span>{searchingMusic ? '...' : locale === 'ar' ? 'بحث' : 'Search'}</span>
          </button>
        </form>

        {musicTracks.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto">
            {musicTracks.map((trk) => (
              <div
                key={trk.id}
                className="p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {trk.artworkUrl ? (
                    <img
                      src={trk.artworkUrl}
                      alt={trk.title}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded object-cover shrink-0"
                    />
                  ) : (
                    <Disc3 className="w-6 h-6 text-[var(--brand-accent)] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {trk.title}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">{trk.artist}</div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={syncingMusic}
                  onClick={() => void handlePlayMusicOnProfile(trk)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <Play className="w-3 h-3" />
                  <span>{locale === 'ar' ? 'عرض' : 'Show'}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
