import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  patchResumeState,
  readResumeState,
  syncResumeToServer,
  type ResumableAccountTab,
  type ResumeState,
} from '../lib/resume';
import {
  Award,
  Bell,
  Bot,
  Check,
  Cloud,
  Copy,
  CreditCard,
  Crown,
  Download,
  ExternalLink,
  Globe,
  LifeBuoy,
  Link2,
  LogOut,
  Mail,
  MessageSquarePlus,
  Moon,
  Plus,
  RefreshCw,
  Send,
  Server,
  Shield,
  Sliders,
  Sun,
  Terminal,
  Trash2,
  Upload,
  UserCheck,
  Wallet,
} from 'lucide-react';
import type {
  BillingTransaction,
  CloudBot,
  CloudService,
  Locale,
  NavSection,
  NotificationPrefs,
  OwnerOverview,
  OwnerUserInspection,
  PublicUser,
  SupportTicket,
  ThemeMode,
  UserPrivateMessage,
} from '../types/cloud';
import { COPY } from '../data/i18n';
import { REGIONS } from '../data/catalog';
import { api, setMemoryToken } from '../lib/api';
import { auth, googleProvider } from '../lib/firebase';
import {
  addLocalDeletedBotTombstones,
  addLocalDeletedTokenTombstones,
  deleteBotFromFirestore,
  ensureCloudUserProfile,
  getLocalDeletedBotTombstones,
  getLocalDeletedTokenTombstones,
  loadCloudBackupFromFirestore,
  notifyWorkspaceMutated,
  syncWorkspaceToFirestore,
} from '../lib/cloudSync';
import { BotWorkspacePanel } from './BotWorkspacePanel';
import { HostingPanel } from './HostingPanel';
import { OwnerDashboard } from './OwnerDashboard';

interface AccountViewProps {
  locale: Locale;
  theme: ThemeMode;
  user: PublicUser | null;
  firebaseUser?: FirebaseUser | null;
  firebaseAuthReady?: boolean;
  cloudSyncRevision?: number;
  externalCloudError?: string | null;
  initialTab?: ResumableAccountTab;
  initialAuthError?: string | null;
  onClearInitialAuthError?: () => void;
  onUserChange: (user: PublicUser | null) => void;
  onToggleLocale: () => void;
  onToggleTheme: () => void;
  onNavigate: (section: NavSection) => void;
  onWorkspaceUpdated?: (snap: ResumeState | null) => void;
}

type AccountTab =
  | 'overview'
  | 'services'
  | 'bots'
  | 'billing'
  | 'tickets'
  | 'messages'
  | 'linked'
  | 'memberships'
  | 'security'
  | 'preferences'
  | 'owner';

