import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Ban,
  Bot,
  CheckCircle2,
  Coins,
  Crown,
  Eye,
  Globe,
  LifeBuoy,
  Paintbrush,
  Plus,
  Search,
  Server,
  Shield,
  ShoppingBag,
  Trash2,
  Trophy,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type {
  CloudBot,
  Locale,
  OwnerOverview,
  OwnerUserInspection,
  PublicUser,
} from '../types/cloud';
import { OwnerBotsSuite } from './OwnerBotsSuite';
import { OwnerQuestsBotSection } from './OwnerQuestsBotSection';

type OwnerConsoleTab = 'overview' | 'orders' | 'studio' | 'quests' | 'users' | 'tickets';

interface OwnerDashboardProps {
  locale: Locale;
  currentUser: PublicUser;
  ownerData: OwnerOverview;
  ownerBalanceDrafts: Record<string, string>;
  setOwnerBalanceDrafts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  ownerTicketReplies: Record<string, string>;
  setOwnerTicketReplies: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  inspectedUser: OwnerUserInspection | null;
  setInspectedUser: React.Dispatch<React.SetStateAction<OwnerUserInspection | null>>;
  inspectLoadingId: string | null;
  banReasonDraft: string;
  setBanReasonDraft: React.Dispatch<React.SetStateAction<string>>;
  banGuildIdDraft: string;
  setBanGuildIdDraft: React.Dispatch<React.SetStateAction<string>>;
  banIpAlso: boolean;
  setBanIpAlso: React.Dispatch<React.SetStateAction<boolean>>;
  banDiscordAlso: boolean;
  setBanDiscordAlso: React.Dispatch<React.SetStateAction<boolean>>;
  banningUserId: string | null;
  onInspectUser: (targetId: string) => void;
  onOwnerUpdateUser: (targetId: string, payload: { balance?: number; role?: 'user' | 'owner' }) => void;
  onOwnerTopUp: (targetUserId: string, amount: number) => Promise<void>;
  onOwnerBanUser: (targetId: string) => void;
  onOwnerUnbanUser: (targetId: string) => void;
  onOwnerBanIp: (ip: string) => Promise<void>;
  onOwnerUnbanIp: (ip: string) => Promise<void>;
  onOwnerApproveStoreRequest: (reqId: string, note?: string) => Promise<void>;
  onOwnerRejectStoreRequest: (reqId: string, note?: string) => Promise<void>;
  onOwnerReplyTicket: (ticketId: string, close?: boolean) => void;
  onOwnerDeleteAnyBot: (botId: string) => void;
  onBotCreated: (bot: CloudBot) => void;
  onBotUpdated: (bot: CloudBot) => void;
  onNotice: (msg: string) => void;
}

