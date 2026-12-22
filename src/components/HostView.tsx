import { useState } from 'react';
import { Check, Cpu, FolderOpen, HardDrive, Shield, X } from 'lucide-react';
import type { HostPlan, Locale, PublicUser, ServiceCategory } from '../types/cloud';
import { HOST_PLANS, REGIONS } from '../data/catalog';
import { COPY } from '../data/i18n';
import { api } from '../lib/api';

interface HostViewProps {
  locale: Locale;
  mode: 'paid' | 'free';
  user: PublicUser | null;
  onRequireAuth: () => void;
  onDeployed: (newBalance: number) => void;
  onOpenMyServers?: () => void;
}

export function HostView({
  locale,
  mode,
  user,
  onRequireAuth,
  onDeployed,
  onOpenMyServers,
}: HostViewProps) {
  const t = COPY[locale];
  const [filter, setFilter] = useState<'all' | ServiceCategory>('all');
  const [selectedPlan, setSelectedPlan] = useState<HostPlan | null>(null);
  const [serverName, setServerName] = useState('');
  const [region, setRegion] = useState(user?.preferredRegion || 'bgw-1');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const visiblePlans = HOST_PLANS.filter((plan) => {
    if (mode === 'free') return Boolean(plan.isFree);
    if (plan.isFree) return false;
    if (filter === 'all') return true;
    return plan.category === filter;
  });

  const categories: { id: 'all' | ServiceCategory; label: string }[] = [
    { id: 'all', label: t.host.all },
    { id: 'vps', label: t.host.vps },
    { id: 'game', label: t.host.game },
    { id: 'bot-host', label: t.host.botHost },
    { id: 'web', label: t.host.web },
  ];

  const handleOpenDeploy = (plan: HostPlan) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    setServerName('');
    setRegion(user.preferredRegion || 'bgw-1');
    setSelectedPlan(plan);
  };

  const handleConfirmDeploy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await api.deployService(selectedPlan.id, region, serverName.trim());
      setSelectedPlan(null);
      onDeployed(res.balance);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Deployment failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-[1200px] px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[var(--border-hairline)] pb-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            {mode === 'free' ? t.host.freeHeading : t.host.heading}
          </h1>
          <p className="text-sm text-[var(--text-muted)] max-w-[65ch]">
            {mode === 'free' ? t.host.freeSubheading : t.host.subheading}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user && onOpenMyServers && (
            <button
              type="button"
              onClick={onOpenMyServers}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>
                {locale === 'ar'
                  ? 'إدارة خوادمي (رفع الملفات والإعدادات)'
                  : 'Manage Servers (Files & Settings)'}
              </span>
            </button>
          )}

          {mode === 'paid' && (
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFilter(cat.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === cat.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {visiblePlans.map((plan) => {
          const features = locale === 'ar' ? plan.featuresAr : plan.featuresEn;
          return (
            <div
              key={plan.id}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between space-y-6"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[var(--text-muted)] font-mono uppercase">
                      {plan.category}
                    </div>
                    <h2 className="text-lg font-bold text-[var(--text-primary)] mt-1">
                      {locale === 'ar' ? plan.nameAr : plan.nameEn}
                    </h2>
                  </div>
                  <div className="text-end shrink-0">
                    <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                      {plan.isFree ? t.host.freeLabel : `${plan.priceMonthly.toFixed(2)} AGC`}
                    </div>
                    {!plan.isFree && (
                      <div className="text-xs text-[var(--text-muted)]">{t.host.perMonth}</div>
                    )}
                  </div>
                </div>

                {/* Spec summary with clean hairline dividers */}
                <div className="grid grid-cols-3 gap-2 py-3 border-y border-[var(--border-hairline)] text-xs">
                  <div className="space-y-0.5">
                    <div className="text-[var(--text-muted)] flex items-center gap-1">
                      <Cpu className="w-3 h-3" />
                      <span>CPU</span>
                    </div>
                    <div className="font-mono font-semibold text-[var(--text-primary)] truncate">
                      {plan.cpu}
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-[var(--text-muted)]">RAM</div>
                    <div className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                      {plan.ramGb} GB
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-[var(--text-muted)] flex items-center gap-1">
                      <HardDrive className="w-3 h-3" />
                      <span>NVMe</span>
                    </div>
                    <div className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                      {plan.storageGb} GB
                    </div>
                  </div>
                </div>

                <div className="text-xs text-[var(--text-muted)] flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5 text-[var(--brand-accent)] shrink-0" />
                  <span>
                    {plan.ddos} · {plan.bandwidth}
                  </span>
                </div>

                <ul className="space-y-2 text-sm text-[var(--text-muted)]">
                  {features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[var(--brand-accent)] mt-0.5 shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleOpenDeploy(plan)}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[42px]"
              >
                {plan.isFree ? t.host.deployFreeBtn : t.host.deployBtn}
              </button>
            </div>
          );
        })}
      </div>

      {/* Deployment Modal */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[var(--text-primary)]">
                {locale === 'ar' ? selectedPlan.nameAr : selectedPlan.nameEn}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmDeploy} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-muted)]">
                  {locale === 'ar' ? 'اسم الخادم' : 'Server Hostname'}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={serverName}
                  onChange={(e) => setServerName(e.target.value)}
                  placeholder={t.host.serverNamePlaceholder}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-accent)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-muted)]">
                  {t.host.regionLabel}
                </label>
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-accent)]"
                >
                  {REGIONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {locale === 'ar' ? r.nameAr : r.nameEn} ({r.pingEstimate})
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3.5 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex items-center justify-between text-sm">
                <span className="text-[var(--text-muted)]">
                  {locale === 'ar' ? 'التكلفة الفورية' : 'Due Now'}
                </span>
                <span className="font-mono tabular-nums font-bold text-[var(--text-primary)]">
                  {selectedPlan.isFree ? '0.00 AGC' : `${selectedPlan.priceMonthly.toFixed(2)} AGC`}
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
                      ? 'جاري النشر...'
                      : 'Provisioning...'
                    : t.host.confirmDeploy}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPlan(null)}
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
