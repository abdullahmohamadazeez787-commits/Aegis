import { useEffect, useState } from 'react';
import { Bot, Check, X } from 'lucide-react';
import type { BotTemplate, Locale, PublicUser, SavedDiscordToken } from '../types/cloud';
import { BOT_TEMPLATES } from '../data/catalog';
import { COPY } from '../data/i18n';
import { api } from '../lib/api';
import { notifyWorkspaceMutated } from '../lib/cloudSync';

interface MakerViewProps {
  locale: Locale;
  user: PublicUser | null;
  onRequireAuth: () => void;
  onCreated: (newBalance: number) => void;
}

export function MakerView({ locale, user, onRequireAuth, onCreated }: MakerViewProps) {
  const t = COPY[locale];
  const [platform, setPlatform] = useState<'all' | 'discord' | 'telegram'>('all');
  const [selectedTemplate, setSelectedTemplate] = useState<BotTemplate | null>(null);
  const [botName, setBotName] = useState('');
  const [botToken, setBotToken] = useState('');
  const [savedTokens, setSavedTokens] = useState<SavedDiscordToken[]>([]);
  const [selectedSavedTokenId, setSelectedSavedTokenId] = useState('');
  const [prefix, setPrefix] = useState('!');
  const [activityText, setActivityText] = useState('ايجيس');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [myBotsCount, setMyBotsCount] = useState(0);
  const isOwner = user?.role === 'owner';
  const reachedFreeLimit = Boolean(user && !isOwner && myBotsCount >= 3);

  useEffect(() => {
    if (!user) {
      setSavedTokens([]);
      setSelectedSavedTokenId('');
      setMyBotsCount(0);
      return;
    }
    api
      .listSavedTokens()
      .then((res) => {
        const botToks = res.tokens.filter((tok) => tok.tokenType === 'bot');
        setSavedTokens(botToks);
        setSelectedSavedTokenId((prev) =>
          prev && botToks.some((tok) => tok.id === prev) ? prev : botToks[0]?.id || ''
        );
      })
      .catch(() => setSavedTokens([]));
    api
      .listBots()
      .then((res) => setMyBotsCount(res.bots.length))
      .catch(() => undefined);
  }, [user?.id]);

  const visibleTemplates = BOT_TEMPLATES.filter(
    (tpl) => !tpl.ownerOnly && (platform === 'all' ? true : tpl.platform === platform)
  );

  const handleOpenCreate = (tpl: BotTemplate) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    setBotName('');
    setBotToken('');
    setSelectedSavedTokenId(
      tpl.platform === 'discord' ? savedTokens[0]?.id || '' : ''
    );
    setPrefix(tpl.defaultPrefix);
    setActivityText('ايجيس');
    setSelectedTemplate(tpl);
    api
      .listSavedTokens()
      .then((res) => {
        const botToks = res.tokens.filter((tok) => tok.tokenType === 'bot');
        setSavedTokens(botToks);
        if (tpl.platform === 'discord') {
          setSelectedSavedTokenId((prev) =>
            prev && botToks.some((tok) => tok.id === prev) ? prev : botToks[0]?.id || ''
          );
        }
      })
      .catch(() => undefined);
  };

  const handleConfirmCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemplate) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await api.createBot({
        templateId: selectedTemplate.id,
        name: botName.trim(),
        token: botToken.trim(),
        ...(selectedSavedTokenId && !botToken.trim() ? { savedTokenId: selectedSavedTokenId } : {}),
        prefix: prefix.trim() || selectedTemplate.defaultPrefix,
        activityText: activityText.trim() || 'ايجيس',
      });
      setSelectedTemplate(null);
      notifyWorkspaceMutated();
      onCreated(res.balance);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create bot');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-[1200px] px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[var(--border-hairline)] pb-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            {t.maker.heading}
          </h1>
          <p className="text-sm text-[var(--text-muted)] max-w-[65ch]">{t.maker.subheading}</p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] self-start">
          {(
            [
              { id: 'all', label: t.maker.all },
              { id: 'discord', label: t.maker.discord },
              { id: 'telegram', label: t.maker.telegram },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPlatform(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                platform === item.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {user && !isOwner && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[var(--text-muted)]">
            {locale === 'ar'
              ? 'جميع البوتات مجانية للأعضاء · الحد الأقصى 3 بوتات ثابتة (ممنوع الزيادة أو النقصان أو الحذف) والتعديل على الأوامر أو الصورة أو رابط الموقع أو البادئة (!) لبوتك فقط.'
              : 'All bots are free for members · Strictly 3 fixed bots max (no extra, decrease, or delete). Members can edit commands, avatar image, website URL, or prefix (!) only.'}
          </div>
          <span
            className={`text-xs font-mono tabular-nums font-bold ${
              reachedFreeLimit ? 'text-amber-400' : 'text-emerald-400'
            }`}
            dir="ltr"
          >
            {myBotsCount} / 3 {locale === 'ar' ? 'بوت' : 'BOTS'}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {visibleTemplates.map((tpl) => (
          <div
            key={tpl.id}
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between space-y-6"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
                    <span className="capitalize">{tpl.platform}</span>
                    <span>·</span>
                    <span>{tpl.categoryKey}</span>
                  </div>
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    {locale === 'ar' ? tpl.nameAr : tpl.nameEn}
                  </h2>
                </div>
                <div className="text-end shrink-0">
                  <div className="text-xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                    {tpl.priceMonthly === 0 ? t.host.freeLabel : `${tpl.priceMonthly.toFixed(2)} AGC`}
                  </div>
                  {tpl.priceMonthly > 0 && (
                    <div className="text-xs text-[var(--text-muted)]">{t.host.perMonth}</div>
                  )}
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                {locale === 'ar' ? tpl.descriptionAr : tpl.descriptionEn}
              </p>

              <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
                <div className="text-xs font-medium text-[var(--text-muted)]">
                  {locale === 'ar' ? 'الوحدات المضمنة' : 'Included Modules'}
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs text-[var(--text-primary)]">
                  {tpl.modules.map((mod) => (
                    <div key={mod} className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-[var(--brand-accent)] shrink-0" />
                      <span className="truncate">{mod}</span>
                    </div>
                  ))}
                </div>
                <div className="pt-2 text-[11px] font-mono text-[var(--brand-accent)]" dir="ltr">
                  {tpl.id === 'discord-music-hd' && `Luna + SoundCloud · ${tpl.defaultPrefix}p <song/URL> · ${tpl.defaultPrefix}join · ${tpl.defaultPrefix}247 · Voice & Web Audio`}
                  {tpl.id === 'discord-system-pro' && `185+ Real Cmds · ${tpl.defaultPrefix}bc · ${tpl.defaultPrefix}obc · ${tpl.defaultPrefix}rolebc · ${tpl.defaultPrefix}gstart · ${tpl.defaultPrefix}ban · ${tpl.defaultPrefix}antilink`}
                  {tpl.id === 'discord-tickets-v2' && `Private Rooms · Staff Roles · Logs · Button / Select / Normal · ${tpl.defaultPrefix}pn · ${tpl.defaultPrefix}t`}
                  {tpl.id === 'discord-ai-pro' && `Open AI · ${tpl.defaultPrefix}ai <ask> · ${tpl.defaultPrefix}imagine <prompt> · Auto-Reply Channels`}
                  {tpl.id === 'discord-shop-auto' && `${tpl.defaultPrefix}sh · ${tpl.defaultPrefix}d · ${tpl.defaultPrefix}by · ${tpl.defaultPrefix}tr · ${tpl.defaultPrefix}bal`}
                  {tpl.id === 'discord-games-hub' && `Games Exclusive · ${tpl.defaultPrefix}xo · ${tpl.defaultPrefix}bj · ${tpl.defaultPrefix}rps · ${tpl.defaultPrefix}guess · ${tpl.defaultPrefix}cf · ${tpl.defaultPrefix}slots`}
                  {tpl.id === 'telegram-support-bot' && `/m · /sh · /o · /d · Inline Menus & Support`}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={reachedFreeLimit}
              onClick={() => handleOpenCreate(tpl)}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[42px] disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {reachedFreeLimit
                ? locale === 'ar'
                  ? 'اكتمل حد العضو (3/3)'
                  : 'Member Limit (3/3)'
                : t.maker.createBtn}
            </button>
          </div>
        ))}
      </div>

      {selectedTemplate && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[var(--text-primary)]">
                {locale === 'ar' ? selectedTemplate.nameAr : selectedTemplate.nameEn}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedTemplate(null)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmCreate} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-muted)]">
                  {t.maker.botNameLabel}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={botName}
                  onChange={(e) => setBotName(e.target.value)}
                  placeholder="AEGIS Guard Bot"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-accent)]"
                />
              </div>

              {selectedTemplate.platform === 'discord' && savedTokens.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--text-muted)]">
                    {locale === 'ar'
                      ? 'استخدام توكن محفوظ مسبقاً (أو أدخل توكن جديد بالأسفل)'
                      : 'Reuse a Saved Discord Token (or enter a new one below)'}
                  </label>
                  <select
                    value={selectedSavedTokenId}
                    onChange={(e) => {
                      setSelectedSavedTokenId(e.target.value);
                      if (e.target.value) setBotToken('');
                    }}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  >
                    <option value="">
                      {locale === 'ar' ? 'إدخال توكن جديد يدوياً' : 'Enter new token manually'}
                    </option>
                    {savedTokens.map((tok) => (
                      <option key={tok.id} value={tok.id}>
                        {tok.label} (@{tok.username} · {tok.tokenMasked})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-muted)]">
                  {t.maker.tokenLabel}
                </label>
                <input
                  type="password"
                  value={botToken}
                  onChange={(e) => {
                    setBotToken(e.target.value);
                    if (e.target.value.trim()) setSelectedSavedTokenId('');
                  }}
                  placeholder={t.maker.tokenPlaceholder}
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-accent)]"
                />
                <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                  {locale === 'ar'
                    ? 'يُحفظ التوكن مشفراً بشكل دائم حتى بعد إيقاف أو إعادة تشغيل الخادم، ويمكنك إعادة استخدامه مباشرة في الخدمات.'
                    : 'Your token is encrypted and preserved permanently across restarts, and reusable across Discord Services.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--text-muted)]">
                    {t.maker.prefixLabel}
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={prefix}
                    onChange={(e) => setPrefix(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-accent)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--text-muted)]">
                    {t.maker.activityLabel}
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={activityText}
                    onChange={(e) => setActivityText(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-accent)]"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex items-center justify-between text-sm">
                <span className="text-[var(--text-muted)]">
                  {locale === 'ar' ? 'التكلفة الشهرية' : 'Monthly Cost'}
                </span>
                <span className="font-mono tabular-nums font-bold text-[var(--text-primary)]">
                  {selectedTemplate.priceMonthly === 0 ? t.host.freeLabel : `${selectedTemplate.priceMonthly.toFixed(2)} AGC`}
                </span>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? locale === 'ar'
                      ? 'جاري الإنشاء...'
                      : 'Deploying...'
                    : t.maker.confirmCreate}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTemplate(null)}
                  className="py-2.5 px-4 text-sm font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer"
                >
                  {t.host.cancel}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
