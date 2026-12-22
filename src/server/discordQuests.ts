import crypto from 'node:crypto';
import type {
  DiscordQuestRunStatus,
  DiscordQuestSummary,
  QuestSpeedMode,
} from '../types/cloud.ts';
import { resolveAndValidateDiscordToken } from './discordServices.ts';

const DISCORD_USER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) discord/1.0.9178 Chrome/130.0.6723.191 Electron/33.2.1 Safari/537.36';

const SUPER_PROPERTIES_B64 = Buffer.from(
  JSON.stringify({
    os: 'Windows',
    browser: 'Discord Client',
    release_channel: 'stable',
    client_version: '1.0.9178',
    os_version: '10.0.22631',
    os_arch: 'x64',
    app_arch: 'x64',
    system_locale: 'en-US',
    client_build_number: 356920,
    native_build_number: 57180,
    client_event_source: null,
  }),
  'utf8'
).toString('base64');

function buildUserQuestHeaders(rawToken: string): Record<string, string> {
  return {
    Authorization: rawToken,
    'Content-Type': 'application/json',
    'User-Agent': DISCORD_USER_UA,
    'X-Super-Properties': SUPER_PROPERTIES_B64,
    'X-Discord-Locale': 'en-US',
    Origin: 'https://discord.com',
    Referer: 'https://discord.com/discovery/quests',
  };
}

const SUPPORTED_TASKS = [
  'WATCH_VIDEO',
  'WATCH_VIDEO_ON_MOBILE',
  'PLAY_ON_DESKTOP',
  'PLAY_ON_MOBILE',
  'STREAM_ON_DESKTOP',
  'PLAY_ACTIVITY',
] as const;

interface RawDiscordQuest {
  id: string;
  config?: {
    application?: { id?: string; name?: string };
    expires_at?: string;
    messages?: {
      quest_name?: string;
      game_title?: string;
      game_publisher?: string;
    };
    assets?: {
      hero?: string;
      quest_bar_hero?: string;
      game_tile?: string;
      logotype?: string;
    };
    task_config?: {
      tasks?: Record<string, { type?: string; target?: number }>;
    };
    task_config_v2?: {
      tasks?: Record<string, { type?: string; target?: number }>;
    };
    rewards_config?: {
      rewards?: Array<{
        type?: number;
        orb_quantity?: number;
        asset?: string;
        messages?: { name?: string; name_with_article?: string };
      }>;
    };
  };
  user_status?: {
    enrolled_at?: string | null;
    completed_at?: string | null;
    claimed_at?: string | null;
    progress?: Record<string, { value?: number }>;
  } | null;
}

function formatQuestDurationEn(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  const parts: string[] = [];
  if (mins > 0) parts.push(`${mins} ${mins === 1 ? 'minute' : 'minutes'}`);
  if (rem > 0 || parts.length === 0) parts.push(`${rem} ${rem === 1 ? 'second' : 'seconds'}`);
  return parts.join(', ');
}

function formatQuestTaskLabel(taskType: string, targetSec: number): string {
  const dur = formatQuestDurationEn(targetSec);
  switch (taskType) {
    case 'WATCH_VIDEO':
      return `Watch a video for ${dur}`;
    case 'WATCH_VIDEO_ON_MOBILE':
      return `Watch a video on mobile for ${dur}`;
    case 'PLAY_ON_DESKTOP':
      return `Play on desktop for ${dur}`;
    case 'PLAY_ON_MOBILE':
      return `Play on mobile for ${dur}`;
    case 'STREAM_ON_DESKTOP':
      return `Stream on desktop for ${dur}`;
    case 'PLAY_ACTIVITY':
      return `Play activity for ${dur}`;
    default:
      return `${taskType.replace(/_/g, ' ').toLowerCase()} for ${dur}`;
  }
}

function resolveQuestAssetUrl(questId: string, asset?: string): string | undefined {
  if (!asset || typeof asset !== 'string') return undefined;
  if (asset.startsWith('http://') || asset.startsWith('https://')) return asset;
  if (asset.startsWith('quests/')) return `https://cdn.discordapp.com/${asset}`;
  return `https://cdn.discordapp.com/quests/${questId}/${asset}`;
}

