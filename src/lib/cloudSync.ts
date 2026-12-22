import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { CloudBot, CloudService, EncryptedVaultTokenBackup } from '../types/cloud';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';

export function sanitizeFirestoreId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return clean || 'doc_default';
}

const DELETED_BOTS_KEY_PREFIX = 'aegis_deleted_bots_v1_';
const DELETED_TOKENS_KEY_PREFIX = 'aegis_deleted_tokens_v1_';

export function getLocalDeletedBotTombstones(userId?: string): string[] {
  if (typeof window === 'undefined' || !window.localStorage || !userId) return [];
  try {
    const raw = window.localStorage.getItem(`${DELETED_BOTS_KEY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function addLocalDeletedBotTombstones(userId: string | undefined, ids: string[]): string[] {
  if (!userId || ids.length === 0) return getLocalDeletedBotTombstones(userId);
  const merged = Array.from(new Set([...getLocalDeletedBotTombstones(userId), ...ids.filter(Boolean)])).slice(-500);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${DELETED_BOTS_KEY_PREFIX}${userId}`, JSON.stringify(merged));
    }
  } catch {
    // ignore storage quota errors
  }
  return merged;
}

export function getLocalDeletedTokenTombstones(userId?: string): string[] {
  if (typeof window === 'undefined' || !window.localStorage || !userId) return [];
  try {
    const raw = window.localStorage.getItem(`${DELETED_TOKENS_KEY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function addLocalDeletedTokenTombstones(userId: string | undefined, ids: string[]): string[] {
  if (!userId || ids.length === 0) return getLocalDeletedTokenTombstones(userId);
  const merged = Array.from(new Set([...getLocalDeletedTokenTombstones(userId), ...ids.filter(Boolean)])).slice(-500);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${DELETED_TOKENS_KEY_PREFIX}${userId}`, JSON.stringify(merged));
    }
  } catch {
    // ignore storage quota errors
  }
  return merged;
}

export const WORKSPACE_MUTATED_EVENT = 'aegis-workspace-mutated';

export function notifyWorkspaceMutated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WORKSPACE_MUTATED_EVENT));
  }
}

function isValidStatus(status: unknown): status is 'running' | 'stopped' | 'sleeping' {
  return status === 'running' || status === 'stopped' || status === 'sleeping';
}

