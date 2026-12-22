import { useCallback, useEffect, useState } from 'react';
import { Check, Clock, Download, Mail, Rocket, ShoppingBag, XCircle } from 'lucide-react';
import type {
  CloudService,
  Locale,
  PublicUser,
  StoreItem,
  StorePurchase,
  StorePurchaseRequest,
} from '../types/cloud';
import { STORE_ITEMS } from '../data/catalog';
import { api } from '../lib/api';

interface StoreViewProps {
  locale: Locale;
  user: PublicUser | null;
  onRequireAuth: () => void;
  onBalanceChange: (newBalance: number) => void;
}

export function StoreView({ locale, user, onRequireAuth, onBalanceChange }: StoreViewProps) {
  const [items, setItems] = useState<StoreItem[]>(STORE_ITEMS);
  const [purchases, setPurchases] = useState<StorePurchase[]>([]);
  const [requests, setRequests] = useState<StorePurchaseRequest[]>([]);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [services, setServices] = useState<CloudService[]>([]);
  const [category, setCategory] = useState<'all' | 'web' | 'bot' | 'game' | 'script'>('all');
  const [installTarget, setInstallTarget] = useState<Record<string, string>>({});
  const [buyerNotes, setBuyerNotes] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadStore = useCallback(async () => {
    try {
      const storeRes = await api.getStore();
      setItems(storeRes.items);
      setPurchases(storeRes.purchases);
      setRequests(storeRes.requests || []);
      setUnreadMessagesCount(storeRes.unreadMessagesCount || 0);
      if (user) {
        const srvRes = await api.listServices();
        setServices(srvRes.services);
      }
    } catch {
      // keep bundled catalog as fallback if API momentarily unreachable
    }
  }, [user]);

  useEffect(() => {
    void loadStore();
  }, [loadStore]);

  // Poll store state while logged in so Owner approvals unlock downloads immediately
  useEffect(() => {
    if (!user) return;
    const id = window.setInterval(() => {
      void loadStore();
    }, 8000);
    return () => window.clearInterval(id);
  }, [user, loadStore]);

  const handlePurchase = async (item: StoreItem) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setBusyId(item.id);
    setNotice(null);
    try {
      const note = (buyerNotes[item.id] || '').trim() || undefined;
      const res = await api.purchaseStoreItem(item.id, note);
      if (res.pendingApproval && res.request) {
        const createdReq = res.request;
        setRequests((prev) => [createdReq, ...prev.filter((r) => r.id !== createdReq.id)]);
        setBuyerNotes((prev) => ({ ...prev, [item.id]: '' }));
        onBalanceChange(res.balance);
        setNotice(
          res.message ||
            (locale === 'ar'
              ? `تم إرسال طلب شراء ${item.nameAr} إلى الأونر للمراجعة. سيصلك فوراً عند الموافقة أو يُعاد رصيدك مع رسالة بالخاص عند الرفض.`
              : `Purchase request for ${item.nameEn} sent for owner review.`)
        );
      } else if (res.purchase) {
        const delivered = res.purchase;
        setPurchases((prev) => [delivered, ...prev]);
        onBalanceChange(res.balance);
        setNotice(
          locale === 'ar'
            ? `تم شراء ${item.nameAr} بنجاح! مفتاح الترخيص: ${delivered.licenseKey}`
            : `Purchased ${item.nameEn}! License: ${delivered.licenseKey}`
        );
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Purchase failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleDownload = (item: StoreItem) => {
    const blob = new Blob([item.starterHtmlOrCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = item.fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleInstallToServer = async (item: StoreItem) => {
    const srvId = installTarget[item.id] || services[0]?.id;
    if (!srvId) {
      setNotice(
        locale === 'ar'
          ? 'أنشئ خادم استضافة أولاً للتثبيت عليه.'
          : 'Deploy a host server first to install.'
      );
      return;
    }
    setBusyId(item.id);
    try {
      const res = await api.installStoreItem(item.id, srvId);
      setNotice(
        locale === 'ar'
          ? `تم تثبيت الحزمة على خادمك! الرابط الحي: ${res.liveUrl}`
          : `Installed on your host server! Live URL: ${res.liveUrl}`
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Install failed');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = items.filter((i) => (category === 'all' ? true : i.category === category));
  const ownedIds = new Set(purchases.map((p) => p.itemId));

  return (
    <section className="mx-auto max-w-[1200px] px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[var(--border-hairline)] pb-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            {locale === 'ar'
              ? 'AEGIS Store — متجر الإضافات والقوالب'
              : 'AEGIS Store — Scripts & Starter Packs'}
          </h1>
          <p className="text-sm text-[var(--text-muted)] max-w-[65ch]">
            {locale === 'ar'
              ? 'أرسل طلب شراء لقوالب المواقع والسكربتات وحزم البوتات، وعند موافقة الأونر يصلك المنتج فوراً مع إشعار بالرسائل الخاصة والدسكورد.'
              : 'Submit purchase requests for templates, scripts, and bot packs—upon owner approval, delivery is instant with private inbox & Discord notification.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] self-start">
          {(
            [
              { id: 'all', label: locale === 'ar' ? 'الكل' : 'All' },
              { id: 'web', label: locale === 'ar' ? 'مواقع ويب' : 'Web' },
              { id: 'bot', label: locale === 'ar' ? 'بوتات' : 'Bots' },
              { id: 'game', label: locale === 'ar' ? 'ألعاب' : 'Games' },
              { id: 'script', label: locale === 'ar' ? 'سكربتات' : 'Scripts' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                category === tab.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {unreadMessagesCount > 0 && (
        <div className="p-3.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs font-medium text-amber-200 flex items-center gap-2">
          <Mail className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            {locale === 'ar'
              ? `لديك (${unreadMessagesCount}) رسالة خاصة جديدة بخصوص طلبات المتجر داخل تبويب "الرسائل الخاصة" في حسابك.`
              : `You have ${unreadMessagesCount} unread private store message(s) in your Account Inbox.`}
          </span>
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-lg border border-[var(--brand-accent)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)]">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((item) => {
          const isOwned = ownedIds.has(item.id);
          const purchaseRecord = purchases.find((p) => p.itemId === item.id);
          const pendingReq = requests.find((r) => r.itemId === item.id && r.status === 'pending');
          const rejectedReq = requests.find((r) => r.itemId === item.id && r.status === 'rejected');
          return (
            <div
              key={item.id}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-[var(--brand-accent)] uppercase">
                      {item.category} · v{item.version}
                    </div>
                    <h2 className="text-lg font-bold text-[var(--text-primary)] mt-0.5">
                      {locale === 'ar' ? item.nameAr : item.nameEn}
                    </h2>
                  </div>
                  <div className="text-xl font-bold font-mono tabular-nums text-[var(--text-primary)] shrink-0">
                    {item.price === 0
                      ? locale === 'ar'
                        ? 'مجاني'
                        : 'Free'
                      : `${item.price.toFixed(2)} AGC`}
                  </div>
                </div>

                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  {locale === 'ar' ? item.descAr : item.descEn}
                </p>

                <div className="text-xs font-mono text-[var(--text-muted)] flex items-center justify-between pt-2 border-t border-[var(--border-hairline)]">
                  <span>{item.fileName}</span>
                  <span className="tabular-nums">{item.downloads} downloads</span>
                </div>
              </div>

              {isOwned ? (
                <div className="space-y-2.5">
                  <div
                    className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-400 flex items-center gap-1.5"
                    dir="ltr"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{purchaseRecord?.licenseKey}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownload(item)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{locale === 'ar' ? 'تحميل الملف' : 'Download'}</span>
                    </button>
                    {services.length > 0 && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleInstallToServer(item)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
                      >
                        <Rocket className="w-3.5 h-3.5" />
                        <span>{locale === 'ar' ? 'تثبيت على خادمي' : 'Deploy to Host'}</span>
                      </button>
                    )}
                  </div>
                  {services.length > 1 && (
                    <select
                      value={installTarget[item.id] || services[0]?.id}
                      onChange={(e) =>
                        setInstallTarget((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                    >
                      {services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              ) : pendingReq ? (
                <div className="space-y-2">
                  <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200 space-y-1">
                    <div className="font-bold flex items-center gap-1.5 text-amber-300">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {locale === 'ar'
                          ? 'طلب الشراء قيد مراجعة الأونر'
                          : 'Purchase Request Pending Owner Approval'}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-amber-200/80" dir="ltr">
                      Order: {pendingReq.id}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {rejectedReq && (
                    <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-[11px] text-red-300 space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {locale === 'ar'
                            ? 'تم رفض الطلب السابق (تمت إعادة الرصيد — راجع الرسائل الخاصة)'
                            : 'Previous request declined (refunded — check Private Inbox)'}
                        </span>
                      </div>
                      {rejectedReq.ownerNote && (
                        <div className="text-red-200/90">{rejectedReq.ownerNote}</div>
                      )}
                    </div>
                  )}
                  {user && user.role !== 'owner' && (
                    <input
                      type="text"
                      value={buyerNotes[item.id] || ''}
                      onChange={(e) =>
                        setBuyerNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder={
                        locale === 'ar' ? 'ملاحظة للأونر (اختياري)...' : 'Note for owner (optional)...'
                      }
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                    />
                  )}
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handlePurchase(item)}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>
                      {item.price === 0
                        ? user?.role === 'owner'
                          ? locale === 'ar'
                            ? 'الحصول مجاناً'
                            : 'Get for Free'
                          : locale === 'ar'
                            ? 'إرسال طلب مجاني'
                            : 'Request Free Pack'
                        : user?.role === 'owner'
                          ? locale === 'ar'
                            ? `شراء فوري (${item.price.toFixed(2)} AGC)`
                            : `Purchase (${item.price.toFixed(2)} AGC)`
                          : locale === 'ar'
                            ? `إرسال طلب شراء (${item.price.toFixed(2)} AGC)`
                            : `Request Purchase (${item.price.toFixed(2)} AGC)`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
