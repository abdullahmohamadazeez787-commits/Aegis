import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bell,
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderOpen,
  Hash,
  KeyRound,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Send,
  Shield,
  Sparkles,
  Square,
  Trash2,
  Zap,
} from 'lucide-react';
import type {
  BotGuildMetaResponse,
  CloudBot,
  DiscordQuestRunStatus,
  DiscordQuestSummary,
  Locale,
  QuestSpeedMode,
  SavedDiscordToken,
} from '../types/cloud';
import { api } from '../lib/api';

interface OwnerQuestsBotSectionProps {
  locale: Locale;
  ownerBots: CloudBot[];
  onBotCreated: (bot: CloudBot) => void;
  onBotUpdated: (bot: CloudBot) => void;
  onBotDeleted: (botId: string) => void;
  onNotice: (msg: string) => void;
}

export function OwnerQuestsBotSection({
  locale,
  ownerBots,
  onBotCreated,
  onBotUpdated,
  onBotDeleted,
  onNotice,
}: OwnerQuestsBotSectionProps) {
  const isAr = locale === 'ar';
  const [selectedId, setSelectedId] = useState(ownerBots[0]?.id || '');
  const activeBot = ownerBots.find((b) => b.id === selectedId) || ownerBots[0] || null;

  // Create form
  const [showCreateForm, setShowCreateForm] = useState(ownerBots.length === 0);
  const [botName, setBotName] = useState('AEGIS Quests & Badges');
  const [botToken, setBotToken] = useState('');
  const [botPrefix, setBotPrefix] = useState('!');
  const [creating, setCreating] = useState(false);

  // Inline token updater
  const [showTokenEditor, setShowTokenEditor] = useState(false);
  const [newBotToken, setNewBotToken] = useState('');
  const [savingBotToken, setSavingBotToken] = useState(false);

  // Instant Guild meta & channels
  const [meta, setMeta] = useState<BotGuildMetaResponse | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [syncingGuilds, setSyncingGuilds] = useState(false);
  const [channelSearch, setChannelSearch] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  // Manual & Test alerts
  const [dropTitle, setDropTitle] = useState('');
  const [dropReward, setDropReward] = useState('');
  const [announcing, setAnnouncing] = useState(false);
  const [testingComplete, setTestingComplete] = useState(false);
  const [panelRoomId, setPanelRoomId] = useState('');
  const [sendingSuitePanel, setSendingSuitePanel] = useState(false);

  // Live Quest scan + run with user token
  const [savedUserTokens, setSavedUserTokens] = useState<SavedDiscordToken[]>([]);
  const [questUserToken, setQuestUserToken] = useState('');
  const [selectedUserTokId, setSelectedUserTokId] = useState('');
  const [speedMode, setSpeedMode] = useState<QuestSpeedMode>('ultra-safe');
  const [quests, setQuests] = useState<DiscordQuestSummary[]>([]);
  const [questAccountTag, setQuestAccountTag] = useState('');
  const [scanningQuests, setScanningQuests] = useState(false);
  const [runningQuestId, setRunningQuestId] = useState<string | null>(null);
  const [questRuns, setQuestRuns] = useState<DiscordQuestRunStatus[]>([]);

  useEffect(() => {
    if (ownerBots.length > 0 && !ownerBots.some((b) => b.id === selectedId)) {
      setSelectedId(ownerBots[0].id);
    }
    if (ownerBots.length === 0) {
      setShowCreateForm(true);
    }
  }, [ownerBots, selectedId]);

  const loadSavedTokens = useCallback(() => {
    api
      .listSavedTokens()
      .then((res) => {
        const users = res.tokens.filter((t) => t.tokenType === 'user');
        setSavedUserTokens(users);
        if (users[0]?.id) setSelectedUserTokId((prev) => prev || users[0].id);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    loadSavedTokens();
  }, [activeBot?.id, loadSavedTokens]);

  const activeGuildId =
    activeBot?.questConfig?.guildId || activeBot?.liveGuilds?.[0]?.guildId || '';

  const loadGuildMetaNow = useCallback(
    async (botId: string, guildId?: string) => {
      if (!guildId) {
        setMeta(null);
        return;
      }
      setLoadingMeta(true);
      try {
        const res = await api.getBotGuildMeta(botId, guildId);
        setMeta(res.meta);
      } catch {
        setMeta(null);
      } finally {
        setLoadingMeta(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!activeBot || !activeGuildId) {
      setMeta(null);
      return;
    }
    void loadGuildMetaNow(activeBot.id, activeGuildId);
  }, [activeBot?.id, activeGuildId, loadGuildMetaNow]);

  // Poll live quest runs whenever a run is active
  const fetchRuns = useCallback(async () => {
    try {
      const res = await api.getQuestRuns();
      setQuestRuns(res.runs || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void fetchRuns();
  }, [fetchRuns, activeBot?.id]);

  const hasActiveRun = questRuns.some((r) => r.state === 'running');
  useEffect(() => {
    if (!hasActiveRun) return;
    const iv = setInterval(() => {
      void fetchRuns();
      if (activeBot) {
        api
          .listBots()
          .then((r) => {
            const updated = (r.bots || []).find((b) => b.id === activeBot.id);
            if (updated) onBotUpdated(updated);
          })
          .catch(() => undefined);
      }
    }, 3500);
    return () => clearInterval(iv);
  }, [hasActiveRun, fetchRuns, activeBot?.id, onBotUpdated]);

  const currentGuildSnapshot = useMemo(
    () => activeBot?.liveGuilds?.find((g) => g.guildId === activeGuildId),
    [activeBot?.liveGuilds, activeGuildId]
  );

  const rawTextChannels = useMemo(
    () => meta?.textChannels || currentGuildSnapshot?.textChannels || [],
    [meta?.textChannels, currentGuildSnapshot?.textChannels]
  );

  const rawCategories = useMemo(
    () => meta?.categories || currentGuildSnapshot?.categories || [],
    [meta?.categories, currentGuildSnapshot?.categories]
  );

  const guildRoles = useMemo(
    () => (meta?.roles || []).filter((r) => !r.managed && r.name !== '@everyone'),
    [meta?.roles]
  );

  const groupedChannels = useMemo(() => {
    const q = channelSearch.trim().toLowerCase();
    const filtered = q
      ? rawTextChannels.filter((c) => c.name.toLowerCase().includes(q))
      : rawTextChannels;

    const catNameMap = new Map<string, string>();
    for (const cat of rawCategories) {
      catNameMap.set(cat.id, cat.name);
    }

    const groups = new Map<string, { label: string; channels: typeof filtered }>();
    for (const ch of filtered) {
      const key = ch.parentId && catNameMap.has(ch.parentId) ? ch.parentId : '__none__';
      const label =
        key === '__none__'
          ? isAr
            ? 'رومات بدون قسم'
            : 'Uncategorized'
          : `📁 ${catNameMap.get(key)}`;
      if (!groups.has(key)) groups.set(key, { label, channels: [] });
      groups.get(key)!.channels.push(ch);
    }
    return Array.from(groups.values());
  }, [rawTextChannels, rawCategories, channelSearch, isAr]);

  const findChannelName = (id?: string) => {
    if (!id) return null;
    return rawTextChannels.find((c) => c.id === id)?.name || id;
  };

  const handleCreateOwnerBot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!botName.trim()) return;
    setCreating(true);
    try {
      const res = await api.createBot({
        templateId: 'discord-quests-owner',
        name: botName.trim(),
        token: botToken.trim(),
        prefix: botPrefix.trim() || '!',
        activityText: 'Discord Quests & Badges',
      });
      setBotToken('');
      setShowCreateForm(false);
      setSelectedId(res.bot.id);
      onBotCreated(res.bot);
      onNotice(
        isAr
          ? '✅ تم إنشاء بوت الكويستات الحصري للمالك وتشغيله!'
          : '✅ Owner Quests Bot created and started!'
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to create owner bot');
    } finally {
      setCreating(false);
    }
  };

  const handleSaveBotToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBot || !newBotToken.trim()) return;
    setSavingBotToken(true);
    try {
      const updated = await api.updateBot(activeBot.id, { newToken: newBotToken.trim() });
      let latestBot = updated.bot;
      try {
        const refreshed = await api.refreshBotGuilds(activeBot.id);
        latestBot = refreshed.bot;
      } catch {
        // ignore secondary refresh fallback
      }
      onBotUpdated(latestBot);
      setNewBotToken('');
      setShowTokenEditor(false);
      const gid = latestBot.questConfig?.guildId || latestBot.liveGuilds?.[0]?.guildId;
      if (gid) void loadGuildMetaNow(latestBot.id, gid);
      onNotice(
        updated.warning ||
          (isAr
            ? '✅ تم ربط توكن البوت وتحديث السيرفرات والرومات بنجاح!'
            : '✅ Bot token linked and servers synced!')
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to update bot token');
    } finally {
      setSavingBotToken(false);
    }
  };

  const handleSyncChannels = async () => {
    if (!activeBot) return;
    setSyncingGuilds(true);
    try {
      const refreshed = await api.refreshBotGuilds(activeBot.id);
      onBotUpdated(refreshed.bot);
      const gid = refreshed.bot.questConfig?.guildId || refreshed.bot.liveGuilds?.[0]?.guildId;
      if (gid) await loadGuildMetaNow(activeBot.id, gid);
      onNotice(
        isAr
          ? `✅ تم تحديث السيرفرات (${refreshed.bot.liveGuilds?.length || 0}) والرومات فوراً!`
          : `✅ Synced ${refreshed.bot.liveGuilds?.length || 0} guilds & channels!`
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to sync guilds');
    } finally {
      setSyncingGuilds(false);
    }
  };

  const handleSaveQuestConfig = async (
    patch: Record<string, unknown>,
    successMsg?: string
  ) => {
    if (!activeBot) return;
    setSavingConfig(true);
    try {
      const res = await api.updateBotQuestConfig(activeBot.id, patch);
      onBotUpdated(res.bot);
      if (typeof patch.guildId === 'string' && patch.guildId) {
        void loadGuildMetaNow(activeBot.id, patch.guildId);
      }
      if (successMsg) onNotice(successMsg);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to save quest config');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleManualAnnounce = async (e?: React.FormEvent, isQuickTest = false) => {
    if (e) e.preventDefault();
    if (!activeBot) return;
    setAnnouncing(true);
    try {
      const res = await api.performBotQuestAction(activeBot.id, {
        action: 'announce-drop',
        title: isQuickTest
          ? 'اختبار إشعار نزول كويست جديد (Test Drop Alert)'
          : dropTitle.trim() || undefined,
        reward: isQuickTest
          ? 'Avatar Decoration / Nitro Orbs'
          : dropReward.trim() || undefined,
      });
      if (res.bot) onBotUpdated(res.bot);
      if (!isQuickTest) {
        setDropTitle('');
        setDropReward('');
      }
      onNotice(
        isAr
          ? '📣 تم إرسال رسالة تنبيه نزول الكويست إلى الروم المحدد في دسكورد بنجاح!'
          : '📣 Quest drop alert posted to Discord channel!'
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Announce failed');
    } finally {
      setAnnouncing(false);
    }
  };

  const handleTestCompleteRoom = async () => {
    if (!activeBot) return;
    setTestingComplete(true);
    try {
      const res = await api.performBotQuestAction(activeBot.id, {
        action: 'test-complete',
      });
      if (res.bot) onBotUpdated(res.bot);
      onNotice(
        isAr
          ? '🎉 تم إرسال إشعار تجربة إكمال المهمة إلى روم الإنجازات بنجاح!'
          : '🎉 Test completion alert posted to Discord!'
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Test completion alert failed');
    } finally {
      setTestingComplete(false);
    }
  };

  const handleSendSuitePanel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBot) return;
    const targetRoom =
      panelRoomId.replace(/[<#>]/g, '').trim() ||
      activeBot.questConfig?.questDropChannelId ||
      rawTextChannels[0]?.id ||
      '';
    if (!/^\d{17,20}$/.test(targetRoom)) {
      onNotice(
        isAr
          ? 'اختر روماً من القائمة أو أدخل آيدي روم دسكورد صحيح (17 إلى 20 رقم).'
          : 'Select a room or enter a valid Discord Channel ID.'
      );
      return;
    }
    setSendingSuitePanel(true);
    try {
      await api.sendQuestSuitePanel(activeBot.id, targetRoom);
      onNotice(
        isAr
          ? `✅ تم إرسال لوحة الكويستات التفاعلية بنجاح إلى الروم #${targetRoom}!`
          : `✅ Quest suite panel sent to channel #${targetRoom}!`
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to send panel');
    } finally {
      setSendingSuitePanel(false);
    }
  };

  const tokenPayload = () =>
    questUserToken.trim()
      ? { token: questUserToken.trim(), saveToken: true }
      : { savedTokenId: selectedUserTokId, saveToken: false };

  const handleScanAndList = async (publishNewDrops: boolean) => {
    if (!activeBot) return;
    if (!questUserToken.trim() && !selectedUserTokId) {
      onNotice(
        isAr
          ? 'أدخل توكن حساب شخصي (User Token) أو اختر من الخزنة أولاً.'
          : 'Select or paste a Discord User Token first.'
      );
      return;
    }
    setScanningQuests(true);
    try {
      if (publishNewDrops) {
        const scanRes = await api.performBotQuestAction(activeBot.id, {
          action: 'scan-drops',
          ...tokenPayload(),
        });
        if (scanRes.bot) onBotUpdated(scanRes.bot);
        const foundCount = scanRes.discovered ?? scanRes.scanned ?? 0;
        const postedCount = scanRes.announced ?? scanRes.newDrops ?? 0;
        if (scanRes.warning) {
          onNotice(`⚠️ ${scanRes.warning}`);
        } else {
          onNotice(
            isAr
              ? `🔍 تم فحص ${foundCount} كويست نشط، ونُشر ${postedCount} كويست جديد في الروم!`
              : `🔍 Scanned ${foundCount} active quests, posted ${postedCount} new drops!`
          );
        }
      }
      const listRes = await api.performBotQuestAction(activeBot.id, {
        action: 'list-quests',
        ...tokenPayload(),
      });
      if (listRes.savedToken) {
        loadSavedTokens();
        setSelectedUserTokId(listRes.savedToken.id);
      }
      setQuests(listRes.quests || []);
      setQuestAccountTag(listRes.account?.username || '');
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Quest scan failed');
    } finally {
      setScanningQuests(false);
    }
  };

  const handleRunQuestViaBot = async (quest: DiscordQuestSummary) => {
    if (!activeBot) return;
    setRunningQuestId(quest.id);
    try {
      const res = await api.performBotQuestAction(activeBot.id, {
        action: 'run-quest',
        questId: quest.id,
        speedMode,
        ...tokenPayload(),
      });
      if (res.bot) onBotUpdated(res.bot);
      await fetchRuns();
      onNotice(
        isAr
          ? `🚀 بدأ إكمال "${quest.questName}" بأمان — وعند انتهاء الوقت سيرسل البوت الإشعار تلقائياً للروم!`
          : `🚀 Started "${quest.questName}" — bot will auto-post completion notice when done!`
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to start quest');
    } finally {
      setRunningQuestId(null);
    }
  };

  const handleStopRun = async (runId: string) => {
    if (!activeBot) return;
    try {
      await api.performBotQuestAction(activeBot.id, { action: 'stop-run', runId });
      await fetchRuns();
      onNotice(isAr ? '⏹️ تم إيقاف المهمة بأمان.' : '⏹️ Quest run stopped.');
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to stop quest run');
    }
  };

  const cfg = activeBot?.questConfig;
  const dropRoomName = findChannelName(cfg?.questDropChannelId);
  const completeRoomName = findChannelName(cfg?.questCompleteChannelId);
  const hasMonitorUserToken = Boolean(cfg?.autoMonitorUserTokenId || savedUserTokens.length > 0);
  const isAutoMonitorReady = Boolean(
    activeBot?.status === 'running' &&
      activeBot?.connectionMode === 'live' &&
      cfg?.notifyOnDrop !== false &&
      cfg?.questDropChannelId &&
      hasMonitorUserToken
  );

  return (
    <div className="rounded-xl border border-amber-500/40 bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {isAr
                  ? 'بوت الكويستات التلقائي والشارات (خاص بالأونر فقط)'
                  : 'Owner-Only Auto Quests & Badges Bot'}
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                <Shield className="w-3 h-3" />
                {isAr ? 'حصري للأونر' : 'Owner Only'}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {isAr
                ? 'اختيار فوري ومرتب للرومات حسب الأقسام + مراقب تلقائي 24/7 ينشر رسالة في دسكورد فور نزول أي كويست أو إكمال أي مهمة.'
                : 'Instant category-grouped channel setup + 24/7 auto drop monitor & instant completion alerts.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:opacity-90 rounded-lg cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isAr ? 'إنشاء بوت كويستات' : 'New Quests Bot'}</span>
        </button>
      </div>

      {/* CREATE FORM */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateOwnerBot}
          className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] grid grid-cols-1 md:grid-cols-12 gap-2.5"
        >
          <input
            type="text"
            required
            value={botName}
            onChange={(e) => setBotName(e.target.value)}
            placeholder={isAr ? 'اسم البوت' : 'Bot Name'}
            className="md:col-span-3 px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          />
          <input
            type="password"
            value={botToken}
            onChange={(e) => setBotToken(e.target.value)}
            placeholder="Discord Bot Token (ضعه هنا للربط الحي الفوري)"
            className="md:col-span-6 px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            dir="ltr"
          />
          <input
            type="text"
            maxLength={4}
            value={botPrefix}
            onChange={(e) => setBotPrefix(e.target.value)}
            placeholder="!"
            className="md:col-span-1 px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            dir="ltr"
          />
          <button
            type="submit"
            disabled={creating}
            className="md:col-span-2 py-2 px-3 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
          >
            {creating ? '...' : isAr ? 'إنشاء وتشغيل' : 'Deploy Bot'}
          </button>
        </form>
      )}

      {ownerBots.length > 0 && activeBot && (
        <div className="space-y-4">
          {/* BOT SWITCHER & CONTROLS */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
            <div className="flex flex-wrap items-center gap-2.5">
              <Bot className="w-5 h-5 text-amber-400" />
              <select
                value={activeBot.id}
                onChange={(e) => setSelectedId(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                {ownerBots.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.status})
                  </option>
                ))}
              </select>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md ${
                  activeBot.connectionMode === 'live' && activeBot.status === 'running'
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    activeBot.connectionMode === 'live' && activeBot.status === 'running'
                      ? 'bg-emerald-400 animate-pulse'
                      : 'bg-amber-400'
                  }`}
                />
                {activeBot.connectionMode === 'live'
                  ? isAr
                    ? `متصل LIVE · ${(activeBot.liveGuilds || []).length} سيرفر`
                    : `LIVE · ${(activeBot.liveGuilds || []).length} guilds`
                  : isAr
                    ? 'بانتظار ربط توكن البوت'
                    : 'Needs Bot Token'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowTokenEditor((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg cursor-pointer"
              >
                <KeyRound className="w-3 h-3 text-amber-400" />
                <span>
                  {activeBot.connectionMode === 'live'
                    ? isAr
                      ? 'تغيير التوكن'
                      : 'Token'
                    : isAr
                      ? 'ربط توكن البوت'
                      : 'Link Token'}
                </span>
              </button>
              {activeBot.botId && (
                <a
                  href={`https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(activeBot.botId)}&permissions=8&scope=bot%20applications.commands`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#5865f2] rounded-lg"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{isAr ? 'دعوة البوت' : 'Invite'}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => api.powerBot(activeBot.id, 'start').then((r) => onBotUpdated(r.bot))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
              >
                <Play className="w-3 h-3" />
                <span>{isAr ? 'تشغيل' : 'Start'}</span>
              </button>
              <button
                type="button"
                onClick={() => api.powerBot(activeBot.id, 'stop').then((r) => onBotUpdated(r.bot))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg cursor-pointer"
              >
                <Square className="w-3 h-3" />
                <span>{isAr ? 'إيقاف' : 'Stop'}</span>
              </button>
              <button
                type="button"
                disabled={syncingGuilds}
                onClick={() => void handleSyncChannels()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${syncingGuilds || loadingMeta ? 'animate-spin' : ''}`} />
                <span>{isAr ? 'تحديث الرومات' : 'Sync Rooms'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  api
                    .powerBot(activeBot.id, 'sync-commands')
                    .then((r) => {
                      onBotUpdated(r.bot);
                      onNotice(isAr ? '✅ تمت مزامنة أوامر Slash!' : '✅ Slash commands synced!');
                    })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg cursor-pointer"
              >
                <Zap className="w-3 h-3 text-amber-400" />
                <span>/Slash</span>
              </button>
              <button
                type="button"
                onClick={() => onBotDeleted(activeBot.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/10 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>{isAr ? 'حذف' : 'Delete'}</span>
              </button>
            </div>
          </div>

          {/* INLINE TOKEN CONNECTOR */}
          {(showTokenEditor || activeBot.connectionMode !== 'live') && (
            <form
              onSubmit={handleSaveBotToken}
              className="p-3.5 rounded-xl border border-amber-500/35 bg-amber-500/5 flex flex-wrap items-center gap-2.5"
            >
              <KeyRound className="w-4 h-4 text-amber-400 shrink-0" />
              <input
                type="password"
                required
                value={newBotToken}
                onChange={(e) => setNewBotToken(e.target.value)}
                placeholder={
                  isAr
                    ? 'الصق Discord Bot Token هنا لربط السيرفرات والرومات فوراً...'
                    : 'Paste Discord Bot Token to connect live...'
                }
                className="flex-1 min-w-[220px] px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                dir="ltr"
              />
              <button
                type="submit"
                disabled={savingBotToken}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {savingBotToken ? '...' : isAr ? 'ربط وجلب الرومات الآن' : 'Connect & Load Channels'}
              </button>
            </form>
          )}

          {/* STEP 1: INSTANT GUILD & CHANNEL PICKER */}
          <div className="p-4 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                <FolderOpen className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>
                  {isAr
                    ? '1. اختيار السيرفر والرومات الفوري (مرتبة حسب الأقسام)'
                    : '1. Instant Server & Category-Grouped Channel Setup'}
                </span>
                {(loadingMeta || savingConfig) && (
                  <span className="text-[11px] font-normal text-amber-300">
                    {isAr ? '· جاري المزامنة...' : '· Syncing...'}
                  </span>
                )}
              </div>

              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 left-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={channelSearch}
                  onChange={(e) => setChannelSearch(e.target.value)}
                  placeholder={isAr ? 'بحث سريع في الرومات...' : 'Filter channels...'}
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Target Server */}
              <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[var(--text-primary)]">
                    {isAr ? 'السيرفر المستهدف' : 'Target Discord Server'}
                  </label>
                  <span className="text-[10px] font-mono text-[var(--text-muted)]">
                    {rawTextChannels.length} {isAr ? 'روم' : 'ch'}
                  </span>
                </div>
                <select
                  value={activeGuildId}
                  onChange={(e) =>
                    void handleSaveQuestConfig(
                      { guildId: e.target.value },
                      isAr ? '✅ تم اختيار السيرفر وجلب الرومات!' : '✅ Server updated!'
                    )
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                >
                  <option value="">{isAr ? 'اختر سيرفر دسكورد...' : 'Select guild...'}</option>
                  {(activeBot.liveGuilds || []).map((g) => (
                    <option key={g.guildId} value={g.guildId}>
                      {g.guildName} ({g.textChannels?.length || 0} روم)
                    </option>
                  ))}
                </select>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {(activeBot.liveGuilds || []).length === 0
                    ? isAr
                      ? 'اربط توكن البوت وادعُ البوت لسيرفرك ثم اضغط "تحديث الرومات".'
                      : 'Invite the bot and click Sync Rooms.'
                    : isAr
                      ? 'يتم حفظ الاختيار فوراً وتلقائياً.'
                      : 'Selections save automatically.'}
                </div>
              </div>

              {/* Quest Drop Alert Room */}
              <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <label className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1">
                    <Hash className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{isAr ? 'روم إشعار نزول الكويست' : 'Quest Drop Alert Room'}</span>
                  </label>
                  {dropRoomName ? (
                    <span className="text-[10px] font-mono text-emerald-400 truncate max-w-[110px]">
                      #{dropRoomName} ✅
                    </span>
                  ) : (
                    <span className="text-[10px] text-amber-400">
                      {isAr ? 'غير محدد' : 'Unset'}
                    </span>
                  )}
                </div>

                <select
                  value={cfg?.questDropChannelId || ''}
                  onChange={(e) =>
                    void handleSaveQuestConfig(
                      {
                        guildId: activeGuildId,
                        questDropChannelId: e.target.value,
                      },
                      isAr ? '✅ تم حفظ روم تنبيهات نزول الكويستات!' : '✅ Drop alert channel saved!'
                    )
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                >
                  <option value="">{isAr ? '-- اختر روم النزول --' : '-- Select Drop Channel --'}</option>
                  {groupedChannels.map((grp) => (
                    <optgroup key={grp.label} label={grp.label}>
                      {grp.channels.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={announcing || !cfg?.questDropChannelId}
                  onClick={() => void handleManualAnnounce(undefined, true)}
                  className="w-full py-1.5 px-2.5 text-[11px] font-semibold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg cursor-pointer disabled:opacity-40"
                >
                  {announcing
                    ? '...'
                    : isAr
                      ? '📤 اختبار إرسال تنبيه نزول الآن'
                      : '📤 Send Test Drop Alert'}
                </button>
              </div>

              {/* Quest Completion Room */}
              <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <label className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
                    <span>{isAr ? 'روم إشعار إكمال المهمة' : 'Quest Completion Room'}</span>
                  </label>
                  {completeRoomName ? (
                    <span className="text-[10px] font-mono text-sky-400 truncate max-w-[110px]">
                      #{completeRoomName} ✅
                    </span>
                  ) : (
                    <span className="text-[10px] text-amber-400">
                      {isAr ? 'غير محدد' : 'Unset'}
                    </span>
                  )}
                </div>

                <select
                  value={cfg?.questCompleteChannelId || ''}
                  onChange={(e) =>
                    void handleSaveQuestConfig(
                      {
                        guildId: activeGuildId,
                        questCompleteChannelId: e.target.value,
                      },
                      isAr ? '✅ تم حفظ روم إشعارات الإكمال!' : '✅ Completion channel saved!'
                    )
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                >
                  <option value="">{isAr ? '-- اختر روم الإكمال --' : '-- Select Completion Room --'}</option>
                  {groupedChannels.map((grp) => (
                    <optgroup key={grp.label} label={grp.label}>
                      {grp.channels.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={!cfg?.questDropChannelId}
                    onClick={() =>
                      void handleSaveQuestConfig(
                        {
                          guildId: activeGuildId,
                          questCompleteChannelId: cfg?.questDropChannelId || '',
                        },
                        isAr ? '✅ تم توحيد الرومين!' : '✅ Synced same room!'
                      )
                    }
                    className="px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer disabled:opacity-40"
                  >
                    {isAr ? 'نفس الروم' : 'Same Room'}
                  </button>
                  <button
                    type="button"
                    disabled={testingComplete || !cfg?.questCompleteChannelId}
                    onClick={() => void handleTestCompleteRoom()}
                    className="flex-1 py-1.5 px-2.5 text-[11px] font-semibold text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 rounded-lg cursor-pointer disabled:opacity-40"
                  >
                    {testingComplete
                      ? '...'
                      : isAr
                        ? '📤 اختبار إشعار إكمال'
                        : '📤 Test Complete Alert'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* STEP 2: 24/7 AUTO DROP MONITOR & MENTION SETTINGS */}
          <div className="p-4 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                <Radio className={`w-4 h-4 ${isAutoMonitorReady ? 'text-emerald-400' : 'text-amber-400'}`} />
                <span>
                  {isAr
                    ? '2. الإشعار التلقائي الفوري عند نزول كويست دسكورد (24/7)'
                    : '2. Automatic Discord Quest Drop Watcher (24/7)'}
                </span>
              </div>

              <span
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md ${
                  isAutoMonitorReady
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                }`}
              >
                {isAutoMonitorReady
                  ? isAr
                    ? `🟢 مراقبة تلقائية شغالة · كل ${cfg?.autoPollIntervalMin || 2} د`
                    : `🟢 Auto-Watcher Active · Every ${cfg?.autoPollIntervalMin || 2}m`
                  : isAr
                    ? '⚠️ اربط البوت + حدد الروم + اختر توكن مراقبة لتفعيل الإرسال التلقائي'
                    : '⚠️ Connect bot + drop channel + monitor token to enable'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                  {isAr ? 'توكن حساب مراقبة نزول الكويستات' : 'Monitor User Token (24/7)'}
                </label>
                <select
                  value={cfg?.autoMonitorUserTokenId || ''}
                  onChange={(e) =>
                    void handleSaveQuestConfig(
                      { autoMonitorUserTokenId: e.target.value },
                      isAr
                        ? '✅ تم ربط توكن المراقبة التلقائية 24/7!'
                        : '✅ 24/7 auto-monitor token linked!'
                    )
                  }
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                >
                  <option value="">
                    {savedUserTokens.length > 0
                      ? isAr
                        ? `تلقائي (${savedUserTokens[0].username})`
                        : `Auto (${savedUserTokens[0].username})`
                      : isAr
                        ? '-- أضف توكن حساب بالأسفل --'
                        : '-- Add User Token Below --'}
                  </option>
                  {savedUserTokens.map((t) => (
                    <option key={t.id} value={t.id}>
                      @{t.username} ({t.label})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                  {isAr ? 'سرعة التحقق التلقائي من دسكورد' : 'Auto Scan Interval'}
                </label>
                <select
                  value={cfg?.autoPollIntervalMin || 2}
                  onChange={(e) =>
                    void handleSaveQuestConfig(
                      { autoPollIntervalMin: Number(e.target.value) },
                      isAr ? '✅ تم تحديث سرعة المراقبة التلقائية!' : '✅ Poll interval updated!'
                    )
                  }
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                >
                  <option value={1}>{isAr ? 'فوري — كل 1 دقيقة' : 'Instant — Every 1 min'}</option>
                  <option value={2}>{isAr ? 'سريع — كل 2 دقيقة (موصى به)' : 'Fast — Every 2 min'}</option>
                  <option value={5}>{isAr ? 'متوازن — كل 5 دقائق' : 'Balanced — Every 5 min'}</option>
                  <option value={10}>{isAr ? 'كل 10 دقائق' : 'Every 10 min'}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                  {isAr ? 'منشن تلقائي مع رسالة النزول' : 'Auto Mention on Drop'}
                </label>
                <select
                  value={cfg?.mentionMode || 'none'}
                  onChange={(e) =>
                    void handleSaveQuestConfig(
                      { mentionMode: e.target.value },
                      isAr ? '✅ تم تحديث إعداد المنشن!' : '✅ Mention updated!'
                    )
                  }
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                >
                  <option value="none">{isAr ? 'بدون منشن' : 'No Mention'}</option>
                  <option value="everyone">@everyone</option>
                  <option value="here">@here</option>
                  <option value="role">{isAr ? 'منشن رتبة محددة' : 'Specific Role'}</option>
                </select>
              </div>

              {cfg?.mentionMode === 'role' ? (
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                    {isAr ? 'اختر الرتبة للمنشن' : 'Select Role to Ping'}
                  </label>
                  <select
                    value={cfg?.mentionRoleId || ''}
                    onChange={(e) =>
                      void handleSaveQuestConfig(
                        { mentionRoleId: e.target.value },
                        isAr ? '✅ تم تعيين رتبة التنبيهات!' : '✅ Alert role saved!'
                      )
                    }
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  >
                    <option value="">{isAr ? '-- اختر رتبة --' : '-- Select Role --'}</option>
                    {guildRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        @{r.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="flex flex-col justify-end gap-1.5">
                  <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cfg?.notifyOnDrop !== false}
                      onChange={(e) =>
                        void handleSaveQuestConfig({ notifyOnDrop: e.target.checked })
                      }
                    />
                    <span>{isAr ? 'نشر تلقائي عند نزول كويست' : 'Auto post on drop'}</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cfg?.notifyOnComplete !== false}
                      onChange={(e) =>
                        void handleSaveQuestConfig({ notifyOnComplete: e.target.checked })
                      }
                    />
                    <span>{isAr ? 'نشر تلقائي عند إكمال مهمة' : 'Auto post on complete'}</span>
                  </label>
                </div>
              )}
            </div>

            {cfg?.mentionMode === 'role' && (
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg?.notifyOnDrop !== false}
                    onChange={(e) =>
                      void handleSaveQuestConfig({ notifyOnDrop: e.target.checked })
                    }
                  />
                  <span>{isAr ? 'نشر تلقائي عند نزول كويست' : 'Auto post on drop'}</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg?.notifyOnComplete !== false}
                    onChange={(e) =>
                      void handleSaveQuestConfig({ notifyOnComplete: e.target.checked })
                    }
                  />
                  <span>{isAr ? 'نشر تلقائي عند إكمال مهمة' : 'Auto post on complete'}</span>
                </label>
              </div>
            )}

            {(cfg?.lastScannedAt || cfg?.lastScanError) && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1 text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  {cfg.lastScannedAt
                    ? isAr
                      ? `آخر فحص تلقائي: ${new Date(cfg.lastScannedAt).toLocaleTimeString()} · تم رصد ${cfg.lastScanCount ?? 0} كويست نشط (تم حفظ ${cfg.announcedQuestIds?.length || 0} كويست مُعلن)`
                      : `Last scan: ${new Date(cfg.lastScannedAt).toLocaleTimeString()} · ${cfg.lastScanCount ?? 0} active`
                    : ''}
                </span>
                {cfg.lastScanError && (
                  <span className="text-red-400">⚠️ {cfg.lastScanError}</span>
                )}
              </div>
            )}
          </div>

          {/* STEP 3: LIVE QUEST SCANNER + AUTO COMPLETION + CUSTOM ANNOUNCEMENT */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-3">
              <div className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span>
                  {isAr
                    ? '3. فحص وإكمال مهام Discord Quests الحقيقية (مع إشعار تلقائي للروم)'
                    : '3. Real Discord Quests Scanner & Auto-Completion'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={selectedUserTokId}
                  onChange={(e) => setSelectedUserTokId(e.target.value)}
                  className="px-2.5 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                >
                  <option value="">{isAr ? '-- اختر توكن حساب محفوظ --' : '-- Saved User Token --'}</option>
                  {savedUserTokens.map((t) => (
                    <option key={t.id} value={t.id}>
                      @{t.username} ({t.label})
                    </option>
                  ))}
                </select>
                <input
                  type="password"
                  value={questUserToken}
                  onChange={(e) => setQuestUserToken(e.target.value)}
                  placeholder="أو الصق توكن حساب شخصي (User Token)..."
                  className="px-2.5 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  dir="ltr"
                />
                <select
                  value={speedMode}
                  onChange={(e) => setSpeedMode(e.target.value as QuestSpeedMode)}
                  className="px-2.5 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                >
                  <option value="ultra-safe">
                    {isAr ? 'السرعة: أمان فائق 1x (موصى به)' : 'Ultra-Safe 1x'}
                  </option>
                  <option value="balanced-safe">
                    {isAr ? 'السرعة: متوازن آمن' : 'Balanced Safe'}
                  </option>
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={scanningQuests}
                  onClick={() => void handleScanAndList(true)}
                  className="flex-1 min-w-[200px] py-2 px-3 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {scanningQuests
                    ? isAr
                      ? 'جاري الفحص...'
                      : 'Scanning...'
                    : isAr
                      ? 'فحص فوري ونشر الكويستات الجديدة بالروم'
                      : 'Scan Now & Post New Drops'}
                </button>
                <button
                  type="button"
                  disabled={scanningQuests}
                  onClick={() => void handleScanAndList(false)}
                  className="py-2 px-3.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {isAr ? 'عرض مهام الحساب فقط' : 'List Quests Only'}
                </button>
              </div>

              {/* LIVE RUNNING QUESTS MONITOR */}
              {questRuns.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                  <div className="text-[11px] font-bold text-[var(--text-muted)]">
                    {isAr ? 'حالة الإكمال المباشر:' : 'Live Quest Progress:'}
                  </div>
                  {questRuns.slice(0, 3).map((run) => {
                    const pct =
                      run.targetSeconds > 0
                        ? Math.min(100, Math.round((run.currentSeconds / run.targetSeconds) * 100))
                        : 0;
                    return (
                      <div
                        key={run.id}
                        className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[var(--text-primary)] truncate">
                            {run.questName} (@{run.accountTag})
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-[11px] text-emerald-400">
                              {pct}% ({run.currentSeconds}/{run.targetSeconds}s)
                            </span>
                            {run.state === 'running' && (
                              <button
                                type="button"
                                onClick={() => void handleStopRun(run.id)}
                                className="px-2 py-0.5 text-[10px] font-semibold text-red-300 bg-red-500/15 rounded cursor-pointer"
                              >
                                {isAr ? 'إيقاف' : 'Stop'}
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[var(--bg-soft)] overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              run.state === 'completed'
                                ? 'bg-emerald-500'
                                : run.state === 'error'
                                  ? 'bg-red-500'
                                  : 'bg-[var(--brand-accent)]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        {run.logs.length > 0 && (
                          <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
                            {run.logs[run.logs.length - 1]}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* QUEST LIST */}
              {quests.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                  <div className="text-xs font-semibold text-[var(--text-muted)]">
                    {isAr
                      ? `مهام كويست لحساب @${questAccountTag} (${quests.length})`
                      : `Quests for @${questAccountTag} (${quests.length})`}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                    {quests.map((q) => {
                      const pct =
                        q.targetSeconds > 0
                          ? Math.min(100, Math.round((q.currentSeconds / q.targetSeconds) * 100))
                          : 0;
                      return (
                        <div
                          key={q.id}
                          className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-bold text-[var(--text-primary)] truncate">
                              {q.questName}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] truncate">
                              🎁 {q.rewardName || q.gameTitle}
                            </div>
                            <div className="text-[10px] font-mono text-[var(--text-muted)]">
                              {q.taskType} · {Math.round(q.targetSeconds / 60)}m ({pct}%)
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={q.completed || !q.supported || runningQuestId === q.id}
                            onClick={() => void handleRunQuestViaBot(q)}
                            className="px-3 py-1.5 text-[11px] font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            {q.completed
                              ? isAr
                                ? 'مكتملة ✅'
                                : 'Done'
                              : !q.supported
                                ? isAr
                                  ? 'غير مدعوم'
                                  : 'Unsupported'
                                : runningQuestId === q.id
                                  ? '...'
                                  : isAr
                                    ? 'إكمال + إشعار'
                                    : 'Complete'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* MANUAL ANNOUNCEMENT + DISCORD COMMANDS */}
            <div className="lg:col-span-4 space-y-3">
              <form
                onSubmit={(e) => void handleManualAnnounce(e, false)}
                className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-2.5"
              >
                <div className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isAr ? 'نشر تنبيه كويست مخصص بالروم' : 'Custom Drop Alert'}</span>
                </div>
                <input
                  type="text"
                  value={dropTitle}
                  onChange={(e) => setDropTitle(e.target.value)}
                  placeholder={isAr ? 'عنوان الكويست الجديد...' : 'Quest Title...'}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                />
                <input
                  type="text"
                  value={dropReward}
                  onChange={(e) => setDropReward(e.target.value)}
                  placeholder={isAr ? 'المكافأة (مثال: Avatar Decor)' : 'Reward...'}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  disabled={announcing}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{announcing ? '...' : isAr ? 'إرسال للروم الآن' : 'Post to Channel'}</span>
                </button>
              </form>

              <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-2">
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  {isAr ? 'أوامر البوت داخل سيرفر دسكورد (/ Slash Commands)' : 'Live Discord Slash Commands'}
                </div>
                <div className="space-y-1.5 text-[11px] font-mono text-[var(--text-muted)]" dir="ltr">
                  <div>
                    <span className="text-sky-400">/quests</span>{' '}
                    <span className="text-emerald-400">({activeBot.prefix || '!'}quests)</span> —{' '}
                    <span dir="rtl" className="font-sans">
                      {isAr ? 'عرض الكويستات النشطة بأرقامها [1] [2] وحالة المراقب' : 'Numbered active quests'}
                    </span>
                  </div>
                  <div>
                    <span className="text-sky-400">/completequest</span>{' '}
                    <span className="text-amber-300">[quest] [speed] [token]</span> —{' '}
                    <span dir="rtl" className="font-sans">
                      {isAr
                        ? 'إكمال أي مهمة من داخل السيرفر (مخفي لك فقط) + إشعار تلقائي بالروم عند الانتهاء'
                        : 'Complete any quest ephemerally inside Discord + auto completion ping'}
                    </span>
                  </div>
                  <div>
                    <span className="text-sky-400">/queststop</span> —{' '}
                    <span dir="rtl" className="font-sans">
                      {isAr ? 'إيقاف إكمال المهمة الحالية بأمان' : 'Stop running quest safely'}
                    </span>
                  </div>
                  <div>
                    <span className="text-sky-400">/badge</span>{' '}
                    <span className="text-emerald-400">({activeBot.prefix || '!'}badge @user)</span> —{' '}
                    <span dir="rtl" className="font-sans">
                      {isAr ? 'فحص شارات أي حساب حقيقي' : 'Real account badges'}
                    </span>
                  </div>
                  <div>
                    <span className="text-sky-400">/questnotify</span>{' '}
                    <span className="text-emerald-400">({activeBot.prefix || '!'}questnotify)</span> —{' '}
                    <span dir="rtl" className="font-sans">
                      {isAr ? 'إرسال تنبيه كويست للروم' : 'Post quest alert'}
                    </span>
                  </div>
                  <div>
                    <span className="text-sky-400">/questpanel</span>{' '}
                    <span className="text-emerald-400">
                      ({activeBot.prefix || '!'}questpanel / {activeBot.prefix || '!'}لوحة)
                    </span>{' '}
                    —{' '}
                    <span dir="rtl" className="font-sans">
                      {isAr
                        ? 'إرسال لوحة الكويستات والبوستات والنيترو وكشف البروفايل التفاعلية للروم'
                        : 'Send interactive Quest/Boost/Nitro/Profile panel'}
                    </span>
                  </div>
                </div>
              </div>

              <form
                onSubmit={handleSendSuitePanel}
                className="p-4 rounded-xl border border-[var(--brand-accent)]/30 bg-[var(--bg-soft)] space-y-2.5"
              >
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  {isAr ? 'إرسال لوحة الكويستات التفاعلية (Panel) إلى روم محدد' : 'Send Interactive Quest Panel'}
                </div>
                <select
                  value={rawTextChannels.some((c) => c.id === panelRoomId) ? panelRoomId : ''}
                  onChange={(e) => {
                    if (e.target.value) setPanelRoomId(e.target.value);
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                >
                  <option value="">
                    {rawTextChannels.length > 0
                      ? isAr
                        ? 'اختر روم من السيرفر...'
                        : 'Choose server channel...'
                      : isAr
                        ? 'أدخل آيدي الروم بالأسفل'
                        : 'Enter channel ID below'}
                  </option>
                  {rawTextChannels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      #{ch.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={panelRoomId}
                  onChange={(e) => setPanelRoomId(e.target.value)}
                  placeholder={isAr ? 'أو أدخل آيدي الروم مباشرة...' : 'Or Channel ID...'}
                  dir="ltr"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  disabled={sendingSuitePanel}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingSuitePanel ? '...' : isAr ? 'إرسال بانل الكويست للروم الآن' : 'Send Panel Now'}</span>
                </button>
              </form>
            </div>
          </div>

          {/* STEP 4: COMPLETED QUESTS FEED */}
          {(cfg?.completedLogs || []).length > 0 && (
            <div className="p-4 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-2">
              <div className="text-xs font-bold text-[var(--text-primary)]">
                {isAr ? 'سجل الإشعارات المرسلة للمهام المكتملة:' : 'Announced Completed Quests Feed:'}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                {(cfg?.completedLogs || []).slice(0, 6).map((log) => (
                  <div
                    key={log.id}
                    className="text-xs text-emerald-300 bg-[var(--bg-surface)] px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] truncate"
                  >
                    ✅ {log.userTag} — {log.questName} {log.rewardName ? `(${log.rewardName})` : ''}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