export function OwnerDashboard({
  locale,
  currentUser,
  ownerData,
  ownerBalanceDrafts,
  setOwnerBalanceDrafts,
  ownerTicketReplies,
  setOwnerTicketReplies,
  inspectedUser,
  setInspectedUser,
  inspectLoadingId,
  banReasonDraft,
  setBanReasonDraft,
  banGuildIdDraft,
  setBanGuildIdDraft,
  banIpAlso,
  setBanIpAlso,
  banDiscordAlso,
  setBanDiscordAlso,
  banningUserId,
  onInspectUser,
  onOwnerUpdateUser,
  onOwnerTopUp,
  onOwnerBanUser,
  onOwnerUnbanUser,
  onOwnerBanIp,
  onOwnerUnbanIp,
  onOwnerApproveStoreRequest,
  onOwnerRejectStoreRequest,
  onOwnerReplyTicket,
  onOwnerDeleteAnyBot,
  onBotCreated,
  onBotUpdated,
  onNotice,
}: OwnerDashboardProps) {
  const isAr = locale === 'ar';
  const [subTab, setSubTab] = useState<OwnerConsoleTab>('overview');
  const [userSearch, setUserSearch] = useState('');
  const [botSearch, setBotSearch] = useState('');
  const [ticketFilter, setTicketFilter] = useState<'all' | 'open' | 'closed'>('all');
  const [orderNotes, setOrderNotes] = useState<Record<string, string>>({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [manualIpInput, setManualIpInput] = useState('');
  const [busyIp, setBusyIp] = useState<string | null>(null);

  // Owner Credit Top-Up Console State (Self or any user)
  const [topUpTargetId, setTopUpTargetId] = useState(currentUser.id);
  const [topUpAmountInput, setTopUpAmountInput] = useState('500');
  const [toppingUp, setToppingUp] = useState(false);

  const openTicketsCount = useMemo(
    () => ownerData.tickets.filter((t) => t.status !== 'closed').length,
    [ownerData.tickets]
  );
  const pendingOrdersCount = useMemo(
    () => (ownerData.storeRequests || []).filter((r) => r.status === 'pending').length,
    [ownerData.storeRequests]
  );
  const bannedIpSet = useMemo(() => new Set(ownerData.bannedIps || []), [ownerData.bannedIps]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return ownerData.users;
    return ownerData.users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.discordId || '').includes(q) ||
        (u.lastIp || '').toLowerCase().includes(q)
    );
  }, [ownerData.users, userSearch]);

  const filteredBots = useMemo(() => {
    const q = botSearch.trim().toLowerCase();
    if (!q) return ownerData.bots;
    return ownerData.bots.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.templateId.toLowerCase().includes(q) ||
        (b.botUsername || '').toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q)
    );
  }, [ownerData.bots, botSearch]);

  const filteredTickets = useMemo(() => {
    if (ticketFilter === 'open') return ownerData.tickets.filter((t) => t.status !== 'closed');
    if (ticketFilter === 'closed') return ownerData.tickets.filter((t) => t.status === 'closed');
    return ownerData.tickets;
  }, [ownerData.tickets, ticketFilter]);

  const runInstantTopUp = async (amount: number, targetId = topUpTargetId) => {
    if (!Number.isFinite(amount) || amount < 1 || amount > 1000000) {
      onNotice(isAr ? 'أدخل مبلغاً صحيحاً بين 1 و 1,000,000 AGC.' : 'Enter an amount between 1 and 1,000,000 AGC.');
      return;
    }
    setToppingUp(true);
    try {
      await onOwnerTopUp(targetId || currentUser.id, amount);
    } finally {
      setToppingUp(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Header & Instant Owner Credit Top-Up */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--brand-accent)]/15 border border-[var(--brand-accent)]/35 flex items-center justify-center text-[var(--brand-accent)] shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {isAr ? 'لوحة القيادة التنفيذية للأونر — ايجيس' : 'ايجيس Executive Owner Console'}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {isAr
                  ? 'إدارة متكاملة للحسابات والزيارات والبوتات وشحن عملات AGC لحسابك أو لأي عضو فوراً.'
                  : 'Unified executive operations for users, traffic, bot hosting, quests, studio, and instant AGC credits.'}
              </p>
            </div>
          </div>

          <div className="text-end">
            <div className="text-[11px] text-[var(--text-muted)]">
              {isAr ? 'رصيدك الحالي' : 'Your Owner Balance'}
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-[var(--text-primary)]" dir="ltr">
              {currentUser.balance.toFixed(2)} AGC
            </div>
          </div>
        </div>

        {/* Owner Quick Self/User Credit Top-Up Bar */}
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
              <Coins className="w-4 h-4 text-[var(--brand-accent)]" />
              <span>
                {isAr
                  ? 'إضافة عملات AGC فوراً (لحسابي أو لأي حساب بالمنصة)'
                  : 'Instant AGC Credit Generator (Self or Any Account)'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[100, 500, 2000, 10000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={toppingUp}
                  onClick={() => void runInstantTopUp(preset)}
                  className="px-2.5 py-1 text-[11px] font-mono font-semibold rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--brand-accent)] cursor-pointer disabled:opacity-50"
                  dir="ltr"
                >
                  +{preset} AGC
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <select
              value={topUpTargetId}
              onChange={(e) => setTopUpTargetId(e.target.value)}
              className="sm:col-span-5 px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            >
              <option value={currentUser.id}>
                {isAr
                  ? `حسابي (الأونر) — ${currentUser.name} (${currentUser.balance.toFixed(0)} AGC)`
                  : `My Owner Account — ${currentUser.name} (${currentUser.balance.toFixed(0)} AGC)`}
              </option>
              {ownerData.users
                .filter((u) => u.id !== currentUser.id)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.discordId || u.email}) · {u.balance.toFixed(0)} AGC
                  </option>
                ))}
            </select>
            <input
              type="number"
              min={1}
              max={1000000}
              step="1"
              value={topUpAmountInput}
              onChange={(e) => setTopUpAmountInput(e.target.value)}
              placeholder="Amount (AGC)"
              dir="ltr"
              className="sm:col-span-4 px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            />
            <button
              type="button"
              disabled={toppingUp}
              onClick={() => void runInstantTopUp(Number(topUpAmountInput))}
              className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{toppingUp ? '...' : isAr ? 'شحن العملات الآن' : 'Add AGC Now'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 5 Executive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-1">
          <div className="text-[11px] text-[var(--text-muted)] flex items-center justify-between">
            <span>{isAr ? 'إجمالي الحسابات' : 'Total Users'}</span>
            <Users className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
            {ownerData.users.length}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-1">
          <div className="text-[11px] text-[var(--text-muted)] flex items-center justify-between">
            <span>{isAr ? 'الخوادم' : 'Servers'}</span>
            <Server className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
            {ownerData.services.length}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-1">
          <div className="text-[11px] text-[var(--text-muted)] flex items-center justify-between">
            <span>{isAr ? 'جميع البوتات' : 'All Bots'}</span>
            <Bot className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
            {ownerData.bots.length}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-1">
          <div className="text-[11px] text-[var(--text-muted)] flex items-center justify-between">
            <span>{isAr ? 'الزيارات (اليوم / الكل)' : 'Visits (Today / Total)'}</span>
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-[var(--text-primary)]" dir="ltr">
            {ownerData.visitStats?.todayVisits ?? 0} / {ownerData.visitStats?.totalVisits ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-1">
          <div className="text-[11px] text-[var(--text-muted)] flex items-center justify-between">
            <span>{isAr ? 'التذاكر المفتوحة' : 'Open Tickets'}</span>
            <LifeBuoy className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
            {openTicketsCount}
          </div>
        </div>
      </div>

      {/* Cultured Sub-Tab Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
        {(
          [
            { id: 'overview', icon: Activity, ar: 'الزيارات والملخص', en: 'Traffic & Overview' },
            { id: 'orders', icon: ShoppingBag, ar: `طلبات الشراء (${pendingOrdersCount})`, en: `Orders (${pendingOrdersCount})` },
            { id: 'studio', icon: Paintbrush, ar: 'ستوديو البكجات والأفلام والميكر', en: 'Design & Cinema Suite' },
            { id: 'quests', icon: Trophy, ar: 'بوت الكويستات', en: 'Quests Bot' },
            { id: 'users', icon: Shield, ar: `الأعضاء والـ IP (${ownerData.bots.length})`, en: `Users & IP (${ownerData.bots.length})` },
            { id: 'tickets', icon: LifeBuoy, ar: `التذاكر (${openTicketsCount})`, en: `Tickets (${openTicketsCount})` },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                subTab === item.id
                  ? 'bg-[var(--brand-accent)] text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isAr ? item.ar : item.en}</span>
            </button>
          );
        })}
      </div>

      {/* Sub-Tab 1: Overview & Traffic Analytics */}
      {subTab === 'overview' && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
            <div className="text-sm font-bold text-[var(--text-primary)]">
              {isAr ? 'سجل زوار الموقع المباشر' : 'Live Website Traffic Log'}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-[var(--text-muted)]">
              <span>
                {isAr ? 'إجمالي:' : 'Total:'} <strong className="text-[var(--text-primary)]">{ownerData.visitStats?.totalVisits ?? 0}</strong>
              </span>
              <span>
                {isAr ? 'اليوم:' : 'Today:'} <strong className="text-emerald-400">{ownerData.visitStats?.todayVisits ?? 0}</strong>
              </span>
              <span>
                {isAr ? 'عناوين فريدة:' : 'Unique IPs:'} <strong className="text-[#7cc4fa]">{ownerData.visitStats?.uniqueIps ?? 0}</strong>
              </span>
              <span dir="ltr">
                DB/X/Store: {ownerData.databasesCount} · {ownerData.linksCount} · {ownerData.purchasesCount}
              </span>
            </div>
          </div>

          {ownerData.recentVisits && ownerData.recentVisits.length > 0 ? (
            <div className="max-h-72 overflow-y-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] divide-y divide-[var(--border-hairline)]">
              {ownerData.recentVisits.slice(0, 30).map((vis) => {
                const ipBanned = bannedIpSet.has(vis.ip);
                return (
                  <div
                    key={vis.id}
                    className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-3 font-mono" dir="ltr">
                      <span className="text-[var(--text-primary)] font-semibold">{vis.ip}</span>
                      <span className="text-[var(--brand-accent)]">{vis.path}</span>
                      <span className="text-[var(--text-muted)]">
                        {vis.userName || (isAr ? 'زائر' : 'Guest')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]" dir="ltr">
                        {new Date(vis.visitedAt).toLocaleString()}
                      </span>
                      {vis.ip && vis.ip !== 'unknown' && (
                        <button
                          type="button"
                          disabled={busyIp === vis.ip}
                          onClick={async () => {
                            setBusyIp(vis.ip);
                            try {
                              if (ipBanned) await onOwnerUnbanIp(vis.ip);
                              else await onOwnerBanIp(vis.ip);
                            } finally {
                              setBusyIp(null);
                            }
                          }}
                          className={`px-2 py-0.5 text-[11px] font-semibold rounded border cursor-pointer disabled:opacity-50 ${
                            ipBanned
                              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                              : 'border-red-500/35 bg-red-500/10 text-red-300'
                          }`}
                        >
                          {ipBanned
                            ? isAr
                              ? 'فك IP'
                              : 'Unban IP'
                            : isAr
                              ? 'حظر IP'
                              : 'Ban IP'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-xs text-[var(--text-muted)]">
              {isAr ? 'لا توجد زيارات مسجلة بعد.' : 'No visits recorded yet.'}
            </div>
          )}
        </div>
      )}

      {/* Sub-Tab 1.5: Store Purchase Requests (Approve / Reject + Private DM) */}
      {subTab === 'orders' && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {isAr
                  ? `طلبات الشراء من المتجر (${(ownerData.storeRequests || []).length})`
                  : `Store Purchase Requests (${(ownerData.storeRequests || []).length})`}
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {isAr
                  ? 'الموافقة توصل الطلب والترخيص للعضو فوراً مع رسالة بالخاص، والرفض يرجع رصيده مع رسالة بالخاص.'
                  : 'Approving delivers the item immediately with a private DM; declining refunds AGC with a private DM.'}
              </p>
            </div>
          </div>

          {!ownerData.storeRequests || ownerData.storeRequests.length === 0 ? (
            <div className="text-xs text-[var(--text-muted)]">
              {isAr ? 'لا توجد طلبات شراء حالياً.' : 'No store purchase requests yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {ownerData.storeRequests.map((reqItem) => {
                const isPending = reqItem.status === 'pending';
                const isBusy = busyOrderId === reqItem.id;
                return (
                  <div
                    key={reqItem.id}
                    className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[var(--text-primary)]">
                            {isAr ? reqItem.itemNameAr : reqItem.itemNameEn}
                          </span>
                          <span className="text-xs font-mono font-bold tabular-nums text-[var(--brand-accent)]" dir="ltr">
                            {reqItem.price.toFixed(2)} AGC
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              reqItem.status === 'approved'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : reqItem.status === 'rejected'
                                  ? 'bg-red-500/20 text-red-300'
                                  : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {reqItem.status === 'approved'
                              ? isAr
                                ? 'تمت الموافقة والتوصيل'
                                : 'Approved'
                              : reqItem.status === 'rejected'
                                ? isAr
                                  ? 'مرفوض (مُسترد)'
                                  : 'Rejected'
                                : isAr
                                  ? 'قيد المراجعة'
                                  : 'Pending'}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--text-muted)] font-mono" dir="ltr">
                          {reqItem.userName} ({reqItem.userDiscordId ? `Discord: ${reqItem.userDiscordId}` : reqItem.userEmail}) · #{reqItem.id}
                          {reqItem.clientIp ? ` · IP: ${reqItem.clientIp}` : ''}
                        </div>
                        {reqItem.note && (
                          <div className="text-xs text-[var(--text-primary)] bg-[var(--bg-surface)] px-2.5 py-1.5 rounded border border-[var(--border-hairline)]">
                            {isAr ? 'ملاحظة المشتري:' : 'Buyer note:'} {reqItem.note}
                          </div>
                        )}
                        {reqItem.ownerNote && !isPending && (
                          <div className="text-xs text-[var(--text-muted)]">
                            {isAr ? 'ملاحظة الإدارة:' : 'Owner note:'} {reqItem.ownerNote}
                          </div>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums" dir="ltr">
                        {new Date(reqItem.createdAt).toLocaleString()}
                      </span>
                    </div>

                    {isPending && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="text"
                          value={orderNotes[reqItem.id] || ''}
                          onChange={(e) =>
                            setOrderNotes((prev) => ({ ...prev, [reqItem.id]: e.target.value }))
                          }
                          placeholder={
                            isAr
                              ? 'رسالة إضافية في الخاص للعضو (اختياري)...'
                              : 'Optional note sent to buyer DM...'
                          }
                          className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyOrderId(reqItem.id);
                            try {
                              await onOwnerApproveStoreRequest(reqItem.id, orderNotes[reqItem.id]);
                            } finally {
                              setBusyOrderId(null);
                            }
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isBusy ? '...' : isAr ? 'موافقة وتوصيل فوري' : 'Approve & Deliver'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyOrderId(reqItem.id);
                            try {
                              await onOwnerRejectStoreRequest(reqItem.id, orderNotes[reqItem.id]);
                            } finally {
                              setBusyOrderId(null);
                            }
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-red-200 bg-red-600/80 hover:bg-red-600 rounded-lg cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>{isBusy ? '...' : isAr ? 'رفض + رسالة خاص' : 'Reject & DM'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Sub-Tab 2: Owner Exclusive Designer + Cinema + All-in-One Maker Suite */}
      {subTab === 'studio' && (
        <OwnerBotsSuite
          locale={locale}
          ownerBots={ownerData.bots}
          onBotCreated={onBotCreated}
          onBotUpdated={onBotUpdated}
          onBotDeleted={onOwnerDeleteAnyBot}
          onNotice={onNotice}
        />
      )}

      {/* Sub-Tab 3: Owner Exclusive Quests Bot */}
      {subTab === 'quests' && (
        <OwnerQuestsBotSection
          locale={locale}
          ownerBots={ownerData.bots.filter((b) => b.templateId === 'discord-quests-owner')}
          onBotCreated={onBotCreated}
          onBotUpdated={onBotUpdated}
          onBotDeleted={onOwnerDeleteAnyBot}
          onNotice={onNotice}
        />
      )}

      {/* Sub-Tab 4: Users, Security, Inspector & All Platform Bots (with Delete) */}
      {subTab === 'users' && (
        <div className="space-y-6">
          {/* Multi-Account IP Detection Alerts */}
          {ownerData.multiIpAlerts && ownerData.multiIpAlerts.length > 0 && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
                  <AlertTriangle className="w-4 h-4" />
                  <span>
                    {isAr
                      ? `تنبيه أمني: تم رصد ${ownerData.multiIpAlerts.length} عنوان IP مشترك بين عدة حسابات!`
                      : `Multi-Account IP Alert: ${ownerData.multiIpAlerts.length} shared IP(s) detected`}
                  </span>
                </div>
                <span className="text-xs font-mono text-amber-200">
                  {isAr ? `IP محظورة: ${ownerData.bannedIps?.length || 0}` : `Banned IPs: ${ownerData.bannedIps?.length || 0}`}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {ownerData.multiIpAlerts.map((alert) => (
                  <div
                    key={alert.ip}
                    className="p-3 rounded-lg bg-[var(--bg-surface)] border border-amber-500/30 text-xs space-y-1.5"
                  >
                    <div className="font-mono font-bold text-amber-300" dir="ltr">
                      IP: {alert.ip} ({alert.users.length} {isAr ? 'حسابات' : 'accounts'})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {alert.users.map((au) => (
                        <span
                          key={au.id}
                          className={`px-2 py-0.5 rounded border text-[11px] ${
                            au.banned
                              ? 'border-red-500/40 bg-red-500/15 text-red-300'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]'
                          }`}
                        >
                          {au.name} ({au.discordId || au.email})
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Users Table */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm font-bold text-[var(--text-primary)]">
                {isAr
                  ? 'إدارة الحسابات والأرصدة والحظر المتزامن'
                  : 'Users, Balances & Simultaneous Ban'}
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute top-2.5 start-2.5 pointer-events-none" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder={isAr ? 'بحث بالاسم أو الدسكورد أو IP...' : 'Search name, ID, IP...'}
                    className="ps-8 pe-3 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  />
                </div>
                <select
                  value={banGuildIdDraft}
                  onChange={(e) => setBanGuildIdDraft(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                >
                  <option value="">
                    {isAr ? 'كل سيرفرات البوتات المتصلة' : 'All connected guilds'}
                  </option>
                  {Array.from(
                    new Map(
                      ownerData.bots
                        .flatMap((b) => b.liveGuilds || [])
                        .map((g) => [g.guildId, g.guildName])
                    ).entries()
                  ).map(([gid, gname]) => (
                    <option key={gid} value={gid}>
                      {gname}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={banReasonDraft}
                  onChange={(e) => setBanReasonDraft(e.target.value)}
                  placeholder={isAr ? 'سبب الحظر...' : 'Ban reason...'}
                  className="px-3 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={banIpAlso}
                    onChange={(e) => setBanIpAlso(e.target.checked)}
                    className="accent-[var(--brand-accent)]"
                  />
                  <span>{isAr ? 'حظر الـ IP' : 'Ban IP'}</span>
                </label>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={banDiscordAlso}
                    onChange={(e) => setBanDiscordAlso(e.target.checked)}
                    className="accent-[var(--brand-accent)]"
                  />
                  <span>{isAr ? 'حظر بالدسكورد' : 'Discord Ban'}</span>
                </label>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
                    <th className="text-start px-5 py-3 font-medium">{isAr ? 'المستخدم والـ IP' : 'User & IP'}</th>
                    <th className="text-start px-5 py-3 font-medium">{isAr ? 'الدور' : 'Role'}</th>
                    <th className="text-start px-5 py-3 font-medium">{isAr ? 'الرصيد (AGC)' : 'Balance (AGC)'}</th>
                    <th className="text-end px-5 py-3 font-medium">{isAr ? 'فحص وحفظ وحظر' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className={u.banned ? 'bg-red-500/5' : ''}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[var(--text-primary)]">{u.name}</span>
                          {u.banned && (
                            <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 text-[10px] font-bold">
                              {isAr ? 'محظور' : 'BANNED'}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-mono text-[var(--text-muted)]" dir="ltr">
                          {u.discordId ? `Discord: ${u.discordId}` : u.email}
                          {u.lastIp ? ` · IP: ${u.lastIp}` : ''}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <select
                          value={u.role}
                          onChange={(e) =>
                            onOwnerUpdateUser(u.id, { role: e.target.value as 'user' | 'owner' })
                          }
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                        >
                          <option value="user">user</option>
                          <option value="owner">owner</option>
                        </select>
                      </td>
                      <td className="px-5 py-3">
                        <input
                          type="number"
                          step="1"
                          value={ownerBalanceDrafts[u.id] ?? u.balance.toFixed(2)}
                          onChange={(e) =>
                            setOwnerBalanceDrafts((prev) => ({ ...prev, [u.id]: e.target.value }))
                          }
                          className="w-24 px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                          dir="ltr"
                        />
                      </td>
                      <td className="px-5 py-3 text-end">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={inspectLoadingId === u.id}
                            onClick={() => onInspectUser(u.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#7cc4fa] bg-[#7cc4fa]/10 border border-[#7cc4fa]/30 rounded-lg cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>{inspectLoadingId === u.id ? '...' : isAr ? 'فحص' : 'Inspect'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOwnerUpdateUser(u.id, {
                                balance: Number(ownerBalanceDrafts[u.id] ?? u.balance),
                              })
                            }
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
                          >
                            {isAr ? 'حفظ' : 'Save'}
                          </button>
                          {u.role !== 'owner' && (
                            u.banned ? (
                              <button
                                type="button"
                                disabled={banningUserId === u.id}
                                onClick={() => onOwnerUnbanUser(u.id)}
                                className="px-2.5 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded-lg cursor-pointer disabled:opacity-50"
                              >
                                {isAr ? 'فك الحظر' : 'Unban'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={banningUserId === u.id}
                                onClick={() => onOwnerBanUser(u.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-300 bg-red-500/15 border border-red-500/30 rounded-lg cursor-pointer disabled:opacity-50"
                              >
                                <Ban className="w-3 h-3" />
                                <span>{isAr ? 'حظر شامل' : 'Ban'}</span>
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Direct IP Ban / Unban Manager */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <Globe className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>
                  {isAr
                    ? `عناوين الـ IP المحظورة (${ownerData.bannedIps?.length || 0})`
                    : `Banned IP Addresses (${ownerData.bannedIps?.length || 0})`}
                </span>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const clean = manualIpInput.trim();
                  if (!clean) return;
                  setBusyIp(clean);
                  try {
                    await onOwnerBanIp(clean);
                    setManualIpInput('');
                  } finally {
                    setBusyIp(null);
                  }
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={manualIpInput}
                  onChange={(e) => setManualIpInput(e.target.value)}
                  placeholder={isAr ? 'أدخل IP لحظره...' : 'Enter IP to ban...'}
                  dir="ltr"
                  className="px-3 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  disabled={!manualIpInput.trim() || Boolean(busyIp)}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {isAr ? 'حظر IP' : 'Ban IP'}
                </button>
              </form>
            </div>

            {!ownerData.bannedIps || ownerData.bannedIps.length === 0 ? (
              <div className="text-xs text-[var(--text-muted)]">
                {isAr
                  ? 'لا توجد عناوين IP محظورة حالياً.'
                  : 'No banned IP addresses at the moment.'}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {ownerData.bannedIps.map((ip) => (
                  <div
                    key={ip}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-red-500/35 bg-red-500/10 text-xs font-mono text-red-200"
                    dir="ltr"
                  >
                    <span>{ip}</span>
                    <button
                      type="button"
                      disabled={busyIp === ip}
                      onClick={async () => {
                        setBusyIp(ip);
                        try {
                          await onOwnerUnbanIp(ip);
                        } finally {
                          setBusyIp(null);
                        }
                      }}
                      className="text-[11px] font-sans font-semibold text-emerald-300 hover:underline cursor-pointer disabled:opacity-50"
                    >
                      {isAr ? 'فك' : 'Unban'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Deep User Inspection Panel */}
          {inspectedUser && (
            <div className="rounded-xl border border-[#7cc4fa]/40 bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    {isAr ? `تقرير فحص: ${inspectedUser.user.name}` : `Inspection: ${inspectedUser.user.name}`}
                  </div>
                  <div className="text-xs font-mono text-[var(--text-muted)]" dir="ltr">
                    ID: {inspectedUser.user.id} · Balance: {inspectedUser.user.balance.toFixed(2)} AGC
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedUser(null)}
                  className="p-1.5 rounded-lg border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
                  <div className="text-[var(--text-muted)]">{isAr ? 'البوتات' : 'Bots'}</div>
                  <div className="text-lg font-bold font-mono">{inspectedUser.bots.length}</div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
                  <div className="text-[var(--text-muted)]">{isAr ? 'الخوادم' : 'Servers'}</div>
                  <div className="text-lg font-bold font-mono">{inspectedUser.services.length}</div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
                  <div className="text-[var(--text-muted)]">{isAr ? 'سيرفرات دسكورد' : 'Guilds'}</div>
                  <div className="text-lg font-bold font-mono">{inspectedUser.discordGuilds.length}</div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
                  <div className="text-[var(--text-muted)]">{isAr ? 'قواعد/روابط' : 'DB / X'}</div>
                  <div className="text-lg font-bold font-mono">{inspectedUser.databases.length} / {inspectedUser.links.length}</div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
                  <div className="text-[var(--text-muted)]">{isAr ? 'توكنات' : 'Tokens'}</div>
                  <div className="text-lg font-bold font-mono">{inspectedUser.savedTokensCount}</div>
                </div>
              </div>

              {inspectedUser.bots.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {inspectedUser.bots.map((ub) => (
                    <div
                      key={ub.id}
                      className="p-2.5 rounded-lg bg-[var(--bg-soft)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{ub.name}</div>
                        <div className="font-mono text-[11px] text-[var(--text-muted)]">
                          {ub.templateId} · {ub.status}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOwnerDeleteAnyBot(ub.id)}
                        className="p-1.5 text-red-400 hover:bg-red-500/10 rounded cursor-pointer"
                        title={isAr ? 'حذف البوت' : 'Delete Bot'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* All Platform Bots Manager (Owner Can Delete Any Bot) */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm font-bold text-[var(--text-primary)]">
                {isAr
                  ? `جميع بوتات المنصة (${ownerData.bots.length}) — تحكم وحذف الأونر`
                  : `All Platform Bots (${ownerData.bots.length}) — Owner Delete Control`}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute top-2.5 start-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={botSearch}
                  onChange={(e) => setBotSearch(e.target.value)}
                  placeholder={isAr ? 'بحث باسم البوت أو النوع...' : 'Search bot name or template...'}
                  className="ps-8 pe-3 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
              </div>
            </div>

            {filteredBots.length === 0 ? (
              <div className="text-xs text-[var(--text-muted)]">
                {isAr ? 'لا توجد بوتات مطابقة.' : 'No matching bots.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredBots.map((ob) => (
                  <div
                    key={ob.id}
                    className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[var(--text-primary)] truncate">
                        {ob.name}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)] truncate" dir="ltr">
                        {ob.templateId} · {ob.status} · {ob.liveGuilds?.length ?? ob.guildsCount}g
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOwnerDeleteAnyBot(ob.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/15 border border-red-500/25 rounded cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{isAr ? 'حذف' : 'Delete'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-Tab 5: Support & Top-Up Tickets Queue */}
      {subTab === 'tickets' && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-bold text-[var(--text-primary)]">
              {isAr ? 'إدارة تذاكر الدعم والشحن' : 'Support & Top-Up Tickets Queue'}
            </div>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', ar: 'الكل', en: 'All' },
                  { id: 'open', ar: 'المفتوحة', en: 'Open' },
                  { id: 'closed', ar: 'المغلقة', en: 'Closed' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTicketFilter(f.id)}
                  className={`px-3 py-1 text-xs font-semibold rounded border cursor-pointer ${
                    ticketFilter === f.id
                      ? 'bg-[var(--brand-accent)] text-white border-[var(--brand-accent)]'
                      : 'bg-[var(--bg-soft)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                  }`}
                >
                  {isAr ? f.ar : f.en}
                </button>
              ))}
            </div>
          </div>

          {filteredTickets.length === 0 ? (
            <div className="text-xs text-[var(--text-muted)]">
              {isAr ? 'لا توجد تذاكر في هذا التصنيف.' : 'No tickets matching filter.'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTickets.map((tkt) => (
                <div
                  key={tkt.id}
                  className="p-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[var(--text-primary)]">{tkt.subject}</span>
                    <div className="flex items-center gap-2 font-mono">
                      {tkt.clientIp && (
                        <span className="text-[11px] text-[var(--text-muted)]" dir="ltr">
                          IP: {tkt.clientIp}
                        </span>
                      )}
                      <span className="uppercase text-[var(--brand-accent)]">{tkt.status}</span>
                    </div>
                  </div>
                  <div className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {tkt.messages[tkt.messages.length - 1]?.body}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={ownerTicketReplies[tkt.id] || ''}
                      onChange={(e) =>
                        setOwnerTicketReplies((prev) => ({ ...prev, [tkt.id]: e.target.value }))
                      }
                      placeholder={isAr ? 'اكتب رد المالك...' : 'Write owner response...'}
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => onOwnerReplyTicket(tkt.id, false)}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
                    >
                      {isAr ? 'رد' : 'Reply'}
                    </button>
                    {tkt.status !== 'closed' && (
                      <button
                        type="button"
                        onClick={() => onOwnerReplyTicket(tkt.id, true)}
                        className="px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg cursor-pointer"
                      >
                        {isAr ? 'إغلاق' : 'Close'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