function normalizeQuest(q: RawDiscordQuest): DiscordQuestSummary | null {
  if (!q?.id || !q?.config) return null;
  const expiresAt = q.config.expires_at || '';
  if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
    return null;
  }

  const tasksMap = q.config.task_config_v2?.tasks || q.config.task_config?.tasks || {};
  const taskEntries = Object.entries(tasksMap);
  const picked =
    taskEntries.find(([k]) => (SUPPORTED_TASKS as readonly string[]).includes(k)) ||
    taskEntries[0];

  const taskType = picked?.[0] || picked?.[1]?.type || 'UNKNOWN';
  const targetSeconds = Number(picked?.[1]?.target || 900);
  const progressObj = q.user_status?.progress?.[taskType];
  const currentSeconds = Math.max(0, Math.floor(Number(progressObj?.value || 0)));

  const tasks = taskEntries.map(([k, cfg]) => {
    const tType = cfg?.type || k;
    const tSec = Number(cfg?.target || 900);
    const cSec = Math.max(0, Math.floor(Number(q.user_status?.progress?.[k]?.value ?? q.user_status?.progress?.[tType]?.value ?? 0)));
    return {
      type: tType,
      label: formatQuestTaskLabel(tType, tSec),
      targetSeconds: tSec,
      currentSeconds: cSec,
    };
  });

  const rawRewards = q.config.rewards_config?.rewards || [];
  const rewards = rawRewards
    .map((r) => {
      if (r.messages?.name) return r.messages.name;
      if (r.messages?.name_with_article) return r.messages.name_with_article;
      if (typeof r.orb_quantity === 'number' && r.orb_quantity > 0) {
        return `${r.orb_quantity} Orbs`;
      }
      return '';
    })
    .filter(Boolean);

  const heroAsset = q.config.assets?.quest_bar_hero || q.config.assets?.hero;
  const bannerUrl = resolveQuestAssetUrl(q.id, heroAsset);
  const rewardAsset = rawRewards.find((r) => Boolean(r.asset))?.asset;
  const thumbnailUrl =
    resolveQuestAssetUrl(q.id, rewardAsset) ||
    resolveQuestAssetUrl(q.id, q.config.assets?.game_tile) ||
    resolveQuestAssetUrl(q.id, q.config.assets?.logotype) ||
    bannerUrl;
  const rewardName = rewards[0];

  return {
    id: q.id,
    questName:
      q.config.messages?.quest_name ||
      q.config.messages?.game_title ||
      q.config.application?.name ||
      `Quest ${q.id}`,
    gameTitle:
      q.config.messages?.game_title ||
      q.config.application?.name ||
      'Discord Quest',
    publisher: q.config.messages?.game_publisher,
    appId: q.config.application?.id || '',
    taskType,
    targetSeconds,
    currentSeconds,
    enrolled: Boolean(q.user_status?.enrolled_at),
    enrolledAt: q.user_status?.enrolled_at || null,
    completed: Boolean(q.user_status?.completed_at),
    claimed: Boolean(q.user_status?.claimed_at),
    expiresAt,
    rewardName,
    rewards,
    tasks,
    thumbnailUrl,
    bannerUrl,
    supported: (SUPPORTED_TASKS as readonly string[]).includes(taskType),
  };
}

