import { useCallback, useEffect, useState } from 'react';
import { Headphones, Lock, MicOff, PhoneOff, Radio, RefreshCw, VolumeX } from 'lucide-react';
import type {
  DiscordGuildSummary,
  DiscordVoicePinConfig,
  Locale,
  PublicUser,
  SavedDiscordToken,
} from '../../types/cloud';
import { api } from '../../lib/api';

interface VoicePinTabProps {
  locale: Locale;
  user: PublicUser | null;
  savedTokens: SavedDiscordToken[];
  selectedSavedTokenId: string;
  allGuilds: DiscordGuildSummary[];
  onSelectSavedTokenId: (id: string) => void;
  onTokensChanged: () => void;
  onRequireAuth: () => void;
}

export function VoicePinTab({
  locale,
  user,
  savedTokens,
  selectedSavedTokenId,
  allGuilds,
  onSelectSavedTokenId,
  onTokensChanged,
  onRequireAuth,
}: VoicePinTabProps) {
  const [tokenSource, setTokenSource] = useState<'saved' | 'new'>(() =>
    savedTokens.length > 0 ? 'saved' : 'new'
  );
  const [pickedTokenId, setPickedTokenId] = useState<string>(selectedSavedTokenId || savedTokens[0]?.id || '');
  const [rawToken, setRawToken] = useState('');
  const [tokenLabel, setTokenLabel] = useState('');

  const [guildMode, setGuildMode] = useState<'list' | 'manual'>(() =>
    allGuilds.length > 0 ? 'list' : 'manual'
  );
  const [guildId, setGuildId] = useState(allGuilds[0]?.id || '');
  const [voiceChannels, setVoiceChannels] = useState<
    Array<{ id: string; name: string; type: number }>
  >([]);
  const [channelMode, setChannelMode] = useState<'list' | 'manual'>('list');
  const [channelId, setChannelId] = useState('');
  const [selfMute, setSelfMute] = useState(true);
  const [selfDeaf, setSelfDeaf] = useState(false);

  const [pins, setPins] = useState<DiscordVoicePinConfig[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadPins = useCallback(async () => {
    if (!user) {
      setPins([]);
      return;
    }
    try {
      const res = await api.getVoicePins();
      setPins(res.pins);
    } catch {
      // ignore
    }
  }, [user?.id]);

  useEffect(() => {
    loadPins();
  }, [loadPins]);

  useEffect(() => {
    if (savedTokens.length > 0) {
      if (!pickedTokenId || !savedTokens.some((t) => t.id === pickedTokenId)) {
        setPickedTokenId(selectedSavedTokenId || savedTokens[0].id);
      }
      setTokenSource('saved');
    } else {
      setTokenSource('new');
    }
  }, [savedTokens.length, selectedSavedTokenId]);

  useEffect(() => {
    if (allGuilds.length > 0) {
      if (!guildId) {
        setGuildId(allGuilds[0].id);
      }
      setGuildMode('list');
    }
  }, [allGuilds.length]);

  const handleLoadVoiceChannels = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!guildId.trim()) {
      setError(locale === 'ar' ? 'اختر السيرفر أو أدخل الـ ID أولاً.' : 'Select or enter a Server ID first.');
      return;
    }
    setLoadingChannels(true);
    setError(null);
    try {
      const auth =
        tokenSource === 'saved' && pickedTokenId
          ? { savedTokenId: pickedTokenId }
          : { token: rawToken.trim() };
      const res = await api.fetchDiscordGuildVoiceChannels({
        ...auth,
        guildId: guildId.trim(),
      });
      if (res.savedToken) {
        setPickedTokenId(res.savedToken.id);
        onSelectSavedTokenId(res.savedToken.id);
        setTokenSource('saved');
        setRawToken('');
        onTokensChanged();
      }
      setVoiceChannels(res.channels);
      if (res.channels.length > 0) {
        setChannelMode('list');
        setChannelId((prev) =>
          prev && res.channels.some((c) => c.id === prev) ? prev : res.channels[0].id
        );
      } else {
        setChannelMode('manual');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load voice channels');
    } finally {
      setLoadingChannels(false);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const guildObj = allGuilds.find((g) => g.id === guildId.trim());
      const vcObj = voiceChannels.find((c) => c.id === channelId.trim());
      const auth =
        tokenSource === 'saved' && pickedTokenId
          ? { savedTokenId: pickedTokenId }
          : { token: rawToken.trim(), label: tokenLabel.trim() || undefined };

      const res = await api.saveVoicePin({
        ...auth,
        guildId: guildId.trim(),
        guildName: guildObj?.name,
        channelId: channelId.trim(),
        channelName: vcObj?.name,
        enabled: true,
        selfMute,
        selfDeaf,
      });

      if (res.savedToken) {
        setPickedTokenId(res.savedToken.id);
        onSelectSavedTokenId(res.savedToken.id);
        setTokenSource('saved');
        setRawToken('');
        setTokenLabel('');
        onTokensChanged();
      }
      await loadPins();
      setNotice(
        locale === 'ar'
          ? `تم تثبيت الحساب في الفويس 24/7 وحفظ التوكن في حسابك بنجاح.`
          : `24/7 Voice Pin active and token preserved permanently.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to pin account in voice');
    } finally {
      setSaving(false);
    }
  };

  const handleUnpin = async (tokenId: string) => {
    try {
      await api.deleteVoicePin(tokenId);
      await loadPins();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove voice pin');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSavePin}
        className="lg:col-span-7 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
          <div className="flex items-center gap-2">
            <Headphones className="w-4 h-4 text-[var(--brand-accent)]" />
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {locale === 'ar'
                ? 'تثبيت الحساب في الروم الصوتي 24/7 (حتى بعد غلق الموقع)'
                : '24/7 Discord Account Voice Channel Pin'}
            </h2>
          </div>

          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-xs">
            <button
              type="button"
              onClick={() => setTokenSource('saved')}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                tokenSource === 'saved'
                  ? 'bg-[var(--brand-accent)] text-white font-semibold'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {locale === 'ar' ? `محفوظ (${savedTokens.length})` : `Saved (${savedTokens.length})`}
            </button>
            <button
              type="button"
              onClick={() => setTokenSource('new')}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                tokenSource === 'new'
                  ? 'bg-[var(--brand-accent)] text-white font-semibold'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {locale === 'ar' ? 'توكن جديد' : 'New Token'}
            </button>
          </div>
        </div>

        {!user ? (
          <div className="p-4 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[var(--text-muted)]">
              {locale === 'ar'
                ? 'سجّل الدخول لتثبيت حسابك في الروم الصوتي 24/7 وحفظ توكنك دائماً.'
                : 'Sign in to pin your Discord account into a voice channel 24/7.'}
            </span>
            <button
              type="button"
              onClick={onRequireAuth}
              className="px-3.5 py-1.5 font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
            >
              {locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
            </button>
          </div>
        ) : tokenSource === 'saved' && savedTokens.length > 0 ? (
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-muted)]">
              {locale === 'ar' ? 'التوكن المحفوظ' : 'Saved Token'}
            </label>
            <select
              value={pickedTokenId}
              onChange={(e) => {
                setPickedTokenId(e.target.value);
                if (e.target.value) onSelectSavedTokenId(e.target.value);
              }}
              className="w-full px-3 py-2.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
            >
              {savedTokens.map((tok) => (
                <option key={tok.id} value={tok.id}>
                  [{tok.tokenType.toUpperCase()}] {tok.label} · @{tok.username} ({tok.tokenMasked})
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
                  ? 'أدخل توكن الحساب الشخصي (يُحفظ تلقائياً للأبد)...'
                  : 'Discord Account Token (auto-saved)...'
              }
              className="sm:col-span-8 px-3 py-2.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              dir="ltr"
            />
            <input
              type="text"
              maxLength={40}
              value={tokenLabel}
              onChange={(e) => setTokenLabel(e.target.value)}
              placeholder={locale === 'ar' ? 'تسمية (اختياري)' : 'Label'}
              className="sm:col-span-4 px-3 py-2.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
            />
          </div>
        )}

        {/* Server + Voice Channel Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[var(--text-primary)]">
                {locale === 'ar' ? '1. السيرفر (Server)' : '1. Server'}
              </span>
              <div className="flex gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setGuildMode('list')}
                  className={`px-2 py-0.5 rounded cursor-pointer ${guildMode === 'list' ? 'bg-[var(--brand-accent)] text-white' : 'text-[var(--text-muted)]'}`}
                >
                  {locale === 'ar' ? 'قائمة' : 'List'}
                </button>
                <button
                  type="button"
                  onClick={() => setGuildMode('manual')}
                  className={`px-2 py-0.5 rounded cursor-pointer ${guildMode === 'manual' ? 'bg-[var(--brand-accent)] text-white' : 'text-[var(--text-muted)]'}`}
                >
                  ID
                </button>
              </div>
            </div>

            {guildMode === 'list' ? (
              <select
                value={guildId}
                onChange={(e) => setGuildId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                <option value="">
                  {allGuilds.length === 0
                    ? locale === 'ar'
                      ? 'استخدم ID يدوي أو اجلب السيرفرات'
                      : 'Use manual ID or fetch guilds'
                    : locale === 'ar'
                      ? 'اختر سيرفراً...'
                      : 'Select server...'}
                </option>
                {allGuilds.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.id})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={guildId}
                onChange={(e) => setGuildId(e.target.value)}
                placeholder="Server / Guild ID..."
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                dir="ltr"
              />
            )}

            <button
              type="button"
              disabled={loadingChannels}
              onClick={handleLoadVoiceChannels}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--brand-accent)] rounded-lg cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingChannels ? 'animate-spin' : ''}`} />
              <span>{locale === 'ar' ? 'جلب الغرف الصوتية' : 'Load Voice Channels'}</span>
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[var(--text-primary)]">
                {locale === 'ar' ? '2. الروم الصوتي (Voice)' : '2. Voice Channel'}
              </span>
              <div className="flex gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setChannelMode('list')}
                  className={`px-2 py-0.5 rounded cursor-pointer ${channelMode === 'list' ? 'bg-[var(--brand-accent)] text-white' : 'text-[var(--text-muted)]'}`}
                >
                  {locale === 'ar' ? 'قائمة' : 'List'}
                </button>
                <button
                  type="button"
                  onClick={() => setChannelMode('manual')}
                  className={`px-2 py-0.5 rounded cursor-pointer ${channelMode === 'manual' ? 'bg-[var(--brand-accent)] text-white' : 'text-[var(--text-muted)]'}`}
                >
                  ID
                </button>
              </div>
            </div>

            {channelMode === 'list' && voiceChannels.length > 0 ? (
              <select
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                {voiceChannels.map((vc) => (
                  <option key={vc.id} value={vc.id}>
                    🔊 {vc.name} ({vc.id})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                required
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                placeholder="Voice Channel ID (e.g. 123456...)"
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                dir="ltr"
              />
            )}

            <div className="flex flex-wrap gap-3 pt-1 text-xs text-[var(--text-muted)]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selfMute}
                  onChange={(e) => setSelfMute(e.target.checked)}
                  className="accent-[var(--brand-accent)]"
                />
                <MicOff className="w-3.5 h-3.5" />
                <span>{locale === 'ar' ? 'كتم المايك' : 'Self Mute'}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selfDeaf}
                  onChange={(e) => setSelfDeaf(e.target.checked)}
                  className="accent-[var(--brand-accent)]"
                />
                <VolumeX className="w-3.5 h-3.5" />
                <span>{locale === 'ar' ? 'كتم السماعة' : 'Self Deaf'}</span>
              </label>
            </div>
          </div>
        </div>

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
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
        >
          <Lock className="w-4 h-4" />
          <span>
            {saving
              ? '...'
              : locale === 'ar'
                ? 'تثبيت الحساب في الفويس 24/7 الآن'
                : 'Pin Account to Voice 24/7'}
          </span>
        </button>
      </form>

      {/* Active Pins List */}
      <div className="lg:col-span-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
            <Radio className="w-4 h-4 text-emerald-400" />
            <span>
              {locale === 'ar'
                ? `الحسابات المثبتة بالفويس 24/7 (${pins.length})`
                : `Active 24/7 Voice Pins (${pins.length})`}
            </span>
          </div>
          <button
            type="button"
            onClick={loadPins}
            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {pins.length === 0 ? (
          <div className="p-4 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-xs text-[var(--text-muted)] leading-relaxed">
            {locale === 'ar'
              ? 'لا يوجد حساب مثبت حالياً. اختر توكنك وحدد الروم الصوتي ليبقى الحساب داخله 24/7 تلقائياً حتى لو أغلقت الموقع.'
              : 'No active 24/7 voice pins yet. Select a token and voice channel to keep it joined continuously.'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {pins.map((pin) => {
              const tok = savedTokens.find((t) => t.id === pin.savedTokenId);
              return (
                <div
                  key={pin.id}
                  className="p-3.5 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-[var(--text-primary)] truncate">
                      {tok ? `${tok.label} (@${tok.username})` : pin.savedTokenId}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                        pin.statusState === 'pinned'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : pin.statusState === 'invalid-token'
                            ? 'bg-red-500/20 text-red-300'
                            : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {pin.statusState || (pin.enabled ? 'connecting' : 'disabled')}
                    </span>
                  </div>

                  <div className="text-[11px] font-mono text-[var(--text-muted)] truncate" dir="ltr">
                    Server: {pin.guildName || pin.guildId} · VC: #{pin.channelName || pin.channelId}
                  </div>

                  {pin.statusState === 'invalid-token' && (
                    <div className="text-[11px] text-red-400">
                      {locale === 'ar' ? 'التوكن غير صالح — يرجى تحديث التوكن.' : 'Invalid Discord token.'}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {pin.selfMute ? 'Muted' : 'Mic ON'} · {pin.selfDeaf ? 'Deafened' : 'Audio ON'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleUnpin(pin.savedTokenId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold text-red-300 bg-red-500/15 hover:bg-red-500/25 cursor-pointer"
                    >
                      <PhoneOff className="w-3 h-3" />
                      <span>{locale === 'ar' ? 'فك التثبيت' : 'Unpin'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
