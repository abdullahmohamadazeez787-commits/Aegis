import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Play,
  RefreshCw,
  ShieldCheck,
  Square,
  Trophy,
} from 'lucide-react';
import type {
  DiscordQuestRunStatus,
  DiscordQuestSummary,
  Locale,
  PublicUser,
  QuestSpeedMode,
  SavedDiscordToken,
} from '../../types/cloud';
import { api } from '../../lib/api';

interface QuestsTabProps {
  locale: Locale;
  user: PublicUser | null;
  savedTokens: SavedDiscordToken[];
  selectedSavedTokenId: string;
  onSelectSavedTokenId: (id: string) => void;
  onTokensChanged: () => void;
  onRequireAuth: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export function QuestsTab({
  locale,
  user,
  savedTokens,
  selectedSavedTokenId,
  onSelectSavedTokenId,
  onTokensChanged,
  onRequireAuth,
}: QuestsTabProps) {
  const isAr = locale === 'ar';
  const userTokens = savedTokens.filter((t) => t.tokenType === 'user');

  const [tokenSource, setTokenSource] = useState<'saved' | 'new'>(() =>
    userTokens.length > 0 ? 'saved' : 'new'
  );
  const [rawToken, setRawToken] = useState('');
  const [tokenLabel, setTokenLabel] = useState('');

  const [loadingQuests, setLoadingQuests] = useState(false);
  const [startingQuest, setStartingQuest] = useState(false);
  const [quests, setQuests] = useState<DiscordQuestSummary[]>([]);
  const [accountInfo, setAccountInfo] = useState<{
    id: string;
    username: string;
    globalName?: string;
    avatarUrl?: string;
  } | null>(null);
  const [selectedQuestId, setSelectedQuestId] = useState('');
  const [speedMode, setSpeedMode] = useState<QuestSpeedMode>('ultra-safe');
  const [runs, setRuns] = useState<DiscordQuestRunStatus[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const loadRuns = async () => {
    if (!user) return;
    try {
      const res = await api.getQuestRuns();
      setRuns(res.runs);
    } catch {
      // non-fatal
    }
  };

  useEffect(() => {
    if (!user) return;
    void loadRuns();
  }, [user?.id]);

  // Poll live quest runner progress while a quest is actively running
  useEffect(() => {
    const hasActiveRun = runs.some((r) => r.state === 'running');
    if (!hasActiveRun || !user) return;
    const id = window.setInterval(() => {
      void loadRuns();
    }, 3000);
    return () => window.clearInterval(id);
  }, [runs, user?.id]);

  const buildAuthPayload = () => {
    if (tokenSource === 'saved') {
      const chosenId = selectedSavedTokenId || userTokens[0]?.id || '';
      return { savedTokenId: chosenId };
    }
    return { token: rawToken.trim(), label: tokenLabel.trim() || undefined };
  };

  const handleFetchQuests = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setLoadingQuests(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const payload = buildAuthPayload();
      if (!payload.savedTokenId && !payload.token) {
        throw new Error(
          isAr ? 'اختر توكن حساب محفوظ أو أدخل توكن حسابك الشخصي.' : 'Select or paste a User Token first.'
        );
      }
      const res = await api.listDiscordQuests(payload);
      setAccountInfo(res.account);
      setQuests(res.quests);
      if (res.savedToken) {
        onSelectSavedTokenId(res.savedToken.id);
        setTokenSource('saved');
        setRawToken('');
        onTokensChanged();
      }
      const firstIncomplete = res.quests.find((q) => !q.completed && q.supported) || res.quests[0];
      if (firstIncomplete) {
        setSelectedQuestId(firstIncomplete.id);
      }
      setNoticeMsg(
        isAr
          ? `تم جلب ${res.quests.length} مهمة كويست لحساب ${res.account.globalName || res.account.username} وحُفظ التوكن تلقائياً.`
          : `Loaded ${res.quests.length} quests for ${res.account.username} and saved token.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load quests');
    } finally {
      setLoadingQuests(false);
    }
  };

  const selectedQuest = quests.find((q) => q.id === selectedQuestId) || null;

  const handleStartQuest = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!selectedQuest) {
      setErrorMsg(isAr ? 'اختر مهمة من القائمة أولاً.' : 'Select a quest first.');
      return;
    }
    setStartingQuest(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await api.startQuestRun({
        ...buildAuthPayload(),
        quest: selectedQuest,
        speedMode,
      });
      setRuns((prev) => [res.run, ...prev.filter((r) => r.id !== res.run.id)]);
      if (res.savedToken) {
        onSelectSavedTokenId(res.savedToken.id);
        onTokensChanged();
      }
      setNoticeMsg(
        isAr
          ? `تم بدء المهمة "${selectedQuest.questName}" بالوضع الآمن (${speedMode === 'ultra-safe' ? 'سرعة 1x حقيقية' : 'متوازن آمن'}).`
          : `Started "${selectedQuest.questName}" safely.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to start quest');
    } finally {
      setStartingQuest(false);
    }
  };

  const handleStopRun = async (runId: string) => {
    try {
      const res = await api.stopQuestRun(runId);
      setRuns((prev) => prev.map((r) => (r.id === runId ? res.run : r)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to stop quest run');
    }
  };

  return (
    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <span>
              {isAr
                ? 'إكمال مهام Discord Quests (بسرعة آمنة جداً)'
                : 'Discord Quests Runner (Ultra-Safe Pacing)'}
            </span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] max-w-[74ch]">
            {isAr
              ? 'أدخل توكن حسابك الشخصي (يُحفظ تلقائياً)، اختر مهمة كويست المتاحة، وشغّلها بسرعة إنسانية حقيقية 1x بدون قفزات عشوائية مع حماية تلقائية ضد Rate-Limit.'
              : 'Select a saved User Token (auto-saved), pick any eligible Discord Quest, and run progress at real 1x human-paced intervals with automatic 429 guard.'}
          </p>
        </div>
      </div>

      {/* Honest Safety Policy & Pacing Notice */}
      <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-200">
        <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-bold">
            {isAr ? 'معلومات الأمان والسرعة الحقيقية' : 'Safety & Pacing Transparency'}
          </div>
          <p className="opacity-90 leading-relaxed">
            {isAr
              ? 'يعتمد النظام على السرعة الحقيقية (1x كل 12 ثانية للفيديو و42 ثانية للنبضات) لمحاكاة التفاعل الطبيعي وتفادي القفزات الفورية الخطيرة. تنبيه: أتمتة الحسابات الشخصية عبر التوكن تخضع لسياسات دسكورد واستخدامها على مسؤوليتك.'
              : 'Uses strict 1x real-time intervals (12s video / 42s gameplay heartbeats) with automatic 429 pause. Note: automating user accounts carries Discord ToS risk.'}
          </p>
        </div>
      </div>

      {/* Token Selection & Fetch Quests */}
      <form
        onSubmit={handleFetchQuests}
        className="p-4 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <KeyRound className="w-4 h-4 text-[var(--brand-accent)]" />
            <span>
              {isAr
                ? 'توكن الحساب الشخصي (User Token — يُحفظ تلقائياً)'
                : 'Personal Discord User Token (Auto-Saved)'}
            </span>
          </div>

          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setTokenSource('saved')}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                tokenSource === 'saved'
                  ? 'bg-[var(--brand-accent)] text-white'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {isAr ? `محفوظ (${userTokens.length})` : `Saved (${userTokens.length})`}
            </button>
            <button
              type="button"
              onClick={() => setTokenSource('new')}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                tokenSource === 'new'
                  ? 'bg-[var(--brand-accent)] text-white'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {isAr ? 'توكن جديد' : 'New Token'}
            </button>
          </div>
        </div>

        {tokenSource === 'saved' ? (
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={selectedSavedTokenId}
              onChange={(e) => onSelectSavedTokenId(e.target.value)}
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            >
              <option value="">
                {userTokens.length === 0
                  ? isAr
                    ? 'لا يوجد توكن حساب شخصي محفوظ — اختر "توكن جديد"'
                    : 'No saved user tokens — switch to New Token'
                  : isAr
                    ? 'اختر توكن حسابك...'
                    : 'Choose saved account token...'}
              </option>
              {userTokens.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label} · @{t.username} ({t.tokenMasked})
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={loadingQuests}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingQuests ? 'animate-spin' : ''}`} />
              <span>{loadingQuests ? '...' : isAr ? 'جلب مهام كويست' : 'Load Quests'}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
            <input
              type="text"
              value={tokenLabel}
              onChange={(e) => setTokenLabel(e.target.value)}
              placeholder={isAr ? 'اسم الحساب (اختياري)' : 'Account Label (optional)'}
              className="md:col-span-3 px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            />
            <input
              type="password"
              value={rawToken}
              onChange={(e) => setRawToken(e.target.value)}
              placeholder={isAr ? 'أدخل User Token لحسابك...' : 'Paste your Discord User Token...'}
              className="md:col-span-6 px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              dir="ltr"
            />
            <button
              type="submit"
              disabled={loadingQuests}
              className="md:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingQuests ? 'animate-spin' : ''}`} />
              <span>
                {loadingQuests
                  ? '...'
                  : isAr
                    ? 'حفظ وجلب المهام'
                    : 'Save & Load Quests'}
              </span>
            </button>
          </div>
        )}
      </form>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
          {errorMsg}
        </div>
      )}
      {noticeMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
          {noticeMsg}
        </div>
      )}

      {/* Account Header + Quest Selection + Safe Speed Controls */}
      {accountInfo && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)]">
            <div className="flex items-center gap-3">
              {accountInfo.avatarUrl && (
                <img
                  src={accountInfo.avatarUrl}
                  alt={accountInfo.username}
                  className="w-10 h-10 rounded-full object-cover border border-[var(--border-hairline)]"
                />
              )}
              <div>
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  {accountInfo.globalName || accountInfo.username}
                </div>
                <div className="text-xs font-mono text-[var(--text-muted)]" dir="ltr">
                  @{accountInfo.username} · {quests.length} quests
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[var(--text-muted)]">
                  {isAr ? 'مستوى سرعة الإكمال الآمنة' : 'Safe Completion Speed'}
                </label>
                <select
                  value={speedMode}
                  onChange={(e) => setSpeedMode(e.target.value as QuestSpeedMode)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                >
                  <option value="ultra-safe">
                    {isAr
                      ? 'الأمان الأقصى (1x سرعة حقيقية 100%)'
                      : 'Ultra-Safe (Strict 1x Human Pace)'}
                  </option>
                  <option value="balanced-safe">
                    {isAr
                      ? 'آمن متوازن (تقدم هادئ 1.1x)'
                      : 'Balanced Safe (1.1x Steady Pace)'}
                  </option>
                </select>
              </div>

              <button
                type="button"
                disabled={startingQuest || !selectedQuest || selectedQuest.completed}
                onClick={handleStartQuest}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 mt-4 sm:mt-0"
              >
                <Play className="w-3.5 h-3.5" />
                <span>
                  {startingQuest
                    ? '...'
                    : isAr
                      ? 'بدء إكمال المهمة بأمان'
                      : 'Start Quest Safely'}
                </span>
              </button>
            </div>
          </div>

          {/* Quests Grid */}
          {quests.length === 0 ? (
            <div className="p-6 rounded-xl border border-[var(--border-hairline)] text-center text-xs text-[var(--text-muted)]">
              {isAr
                ? 'لا توجد مهام كويست نشطة متاحة لهذا الحساب حالياً.'
                : 'No active Discord Quests found on this account.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {quests.map((q) => {
                const pct =
                  q.targetSeconds > 0
                    ? Math.min(100, Math.round((q.currentSeconds / q.targetSeconds) * 100))
                    : 0;
                const isSelected = selectedQuestId === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setSelectedQuestId(q.id)}
                    className={`text-start p-4 rounded-xl border transition-colors cursor-pointer space-y-2.5 ${
                      isSelected
                        ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/10'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-soft)]/60 hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-[var(--text-primary)]">
                          {q.questName}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {q.gameTitle} · <span className="font-mono">{q.taskType}</span>
                        </div>
                      </div>
                      {q.completed ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isAr ? 'مكتملة' : 'Done'}</span>
                        </span>
                      ) : (
                        <span className="text-xs font-mono font-bold text-[var(--brand-accent)] shrink-0">
                          {pct}%
                        </span>
                      )}
                    </div>

                    {q.rewardName && (
                      <div className="text-[11px] text-amber-300">
                        {isAr ? `الجائزة: ${q.rewardName}` : `Reward: ${q.rewardName}`}
                      </div>
                    )}

                    <div className="space-y-1">
                      <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--brand-accent)] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] font-mono text-[var(--text-muted)]">
                        <span>
                          {formatDuration(q.currentSeconds)} / {formatDuration(q.targetSeconds)}
                        </span>
                        <span>{q.enrolled ? (isAr ? 'مشترك' : 'Enrolled') : isAr ? 'غير مشترك' : 'Not enrolled'}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Active & Recent Quest Runs Monitor */}
      {runs.length > 0 && (
        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3">
          <div className="text-xs font-bold text-[var(--text-primary)]">
            {isAr ? 'سجل ومتابعة مهام كويست النشطة' : 'Active & Recent Quest Runs'}
          </div>
          <div className="space-y-3">
            {runs.map((r) => {
              const pct =
                r.targetSeconds > 0
                  ? Math.min(100, Math.round((r.currentSeconds / r.targetSeconds) * 100))
                  : 0;
              return (
                <div
                  key={r.id}
                  className="p-4 rounded-xl bg-[var(--bg-soft)] border border-[var(--border-hairline)] space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[var(--text-primary)]">
                        {r.questName} ({r.accountTag})
                      </div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)]">
                        {r.taskType} · {r.speedMode} · {formatDuration(r.currentSeconds)} /{' '}
                        {formatDuration(r.targetSeconds)} ({pct}%)
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[11px] font-bold ${
                          r.state === 'running'
                            ? 'text-emerald-400'
                            : r.state === 'completed'
                              ? 'text-sky-400'
                              : r.state === 'error'
                                ? 'text-red-400'
                                : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {r.state.toUpperCase()}
                      </span>
                      {r.state === 'running' && (
                        <button
                          type="button"
                          onClick={() => handleStopRun(r.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-red-300 bg-red-500/15 border border-red-500/30 rounded-lg cursor-pointer"
                        >
                          <Square className="w-3 h-3" />
                          <span>{isAr ? 'إيقاف' : 'Stop'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {r.logs.length > 0 && (
                    <div
                      className="max-h-28 overflow-y-auto rounded-lg bg-[#0a131d] border border-[var(--border-hairline)] p-2.5 font-mono text-[11px] text-[#d6e2ef] space-y-0.5"
                      dir="ltr"
                    >
                      {r.logs.slice(-6).map((line, i) => (
                        <div key={i}>{line}</div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