export async function fetchDiscordQuests(rawToken: string): Promise<{
  account: { id: string; username: string; globalName?: string; avatarUrl?: string };
  quests: DiscordQuestSummary[];
}> {
  const validated = await resolveAndValidateDiscordToken(rawToken, 'user');
  if (!validated.ok || !validated.rawToken || !validated.account) {
    throw new Error(validated.error || 'تعذر التحقق من توكن الحساب الشخصي.');
  }
  if (validated.account.bot) {
    throw new Error('مهام Discord Quests تتطلب توكن حساب شخصي (User Token) وليس توكن بوت.');
  }

  const res = await fetch('https://discord.com/api/v9/quests/@me', {
    headers: buildUserQuestHeaders(validated.rawToken),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(
      typeof errBody?.message === 'string'
        ? `Discord API: ${errBody.message}`
        : `فشل جلب مهام كويست من دسكورد (${res.status})`
    );
  }

  const data = (await res.json()) as { quests?: RawDiscordQuest[] } | RawDiscordQuest[];
  const list = Array.isArray(data) ? data : Array.isArray(data?.quests) ? data.quests : [];
  const quests = list
    .map(normalizeQuest)
    .filter((item): item is DiscordQuestSummary => item !== null)
    .sort((a, b) => Number(a.completed) - Number(b.completed));

  return {
    account: {
      id: validated.account.id,
      username: validated.account.username,
      globalName: validated.account.globalName,
      avatarUrl: validated.account.avatarUrl,
    },
    quests,
  };
}

interface ActiveQuestJob {
  run: DiscordQuestRunStatus;
  timer: NodeJS.Timeout | null;
  cancelled: boolean;
}

const questJobs = new Map<string, ActiveQuestJob>();

function appendRunLog(run: DiscordQuestRunStatus, msg: string) {
  const stamp = new Date().toISOString().slice(11, 19);
  run.logs.push(`[${stamp}] ${msg}`);
  if (run.logs.length > 60) {
    run.logs = run.logs.slice(-60);
  }
}

export function listQuestRunsForUser(userId: string): DiscordQuestRunStatus[] {
  return Array.from(questJobs.values())
    .map((j) => j.run)
    .filter((r) => r.userId === userId)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
    .slice(0, 15);
}

export function listDiscordSlashQuestRuns(): DiscordQuestRunStatus[] {
  return Array.from(questJobs.values())
    .map((j) => j.run)
    .filter((r) => r.userId.startsWith('discord:'))
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
    .slice(0, 15);
}

export function stopQuestRunForUser(userId: string, runId: string): DiscordQuestRunStatus | null {
  const job = questJobs.get(runId);
  if (!job || job.run.userId !== userId) return null;
  job.cancelled = true;
  if (job.timer) {
    clearTimeout(job.timer);
    job.timer = null;
  }
  if (job.run.state === 'running') {
    job.run.state = 'stopped';
    job.run.finishedAt = new Date().toISOString();
    appendRunLog(job.run, 'تم إيقاف مهمة كويست بأمان بناءً على طلب المستخدم.');
  }
  return job.run;
}

export async function startSafeQuestRun(opts: {
  userId: string;
  savedTokenId: string;
  rawToken: string;
  accountTag: string;
  quest: DiscordQuestSummary;
  speedMode: QuestSpeedMode;
  onCompleted?: (run: DiscordQuestRunStatus) => void;
}): Promise<DiscordQuestRunStatus> {
  if (!opts.quest.supported) {
    throw new Error(`نوع المهمة (${opts.quest.taskType}) غير مدعوم تلقائياً حالياً.`);
  }
  if (opts.quest.completed) {
    throw new Error('هذه المهمة مكتملة بالفعل على حسابك.');
  }

  // Stop any existing run for the same user + token + quest
  for (const [existingId, existingJob] of questJobs.entries()) {
    if (
      existingJob.run.userId === opts.userId &&
      existingJob.run.savedTokenId === opts.savedTokenId &&
      existingJob.run.state === 'running'
    ) {
      stopQuestRunForUser(opts.userId, existingId);
    }
  }

  const cleanToken = opts.rawToken.replace(/^(Bot|Bearer)\s+/i, '').trim();
  const headers = buildUserQuestHeaders(cleanToken);
  const isVideoTask =
    opts.quest.taskType === 'WATCH_VIDEO' || opts.quest.taskType === 'WATCH_VIDEO_ON_MOBILE';

  // Strictly safe human-paced intervals (never instant bursts)
  const baseIntervalSec = isVideoTask
    ? opts.speedMode === 'ultra-safe'
      ? 12
      : 10
    : opts.speedMode === 'ultra-safe'
      ? 42
      : 30;

  const run: DiscordQuestRunStatus = {
    id: `qrun_${crypto.randomBytes(5).toString('hex')}`,
    userId: opts.userId,
    savedTokenId: opts.savedTokenId,
    accountTag: opts.accountTag,
    questId: opts.quest.id,
    questName: opts.quest.questName,
    taskType: opts.quest.taskType,
    speedMode: opts.speedMode,
    state: 'running',
    currentSeconds: opts.quest.currentSeconds,
    targetSeconds: opts.quest.targetSeconds,
    intervalSec: baseIntervalSec,
    startedAt: new Date().toISOString(),
    logs: [],
  };

  const job: ActiveQuestJob = {
    run,
    timer: null,
    cancelled: false,
  };
  questJobs.set(run.id, job);

  // Prune old completed runs in memory (>25)
  if (questJobs.size > 40) {
    const oldestDone = Array.from(questJobs.entries())
      .filter(([, j]) => j.run.state !== 'running')
      .slice(0, questJobs.size - 25);
    for (const [k] of oldestDone) questJobs.delete(k);
  }

  appendRunLog(
    run,
    `بدء التشغيل الآمن (${opts.speedMode === 'ultra-safe' ? 'الأمان الأقصى 1x حقيقي' : 'آمن متوازن'}) لمهمة "${opts.quest.questName}" (${opts.quest.taskType}).`
  );

  // Step 1: Enroll if needed
  if (!opts.quest.enrolled) {
    try {
      const enrollRes = await fetch(
        `https://discord.com/api/v9/quests/${encodeURIComponent(opts.quest.id)}/enroll`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ location: 11, is_targeted: false }),
        }
      );
      if (enrollRes.ok) {
        appendRunLog(run, 'تم تسجيل الاشتراك في المهمة بنجاح.');
      } else {
        appendRunLog(run, `تنبيه الاشتراك (${enrollRes.status}) — سيتم متابعة التحقق.`);
      }
    } catch (err) {
      appendRunLog(
        run,
        `تعذر طلب الاشتراك: ${err instanceof Error ? err.message : 'network error'}`
      );
    }
  }

  const streamKey = `call:${opts.quest.id}:1`;
  const startedWallMs = Date.now();
  const initialProgressSec = opts.quest.currentSeconds;

  const scheduleNextTick = (delayMs: number) => {
    if (job.cancelled || run.state !== 'running') return;
    job.timer = setTimeout(runStep, delayMs);
  };

  const runStep = async () => {
    if (job.cancelled || run.state !== 'running') return;

    try {
      if (isVideoTask) {
        // Real wall-clock elapsed pacing (1x strictly or max 1.1x)
        const elapsedRealSec = Math.floor((Date.now() - startedWallMs) / 1000);
        const speedMult = opts.speedMode === 'ultra-safe' ? 1.0 : 1.12;
        const allowedMaxTimestamp = Math.min(
          opts.quest.targetSeconds,
          Math.floor(initialProgressSec + elapsedRealSec * speedMult + 2)
        );
        const nextTs = Math.min(
          opts.quest.targetSeconds,
          Math.max(run.currentSeconds + 1, allowedMaxTimestamp)
        );

        const res = await fetch(
          `https://discord.com/api/v9/quests/${encodeURIComponent(opts.quest.id)}/video-progress`,
          {
            method: 'POST',
            headers,
            body: JSON.stringify({ timestamp: nextTs }),
          }
        );

        if (res.status === 429) {
          const retry = await res.json().catch(() => ({}));
          const waitSec = Math.min(120, Math.max(15, Number(retry?.retry_after || 20) + 4));
          appendRunLog(run, `تقييد سرعة مؤقت من دسكورد (429) — انتظار آمن ${waitSec} ثانية.`);
          scheduleNextTick(waitSec * 1000);
          return;
        }

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(
            typeof errJson?.message === 'string'
              ? errJson.message
              : `Discord HTTP ${res.status}`
          );
        }

        const payload = (await res.json().catch(() => ({}))) as { completed_at?: string | null };
        run.currentSeconds = nextTs;
        run.lastHeartbeatAt = new Date().toISOString();
        appendRunLog(
          run,
          `تحديث مشاهدة آمن: ${run.currentSeconds} / ${run.targetSeconds} ثانية.`
        );

        if (payload?.completed_at || run.currentSeconds >= run.targetSeconds) {
          run.currentSeconds = run.targetSeconds;
          run.state = 'completed';
          run.finishedAt = new Date().toISOString();
          appendRunLog(run, 'اكتملت المهمة بنجاح! يمكنك استلام الجائزة داخل تطبيق دسكورد.');
          try {
            opts.onCompleted?.(run);
          } catch {
            // non-fatal callback
          }
          return;
        }

        const jitterMs = Math.floor(Math.random() * 2500);
        scheduleNextTick(baseIntervalSec * 1000 + jitterMs);
        return;
      }

      // Play / Stream / Activity Quest heartbeat
      const bodyPayload =
        opts.quest.taskType === 'STREAM_ON_DESKTOP'
          ? { stream_key: streamKey, terminal: false }
          : opts.quest.taskType === 'PLAY_ACTIVITY'
            ? { stream_key: `call:${opts.quest.id}:1`, terminal: false }
            : { application_id: opts.quest.appId, terminal: false };

      const res = await fetch(
        `https://discord.com/api/v9/quests/${encodeURIComponent(opts.quest.id)}/heartbeat`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify(bodyPayload),
        }
      );

      if (res.status === 429) {
        const retry = await res.json().catch(() => ({}));
        const waitSec = Math.min(150, Math.max(20, Number(retry?.retry_after || 30) + 5));
        appendRunLog(run, `تقييد سرعة من دسكورد (429) — تهدئة آمنة ${waitSec} ثانية.`);
        scheduleNextTick(waitSec * 1000);
        return;
      }

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(
          typeof errJson?.message === 'string'
            ? errJson.message
            : `Discord HTTP ${res.status}`
        );
      }

      const hbData = (await res.json().catch(() => ({}))) as {
        progress?: Record<string, { value?: number }>;
        completed_at?: string | null;
      };
      const serverVal = Number(hbData?.progress?.[opts.quest.taskType]?.value || 0);
      run.currentSeconds = Math.max(
        run.currentSeconds,
        Math.min(run.targetSeconds, Math.floor(serverVal || run.currentSeconds + baseIntervalSec))
      );
      run.lastHeartbeatAt = new Date().toISOString();
      appendRunLog(
        run,
        `نبضة نشاط آمنة (Heartbeat): ${run.currentSeconds} / ${run.targetSeconds} ثانية.`
      );

      if (hbData?.completed_at || run.currentSeconds >= run.targetSeconds) {
        await fetch(
          `https://discord.com/api/v9/quests/${encodeURIComponent(opts.quest.id)}/heartbeat`,
          {
            method: 'POST',
            headers,
            body: JSON.stringify({ ...bodyPayload, terminal: true }),
          }
        ).catch(() => {});
        run.currentSeconds = run.targetSeconds;
        run.state = 'completed';
        run.finishedAt = new Date().toISOString();
        appendRunLog(run, 'تم إكمال مهمة كويست بنجاح تام! يمكنك المطالبة بالمكافأة الآن من دسكورد.');
        try {
          opts.onCompleted?.(run);
        } catch {
          // non-fatal callback
        }
        return;
      }

      const jitterMs = Math.floor(Math.random() * 4500);
      scheduleNextTick(baseIntervalSec * 1000 + jitterMs);
    } catch (err) {
      run.state = 'error';
      run.error = err instanceof Error ? err.message : 'Quest step failed';
      run.finishedAt = new Date().toISOString();
      appendRunLog(run, `توقف التشغيل لحماية الحساب: ${run.error}`);
    }
  };

  // Start first real step safely after a short 2.5s natural delay
  scheduleNextTick(2500);
  return run;
}
