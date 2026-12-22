import type { DiscordCloneResult, DiscordGuildSummary, DiscordServerStats } from '../types/cloud.ts';

const DISCORD_API_BASE = 'https://discord.com/api/v10';
const DISCORD_UA = 'AEGISCloudDiscordServices (https://aegis-cloud.app, 3.1)';
const SNOWFLAKE_RE = /^\d{17,22}$/;

export interface ValidatedDiscordAccount {
  id: string;
  username: string;
  globalName?: string;
  avatarUrl?: string;
  bot: boolean;
  verified?: boolean;
  email?: string;
}

export interface TokenValidationResult {
  ok: boolean;
  tokenType?: 'bot' | 'user';
  authHeader?: string;
  rawToken?: string;
  account?: ValidatedDiscordAccount;
  error?: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isValidDiscordSnowflake(value: string): boolean {
  return SNOWFLAKE_RE.test(value.trim());
}

export async function discordRateLimitedFetch(
  apiPath: string,
  authHeader: string,
  options: { method?: string; body?: unknown; maxRetries?: number } = {}
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const method = options.method || 'GET';
  const maxRetries = Math.max(4, options.maxRetries ?? 8);
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const res = await fetch(`${DISCORD_API_BASE}${apiPath}`, {
        method,
        headers: {
          Authorization: authHeader,
          ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          'User-Agent': DISCORD_UA,
        },
        signal: AbortSignal.timeout(12000),
        ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      });

      const text = await res.text();
      let data: unknown = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = text;
      }

      if (res.status === 429 && attempt < maxRetries - 1) {
        const bodyRetry =
          data && typeof data === 'object' && 'retry_after' in data
            ? Number((data as { retry_after?: number }).retry_after)
            : Number(res.headers.get('retry-after') || res.headers.get('x-ratelimit-reset-after') || 1.5);
        const waitMs = Math.min(25_000, Math.max(450, Math.ceil((bodyRetry || 1.5) * 1000) + 200));
        await sleep(waitMs);
        continue;
      }

      const remaining = Number(res.headers.get('x-ratelimit-remaining'));
      const resetAfter = Number(res.headers.get('x-ratelimit-reset-after'));
      if (res.ok && remaining === 0 && Number.isFinite(resetAfter) && resetAfter > 0 && resetAfter <= 5) {
        await sleep(Math.ceil(resetAfter * 1000) + 120);
      }

      return { ok: res.ok, status: res.status, data };
    } catch (err) {
      if (attempt === maxRetries - 1) {
        return { ok: false, status: 0, data: err instanceof Error ? err.message : 'Network error' };
      }
      await sleep(600);
    }
  }
  return { ok: false, status: 0, data: 'Discord API retry limit exceeded' };
}

function formatDiscordError(res: { status: number; data: unknown }, fallback: string): string {
  if (res.data && typeof res.data === 'object' && 'message' in res.data) {
    return `${String((res.data as { message?: string }).message)} (HTTP ${res.status})`;
  }
  return `${fallback} (HTTP ${res.status})`;
}

