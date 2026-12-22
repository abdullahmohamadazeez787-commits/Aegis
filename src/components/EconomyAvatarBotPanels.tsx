import { useState } from 'react';
import { Flame, Landmark, Plus, Save, Send, Sparkles, Trash2 } from 'lucide-react';
import type {
  AvatarCategory,
  BotAvatarAsset,
  BotAvatarConfig,
  BotBankConfig,
  BotStreakConfig,
  CloudBot,
  Locale,
} from '../types/cloud';
import { api } from '../lib/api';
import { notifyWorkspaceMutated } from '../lib/cloudSync';
import { pickText } from '../data/i18n';

interface PanelProps {
  bot: CloudBot;
  locale: Locale;
  onBotUpdated: (next: CloudBot) => void;
}

export function BankBotPanel({ bot, locale, onBotUpdated }: PanelProps) {
  const initial: BotBankConfig = bot.bankConfig || {
    currencyName: 'AEGIS Credit',
    currencySymbol: 'AGC',
    startingBalance: 250,
    dailyAmount: 350,
    salaryAmount: 650,
    transferTaxPct: 5,
    robEnabled: true,
    robSuccessRatePct: 45,
    announcementChannelId: '',
    shortcuts: {
      balance: 'فلوس',
      daily: 'يومي',
      salary: 'راتب',
      deposit: 'ايداع',
      withdraw: 'سحب',
      transfer: 'تحويل',
      rob: 'نهب',
      top: 'توب',
    },
    accounts: {},
  };

  const [cfg, setCfg] = useState<BotBankConfig>(initial);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const channels = (bot.liveGuilds || []).flatMap((g) =>
    g.textChannels.map((c) => ({ id: c.id, label: `${g.guildName} · #${c.name}` }))
  );

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await api.updateBotBankConfig(bot.id, cfg);
      onBotUpdated(res.bot);
      notifyWorkspaceMutated();
      setMsg(pickText(locale, { ar: 'تم حفظ إعدادات البنك والاختصارات بنجاح.', ku: 'ڕێکخستنەکانی بانک پاشەکەوت کران.', en: 'Bank currency & shortcuts saved.', tr: 'Banka ayarları kaydedildi.', fr: 'Paramètres bancaires enregistrés.' }));
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setSaving(false);
    }
  };

  const topAccounts = Object.values(cfg.accounts || {})
    .sort((a, b) => b.wallet + b.bank - (a.wallet + a.bank))
    .slice(0, 8);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg border border-red-500/30 bg-red-600/15 flex items-center justify-center text-red-400">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[var(--text-primary)]">
              {pickText(locale, { ar: 'نظام البنك والعملة المخصصة', ku: 'سیستەمی بانک و دراوی تایبەت', en: 'Bank & Custom Currency', tr: 'Banka ve Özel Para Birimi', fr: 'Banque & Devise' })}
            </h4>
            <p className="text-[11px] text-[var(--text-muted)]">
              {pickText(locale, { ar: 'اختر العملة والمكافآت واختصارات الأوامر العربية والإنجليزية', ku: 'دراو و کورتکراوەی فەرمانەکان هەڵبژێرە', en: 'Customize currency name/symbol, payouts, tax, and command aliases', tr: 'Para birimini ve komut kısayollarını özelleştirin', fr: 'Personnalisez la devise et les raccourcis' })}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? '...' : pickText(locale, { ar: 'حفظ الإعدادات', ku: 'پاشەکەوتکردن', en: 'Save', tr: 'Kaydet', fr: 'Enregistrer' })}
        </button>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <label className="space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'اسم العملة', ku: 'ناوی دراو', en: 'Currency Name', tr: 'Para Birimi Adı', fr: 'Nom devise' })}</span>
          <input value={cfg.currencyName} onChange={(e) => setCfg({ ...cfg, currencyName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]" />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'رمز العملة', ku: 'هێمای دراو', en: 'Currency Symbol', tr: 'Sembol', fr: 'Symbole' })}</span>
          <input value={cfg.currencySymbol} onChange={(e) => setCfg({ ...cfg, currencySymbol: e.target.value })} placeholder="AGC / IQD / $" className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]" />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'رصيد البداية', ku: 'باڵانسی سەرەتا', en: 'Starting Balance', tr: 'Başlangıç Bakiyesi', fr: 'Solde initial' })}</span>
          <input type="number" value={cfg.startingBalance} onChange={(e) => setCfg({ ...cfg, startingBalance: Number(e.target.value) || 0 })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] tabular-nums" />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'المكافأة اليومية', ku: 'خەڵاتی ڕۆژانە', en: 'Daily Reward', tr: 'Günlük Ödül', fr: 'Quotidien' })}</span>
          <input type="number" value={cfg.dailyAmount} onChange={(e) => setCfg({ ...cfg, dailyAmount: Number(e.target.value) || 0 })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] tabular-nums" />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'الراتب الدوري (ساعة)', ku: 'مووچە', en: 'Hourly Salary', tr: 'Saatlik Maaş', fr: 'Salaire' })}</span>
          <input type="number" value={cfg.salaryAmount} onChange={(e) => setCfg({ ...cfg, salaryAmount: Number(e.target.value) || 0 })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] tabular-nums" />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'ضريبة التحويل (%)', ku: 'باجی ناردن (%)', en: 'Transfer Tax %', tr: 'Transfer Vergisi %', fr: 'Taxe %' })}</span>
          <input type="number" min={0} max={50} value={cfg.transferTaxPct} onChange={(e) => setCfg({ ...cfg, transferTaxPct: Number(e.target.value) || 0 })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] tabular-nums" />
        </label>
      </div>

      {channels.length > 0 && (
        <label className="block space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'روم الإعلانات البنكية (اختياري)', ku: 'ژووری ڕاگەیاندن', en: 'Announcement Channel', tr: 'Duyuru Kanalı', fr: 'Salon d’annonces' })}</span>
          <select value={cfg.announcementChannelId || ''} onChange={(e) => setCfg({ ...cfg, announcementChannelId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]">
            <option value="">—</option>
            {channels.map((ch) => (
              <option key={ch.id} value={ch.id}>{ch.label}</option>
            ))}
          </select>
        </label>
      )}

      <label className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
        <input type="checkbox" checked={cfg.robEnabled} onChange={(e) => setCfg({ ...cfg, robEnabled: e.target.checked })} className="accent-red-600" />
        {pickText(locale, { ar: 'تفعيل أمر النهب للمحفظة المكشوفة', ku: 'چالاککردنی تاڵانکردن', en: 'Enable wallet rob command', tr: 'Soygun komutunu etkinleştir', fr: 'Activer la commande vol' })}
      </label>

      <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
        <h5 className="text-xs font-bold text-[var(--text-primary)]">
          {pickText(locale, { ar: 'اختصارات الأوامر المخصصة', ku: 'کورتکراوەی فەرمانەکان', en: 'Custom Command Shortcuts', tr: 'Özel Komut Kısayolları', fr: 'Raccourcis de commandes' })}
        </h5>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {([
            ['balance', pickText(locale, { ar: 'الرصيد', ku: 'باڵانس', en: 'Balance' })],
            ['daily', pickText(locale, { ar: 'اليومي', ku: 'ڕۆژانە', en: 'Daily' })],
            ['salary', pickText(locale, { ar: 'الراتب', ku: 'مووچە', en: 'Salary' })],
            ['deposit', pickText(locale, { ar: 'إيداع', ku: 'دانان', en: 'Deposit' })],
            ['withdraw', pickText(locale, { ar: 'سحب', ku: 'ڕاکێشان', en: 'Withdraw' })],
            ['transfer', pickText(locale, { ar: 'تحويل', ku: 'ناردن', en: 'Transfer' })],
            ['rob', pickText(locale, { ar: 'نهب', ku: 'تاڵان', en: 'Rob' })],
            ['top', pickText(locale, { ar: 'التوب', ku: 'باشترینەکان', en: 'Top' })],
          ] as const).map(([key, label]) => (
            <label key={key} className="space-y-1">
              <span className="text-[10px] text-[var(--text-muted)]">{label}</span>
              <input
                value={cfg.shortcuts[key]}
                onChange={(e) => setCfg({ ...cfg, shortcuts: { ...cfg.shortcuts, [key]: e.target.value } })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
              />
            </label>
          ))}
        </div>
      </div>

      {topAccounts.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
          <h5 className="text-xs font-bold text-[var(--text-primary)]">
            {pickText(locale, { ar: 'أغنى الحسابات الحالية', ku: 'دەوڵەمەندترین هەژمارەکان', en: 'Top Accounts' })}
          </h5>
          <div className="space-y-1.5">
            {topAccounts.map((acc, i) => (
              <div key={acc.userId} className="flex items-center justify-between px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs">
                <span className="text-[var(--text-primary)] font-semibold">#{i + 1} · {acc.username}</span>
                <span className="font-mono text-amber-300 tabular-nums">{(acc.wallet + acc.bank).toLocaleString('en-US')} {cfg.currencySymbol}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function StreakBotPanel({ bot, locale, onBotUpdated }: PanelProps) {
  const initial: BotStreakConfig = bot.streakConfig || {
    currencyName: 'Streak Points',
    currencySymbol: 'SP',
    dailyReward: 50,
    milestoneStep: 7,
    milestoneBonus: 250,
    announcementChannelId: '',
    autoCountMessages: true,
    defaultFreezes: 2,
    shortcuts: {
      streak: 'ستريك',
      claim: 'يومي',
      top: 'توب_ستريك',
      freeze: 'تجميد',
      restore: 'استعادة',
    },
    accounts: {},
  };

  const [cfg, setCfg] = useState<BotStreakConfig>(initial);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const channels = (bot.liveGuilds || []).flatMap((g) =>
    g.textChannels.map((c) => ({ id: c.id, label: `${g.guildName} · #${c.name}` }))
  );

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await api.updateBotStreakConfig(bot.id, cfg);
      onBotUpdated(res.bot);
      notifyWorkspaceMutated();
      setMsg(pickText(locale, { ar: 'تم حفظ إعدادات الستريك والمكافآت.', ku: 'ڕێکخستنەکانی ستریک پاشەکەوت کران.', en: 'Streak settings saved.', tr: 'Streak ayarları kaydedildi.', fr: 'Paramètres Streak enregistrés.' }));
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg border border-red-500/30 bg-red-600/15 flex items-center justify-center text-red-400">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[var(--text-primary)]">
              {pickText(locale, { ar: 'نظام الستريك اليومي والتفاعل التلقائي', ku: 'سیستەمی ستریکی ڕۆژانە', en: 'Daily Streak & Rewards', tr: 'Günlük Streak Sistemi', fr: 'Système Streak quotidien' })}
            </h4>
            <p className="text-[11px] text-[var(--text-muted)]">
              {pickText(locale, { ar: 'يحسب ستريك الرسائل تلقائياً مع عملة ومكافآت ودروع تجميد', ku: 'ستریکی نامەکان بە شێوەی ئۆتۆماتیکی دەژمێردرێت', en: 'Tracks message/daily streaks with custom rewards and freeze shields' })}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? '...' : pickText(locale, { ar: 'حفظ الإعدادات', ku: 'پاشەکەوتکردن', en: 'Save', tr: 'Kaydet', fr: 'Enregistrer' })}
        </button>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <label className="space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'اسم عملة المكافآت', ku: 'ناوی دراو', en: 'Reward Currency' })}</span>
          <input value={cfg.currencyName} onChange={(e) => setCfg({ ...cfg, currencyName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]" />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'رمز العملة', ku: 'هێما', en: 'Symbol' })}</span>
          <input value={cfg.currencySymbol} onChange={(e) => setCfg({ ...cfg, currencySymbol: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]" />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'مكافأة اليوم الواحد', ku: 'خەڵاتی ڕۆژانە', en: 'Daily Reward' })}</span>
          <input type="number" value={cfg.dailyReward} onChange={(e) => setCfg({ ...cfg, dailyReward: Number(e.target.value) || 0 })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] tabular-nums" />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'مكافأة كل (عدد أيام)', ku: 'ماوەی خەڵات (ڕۆژ)', en: 'Milestone Every (Days)' })}</span>
          <input type="number" min={2} value={cfg.milestoneStep} onChange={(e) => setCfg({ ...cfg, milestoneStep: Number(e.target.value) || 7 })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] tabular-nums" />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'بونص الإنجاز', ku: 'بۆنۆسی دەستکەوت', en: 'Milestone Bonus' })}</span>
          <input type="number" value={cfg.milestoneBonus} onChange={(e) => setCfg({ ...cfg, milestoneBonus: Number(e.target.value) || 0 })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] tabular-nums" />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'دروع التجميد الافتراضية', ku: 'قەڵغانی پاراستن', en: 'Default Freezes' })}</span>
          <input type="number" min={0} max={20} value={cfg.defaultFreezes} onChange={(e) => setCfg({ ...cfg, defaultFreezes: Number(e.target.value) || 0 })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] tabular-nums" />
        </label>
      </div>

      {channels.length > 0 && (
        <label className="block space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'روم إعلان الستريكات', ku: 'ژووری ڕاگەیاندنی ستریک', en: 'Streak Announcement Channel' })}</span>
          <select value={cfg.announcementChannelId || ''} onChange={(e) => setCfg({ ...cfg, announcementChannelId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]">
            <option value="">—</option>
            {channels.map((ch) => (
              <option key={ch.id} value={ch.id}>{ch.label}</option>
            ))}
          </select>
        </label>
      )}

      <label className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
        <input type="checkbox" checked={cfg.autoCountMessages} onChange={(e) => setCfg({ ...cfg, autoCountMessages: e.target.checked })} className="accent-red-600" />
        {pickText(locale, { ar: 'حساب الستريك تلقائياً عند إرسال أي رسالة بالسيرفر', ku: 'ژماردنی ئۆتۆماتیکی ستریک بە نامە', en: 'Auto-count streaks on guild messages' })}
      </label>

      <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
        <h5 className="text-xs font-bold text-[var(--text-primary)]">
          {pickText(locale, { ar: 'اختصارات الأوامر', ku: 'کورتکراوەکان', en: 'Command Shortcuts' })}
        </h5>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {([
            ['streak', pickText(locale, { ar: 'الستريك', ku: 'ستریک', en: 'Streak' })],
            ['claim', pickText(locale, { ar: 'تسجيل يومي', ku: 'ڕۆژانە', en: 'Claim' })],
            ['top', pickText(locale, { ar: 'التوب', ku: 'تۆپ', en: 'Top' })],
            ['freeze', pickText(locale, { ar: 'التجميد', ku: 'پاراستن', en: 'Freeze' })],
            ['restore', pickText(locale, { ar: 'استعادة', ku: 'گەڕاندنەوە', en: 'Restore' })],
          ] as const).map(([key, label]) => (
            <label key={key} className="space-y-1">
              <span className="text-[10px] text-[var(--text-muted)]">{label}</span>
              <input value={cfg.shortcuts[key]} onChange={(e) => setCfg({ ...cfg, shortcuts: { ...cfg.shortcuts, [key]: e.target.value } })} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]" />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

const AVATAR_CATEGORIES: Array<{ id: AvatarCategory; labelAr: string; labelEn: string }> = [
  { id: 'matching', labelAr: 'ماتشينق (بروفايلات متناسقة)', labelEn: 'Matching Pairs' },
  { id: 'boys', labelAr: 'شبابي', labelEn: 'Boys' },
  { id: 'girls', labelAr: 'بناتي', labelEn: 'Girls' },
  { id: 'anime', labelAr: 'أنمي', labelEn: 'Anime' },
  { id: 'dark', labelAr: 'داكن (Dark)', labelEn: 'Dark' },
  { id: 'winter', labelAr: 'شتوي كريسماس', labelEn: 'Winter Crimson' },
  { id: 'minimal', labelAr: 'مينيمال راقي', labelEn: 'Minimal' },
  { id: 'all', labelAr: 'جميع الأقسام (عشوائي)', labelEn: 'All Categories' },
];

export function AvatarBotPanel({ bot, locale, onBotUpdated }: PanelProps) {
  const initial: BotAvatarConfig = bot.avatarConfig || {
    channelId: '',
    category: 'matching',
    autoEnabled: false,
    autoIntervalMin: 5,
    includeBanner: true,
    includeCaption: true,
    publishedCount: 0,
    customItems: [],
    shortcuts: {
      avatar: 'افتار',
      profile: 'بروفايل',
      banner: 'بانر',
      match: 'ماتش',
    },
  };

  const [cfg, setCfg] = useState<BotAvatarConfig>(initial);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [previews, setPreviews] = useState<Array<{ name: string; dataUrl: string }>>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');

  const channels = (bot.liveGuilds || []).flatMap((g) =>
    g.textChannels.map((c) => ({ id: c.id, label: `${g.guildName} · #${c.name}` }))
  );

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await api.updateBotAvatarConfig(bot.id, cfg);
      onBotUpdated(res.bot);
      notifyWorkspaceMutated();
      setMsg(pickText(locale, { ar: 'تم حفظ إعدادات الأفتار والنشر التلقائي (كل 5 دقائق).', ku: 'ڕێکخستنەکانی ئەڤاتار پاشەکەوت کران.', en: 'Avatar & auto-publish schedule saved.' }));
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishNow = async (mode: 'avatar' | 'profile' | 'banner' | 'match') => {
    setPublishing(true);
    setMsg(null);
    try {
      const res = await api.publishBotAvatarNow(bot.id, { mode, channelId: cfg.channelId });
      onBotUpdated(res.bot);
      setPreviews(res.previews || []);
      setMsg(
        res.discordSent
          ? pickText(locale, { ar: `تم النشر في الدسكورد بنجاح: ${res.title}`, ku: `بە سەرکەوتوویی بڵاوکرایەوە: ${res.title}`, en: `Published to Discord: ${res.title}` })
          : pickText(locale, { ar: `تم توليد المعاينة الفورية: ${res.title} (اربط التوكن واختر الروم للنشر المباشر)`, ku: `پێشبینین ئامادەکرا: ${res.title}`, en: `Preview generated: ${res.title}` })
      );
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setPublishing(false);
    }
  };

  const addCustomItem = () => {
    const cleanUrl = newUrl.trim();
    if (!/^https:\/\/[^\s]+$/i.test(cleanUrl)) {
      setMsg(pickText(locale, { ar: 'أدخل رابط صورة صحيح يبدأ بـ https://', ku: 'بەستەری دروست بنووسە https://', en: 'Enter a valid https:// image URL.' }));
      return;
    }
    const item: BotAvatarAsset = {
      id: `av_${Date.now()}`,
      category: cfg.category === 'all' ? 'matching' : cfg.category,
      title: newTitle.trim() || `Profile #${(cfg.customItems?.length || 0) + 1}`,
      avatarUrl: cleanUrl,
    };
    setCfg({ ...cfg, customItems: [...(cfg.customItems || []), item].slice(0, 50) });
    setNewTitle('');
    setNewUrl('');
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg border border-red-500/30 bg-red-600/15 flex items-center justify-center text-red-400">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[var(--text-primary)]">
              {pickText(locale, { ar: 'بوت الأفتار وترتيب البروفايلات (تلقائي كل 5 دقائق)', ku: 'بۆتی ئەڤاتار و پرۆفایل (هەموو ٥ خولەک)', en: 'Avatar & Auto-Profile Scheduler (5 Min)' })}
            </h4>
            <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {pickText(locale, { ar: `المنشورات المكتملة: ${bot.avatarConfig?.publishedCount || 0}`, ku: `بڵاوکراوەکان: ${bot.avatarConfig?.publishedCount || 0}`, en: `Total published: ${bot.avatarConfig?.publishedCount || 0}` })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handlePublishNow(cfg.category === 'matching' ? 'match' : 'profile')}
            disabled={publishing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)] cursor-pointer disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5 text-red-400" />
            {publishing ? '...' : pickText(locale, { ar: 'نشر الآن', ku: 'ئێستا بڵاوی بکەرەوە', en: 'Publish Now' })}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? '...' : pickText(locale, { ar: 'حفظ', ku: 'پاشەکەوت', en: 'Save' })}
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <label className="space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'القسم / النوع', ku: 'جۆر', en: 'Profile Category' })}</span>
          <select value={cfg.category} onChange={(e) => setCfg({ ...cfg, category: e.target.value as AvatarCategory })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]">
            {AVATAR_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{locale === 'ar' || locale === 'ku' ? c.labelAr : c.labelEn}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'روم النشر التلقائي (Channel ID)', ku: 'ژووری بڵاوکردنەوە', en: 'Target Channel' })}</span>
          {channels.length > 0 ? (
            <select value={cfg.channelId || ''} onChange={(e) => setCfg({ ...cfg, channelId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]">
              <option value="">—</option>
              {channels.map((ch) => (
                <option key={ch.id} value={ch.id}>{ch.label}</option>
              ))}
            </select>
          ) : (
            <input value={cfg.channelId || ''} onChange={(e) => setCfg({ ...cfg, channelId: e.target.value })} placeholder="Channel ID" className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]" />
          )}
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'كل كم دقيقة ينشر؟', ku: 'هەموو چەند خولەک جارێک؟', en: 'Interval (min)' })}</span>
          <input type="number" min={5} max={1440} value={cfg.autoIntervalMin} onChange={(e) => setCfg({ ...cfg, autoIntervalMin: Math.max(5, Number(e.target.value) || 5) })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)] tabular-nums" />
        </label>
      </div>

      <div className="flex flex-wrap gap-5">
        <label className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
          <input type="checkbox" checked={cfg.autoEnabled} onChange={(e) => setCfg({ ...cfg, autoEnabled: e.target.checked })} className="accent-red-600" />
          {pickText(locale, { ar: 'تشغيل النشر التلقائي كل 5 دقائق', ku: 'بڵاوکردنەوەی ئۆتۆماتیکی هەموو ٥ خولەک', en: 'Enable Auto-Publish every 5 min' })}
        </label>
        <label className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
          <input type="checkbox" checked={cfg.includeBanner} onChange={(e) => setCfg({ ...cfg, includeBanner: e.target.checked })} className="accent-red-600" />
          {pickText(locale, { ar: 'إرفاق بانر متناسق مع البروفايل', ku: 'هاوپێچکردنی بانەر', en: 'Include matching banner' })}
        </label>
      </div>

      {previews.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
          <h5 className="text-xs font-bold text-[var(--text-primary)]">
            {pickText(locale, { ar: 'آخر طقم تم توليده ونشره', ku: 'دوایین ئەڤاتاری دروستکراو', en: 'Latest Generated Pack' })}
          </h5>
          <div className="flex flex-wrap gap-3">
            {previews.map((p) => (
              <img key={p.name} src={p.dataUrl} alt={p.name} className="h-28 rounded-xl border border-[var(--border-hairline)] object-cover" />
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
        <h5 className="text-xs font-bold text-[var(--text-primary)]">
          {pickText(locale, { ar: 'إضافة روابط أفتارات خاصة بك إلى قائمة النشر (اختياري)', ku: 'زیادکردنی بەستەری ئەڤاتاری تایبەت', en: 'Custom Avatar Queue (Optional)' })}
        </h5>
        <div className="flex flex-wrap gap-2">
          <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder={pickText(locale, { ar: 'عنوان الطقم', ku: 'ناونیشان', en: 'Title' })} className="flex-1 min-w-[140px] px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]" />
          <input value={newUrl} onChange={(e) => setNewUrl(e.target.value)} placeholder="https://..." className="flex-[2] min-w-[200px] px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono text-[var(--text-primary)]" />
          <button type="button" onClick={addCustomItem} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer">
            <Plus className="w-3.5 h-3.5" />
            {pickText(locale, { ar: 'إضافة', ku: 'زیادکردن', en: 'Add' })}
          </button>
        </div>
        {(cfg.customItems || []).length > 0 && (
          <div className="space-y-1.5">
            {(cfg.customItems || []).map((it) => (
              <div key={it.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs">
                <span className="truncate text-[var(--text-primary)]">{it.title} · <span className="text-[var(--text-muted)]">{it.category}</span></span>
                <button type="button" onClick={() => setCfg({ ...cfg, customItems: (cfg.customItems || []).filter((x) => x.id !== it.id) })} className="text-red-400 hover:text-red-300 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