export function AccountView({
  locale,
  theme,
  user,
  firebaseUser,
  firebaseAuthReady,
  cloudSyncRevision = 0,
  externalCloudError,
  initialTab,
  initialAuthError,
  onClearInitialAuthError,
  onUserChange,
  onToggleLocale,
  onToggleTheme,
  onNavigate,
  onWorkspaceUpdated,
}: AccountViewProps) {
  const t = COPY[locale];

  // Auth form state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(initialAuthError || null);
  const [discordAuth, setDiscordAuth] = useState<{ url: string; redirectUri: string; attemptId: string } | null>(null);
  const [discordWaiting, setDiscordWaiting] = useState(false);
  const [popupBlockedUrl, setPopupBlockedUrl] = useState<string | null>(null);
  const [copiedRedirect, setCopiedRedirect] = useState(false);
  const consumedTicketsRef = useRef<Set<string>>(new Set());

  // Dashboard state
  const [tab, setTab] = useState<AccountTab>(() => initialTab || readResumeState()?.accountTab || 'overview');
  const [services, setServices] = useState<CloudService[]>([]);
  const [bots, setBots] = useState<CloudBot[]>([]);
  const [transactions, setTransactions] = useState<BillingTransaction[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(
    () => readResumeState()?.selectedServiceId || null
  );
  const [selectedBotId, setSelectedBotId] = useState<string | null>(
    () => readResumeState()?.selectedBotId || null
  );
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Billing top-up request (ICD)
  const [topUpAmount, setTopUpAmount] = useState('25');
  const [topUpMethod, setTopUpMethod] = useState('ZainCash');
  const [topUpRef, setTopUpRef] = useState('');
  const [topUpDiscord, setTopUpDiscord] = useState('');
  const [topUpNotes, setTopUpNotes] = useState('');
  const [submittingTopUp, setSubmittingTopUp] = useState(false);

  // Webhook Request Submission (Suggestion / Problem / Inquiry / Custom)
  const [reqKind, setReqKind] = useState<'suggestion' | 'problem' | 'inquiry' | 'custom'>('suggestion');
  const [reqReason, setReqReason] = useState('');
  const [reqDiscordUser, setReqDiscordUser] = useState('');
  const [reqDetails, setReqDetails] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);

  // Ticket creation
  const [ticketDept, setTicketDept] = useState<'technical' | 'billing' | 'maker'>('technical');
  const [ticketPriority, setTicketPriority] = useState<'normal' | 'high' | 'urgent'>('normal');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  // Security / Profile / Preferences
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profileRegion, setProfileRegion] = useState(user?.preferredRegion || 'bgw-1');
  const [twoFa, setTwoFa] = useState(user?.twoFactorEnabled || false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(
    user?.emailNotifications || {
      securityAlerts: true,
      billingInvoices: true,
      serviceUpdates: false,
    }
  );

  // Owner Panel + Backup + Inspector + Delete Guards
  const [ownerData, setOwnerData] = useState<OwnerOverview | null>(null);
  const [inspectedUser, setInspectedUser] = useState<OwnerUserInspection | null>(null);
  const [inspectLoadingId, setInspectLoadingId] = useState<string | null>(null);
  const [ownerBalanceDrafts, setOwnerBalanceDrafts] = useState<Record<string, string>>({});
  const [ownerTicketReplies, setOwnerTicketReplies] = useState<Record<string, string>>({});
  const [banReasonDraft, setBanReasonDraft] = useState('');
  const [banGuildIdDraft, setBanGuildIdDraft] = useState('');
  const [banIpAlso, setBanIpAlso] = useState(true);
  const [banDiscordAlso, setBanDiscordAlso] = useState(true);
  const [banningUserId, setBanningUserId] = useState<string | null>(null);
  const [privateMessages, setPrivateMessages] = useState<UserPrivateMessage[]>([]);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [deletingBotId, setDeletingBotId] = useState<string | null>(null);
  const [exportingBackup, setExportingBackup] = useState(false);
  const [importingBackup, setImportingBackup] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudLastSyncedAt, setCloudLastSyncedAt] = useState<string | null>(null);
  const deletedBotIdsRef = useRef<Set<string>>(new Set());
  const cloudSyncSignatureRef = useRef<string>('');
  const cloudRestoredCheckedRef = useRef<boolean>(false);

  const loadWorkspace = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      const [srvRes, botRes, billRes, tktRes, msgRes] = await Promise.all([
        api.listServices(),
        api.listBots(),
        api.getBilling(),
        api.listTickets(),
        api.listMessages().catch(() => ({ messages: [] as UserPrivateMessage[], unreadCount: 0 })),
      ]);
      const localDeleted = getLocalDeletedBotTombstones(firebaseUser?.uid || user.id);
      localDeleted.forEach((id) => deletedBotIdsRef.current.add(id));
      if (Array.isArray(botRes.deletedBotIds) && botRes.deletedBotIds.length > 0) {
        botRes.deletedBotIds.forEach((id) => deletedBotIdsRef.current.add(id));
        addLocalDeletedBotTombstones(firebaseUser?.uid || user.id, botRes.deletedBotIds);
      }
      const cleanBots = botRes.bots.filter((b) => !deletedBotIdsRef.current.has(b.id));
      setServices(srvRes.services);
      setBots(cleanBots);
      setTransactions(billRes.transactions);
      setTickets(tktRes.tickets);
      setPrivateMessages(msgRes.messages || []);
      setUnreadMessagesCount(msgRes.unreadCount || 0);
      if (billRes.balance !== user.balance) {
        onUserChange({ ...user, balance: billRes.balance });
      }
      if (srvRes.services.length > 0) {
        const resumeSvcId = readResumeState()?.selectedServiceId;
        const preferredSvc =
          (selectedServiceId && srvRes.services.find((s) => s.id === selectedServiceId)) ||
          (resumeSvcId && srvRes.services.find((s) => s.id === resumeSvcId)) ||
          srvRes.services[0];
        if (preferredSvc) {
          setSelectedServiceId(preferredSvc.id);
        }
      }
      if (cleanBots.length > 0) {
        const resumeBotId = readResumeState()?.selectedBotId;
        const preferredBot =
          (selectedBotId && cleanBots.find((b) => b.id === selectedBotId)) ||
          (resumeBotId && cleanBots.find((b) => b.id === resumeBotId)) ||
          cleanBots[0];
        if (preferredBot) {
          setSelectedBotId(preferredBot.id);
        }
      } else {
        setSelectedBotId(null);
      }
      if (user.role === 'owner') {
        const own = await api.getOwnerOverview();
        setOwnerData(own);
        const drafts: Record<string, string> = {};
        for (const u of own.users) {
          drafts[u.id] = u.balance.toFixed(2);
        }
        setOwnerBalanceDrafts(drafts);
      }
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Failed to load workspace data');
    } finally {
      setLoadingData(false);
    }
  }, [user?.id, user?.role, firebaseUser?.uid]);

  useEffect(() => {
    if (initialTab) {
      setTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (!user) return;
    const snap = patchResumeState({
      userId: user.id,
      section: 'account',
      accountTab: tab,
      selectedBotId: selectedBotId || undefined,
      selectedServiceId: selectedServiceId || undefined,
    });
    if (snap) onWorkspaceUpdated?.(snap);
  }, [user?.id, tab, selectedBotId, selectedServiceId]);

  useEffect(() => {
    if (user) {
      setProfileName(user.name);
      setProfileRegion(user.preferredRegion);
      setTwoFa(user.twoFactorEnabled);
      if (user.emailNotifications) {
        setNotifPrefs(user.emailNotifications);
      }
      loadWorkspace();
    }
  }, [user?.id, cloudSyncRevision, loadWorkspace]);

  // Handle mobile redirect return from Google Sign-In
  useEffect(() => {
    let active = true;
    void getRedirectResult(auth)
      .then(async (cred) => {
        if (!active || !cred?.user) return;
        const idToken = await cred.user.getIdToken();
        const restored = await api.firebaseRestore(idToken);
        if (!active) return;
        setMemoryToken(restored.sessionToken);
        onUserChange(restored.user);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [onUserChange]);

  // Automatic Firebase Firestore sync + auto-restore when container wakes cleanly
  useEffect(() => {
    if (!firebaseAuthReady || !firebaseUser || !firebaseUser.emailVerified || !user) return;

    let cancelled = false;
    if (!cloudRestoredCheckedRef.current) {
      cloudRestoredCheckedRef.current = true;
      void (async () => {
        try {
          await ensureCloudUserProfile(firebaseUser, 'account', tab);
          getLocalDeletedBotTombstones(firebaseUser.uid).forEach((id) =>
            deletedBotIdsRef.current.add(id)
          );
          const backupState = await api.exportBackup().catch(() => null);
          const serverBotState = backupState
            ? { bots: backupState.bots || [], deletedBotIds: backupState.deletedBotIds || [] }
            : await api.listBots().catch(() => ({ bots: [] as CloudBot[], deletedBotIds: [] as string[] }));
          if (Array.isArray(serverBotState.deletedBotIds)) {
            serverBotState.deletedBotIds.forEach((id) => deletedBotIdsRef.current.add(id));
            addLocalDeletedBotTombstones(firebaseUser.uid, serverBotState.deletedBotIds);
          }
          const srvDeletedTokens = Array.isArray(backupState?.deletedTokenIds) ? backupState!.deletedTokenIds : [];
          if (srvDeletedTokens.length > 0) {
            addLocalDeletedTokenTombstones(firebaseUser.uid, srvDeletedTokens);
          }
          const combinedDeletedTokens = new Set(getLocalDeletedTokenTombstones(firebaseUser.uid));
          srvDeletedTokens.forEach((id) => combinedDeletedTokens.add(id));

          const cloudBackup = await loadCloudBackupFromFirestore(
            firebaseUser,
            deletedBotIdsRef.current,
            combinedDeletedTokens
          );
          if (cancelled) return;
          const existingIds = new Set(bots.map((b) => b.id));
          const cleanCloud = cloudBackup.bots.filter(
            (b) => !deletedBotIdsRef.current.has(b.id) && !existingIds.has(b.id)
          );
          const serverTokIds = new Set((backupState?.savedTokensMeta || []).map((t) => t.id));
          const serverTokDiscordKeys = new Set(
            (backupState?.savedTokensMeta || []).map((t) => `${t.tokenType}:${t.discordId}`)
          );
          const hasMissingTokens = cloudBackup.encryptedTokensVault.some(
            (ct) =>
              !combinedDeletedTokens.has(ct.id) &&
              !serverTokIds.has(ct.id) &&
              !(ct.discordId && serverTokDiscordKeys.has(`${ct.tokenType}:${ct.discordId}`))
          );
          const hasSandboxBotWithCloudToken = serverBotState.bots.some(
            (b) =>
              b.platform === 'discord' &&
              b.connectionMode !== 'live' &&
              Boolean(cloudBackup.botEncryptedTokens[b.id])
          );
          if (cleanCloud.length === 0 && !hasMissingTokens && !hasSandboxBotWithCloudToken) return;
          const res = await api.importBackup({
            bots: cleanCloud,
            botEncryptedTokens: cloudBackup.botEncryptedTokens,
            encryptedTokensVault: cloudBackup.encryptedTokensVault,
          });
          if (cancelled) return;
          if (Array.isArray(res.deletedBotIds)) {
            res.deletedBotIds.forEach((id) => deletedBotIdsRef.current.add(id));
            addLocalDeletedBotTombstones(firebaseUser.uid, res.deletedBotIds);
          }
          if (Array.isArray(res.deletedTokenIds)) {
            addLocalDeletedTokenTombstones(firebaseUser.uid, res.deletedTokenIds);
          }
          setBots(res.bots.filter((b) => !deletedBotIdsRef.current.has(b.id)));
          if (res.restoredBotsCount > 0 || (res.restoredTokensCount || 0) > 0 || (res.reconnectedBotsCount || 0) > 0) {
            setStatusNotice(
              locale === 'ar'
                ? `☁️ تمت استعادة ${res.restoredBotsCount} بوت و${res.restoredTokensCount || 0} توكن مشفر تلقائياً من السحابة الدائمة!`
                : `☁️ Auto-restored ${res.restoredBotsCount} bot(s) and ${res.restoredTokensCount || 0} encrypted token(s) from cloud!`
            );
          }
        } catch (err) {
          if (!cancelled) {
            setStatusNotice(
              locale === 'ar'
                ? `⚠️ تعذر مزامنة السحابة: ${err instanceof Error ? err.message : 'تحقق من الاتصال'}`
                : `⚠️ Cloud sync warning: ${err instanceof Error ? err.message : 'Connection error'}`
            );
          }
        }
      })();
    }

    const signature = JSON.stringify({
      tab,
      deletedCount: deletedBotIdsRef.current.size,
      bots: bots.map((b) => ({
        id: b.id,
        name: b.name,
        prefix: b.prefix,
        activityText: b.activityText,
        status: b.status,
        modulesEnabled: b.modulesEnabled,
        customCommands: b.customCommands,
        gamesNoPrefixChannels: b.gamesNoPrefixChannels,
        voiceChannelId: b.voiceState?.channelId || '',
        stay247: Boolean(b.voiceState?.stay247),
        movieVoiceChannelId: b.movieState?.voiceChannelId || '',
        movieTextChannelId: b.movieState?.textChannelId || '',
      })),
      services: services.map((s) => ({ id: s.id, name: s.name, status: s.status })),
    });
    if (signature === cloudSyncSignatureRef.current) return;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      cloudSyncSignatureRef.current = signature;
      setCloudSyncing(true);
      void api.exportBackup()
        .catch(() => null)
        .then((backupRes) => {
          const srvDeletedTokens = Array.isArray(backupRes?.deletedTokenIds) ? backupRes!.deletedTokenIds : [];
          if (srvDeletedTokens.length > 0) addLocalDeletedTokenTombstones(firebaseUser.uid, srvDeletedTokens);
          return syncWorkspaceToFirestore(firebaseUser, {
            bots: backupRes?.bots || bots,
            services: backupRes?.services || services,
            deletedBotIds: Array.from(deletedBotIdsRef.current),
            deletedTokenIds: Array.from(getLocalDeletedTokenTombstones(firebaseUser.uid)),
            botEncryptedTokens: backupRes?.botEncryptedTokens || {},
            encryptedTokensVault: backupRes?.encryptedTokensVault || [],
            pruneMissingBots: true,
            pruneMissingTokens: true,
            workspaceSection: 'account',
            workspaceLabel: tab,
          });
        })
        .then(() => {
          if (!cancelled) setCloudLastSyncedAt(new Date().toLocaleTimeString());
        })
        .catch((err) => {
          cloudSyncSignatureRef.current = '';
          if (!cancelled) {
            setStatusNotice(
              locale === 'ar'
                ? `⚠️ فشل الحفظ السحابي التلقائي: ${err instanceof Error ? err.message : 'خطأ في السحابة'}`
                : `⚠️ Auto cloud sync failed: ${err instanceof Error ? err.message : 'Sync error'}`
            );
          }
        })
        .finally(() => {
          if (!cancelled) setCloudSyncing(false);
        });
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [firebaseAuthReady, firebaseUser, user?.id, bots, services, tab, locale]);

  useEffect(() => {
    if (initialAuthError) {
      setAuthError(initialAuthError);
    } else if (externalCloudError) {
      setStatusNotice(externalCloudError);
    }
  }, [initialAuthError, externalCloudError]);

  const refreshDiscordUrl = useCallback(async () => {
    try {
      const data = await api.getDiscordAuthUrl();
      setDiscordAuth(data);
      return data;
    } catch {
      setDiscordAuth(null);
      return null;
    }
  }, []);

  useEffect(() => {
    if (!user) {
      refreshDiscordUrl();
    }
  }, [user, refreshDiscordUrl]);

  const completeDiscordTicket = useCallback(
    async (ticket: string) => {
      if (consumedTicketsRef.current.has(ticket)) return;
      consumedTicketsRef.current.add(ticket);
      setAuthLoading(true);
      try {
        const res = await api.exchangeDiscordTicket(ticket);
        setMemoryToken(res.sessionToken);
        onUserChange(res.user);
        setAuthError(null);
        onClearInitialAuthError?.();
        setPopupBlockedUrl(null);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Failed to complete Discord login.');
        refreshDiscordUrl();
      } finally {
        setDiscordWaiting(false);
        setAuthLoading(false);
      }
    },
    [onUserChange, onClearInitialAuthError, refreshDiscordUrl]
  );

  // Listen for Discord OAuth popup postMessage AND BroadcastChannel
  useEffect(() => {
    const handleOAuthPayload = (data: unknown) => {
      if (!data || typeof data !== 'object') return;
      const payload = data as { type?: string; error?: unknown; ticket?: unknown };
      if (payload.type === 'IRAQ_CLOUD_OAUTH_ERROR') {
        setDiscordWaiting(false);
        setAuthLoading(false);
        setPopupBlockedUrl(null);
        setAuthError(typeof payload.error === 'string' ? payload.error : 'Discord OAuth failed.');
        refreshDiscordUrl();
        return;
      }
      if (payload.type === 'IRAQ_CLOUD_OAUTH_SUCCESS' && typeof payload.ticket === 'string') {
        completeDiscordTicket(payload.ticket);
      }
    };

    const onMessage = (event: MessageEvent) => {
      if (
        !event.origin.endsWith('.run.app') &&
        !event.origin.includes('localhost') &&
        !event.origin.includes('127.0.0.1')
      ) {
        return;
      }
      handleOAuthPayload(event.data);
    };

    window.addEventListener('message', onMessage);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('iraq_cloud_oauth');
      bc.onmessage = (ev) => handleOAuthPayload(ev.data);
    }

    return () => {
      window.removeEventListener('message', onMessage);
      bc?.close();
    };
  }, [completeDiscordTicket, refreshDiscordUrl]);

  // Poll attempt status as fallback for mobile browsers where window.opener is severed
  useEffect(() => {
    if (!discordWaiting || !discordAuth?.attemptId || user) return;
    const attemptId = discordAuth.attemptId;
    let active = true;
    const startedAt = Date.now();

    const timer = window.setInterval(async () => {
      if (!active) return;
      if (Date.now() - startedAt > 180_000) {
        setDiscordWaiting(false);
        setAuthLoading(false);
        return;
      }
      try {
        const statusRes = await api.getDiscordAuthStatus(attemptId);
        if (!active) return;
        if (statusRes.status === 'success' && statusRes.ticket) {
          window.clearInterval(timer);
          completeDiscordTicket(statusRes.ticket);
        } else if (statusRes.status === 'error') {
          window.clearInterval(timer);
          setDiscordWaiting(false);
          setAuthLoading(false);
          setPopupBlockedUrl(null);
          setAuthError(statusRes.error || 'Discord authentication failed.');
          refreshDiscordUrl();
        } else if (statusRes.status === 'expired') {
          window.clearInterval(timer);
          setDiscordWaiting(false);
          setAuthLoading(false);
          refreshDiscordUrl();
        }
      } catch {
        // ignore transient network errors while polling
      }
    }, 1200);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [discordWaiting, discordAuth?.attemptId, user, completeDiscordTicket, refreshDiscordUrl]);

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 2800);
  };

  const handleDiscordLogin = async () => {
    setAuthError(null);
    onClearInitialAuthError?.();
    setPopupBlockedUrl(null);

    const isTopLevelWindow = (() => {
      try {
        return window.self === window.top;
      } catch {
        return false;
      }
    })();

    const launchOAuth = (url: string) => {
      // Standalone browser tab (e.g. Android Chrome opened directly): navigate same tab to avoid mobile popup/opener issues
      if (isTopLevelWindow) {
        setAuthLoading(true);
        window.location.assign(url);
        return;
      }

      // Embedded AI Studio preview iframe: must open provider URL in popup window
      setAuthLoading(true);
      setDiscordWaiting(true);
      const popup = window.open(url, 'iraq_cloud_discord_oauth', 'width=540,height=720');
      if (!popup) {
        setAuthLoading(false);
        setPopupBlockedUrl(url);
        setAuthError(
          locale === 'ar'
            ? 'قام المتصفح بحظر النافذة المنبثقة. اضغط على زر فتح Discord المباشر أدناه للمتابعة:'
            : 'Browser blocked the popup. Tap the direct Discord button below to continue:'
        );
        return;
      }
      const watchClosed = window.setInterval(() => {
        if (popup.closed) {
          window.clearInterval(watchClosed);
          window.setTimeout(() => {
            setAuthLoading(false);
            setDiscordWaiting(false);
          }, 2500);
        }
      }, 600);
    };

    if (discordAuth?.url) {
      launchOAuth(discordAuth.url);
      return;
    }

    setAuthLoading(true);
    try {
      const fresh = await api.getDiscordAuthUrl();
      setDiscordAuth(fresh);
      launchOAuth(fresh.url);
    } catch (err) {
      setDiscordWaiting(false);
      setAuthLoading(false);
      setAuthError(err instanceof Error ? err.message : 'Unable to start Discord OAuth.');
    }
  };

  const signInWithGoogleSmart = async (): Promise<FirebaseUser | null> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const isTopLevel = (() => {
        try {
          return window.self === window.top;
        } catch {
          return false;
        }
      })();
      if (
        isTopLevel &&
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
      ) {
        await signInWithRedirect(auth, googleProvider);
        return null;
      }
      if (code === 'auth/popup-blocked') {
        throw new Error(
          locale === 'ar'
            ? 'المتصفح منع نافذة Google — اسمح بالنوافذ المنبثقة أو افتح رابط الموقع العام في تبويب مستقل.'
            : 'Browser blocked the Google popup — allow popups or open the published site in a standalone tab.'
        );
      }
      if (code === 'auth/unauthorized-domain') {
        throw new Error(
          locale === 'ar'
            ? 'نطاق الموقع غير مضاف في Firebase Authorized Domains.'
            : 'This domain is not in Firebase Authorized Domains.'
        );
      }
      throw err;
    }
  };

  const handleGoogleFirebaseLogin = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const fbUser = await signInWithGoogleSmart();
      if (!fbUser) return;
      const idToken = await fbUser.getIdToken();
      const restored = await api.firebaseRestore(idToken);
      setMemoryToken(restored.sessionToken);
      await ensureCloudUserProfile(fbUser, 'account', 'overview').catch(() => undefined);
      onUserChange(restored.user);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'تعذر تسجيل الدخول بحساب Google، حاول مجدداً.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleManualCloudBackup = async () => {
    setCloudSyncing(true);
    try {
      const fbUser = firebaseUser || (await signInWithGoogleSmart());
      if (!fbUser) return;
      const idToken = await fbUser.getIdToken();
      if (user) {
        const linked = await api.linkGoogle(idToken);
        if (linked.sessionToken) setMemoryToken(linked.sessionToken);
        onUserChange(linked.user);
      } else {
        const restored = await api.firebaseRestore(idToken);
        setMemoryToken(restored.sessionToken);
        onUserChange(restored.user);
      }
      const backupRes = await api.exportBackup().catch(() => null);
      const srvDeletedTokens = Array.isArray(backupRes?.deletedTokenIds) ? backupRes!.deletedTokenIds : [];
      if (srvDeletedTokens.length > 0) addLocalDeletedTokenTombstones(fbUser.uid, srvDeletedTokens);
      const synced = await syncWorkspaceToFirestore(fbUser, {
        bots: backupRes?.bots || bots,
        services: backupRes?.services || services,
        deletedBotIds: Array.from(deletedBotIdsRef.current),
        deletedTokenIds: Array.from(getLocalDeletedTokenTombstones(fbUser.uid)),
        botEncryptedTokens: backupRes?.botEncryptedTokens || {},
        encryptedTokensVault: backupRes?.encryptedTokensVault || [],
        pruneMissingBots: true,
        pruneMissingTokens: true,
        workspaceSection: 'account',
        workspaceLabel: tab,
      });
      setCloudLastSyncedAt(new Date().toLocaleTimeString());
      showNotice(
        locale === 'ar'
          ? `☁️ تم ربط الحساب وحفظ ${synced} بوت و${(backupRes?.encryptedTokensVault || []).length} توكن مشفر دائماً في السحابة!`
          : `☁️ Linked & synced ${synced} bot(s) and ${(backupRes?.encryptedTokensVault || []).length} encrypted token(s) to permanent Firebase Cloud!`
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Cloud backup failed');
    } finally {
      setCloudSyncing(false);
    }
  };

  const handleManualCloudRestore = async () => {
    setCloudSyncing(true);
    try {
      const fbUser = firebaseUser || (await signInWithGoogleSmart());
      if (!fbUser) return;
      getLocalDeletedBotTombstones(fbUser.uid).forEach((id) =>
        deletedBotIdsRef.current.add(id)
      );
      const backupState = await api.exportBackup().catch(() => null);
      const botListRes = backupState
        ? { bots: backupState.bots || [], deletedBotIds: backupState.deletedBotIds || [] }
        : await api.listBots().catch(() => ({ bots: [] as CloudBot[], deletedBotIds: [] as string[] }));
      if (Array.isArray(botListRes.deletedBotIds)) {
        botListRes.deletedBotIds.forEach((id) => deletedBotIdsRef.current.add(id));
        addLocalDeletedBotTombstones(fbUser.uid, botListRes.deletedBotIds);
      }
      const srvDeletedTokens = Array.isArray(backupState?.deletedTokenIds) ? backupState!.deletedTokenIds : [];
      if (srvDeletedTokens.length > 0) addLocalDeletedTokenTombstones(fbUser.uid, srvDeletedTokens);
      const combinedDeletedTokens = new Set(getLocalDeletedTokenTombstones(fbUser.uid));
      srvDeletedTokens.forEach((id) => combinedDeletedTokens.add(id));

      const cloudBackup = await loadCloudBackupFromFirestore(
        fbUser,
        deletedBotIdsRef.current,
        combinedDeletedTokens
      );
      const restorableBots = cloudBackup.bots.filter(
        (b) => !deletedBotIdsRef.current.has(b.id)
      );
      if (restorableBots.length === 0 && cloudBackup.encryptedTokensVault.length === 0) {
        showNotice(
          locale === 'ar'
            ? 'النسخة السحابية محدثة ولا توجد بوتات أو توكنات محذوفة لاسترجاعها.'
            : 'Cloud backup is up to date (deleted items remain permanently removed).'
        );
        return;
      }
      const res = await api.importBackup({
        bots: restorableBots,
        botEncryptedTokens: cloudBackup.botEncryptedTokens,
        encryptedTokensVault: cloudBackup.encryptedTokensVault,
      });
      if (Array.isArray(res.deletedBotIds)) {
        res.deletedBotIds.forEach((id) => deletedBotIdsRef.current.add(id));
        addLocalDeletedBotTombstones(fbUser.uid, res.deletedBotIds);
      }
      if (Array.isArray(res.deletedTokenIds)) {
        addLocalDeletedTokenTombstones(fbUser.uid, res.deletedTokenIds);
      }
      setBots(res.bots.filter((b) => !deletedBotIdsRef.current.has(b.id)));
      showNotice(
        locale === 'ar'
          ? `✅ تمت استعادة ${res.restoredBotsCount} بوت و${res.restoredTokensCount || 0} توكن مشفر (وإعادة ربط ${res.reconnectedBotsCount || 0} بوت حي)!`
          : `✅ Restored ${res.restoredBotsCount} bot(s), ${res.restoredTokensCount || 0} encrypted token(s), and reconnected ${res.reconnectedBotsCount || 0} live bot(s)!`
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Cloud restore failed');
    } finally {
      setCloudSyncing(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res =
        authMode === 'register'
          ? await api.register(name.trim(), email.trim(), password)
          : await api.login(email.trim(), password);
      setMemoryToken(res.sessionToken);
      onUserChange(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      const current = readResumeState();
      const snapToSave =
        current && current.section !== 'home'
          ? patchResumeState(
              {
                ...current,
                userId: user?.id,
              },
              true
            )
          : patchResumeState(
              {
                userId: user?.id,
                section: 'account',
                accountTab: tab,
                ...(selectedBotId ? { selectedBotId } : {}),
                ...(selectedServiceId ? { selectedServiceId } : {}),
              },
              true
            );
      if (snapToSave) {
        onWorkspaceUpdated?.(snapToSave);
        await syncResumeToServer(snapToSave, true);
      }
      await api.logout();
      if (firebaseUser) {
        await firebaseSignOut(auth).catch(() => undefined);
      }
    } finally {
      setMemoryToken(null);
      onUserChange(null);
    }
  };

  const handleRefreshBots = async () => {
    try {
      const botRes = await api.listBots();
      setBots(botRes.bots.filter((b) => !deletedBotIdsRef.current.has(b.id)));
    } catch {
      // ignore
    }
  };

  const handleDeleteBot = async (id: string) => {
    if (deletingBotId === id) return;
    setDeletingBotId(id);
    deletedBotIdsRef.current.add(id);
    if (user?.id) addLocalDeletedBotTombstones(user.id, [id]);
    if (firebaseUser?.uid) addLocalDeletedBotTombstones(firebaseUser.uid, [id]);
    try {
      await api.deleteBot(id);
      if (firebaseUser) {
        await deleteBotFromFirestore(firebaseUser, id).catch(() => undefined);
      }
      setBots((prev) => prev.filter((b) => b.id !== id));
      setOwnerData((prev) =>
        prev ? { ...prev, bots: prev.bots.filter((b) => b.id !== id) } : prev
      );
      if (selectedBotId === id) {
        setSelectedBotId(null);
      }
      const nextSnap = patchResumeState(
        {
          userId: user?.id,
          section: 'account',
          accountTab: tab,
          selectedBotId: undefined,
        },
        true
      );
      if (nextSnap) {
        onWorkspaceUpdated?.(nextSnap);
        void syncResumeToServer(nextSnap, true);
      }
      notifyWorkspaceMutated();
      showNotice(
        locale === 'ar'
          ? '🗑️ تم حذف البوت نهائياً ولن يعود بعد تحديث الصفحة.'
          : '🗑️ Bot permanently deleted.'
      );
    } catch (err) {
      deletedBotIdsRef.current.delete(id);
      showNotice(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeletingBotId(null);
    }
  };

  const handleExportBackup = async () => {
    setExportingBackup(true);
    try {
      const data = await api.exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `iraq-cloud-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showNotice(
        locale === 'ar'
          ? '✅ تم تحميل نسخة احتياطية كاملة لإعدادات الموقع والبوتات.'
          : '✅ Downloaded full site & bots backup JSON.'
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Backup export failed');
    } finally {
      setExportingBackup(false);
    }
  };

  const handleImportBackupFile = async (file: File | null) => {
    if (!file) return;
    setImportingBackup(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await api.importBackup(parsed);
      setBots(res.bots.filter((b) => !deletedBotIdsRef.current.has(b.id)));
      showNotice(
        locale === 'ar'
          ? `✅ تمت استعادة ${res.restoredBotsCount} بوت وإعدادات الموقع بنجاح!`
          : `✅ Restored ${res.restoredBotsCount} bot(s) and workspace settings!`
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Invalid backup JSON file');
    } finally {
      setImportingBackup(false);
    }
  };

  const handleRequestTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || submittingTopUp) return;
    setSubmittingTopUp(true);
    try {
      const res = await api.requestTopUp({
        amountIcd: Number(topUpAmount),
        method: topUpMethod,
        transferReference: topUpRef.trim(),
        discordUsername: topUpDiscord.trim() || undefined,
        notes: topUpNotes.trim() || undefined,
      });
      if (res.ticket) {
        setTickets((prev) => [res.ticket!, ...prev]);
      }
      setTopUpRef('');
      setTopUpNotes('');
      showNotice(
        locale === 'ar'
          ? '✅ تم إرسال طلب شحن AEGIS Credit (AGC) إلى سيرفر الأونر بنجاح!'
          : '✅ AGC top-up request sent to Owner server.'
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Top-up request failed');
    } finally {
      setSubmittingTopUp(false);
    }
  };

  const handleSubmitWebhookRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRequest) return;
    setSubmittingRequest(true);
    try {
      const res = await api.submitUserRequest({
        kind: reqKind,
        reason: reqReason.trim(),
        details: reqDetails.trim(),
        discordUsername: reqDiscordUser.trim() || undefined,
      });
      if (res.ticket) {
        setTickets((prev) => [res.ticket!, ...prev]);
      }
      setReqReason('');
      setReqDetails('');
      showNotice(
        locale === 'ar'
          ? '✅ تم إرسال طلبك بنجاح إلى سيرفر الإدارة مع منشنك وكليشتك الكاملة!'
          : '✅ Your request was delivered to Discord Webhook.'
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setSubmittingRequest(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.createTicket({
        department: ticketDept,
        priority: ticketPriority,
        subject: ticketSubject,
        message: ticketMessage,
      });
      setTickets((prev) => [res.ticket, ...prev]);
      setTicketSubject('');
      setTicketMessage('');
      showNotice(locale === 'ar' ? 'تم فتح التذكرة بنجاح.' : 'Support ticket opened.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Ticket creation failed');
    }
  };

  const handleReplyTicket = async (id: string, close = false) => {
    try {
      const msg = replyText[id] || '';
      const res = await api.replyTicket(id, close ? { close: true } : { message: msg });
      setTickets((prev) => prev.map((tkt) => (tkt.id === id ? res.ticket : tkt)));
      if (!close) setReplyText((prev) => ({ ...prev, [id]: '' }));
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Reply failed');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.updateProfile({
        name: profileName,
        preferredRegion: profileRegion,
        twoFactorEnabled: twoFa,
        emailNotifications: notifPrefs,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      });
      onUserChange(res.user);
      setCurrentPassword('');
      setNewPassword('');
      showNotice(locale === 'ar' ? 'تم تحديث إعدادات الحساب.' : 'Account settings updated.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleSaveNotificationPrefs = async (next: NotificationPrefs) => {
    setNotifPrefs(next);
    try {
      const res = await api.updateProfile({ emailNotifications: next });
      onUserChange(res.user);
      showNotice(locale === 'ar' ? 'تم حفظ تفضيلات الإشعارات.' : 'Notification preferences saved.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleOwnerUpdateUser = async (targetId: string, payload: { balance?: number; role?: 'user' | 'owner' }) => {
    try {
      const res = await api.ownerUpdateUser(targetId, payload);
      setOwnerData((prev) =>
        prev ? { ...prev, users: prev.users.map((u) => (u.id === targetId ? res.user : u)) } : prev
      );
      if (user && user.id === targetId) {
        onUserChange(res.user);
      }
      showNotice(locale === 'ar' ? 'تم تحديث بيانات المستخدم.' : 'User account updated.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleOwnerInstantTopUp = async (targetUserId: string, amount: number) => {
    if (!user || user.role !== 'owner') return;
    try {
      const res = await api.topUp(amount, 'Owner Instant Credit', targetUserId);
      setOwnerBalanceDrafts((prev) => ({
        ...prev,
        [targetUserId]: res.balance.toFixed(2),
      }));
      setOwnerData((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) =>
                u.id === targetUserId ? { ...u, balance: res.balance } : u
              ),
            }
          : prev
      );
      if (targetUserId === user.id) {
        onUserChange({ ...user, balance: res.balance });
        setTransactions((prev) => [res.transaction, ...prev]);
      }
      showNotice(
        locale === 'ar'
          ? `✅ تم إضافة +${amount.toFixed(0)} AGC بنجاح! الرصيد الجديد: ${res.balance.toFixed(2)} AGC`
          : `✅ Added +${amount.toFixed(0)} AGC! New balance: ${res.balance.toFixed(2)} AGC`
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Top-up failed');
    }
  };

  const handleOwnerReplyTicket = async (ticketId: string, close = false) => {
    try {
      const msg = (ownerTicketReplies[ticketId] || '').trim() || (close ? 'Ticket resolved by Owner.' : '');
      const res = await api.ownerReplyTicket(ticketId, msg, close);
      setOwnerData((prev) =>
        prev ? { ...prev, tickets: prev.tickets.map((tkt) => (tkt.id === ticketId ? res.ticket : tkt)) } : prev
      );
      setOwnerTicketReplies((prev) => ({ ...prev, [ticketId]: '' }));
      showNotice(locale === 'ar' ? 'تم إرسال رد المالك.' : 'Owner reply sent.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Reply failed');
    }
  };

  const handleOwnerBanUser = async (targetId: string) => {
    setBanningUserId(targetId);
    try {
      const res = await api.ownerBanUser(targetId, {
        reason: banReasonDraft.trim() || undefined,
        banIp: banIpAlso,
        banDiscordServer: banDiscordAlso,
        guildId: banGuildIdDraft || undefined,
      });
      setOwnerData((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) => (u.id === targetId ? res.user : u)),
              bannedIps: res.bannedIps,
            }
          : prev
      );
      const guildOkCount = res.discordResults.filter((r) => r.ok).length;
      showNotice(
        locale === 'ar'
          ? `🔨 تم حظر الحساب${banIpAlso ? ' والـ IP' : ''} من الموقع${res.discordResults.length ? ` ومن ${guildOkCount} سيرفر دسكورد` : ''}.`
          : `🔨 User banned (${banIpAlso ? 'IP blocked, ' : ''}${guildOkCount} Discord guild bans).`
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Ban failed');
    } finally {
      setBanningUserId(null);
    }
  };

  const handleOwnerUnbanUser = async (targetId: string) => {
    setBanningUserId(targetId);
    try {
      const res = await api.ownerUnbanUser(targetId, {
        unbanDiscordServer: true,
        guildId: banGuildIdDraft || undefined,
      });
      setOwnerData((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) => (u.id === targetId ? res.user : u)),
              bannedIps: res.bannedIps,
            }
          : prev
      );
      showNotice(locale === 'ar' ? '✅ تم فك الحظر عن المستخدم والـ IP والسيرفر.' : '✅ User unbanned.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Unban failed');
    } finally {
      setBanningUserId(null);
    }
  };

  const handleOwnerBanIp = async (ip: string) => {
    try {
      const res = await api.ownerBanIp(ip);
      setOwnerData((prev) => (prev ? { ...prev, bannedIps: res.bannedIps } : prev));
      showNotice(locale === 'ar' ? `🚫 تم حظر عنوان الـ IP (${ip}) من الموقع.` : `🚫 Banned IP ${ip}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to ban IP');
    }
  };

  const handleOwnerUnbanIp = async (ip: string) => {
    try {
      const res = await api.ownerUnbanIp(ip);
      setOwnerData((prev) => (prev ? { ...prev, bannedIps: res.bannedIps } : prev));
      showNotice(locale === 'ar' ? `✅ تم فك حظر الـ IP (${ip}).` : `✅ Unbanned IP ${ip}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to unban IP');
    }
  };

  const handleOwnerApproveStoreRequest = async (reqId: string, note?: string) => {
    try {
      const res = await api.ownerApproveStoreRequest(reqId, note);
      setOwnerData((prev) =>
        prev
          ? {
              ...prev,
              storeRequests: (prev.storeRequests || []).map((r) =>
                r.id === reqId ? res.request : r
              ),
              purchasesCount: prev.purchasesCount + 1,
            }
          : prev
      );
      showNotice(
        locale === 'ar'
          ? `✅ تمت الموافقة على الطلب وتوصيله فوراً${res.dmDelivered ? ' مع إرسال رسالة DM بالدسكورد' : ' وإشعار بالخاص في الموقع'}.`
          : `✅ Store order approved & delivered${res.dmDelivered ? ' + Discord DM sent' : ''}.`
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to approve order');
    }
  };

  const handleOwnerRejectStoreRequest = async (reqId: string, note?: string) => {
    try {
      const res = await api.ownerRejectStoreRequest(reqId, note);
      setOwnerData((prev) =>
        prev
          ? {
              ...prev,
              storeRequests: (prev.storeRequests || []).map((r) =>
                r.id === reqId ? res.request : r
              ),
              users:
                typeof res.refundedBalance === 'number'
                  ? prev.users.map((u) =>
                      u.id === res.request.userId ? { ...u, balance: res.refundedBalance! } : u
                    )
                  : prev.users,
            }
          : prev
      );
      showNotice(
        locale === 'ar'
          ? `❌ تم رفض الطلب وإعادة الرصيد للمشتري${res.dmDelivered ? ' مع إرسال رسالة DM بالدسكورد' : ' وإشعار بالخاص في الموقع'}.`
          : `❌ Store order rejected & refunded${res.dmDelivered ? ' + Discord DM sent' : ''}.`
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to reject order');
    }
  };

  const handleOwnerDeleteAnyBot = async (botId: string) => {
    deletedBotIdsRef.current.add(botId);
    if (user?.id) addLocalDeletedBotTombstones(user.id, [botId]);
    if (firebaseUser?.uid) addLocalDeletedBotTombstones(firebaseUser.uid, [botId]);
    try {
      await api.ownerDeleteBot(botId);
      if (firebaseUser) {
        await deleteBotFromFirestore(firebaseUser, botId).catch(() => undefined);
      }
      setBots((prev) => prev.filter((b) => b.id !== botId));
      setOwnerData((prev) =>
        prev ? { ...prev, bots: prev.bots.filter((b) => b.id !== botId) } : prev
      );
      if (selectedBotId === botId) setSelectedBotId(null);
      notifyWorkspaceMutated();
      showNotice(locale === 'ar' ? '🗑️ تم حذف البوت نهائياً.' : '🗑️ Bot deleted by owner.');
    } catch (err) {
      deletedBotIdsRef.current.delete(botId);
      showNotice(err instanceof Error ? err.message : 'Owner bot delete failed');
    }
  };

  const handleInspectUser = async (targetId: string) => {
    setInspectLoadingId(targetId);
    try {
      const data = await api.inspectOwnerUser(targetId);
      setInspectedUser(data);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Inspect failed');
    } finally {
      setInspectLoadingId(null);
    }
  };

  // Signed-out Auth Screen (IRaQ Cloud Account split layout)
  if (!user) {
    return (
      <section className="mx-auto max-w-[1060px] px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: Auth Form */}
          <div className="lg:col-span-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-7 space-y-6 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="text-base font-bold text-[var(--text-primary)]">
                ايجيس <span className="text-[var(--brand-accent)]">Account</span>
              </div>
              <h1 className="text-2xl font-bold text-[var(--text-primary)]">
                {authMode === 'login' ? t.account.loginTitle : t.account.registerTitle}
              </h1>
              <p className="text-sm text-[var(--text-muted)]">
                {authMode === 'login' ? t.account.loginSubtitle : t.account.registerSubtitle}
              </p>
            </div>

            <div className="space-y-4">
              {authError && (
                <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400 leading-relaxed space-y-2.5">
                  <div>{authError}</div>
                  {(authError.includes('معطل') || authError.toLowerCase().includes('disabled')) && (
                    <button
                      type="button"
                      onClick={() => {
                        window.dispatchEvent(
                          new CustomEvent('aegis-open-support', {
                            detail: { reason: authError },
                          })
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--brand-accent)] text-white font-semibold cursor-pointer"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5" />
                      <span>{locale === 'ar' ? 'توجه للدعم الآن' : 'Contact Support'}</span>
                    </button>
                  )}
                  {popupBlockedUrl && (
                    <a
                      href={popupBlockedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setDiscordWaiting(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#5865F2] text-white font-semibold hover:opacity-90 transition-opacity"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{locale === 'ar' ? 'فتح صفحة Discord الآن' : 'Open Discord Login'}</span>
                    </a>
                  )}
                  {discordAuth?.redirectUri && (
                    <div className="pt-2 border-t border-red-500/20 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                      <span className="font-mono truncate" dir="ltr">
                        {discordAuth.redirectUri}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(discordAuth.redirectUri);
                          setCopiedRedirect(true);
                          setTimeout(() => setCopiedRedirect(false), 2000);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] shrink-0 cursor-pointer"
                      >
                        {copiedRedirect ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedRedirect ? (locale === 'ar' ? 'تم النسخ' : 'Copied') : locale === 'ar' ? 'نسخ الرابط' : 'Copy URI'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={authLoading}
                onClick={handleDiscordLogin}
                className="w-full py-3 px-4 text-sm font-semibold text-[var(--text-primary)] bg-[var(--bg-soft)] hover:border-[var(--brand-accent)] border border-[var(--border-hairline)] rounded-lg transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 min-h-[44px]"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028z" />
                </svg>
                <span>
                  {discordWaiting
                    ? locale === 'ar'
                      ? 'بانتظار إتمام تسجيل Discord...'
                      : 'Waiting for Discord...'
                    : t.account.discordBtn}
                </span>
              </button>

              <button
                type="button"
                disabled={authLoading}
                onClick={() => void handleGoogleFirebaseLogin()}
                className="w-full py-3 px-4 text-sm font-semibold text-[var(--text-primary)] bg-[var(--bg-soft)] hover:border-emerald-400 border border-[var(--border-hairline)] rounded-lg transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 min-h-[44px]"
              >
                <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {locale === 'ar'
                    ? 'دخول وحفظ سحابي دائم بحساب Google'
                    : 'Sign in with Google (Permanent Cloud Save)'}
                </span>
              </button>

              <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                <span className="flex-1 h-px bg-[var(--border-hairline)]" />
                <span>{t.account.orEmail}</span>
                <span className="flex-1 h-px bg-[var(--border-hairline)]" />
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {authMode === 'register' && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[var(--text-muted)]">
                      {t.account.nameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={locale === 'ar' ? 'عبدالله محمد' : 'Abdullah Mohammed'}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-accent)]"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--text-muted)]">
                    {t.account.emailLabel}
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-accent)]"
                    dir="ltr"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--text-muted)]">
                    {t.account.passwordLabel}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-accent)]"
                    dir="ltr"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg transition-colors cursor-pointer disabled:opacity-50 min-h-[44px]"
                >
                  {authLoading
                    ? '...'
                    : authMode === 'login'
                      ? t.account.signInBtn
                      : t.account.createAccountBtn}
                </button>
              </form>
            </div>

            <div className="pt-4 border-t border-[var(--border-hairline)] text-center">
              <button
                type="button"
                onClick={() => {
                  setAuthMode((m) => (m === 'login' ? 'register' : 'login'));
                  setAuthError(null);
                }}
                className="text-xs font-medium text-[var(--brand-accent)] hover:underline cursor-pointer"
              >
                {authMode === 'login' ? t.account.switchToRegister : t.account.switchToLogin}
              </button>
            </div>
          </div>

          {/* Right: Unified Identity Visual Card */}
          <div className="lg:col-span-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden relative min-h-[340px] flex flex-col justify-between">
            <img
              src="/assets/aistudio/7cbe0d6d1db7ed70_0a8f399d.webp"
              alt="ايجيس Unified Identity"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="relative z-10 flex-1 bg-gradient-to-t from-black/90 via-black/55 to-black/40 p-7 flex flex-col justify-between text-white">
              <div className="flex items-center justify-between text-xs text-white/80">
                <span>
                  {locale === 'ar'
                    ? 'حساب ايجيس في أقل من دقيقة'
                    : 'ايجيس Account in under a minute'}
                </span>
                <span className="font-mono">ايجيس API</span>
              </div>

              <div className="space-y-3">
                <h2 className="text-2xl font-bold leading-snug">
                  {locale === 'ar'
                    ? 'هوية واحدة موحدة عبر كل خدمات ايجيس.'
                    : 'One unified identity across ايجيس.'}
                </h2>
                <p className="text-sm text-white/80 leading-relaxed">
                  {locale === 'ar'
                    ? 'استضف المواقع، شغّل بوتات ديسكورد، استخدم أدوات المطورين، وأدِر كل شيء بحماية 2FA.'
                    : 'Host websites, run Discord bots, unlock developer tools, and secure everything with 2FA.'}
                </p>
                <div className="pt-2 border-t border-white/15 flex flex-wrap gap-3 text-xs text-white/75">
                  <span>AEGIS Host</span>
                  <span>·</span>
                  <span>AEGIS Maker</span>
                  <span>·</span>
                  <span>General Tools</span>
                  <span>·</span>
                  <span>AEGIS Free Host</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const activeService = services.find((s) => s.id === selectedServiceId) || services[0] || null;
  const activeBot = bots.find((b) => b.id === selectedBotId) || bots[0] || null;

  const accountGroup: { id: AccountTab; label: string; icon: typeof Server }[] = [
    { id: 'overview', label: locale === 'ar' ? 'الملف الشخصي والنظرة العامة' : t.account.sidebar.overview, icon: UserCheck },
    { id: 'linked', label: locale === 'ar' ? 'الحسابات المرتبطة' : 'Linked Accounts', icon: Link2 },
    { id: 'memberships', label: locale === 'ar' ? 'العضويات والباقات' : 'Memberships', icon: Award },
    { id: 'security', label: locale === 'ar' ? 'الحماية والتحقق' : t.account.sidebar.security, icon: Shield },
  ];

  const cloudGroup: { id: AccountTab; label: string; icon: typeof Server; badge?: number }[] = [
    { id: 'services', label: t.account.sidebar.services, icon: Terminal },
    { id: 'bots', label: t.account.sidebar.bots, icon: Bot },
    { id: 'billing', label: t.account.sidebar.billing, icon: Wallet },
    {
      id: 'messages',
      label: locale === 'ar' ? 'الرسائل الخاصة' : 'Private Inbox',
      icon: Mail,
      badge: unreadMessagesCount > 0 ? unreadMessagesCount : undefined,
    },
    { id: 'tickets', label: t.account.sidebar.tickets, icon: LifeBuoy },
    ...(user.role === 'owner'
      ? [{ id: 'owner' as const, label: t.account.sidebar.owner, icon: Crown }]
      : []),
  ];

  const prefsGroup: { id: AccountTab; label: string; icon: typeof Server }[] = [
    { id: 'preferences', label: locale === 'ar' ? 'المظهر وإشعارات البريد' : 'Appearance & Email', icon: Sliders },
  ];

  return (
    <section className="mx-auto max-w-[1200px] px-6 py-8 space-y-6">
      {/* Frosty Winter Account Top Banner matching Mayor Account model */}
      <div className="frost-tile rounded-2xl px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {user.avatarUrl && (
            <img
              src={user.avatarUrl}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-cover border border-white/25 shrink-0"
            />
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-white">{user.name}</span>
              {user.role === 'owner' && (
                <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-300/40 text-[10px] font-bold text-amber-200 uppercase">
                  Owner
                </span>
              )}
            </div>
            <div className="text-xs font-mono text-[#b7d6f2]" dir="ltr">
              {user.discordId ? `Discord ID: ${user.discordId}` : user.email}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-end">
            <div className="text-[11px] text-[#fca5a5]">
              {locale === 'ar' ? 'الرصيد المتاح (AEGIS Credit)' : 'Available AEGIS Credit'}
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-white" dir="ltr">
              {user.balance.toFixed(2)} AGC
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-bold text-white" dir="ltr">
            AEGIS Account
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Grouped Sidebar matching Mayor Account screenshot */}
        <aside className="lg:col-span-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-5">
          <div className="space-y-1.5">
            <div className="px-3 text-[11px] font-bold text-[var(--text-muted)] uppercase">
              {locale === 'ar' ? 'الحساب' : 'Account'}
            </div>
            <nav className="space-y-1">
              {accountGroup.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                      tab === item.id
                        ? 'bg-[var(--brand-accent)] text-white font-semibold'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-1.5 pt-3 border-t border-[var(--border-hairline)]">
            <div className="px-3 text-[11px] font-bold text-[var(--text-muted)] uppercase">
              {locale === 'ar' ? 'الخدمات السحابية' : 'Cloud Services'}
            </div>
            <nav className="space-y-1">
              {cloudGroup.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                      tab === item.id
                        ? 'bg-[var(--brand-accent)] text-white font-semibold'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500 text-black text-[10px] font-bold font-mono tabular-nums shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-1.5 pt-3 border-t border-[var(--border-hairline)]">
            <div className="px-3 text-[11px] font-bold text-[var(--text-muted)] uppercase">
              {locale === 'ar' ? 'التفضيلات' : 'Preferences'}
            </div>
            <nav className="space-y-1">
              {prefsGroup.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                      tab === item.id
                        ? 'bg-[var(--brand-accent)] text-white font-semibold'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="pt-3 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>{t.account.sidebar.logout}</span>
            </button>
          </div>
        </aside>

        {/* Main Viewport */}
        <div className="lg:col-span-9 space-y-6">
          {statusNotice && (
            <div className="p-3 rounded-lg border border-[var(--brand-accent)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)]">
              {statusNotice}
            </div>
          )}

          {/* Overview Tab */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-1">
                  <div className="text-xs text-[var(--text-muted)]">
                    {locale === 'ar' ? 'رصيد المحفظة' : 'Wallet Balance'}
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]" dir="ltr">
                    {user.balance.toFixed(2)} AGC
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-1">
                  <div className="text-xs text-[var(--text-muted)]">
                    {locale === 'ar' ? 'الخوادم النشطة' : 'Active Servers'}
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                    {services.filter((s) => s.status === 'running').length} / {services.length}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-1">
                  <div className="text-xs text-[var(--text-muted)]">
                    {locale === 'ar' ? 'البوتات العاملة' : 'Active Bots'}
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                    {bots.filter((b) => b.status === 'running').length} / {bots.length}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-1">
                  <div className="text-xs text-[var(--text-muted)]">
                    {locale === 'ar' ? 'التذاكر المفتوحة' : 'Support Tickets'}
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                    {tickets.filter((tkt) => tkt.status !== 'closed').length}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {locale === 'ar' ? 'إجراءات سريعة' : 'Quick Cloud Actions'}
                </h2>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('host')}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{locale === 'ar' ? 'نشر خادم جديد' : 'Deploy New Server'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('free-host')}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer"
                  >
                    <span>{locale === 'ar' ? 'تشغيل استضافة مجانية' : 'Launch Free Host'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('maker')}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer"
                  >
                    <span>{locale === 'ar' ? 'صناعة بوت جديد' : 'Create Bot (Maker)'}</span>
                  </button>
                </div>
              </div>

              {/* Permanent Firebase Cloud Sync + Local JSON Backup Card */}
              <div className="rounded-xl border border-emerald-500/30 bg-[var(--bg-surface)] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Cloud className="w-4 h-4 text-emerald-400" />
                      <h3 className="text-sm font-bold text-[var(--text-primary)]">
                        {locale === 'ar'
                          ? 'الحفظ السحابي الدائم (Google Cloud Database)'
                          : 'Permanent Cloud Save & Sync (Firebase)'}
                      </h3>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      {firebaseUser
                        ? locale === 'ar'
                          ? `متصل بالحساب الدائم (${firebaseUser.email}) — تُحفظ البوتات والإعدادات تلقائياً وتُستعاد حتى لو أُغلق الموقع لساعات.${cloudLastSyncedAt ? ` آخر مزامنة: ${cloudLastSyncedAt}` : ''}`
                          : `Connected (${firebaseUser.email}) — bots & settings auto-sync and auto-restore across container restarts.${cloudLastSyncedAt ? ` Last sync: ${cloudLastSyncedAt}` : ''}`
                        : locale === 'ar'
                          ? 'اربط حسابك بـ Google لكي لا تضيع بوتاتك أو إعداداتك أبداً حتى بعد إغلاق الموقع لساعات.'
                          : 'Link Google once so your bots and settings stay saved permanently even after closing the site.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={cloudSyncing}
                      onClick={() => void handleManualCloudBackup()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      <Cloud className="w-3.5 h-3.5" />
                      <span>
                        {cloudSyncing
                          ? '...'
                          : firebaseUser
                            ? locale === 'ar'
                              ? 'حفظ بالسحابة الآن'
                              : 'Sync Now'
                            : locale === 'ar'
                              ? 'ربط Google للحفظ الدائم'
                              : 'Link Google Cloud'}
                      </span>
                    </button>
                    {firebaseUser && (
                      <button
                        type="button"
                        disabled={cloudSyncing}
                        onClick={() => void handleManualCloudRestore()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{locale === 'ar' ? 'استعادة من السحابة' : 'Restore Cloud'}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[var(--text-primary)]">
                      {locale === 'ar'
                        ? 'نسخة احتياطية يدوية (.json)'
                        : 'Manual File Backup (.json)'}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={exportingBackup}
                      onClick={() => void handleExportBackup()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {exportingBackup
                          ? '...'
                          : locale === 'ar'
                            ? 'تحميل نسخة احتياطية (.json)'
                            : 'Export Backup (.json)'}
                      </span>
                    </button>
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {importingBackup
                          ? '...'
                          : locale === 'ar'
                            ? 'استعادة نسخة احتياطية'
                            : 'Restore Backup'}
                      </span>
                      <input
                        type="file"
                        accept="application/json,.json"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          void handleImportBackupFile(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Services & Live Console Tab */}
          {tab === 'services' && (
            <div className="space-y-6">
              {loadingData && services.length === 0 ? (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-muted)]">
                  Loading...
                </div>
              ) : services.length === 0 ? (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 space-y-4 text-center">
                  <p className="text-sm text-[var(--text-muted)]">
                    {locale === 'ar'
                      ? 'لا توجد خوادم منشورة بعد في حسابك.'
                      : 'You have not deployed any servers yet.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('host')}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
                  >
                    {locale === 'ar' ? 'استعرض باقات الاستضافة' : 'Browse Hosting Plans'}
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {services.map((srv) => (
                      <div
                        key={srv.id}
                        onClick={() => setSelectedServiceId(srv.id)}
                        className={`rounded-xl border p-5 space-y-3 cursor-pointer transition-colors ${
                          activeService?.id === srv.id
                            ? 'border-[var(--brand-accent)] bg-[var(--bg-surface)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-[var(--text-primary)]">{srv.name}</div>
                            <div className="text-xs text-[var(--text-muted)] font-mono">
                              {srv.planName} · {srv.region.toUpperCase()}
                            </div>
                          </div>
                          <span
                            className={`text-xs font-semibold ${
                              srv.status === 'running' ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          >
                            {srv.status === 'running'
                              ? locale === 'ar'
                                ? 'يعمل'
                                : 'Running'
                              : locale === 'ar'
                                ? 'متوقف'
                                : 'Stopped'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[var(--text-muted)]">
                          <span dir="ltr">
                            {srv.ip}:{srv.port}
                          </span>
                          <span>
                            CPU {srv.cpuUsage}% · RAM {srv.ramUsageMb}MB
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {activeService && (
                    <HostingPanel
                      locale={locale}
                      service={activeService}
                      onServiceUpdated={(updated) =>
                        setServices((prev) =>
                          prev.map((s) => (s.id === updated.id ? updated : s))
                        )
                      }
                      onServiceDeleted={(deletedId) => {
                        setServices((prev) => prev.filter((s) => s.id !== deletedId));
                        if (selectedServiceId === deletedId) setSelectedServiceId(null);
                      }}
                      onNotice={showNotice}
                    />
                  )}
                </>
              )}
            </div>
          )}

          {/* My Bots (IRaQ Maker) Tab */}
          {tab === 'bots' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-emerald-500/30 bg-[var(--bg-surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-[var(--text-primary)]">
                  <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    {firebaseUser
                      ? locale === 'ar'
                        ? `الحفظ السحابي الدائم مفعل (${firebaseUser.email})${cloudLastSyncedAt ? ` · آخر مزامنة ${cloudLastSyncedAt}` : ''}`
                        : `Permanent Cloud Save active (${firebaseUser.email})${cloudLastSyncedAt ? ` · Synced ${cloudLastSyncedAt}` : ''}`
                      : locale === 'ar'
                        ? 'اربط Google مرة واحدة لحفظ بوتاتك وإعداداتك سحابياً بشكل دائم'
                        : 'Link Google once to save your bots and settings permanently in the cloud'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={cloudSyncing}
                    onClick={() => void handleManualCloudBackup()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    <span>
                      {cloudSyncing
                        ? '...'
                        : firebaseUser
                          ? locale === 'ar'
                            ? 'حفظ بالسحابة الآن'
                            : 'Sync Now'
                          : locale === 'ar'
                            ? 'ربط Google للحفظ الدائم'
                            : 'Link Google Save'}
                    </span>
                  </button>
                  {firebaseUser && (
                    <button
                      type="button"
                      disabled={cloudSyncing}
                      onClick={() => void handleManualCloudRestore()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{locale === 'ar' ? 'استعادة' : 'Restore'}</span>
                    </button>
                  )}
                </div>
              </div>
              {bots.length === 0 ? (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 space-y-4 text-center">
                  <p className="text-sm text-[var(--text-muted)]">
                    {locale === 'ar' ? 'لم تقم بإنشاء أي بوت بعد.' : 'No bots created yet.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('maker')}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
                  >
                    {locale === 'ar' ? 'انتقل إلى صانع البوتات' : 'Open AEGIS Bot Maker'}
                  </button>
                </div>
              ) : (
                <>
                  {user.role !== 'owner' && (
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--text-muted)]">
                        {locale === 'ar'
                          ? 'جميع البوتات مجانية للعضو بحد ثابت (3 بوتات فقط — بدون زيادة أو نقصان أو حذف). يُسمح لك بتعديل الأوامر والصورة والرابط والبادئة (!) لبوتك فقط.'
                          : 'All bots are free up to 3 fixed bots (no delete/decrease/exceed). You can edit commands, avatar image, website URL, and prefix (!) on your own bots.'}
                      </span>
                      <span className="font-mono font-bold text-[var(--brand-accent)]" dir="ltr">
                        {bots.length} / 3
                      </span>
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {bots.map((bot) => (
                      <div
                        key={bot.id}
                        onClick={() => setSelectedBotId(bot.id)}
                        className={`rounded-xl border p-5 space-y-2 cursor-pointer ${
                          activeBot?.id === bot.id
                            ? 'border-[var(--brand-accent)] bg-[var(--bg-surface)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[var(--text-primary)]">{bot.name}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[var(--bg-soft)] text-[var(--text-muted)]">
                              {bot.connectionMode === 'live' ? 'LIVE GATEWAY' : 'SANDBOX'}
                            </span>
                            <span
                              className={`text-xs font-semibold ${
                                bot.status === 'running' ? 'text-emerald-400' : 'text-amber-400'
                              }`}
                            >
                              {bot.status === 'running' ? 'Online' : 'Offline'}
                            </span>
                            {user.role === 'owner' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleDeleteBot(bot.id);
                                }}
                                title={locale === 'ar' ? 'حذف البوت نهائياً' : 'Delete Bot'}
                                className="p-1 text-red-400 hover:bg-red-500/15 rounded cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="text-xs text-[var(--text-muted)] font-mono" dir="ltr">
                          {bot.platform} · {bot.botUsername ? `@${bot.botUsername}` : `Prefix: ${bot.prefix}`} ·{' '}
                          {bot.guildsCount} servers · {bot.pingMs} ms
                        </div>
                      </div>
                    ))}
                  </div>

                  {activeBot && (
                    <BotWorkspacePanel
                      locale={locale}
                      bot={activeBot}
                      currentUser={user}
                      onUserChange={onUserChange}
                      onBotUpdated={(updated) =>
                        setBots((prev) => prev.map((b) => (b.id === updated.id ? updated : b)))
                      }
                      onBotDeleted={handleDeleteBot}
                      onRefresh={handleRefreshBots}
                      onNotice={showNotice}
                    />
                  )}
                </>
              )}
            </div>
          )}

          {/* Billing & AGC Wallet Top-Up Request Tab */}
          {tab === 'billing' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {locale === 'ar'
                        ? 'الرصيد المتاح بعملة AEGIS Credit (AGC)'
                        : 'Available AEGIS Credit Balance (AGC)'}
                    </div>
                    <div className="text-3xl font-bold font-mono tabular-nums text-[var(--text-primary)]" dir="ltr">
                      {user.balance.toFixed(2)} AGC
                    </div>
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">
                    {user.role === 'owner'
                      ? locale === 'ar'
                        ? 'وضع الأونر: يمكنك إضافة العملات لحسابك فوراً بالأسفل'
                        : 'Owner Mode: Add instant AGC credits to your account below'
                      : locale === 'ar'
                        ? 'الشحن يتم عبر تقديم طلب تحويل ويصل مباشرة إلى سيرفر الأونر'
                        : 'Submit a top-up request for Owner approval'}
                  </span>
                </div>

                {user.role === 'owner' && (
                  <div className="rounded-lg border border-[var(--brand-accent)]/35 bg-[var(--bg-soft)] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--text-primary)]">
                        {locale === 'ar'
                          ? 'شحن فوري لرصيد الأونر (AGC)'
                          : 'Owner Instant Self Credit Top-Up (AGC)'}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {[100, 500, 2000, 10000].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => void handleOwnerInstantTopUp(user.id, amt)}
                            className="px-2.5 py-1 text-[11px] font-mono font-semibold rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--brand-accent)] cursor-pointer"
                            dir="ltr"
                          >
                            +{amt} AGC
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={1}
                        max={1000000}
                        step="1"
                        value={topUpAmount}
                        onChange={(e) => setTopUpAmount(e.target.value)}
                        className="w-40 px-3 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                        dir="ltr"
                      />
                      <button
                        type="button"
                        onClick={() => void handleOwnerInstantTopUp(user.id, Number(topUpAmount))}
                        className="px-4 py-1.5 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer"
                      >
                        {locale === 'ar' ? 'إضافة لحسابي الآن' : 'Add to My Account'}
                      </button>
                    </div>
                  </div>
                )}

                <form
                  onSubmit={handleRequestTopUp}
                  className="space-y-3 pt-4 border-t border-[var(--border-hairline)]"
                >
                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    {locale === 'ar'
                      ? 'تقديم طلب شحن عملة AGC (يرسل مع يوزرك وآيديك ومنشنك للإدارة)'
                      : 'Request AGC Wallet Top-Up'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                        {locale === 'ar' ? 'المبلغ المطلوب (AGC)' : 'Amount (AGC)'}
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        max={100000}
                        step="1"
                        value={topUpAmount}
                        onChange={(e) => setTopUpAmount(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                        dir="ltr"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                        {locale === 'ar' ? 'طريقة الدفع' : 'Payment Method'}
                      </label>
                      <select
                        value={topUpMethod}
                        onChange={(e) => setTopUpMethod(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                      >
                        <option value="ZainCash">ZainCash</option>
                        <option value="QiCard">QiCard / MasterCard</option>
                        <option value="AsiaCell">AsiaCell Credit</option>
                        <option value="Visa">Visa / Mastercard</option>
                        <option value="USDT">USDT (TRC20)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                        {locale === 'ar' ? 'رقم الحوالة أو حساب المرسل' : 'Transfer Ref / Sender'}
                      </label>
                      <input
                        type="text"
                        required
                        value={topUpRef}
                        onChange={(e) => setTopUpRef(e.target.value)}
                        placeholder={locale === 'ar' ? 'مثال: رقم التحويل / كود الحوالة' : 'Reference or phone'}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={topUpDiscord}
                      onChange={(e) => setTopUpDiscord(e.target.value)}
                      placeholder={locale === 'ar' ? 'يوزر دسكورد للتواصل (اختياري)' : 'Discord username (optional)'}
                      className="px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                      dir="ltr"
                    />
                    <input
                      type="text"
                      value={topUpNotes}
                      onChange={(e) => setTopUpNotes(e.target.value)}
                      placeholder={locale === 'ar' ? 'ملاحظات أو تفاصيل إضافية...' : 'Extra transfer notes...'}
                      className="px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingTopUp}
                    className="inline-flex items-center justify-center gap-2 py-2.5 px-5 text-sm font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>
                      {submittingTopUp
                        ? '...'
                        : locale === 'ar'
                          ? 'إرسال طلب الشحن للإدارة'
                          : 'Submit AGC Top-Up Request'}
                    </span>
                  </button>
                </form>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
                <div className="px-6 py-4 border-b border-[var(--border-hairline)] text-sm font-bold text-[var(--text-primary)]">
                  {locale === 'ar' ? 'سجل المعاملات والفواتير (AGC)' : 'Transactions & Invoices (AGC)'}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
                        <th className="text-start px-6 py-3 font-medium">
                          {locale === 'ar' ? 'الوصف' : 'Description'}
                        </th>
                        <th className="text-start px-6 py-3 font-medium">
                          {locale === 'ar' ? 'الوسيلة' : 'Method'}
                        </th>
                        <th className="text-end px-6 py-3 font-medium">
                          {locale === 'ar' ? 'المبلغ (AGC)' : 'Amount (AGC)'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {transactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-[var(--bg-soft)]/50">
                          <td className="px-6 py-3 text-[var(--text-primary)]">
                            {locale === 'ar' ? tx.descriptionAr : tx.descriptionEn}
                          </td>
                          <td className="px-6 py-3 text-xs text-[var(--text-muted)]">{tx.method}</td>
                          <td
                            className={`px-6 py-3 text-end font-mono tabular-nums font-semibold ${
                              tx.amount >= 0 ? 'text-emerald-400' : 'text-[var(--text-primary)]'
                            }`}
                            dir="ltr"
                          >
                            {tx.amount >= 0
                              ? `+${tx.amount.toFixed(2)} AGC`
                              : `-${Math.abs(tx.amount).toFixed(2)} AGC`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Support Tickets & Direct Discord Requests Webhook Tab */}
          {tab === 'tickets' && (
            <div className="space-y-6">
              {!(
                (user.discordId && /^\d{15,22}$/.test(user.discordId)) ||
                user.googleEmail ||
                firebaseUser?.email
              ) && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-sm font-extrabold text-[var(--text-primary)]">
                      {locale === 'ar'
                        ? 'مطلوب تسجيل دخول حقيقي بدسكورد أو جوجل'
                        : 'Verified Discord or Google Account Required'}
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      {locale === 'ar'
                        ? 'لا يمكن تقديم شكوى أو بلاغ أو تذكرة دعم إلا بعد ربط حسابك بدسكورد أو جوجل حقيقي.'
                        : 'You must link a verified Discord or Google account before submitting complaints or tickets.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('linked')}
                    className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] cursor-pointer"
                  >
                    {locale === 'ar' ? 'ربط دسكورد / جوجل الآن' : 'Link Discord / Google'}
                  </button>
                </div>
              )}
              <form
                onSubmit={handleSubmitWebhookRequest}
                className="rounded-xl border border-[var(--brand-accent)]/40 bg-[var(--bg-surface)] p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                    <MessageSquarePlus className="w-4 h-4 text-[var(--brand-accent)]" />
                    <span>
                      {locale === 'ar'
                        ? 'تقديم طلب / اقتراح / مشكلة / استفسار (يصل فوراً لسيرفر الإدارة)'
                        : 'Submit Request, Suggestion, Issue, or Inquiry'}
                    </span>
                  </h2>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  {locale === 'ar'
                    ? 'عند الإرسال تصل رسالة منسقة وكاملة مباشرة إلى الدسكورد تتضمن اسمك، يوزرك، آيدي حسابك، منشنك، النوع، السبب، والتفاصيل.'
                    : 'Your submission sends a complete formatted embed with your name, Discord mention, ID, type, reason, and details.'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={reqKind}
                    onChange={(e) =>
                      setReqKind(e.target.value as 'suggestion' | 'problem' | 'inquiry' | 'custom')
                    }
                    className="px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  >
                    <option value="suggestion">{locale === 'ar' ? '💡 اقتراح تطوير' : 'Suggestion'}</option>
                    <option value="problem">{locale === 'ar' ? '🚨 مشكلة أو عطل' : 'Problem / Bug'}</option>
                    <option value="inquiry">{locale === 'ar' ? '❓ استفسار' : 'Inquiry'}</option>
                    <option value="custom">{locale === 'ar' ? '📩 طلب خاص / خدمة' : 'Custom Request'}</option>
                  </select>
                  <input
                    type="text"
                    value={reqDiscordUser}
                    onChange={(e) => setReqDiscordUser(e.target.value)}
                    placeholder={locale === 'ar' ? 'يوزرك في الدسكورد (اختياري)' : 'Your Discord username (optional)'}
                    className="px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                    dir="ltr"
                  />
                </div>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={reqReason}
                  onChange={(e) => setReqReason(e.target.value)}
                  placeholder={locale === 'ar' ? 'السبب / عنوان الطلب' : 'Reason / Subject'}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  value={reqDetails}
                  onChange={(e) => setReqDetails(e.target.value)}
                  placeholder={locale === 'ar' ? 'اشرح تفاصيل اقتراحك أو مشكلتك أو استفسارك كاملة...' : 'Full details...'}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  disabled={submittingRequest}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {submittingRequest
                      ? '...'
                      : locale === 'ar'
                        ? 'إرسال الطلب الآن'
                        : 'Send Request'}
                  </span>
                </button>
              </form>

              <form
                onSubmit={handleCreateTicket}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4"
              >
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {locale === 'ar' ? 'فتح تذكرة دعم فني داخلية' : 'Open Internal Support Ticket'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={ticketDept}
                    onChange={(e) => setTicketDept(e.target.value as 'technical' | 'billing' | 'maker')}
                    className="px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  >
                    <option value="technical">{locale === 'ar' ? 'الدعم الفني والخوادم' : 'Technical & Servers'}</option>
                    <option value="maker">{locale === 'ar' ? 'صانع البوتات' : 'AEGIS Bot Maker'}</option>
                    <option value="billing">{locale === 'ar' ? 'الفواتير والمدفوعات' : 'Billing & Wallet'}</option>
                  </select>
                  <select
                    value={ticketPriority}
                    onChange={(e) => setTicketPriority(e.target.value as 'normal' | 'high' | 'urgent')}
                    className="px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  >
                    <option value="normal">{locale === 'ar' ? 'أولوية عادية' : 'Normal Priority'}</option>
                    <option value="high">{locale === 'ar' ? 'أولوية عالية' : 'High Priority'}</option>
                    <option value="urgent">{locale === 'ar' ? 'طارئة' : 'Urgent'}</option>
                  </select>
                </div>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder={locale === 'ar' ? 'عنوان المشكلة أو الاستفسار' : 'Ticket subject'}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  placeholder={locale === 'ar' ? 'اشرح التفاصيل هنا...' : 'Describe your request...'}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer"
                >
                  {locale === 'ar' ? 'إرسال التذكرة' : 'Submit Ticket'}
                </button>
              </form>

              <div className="space-y-4">
                {tickets.map((tkt) => (
                  <div
                    key={tkt.id}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
                      <div>
                        <div className="text-sm font-bold text-[var(--text-primary)]">{tkt.subject}</div>
                        <div className="text-xs font-mono text-[var(--text-muted)]">
                          {tkt.id} · {tkt.department} · {tkt.priority}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-[var(--brand-accent)] uppercase">
                          {tkt.status}
                        </span>
                        {tkt.status !== 'closed' && (
                          <button
                            type="button"
                            onClick={() => handleReplyTicket(tkt.id, true)}
                            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            {locale === 'ar' ? 'إغلاق' : 'Close'}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      {tkt.messages.map((m) => (
                        <div
                          key={m.id}
                          className="p-3 rounded-lg bg-[var(--bg-soft)] text-xs space-y-1"
                        >
                          <div className="font-semibold text-[var(--text-primary)]">{m.senderName}</div>
                          <div className="text-[var(--text-muted)] leading-relaxed">{m.body}</div>
                        </div>
                      ))}
                    </div>

                    {tkt.status !== 'closed' && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={replyText[tkt.id] || ''}
                          onChange={(e) =>
                            setReplyText((prev) => ({ ...prev, [tkt.id]: e.target.value }))
                          }
                          placeholder={locale === 'ar' ? 'أضف رداً...' : 'Write a reply...'}
                          className="flex-1 px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                        />
                        <button
                          type="button"
                          onClick={() => handleReplyTicket(tkt.id)}
                          className="px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
                        >
                          {locale === 'ar' ? 'إرسال' : 'Reply'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Private Messages / Store Decisions Inbox Tab */}
          {tab === 'messages' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Mail className="w-5 h-5 text-[var(--brand-accent)]" />
                  <div>
                    <h2 className="text-base font-bold text-[var(--text-primary)]">
                      {locale === 'ar' ? 'الرسائل الخاصة وإشعارات المتجر' : 'Private Inbox & Store Notices'}
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      {locale === 'ar'
                        ? 'تصلك هنا فوراً قرارات الأونر على طلبات الشراء (القبول مع مفتاح التفعيل أو الرفض مع السبب) بالتزامن مع رسائل الدسكورد الخاصة.'
                        : 'Owner store purchase approvals, license keys, and rejection reasons arrive here along with Discord DMs.'}
                    </p>
                  </div>
                </div>
                {unreadMessagesCount > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      await api.markMessagesRead().catch(() => undefined);
                      setPrivateMessages((prev) => prev.map((m) => ({ ...m, read: true })));
                      setUnreadMessagesCount(0);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] cursor-pointer"
                  >
                    {locale === 'ar' ? 'تحديد الكل كمقروء' : 'Mark All Read'}
                  </button>
                )}
              </div>

              {privateMessages.length === 0 ? (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-muted)]">
                  {locale === 'ar' ? 'لا توجد رسائل خاصة حالياً.' : 'No private messages yet.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {privateMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`rounded-xl border p-5 space-y-3 ${
                        msg.kind === 'store_approved'
                          ? 'border-emerald-500/35 bg-[var(--bg-surface)]'
                          : msg.kind === 'store_rejected'
                            ? 'border-red-500/35 bg-[var(--bg-surface)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-[var(--text-primary)]">
                              {locale === 'ar' ? msg.titleAr : msg.titleEn}
                            </span>
                            {!msg.read && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--brand-accent)] text-white text-[10px] font-bold">
                                {locale === 'ar' ? 'جديد' : 'NEW'}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-[var(--text-muted)]" dir="ltr">
                            {new Date(msg.createdAt).toLocaleString()}
                            {msg.discordDmSent ? ' · Discord DM ✓' : ''}
                          </div>
                        </div>

                        {!msg.read && (
                          <button
                            type="button"
                            onClick={async () => {
                              const r = await api.markMessagesRead(msg.id).catch(() => null);
                              setPrivateMessages((prev) =>
                                prev.map((x) => (x.id === msg.id ? { ...x, read: true } : x))
                              );
                              if (r) setUnreadMessagesCount(r.unreadCount);
                            }}
                            className="text-xs text-[var(--brand-accent)] font-semibold cursor-pointer"
                          >
                            {locale === 'ar' ? 'تحديد كمقروء' : 'Mark Read'}
                          </button>
                        )}
                      </div>

                      <div className="text-xs text-[var(--text-primary)] whitespace-pre-line leading-relaxed">
                        {locale === 'ar' ? msg.bodyAr : msg.bodyEn}
                      </div>

                      {msg.licenseKey && (
                        <div
                          className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2 text-xs font-mono text-emerald-300"
                          dir="ltr"
                        >
                          <span className="truncate">{msg.licenseKey}</span>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(msg.licenseKey!);
                              showNotice(
                                locale === 'ar' ? 'تم نسخ مفتاح الترخيص.' : 'License key copied.'
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 cursor-pointer shrink-0"
                          >
                            <Copy className="w-3 h-3" />
                            <span>{locale === 'ar' ? 'نسخ' : 'Copy'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Linked Accounts Tab */}
          {tab === 'linked' && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {locale === 'ar' ? 'الحسابات المرتبطة' : 'Linked External Identities'}
              </h2>
              <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-bold text-[var(--text-primary)]">Discord OAuth2</div>
                  <div className="text-xs font-mono text-[var(--text-muted)]" dir="ltr">
                    {user.discordId ? `Connected ID: ${user.discordId}` : 'Not linked yet'}
                  </div>
                </div>
                {user.discordId ? (
                  <span className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold text-emerald-400">
                    {locale === 'ar' ? 'مرتبط وموثّق' : 'Verified'}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleDiscordLogin}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#5865F2] rounded-lg cursor-pointer"
                  >
                    {locale === 'ar' ? 'ربط حساب Discord' : 'Link Discord'}
                  </button>
                )}
              </div>

              <div className="p-4 rounded-xl border border-emerald-500/30 bg-[var(--bg-soft)] flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    Google Cloud Database (Firebase)
                  </div>
                  <div className="text-xs font-mono text-[var(--text-muted)]" dir="ltr">
                    {firebaseUser?.email || user.googleEmail
                      ? `Connected: ${firebaseUser?.email || user.googleEmail}`
                      : locale === 'ar'
                        ? 'اربط Google لتوحيد حسابك وحفظ البوتات للأبد'
                        : 'Link Google to unify identity & keep bots backed up permanently'}
                  </div>
                </div>
                {firebaseUser ? (
                  <button
                    type="button"
                    disabled={cloudSyncing}
                    onClick={() => void handleManualCloudBackup()}
                    className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    {cloudSyncing ? '...' : locale === 'ar' ? 'مزامنة الآن ✓' : 'Synced ✓'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={cloudSyncing}
                    onClick={() => void handleManualCloudBackup()}
                    className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    {cloudSyncing ? '...' : locale === 'ar' ? 'ربط وحفظ بحساب Google' : 'Link Google Cloud'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Memberships Tab */}
          {tab === 'memberships' && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {locale === 'ar' ? 'العضويات والحصص السحابية' : 'Memberships & Quotas'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-1.5">
                  <div className="text-xs text-[var(--text-muted)]">
                    {locale === 'ar' ? 'فئة الحساب' : 'Account Tier'}
                  </div>
                  <div className="text-lg font-bold text-[var(--text-primary)]">
                    {user.role === 'owner'
                      ? locale === 'ar'
                        ? 'ايجيس Owner (صلاحيات كاملة)'
                        : 'ايجيس Owner (Full Root)'
                      : locale === 'ar'
                        ? 'عضو قياسي (AEGIS Standard)'
                        : 'AEGIS Standard Member'}
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-1.5">
                  <div className="text-xs text-[var(--text-muted)]">
                    {locale === 'ar' ? 'حصة الاستضافة المجانية' : 'Free Host Quota'}
                  </div>
                  <div className="text-lg font-bold font-mono text-[var(--text-primary)]">
                    {services.filter((s) => s.isFree).length} / {user.role === 'owner' ? 'Unlimited' : '6 Nodes'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Preferences Tab (Theme & Email Notifications) */}
          {tab === 'preferences' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {locale === 'ar' ? 'المظهر واللغة' : 'Appearance & Language'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] flex items-center justify-between text-start cursor-pointer hover:border-[var(--brand-accent)]"
                  >
                    <div>
                      <div className="text-sm font-bold text-[var(--text-primary)]">
                        {locale === 'ar' ? 'سمة المنصة' : 'Platform Theme'}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {theme === 'dark'
                          ? locale === 'ar'
                            ? 'الوضع الشتوي الداكن (نشط)'
                            : 'Dark Winter (Active)'
                          : locale === 'ar'
                            ? 'الوضع النهاري الفاتح (نشط)'
                            : 'Light Mode (Active)'}
                      </div>
                    </div>
                    {theme === 'dark' ? <Moon className="w-5 h-5 text-[#7cc4fa]" /> : <Sun className="w-5 h-5 text-amber-500" />}
                  </button>

                  <button
                    type="button"
                    onClick={onToggleLocale}
                    className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] flex items-center justify-between text-start cursor-pointer hover:border-[var(--brand-accent)]"
                  >
                    <div>
                      <div className="text-sm font-bold text-[var(--text-primary)]">
                        {locale === 'ar' ? 'لغة الواجهة' : 'Interface Language'}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {locale === 'ar' ? 'العربية (RTL)' : 'English (LTR)'}
                      </div>
                    </div>
                    <Globe className="w-5 h-5 text-[var(--brand-accent)]" />
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[var(--brand-accent)]" />
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    {locale === 'ar' ? 'إشعارات البريد الإلكتروني' : 'Email Notifications'}
                  </h2>
                </div>
                <div className="space-y-3">
                  {(
                    [
                      {
                        key: 'securityAlerts' as const,
                        labelAr: 'تنبيهات الأمان وتسجيل الدخول والتحقق بخطوتين',
                        labelEn: 'Security alerts, sign-ins, and 2FA changes',
                      },
                      {
                        key: 'billingInvoices' as const,
                        labelAr: 'فواتير المحفظة وعمليات الشحن والمشتريات',
                        labelEn: 'Wallet top-ups, invoices, and store receipts',
                      },
                      {
                        key: 'serviceUpdates' as const,
                        labelAr: 'تحديثات الخوادم المجانية وإشعارات البوتات',
                        labelEn: 'Free host renewal reminders and bot status reports',
                      },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between gap-4 p-3.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] cursor-pointer"
                    >
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        {locale === 'ar' ? item.labelAr : item.labelEn}
                      </span>
                      <input
                        type="checkbox"
                        checked={notifPrefs[item.key]}
                        onChange={(e) =>
                          handleSaveNotificationPrefs({
                            ...notifPrefs,
                            [item.key]: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-[var(--brand-accent)]"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Profile & Security Tab */}
          {tab === 'security' && (
            <form
              onSubmit={handleSaveProfile}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5"
            >
              <div className="frost-tile rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-white">
                    {locale === 'ar' ? 'الحماية · التحقق بخطوتين (2FA)' : 'Security · Two-Factor Guard'}
                  </div>
                  <div className="text-xs text-[#b7d6f2]">
                    {twoFa
                      ? locale === 'ar'
                        ? 'مفعّل — حسابك محمي بالتحقق الإضافي'
                        : 'Enabled — extra verification active'
                      : locale === 'ar'
                        ? 'غير مفعّل — يُنصح بتفعيل التحقق بخطوتين'
                        : 'Inactive — recommended to enable 2FA'}
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/15 border border-white/25 text-xs font-semibold text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={twoFa}
                    onChange={(e) => setTwoFa(e.target.checked)}
                    className="w-4 h-4 accent-[#7cc4fa]"
                  />
                  <span>{locale === 'ar' ? 'التحقق بخطوتين' : 'Enable 2FA'}</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-[var(--text-muted)]">{t.account.nameLabel}</label>
                  <input
                    type="text"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-[var(--text-muted)]">{t.host.regionLabel}</label>
                  <select
                    value={profileRegion}
                    onChange={(e) => setProfileRegion(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  >
                    {REGIONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {locale === 'ar' ? r.nameAr : r.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--border-hairline)]">
                <div className="space-y-1.5">
                  <label className="text-xs text-[var(--text-muted)]">
                    {locale === 'ar' ? 'كلمة المرور الحالية (اختياري)' : 'Current Password (optional)'}
                  </label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                    dir="ltr"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-[var(--text-muted)]">
                    {locale === 'ar' ? 'كلمة المرور الجديدة' : 'New Password'}
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                    dir="ltr"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer"
              >
                {locale === 'ar' ? 'حفظ التغييرات' : 'Save Changes'}
              </button>
            </form>
          )}

          {/* Cultured Executive Owner Control Panel Tab */}
          {tab === 'owner' && user.role === 'owner' && ownerData && (
            <OwnerDashboard
              locale={locale}
              currentUser={user}
              ownerData={ownerData}
              ownerBalanceDrafts={ownerBalanceDrafts}
              setOwnerBalanceDrafts={setOwnerBalanceDrafts}
              ownerTicketReplies={ownerTicketReplies}
              setOwnerTicketReplies={setOwnerTicketReplies}
              inspectedUser={inspectedUser}
              setInspectedUser={setInspectedUser}
              inspectLoadingId={inspectLoadingId}
              banReasonDraft={banReasonDraft}
              setBanReasonDraft={setBanReasonDraft}
              banGuildIdDraft={banGuildIdDraft}
              setBanGuildIdDraft={setBanGuildIdDraft}
              banIpAlso={banIpAlso}
              setBanIpAlso={setBanIpAlso}
              banDiscordAlso={banDiscordAlso}
              setBanDiscordAlso={setBanDiscordAlso}
              banningUserId={banningUserId}
              onInspectUser={(id) => void handleInspectUser(id)}
              onOwnerUpdateUser={(id, p) => void handleOwnerUpdateUser(id, p)}
              onOwnerTopUp={handleOwnerInstantTopUp}
              onOwnerBanUser={(id) => void handleOwnerBanUser(id)}
              onOwnerUnbanUser={(id) => void handleOwnerUnbanUser(id)}
              onOwnerBanIp={handleOwnerBanIp}
              onOwnerUnbanIp={handleOwnerUnbanIp}
              onOwnerApproveStoreRequest={handleOwnerApproveStoreRequest}
              onOwnerRejectStoreRequest={handleOwnerRejectStoreRequest}
              onOwnerReplyTicket={(id, close) => void handleOwnerReplyTicket(id, close)}
              onOwnerDeleteAnyBot={(id) => void handleOwnerDeleteAnyBot(id)}
              onBotCreated={(created) => {
                setBots((prev) => [created, ...prev]);
                setOwnerData((prev) =>
                  prev ? { ...prev, bots: [created, ...prev.bots] } : prev
                );
                notifyWorkspaceMutated();
              }}
              onBotUpdated={(updated) => {
                setBots((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
                setOwnerData((prev) =>
                  prev
                    ? { ...prev, bots: prev.bots.map((b) => (b.id === updated.id ? updated : b)) }
                    : prev
                );
                notifyWorkspaceMutated();
              }}
              onNotice={showNotice}
            />
          )}
        </div>
      </div>
    </section>
  );
}