export async function resolveAndValidateDiscordToken(
  inputToken: string,
  preferredType: 'auto' | 'bot' | 'user' = 'auto'
): Promise<TokenValidationResult> {
  const cleaned = inputToken.trim().replace(/^Bot\s+/i, '').trim();
  if (!cleaned || cleaned.length < 20) {
    return { ok: false, error: 'التوكن غير صالح أو قصير جداً.' };
  }

  const attempts: Array<{ kind: 'bot' | 'user'; header: string }> =
    preferredType === 'bot'
      ? [{ kind: 'bot', header: `Bot ${cleaned}` }]
      : preferredType === 'user'
        ? [{ kind: 'user', header: cleaned }]
        : [
            { kind: 'bot', header: `Bot ${cleaned}` },
            { kind: 'user', header: cleaned },
          ];

  const probeAttempt = async (att: { kind: 'bot' | 'user'; header: string }) => {
    const res = await discordRateLimitedFetch('/users/@me', att.header);
    return { att, res };
  };

  const results = await Promise.all(attempts.map(probeAttempt));
  let lastStatus = 0;
  for (const { att, res } of results) {
    lastStatus = res.status;
    if (res.ok && res.data && typeof res.data === 'object') {
      const u = res.data as {
        id?: string;
        username?: string;
        global_name?: string | null;
        avatar?: string | null;
        bot?: boolean;
        verified?: boolean;
      };
      if (u.id && u.username) {
        return {
          ok: true,
          tokenType: u.bot || att.kind === 'bot' ? 'bot' : 'user',
          authHeader: att.header,
          rawToken: cleaned,
          account: {
            id: u.id,
            username: u.username,
            globalName: u.global_name || undefined,
            avatarUrl: u.avatar
              ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=256`
              : undefined,
            bot: Boolean(u.bot),
            verified: Boolean(u.verified),
          },
        };
      }
    }
  }

  return {
    ok: false,
    error:
      lastStatus === 401
        ? 'تم رفض التوكن من Discord (تأكد أنه صحيح وغير منتهي الصلاحية).'
        : `تعذر التحقق من التوكن (HTTP ${lastStatus || 0}).`,
  };
}

export async function fetchDiscordGuildsOwnedSplit(authHeader: string): Promise<{
  ok: boolean;
  all: DiscordGuildSummary[];
  owned: DiscordGuildSummary[];
  nonOwned: DiscordGuildSummary[];
  error?: string;
}> {
  const res = await discordRateLimitedFetch('/users/@me/guilds?with_counts=true', authHeader);
  if (!res.ok || !Array.isArray(res.data)) {
    return {
      ok: false,
      all: [],
      owned: [],
      nonOwned: [],
      error: formatDiscordError(res, 'فشل جلب السيرفرات من Discord'),
    };
  }

  const all: DiscordGuildSummary[] = [];
  for (const item of res.data as Array<{
    id?: string;
    name?: string;
    icon?: string | null;
    owner?: boolean;
    permissions?: string;
    approximate_member_count?: number;
  }>) {
    if (!item.id) continue;
    const permsStr = String(item.permissions || '0');
    let hasAdmin = Boolean(item.owner);
    try {
      const bits = BigInt(permsStr);
      if ((bits & BigInt(0x8)) === BigInt(0x8)) hasAdmin = true;
    } catch {
      // ignore BigInt parse failure
    }
    all.push({
      id: item.id,
      name: item.name || item.id,
      iconUrl: item.icon ? `https://cdn.discordapp.com/icons/${item.id}/${item.icon}.png?size=128` : undefined,
      owner: Boolean(item.owner),
      permissions: permsStr,
      memberCount: typeof item.approximate_member_count === 'number' ? item.approximate_member_count : undefined,
      hasAdmin,
    });
  }

  const owned = all.filter((g) => g.owner);
  const nonOwned = all.filter((g) => !g.owner);
  return { ok: true, all, owned, nonOwned };
}

export async function leaveDiscordGuilds(
  authHeader: string,
  guildIds: string[]
): Promise<{
  results: Array<{ guildId: string; guildName: string; ok: boolean; error?: string }>;
  leftCount: number;
  failedCount: number;
}> {
  const cleanIds = Array.from(new Set(guildIds.map((x) => x.trim()).filter(isValidDiscordSnowflake))).slice(0, 60);
  const guildSnapshot = await fetchDiscordGuildsOwnedSplit(authHeader);
  const byId = new Map(guildSnapshot.all.map((g) => [g.id, g]));

  const results: Array<{ guildId: string; guildName: string; ok: boolean; error?: string }> = [];
  let leftCount = 0;
  let failedCount = 0;

  for (const gid of cleanIds) {
    const meta = byId.get(gid);
    const guildName = meta?.name || gid;
    if (meta?.owner) {
      failedCount++;
      results.push({
        guildId: gid,
        guildName,
        ok: false,
        error: 'أنت مالك هذا السيرفر (Discord لا يسمح بمغادرة سيرفر تملكه مباشرة).',
      });
      continue;
    }

    const res = await discordRateLimitedFetch(`/users/@me/guilds/${gid}`, authHeader, {
      method: 'DELETE',
    });
    if (res.ok || res.status === 204) {
      leftCount++;
      results.push({ guildId: gid, guildName, ok: true });
    } else {
      failedCount++;
      results.push({
        guildId: gid,
        guildName,
        ok: false,
        error: formatDiscordError(res, 'تعذرت المغادرة'),
      });
    }
    await sleep(250);
  }

  return { results, leftCount, failedCount };
}

async function fetchImageAsDataUri(url: string): Promise<string | undefined> {
  try {
    const res = await fetch(url);
    if (!res.ok) return undefined;
    const ct = (res.headers.get('content-type') || 'image/png').split(';')[0];
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > 8 * 1024 * 1024) return undefined;
    return `data:${ct};base64,${buf.toString('base64')}`;
  } catch {
    return undefined;
  }
}

export async function cloneDiscordServer(opts: {
  sourceAuthHeader: string;
  targetAuthHeader: string;
  sourceGuildId: string;
  targetGuildId: string;
  cloneProfile: boolean;
  cloneRoles: boolean;
  cloneChannels: boolean;
  cloneEmojis: boolean;
  clearTargetFirst: boolean;
}): Promise<DiscordCloneResult> {
  const {
    sourceAuthHeader,
    targetAuthHeader,
    sourceGuildId,
    targetGuildId,
    cloneProfile,
    cloneRoles,
    cloneChannels,
    cloneEmojis,
    clearTargetFirst,
  } = opts;

  const logs: string[] = [];
  const errors: string[] = [];

  if (!isValidDiscordSnowflake(sourceGuildId) || !isValidDiscordSnowflake(targetGuildId)) {
    return {
      ok: false,
      sourceGuildName: sourceGuildId,
      targetGuildName: targetGuildId,
      rolesCreated: 0,
      categoriesCreated: 0,
      channelsCreated: 0,
      emojisCreated: 0,
      profileUpdated: false,
      errors: ['معرف السيرفر المصدر أو الهدف غير صالح (يجب أن يكون Discord ID رقماً).'],
      logs: [],
    };
  }

  if (sourceGuildId === targetGuildId) {
    return {
      ok: false,
      sourceGuildName: sourceGuildId,
      targetGuildName: targetGuildId,
      rolesCreated: 0,
      categoriesCreated: 0,
      channelsCreated: 0,
      emojisCreated: 0,
      profileUpdated: false,
      errors: ['لا يمكن نسخ السيرفر إلى نفسه؛ اختر سيرفراً هدفاً مختلفاً.'],
      logs: [],
    };
  }

  const [srcGuildRes, srcRolesRes, srcChannelsRes, tgtGuildRes, tgtRolesRes, tgtChannelsRes] =
    await Promise.all([
      discordRateLimitedFetch(`/guilds/${sourceGuildId}`, sourceAuthHeader),
      discordRateLimitedFetch(`/guilds/${sourceGuildId}/roles`, sourceAuthHeader),
      discordRateLimitedFetch(`/guilds/${sourceGuildId}/channels`, sourceAuthHeader),
      discordRateLimitedFetch(`/guilds/${targetGuildId}`, targetAuthHeader),
      discordRateLimitedFetch(`/guilds/${targetGuildId}/roles`, targetAuthHeader),
      discordRateLimitedFetch(`/guilds/${targetGuildId}/channels`, targetAuthHeader),
    ]);

  if (!srcGuildRes.ok || !srcGuildRes.data || typeof srcGuildRes.data !== 'object') {
    return {
      ok: false,
      sourceGuildName: sourceGuildId,
      targetGuildName: targetGuildId,
      rolesCreated: 0,
      categoriesCreated: 0,
      channelsCreated: 0,
      emojisCreated: 0,
      profileUpdated: false,
      errors: [`تعذر الوصول إلى السيرفر المصدر (${sourceGuildId}): ${formatDiscordError(srcGuildRes, 'No Access')}`],
      logs: [],
    };
  }

  if (!tgtGuildRes.ok || !tgtGuildRes.data || typeof tgtGuildRes.data !== 'object') {
    return {
      ok: false,
      sourceGuildName: (srcGuildRes.data as { name?: string }).name || sourceGuildId,
      targetGuildName: targetGuildId,
      rolesCreated: 0,
      categoriesCreated: 0,
      channelsCreated: 0,
      emojisCreated: 0,
      profileUpdated: false,
      errors: [`تعذر الوصول إلى السيرفر الهدف (${targetGuildId}): ${formatDiscordError(tgtGuildRes, 'No Access')}`],
      logs: [],
    };
  }

  const srcGuild = srcGuildRes.data as { id: string; name: string; icon?: string | null; description?: string | null };
  const tgtGuild = tgtGuildRes.data as { id: string; name: string; features?: string[] };
  const tgtFeatures = new Set(Array.isArray(tgtGuild.features) ? tgtGuild.features : []);

  logs.push(`المصدر: ${srcGuild.name} (${srcGuild.id}) -> الهدف: ${tgtGuild.name} (${tgtGuild.id})`);

  const roleIdMap = new Map<string, string>();
  roleIdMap.set(srcGuild.id, tgtGuild.id); // map @everyone cleanly

  let rolesCreated = 0;
  let categoriesCreated = 0;
  let channelsCreated = 0;
  let emojisCreated = 0;
  let profileUpdated = false;

  // Step 1: Optionally clean Target Guild channels & custom roles (up to 400 channels / 300 roles)
  if (clearTargetFirst) {
    const tgtChannels = Array.isArray(tgtChannelsRes.data)
      ? (tgtChannelsRes.data as Array<{ id: string; name: string }>)
      : [];
    for (const ch of tgtChannels.slice(0, 400)) {
      const delRes = await discordRateLimitedFetch(`/channels/${ch.id}`, targetAuthHeader, {
        method: 'DELETE',
        maxRetries: 8,
      });
      if (!delRes.ok) {
        errors.push(`تعذر حذف الغرفة ${ch.name}: ${formatDiscordError(delRes, 'Forbidden')}`);
      }
      await sleep(110);
    }

    const tgtRoles = Array.isArray(tgtRolesRes.data)
      ? (tgtRolesRes.data as Array<{ id: string; name: string; managed?: boolean }>)
      : [];
    for (const role of tgtRoles.slice(0, 300)) {
      if (role.id === tgtGuild.id || role.managed) continue;
      await discordRateLimitedFetch(`/guilds/${targetGuildId}/roles/${role.id}`, targetAuthHeader, {
        method: 'DELETE',
        maxRetries: 8,
      });
      await sleep(110);
    }
    logs.push('تم تنظيف كافة الغرف والرتب القابلة للحذف في السيرفر الهدف.');
  }

  // Step 2: Clone Server Name, Icon & Core Settings
  if (cloneProfile) {
    const fullSrcGuild = srcGuild as {
      id: string;
      name: string;
      icon?: string | null;
      description?: string | null;
      verification_level?: number;
      default_message_notifications?: number;
      explicit_content_filter?: number;
    };
    const patchBody: Record<string, unknown> = {
      name: fullSrcGuild.name,
      ...(typeof fullSrcGuild.verification_level === 'number'
        ? { verification_level: fullSrcGuild.verification_level }
        : {}),
      ...(typeof fullSrcGuild.default_message_notifications === 'number'
        ? { default_message_notifications: fullSrcGuild.default_message_notifications }
        : {}),
      ...(typeof fullSrcGuild.explicit_content_filter === 'number'
        ? { explicit_content_filter: fullSrcGuild.explicit_content_filter }
        : {}),
    };
    if (fullSrcGuild.icon) {
      const ext = fullSrcGuild.icon.startsWith('a_') ? 'gif' : 'png';
      const iconUri = await fetchImageAsDataUri(
        `https://cdn.discordapp.com/icons/${fullSrcGuild.id}/${fullSrcGuild.icon}.${ext}?size=512`
      );
      if (iconUri) patchBody.icon = iconUri;
    }
    const patchRes = await discordRateLimitedFetch(`/guilds/${targetGuildId}`, targetAuthHeader, {
      method: 'PATCH',
      body: patchBody,
      maxRetries: 8,
    });
    if (patchRes.ok) {
      profileUpdated = true;
      logs.push(`تم نسخ اسم وأيقونة وإعدادات السيرفر: "${fullSrcGuild.name}"`);
    } else {
      errors.push(`تعذر تحديث اسم/صورة السيرفر الهدف: ${formatDiscordError(patchRes, 'Missing MANAGE_GUILD')}`);
    }
  }

  // Step 3: Full Role Cloning (supports up to 300 roles + @everyone base permissions + exact position order)
  if (cloneRoles && Array.isArray(srcRolesRes.data)) {
    type RawRole = {
      id: string;
      name: string;
      permissions: string;
      color: number;
      hoist: boolean;
      mentionable: boolean;
      position: number;
      managed?: boolean;
      unicode_emoji?: string | null;
    };

    const rawSrcRoles = srcRolesRes.data as RawRole[];
    const everyoneSrc = rawSrcRoles.find((r) => r.id === srcGuild.id);
    if (everyoneSrc) {
      await discordRateLimitedFetch(`/guilds/${targetGuildId}/roles/${tgtGuild.id}`, targetAuthHeader, {
        method: 'PATCH',
        body: { permissions: String(everyoneSrc.permissions || '0') },
        maxRetries: 6,
      });
    }

    const srcRoles = rawSrcRoles
      .filter((r) => r.id !== srcGuild.id && !r.managed)
      .sort((a, b) => a.position - b.position)
      .slice(0, 300);

    const rolePositionsPayload: Array<{ id: string; position: number }> = [];

    for (const role of srcRoles) {
      const createRes = await discordRateLimitedFetch(`/guilds/${targetGuildId}/roles`, targetAuthHeader, {
        method: 'POST',
        body: {
          name: role.name.slice(0, 100),
          permissions: String(role.permissions || '0'),
          color: role.color || 0,
          hoist: Boolean(role.hoist),
          mentionable: Boolean(role.mentionable),
          ...(role.unicode_emoji && tgtFeatures.has('ROLE_ICONS')
            ? { unicode_emoji: role.unicode_emoji }
            : {}),
        },
        maxRetries: 8,
      });
      if (createRes.ok && createRes.data && typeof createRes.data === 'object') {
        const created = createRes.data as { id: string };
        roleIdMap.set(role.id, created.id);
        rolePositionsPayload.push({ id: created.id, position: role.position });
        rolesCreated++;
      } else {
        const errMsg = formatDiscordError(createRes, 'Role error');
        errors.push(`فشل إنشاء رتبة "${role.name}": ${errMsg}`);
        if (errMsg.toLowerCase().includes('maximum number of server roles')) {
          break;
        }
      }
      await sleep(130);
    }

    if (rolePositionsPayload.length > 1) {
      await discordRateLimitedFetch(`/guilds/${targetGuildId}/roles`, targetAuthHeader, {
        method: 'PATCH',
        body: rolePositionsPayload,
        maxRetries: 6,
      });
    }
    logs.push(`تم نسخ ${rolesCreated} رتبة بالكامل مع الصلاحيات والألوان والترتيب.`);
  }

  // Step 4: Full Categories & Channels Cloning (supports up to 400 channels + exact permission_overwrites)
  if (cloneChannels && Array.isArray(srcChannelsRes.data)) {
    type RawChannel = {
      id: string;
      name: string;
      type: number;
      position: number;
      parent_id?: string | null;
      topic?: string | null;
      nsfw?: boolean;
      bitrate?: number;
      user_limit?: number;
      rate_limit_per_user?: number;
      permission_overwrites?: Array<{ id: string; type: number; allow: string; deny: string }>;
    };

    const allSrcChannels = (srcChannelsRes.data as RawChannel[]).slice(0, 400);

    const mapOverwrites = (ows?: Array<{ id: string; type: number; allow: string; deny: string }>) => {
      if (!Array.isArray(ows)) return [];
      const mapped: Array<{ id: string; type: number; allow: string; deny: string }> = [];
      for (const ow of ows) {
        if (ow.type === 0) {
          const newRoleId = roleIdMap.get(ow.id);
          if (newRoleId) {
            mapped.push({ id: newRoleId, type: 0, allow: String(ow.allow || '0'), deny: String(ow.deny || '0') });
          }
        } else if (ow.type === 1) {
          mapped.push({ id: ow.id, type: 1, allow: String(ow.allow || '0'), deny: String(ow.deny || '0') });
        }
      }
      return mapped;
    };

    const categories = allSrcChannels.filter((c) => c.type === 4).sort((a, b) => a.position - b.position);
    const categoryIdMap = new Map<string, string>();

    for (const cat of categories) {
      const res = await discordRateLimitedFetch(`/guilds/${targetGuildId}/channels`, targetAuthHeader, {
        method: 'POST',
        body: {
          name: cat.name.slice(0, 100),
          type: 4,
          position: cat.position,
          permission_overwrites: mapOverwrites(cat.permission_overwrites),
        },
        maxRetries: 8,
      });
      if (res.ok && res.data && typeof res.data === 'object') {
        categoryIdMap.set(cat.id, (res.data as { id: string }).id);
        categoriesCreated++;
      } else {
        errors.push(`فشل إنشاء قسم "${cat.name}": ${formatDiscordError(res, 'Category error')}`);
      }
      await sleep(125);
    }

    const leafChannels = allSrcChannels
      .filter((c) => c.type !== 4 && [0, 2, 5, 13, 15, 16].includes(c.type))
      .sort((a, b) => a.position - b.position);

    for (const ch of leafChannels) {
      let channelType = ch.type;
      if ((channelType === 5 || channelType === 15 || channelType === 16) && !tgtFeatures.has('COMMUNITY')) {
        channelType = 0;
      }

      const body: Record<string, unknown> = {
        name: ch.name.slice(0, 100),
        type: channelType,
        position: ch.position,
        nsfw: Boolean(ch.nsfw),
        permission_overwrites: mapOverwrites(ch.permission_overwrites),
      };
      if (ch.parent_id && categoryIdMap.has(ch.parent_id)) {
        body.parent_id = categoryIdMap.get(ch.parent_id);
      }
      if (channelType === 0 || channelType === 5) {
        if (ch.topic) body.topic = ch.topic.slice(0, 1024);
        if (typeof ch.rate_limit_per_user === 'number') {
          body.rate_limit_per_user = Math.min(21600, Math.max(0, ch.rate_limit_per_user));
        }
      }
      if (channelType === 2 || channelType === 13) {
        body.bitrate = Math.min(96000, Math.max(8000, Number(ch.bitrate || 64000)));
        if (typeof ch.user_limit === 'number') {
          body.user_limit = Math.min(99, Math.max(0, ch.user_limit));
        }
      }

      const res = await discordRateLimitedFetch(`/guilds/${targetGuildId}/channels`, targetAuthHeader, {
        method: 'POST',
        body,
        maxRetries: 8,
      });
      if (res.ok) {
        channelsCreated++;
      } else {
        errors.push(`فشل إنشاء غرفة "${ch.name}": ${formatDiscordError(res, 'Channel error')}`);
      }
      await sleep(125);
    }
    logs.push(`تم نسخ ${categoriesCreated} قسم و ${channelsCreated} غرفة بالكامل مع الصلاحيات.`);
  }

  // Step 5: Optionally Clone Emojis (up to 50)
  if (cloneEmojis) {
    const srcEmojisRes = await discordRateLimitedFetch(`/guilds/${sourceGuildId}/emojis`, sourceAuthHeader);
    if (srcEmojisRes.ok && Array.isArray(srcEmojisRes.data)) {
      const emojis = (srcEmojisRes.data as Array<{ id: string; name: string; animated?: boolean }>).slice(0, 50);
      for (const em of emojis) {
        if (!em.id || !em.name) continue;
        const ext = em.animated ? 'gif' : 'png';
        const dataUri = await fetchImageAsDataUri(`https://cdn.discordapp.com/emojis/${em.id}.${ext}`);
        if (!dataUri) continue;
        const createEm = await discordRateLimitedFetch(`/guilds/${targetGuildId}/emojis`, targetAuthHeader, {
          method: 'POST',
          body: { name: em.name.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 32) || 'emoji', image: dataUri },
          maxRetries: 6,
        });
        if (createEm.ok) {
          emojisCreated++;
        } else {
          const msg = formatDiscordError(createEm, 'Emoji error');
          errors.push(`تعذر نسخ إيموجي "${em.name}": ${msg}`);
          if (msg.toLowerCase().includes('maximum number of emojis')) break;
        }
        await sleep(260);
      }
      logs.push(`تم نسخ ${emojisCreated} إيموجي.`);
    }
  }

  return {
    ok: errors.length === 0 || rolesCreated > 0 || channelsCreated > 0 || profileUpdated,
    sourceGuildName: srcGuild.name,
    targetGuildName: tgtGuild.name,
    rolesCreated,
    categoriesCreated,
    channelsCreated,
    emojisCreated,
    profileUpdated,
    errors,
    logs,
  };
}

