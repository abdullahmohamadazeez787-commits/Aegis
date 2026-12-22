import { useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  ChevronDown,
  Lock,
  Palette,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Ticket,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type {
  BotGuildMetaResponse,
  BotTicketConfig,
  BotTicketSelectOption,
  CloudBot,
  Locale,
} from '../types/cloud';
import { api } from '../lib/api';

interface TicketStudioPanelProps {
  locale: Locale;
  bot: CloudBot;
  selectedGuildId: string;
  onBotUpdated: (updated: CloudBot) => void;
  onNotice: (msg: string) => void;
}

const DEFAULT_TICKET_DRAFT: BotTicketConfig = {
  adminRoleIds: [],
  panelMode: 'button',
  embedTitle: '🎫 مركز الدعم الفني والطلبات',
  embedDescription:
    'مرحباً بك! لفتح تذكرة خاصة لا يراها إلا أنت وفريق الإدارة المسؤول، اضغط على الزر أو اختر القسم المناسب بالأسفل.',
  embedFooter: 'ايجيس Private Ticket System · سرية تامة وأرشفة تلقائية',
  embedColorHex: '#dc2626',
  buttonLabel: 'فتح تذكرة جديدة',
  buttonEmoji: '🎫',
  buttonStyle: 'Primary',
  selectPlaceholder: 'اختر قسم التذكرة المناسب...',
  selectOptions: [
    { id: 'support', label: 'دعم فني ومشاكل', description: 'مساعدة تقنية أو استفسار عام', emoji: '🛠️' },
    { id: 'orders', label: 'طلبات وشراء', description: 'شراء خدمات أو متابعة طلب', emoji: '🛒' },
    { id: 'reports', label: 'شكوى أو بلاغ', description: 'التواصل الخاص مع الإدارة العليا', emoji: '🛡️' },
  ],
  namingPattern: 'ticket-{num}-{user}',
  welcomeTitle: '🎫 تم فتح تذكرتك الخاصة بنجاح',
  welcomeMessage:
    'أهلاً بك {user} في غرفتك الخاصة! فريق الإدارة {roles} سيتواصل معك الآن.',
  maxOpenPerUser: 2,
  ticketCounter: 0,
};

const PRESET_COLORS = ['#336795', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export function TicketStudioPanel({
  locale,
  bot,
  selectedGuildId,
  onBotUpdated,
  onNotice,
}: TicketStudioPanelProps) {
  const [draft, setDraft] = useState<BotTicketConfig>(bot.ticketConfig || DEFAULT_TICKET_DRAFT);
  const [meta, setMeta] = useState<BotGuildMetaResponse | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [deploying, setDeploying] = useState(false);
  const [manualRoleId, setManualRoleId] = useState('');
  const [ticketBusyId, setTicketBusyId] = useState<string | null>(null);
  const lastSyncedRef = useRef<string>(JSON.stringify(bot.ticketConfig || DEFAULT_TICKET_DRAFT));

  useEffect(() => {
    const next = bot.ticketConfig || DEFAULT_TICKET_DRAFT;
    lastSyncedRef.current = JSON.stringify(next);
    setDraft(next);
  }, [bot.id, bot.ticketConfig]);

  const activeGuildId = selectedGuildId || draft.guildId || bot.liveGuilds?.[0]?.guildId || '';

  useEffect(() => {
    const serialized = JSON.stringify(draft);
    if (serialized === lastSyncedRef.current) return;
    setAutoSaveStatus('saving');
    const timer = window.setTimeout(() => {
      api
        .updateBotTicketConfig(bot.id, {
          ...draft,
          guildId: activeGuildId || draft.guildId,
        })
        .then((res) => {
          lastSyncedRef.current = JSON.stringify(res.bot.ticketConfig || draft);
          onBotUpdated(res.bot);
          setAutoSaveStatus('saved');
        })
        .catch(() => {
          setAutoSaveStatus('idle');
        });
    }, 750);
    return () => window.clearTimeout(timer);
  }, [draft, bot.id, activeGuildId]);

  const loadMeta = async (gid: string) => {
    if (!gid && bot.connectionMode !== 'live') return;
    setLoadingMeta(true);
    try {
      const res = await api.getBotGuildMeta(bot.id, gid || undefined);
      setMeta(res.meta);
    } catch {
      // ignore fetch error when bot offline
    } finally {
      setLoadingMeta(false);
    }
  };

  useEffect(() => {
    if (bot.connectionMode === 'live' || activeGuildId) {
      void loadMeta(activeGuildId);
    }
  }, [bot.id, activeGuildId, bot.connectionMode]);

  const textChannels =
    meta?.textChannels ||
    bot.liveGuilds?.find((g) => g.guildId === activeGuildId)?.textChannels ||
    [];
  const categories =
    meta?.categories ||
    bot.liveGuilds?.find((g) => g.guildId === activeGuildId)?.categories ||
    [];
  const roles = meta?.roles || [];

  const toggleAdminRole = (roleId: string) => {
    setDraft((prev) => {
      const exists = prev.adminRoleIds.includes(roleId);
      return {
        ...prev,
        adminRoleIds: exists
          ? prev.adminRoleIds.filter((r) => r !== roleId)
          : [...prev.adminRoleIds, roleId],
      };
    });
  };

  const addManualRole = () => {
    const clean = manualRoleId.replace(/[<@&>]/g, '').trim();
    if (!/^\d{15,22}$/.test(clean)) {
      onNotice(locale === 'ar' ? 'أدخل آيدي رتبة دسكورد صحيح (17-20 رقم).' : 'Enter a valid Discord Role ID.');
      return;
    }
    if (!draft.adminRoleIds.includes(clean)) {
      setDraft((prev) => ({ ...prev, adminRoleIds: [...prev.adminRoleIds, clean] }));
    }
    setManualRoleId('');
  };

  const updateSelectOption = (idx: number, patch: Partial<BotTicketSelectOption>) => {
    setDraft((prev) => {
      const next = [...prev.selectOptions];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, selectOptions: next };
    });
  };

  const addSelectOption = () => {
    if (draft.selectOptions.length >= 12) return;
    setDraft((prev) => ({
      ...prev,
      selectOptions: [
        ...prev.selectOptions,
        {
          id: `cat_${Date.now().toString(36).slice(-4)}`,
          label: locale === 'ar' ? 'قسم جديد' : 'New Category',
          description: locale === 'ar' ? 'وصف القسم هنا' : 'Category description',
          emoji: '📩',
        },
      ],
    }));
  };

  const removeSelectOption = (idx: number) => {
    if (draft.selectOptions.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      selectOptions: prev.selectOptions.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await api.updateBotTicketConfig(bot.id, {
        ...draft,
        guildId: activeGuildId || draft.guildId,
      });
      onBotUpdated(res.bot);
      onNotice(
        locale === 'ar'
          ? '✅ تم حفظ إعدادات التذاكر (السرية، رتب الإدارة، اللوق، الألوان والبانل).'
          : '✅ Ticket configuration saved.'
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDeploy = async () => {
    setDeploying(true);
    try {
      const saved = await api.updateBotTicketConfig(bot.id, {
        ...draft,
        guildId: activeGuildId || draft.guildId,
      });
      onBotUpdated(saved.bot);
      const dep = await api.deployBotTicketPanel(bot.id, draft.panelChannelId || textChannels[0]?.id);
      onBotUpdated(dep.bot);
      onNotice(
        locale === 'ar'
          ? '🚀 تم نشر بانل التذاكر في قناة دسكورد بنجاح! التذاكر المفتوحة ستكون خاصة وسرية للإدارة فقط.'
          : '🚀 Ticket panel deployed to Discord!'
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to deploy panel');
    } finally {
      setDeploying(false);
    }
  };

  const handleTicketAction = async (ticketId: string, action: 'claim' | 'close') => {
    setTicketBusyId(ticketId);
    try {
      const res = await api.performBotTicketAction(bot.id, ticketId, action);
      onBotUpdated(res.bot);
      onNotice(res.message);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Ticket action failed');
    } finally {
      setTicketBusyId(null);
    }
  };

  const btnPreviewStyle =
    draft.buttonStyle === 'Success'
      ? 'bg-[#248046] hover:bg-[#1a6334]'
      : draft.buttonStyle === 'Danger'
        ? 'bg-[#da373c] hover:bg-[#a12828]'
        : draft.buttonStyle === 'Secondary'
          ? 'bg-[#4e5058] hover:bg-[#6d6f78]'
          : 'bg-[#5865f2] hover:bg-[#4752c4]';

  const openTickets = (bot.botTickets || []).filter((t) => t.status !== 'closed');

  return (
    <div className="p-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] flex items-center justify-center">
            <Ticket className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[var(--text-primary)]">
              {locale === 'ar'
                ? 'استوديو التذاكر الاحترافي (التحكم الكامل من الموقع)'
                : 'Private Ticket Studio (Full Website Control)'}
            </h4>
            <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
              <Lock className="w-3 h-3 text-emerald-400" />
              <span>
                {locale === 'ar'
                  ? 'كل تذكرة مخفية تماماً عن الأعضاء ولا يشاهدها إلا فاتح التذكرة ورتب الإدارة المحددة + حفظ اللوق والترانسكربت'
                  : 'Private rooms hidden from @everyone — visible strictly to opener + configured Admin roles'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {autoSaveStatus !== 'idle' && (
            <span className="text-[11px] font-semibold text-emerald-400">
              {autoSaveStatus === 'saving'
                ? locale === 'ar'
                  ? 'جارٍ الحفظ التلقائي...'
                  : 'Auto-saving...'
                : locale === 'ar'
                  ? '✓ تم الحفظ تلقائياً'
                  : '✓ Auto-saved'}
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadMeta(activeGuildId)}
            disabled={loadingMeta}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingMeta ? 'animate-spin' : ''}`} />
            <span>{locale === 'ar' ? 'تحديث رتب ورومات السيرفر' : 'Sync Roles & Channels'}</span>
          </button>
        </div>
      </div>

      {/* Channels, Category, Log Channel & Admin Roles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)] block">
            {locale === 'ar' ? 'روم إرسال البانل (Panel Channel)' : 'Panel Channel'}
          </label>
          <select
            value={draft.panelChannelId || ''}
            onChange={(e) => setDraft((p) => ({ ...p, panelChannelId: e.target.value }))}
            className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          >
            <option value="">{locale === 'ar' ? 'اختر قناة البانل...' : 'Select panel channel...'}</option>
            {textChannels.map((c) => (
              <option key={c.id} value={c.id}>
                #{c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)] block">
            {locale === 'ar' ? 'كاتجوري فتح التذاكر (Category)' : 'Ticket Category'}
          </label>
          <select
            value={draft.categoryId || ''}
            onChange={(e) => setDraft((p) => ({ ...p, categoryId: e.target.value }))}
            className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          >
            <option value="">{locale === 'ar' ? 'تلقائي (داخل نفس التصنيف)' : 'Default / Auto'}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                📁 {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)] block">
            {locale === 'ar' ? 'روم لوق التذاكر والأرشفة (Log Channel)' : 'Ticket Log & Transcript Channel'}
          </label>
          <select
            value={draft.logChannelId || ''}
            onChange={(e) => setDraft((p) => ({ ...p, logChannelId: e.target.value }))}
            className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          >
            <option value="">{locale === 'ar' ? 'اختر قناة اللوق...' : 'Select log channel...'}</option>
            {textChannels.map((c) => (
              <option key={c.id} value={c.id}>
                #{c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Staff / Admin Roles Multi-Selector */}
      <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
            <Shield className="w-4 h-4 text-[var(--brand-accent)]" />
            <span>
              {locale === 'ar'
                ? 'رتب الإدارة المسموح لها برؤية واستلام التذاكر (أعضاء السيرفر لا يرون أي تذكرة)'
                : 'Staff / Admin Roles Allowed Inside Private Tickets'}
            </span>
          </div>
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            {draft.adminRoleIds.length} {locale === 'ar' ? 'رتب محددة' : 'selected'}
          </span>
        </div>

        {roles.length > 0 && (
          <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1">
            {roles.map((r) => {
              const selected = draft.adminRoleIds.includes(r.id);
              const hex = r.color ? `#${r.color.toString(16).padStart(6, '0')}` : '#94a3b8';
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => toggleAdminRole(r.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--brand-accent)]/20 border-[var(--brand-accent)] text-[var(--text-primary)] font-semibold'
                      : 'bg-[var(--bg-soft)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: hex }} />
                  <span>{r.name}</span>
                  {selected && <span className="text-[var(--brand-accent)]">✓</span>}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex gap-2">
          <input
            type="text"
            value={manualRoleId}
            onChange={(e) => setManualRoleId(e.target.value)}
            placeholder={locale === 'ar' ? 'أو أضف آيدي الرتبة يدوياً (Role ID)...' : 'Or add Role ID manually...'}
            className="flex-1 px-3 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
            dir="ltr"
          />
          <button
            type="button"
            onClick={addManualRole}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
          >
            {locale === 'ar' ? 'إضافة رتبة' : 'Add Role'}
          </button>
        </div>
      </div>

      {/* Mode & Visual Customization + Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)] block">
              {locale === 'ar' ? 'نوع ونظام التذكرة (Panel Mode)' : 'Ticket Panel Mode'}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'button', ar: 'زر تفاعلي (Button)', en: 'Button Panel' },
                  { id: 'select', ar: 'قائمة منسدلة (Select)', en: 'Select Menu' },
                  { id: 'normal', ar: 'تكت عادي (Normal)', en: 'Normal Clean' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, panelMode: m.id }))}
                  className={`py-2 px-2.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                    draft.panelMode === m.id
                      ? 'bg-[var(--brand-accent)] text-white border-[var(--brand-accent)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]'
                  }`}
                >
                  {locale === 'ar' ? m.ar : m.en}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-8 space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)] block">
                {locale === 'ar' ? 'عنوان الإيمبد (Embed Title)' : 'Embed Title'}
              </label>
              <input
                type="text"
                value={draft.embedTitle}
                onChange={(e) => setDraft((p) => ({ ...p, embedTitle: e.target.value }))}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              />
            </div>

            <div className="sm:col-span-4 space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)] flex items-center gap-1">
                <Palette className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
                <span>{locale === 'ar' ? 'لون الإيمبد' : 'Embed Color'}</span>
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={draft.embedColorHex}
                  onChange={(e) => setDraft((p) => ({ ...p, embedColorHex: e.target.value }))}
                  className="w-9 h-9 rounded cursor-pointer border border-[var(--border-hairline)] bg-transparent p-0.5"
                />
                <input
                  type="text"
                  value={draft.embedColorHex}
                  onChange={(e) => setDraft((p) => ({ ...p, embedColorHex: e.target.value }))}
                  className="flex-1 min-w-0 px-2 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  dir="ltr"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {PRESET_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setDraft((p) => ({ ...p, embedColorHex: hex }))}
                className="w-6 h-6 rounded-md border border-white/20 cursor-pointer"
                style={{ backgroundColor: hex }}
                title={hex}
              />
            ))}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)] block">
              {locale === 'ar' ? 'وصف البانل (Embed Description)' : 'Embed Description'}
            </label>
            <textarea
              rows={3}
              value={draft.embedDescription}
              onChange={(e) => setDraft((p) => ({ ...p, embedDescription: e.target.value }))}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)] block">
                {locale === 'ar' ? 'الفوتر (Footer)' : 'Embed Footer'}
              </label>
              <input
                type="text"
                value={draft.embedFooter}
                onChange={(e) => setDraft((p) => ({ ...p, embedFooter: e.target.value }))}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)] block">
                {locale === 'ar' ? 'نمط اسم التذكرة' : 'Ticket Naming Pattern'}
              </label>
              <input
                type="text"
                value={draft.namingPattern}
                onChange={(e) => setDraft((p) => ({ ...p, namingPattern: e.target.value }))}
                placeholder="ticket-{num}-{user}"
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                dir="ltr"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={draft.embedThumbnailUrl || ''}
              onChange={(e) => setDraft((p) => ({ ...p, embedThumbnailUrl: e.target.value }))}
              placeholder={locale === 'ar' ? 'رابط أيقونة الإيمبد (Thumbnail URL اختياري)' : 'Thumbnail URL (optional)'}
              className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              dir="ltr"
            />
            <input
              type="text"
              value={draft.embedImageUrl || ''}
              onChange={(e) => setDraft((p) => ({ ...p, embedImageUrl: e.target.value }))}
              placeholder={locale === 'ar' ? 'رابط بانر أسفل الإيمبد (Banner URL اختياري)' : 'Banner Image URL (optional)'}
              className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              dir="ltr"
            />
          </div>

          {draft.panelMode === 'button' && (
            <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2.5">
              <div className="text-xs font-bold text-[var(--text-primary)]">
                {locale === 'ar' ? 'تخصيص زر فتح التذكرة' : 'Button Customization'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={draft.buttonLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, buttonLabel: e.target.value }))}
                  placeholder={locale === 'ar' ? 'نص الزر' : 'Button label'}
                  className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
                <input
                  type="text"
                  value={draft.buttonEmoji}
                  onChange={(e) => setDraft((p) => ({ ...p, buttonEmoji: e.target.value }))}
                  placeholder="🎫 أو <:name:id>"
                  className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  dir="ltr"
                />
                <select
                  value={draft.buttonStyle}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, buttonStyle: e.target.value as BotTicketConfig['buttonStyle'] }))
                  }
                  className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                >
                  <option value="Primary">أزرق (Blurple)</option>
                  <option value="Success">أخضر (Green)</option>
                  <option value="Secondary">رمادي (Gray)</option>
                  <option value="Danger">أحمر (Red)</option>
                </select>
              </div>
            </div>
          )}

          {draft.panelMode === 'select' && (
            <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {locale === 'ar' ? 'أقسام القائمة المنسدلة (Select Menu Options)' : 'Select Menu Categories'}
                </span>
                <button
                  type="button"
                  onClick={addSelectOption}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-[var(--brand-accent)] rounded-md cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>{locale === 'ar' ? 'إضافة قسم' : 'Add Option'}</span>
                </button>
              </div>
              <input
                type="text"
                value={draft.selectPlaceholder}
                onChange={(e) => setDraft((p) => ({ ...p, selectPlaceholder: e.target.value }))}
                placeholder={locale === 'ar' ? 'نص القائمة الافتراضي...' : 'Select menu placeholder...'}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {draft.selectOptions.map((opt, idx) => (
                  <div key={opt.id} className="grid grid-cols-12 gap-1.5 items-center">
                    <input
                      type="text"
                      value={opt.emoji}
                      onChange={(e) => updateSelectOption(idx, { emoji: e.target.value })}
                      placeholder="🎫"
                      className="col-span-2 px-2 py-1.5 text-xs text-center rounded border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                    />
                    <input
                      type="text"
                      value={opt.label}
                      onChange={(e) => updateSelectOption(idx, { label: e.target.value })}
                      placeholder={locale === 'ar' ? 'اسم القسم' : 'Label'}
                      className="col-span-4 px-2 py-1.5 text-xs rounded border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                    />
                    <input
                      type="text"
                      value={opt.description}
                      onChange={(e) => updateSelectOption(idx, { description: e.target.value })}
                      placeholder={locale === 'ar' ? 'الوصف' : 'Description'}
                      className="col-span-5 px-2 py-1.5 text-xs rounded border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => removeSelectOption(idx)}
                      className="col-span-1 flex justify-center text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)] block">
                {locale === 'ar' ? 'رسالة الترحيب داخل التذكرة ({user}, {roles})' : 'Inside-Ticket Welcome Message'}
              </label>
              <input
                type="text"
                value={draft.welcomeMessage}
                onChange={(e) => setDraft((p) => ({ ...p, welcomeMessage: e.target.value }))}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-muted)] block">
                {locale === 'ar' ? 'الحد الأقصى للتذاكر لكل عضو' : 'Max Open Tickets Per User'}
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={draft.maxOpenPerUser}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, maxOpenPerUser: Math.max(1, Math.min(10, Number(e.target.value) || 2)) }))
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              />
            </div>
          </div>
        </div>

        {/* Real-time Discord Panel Preview */}
        <div className="lg:col-span-5 space-y-3">
          <div className="text-xs font-semibold text-[var(--text-muted)]">
            {locale === 'ar' ? 'معاينة حية لشكل البانل في دسكورد' : 'Live Discord Panel Preview'}
          </div>
          <div className="rounded-xl bg-[#2b2d31] p-4 text-[#dbdee1] space-y-3 border border-white/10">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-white">{bot.name}</span>
              <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#5865f2] text-white rounded">APP</span>
            </div>

            <div
              className="rounded-md bg-[#1e1f22] p-3.5 border-s-4 space-y-2.5"
              style={{ borderInlineStartColor: draft.embedColorHex || '#336795' }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="text-sm font-bold text-white">{draft.embedTitle}</div>
                  <div className="text-xs text-[#b5bac1] whitespace-pre-wrap leading-relaxed">
                    {draft.embedDescription}
                  </div>
                </div>
                {draft.embedThumbnailUrl && /^https?:\/\//i.test(draft.embedThumbnailUrl) && (
                  <img
                    src={draft.embedThumbnailUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded object-cover shrink-0"
                  />
                )}
              </div>
              {draft.embedImageUrl && /^https?:\/\//i.test(draft.embedImageUrl) && (
                <img
                  src={draft.embedImageUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-full max-h-36 rounded object-cover"
                />
              )}
              <div className="text-[11px] text-[#949ba4] pt-1">{draft.embedFooter}</div>
            </div>

            {draft.panelMode === 'button' && (
              <div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-semibold text-white ${btnPreviewStyle}`}
                >
                  <span>{draft.buttonEmoji || '🎫'}</span>
                  <span>{draft.buttonLabel || 'فتح تذكرة'}</span>
                </span>
              </div>
            )}

            {draft.panelMode === 'select' && (
              <div className="rounded bg-[#1e1f22] border border-white/15 px-3 py-2 text-xs text-[#b5bac1] flex items-center justify-between">
                <span>{draft.selectPlaceholder}</span>
                <ChevronDown className="w-4 h-4" />
              </div>
            )}

            {draft.panelMode === 'normal' && (
              <div className="text-[11px] text-[#949ba4] font-mono">
                {bot.prefix || '!'}ticket · /ticket — فتح تذكرة مباشرة بدون أزرار
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--brand-accent)] rounded-lg cursor-pointer disabled:opacity-50"
            >
              <CheckSquare className="w-4 h-4 text-[var(--brand-accent)]" />
              <span>{saving ? '...' : locale === 'ar' ? 'حفظ الإعدادات' : 'Save Settings'}</span>
            </button>
            <button
              type="button"
              disabled={deploying}
              onClick={handleDeploy}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{deploying ? '...' : locale === 'ar' ? 'نشر البانل بدسكورد' : 'Deploy to Discord'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live Active Tickets Quick Controls */}
      {openTickets.length > 0 && (
        <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
          <div className="text-xs font-bold text-[var(--text-primary)]">
            {locale === 'ar' ? `التذاكر النشطة حالياً (${openTickets.length})` : `Active Open Tickets (${openTickets.length})`}
          </div>
          <div className="space-y-2">
            {openTickets.map((tkt) => (
              <div
                key={tkt.id}
                className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs"
              >
                <div className="min-w-0">
                  <span className="font-mono font-bold text-[var(--brand-accent)] me-2">{tkt.id}</span>
                  <span className="font-semibold text-[var(--text-primary)] me-2">{tkt.openedBy}</span>
                  <span className="text-[var(--text-muted)]">
                    {tkt.categoryLabel ? `[${tkt.categoryLabel}] ` : ''}
                    {tkt.reason}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {tkt.status === 'open' && (
                    <button
                      type="button"
                      disabled={ticketBusyId === tkt.id}
                      onClick={() => handleTicketAction(tkt.id, 'claim')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded cursor-pointer disabled:opacity-50"
                    >
                      <UserCheck className="w-3 h-3" />
                      <span>{locale === 'ar' ? 'استلام' : 'Claim'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={ticketBusyId === tkt.id}
                    onClick={() => handleTicketAction(tkt.id, 'close')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-500 rounded cursor-pointer disabled:opacity-50"
                  >
                    <Lock className="w-3 h-3" />
                    <span>{locale === 'ar' ? 'إغلاق وأرشفة' : 'Close'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
