import { useEffect, useRef, useState } from 'react';
import { Gift, Megaphone, Search, ShieldCheck, Terminal } from 'lucide-react';
import type { BotGuildMetaResponse, BotSystemConfig, CloudBot, Locale } from '../types/cloud';
import { api } from '../lib/api';

interface SystemCommandsPanelProps {
  locale: Locale;
  bot: CloudBot;
  selectedGuildId: string;
  onBotUpdated: (updated: CloudBot) => void;
  onRunCommand: (cmd: string) => void;
  onNotice: (msg: string) => void;
}

interface CatalogCmdItem {
  name: string;
  category: string;
  usage: string;
  desc: string;
}

const CATEGORY_TABS = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'bc', ar: 'البرودكاست', en: 'Broadcast' },
  { id: 'giveaway', ar: 'الجيفاوي', en: 'Giveaways' },
  { id: 'mod', ar: 'الإدارة والعقوبات', en: 'Moderation' },
  { id: 'channels', ar: 'الرومات', en: 'Channels' },
  { id: 'roles', ar: 'الرتب', en: 'Roles' },
  { id: 'voice', ar: 'إدارة الفويس', en: 'Voice Admin' },
  { id: 'security', ar: 'الحماية والترحيب', en: 'Security & Welcome' },
  { id: 'info', ar: 'المعلومات والأدوات', en: 'Info & Utility' },
] as const;