export async function fetchDiscordGuildVoiceChannels(
  authHeader: string,
  guildId: string
): Promise<{
  ok: boolean;
  channels: Array<{ id: string; name: string; type: number; userLimit?: number }>;
  error?: string;
}> {
  if (!isValidDiscordSnowflake(guildId)) {
    return { ok: false, channels: [], error: 'معرف السيرفر (Guild ID) غير صالح.' };
  }
  const res = await discordRateLimitedFetch(`/guilds/${guildId}/channels`, authHeader);
  if (!res.ok || !Array.isArray(res.data)) {
    return {
      ok: false,
      channels: [],
      error: formatDiscordError(res, 'تعذر جلب الرومات الصوتية للسيرفر'),
    };
  }
  const channels = (res.data as Array<{ id: string; name: string; type: number; position?: number; user_limit?: number }>)
    .filter((c) => c.type === 2 || c.type === 13)
    .sort((a, b) => (a.position || 0) - (b.position || 0))
    .map((c) => ({
      id: c.id,
      name: c.name,
      type: c.type,
      userLimit: c.user_limit,
    }));
  return { ok: true, channels };
}

export async function fetchDiscordGuildStats(
  authHeader: string,
  guildId: string
): Promise<{ ok: boolean; stats?: DiscordServerStats; error?: string }> {
  if (!isValidDiscordSnowflake(guildId)) {
    return { ok: false, error: 'معرف السيرفر (Guild ID) غير صالح.' };
  }

  const [guildRes, channelsRes, rolesRes, emojisRes, stickersRes, invitesRes, bansRes] =
    await Promise.all([
      discordRateLimitedFetch(`/guilds/${guildId}?with_counts=true`, authHeader),
      discordRateLimitedFetch(`/guilds/${guildId}/channels`, authHeader),
      discordRateLimitedFetch(`/guilds/${guildId}/roles`, authHeader),
      discordRateLimitedFetch(`/guilds/${guildId}/emojis`, authHeader),
      discordRateLimitedFetch(`/guilds/${guildId}/stickers`, authHeader),
      discordRateLimitedFetch(`/guilds/${guildId}/invites`, authHeader),
      discordRateLimitedFetch(`/guilds/${guildId}/bans?limit=200`, authHeader),
    ]);

  if (!guildRes.ok || !guildRes.data || typeof guildRes.data !== 'object') {
    return { ok: false, error: formatDiscordError(guildRes, 'تعذر جلب بيانات السيرفر من Discord') };
  }

  const g = guildRes.data as {
    id: string;
    name: string;
    description?: string | null;
    icon?: string | null;
    banner?: string | null;
    owner_id?: string;
    vanity_url_code?: string | null;
    verification_level?: number;
    premium_subscription_count?: number;
    premium_tier?: number;
    approximate_member_count?: number;
    approximate_presence_count?: number;
    features?: string[];
  };

  let createdAt = new Date().toISOString();
  try {
    const ms = Number((BigInt(g.id) >> BigInt(22)) + BigInt(1420070400000));
    if (Number.isFinite(ms) && ms > 0) createdAt = new Date(ms).toISOString();
  } catch {
    // ignore snowflake timestamp parse
  }

  const rawChannels = Array.isArray(channelsRes.data)
    ? (channelsRes.data as Array<{ type: number }>)
    : [];
  const rawRoles = Array.isArray(rolesRes.data)
    ? (rolesRes.data as Array<{
        id: string;
        name: string;
        color: number;
        hoist: boolean;
        position: number;
      }>)
    : [];
  const rawEmojis = Array.isArray(emojisRes.data)
    ? (emojisRes.data as Array<{ animated?: boolean }>)
    : [];
  const rawStickers = Array.isArray(stickersRes.data) ? stickersRes.data : [];

  const memberCount = Number(g.approximate_member_count || 0);
  const onlineCount = Number(g.approximate_presence_count || 0);
  const offlineCount = Math.max(0, memberCount - onlineCount);

  const topRoles = rawRoles
    .filter((r) => r.id !== g.id)
    .sort((a, b) => b.position - a.position)
    .slice(0, 18)
    .map((r) => ({
      id: r.id,
      name: r.name,
      colorHex: r.color ? `#${r.color.toString(16).padStart(6, '0')}` : '#94a3b8',
      hoist: Boolean(r.hoist),
      position: r.position,
    }));

  const stats: DiscordServerStats = {
    id: g.id,
    name: g.name || g.id,
    description: g.description || undefined,
    iconUrl: g.icon
      ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.${g.icon.startsWith('a_') ? 'gif' : 'png'}?size=256`
      : undefined,
    bannerUrl: g.banner
      ? `https://cdn.discordapp.com/banners/${g.id}/${g.banner}.${g.banner.startsWith('a_') ? 'gif' : 'png'}?size=512`
      : undefined,
    ownerId: g.owner_id,
    createdAt,
    vanityUrlCode: g.vanity_url_code || undefined,
    verificationLevel: Number(g.verification_level || 0),
    boostCount: Number(g.premium_subscription_count || 0),
    boostTier: Number(g.premium_tier || 0),
    memberCount,
    onlineCount,
    offlineCount,
    rolesCount: Math.max(0, rawRoles.length - 1),
    topRoles,
    channelsTotal: rawChannels.length,
    categoriesCount: rawChannels.filter((c) => c.type === 4).length,
    textChannelsCount: rawChannels.filter((c) => c.type === 0).length,
    voiceChannelsCount: rawChannels.filter((c) => c.type === 2).length,
    stageChannelsCount: rawChannels.filter((c) => c.type === 13).length,
    forumChannelsCount: rawChannels.filter((c) => c.type === 15).length,
    announcementChannelsCount: rawChannels.filter((c) => c.type === 5).length,
    emojisCount: rawEmojis.length,
    animatedEmojisCount: rawEmojis.filter((e) => Boolean(e.animated)).length,
    stickersCount: rawStickers.length,
    invitesCount: invitesRes.ok && Array.isArray(invitesRes.data) ? invitesRes.data.length : null,
    bansCount: bansRes.ok && Array.isArray(bansRes.data) ? bansRes.data.length : null,
    features: Array.isArray(g.features) ? g.features : [],
  };

  return { ok: true, stats };
}
