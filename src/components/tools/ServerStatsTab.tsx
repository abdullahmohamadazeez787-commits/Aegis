import { useEffect, useState } from 'react';
import { BarChart3, Crown, KeyRound, RefreshCw, Shield, Users } from 'lucide-react';
import type {
  DiscordGuildSummary,
  DiscordServerStats,
  Locale,
  PublicUser,
  SavedDiscordToken,
} from '../../types/cloud';
import { api } from '../../lib/api';

interface ServerStatsTabProps {
  locale: Locale;
  user: PublicUser | null;
  savedTokens: SavedDiscordToken[];
  selectedSavedTokenId: string;
  allGuilds: DiscordGuildSummary[];
  onSelectSavedTokenId: (id: string) => void;
  onTokensChanged: () => void;
  onRequireAuth: () => void;
}

export function ServerStatsTab({
  locale,
  user,
  savedTokens,
  selectedSavedTokenId,
  allGuilds,
  onSelectSavedTokenId,
  onTokensChanged,
  onRequireAuth,
}: ServerStatsTabProps) {
  const [tokenSource, setTokenSource] = useState<'saved' | 'new'>(() =>
    savedTokens.length > 0 ? 'saved' : 'new'
  );
  const [pickedTokenId, setPickedTokenId] = useState<string>(selectedSavedTokenId || savedTokens[0]?.id || '');
  const [rawToken, setRawToken] = useState('');
  const [guildMode, setGuildMode] = useState<'list' | 'manual'>(() =>
    allGuilds.length > 0 ? 'list' : 'manual'
  );
  const [guildId, setGuildId] = useState(allGuilds[0]?.id || '');

  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<DiscordServerStats | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      if (!guildId) setGuildId(allGuilds[0].id);
      setGuildMode('list');
    }
  }, [allGuilds.length]);

  const handleFetchStats = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!guildId.trim()) {
      setError(locale === 'ar' ? 'اختر السيرفر أو أدخل الـ Server ID.' : 'Select or enter a Server ID.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const auth =
        tokenSource === 'saved' && pickedTokenId
          ? { savedTokenId: pickedTokenId }
          : { token: rawToken.trim() };

      const res = await api.fetchDiscordServerStats({
        ...auth,
        guildId: guildId.trim(),
      });
      setStats(res.stats);
      if (res.savedToken) {
        setPickedTokenId(res.savedToken.id);
        onSelectSavedTokenId(res.savedToken.id);
        setTokenSource('saved');
        setRawToken('');
        onTokensChanged();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch live server stats');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleFetchStats}
        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[var(--brand-accent)]" />
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {locale === 'ar'
                ? 'إحصائيات السيرفر الحية عن طريق التوكن (الأعضاء، الرومات، الرتب، البوستات)'
                : 'Live Discord Server Statistics via Saved/New Token'}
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
                ? 'سجّل الدخول لجلب إحصائيات السيرفر الحية وحفظ توكنك دائماً.'
                : 'Sign in to inspect real server statistics and auto-save your token.'}
            </span>
            <button
              type="button"
              onClick={onRequireAuth}
              className="px-3.5 py-1.5 font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
            >
              {locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-5 space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-muted)]">
                <KeyRound className="w-3.5 h-3.5 inline me-1" />
                {locale === 'ar' ? 'التوكن (يُحفظ تلقائياً في حسابك)' : 'Token (Auto-saved)'}
              </label>
              {tokenSource === 'saved' && savedTokens.length > 0 ? (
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
              ) : (
                <input
                  type="password"
                  required
                  value={rawToken}
                  onChange={(e) => setRawToken(e.target.value)}
                  placeholder={
                    locale === 'ar'
                      ? 'أدخل توكن البوت أو الحساب (سيُحفظ تلقائياً)...'
                      : 'Discord Bot or User Token...'
                  }
                  className="w-full px-3 py-2.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  dir="ltr"
                />
              )}
            </div>

            <div className="lg:col-span-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>{locale === 'ar' ? 'السيرفر (Server / ID)' : 'Target Server'}</span>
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
              {guildMode === 'list' && allGuilds.length > 0 ? (
                <select
                  value={guildId}
                  onChange={(e) => setGuildId(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                >
                  {allGuilds.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.id})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  value={guildId}
                  onChange={(e) => setGuildId(e.target.value)}
                  placeholder="Server ID (e.g. 1540336262819610648)"
                  className="w-full px-3 py-2.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  dir="ltr"
                />
              )}
            </div>

            <div className="lg:col-span-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>{loading ? '...' : locale === 'ar' ? 'جلب الإحصائيات' : 'Fetch Stats'}</span>
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
            {error}
          </div>
        )}
      </form>

      {stats && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-6">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
            <div className="flex items-center gap-3">
              {stats.iconUrl ? (
                <img
                  src={stats.iconUrl}
                  alt={stats.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-xl object-cover border border-[var(--border-hairline)]"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--brand-accent)] font-bold text-lg">
                  {stats.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">{stats.name}</h3>
                <div className="text-xs font-mono text-[var(--text-muted)]" dir="ltr">
                  ID: {stats.id} · Boost Level {stats.boostTier} ({stats.boostCount} Boosts)
                  {stats.vanityUrlCode ? ` · discord.gg/${stats.vanityUrlCode}` : ''}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-mono">
              <span className="px-3 py-1.5 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
                Verification: {stats.verificationLevel}
              </span>
              {typeof stats.invitesCount === 'number' && (
                <span className="px-3 py-1.5 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
                  Invites: {stats.invitesCount}
                </span>
              )}
              {typeof stats.bansCount === 'number' && (
                <span className="px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300">
                  Bans: {stats.bansCount}
                </span>
              )}
            </div>
          </div>

          {/* Primary KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: locale === 'ar' ? 'إجمالي الأعضاء' : 'Total Members', value: stats.memberCount },
              { label: locale === 'ar' ? 'المتصلون الآن' : 'Online Now', value: stats.onlineCount },
              { label: locale === 'ar' ? 'عدد الرتب' : 'Roles', value: stats.rolesCount },
              { label: locale === 'ar' ? 'مجموع القنوات' : 'Channels', value: stats.channelsTotal },
              { label: locale === 'ar' ? 'الإيموجيز' : 'Emojis', value: stats.emojisCount },
              { label: locale === 'ar' ? 'الستيكرز' : 'Stickers', value: stats.stickersCount },
            ].map((item) => (
              <div
                key={item.label}
                className="p-4 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-1"
              >
                <div className="text-[11px] text-[var(--text-muted)]">{item.label}</div>
                <div className="text-xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                  {item.value.toLocaleString()}
                </div>
              </div>
            ))}
          </div>

          {/* Channels Breakdown */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
              <Users className="w-4 h-4 text-[var(--brand-accent)]" />
              <span>{locale === 'ar' ? 'تفصيل القنوات والغرف' : 'Channels Breakdown'}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
              {[
                { label: locale === 'ar' ? 'أقسام (Categories)' : 'Categories', v: stats.categoriesCount },
                { label: locale === 'ar' ? 'كتابية (Text)' : 'Text', v: stats.textChannelsCount },
                { label: locale === 'ar' ? 'صوتية (Voice)' : 'Voice', v: stats.voiceChannelsCount },
                { label: locale === 'ar' ? 'مسرح (Stage)' : 'Stage', v: stats.stageChannelsCount },
                { label: locale === 'ar' ? 'منتديات (Forum)' : 'Forum', v: stats.forumChannelsCount },
                { label: locale === 'ar' ? 'إعلانات (News)' : 'News', v: stats.announcementChannelsCount },
              ].map((ch) => (
                <div
                  key={ch.label}
                  className="px-3 py-2.5 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex items-center justify-between"
                >
                  <span className="text-[var(--text-muted)]">{ch.label}</span>
                  <span className="font-mono font-bold text-[var(--text-primary)]">{ch.v}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Roles Grid */}
          {stats.topRoles.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                <Crown className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>
                  {locale === 'ar'
                    ? `أبرز الرتب في السيرفر (إجمالي ${stats.rolesCount})`
                    : `Server Roles (${stats.rolesCount} total)`}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {stats.topRoles.map((role) => (
                  <span
                    key={role.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: role.colorHex || '#99aab5' }}
                    />
                    <span>{role.name}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Features */}
          {stats.features.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                <Shield className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>{locale === 'ar' ? 'ميزات السيرفر المفعلة' : 'Enabled Guild Features'}</span>
              </div>
              <div className="flex flex-wrap gap-1.5" dir="ltr">
                {stats.features.map((feat) => (
                  <span
                    key={feat}
                    className="px-2 py-0.5 rounded bg-[var(--bg-soft)] border border-[var(--border-hairline)] text-[10px] font-mono text-[var(--text-muted)]"
                  >
                    {feat}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