export function SystemCommandsPanel({
  locale,
  bot,
  selectedGuildId,
  onBotUpdated,
  onRunCommand,
  onNotice,
}: SystemCommandsPanelProps) {
  const [sysCfg, setSysCfg] = useState<BotSystemConfig>(
    bot.systemConfig || {
      taxRate: 5,
      welcomeMessage: 'أهلاً بك {user} في السيرفر!',
    }
  );
  const [meta, setMeta] = useState<BotGuildMetaResponse | null>(null);
  const [catalog, setCatalog] = useState<CatalogCmdItem[]>([]);
  const [totalCount, setTotalCount] = useState(185);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCat, setActiveCat] = useState<string>('all');
  const [saving, setSaving] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const lastSyncedRef = useRef<string>(
    JSON.stringify(
      bot.systemConfig || {
        taxRate: 5,
        welcomeMessage: 'أهلاً بك {user} في السيرفر!',
      }
    )
  );

  // Quick Broadcast & Giveaway Runners
  const [bcType, setBcType] = useState<'bc' | 'obc' | 'rolebc'>('bc');
  const [bcRoleId, setBcRoleId] = useState('');
  const [bcMessage, setBcMessage] = useState('');

  const [gwDuration, setGwDuration] = useState('10m');
  const [gwWinners, setGwWinners] = useState('1');
  const [gwPrize, setGwPrize] = useState('');

  useEffect(() => {
    if (bot.systemConfig) {
      lastSyncedRef.current = JSON.stringify(bot.systemConfig);
      setSysCfg(bot.systemConfig);
    }
  }, [bot.id, bot.systemConfig]);

  useEffect(() => {
    api
      .getBotSystemCatalog(bot.id)
      .then((res) => {
        setCatalog(res.commands);
        setTotalCount(res.total);
      })
      .catch(() => undefined);
  }, [bot.id]);

  const activeGuildId = selectedGuildId || bot.liveGuilds?.[0]?.guildId || '';
  useEffect(() => {
    const serialized = JSON.stringify(sysCfg);
    if (serialized === lastSyncedRef.current) return;
    setAutoSaveStatus('saving');
    const timer = window.setTimeout(() => {
      api
        .updateBotSystemConfig(bot.id, {
          ...sysCfg,
          guildId: activeGuildId || sysCfg.guildId,
        })
        .then((res) => {
          lastSyncedRef.current = JSON.stringify(res.bot.systemConfig || sysCfg);
          onBotUpdated(res.bot);
          setAutoSaveStatus('saved');
        })
        .catch(() => {
          setAutoSaveStatus('idle');
        });
    }, 750);
    return () => window.clearTimeout(timer);
  }, [sysCfg, bot.id, activeGuildId]);
  useEffect(() => {
    if (bot.connectionMode === 'live' || activeGuildId) {
      api
        .getBotGuildMeta(bot.id, activeGuildId || undefined)
        .then((res) => setMeta(res.meta))
        .catch(() => undefined);
    }
  }, [bot.id, activeGuildId, bot.connectionMode]);

  const textChannels =
    meta?.textChannels ||
    bot.liveGuilds?.find((g) => g.guildId === activeGuildId)?.textChannels ||
    [];
  const roles = meta?.roles || [];
  const p = bot.prefix || '!';

  const handleSaveSystemConfig = async () => {
    setSaving(true);
    try {
      const res = await api.updateBotSystemConfig(bot.id, {
        ...sysCfg,
        guildId: activeGuildId || sysCfg.guildId,
      });
      onBotUpdated(res.bot);
      onNotice(
        locale === 'ar'
          ? '✅ تم حفظ إعدادات الحماية واللوق والترحيب للنظام.'
          : '✅ System protection & welcome config saved.'
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSendBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bcMessage.trim()) return;
    if (bcType === 'rolebc' && bcRoleId) {
      onRunCommand(`${p}rolebc ${bcRoleId} ${bcMessage.trim()}`);
    } else {
      onRunCommand(`${p}${bcType} ${bcMessage.trim()}`);
    }
    setBcMessage('');
  };

  const handleStartGiveaway = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gwPrize.trim()) return;
    onRunCommand(`${p}gstart ${gwDuration || '10m'} ${gwWinners || '1'} ${gwPrize.trim()}`);
    setGwPrize('');
  };

  const filteredCmds = catalog.filter((item) => {
    const catOk = activeCat === 'all' || item.category === activeCat;
    const q = searchQuery.trim().toLowerCase();
    const textOk =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.desc.toLowerCase().includes(q) ||
      item.usage.toLowerCase().includes(q);
    return catOk && textOk;
  });

  const protectionSwitches: Array<{ key: keyof BotSystemConfig; labelAr: string; labelEn: string }> = [
    { key: 'antiLink', labelAr: 'منع الروابط', labelEn: 'Anti-Link' },
    { key: 'antiInvite', labelAr: 'منع دعوات الدسكورد', labelEn: 'Anti-Invite' },
    { key: 'antiSpam', labelAr: 'مكافحة السبام', labelEn: 'Anti-Spam' },
    { key: 'antiMention', labelAr: 'منع المنشن الجماعي', labelEn: 'Anti-Mention' },
    { key: 'antiNuke', labelAr: 'حماية التخريب', labelEn: 'Anti-Nuke' },
    { key: 'antiCaps', labelAr: 'منع الحروف الكبيرة', labelEn: 'Anti-Caps' },
    { key: 'wordFilterEnabled', labelAr: 'فلتر الكلمات', labelEn: 'Word Filter' },
  ];

  return (
    <div className="p-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[var(--text-primary)]">
              {locale === 'ar'
                ? `لوحة السستم الشاملة (${totalCount}+ أمر حقيقي + حماية أوتوماتيكية)`
                : `Complete System Control (${totalCount}+ Real Commands & AutoMod)`}
            </h4>
            <p className="text-xs text-[var(--text-muted)]">
              {locale === 'ar'
                ? 'برودكاست، جيفاوي، إدارة كاملة، رومات، رتب، فويس، حماية 24/7، ترحيب، ورتبة تلقائية (بدون أي أوامر ألعاب)'
                : 'Broadcast, Giveaways, Moderation, Channels, Roles, Voice, Protection & Utilities'}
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
                  ? '✓ محفوظ تلقائياً'
                  : '✓ Auto-saved'}
            </span>
          )}
          <button
            type="button"
            onClick={handleSaveSystemConfig}
            disabled={saving}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer disabled:opacity-50"
          >
            {saving ? '...' : locale === 'ar' ? 'حفظ إعدادات الحماية والترحيب' : 'Save System Config'}
          </button>
        </div>
      </div>

      {/* AutoMod Toggles & Channels */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {protectionSwitches.map((sw) => {
            const on = Boolean(sysCfg[sw.key]);
            return (
              <button
                key={sw.key}
                type="button"
                onClick={() => setSysCfg((prev) => ({ ...prev, [sw.key]: !on }))}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                  on
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                    : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                }`}
              >
                {on ? '🛡️ ' : ''}
                {locale === 'ar' ? sw.labelAr : sw.labelEn}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <select
            value={sysCfg.logChannelId || ''}
            onChange={(e) => setSysCfg((prev) => ({ ...prev, logChannelId: e.target.value }))}
            className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          >
            <option value="">{locale === 'ar' ? 'قناة اللوق العام (Log Channel)...' : 'General Log Channel...'}</option>
            {textChannels.map((c) => (
              <option key={c.id} value={c.id}>
                #{c.name}
              </option>
            ))}
          </select>

          <select
            value={sysCfg.welcomeChannelId || ''}
            onChange={(e) => setSysCfg((prev) => ({ ...prev, welcomeChannelId: e.target.value }))}
            className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          >
            <option value="">{locale === 'ar' ? 'قناة الترحيب (Welcome Channel)...' : 'Welcome Channel...'}</option>
            {textChannels.map((c) => (
              <option key={c.id} value={c.id}>
                #{c.name}
              </option>
            ))}
          </select>

          <select
            value={sysCfg.autoRoleId || ''}
            onChange={(e) => setSysCfg((prev) => ({ ...prev, autoRoleId: e.target.value }))}
            className="px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          >
            <option value="">{locale === 'ar' ? 'رتبة تلقائية عند الدخول (AutoRole)...' : 'AutoRole on Join...'}</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                @{r.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Quick Broadcast & Quick Giveaway Builders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <form
          onSubmit={handleSendBroadcast}
          className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2.5"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
            <Megaphone className="w-4 h-4 text-[var(--brand-accent)]" />
            <span>{locale === 'ar' ? 'إرسال برودكاست سريع (DM Broadcast)' : 'Quick Broadcast Runner'}</span>
          </div>
          <div className="flex gap-2">
            <select
              value={bcType}
              onChange={(e) => setBcType(e.target.value as 'bc' | 'obc' | 'rolebc')}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
            >
              <option value="bc">{locale === 'ar' ? 'الكل (!bc)' : 'All (!bc)'}</option>
              <option value="obc">{locale === 'ar' ? 'الأونلاين (!obc)' : 'Online (!obc)'}</option>
              <option value="rolebc">{locale === 'ar' ? 'رتبة معينة (!rolebc)' : 'Role (!rolebc)'}</option>
            </select>
            {bcType === 'rolebc' && (
              <select
                value={bcRoleId}
                onChange={(e) => setBcRoleId(e.target.value)}
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              >
                <option value="">{locale === 'ar' ? 'اختر الرتبة...' : 'Select role...'}</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    @{r.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={bcMessage}
              onChange={(e) => setBcMessage(e.target.value)}
              placeholder={locale === 'ar' ? 'اكتب نص البرودكاست المرسل للخاص...' : 'Broadcast DM message...'}
              className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
            />
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
            >
              {locale === 'ar' ? 'إرسال' : 'Send'}
            </button>
          </div>
        </form>

        <form
          onSubmit={handleStartGiveaway}
          className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2.5"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
            <Gift className="w-4 h-4 text-[var(--brand-accent)]" />
            <span>{locale === 'ar' ? 'بدء جيفاوي سريع (Giveaway)' : 'Quick Giveaway Launcher'}</span>
          </div>
          <div className="grid grid-cols-12 gap-2">
            <input
              type="text"
              value={gwDuration}
              onChange={(e) => setGwDuration(e.target.value)}
              placeholder="10m"
              className="col-span-3 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              dir="ltr"
            />
            <input
              type="number"
              min={1}
              max={20}
              value={gwWinners}
              onChange={(e) => setGwWinners(e.target.value)}
              placeholder="1"
              className="col-span-2 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              dir="ltr"
            />
            <input
              type="text"
              value={gwPrize}
              onChange={(e) => setGwPrize(e.target.value)}
              placeholder={locale === 'ar' ? 'الجائزة (مثال: Discord Nitro)...' : 'Prize...'}
              className="col-span-5 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
            />
            <button
              type="submit"
              className="col-span-2 px-2 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
            >
              {locale === 'ar' ? 'بدء' : 'Start'}
            </button>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono" dir="ltr">
            {p}gstart &lt;duration&gt; &lt;winners&gt; &lt;prize&gt; · {p}greroll · {p}gdrop · {p}gend
          </div>
        </form>
      </div>

      {/* Searchable 185+ Command Catalog */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute top-2.5 start-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                locale === 'ar'
                  ? `ابحث ضمن ${totalCount}+ أمر سستم (ban, mute, bc, giveaway, lock, role...)`
                  : `Search ${totalCount}+ system commands...`
              }
              className="w-full ps-8 pe-3 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            />
          </div>
          <span className="text-xs font-mono text-[var(--text-muted)]">
            {filteredCmds.length} / {totalCount}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_TABS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCat(cat.id)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border cursor-pointer ${
                activeCat === cat.id
                  ? 'bg-[var(--brand-accent)] text-white border-[var(--brand-accent)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-hairline)]'
              }`}
            >
              {locale === 'ar' ? cat.ar : cat.en}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-64 overflow-y-auto p-0.5">
          {filteredCmds.map((c) => (
            <button
              key={c.name}
              type="button"
              onClick={() => onRunCommand(`${p}${c.name}`)}
              className="text-start p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--brand-accent)] transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[var(--brand-accent)]" dir="ltr">
                  <Terminal className="w-3 h-3 inline me-1" />
                  {p}
                  {c.name}
                </span>
                <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">{c.category}</span>
              </div>
              <div className="text-[11px] text-[var(--text-primary)] truncate">{c.desc}</div>
              <div className="text-[10px] font-mono text-[var(--text-muted)] truncate" dir="ltr">
                {p}
                {c.usage}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