export async function ensureCloudUserProfile(
  firebaseUser: FirebaseUser,
  workspaceSection?: string,
  workspaceLabel?: string
): Promise<void> {
  if (!firebaseUser.emailVerified || !firebaseUser.email) return;
  const uid = sanitizeFirestoreId(firebaseUser.uid);
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let existsSnap = false;
  try {
    const snap = await getDoc(userRef);
    existsSnap = snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  const displayName = (firebaseUser.displayName || firebaseUser.email.split('@')[0] || 'AEGIS User')
    .trim()
    .slice(0, 80);
  const email = firebaseUser.email.trim().slice(0, 256);

  if (!existsSnap) {
    const payload: Record<string, unknown> = {
      uid,
      email,
      displayName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (workspaceSection) payload.lastWorkspaceSection = workspaceSection.slice(0, 40);
    if (workspaceLabel) payload.lastWorkspaceLabel = workspaceLabel.slice(0, 120);
    try {
      await setDoc(userRef, payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
    return;
  }

  const updates: Record<string, unknown> = {
    displayName,
    email,
    updatedAt: serverTimestamp(),
  };
  if (workspaceSection) updates.lastWorkspaceSection = workspaceSection.slice(0, 40);
  if (workspaceLabel) updates.lastWorkspaceLabel = workspaceLabel.slice(0, 120);

  try {
    await updateDoc(userRef, updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

function buildBotConfigMap(bot: CloudBot, encryptedToken?: string): Record<string, unknown> {
  const cfg: Record<string, unknown> = {};
  if (Array.isArray(bot.customCommands) && bot.customCommands.length > 0) {
    cfg.customCommands = bot.customCommands.slice(0, 40);
  }
  if (bot.ticketConfig) cfg.ticketConfig = bot.ticketConfig;
  if (bot.systemConfig) cfg.systemConfig = bot.systemConfig;
  if (bot.aiConfig) cfg.aiConfig = bot.aiConfig;
  if (bot.questConfig) cfg.questConfig = bot.questConfig;
  if (bot.autoLineConfig) cfg.autoLineConfig = bot.autoLineConfig;
  if (Array.isArray(bot.commandShortcuts) && bot.commandShortcuts.length > 0) {
    cfg.commandShortcuts = bot.commandShortcuts.slice(0, 40);
  }
  if (Array.isArray(bot.gamesNoPrefixChannels) && bot.gamesNoPrefixChannels.length > 0) {
    cfg.gamesNoPrefixChannels = bot.gamesNoPrefixChannels.slice(0, 30);
  }
  if (bot.voiceState && (bot.voiceState.channelId || bot.voiceState.stay247)) {
    cfg.voiceState = {
      guildId: bot.voiceState.guildId || '',
      guildName: bot.voiceState.guildName || '',
      channelId: bot.voiceState.channelId || '',
      channelName: bot.voiceState.channelName || '',
      stay247: Boolean(bot.voiceState.stay247),
      selfMute: Boolean(bot.voiceState.selfMute),
      selfDeaf: Boolean(bot.voiceState.selfDeaf),
    };
  }
  if (bot.movieState && (bot.movieState.voiceChannelId || bot.movieState.textChannelId || bot.movieState.guildId)) {
    cfg.movieBinding = {
      guildId: bot.movieState.guildId || '',
      voiceChannelId: bot.movieState.voiceChannelId || '',
      textChannelId: bot.movieState.textChannelId || '',
    };
  }
  if (bot.bankConfig) {
    const { accounts: _omitAccounts, ...safeBank } = bot.bankConfig;
    cfg.bankConfig = safeBank;
  }
  if (bot.streakConfig) {
    const { accounts: _omitStreak, ...safeStreak } = bot.streakConfig;
    cfg.streakConfig = safeStreak;
  }
  if (bot.avatarConfig) {
    cfg.avatarConfig = {
      ...bot.avatarConfig,
      customItems: (bot.avatarConfig.customItems || []).slice(0, 20),
    };
  }
  if (bot.botId || bot.botUsername || bot.avatarUrl || typeof bot.guildsCount === 'number') {
    cfg.botMeta = {
      botId: (bot.botId || '').slice(0, 60),
      botUsername: (bot.botUsername || '').slice(0, 80),
      avatarUrl: (bot.avatarUrl || '').slice(0, 300),
      guildsCount: typeof bot.guildsCount === 'number' ? bot.guildsCount : 1,
    };
  }
  if (typeof encryptedToken === 'string' && encryptedToken.length >= 16 && encryptedToken.length <= 1024) {
    cfg.encryptedToken = encryptedToken;
  }
  return cfg;
}

export async function syncWorkspaceToFirestore(
  firebaseUser: FirebaseUser,
  params: {
    bots: CloudBot[];
    services: CloudService[];
    workspaceSection?: string;
    workspaceLabel?: string;
    deletedBotIds?: string[];
    deletedTokenIds?: string[];
    pruneMissingBots?: boolean;
    pruneMissingTokens?: boolean;
    botEncryptedTokens?: Record<string, string>;
    encryptedTokensVault?: EncryptedVaultTokenBackup[];
  }
): Promise<number> {
  if (!firebaseUser.emailVerified || !firebaseUser.email) return 0;
  const uid = sanitizeFirestoreId(firebaseUser.uid);

  await ensureCloudUserProfile(firebaseUser, params.workspaceSection, params.workspaceLabel);

  const activeBotDocIds = new Set(params.bots.slice(0, 30).map((b) => sanitizeFirestoreId(b.id)));
  const deletedSet = new Set((params.deletedBotIds || []).map((id) => sanitizeFirestoreId(id)));

  // Prune explicitly deleted or stale bots from Firestore so deleted bots never return on next load
  try {
    const existingQ = query(collection(db, 'users', uid, 'bots'), where('ownerId', '==', uid), limit(80));
    const existingSnaps = await getDocs(existingQ);
    for (const d of existingSnaps.docs) {
      const docBotId = sanitizeFirestoreId(
        typeof (d.data() as Record<string, unknown>)?.botId === 'string'
          ? String((d.data() as Record<string, unknown>).botId)
          : d.id
      );
      const shouldDelete =
        deletedSet.has(d.id) ||
        deletedSet.has(docBotId) ||
        (params.pruneMissingBots === true && !activeBotDocIds.has(d.id) && !activeBotDocIds.has(docBotId));
      if (shouldDelete) {
        await deleteDoc(d.ref).catch(() => undefined);
      }
    }
  } catch {
    // non-fatal prune check
  }

  let syncedCount = 0;

  for (const bot of params.bots.slice(0, 30)) {
    const botDocId = sanitizeFirestoreId(bot.id);
    if (deletedSet.has(botDocId)) continue;
    const botPath = `users/${uid}/bots/${botDocId}`;
    const botRef = doc(db, 'users', uid, 'bots', botDocId);

    let existsSnap = false;
    try {
      const existing = await getDoc(botRef);
      existsSnap = existing.exists();
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, botPath);
    }

    const platform = bot.platform === 'telegram' ? 'telegram' : 'discord';
    const status = isValidStatus(bot.status) ? bot.status : 'running';
    const modulesEnabled = Array.isArray(bot.modulesEnabled)
      ? bot.modulesEnabled
          .filter((m): m is string => typeof m === 'string' && m.length > 0)
          .map((m) => m.slice(0, 64))
          .slice(0, 40)
      : [];
    const configMap = buildBotConfigMap(bot, params.botEncryptedTokens?.[bot.id]);

    const safeName = (bot.name || 'AEGIS Bot').trim().slice(0, 60) || 'AEGIS Bot';
    const safeTemplateId = (bot.templateId || 'discord-custom').trim().slice(0, 64) || 'discord-custom';
    const safeTemplateName = (bot.templateName || 'Custom Bot').trim().slice(0, 80) || 'Custom Bot';
    const safePrefix = (bot.prefix || '!').trim().slice(0, 8) || '!';
    const safeActivity = (bot.activityText || 'Powered by ايجيس').slice(0, 80);

    if (!existsSnap) {
      try {
        await setDoc(botRef, {
          ownerId: uid,
          botId: botDocId,
          name: safeName,
          platform,
          templateId: safeTemplateId,
          templateName: safeTemplateName,
          prefix: safePrefix,
          activityText: safeActivity,
          status,
          modulesEnabled,
          configMap,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, botPath);
      }
    } else {
      try {
        await updateDoc(botRef, {
          name: safeName,
          platform,
          templateId: safeTemplateId,
          templateName: safeTemplateName,
          prefix: safePrefix,
          activityText: safeActivity,
          status,
          modulesEnabled,
          configMap,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, botPath);
      }
    }
    syncedCount += 1;
  }

  for (const svc of params.services.slice(0, 20)) {
    const svcDocId = sanitizeFirestoreId(svc.id);
    const svcPath = `users/${uid}/services/${svcDocId}`;
    const svcRef = doc(db, 'users', uid, 'services', svcDocId);

    let existsSnap = false;
    try {
      const existing = await getDoc(svcRef);
      existsSnap = existing.exists();
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, svcPath);
    }

    const status = isValidStatus(svc.status) ? svc.status : 'running';
    if (!existsSnap) {
      try {
        await setDoc(svcRef, {
          ownerId: uid,
          serviceId: svcDocId,
          name: (svc.name || 'Cloud Service').trim().slice(0, 80) || 'Cloud Service',
          planName: (svc.planName || 'Starter').slice(0, 60),
          region: (svc.region || 'bgw-1').slice(0, 40),
          status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, svcPath);
      }
    } else {
      try {
        await updateDoc(svcRef, {
          name: (svc.name || 'Cloud Service').trim().slice(0, 80) || 'Cloud Service',
          planName: (svc.planName || 'Starter').slice(0, 60),
          region: (svc.region || 'bgw-1').slice(0, 40),
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, svcPath);
      }
    }
  }

  // Sync AES-256-GCM encrypted bot & Discord account tokens to /users/{uid}/tokens/{tokenDocId}
  if (Array.isArray(params.encryptedTokensVault) || (params.deletedTokenIds && params.deletedTokenIds.length > 0)) {
    const vaultItems = (params.encryptedTokensVault || []).slice(0, 50);
    const activeTokenDocIds = new Set(vaultItems.map((t) => sanitizeFirestoreId(t.id)));
    const deletedTokenSet = new Set((params.deletedTokenIds || []).map((id) => sanitizeFirestoreId(id)));

    try {
      const existingTokQ = query(collection(db, 'users', uid, 'tokens'), where('ownerId', '==', uid), limit(80));
      const existingTokSnaps = await getDocs(existingTokQ);
      for (const d of existingTokSnaps.docs) {
        const shouldDelete =
          deletedTokenSet.has(d.id) ||
          (params.pruneMissingTokens === true && !activeTokenDocIds.has(d.id));
        if (shouldDelete) {
          await deleteDoc(d.ref).catch(() => undefined);
        }
      }
    } catch {
      // non-fatal prune check (subcollection rules may still be deploying)
    }

    for (const tok of vaultItems) {
      const tokenDocId = sanitizeFirestoreId(tok.id);
      if (deletedTokenSet.has(tokenDocId)) continue;
      if (!tok.encryptedToken || tok.encryptedToken.length < 16 || tok.encryptedToken.length > 1024) continue;

      const tokRef = doc(db, 'users', uid, 'tokens', tokenDocId);
      const safeLabel = (tok.label || tok.username || 'Discord Token').trim().slice(0, 60) || 'Discord Token';
      const safeUsername = (tok.username || 'Discord Account').trim().slice(0, 80) || 'Discord Account';
      const safeDiscordId = (tok.discordId || '').slice(0, 64);
      const safeMasked = (tok.tokenMasked || '••••').slice(0, 60);
      const safeTokenType: 'bot' | 'user' = tok.tokenType === 'user' ? 'user' : 'bot';
      const safeSource: 'vault' | 'bot-maker' = tok.source === 'bot-maker' ? 'bot-maker' : 'vault';

      const basePayload: Record<string, unknown> = {
        label: safeLabel,
        tokenType: safeTokenType,
        discordId: safeDiscordId,
        username: safeUsername,
        tokenMasked: safeMasked,
        source: safeSource,
        encryptedToken: tok.encryptedToken,
        updatedAt: serverTimestamp(),
      };
      if (tok.globalName && tok.globalName.trim()) {
        basePayload.globalName = tok.globalName.trim().slice(0, 80);
      }
      if (tok.avatarUrl && tok.avatarUrl.trim()) {
        basePayload.avatarUrl = tok.avatarUrl.trim().slice(0, 300);
      }
      if (tok.linkedBotId && tok.linkedBotId.trim()) {
        basePayload.linkedBotId = tok.linkedBotId.trim().slice(0, 80);
      }

      try {
        const existingSnap = await getDoc(tokRef);
        if (!existingSnap.exists()) {
          await setDoc(tokRef, {
            ownerId: uid,
            tokenDocId,
            ...basePayload,
            createdAt: serverTimestamp(),
          });
        } else {
          await updateDoc(tokRef, basePayload);
        }
      } catch {
        // non-fatal: bot configMap.encryptedToken still backs up bot tokens even if /tokens rule is syncing
      }
    }
  }

  return syncedCount;
}

export async function deleteBotFromFirestore(
  firebaseUser: FirebaseUser,
  botId: string
): Promise<void> {
  if (!firebaseUser.emailVerified) return;
  const uid = sanitizeFirestoreId(firebaseUser.uid);
  const botDocId = sanitizeFirestoreId(botId);
  const path = `users/${uid}/bots/${botDocId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bots', botDocId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function deleteTokenFromFirestore(
  firebaseUser: FirebaseUser,
  tokenId: string
): Promise<void> {
  if (!firebaseUser.emailVerified) return;
  const uid = sanitizeFirestoreId(firebaseUser.uid);
  const tokenDocId = sanitizeFirestoreId(tokenId);
  try {
    await deleteDoc(doc(db, 'users', uid, 'tokens', tokenDocId));
  } catch {
    // non-fatal delete sync
  }
}

export interface CloudRestoredPayload {
  lastWorkspaceSection?: string;
  lastWorkspaceLabel?: string;
  bots: Array<Partial<CloudBot> & { id: string; name: string; templateId: string }>;
  services: Array<{ id: string; name: string; planName: string; region: string; status: string }>;
  botEncryptedTokens: Record<string, string>;
  encryptedTokensVault: EncryptedVaultTokenBackup[];
}

export async function loadCloudBackupFromFirestore(
  firebaseUser: FirebaseUser,
  excludeBotIds?: Iterable<string>,
  excludeTokenIds?: Iterable<string>
): Promise<CloudRestoredPayload> {
  if (!firebaseUser.emailVerified) {
    return { bots: [], services: [], botEncryptedTokens: {}, encryptedTokensVault: [] };
  }
  const uid = sanitizeFirestoreId(firebaseUser.uid);
  const excludedSet = new Set(Array.from(excludeBotIds || []).map((x) => sanitizeFirestoreId(x)));
  const excludedTokenSet = new Set(Array.from(excludeTokenIds || []).map((x) => sanitizeFirestoreId(x)));
  const botEncryptedTokens: Record<string, string> = {};
  const encryptedTokensVault: EncryptedVaultTokenBackup[] = [];
  const userPath = `users/${uid}`;
  let lastWorkspaceSection: string | undefined;
  let lastWorkspaceLabel: string | undefined;

  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (userSnap.exists()) {
      const data = userSnap.data() as Record<string, unknown>;
      if (typeof data.lastWorkspaceSection === 'string') {
        lastWorkspaceSection = data.lastWorkspaceSection;
      }
      if (typeof data.lastWorkspaceLabel === 'string') {
        lastWorkspaceLabel = data.lastWorkspaceLabel;
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  const botsPath = `users/${uid}/bots`;
  const botsOut: CloudRestoredPayload['bots'] = [];
  try {
    const q = query(collection(db, 'users', uid, 'bots'), where('ownerId', '==', uid), limit(50));
    const snaps = await getDocs(q);
    for (const d of snaps.docs) {
      const raw = d.data() as Record<string, unknown>;
      const resolvedId = typeof raw.botId === 'string' ? raw.botId : d.id;
      if (excludedSet.has(d.id) || excludedSet.has(sanitizeFirestoreId(resolvedId))) {
        void deleteDoc(d.ref).catch(() => undefined);
        continue;
      }
      const cfg = (raw.configMap && typeof raw.configMap === 'object' ? raw.configMap : {}) as Record<string, unknown>;
      const botMeta = (cfg.botMeta && typeof cfg.botMeta === 'object' ? cfg.botMeta : {}) as Record<string, unknown>;
      if (typeof cfg.encryptedToken === 'string' && cfg.encryptedToken.length >= 16) {
        botEncryptedTokens[resolvedId] = cfg.encryptedToken;
      }
      botsOut.push({
        id: resolvedId,
        name: typeof raw.name === 'string' ? raw.name : 'AEGIS Bot',
        platform: raw.platform === 'telegram' ? 'telegram' : 'discord',
        templateId: typeof raw.templateId === 'string' ? raw.templateId : 'discord-custom',
        templateName: typeof raw.templateName === 'string' ? raw.templateName : 'Custom Bot',
        botId: typeof botMeta.botId === 'string' && botMeta.botId ? botMeta.botId : undefined,
        botUsername: typeof botMeta.botUsername === 'string' && botMeta.botUsername ? botMeta.botUsername : undefined,
        avatarUrl: typeof botMeta.avatarUrl === 'string' && botMeta.avatarUrl ? botMeta.avatarUrl : undefined,
        guildsCount: typeof botMeta.guildsCount === 'number' ? botMeta.guildsCount : undefined,
        prefix: typeof raw.prefix === 'string' ? raw.prefix : '!',
        activityText: typeof raw.activityText === 'string' ? raw.activityText : 'Powered by ايجيس',
        status: raw.status === 'stopped' ? 'stopped' : 'running',
        modulesEnabled: Array.isArray(raw.modulesEnabled) ? (raw.modulesEnabled as string[]) : [],
        customCommands: Array.isArray(cfg.customCommands) ? (cfg.customCommands as CloudBot['customCommands']) : [],
        ticketConfig: cfg.ticketConfig as CloudBot['ticketConfig'],
        systemConfig: cfg.systemConfig as CloudBot['systemConfig'],
        aiConfig: cfg.aiConfig as CloudBot['aiConfig'],
        questConfig: cfg.questConfig as CloudBot['questConfig'],
        autoLineConfig: cfg.autoLineConfig as CloudBot['autoLineConfig'],
        bankConfig: cfg.bankConfig as CloudBot['bankConfig'],
        streakConfig: cfg.streakConfig as CloudBot['streakConfig'],
        avatarConfig: cfg.avatarConfig as CloudBot['avatarConfig'],
        commandShortcuts: Array.isArray(cfg.commandShortcuts)
          ? (cfg.commandShortcuts as CloudBot['commandShortcuts'])
          : undefined,
        gamesNoPrefixChannels: Array.isArray(cfg.gamesNoPrefixChannels)
          ? (cfg.gamesNoPrefixChannels as string[])
          : undefined,
        voiceState:
          cfg.voiceState && typeof cfg.voiceState === 'object'
            ? (cfg.voiceState as CloudBot['voiceState'])
            : undefined,
        movieState:
          cfg.movieBinding && typeof cfg.movieBinding === 'object'
            ? ({
                guildId: (cfg.movieBinding as Record<string, unknown>).guildId as string | undefined,
                voiceChannelId: (cfg.movieBinding as Record<string, unknown>).voiceChannelId as string | undefined,
                textChannelId: (cfg.movieBinding as Record<string, unknown>).textChannelId as string | undefined,
                nowPlaying: null,
                queue: [],
                isPlaying: false,
                isPaused: false,
                volume: 100,
              } as CloudBot['movieState'])
            : undefined,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, botsPath);
  }

  const servicesPath = `users/${uid}/services`;
  const servicesOut: CloudRestoredPayload['services'] = [];
  try {
    const q = query(collection(db, 'users', uid, 'services'), where('ownerId', '==', uid), limit(50));
    const snaps = await getDocs(q);
    for (const d of snaps.docs) {
      const raw = d.data() as Record<string, unknown>;
      servicesOut.push({
        id: typeof raw.serviceId === 'string' ? raw.serviceId : d.id,
        name: typeof raw.name === 'string' ? raw.name : 'Cloud Service',
        planName: typeof raw.planName === 'string' ? raw.planName : 'Starter',
        region: typeof raw.region === 'string' ? raw.region : 'bgw-1',
        status: typeof raw.status === 'string' ? raw.status : 'running',
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, servicesPath);
  }

  try {
    const tokQ = query(collection(db, 'users', uid, 'tokens'), where('ownerId', '==', uid), limit(60));
    const tokSnaps = await getDocs(tokQ);
    for (const d of tokSnaps.docs) {
      const raw = d.data() as Record<string, unknown>;
      const resolvedTokId = typeof raw.tokenDocId === 'string' ? raw.tokenDocId : d.id;
      if (excludedTokenSet.has(d.id) || excludedTokenSet.has(sanitizeFirestoreId(resolvedTokId))) {
        void deleteDoc(d.ref).catch(() => undefined);
        continue;
      }
      if (typeof raw.encryptedToken !== 'string' || raw.encryptedToken.length < 16) continue;
      const linkedBotId = typeof raw.linkedBotId === 'string' && raw.linkedBotId ? raw.linkedBotId : undefined;
      if (linkedBotId && excludedSet.has(sanitizeFirestoreId(linkedBotId))) {
        continue;
      }
      if (linkedBotId && !botEncryptedTokens[linkedBotId]) {
        botEncryptedTokens[linkedBotId] = raw.encryptedToken;
      }
      encryptedTokensVault.push({
        id: resolvedTokId,
        label: typeof raw.label === 'string' ? raw.label : 'Discord Token',
        tokenType: raw.tokenType === 'user' ? 'user' : 'bot',
        discordId: typeof raw.discordId === 'string' ? raw.discordId : '',
        username: typeof raw.username === 'string' ? raw.username : 'Discord Account',
        globalName: typeof raw.globalName === 'string' ? raw.globalName : undefined,
        avatarUrl: typeof raw.avatarUrl === 'string' ? raw.avatarUrl : undefined,
        tokenMasked: typeof raw.tokenMasked === 'string' ? raw.tokenMasked : '••••',
        source: raw.source === 'bot-maker' ? 'bot-maker' : 'vault',
        linkedBotId,
        encryptedToken: raw.encryptedToken,
      });
    }
  } catch {
    // non-fatal: token subcollection may be empty or rules still deploying
  }

  return {
    lastWorkspaceSection,
    lastWorkspaceLabel,
    bots: botsOut,
    services: servicesOut,
    botEncryptedTokens,
    encryptedTokensVault,
  };
}
