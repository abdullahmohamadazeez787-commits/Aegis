import { useCallback, useEffect, useState } from 'react';
import { Glasses, KeyRound, Power, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import type {
  DiscordAccountStatusConfig,
  DiscordOnlineStatus,
  Locale,
  PublicUser,
  SavedDiscordToken,
} from '../../types/cloud';
import { api } from '../../lib/api';

interface MetaVrTabProps {
  locale: Locale;
  user: PublicUser | null;
  savedTokens: SavedDiscordToken[];
  selectedSavedTokenId: string;
  onSelectSavedTokenId: (id: string) => void;
  onTokensChanged: () => void;
  onRequireAuth: () => void;
}

const VR_PRESETS = [
  {
    id: 'quest3',
    labelAr: 'Meta Quest 3',
    labelEn: 'Meta Quest 3',
    name: 'Meta Quest 3 VR',
    details: 'Inside Meta Horizon World',
    state: 'Playing via Meta Quest 3 · 24/7',
  },
  {
    id: 'rayban',
    labelAr: 'نظارة Meta Ray-Ban',
    labelEn: 'Meta Ray-Ban Glasses',
    name: 'Meta Smart Glasses',
    details: 'Connected via Meta View',
    state: 'Active on Meta Ray-Ban VR',
  },
  {
    id: 'quest3s',
    labelAr: 'Meta Quest 3S',
    labelEn: 'Meta Quest 3S',
    name: 'Meta Quest 3S',
    details: 'Mixed Reality Session',
    state: 'Exploring VR Space · 24/7',
  },
  {
    id: 'quest2',
    labelAr: 'Meta Quest 2',
    labelEn: 'Meta Quest 2',
    name: 'Oculus Quest 2',
    details: 'PCVR / Standalone Mode',
    state: 'ايجيس VR Link',
  },
] as const;

export function MetaVrTab({
  locale,
  user,
  savedTokens,
  selectedSavedTokenId,
  onSelectSavedTokenId,
  onTokensChanged,
  onRequireAuth,
}: MetaVrTabProps) {
  const userTokens = savedTokens.filter((t) => t.tokenType === 'user');
  const availableTokens = userTokens.length > 0 ? userTokens : savedTokens;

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

  const [presetId, setPresetId] = useState<string>('quest3');
  const [onlineStatus, setOnlineStatus] = useState<DiscordOnlineStatus>('online');
  const [name, setName] = useState('Meta Quest 3 VR');
  const [details, setDetails] = useState('Inside Meta Horizon World');
  const [state, setState] = useState('Playing via Meta Quest 3 · 24/7');
  const [useTimestamps, setUseTimestamps] = useState(true);

  const [statuses, setStatuses] = useState<DiscordAccountStatusConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadStatuses = useCallback(async () => {
    if (!user) {
      setStatuses([]);
      return;
    }
    setLoading(true);
    try {
      const res = await api.getAccountStatuses();
      setStatuses(res.statuses);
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

  const vrStatuses = statuses.filter((s) => s.platformHint === 'vr');
  const selectedTokenObj = availableTokens.find((t) => t.id === pickedTokenId);

  const selectPreset = (preset: (typeof VR_PRESETS)[number]) => {
    setPresetId(preset.id);
    setName(preset.name);
    setDetails(preset.details);
    setState(preset.state);
  };

  const handleActivateVr = async (e: React.FormEvent) => {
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
          : { token: rawToken.trim(), label: tokenLabel.trim() || 'Meta VR Account' };

      const res = await api.saveAccountStatus({
        ...payload,
        enabled: true,
        onlineStatus,
        activityType: 0,
        platformHint: 'vr',
        name: name.trim() || 'Meta Quest 3 VR',
        details: details.trim(),
        state: state.trim(),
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
          ? 'تم تفعيل وضع نظارة ميتا VR على حسابك في دسكورد بنجاح وسيبقى شغالاً 24/7 حتى بعد إغلاق الموقع.'
          : 'Real Meta Quest VR status activated on your Discord account 24/7.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to activate Meta Quest VR status');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVr = async (cfg: DiscordAccountStatusConfig) => {
    try {
      await api.saveAccountStatus({
        savedTokenId: cfg.savedTokenId,
        enabled: !cfg.enabled,
        onlineStatus: cfg.onlineStatus,
        activityType: cfg.activityType,
        platformHint: 'vr',
        name: cfg.name,
        details: cfg.details,
        state: cfg.state,
        useTimestamps: cfg.useTimestamps,
      });
      await loadStatuses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update VR status');
    }
  };

  const handleDeleteVr = async (tokenId: string) => {
    try {
      await api.deleteAccountStatus(tokenId);
      await loadStatuses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove VR status');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* VR Control Form */}
        <form
          onSubmit={handleActivateVr}
          className="lg:col-span-7 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[var(--brand-accent)]/15 border border-[var(--brand-accent)]/30 flex items-center justify-center text-[var(--brand-accent)]">
                <Glasses className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  {locale === 'ar'
                    ? 'تفعيل شارة ونظام نظارة ميتا الحقيقي (Meta Quest VR)'
                    : 'Real Meta Quest VR Badge & Discord Status'}
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {locale === 'ar'
                    ? 'يتصل بحسابك عبر بوابة Discord VR الرسمية ليظهر رمز النظارة بجانب اسمك 24/7'
                    : 'Connects via Discord VR Gateway properties so the VR headset badge appears live 24/7'}
                </p>
              </div>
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
                {locale === 'ar' ? 'توكن حساب جديد' : 'New Account Token'}
              </button>
            </div>
          </div>

          {!user ? (
            <div className="p-4 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-[var(--text-muted)]">
                {locale === 'ar'
                  ? 'سجّل الدخول لحفظ حسابك وتشغيل شارة نظارة ميتا 24/7 بدون انقطاع.'
                  : 'Sign in to save your token and run Meta Quest VR 24/7.'}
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
                {locale === 'ar' ? 'اختر حساب دسكورد المحفوظ' : 'Select Saved Discord Account'}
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
                    [{tok.tokenType === 'user' ? 'USER' : 'BOT'}] {tok.label} · @{tok.username} ({tok.tokenMasked})
                  </option>
                ))}
              </select>
              {selectedTokenObj?.tokenType === 'bot' && (
                <p className="text-[11px] text-amber-300">
                  {locale === 'ar'
                    ? 'لإظهار علامة نظارة ميتا الحقيقية على بروفايلك الشخصي يُنصح باختيار توكن حساب شخصي (User).'
                    : 'Use a personal Discord Account token (User) for the live profile VR headset badge.'}
                </p>
              )}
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
                    ? 'الصق توكن حساب دسكورد (يُحفظ مشفراً تلقائياً)...'
                    : 'Paste Discord Account Token (auto-saved encrypted)...'
                }
                className="sm:col-span-8 px-3 py-2.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                dir="ltr"
              />
              <input
                type="text"
                maxLength={40}
                value={tokenLabel}
                onChange={(e) => setTokenLabel(e.target.value)}
                placeholder={locale === 'ar' ? 'اسم الحساب (اختياري)' : 'Label (Optional)'}
                className="sm:col-span-4 px-3 py-2.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
            </div>
          )}

          {/* Headset Model Presets */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[var(--text-muted)]">
              {locale === 'ar' ? 'نوع نظارة ميتا / الـ VR' : 'Headset Preset'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {VR_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => selectPreset(preset)}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap truncate ${
                    presetId === preset.id
                      ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--text-primary)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {locale === 'ar' ? preset.labelAr : preset.labelEn}
                </button>
              ))}
            </div>
          </div>

          {/* Online Presence Indicator */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[var(--text-muted)]">
              {locale === 'ar' ? 'حالة الاتصال (لتظهر شارة النظارة خضراء/صفراء)' : 'Online Presence'}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'online', ar: 'متصل (Online)', en: 'Online', dot: '#23a55a' },
                  { id: 'idle', ar: 'خامل (Idle)', en: 'Idle', dot: '#f0b232' },
                  { id: 'dnd', ar: 'عدم الإزعاج (DND)', en: 'Do Not Disturb', dot: '#f23f43' },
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
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: st.dot }} />
                  <span>{locale === 'ar' ? st.ar : st.en}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Activity Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[var(--text-muted)]">
                {locale === 'ar' ? 'اسم الجهاز / النشاط' : 'Headset / Activity'}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[var(--text-muted)]">
                {locale === 'ar' ? 'السطر الأول (Details)' : 'Details'}
              </label>
              <input
                type="text"
                maxLength={120}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[var(--text-muted)]">
                {locale === 'ar' ? 'السطر الثاني (State)' : 'State'}
              </label>
              <input
                type="text"
                maxLength={120}
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer">
            <input
              type="checkbox"
              checked={useTimestamps}
              onChange={(e) => setUseTimestamps(e.target.checked)}
              className="accent-[var(--brand-accent)]"
            />
            <span>
              {locale === 'ar'
                ? 'تفعيل عداد وقت جلسة الـ VR المباشر على البروفايل'
                : 'Display live VR session timer on Discord profile'}
            </span>
          </label>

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
            <Glasses className="w-4 h-4" />
            <span>
              {saving
                ? '...'
                : locale === 'ar'
                  ? 'تفعيل نظارة ميتا VR على حسابك 24/7'
                  : 'Activate Real Meta Quest VR Status 24/7'}
            </span>
          </button>
        </form>

        {/* Live Discord VR Badge Preview + Active VR Sessions */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[#111214] p-5 text-[#dbdee1] space-y-4">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase text-[#949ba4]">
              <span>{locale === 'ar' ? 'معاينة شارة نظارة ميتا على دسكورد' : 'Discord VR Badge Preview'}</span>
              <span className="text-emerald-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                Meta Quest VR
              </span>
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
                  <div
                    className="w-5 h-5 rounded-full bg-[#1e1f22] border border-[#1e1f22] flex items-center justify-center absolute -bottom-0.5 -end-0.5"
                    title="Discord VR Connected"
                  >
                    <Glasses
                      className="w-3.5 h-3.5"
                      style={{
                        color:
                          onlineStatus === 'online'
                            ? '#23a55a'
                            : onlineStatus === 'idle'
                              ? '#f0b232'
                              : '#f23f43',
                      }}
                    />
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-white truncate">
                      {selectedTokenObj?.label || selectedTokenObj?.username || 'Your Account'}
                    </span>
                    <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-[#dc2626] text-white">
                      VR QUEST
                    </span>
                  </div>
                  <div className="text-xs text-[#949ba4]">Playing {name || 'Meta Quest 3 VR'}</div>
                </div>
              </div>

              <div className="rounded-lg bg-[#2b2d31] p-3 flex items-center gap-3 border border-white/5">
                <div className="w-11 h-11 rounded-lg bg-[#dc2626]/20 border border-[#dc2626]/30 flex items-center justify-center text-red-400 shrink-0">
                  <Glasses className="w-5 h-5" />
                </div>
                <div className="min-w-0 text-xs space-y-0.5">
                  <div className="font-bold text-white truncate">{name || 'Meta Quest 3 VR'}</div>
                  {details && <div className="text-[#dbdee1] truncate">{details}</div>}
                  {state && <div className="text-[#949ba4] truncate">{state}</div>}
                  {useTimestamps && <div className="text-[11px] font-mono text-emerald-400">00:18 elapsed</div>}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                <KeyRound className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>
                  {locale === 'ar'
                    ? `حسابات نظارة ميتا النشطة (${vrStatuses.length})`
                    : `Active Meta VR Accounts (${vrStatuses.length})`}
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

            {vrStatuses.length === 0 ? (
              <div className="p-3 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
                {locale === 'ar'
                  ? 'لا يوجد حساب مفعل بوضع VR بعد. اختر حسابك واضغط تفعيل لتظهر النظارة فوراً.'
                  : 'No VR sessions active yet. Select an account and click Activate.'}
              </div>
            ) : (
              <div className="space-y-2">
                {vrStatuses.map((s) => {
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
                          META QUEST VR · {s.onlineStatus.toUpperCase()} · {s.statusState}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleVr(s)}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                            s.enabled
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          <Power className="w-3 h-3 inline me-1" />
                          {s.enabled ? (locale === 'ar' ? 'نشطة' : 'ON') : locale === 'ar' ? 'متوقفة' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVr(s.savedTokenId)}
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
    </div>
  );
}
