import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { getRedirectResult, onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { DiscordSDK } from '@discord/embedded-app-sdk';
import {
  Check,
  Clapperboard,
  ExternalLink,
  Film,
  MessageSquarePlus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldAlert,
  SkipForward,
  Square,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Locale, MovieItem, NavSection, PublicUser, ThemeMode, ToolTab } from './types/cloud';
import { COPY, isRtlLocale } from './data/i18n';
import { api, setMemoryToken } from './lib/api';
import { auth } from './lib/firebase';
import {
  addLocalDeletedBotTombstones,
  addLocalDeletedTokenTombstones,
  ensureCloudUserProfile,
  getLocalDeletedBotTombstones,
  getLocalDeletedTokenTombstones,
  loadCloudBackupFromFirestore,
  syncWorkspaceToFirestore,
  WORKSPACE_MUTATED_EVENT,
} from './lib/cloudSync';
import {
  flushWorkspaceKeepalive,
  hydrateResumeFromServer,
  patchResumeState,
  readResumeState,
  syncResumeToServer,
  type ResumableAccountTab,
  type ResumeState,
} from './lib/resume';
import { Navbar } from './components/Navbar';
import { SnowOverlay } from './components/SnowOverlay';
import { HomeView } from './components/HomeView';

const HostView = lazy(() => import('./components/HostView').then((m) => ({ default: m.HostView })));
const MakerView = lazy(() => import('./components/MakerView').then((m) => ({ default: m.MakerView })));
const ToolsView = lazy(() => import('./components/ToolsView').then((m) => ({ default: m.ToolsView })));
const DesignStudioView = lazy(() => import('./components/DesignStudioView').then((m) => ({ default: m.DesignStudioView })));
const DatabaseView = lazy(() => import('./components/DatabaseView').then((m) => ({ default: m.DatabaseView })));
const StoreView = lazy(() => import('./components/StoreView').then((m) => ({ default: m.StoreView })));
const XView = lazy(() => import('./components/XView').then((m) => ({ default: m.XView })));
const CvView = lazy(() => import('./components/CvView').then((m) => ({ default: m.CvView })));
const AccountView = lazy(() => import('./components/AccountView').then((m) => ({ default: m.AccountView })));

export default function App() {
  const [locale, setLocale] = useState<Locale>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('iraq_cloud_locale') : null;
    if (saved === 'en' || saved === 'ar' || saved === 'ku' || saved === 'tr' || saved === 'fr') return saved;
    return 'ar';
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('iraq_cloud_theme') : null;
    return saved === 'light' ? 'light' : 'dark';
  });

  const [section, setSection] = useState<NavSection>('home');
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [initialOAuthError, setInitialOAuthError] = useState<string | null>(null);
  const [resumeState, setResumeState] = useState<ResumeState | null>(() => readResumeState());
  const [requestedToolsTab, setRequestedToolsTab] = useState<ToolTab | undefined>(undefined);
  const [requestedAccountTab, setRequestedAccountTab] = useState<ResumableAccountTab | undefined>(
    undefined
  );
  const [savingWork, setSavingWork] = useState(false);
  const [savedWorkToast, setSavedWorkToast] = useState(false);
  const restoredInitialRouteRef = useRef(false);

  // Quick Request / Suggestion / Problem / Inquiry modal (works for guests & logged-in users)
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [reqKind, setReqKind] = useState<'suggestion' | 'problem' | 'inquiry' | 'custom'>('suggestion');
  const [reqReason, setReqReason] = useState('');
  const [reqDetails, setReqDetails] = useState('');
  const [reqName, setReqName] = useState('');
  const [reqDiscordUser, setReqDiscordUser] = useState('');
  const [reqDiscordId, setReqDiscordId] = useState('');
  const [reqSending, setReqSending] = useState(false);
  const [reqFeedback, setReqFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [disabledAccountNotice, setDisabledAccountNotice] = useState<{
    message: string;
    reason?: string;
  } | null>(null);
  const [cinemaBotId, setCinemaBotId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const c = new URLSearchParams(window.location.search).get('cinema');
    return c ? c.trim() : null;
  });
  const [discordFrameId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const f = new URLSearchParams(window.location.search).get('frame_id');
    return f ? f.trim() : null;
  });
  const [discordGuildId, setDiscordGuildId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const g = new URLSearchParams(window.location.search).get('guild_id');
    return g ? g.trim() : null;
  });
  const [discordChannelId, setDiscordChannelId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const ch = new URLSearchParams(window.location.search).get('channel_id');
    return ch ? ch.trim() : null;
  });
  const isDiscordActivity = Boolean(
    discordFrameId || (typeof window !== 'undefined' && window.location.hostname.endsWith('.discordsays.com'))
  );
  const isCinemaView = Boolean(cinemaBotId || isDiscordActivity);
  const [cinemaData, setCinemaData] = useState<{
    botId: string;
    clientId?: string;
    botName: string;
    avatarUrl?: string;
    nowPlaying: MovieItem | null;
    isPlaying: boolean;
    isPaused: boolean;
    volume: number;
    queue: MovieItem[];
    guildId?: string;
    voiceChannelId?: string;
    activityInviteUrl?: string;
    activityMode?: 'custom_site' | 'youtube_fallback';
  } | null>(null);
  const [cinemaLoading, setCinemaLoading] = useState(false);
  const [cinemaVideoFallbackProxy, setCinemaVideoFallbackProxy] = useState(false);
  const [cinemaVideoBuffering, setCinemaVideoBuffering] = useState(false);
  const [cinemaMuted, setCinemaMuted] = useState(false);
  const [cinemaSearchQuery, setCinemaSearchQuery] = useState('');
  const [cinemaSearchResults, setCinemaSearchResults] = useState<MovieItem[]>([]);
  const [cinemaSearching, setCinemaSearching] = useState(false);
  const [cinemaControlling, setCinemaControlling] = useState(false);
  const [discordSdkReady, setDiscordSdkReady] = useState(false);
  const discordSdkClientInitRef = useRef<string | null>(null);
  const cinemaVideoRef = useRef<HTMLVideoElement | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseAuthReady, setFirebaseAuthReady] = useState(false);
  const [cloudSyncRevision, setCloudSyncRevision] = useState(0);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const autoCloudRestoredUidRef = useRef<string | null>(null);

  useEffect(() => {
    setCinemaVideoFallbackProxy(false);
    setCinemaVideoBuffering(Boolean(cinemaData?.nowPlaying?.streamUrl));
  }, [cinemaData?.nowPlaying?.streamUrl]);

  useEffect(() => {
    if (!isDiscordActivity) return;
    const params = new URLSearchParams(window.location.search);
    const paramAppId = (params.get('application_id') || params.get('client_id') || '').trim();
    const hostAppId = window.location.hostname.endsWith('.discordsays.com')
      ? window.location.hostname.split('.')[0]
      : '';
    const clientId =
      (/^\d{15,22}$/.test(paramAppId) && paramAppId) ||
      (/^\d{15,22}$/.test(hostAppId) && hostAppId) ||
      (cinemaData?.clientId || '').trim();

    if (!/^\d{15,22}$/.test(clientId)) return;
    if (discordSdkClientInitRef.current === clientId) return;
    discordSdkClientInitRef.current = clientId;
    let cancelled = false;
    try {
      const sdk = new DiscordSDK(clientId);
      sdk
        .ready()
        .then(() => {
          if (cancelled) return;
          setDiscordSdkReady(true);
          if (sdk.guildId) setDiscordGuildId(sdk.guildId);
          if (sdk.channelId) setDiscordChannelId(sdk.channelId);
        })
        .catch(() => {
          // Safe ignore outside native Discord Activity client
        });
    } catch {
      // Safe ignore if DiscordSDK constructor lacks frame_id context
    }
    return () => {
      cancelled = true;
    };
  }, [isDiscordActivity, cinemaData?.clientId]);

  useEffect(() => {
    const vid = cinemaVideoRef.current;
    if (!vid || !cinemaData?.nowPlaying) return;
    vid.volume = Math.min(1, Math.max(0, (cinemaData.volume ?? 100) / 100));
    vid.muted = cinemaMuted;
    if (cinemaData.isPaused && !vid.paused) {
      vid.pause();
    } else if (!cinemaData.isPaused && vid.paused) {
      void vid.play().catch(() => {
        // Browsers/Discord WebViews may require muted autoplay before user click
        if (!vid.muted) {
          vid.muted = true;
          setCinemaMuted(true);
          void vid.play().catch(() => undefined);
        }
      });
    }
  }, [cinemaData?.nowPlaying?.id, cinemaData?.isPaused, cinemaData?.volume, cinemaMuted]);

  useEffect(() => {
    if (!isCinemaView) return;
    let active = true;
    let firstFetch = true;
    const fetchCinema = () => {
      if (firstFetch) setCinemaLoading(true);
      api
        .resolveCinemaState({
          botId: cinemaBotId || undefined,
          guildId: discordGuildId || undefined,
          channelId: discordChannelId || undefined,
        })
        .then((res) => {
          if (active) setCinemaData(res);
        })
        .catch(() => {
          if (active && firstFetch) setCinemaData(null);
        })
        .finally(() => {
          firstFetch = false;
          if (active) setCinemaLoading(false);
        });
    };
    fetchCinema();
    const timer = window.setInterval(fetchCinema, 2500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isCinemaView, cinemaBotId, discordGuildId, discordChannelId]);

  useEffect(() => {
    if (!isCinemaView) return;
    let active = true;
    setCinemaSearching(true);
    api
      .searchCinemaMovies('batman')
      .then((res) => {
        if (active) setCinemaSearchResults(res.movies || []);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setCinemaSearching(false);
      });
    return () => {
      active = false;
    };
  }, [isCinemaView]);

  const handleCinemaSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? cinemaSearchQuery).trim() || 'batman';
    setCinemaSearching(true);
    try {
      const res = await api.searchCinemaMovies(q);
      setCinemaSearchResults(res.movies || []);
    } catch {
      // ignore transient error
    } finally {
      setCinemaSearching(false);
    }
  };

  const handleCinemaControl = async (
    action: 'play' | 'queue' | 'pause' | 'resume' | 'skip' | 'stop' | 'volume',
    extra?: { movie?: MovieItem; volume?: number }
  ) => {
    const targetBotId = cinemaData?.botId || cinemaBotId;
    if (!targetBotId) return;
    setCinemaControlling(true);
    try {
      const updated = await api.controlCinemaRoom({
        botId: targetBotId,
        guildId: discordGuildId || cinemaData?.guildId || undefined,
        action,
        movie: extra?.movie,
        volume: extra?.volume,
        requestedBy: user?.name || 'VC Viewer',
      });
      setCinemaData(updated);
    } catch {
      // ignore error
    } finally {
      setCinemaControlling(false);
    }
  };

  useEffect(() => {
    if (isDiscordActivity) return;
    void api.recordVisit(`/${section}`).catch(() => {});
  }, [section, isDiscordActivity]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = isRtlLocale(locale) ? 'rtl' : 'ltr';
    localStorage.setItem('iraq_cloud_locale', locale);
  }, [locale]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('iraq_cloud_theme', theme);
  }, [theme]);

  const applyAuthenticatedUser = useCallback((nextUser: PublicUser | null, allowAutoRestore = false) => {
    setUser(nextUser);
    if (nextUser) {
      setDisabledAccountNotice(null);
      const hydrated = hydrateResumeFromServer(nextUser.lastWorkspaceState, nextUser.id);
      if (hydrated) {
        setResumeState(hydrated);
        if (allowAutoRestore && !restoredInitialRouteRef.current && hydrated.section !== 'home') {
          restoredInitialRouteRef.current = true;
          if (hydrated.toolsTab) setRequestedToolsTab(hydrated.toolsTab);
          if (hydrated.accountTab) setRequestedAccountTab(hydrated.accountTab);
          setSection(hydrated.section);
        }
      }
    }
  }, []);

  const openSupportForDisabled = useCallback(
    (reasonHint?: string) => {
      setDisabledAccountNotice(null);
      setReqFeedback(null);
      setReqKind('problem');
      setReqReason(
        locale === 'ar'
          ? 'حسابي معطل — طلب مراجعة وفك الحظر'
          : 'Account Disabled — Support & Appeal Request'
      );
      if (reasonHint && !reqDetails) {
        setReqDetails(
          locale === 'ar'
            ? `سبب التعطيل الظاهر: ${reasonHint}\nأرجو مراجعة حسابي والتواصل معي.`
            : `Displayed reason: ${reasonHint}\nPlease review my account status.`
        );
      }
      setRequestModalOpen(true);
    },
    [locale, reqDetails]
  );

  useEffect(() => {
    const onDisabled = (ev: Event) => {
      const detail = (ev as CustomEvent<{ message?: string; reason?: string }>).detail || {};
      setUser(null);
      setDisabledAccountNotice({
        message: detail.message || 'حسابك معطل، توجه للدعم',
        reason: detail.reason || '',
      });
    };
    const onOpenSupport = (ev: Event) => {
      const detail = (ev as CustomEvent<{ reason?: string; subject?: string }>).detail || {};
      setDisabledAccountNotice(null);
      setReqFeedback(null);
      setReqKind('problem');
      setReqReason(
        detail.subject ||
          (locale === 'ar'
            ? 'حسابي معطل — التواصل مع الدعم'
            : 'Account Disabled — Contact Support')
      );
      if (detail.reason) {
        setReqDetails(
          locale === 'ar'
            ? `التفاصيل: ${detail.reason}\nأرجو المساعدة ومراجعة الحساب.`
            : `Details: ${detail.reason}\nPlease review my account.`
        );
      }
      setRequestModalOpen(true);
    };
    window.addEventListener('aegis-account-disabled', onDisabled);
    window.addEventListener('aegis-open-support', onOpenSupport);
    return () => {
      window.removeEventListener('aegis-account-disabled', onDisabled);
      window.removeEventListener('aegis-open-support', onOpenSupport);
    };
  }, [locale]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setFirebaseAuthReady(true);
    });
    if (!isDiscordActivity) {
      void getRedirectResult(auth)
        .then(async (cred) => {
          if (!cred?.user) return;
          const idToken = await cred.user.getIdToken();
          const restored = await api.firebaseRestore(idToken);
          setMemoryToken(restored.sessionToken);
          applyAuthenticatedUser(restored.user, true);
        })
        .catch(() => undefined);
    }
    return () => unsub();
  }, [applyAuthenticatedUser, isDiscordActivity]);

  useEffect(() => {
    if (isDiscordActivity) {
      setAuthChecked(true);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const oauthTicket = params.get('oauth_ticket');
    const oauthError = params.get('oauth_error');

    if (oauthTicket || oauthError) {
      restoredInitialRouteRef.current = true;
      params.delete('oauth_ticket');
      params.delete('oauth_error');
      const cleanedSearch = params.toString();
      const nextUrl = `${window.location.pathname}${cleanedSearch ? `?${cleanedSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
      setSection('account');
    }

    if (oauthError) {
      setInitialOAuthError(oauthError);
    }

    if (oauthTicket) {
      api
        .exchangeDiscordTicket(oauthTicket)
        .then((res) => {
          setMemoryToken(res.sessionToken);
          applyAuthenticatedUser(res.user, false);
          setInitialOAuthError(null);
        })
        .catch((err) => {
          applyAuthenticatedUser(null);
          setInitialOAuthError(err instanceof Error ? err.message : 'Failed to complete Discord login.');
        })
        .finally(() => setAuthChecked(true));
      return;
    }

    api
      .me()
      .then((res) => {
        if (res.sessionToken) setMemoryToken(res.sessionToken);
        applyAuthenticatedUser(res.user, true);
      })
      .catch(() => applyAuthenticatedUser(null))
      .finally(() => setAuthChecked(true));
  }, [applyAuthenticatedUser, isDiscordActivity]);

  // Auto-restore IRaQ Cloud session & saved bots from Firebase Cloud if ephemeral container reset after idle
  useEffect(() => {
    if (isDiscordActivity || !authChecked || !firebaseAuthReady) return;
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    if (autoCloudRestoredUidRef.current === firebaseUser.uid) return;
    autoCloudRestoredUidRef.current = firebaseUser.uid;

    let active = true;
    (async () => {
      try {
        setCloudSyncError(null);
        let currentUser = user;
        if (!currentUser) {
          const idToken = await firebaseUser.getIdToken();
          const restored = await api.firebaseRestore(idToken);
          if (!active) return;
          setMemoryToken(restored.sessionToken);
          currentUser = restored.user;
          applyAuthenticatedUser(restored.user, true);
        }

        await ensureCloudUserProfile(
          firebaseUser,
          section !== 'home' ? section : undefined,
          resumeState?.labelAr
        );

        const backupRes = await api.exportBackup().catch(() => null);
        const botListRes = backupRes
          ? { bots: backupRes.bots || [], deletedBotIds: backupRes.deletedBotIds || [] }
          : await api.listBots().catch(() => ({ bots: [], deletedBotIds: [] as string[] }));
        const srvListRes = backupRes
          ? { services: backupRes.services || [] }
          : await api.listServices().catch(() => ({ services: [] }));
        if (!active) return;

        const serverDeleted = Array.isArray(botListRes.deletedBotIds) ? botListRes.deletedBotIds : [];
        if (serverDeleted.length > 0) {
          addLocalDeletedBotTombstones(firebaseUser.uid, serverDeleted);
        }
        const combinedDeleted = new Set(getLocalDeletedBotTombstones(firebaseUser.uid));
        serverDeleted.forEach((id) => combinedDeleted.add(id));

        const serverDeletedTokens = Array.isArray(backupRes?.deletedTokenIds) ? backupRes!.deletedTokenIds : [];
        if (serverDeletedTokens.length > 0) {
          addLocalDeletedTokenTombstones(firebaseUser.uid, serverDeletedTokens);
        }
        const combinedDeletedTokens = new Set(getLocalDeletedTokenTombstones(firebaseUser.uid));
        serverDeletedTokens.forEach((id) => combinedDeletedTokens.add(id));

        const cloudBackup = await loadCloudBackupFromFirestore(
          firebaseUser,
          combinedDeleted,
          combinedDeletedTokens
        );
        if (!active) return;

        const existingBotIds = new Set(botListRes.bots.map((b) => b.id));
        const missingBots = cloudBackup.bots.filter(
          (cb) => !existingBotIds.has(cb.id) && !combinedDeleted.has(cb.id)
        );
        const serverTokIds = new Set((backupRes?.savedTokensMeta || []).map((t) => t.id));
        const serverTokDiscordKeys = new Set(
          (backupRes?.savedTokensMeta || []).map((t) => `${t.tokenType}:${t.discordId}`)
        );
        const hasMissingCloudTokens = cloudBackup.encryptedTokensVault.some(
          (ct) =>
            !combinedDeletedTokens.has(ct.id) &&
            !serverTokIds.has(ct.id) &&
            !(ct.discordId && serverTokDiscordKeys.has(`${ct.tokenType}:${ct.discordId}`))
        );
        const hasBotMissingTokenOnServer = botListRes.bots.some(
          (b) =>
            b.platform === 'discord' &&
            b.connectionMode !== 'live' &&
            Boolean(cloudBackup.botEncryptedTokens[b.id])
        );

        if (missingBots.length > 0 || hasMissingCloudTokens || hasBotMissingTokenOnServer) {
          const imported = await api.importBackup({
            bots: missingBots,
            botEncryptedTokens: cloudBackup.botEncryptedTokens,
            encryptedTokensVault: cloudBackup.encryptedTokensVault,
          });
          if (Array.isArray(imported.deletedBotIds) && imported.deletedBotIds.length > 0) {
            addLocalDeletedBotTombstones(firebaseUser.uid, imported.deletedBotIds);
          }
          if (Array.isArray(imported.deletedTokenIds) && imported.deletedTokenIds.length > 0) {
            addLocalDeletedTokenTombstones(firebaseUser.uid, imported.deletedTokenIds);
          }
          if (active) setCloudSyncRevision((r) => r + 1);
        }

        const serverVault = backupRes?.encryptedTokensVault || [];
        const serverBotEnc = backupRes?.botEncryptedTokens || {};
        if (botListRes.bots.length > 0 || srvListRes.services.length > 0 || serverVault.length > 0) {
          const cloudIds = new Set((cloudBackup?.bots || []).map((b) => b.id));
          const cloudTokIds = new Set((cloudBackup?.encryptedTokensVault || []).map((t) => t.id));
          const hasUnsavedServerBots = botListRes.bots.some((b) => !cloudIds.has(b.id));
          const hasUnsavedServerTokens = serverVault.some((t) => !cloudTokIds.has(t.id));
          const hasUnsavedBotEnc = Object.keys(serverBotEnc).some(
            (botId) => !cloudBackup.botEncryptedTokens[botId]
          );
          if (
            hasUnsavedServerBots ||
            hasUnsavedServerTokens ||
            hasUnsavedBotEnc ||
            (cloudBackup?.services?.length || 0) < srvListRes.services.length ||
            combinedDeleted.size > 0 ||
            combinedDeletedTokens.size > 0
          ) {
            await syncWorkspaceToFirestore(firebaseUser, {
              bots: botListRes.bots,
              services: srvListRes.services,
              deletedBotIds: Array.from(combinedDeleted),
              deletedTokenIds: Array.from(combinedDeletedTokens),
              botEncryptedTokens: serverBotEnc,
              encryptedTokensVault: serverVault,
              pruneMissingBots: false,
              pruneMissingTokens: false,
              workspaceSection: section !== 'home' ? section : 'account',
              workspaceLabel: resumeState?.labelAr,
            });
          }
        }

        if (
          cloudBackup?.lastWorkspaceSection &&
          !restoredInitialRouteRef.current &&
          cloudBackup.lastWorkspaceSection !== 'home'
        ) {
          const allowed = new Set<NavSection>([
            'host',
            'free-host',
            'maker',
            'tools',
            'database',
            'store',
            'x',
            'cv',
            'account',
          ]);
          if (allowed.has(cloudBackup.lastWorkspaceSection as NavSection)) {
            restoredInitialRouteRef.current = true;
            setSection(cloudBackup.lastWorkspaceSection as NavSection);
          }
        }
      } catch (err) {
        if (active) {
          const maybeErr = err as Error & { code?: string; banReason?: string };
          if (maybeErr?.code === 'ACCOUNT_DISABLED') {
            setDisabledAccountNotice({
              message: maybeErr.message || 'حسابك معطل، توجه للدعم',
              reason: maybeErr.banReason || '',
            });
          } else {
            setCloudSyncError(err instanceof Error ? err.message : 'Cloud sync error');
          }
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [isDiscordActivity, authChecked, firebaseAuthReady, firebaseUser, user, applyAuthenticatedUser, section, resumeState?.labelAr]);

  // Automatic Cloud Save whenever workspace entities (bots/services/deletions) mutate
  useEffect(() => {
    if (isDiscordActivity || !user) return;
    let timer: number | null = null;
    const triggerAutoCloudSync = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const snapshot = readResumeState() || resumeState;
        if (snapshot) {
          void syncResumeToServer({ ...snapshot, userId: user.id }, false).catch(() => undefined);
        }
        if (firebaseUser?.emailVerified) {
          void api.exportBackup()
            .then((backupRes) => {
              const serverDeleted = Array.isArray(backupRes.deletedBotIds) ? backupRes.deletedBotIds : [];
              if (serverDeleted.length > 0) {
                addLocalDeletedBotTombstones(firebaseUser.uid, serverDeleted);
              }
              const combinedSet = new Set(getLocalDeletedBotTombstones(firebaseUser.uid));
              serverDeleted.forEach((id) => combinedSet.add(id));

              const serverDeletedTokens = Array.isArray(backupRes.deletedTokenIds) ? backupRes.deletedTokenIds : [];
              if (serverDeletedTokens.length > 0) {
                addLocalDeletedTokenTombstones(firebaseUser.uid, serverDeletedTokens);
              }
              const combinedTokenSet = new Set(getLocalDeletedTokenTombstones(firebaseUser.uid));
              serverDeletedTokens.forEach((id) => combinedTokenSet.add(id));

              return syncWorkspaceToFirestore(firebaseUser, {
                bots: backupRes.bots || [],
                services: backupRes.services || [],
                deletedBotIds: Array.from(combinedSet),
                deletedTokenIds: Array.from(combinedTokenSet),
                botEncryptedTokens: backupRes.botEncryptedTokens || {},
                encryptedTokensVault: backupRes.encryptedTokensVault || [],
                pruneMissingBots: true,
                pruneMissingTokens: true,
                workspaceSection: snapshot?.section || (section !== 'home' ? section : 'account'),
                workspaceLabel: snapshot?.labelAr,
              });
            })
            .catch(() => undefined);
        }
      }, 900);
    };
    window.addEventListener(WORKSPACE_MUTATED_EVENT, triggerAutoCloudSync);
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener(WORKSPACE_MUTATED_EVENT, triggerAutoCloudSync);
    };
  }, [isDiscordActivity, user, firebaseUser, resumeState, section]);

  // Auto-save last workspace state on iPad lock / app switch / tab close, and reconnect quietly on wake-up
  useEffect(() => {
    const flushNow = () => {
      if (!user) return;
      const current = readResumeState();
      const target =
        section !== 'home'
          ? patchResumeState({ ...(current || {}), userId: user.id, section }, true)
          : current;
      if (target) {
        flushWorkspaceKeepalive(target);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushNow();
      } else if (document.visibilityState === 'visible') {
        void fetch('/api/health', { credentials: 'include' }).catch(() => {});
        if (user) {
          api
            .me()
            .then((res) => {
              if (res.sessionToken) setMemoryToken(res.sessionToken);
              setUser(res.user);
            })
            .catch(() => {});
        }
      }
    };

    const heartbeatId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetch('/api/health', { credentials: 'include' }).catch(() => {});
      }
    }, 60 * 1000);

    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(heartbeatId);
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [user?.id, section]);

  const t = COPY[locale];

  const navigateToSection = (
    next: NavSection,
    opts?: { toolsTab?: ToolTab; accountTab?: ResumableAccountTab }
  ) => {
    if (opts?.toolsTab) {
      setRequestedToolsTab(opts.toolsTab);
    }
    if (opts?.accountTab) {
      setRequestedAccountTab(opts.accountTab);
    }
    setSection(next);
    if (next !== 'home') {
      const updated = patchResumeState({
        ...(user ? { userId: user.id } : {}),
        section: next,
        ...(opts?.toolsTab ? { toolsTab: opts.toolsTab } : {}),
        ...(opts?.accountTab ? { accountTab: opts.accountTab } : {}),
      });
      if (updated) setResumeState(updated);
    } else {
      setResumeState(readResumeState());
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResumeLast = () => {
    const saved = readResumeState() || resumeState;
    if (!saved) {
      navigateToSection('account', { accountTab: 'bots' });
      return;
    }
    if (saved.section === 'tools') {
      setRequestedToolsTab(saved.toolsTab);
    }
    if (saved.section === 'account') {
      setRequestedAccountTab(saved.accountTab);
    }
    setSection(saved.section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveLastWork = async () => {
    if (!user || savingWork) return;
    setSavingWork(true);
    try {
      const existing = readResumeState() || resumeState;
      const snapshot =
        section === 'home' && existing
          ? patchResumeState({ ...existing, userId: user.id }, true)
          : patchResumeState(
              {
                ...(existing || {}),
                userId: user.id,
                section: section === 'home' ? existing?.section || 'account' : section,
              },
              true
            );
      if (snapshot) {
        setResumeState(snapshot);
        await syncResumeToServer(snapshot, false);
        if (firebaseUser?.emailVerified) {
          const backupRes = await api.exportBackup().catch(() => null);
          if (backupRes) {
            const srvDeleted = Array.isArray(backupRes.deletedBotIds) ? backupRes.deletedBotIds : [];
            if (srvDeleted.length > 0) addLocalDeletedBotTombstones(firebaseUser.uid, srvDeleted);
            const srvDeletedTokens = Array.isArray(backupRes.deletedTokenIds) ? backupRes.deletedTokenIds : [];
            if (srvDeletedTokens.length > 0) addLocalDeletedTokenTombstones(firebaseUser.uid, srvDeletedTokens);
            await syncWorkspaceToFirestore(firebaseUser, {
              bots: backupRes.bots || [],
              services: backupRes.services || [],
              deletedBotIds: Array.from(getLocalDeletedBotTombstones(firebaseUser.uid)),
              deletedTokenIds: Array.from(getLocalDeletedTokenTombstones(firebaseUser.uid)),
              botEncryptedTokens: backupRes.botEncryptedTokens || {},
              encryptedTokensVault: backupRes.encryptedTokensVault || [],
              pruneMissingBots: true,
              pruneMissingTokens: true,
              workspaceSection: snapshot.section,
              workspaceLabel: snapshot.labelAr,
            }).catch((err) => {
              setCloudSyncError(err instanceof Error ? err.message : 'Cloud sync error');
            });
          }
        }
        setSavedWorkToast(true);
        window.setTimeout(() => setSavedWorkToast(false), 2400);
      }
    } finally {
      setSavingWork(false);
    }
  };

  const handleDeployedOrCreated = (newBalance: number, targetAccountTab: ResumableAccountTab = 'bots') => {
    if (user) {
      setUser({ ...user, balance: newBalance });
    }
    if (firebaseUser?.emailVerified) {
      void api.exportBackup()
        .then((backupRes) => {
          const srvDeleted = Array.isArray(backupRes.deletedBotIds) ? backupRes.deletedBotIds : [];
          if (srvDeleted.length > 0) addLocalDeletedBotTombstones(firebaseUser.uid, srvDeleted);
          const srvDeletedTokens = Array.isArray(backupRes.deletedTokenIds) ? backupRes.deletedTokenIds : [];
          if (srvDeletedTokens.length > 0) addLocalDeletedTokenTombstones(firebaseUser.uid, srvDeletedTokens);
          return syncWorkspaceToFirestore(firebaseUser, {
            bots: backupRes.bots || [],
            services: backupRes.services || [],
            deletedBotIds: Array.from(getLocalDeletedBotTombstones(firebaseUser.uid)),
            deletedTokenIds: Array.from(getLocalDeletedTokenTombstones(firebaseUser.uid)),
            botEncryptedTokens: backupRes.botEncryptedTokens || {},
            encryptedTokensVault: backupRes.encryptedTokensVault || [],
            pruneMissingBots: true,
            pruneMissingTokens: true,
            workspaceSection: 'account',
            workspaceLabel: targetAccountTab,
          });
        })
        .catch((err) => {
          setCloudSyncError(err instanceof Error ? err.message : 'Cloud sync error');
        });
    }
    navigateToSection('account', { accountTab: targetAccountTab });
  };

  const handleBalanceChange = (newBalance: number) => {
    if (user) {
      setUser({ ...user, balance: newBalance });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] relative">
      <SnowOverlay theme={theme} />

      {!isDiscordActivity && (
        <Navbar
          locale={locale}
          activeSection={section}
          user={user}
          onChangeLocale={(next) => setLocale(next)}
          onNavigate={(next) => {
            if (cinemaBotId) {
              const p = new URLSearchParams(window.location.search);
              p.delete('cinema');
              window.history.replaceState({}, '', `${window.location.pathname}${p.toString() ? `?${p.toString()}` : ''}`);
              setCinemaBotId(null);
            }
            navigateToSection(next);
          }}
        />
      )}

      {isCinemaView ? (
        <main className={`flex-1 relative z-10 mx-auto w-full ${isDiscordActivity ? 'max-w-[1160px] px-3 py-4' : 'max-w-[1040px] px-4 py-8'} space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400">
                <Clapperboard className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <span>{cinemaData?.botName || 'ايجيس Cinema Room'}</span>
                  {isDiscordActivity && (
                    <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-[#5865F2]/20 text-[#93a0ff] border border-[#5865F2]/40">
                      {discordSdkReady ? 'DISCORD VC LIVE' : 'VC ACTIVITY'}
                    </span>
                  )}
                </h1>
                <p className="text-xs text-[var(--text-muted)]">
                  {locale === 'ar'
                    ? 'غرفة مشاهدة الأفلام المتزامنة داخل الفويس والموقع — أي فلم تشغّله بأمر /movie أو F يظهر هنا فوراً'
                    : 'Live synced Cinema Watch Room — any movie started via /movie or F appears live here'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {cinemaData?.nowPlaying && (
                <button
                  type="button"
                  onClick={() => setCinemaMuted((m) => !m)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
                >
                  {cinemaMuted ? <VolumeX className="w-3.5 h-3.5 text-amber-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                  <span>{cinemaMuted ? (locale === 'ar' ? 'تشغيل الصوت' : 'Unmute') : (locale === 'ar' ? 'كتم محلي' : 'Mute')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  api
                    .resolveCinemaState({
                      botId: cinemaBotId || undefined,
                      guildId: discordGuildId || undefined,
                      channelId: discordChannelId || undefined,
                    })
                    .then((res) => setCinemaData(res))
                    .catch(() => undefined)
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${cinemaLoading ? 'animate-spin' : ''}`} />
                <span>{locale === 'ar' ? 'تحديث البث' : 'Refresh'}</span>
              </button>
              {!isDiscordActivity && (
                <button
                  type="button"
                  onClick={() => {
                    const p = new URLSearchParams(window.location.search);
                    p.delete('cinema');
                    window.history.replaceState({}, '', `${window.location.pathname}${p.toString() ? `?${p.toString()}` : ''}`);
                    setCinemaBotId(null);
                  }}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--brand-accent)] text-white cursor-pointer"
                >
                  {locale === 'ar' ? 'العودة للمنصة' : 'Back to ايجيس'}
                </button>
              )}
            </div>
          </div>

              {cinemaData?.nowPlaying ? (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Film className="w-4 h-4 text-rose-400" />
                  <span className="text-base font-bold text-[var(--text-primary)]">
                    {cinemaData.nowPlaying.title}
                    {cinemaData.nowPlaying.year ? ` (${cinemaData.nowPlaying.year})` : ''}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!isDiscordActivity && cinemaData.activityInviteUrl && (
                    <a
                      href={cinemaData.activityInviteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#5865F2] hover:bg-[#4752c4] text-white"
                    >
                      <Tv className="w-3.5 h-3.5" />
                      <span>{locale === 'ar' ? 'فتح Watch Together في الفويس' : 'Open VC Watch Together'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <span className="inline-flex items-center gap-2 text-xs font-mono text-[var(--text-muted)]">
                    <Volume2 className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
                    {cinemaData.isPaused ? 'PAUSED' : 'LIVE'} · {cinemaData.volume}%
                  </span>
                </div>
              </div>
              <div className="relative">
                <video
                  ref={cinemaVideoRef}
                  key={`${cinemaData.nowPlaying.streamUrl}-${cinemaVideoFallbackProxy ? 'px' : 'dir'}`}
                  src={
                    isDiscordActivity || cinemaVideoFallbackProxy
                      ? api.getProxiedMovieUrl(cinemaData.nowPlaying.streamUrl)
                      : cinemaData.nowPlaying.streamUrl
                  }
                  poster={
                    cinemaData.nowPlaying.posterUrl
                      ? isDiscordActivity
                        ? `/api/cinema/poster?url=${encodeURIComponent(cinemaData.nowPlaying.posterUrl)}`
                        : cinemaData.nowPlaying.posterUrl
                      : undefined
                  }
                  controls
                  preload="auto"
                  muted={cinemaMuted}
                  autoPlay={!cinemaData.isPaused}
                  playsInline
                  onLoadStart={() => setCinemaVideoBuffering(true)}
                  onWaiting={() => setCinemaVideoBuffering(true)}
                  onCanPlay={() => setCinemaVideoBuffering(false)}
                  onPlaying={() => setCinemaVideoBuffering(false)}
                  onError={() => {
                    if (!isDiscordActivity && !cinemaVideoFallbackProxy) {
                      setCinemaVideoFallbackProxy(true);
                    } else {
                      setCinemaVideoBuffering(false);
                    }
                  }}
                  className={`w-full ${isDiscordActivity ? 'max-h-[62vh]' : 'max-h-[500px]'} rounded-xl bg-black border border-[var(--border-hairline)]`}
                />
                {cinemaVideoBuffering && (
                  <div className="pointer-events-none absolute top-3 start-3 px-2.5 py-1 rounded-md bg-black/75 border border-white/15 text-[11px] text-white flex items-center gap-1.5">
                    <RefreshCw className="w-3 h-3 animate-spin text-[var(--brand-accent)]" />
                    <span>{locale === 'ar' ? 'جاري تحميل البث...' : 'Buffering stream...'}</span>
                  </div>
                )}
              </div>
              {cinemaMuted && (
                <button
                  type="button"
                  onClick={() => {
                    setCinemaMuted(false);
                    if (cinemaVideoRef.current) {
                      cinemaVideoRef.current.muted = false;
                      void cinemaVideoRef.current.play().catch(() => undefined);
                    }
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-amber-500/15 border border-amber-400/40 text-xs font-bold text-amber-200 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>
                    {locale === 'ar'
                      ? 'المتصفح كتم الصوت تلقائياً — اضغط هنا لتشغيل صوت الفلم'
                      : 'Browser auto-muted playback — tap to unmute movie audio'}
                  </span>
                </button>
              )}
              {/* Synced VC Playback Controls Bar */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={cinemaControlling}
                  onClick={() => void handleCinemaControl(cinemaData.isPaused ? 'resume' : 'pause')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--brand-accent)] text-white cursor-pointer disabled:opacity-50"
                >
                  {cinemaData.isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  <span>
                    {cinemaData.isPaused
                      ? locale === 'ar' ? 'استئناف للجميع' : 'Resume All'
                      : locale === 'ar' ? 'إيقاف مؤقت' : 'Pause All'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={cinemaControlling}
                  onClick={() => void handleCinemaControl('volume', { volume: Math.max(0, (cinemaData.volume ?? 100) - 15) })}
                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                >
                  🔉 -15%
                </button>
                <button
                  type="button"
                  disabled={cinemaControlling}
                  onClick={() => void handleCinemaControl('volume', { volume: Math.min(150, (cinemaData.volume ?? 100) + 15) })}
                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                >
                  🔊 +15%
                </button>
                <button
                  type="button"
                  disabled={cinemaControlling}
                  onClick={() => void handleCinemaControl('skip')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>{locale === 'ar' ? 'التالي' : 'Next'}</span>
                </button>
                <button
                  type="button"
                  disabled={cinemaControlling}
                  onClick={() => void handleCinemaControl('stop')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white cursor-pointer disabled:opacity-50"
                >
                  <Square className="w-3 h-3" />
                  <span>{locale === 'ar' ? 'إيقاف' : 'Stop'}</span>
                </button>
              </div>
              {cinemaData.nowPlaying.synopsis && (
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  {cinemaData.nowPlaying.synopsis}
                </p>
              )}
              {cinemaData.queue.length > 0 && (
                <div className="pt-3 border-t border-[var(--border-hairline)] space-y-1.5">
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    {locale === 'ar'
                      ? `القائمة القادمة (${cinemaData.queue.length})`
                      : `Up Next (${cinemaData.queue.length})`}
                  </div>
                  {cinemaData.queue.map((qMov, i) => (
                    <div key={`${qMov.id}-${i}`} className="text-xs text-[var(--text-muted)]">
                      {i + 1}. {qMov.title} {qMov.year ? `(${qMov.year})` : ''}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center space-y-2">
              <Film className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
              <div className="text-sm font-bold text-[var(--text-primary)]">
                {locale === 'ar'
                  ? 'اختر فلماً أو ابحث أدناه لبدء البث المشترك داخل الفويس!'
                  : 'Search or pick any movie below to watch together in Voice!'}
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                {locale === 'ar'
                  ? 'يمكنك البحث هنا مباشرة مثل Watch Together أو إرسال F <اسم الفلم> في الدسكورد.'
                  : 'Search right here like Watch Together or type F <movie name> in Discord.'}
              </p>
            </div>
          )}

          {/* Watch Together Search & Pick Movies Right Inside VC / Cinema Room */}
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-[var(--brand-accent)]" />
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  {locale === 'ar'
                    ? 'البحث عن الأفلام وتشغيلها مباشرة في Watch Together'
                    : 'Search & Watch Movies Together'}
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['أفلام كاملة', 'أكشن', 'رعب', 'أنمي', 'كوميدي', 'خيال علمي', 'Batman', 'Spider-Man'].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setCinemaSearchQuery(tag);
                      void handleCinemaSearch(tag);
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded-md border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleCinemaSearch();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={cinemaSearchQuery}
                onChange={(e) => setCinemaSearchQuery(e.target.value)}
                placeholder={
                  locale === 'ar'
                    ? 'ابحث عن أي فلم (عربي / إنجليزي) أو الصق رابط MP4 مباشر...'
                    : 'Search any movie (Arabic / English) or paste a direct MP4 link...'
                }
                className="flex-1 px-3.5 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
              <button
                type="submit"
                disabled={cinemaSearching}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--brand-accent)] text-white cursor-pointer disabled:opacity-50"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{cinemaSearching ? '...' : locale === 'ar' ? 'بحث' : 'Search'}</span>
              </button>
            </form>

            {cinemaSearchResults.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {cinemaSearchResults.map((mov) => (
                  <div
                    key={mov.id}
                    className="flex gap-3 p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)]"
                  >
                    {mov.posterUrl ? (
                      <img
                        src={
                          isDiscordActivity
                            ? `/api/cinema/poster?url=${encodeURIComponent(mov.posterUrl)}`
                            : mov.posterUrl
                        }
                        alt={mov.title}
                        className="w-16 h-24 object-cover rounded-lg shrink-0 bg-black"
                      />
                    ) : (
                      <div className="w-16 h-24 rounded-lg bg-black/50 flex items-center justify-center shrink-0">
                        <Film className="w-5 h-5 text-[var(--text-muted)]" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-[var(--text-primary)] line-clamp-2">
                          {mov.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
                          <span
                            className={`px-1.5 py-0.5 rounded font-semibold ${
                              mov.source === 'archive' || mov.source === 'custom'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {mov.source === 'archive' || mov.source === 'custom'
                              ? locale === 'ar' ? 'فلم كامل' : 'Full Movie'
                              : locale === 'ar' ? 'معاينة HD' : 'HD Trailer'}
                          </span>
                          <span className="truncate">{mov.year} · {mov.genre}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={cinemaControlling || (!cinemaData?.botId && !cinemaBotId)}
                          onClick={() => void handleCinemaControl('play', { movie: mov })}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50"
                        >
                          <Play className="w-3 h-3" />
                          <span>{locale === 'ar' ? 'شغّل الآن' : 'Watch'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={cinemaControlling || (!cinemaData?.botId && !cinemaBotId)}
                          onClick={() => void handleCinemaControl('queue', { movie: mov })}
                          className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-semibold rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                          title={locale === 'ar' ? 'إضافة للقائمة' : 'Add to Queue'}
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      ) : (
      <main className="flex-1 relative z-10">
        {section === 'home' && (
          <HomeView
            locale={locale}
            theme={theme}
            user={user}
            resumeState={resumeState}
            onResumeLast={handleResumeLast}
            onOpenToolTab={(toolsTab) => navigateToSection('tools', { toolsTab })}
            onToggleLocale={() => setLocale((l) => (l === 'ar' ? 'en' : 'ar'))}
            onToggleTheme={() => setTheme((m) => (m === 'dark' ? 'light' : 'dark'))}
            onNavigate={(next) => navigateToSection(next)}
          />
        )}

        <Suspense
          fallback={
            <div className="mx-auto max-w-[1200px] px-6 py-16 text-center text-xs font-semibold text-[var(--text-muted)]">
              {locale === 'ar' ? 'جاري فتح القسم...' : 'Loading section...'}
            </div>
          }
        >
        {section === 'host' && (
          <HostView
            locale={locale}
            mode="paid"
            user={user}
            onRequireAuth={() => navigateToSection('account')}
            onDeployed={(bal) => handleDeployedOrCreated(bal, 'services')}
            onOpenMyServers={() => navigateToSection('account', { accountTab: 'services' })}
          />
        )}

        {section === 'free-host' && (
          <HostView
            locale={locale}
            mode="free"
            user={user}
            onRequireAuth={() => navigateToSection('account')}
            onDeployed={(bal) => handleDeployedOrCreated(bal, 'services')}
            onOpenMyServers={() => navigateToSection('account', { accountTab: 'services' })}
          />
        )}

        {section === 'maker' && (
          <MakerView
            locale={locale}
            user={user}
            onRequireAuth={() => navigateToSection('account')}
            onCreated={(bal) => handleDeployedOrCreated(bal, 'bots')}
          />
        )}

        {section === 'tools' && (
          <ToolsView
            locale={locale}
            user={user}
            initialTab={requestedToolsTab}
            onWorkspaceUpdated={setResumeState}
            onRequireAuth={() => navigateToSection('account')}
          />
        )}

        {section === 'design' && (
          <DesignStudioView locale={locale} />
        )}

        {section === 'database' && (
          <DatabaseView
            locale={locale}
            user={user}
            onRequireAuth={() => navigateToSection('account')}
          />
        )}

        {section === 'store' && (
          <StoreView
            locale={locale}
            user={user}
            onRequireAuth={() => navigateToSection('account')}
            onBalanceChange={handleBalanceChange}
          />
        )}

        {section === 'x' && (
          <XView
            locale={locale}
            user={user}
            onRequireAuth={() => navigateToSection('account')}
          />
        )}

        {section === 'cv' && (
          <CvView
            locale={locale}
            user={user}
            onRequireAuth={() => navigateToSection('account')}
          />
        )}

        {section === 'account' && authChecked && (
          <AccountView
            locale={locale}
            theme={theme}
            user={user}
            firebaseUser={firebaseUser}
            firebaseAuthReady={firebaseAuthReady}
            cloudSyncRevision={cloudSyncRevision}
            externalCloudError={cloudSyncError}
            initialTab={requestedAccountTab}
            initialAuthError={initialOAuthError}
            onClearInitialAuthError={() => setInitialOAuthError(null)}
            onUserChange={applyAuthenticatedUser}
            onWorkspaceUpdated={setResumeState}
            onToggleLocale={() => setLocale((l) => (l === 'ar' ? 'en' : 'ar'))}
            onToggleTheme={() => setTheme((m) => (m === 'dark' ? 'light' : 'dark'))}
            onNavigate={(next) => navigateToSection(next)}
          />
        )}
        </Suspense>
      </main>
      )}

      {/* Docked Side Save Last Work Button ("حفظ آخر عملك") */}
      {!isDiscordActivity && user && (
        <div className="fixed bottom-5 end-5 z-40 flex flex-col items-end gap-2">
          {savedWorkToast && (
            <div className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold shadow-lg whitespace-nowrap">
              {locale === 'ar'
                ? 'تم حفظ آخر عملك وتوكناتك بالحساب ✓'
                : 'Last work & tokens saved to account ✓'}
            </div>
          )}
          <button
            type="button"
            disabled={savingWork}
            onClick={handleSaveLastWork}
            title={
              locale === 'ar'
                ? 'حفظ آخر عملك للرجوع إليه لاحقاً حتى بعد تسجيل الخروج'
                : 'Save your last workspace snapshot so you can resume anytime'
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--brand-accent)]/60 bg-[var(--bg-surface)]/95 backdrop-blur-md text-xs font-bold text-[var(--text-primary)] shadow-lg hover:bg-[var(--brand-accent)] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {savedWorkToast ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <Save className="w-4 h-4 text-[var(--brand-accent)]" />
            )}
            <span>
              {savingWork
                ? '...'
                : savedWorkToast
                  ? locale === 'ar'
                    ? 'تم الحفظ'
                    : 'Saved'
                  : locale === 'ar'
                    ? 'حفظ آخر عملك'
                    : 'Save Last Work'}
            </span>
          </button>
        </div>
      )}

      {!isDiscordActivity && (
      <footer className="relative z-10 border-t border-[var(--border-hairline)] bg-[var(--bg-soft)]">
        <div className="mx-auto max-w-[1200px] px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
          <div className="space-y-1">
            <div className="font-bold text-sm text-[var(--text-primary)]">{t.brand}</div>
            <div>{t.footer.tagline}</div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setReqFeedback(null);
                setRequestModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--brand-accent)]/40 bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold hover:bg-[var(--brand-accent)] hover:text-white transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
              <span>
                {locale === 'ar'
                  ? 'تقديم طلب / اقتراح / مشكلة / استفسار'
                  : 'Submit Request / Suggestion / Issue'}
              </span>
            </button>
            <span dir="ltr">{t.footer.email}</span>
            <span>·</span>
            <span>{t.footer.rights}</span>
          </div>
        </div>
      </footer>
      )}

      {requestModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!reqReason.trim() || !reqDetails.trim()) return;
              setReqSending(true);
              setReqFeedback(null);
              try {
                const res = await api.submitUserRequest({
                  kind: reqKind,
                  reason: reqReason.trim(),
                  details: reqDetails.trim(),
                  contactName: reqName.trim() || user?.name || undefined,
                  discordUsername: reqDiscordUser.trim() || undefined,
                  discordId: reqDiscordId.trim() || user?.discordId || undefined,
                });
                setReqFeedback({
                  ok: true,
                  text:
                    res.message ||
                    (locale === 'ar'
                      ? '✅ تم إرسال طلبك مباشرة إلى إدارة ايجيس في دسكورد!'
                      : '✅ Your request was sent directly to ايجيس Discord staff!'),
                });
                setReqReason('');
                setReqDetails('');
              } catch (err) {
                setReqFeedback({
                  ok: false,
                  text: err instanceof Error ? err.message : 'Request failed',
                });
              } finally {
                setReqSending(false);
              }
            }}
            className="w-full max-w-lg rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <MessageSquarePlus className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>
                  {locale === 'ar'
                    ? 'تقديم طلب / اقتراح / مشكلة / استفسار'
                    : 'Submit Request / Suggestion / Issue / Inquiry'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setRequestModalOpen(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {reqFeedback && (
              <div
                className={`p-3 rounded-lg text-xs border ${
                  reqFeedback.ok
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-red-500/10 border-red-500/30 text-red-400'
                }`}
              >
                {reqFeedback.text}
              </div>
            )}

            {!(
              (user?.discordId && /^\d{15,22}$/.test(user.discordId)) ||
              user?.googleEmail
            ) ? (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-5 text-center space-y-3">
                <div className="text-sm font-extrabold text-[var(--text-primary)]">
                  {locale === 'ar'
                    ? 'يجب تسجيل الدخول بحساب دسكورد أو جوجل حقيقي'
                    : 'Verified Discord or Google Sign-In Required'}
                </div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  {locale === 'ar'
                    ? 'لحماية النظام ومنع الشكاوى الوهمية، لا يمكن تقديم شكوى أو بلاغ أو استفسار إلا بعد تسجيل الدخول أو ربط حسابك بدسكورد أو جوجل.'
                    : 'To prevent spam, please sign in or link a real Discord or Google account before submitting a request or complaint.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setRequestModalOpen(false);
                    navigateToSection('account');
                  }}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] cursor-pointer"
                >
                  {locale === 'ar' ? 'تسجيل الدخول بدسكورد أو جوجل' : 'Sign in with Discord or Google'}
                </button>
              </div>
            ) : (
            <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  {locale === 'ar' ? 'نوع الطلب' : 'Request Type'}
                </label>
                <select
                  value={reqKind}
                  onChange={(e) =>
                    setReqKind(e.target.value as 'suggestion' | 'problem' | 'inquiry' | 'custom')
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                >
                  <option value="suggestion">{locale === 'ar' ? 'اقتراح تطوير' : 'Suggestion'}</option>
                  <option value="problem">{locale === 'ar' ? 'بلاغ مشكلة تقنية' : 'Problem / Bug'}</option>
                  <option value="inquiry">{locale === 'ar' ? 'استفسار عام' : 'General Inquiry'}</option>
                  <option value="custom">{locale === 'ar' ? 'طلب خاص / ميزة' : 'Custom Request'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  {locale === 'ar' ? 'الاسم' : 'Your Name'}
                </label>
                <input
                  type="text"
                  value={reqName}
                  onChange={(e) => setReqName(e.target.value)}
                  placeholder={user?.name || (locale === 'ar' ? 'اسمك...' : 'Your name...')}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  {locale === 'ar' ? 'يوزر دسكورد' : 'Discord Username'}
                </label>
                <input
                  type="text"
                  value={reqDiscordUser}
                  onChange={(e) => setReqDiscordUser(e.target.value)}
                  placeholder="@username"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  {locale === 'ar' ? 'آيدي دسكورد (للمنشن التلقائي)' : 'Discord ID (for mention)'}
                </label>
                <input
                  type="text"
                  value={reqDiscordId}
                  onChange={(e) => setReqDiscordId(e.target.value)}
                  placeholder={user?.discordId || '123456789012345678'}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  dir="ltr"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                {locale === 'ar' ? 'سبب الطلب / العنوان' : 'Reason / Subject'}
              </label>
              <input
                type="text"
                required
                value={reqReason}
                onChange={(e) => setReqReason(e.target.value)}
                placeholder={
                  locale === 'ar'
                    ? 'اكتب سبب الطلب باختصار...'
                    : 'Short summary of your request...'
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                {locale === 'ar' ? 'التفاصيل الكاملة' : 'Full Details'}
              </label>
              <textarea
                rows={4}
                required
                value={reqDetails}
                onChange={(e) => setReqDetails(e.target.value)}
                placeholder={
                  locale === 'ar'
                    ? 'اشرح اقتراحك أو المشكلة أو استفسارك بالتفصيل ليصل فوراً لسيرفر الإدارة...'
                    : 'Describe your request, issue, or inquiry in full detail...'
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRequestModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-[var(--border-hairline)] text-[var(--text-muted)] cursor-pointer"
              >
                {locale === 'ar' ? 'إغلاق' : 'Close'}
              </button>
              <button
                type="submit"
                disabled={reqSending}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--brand-accent)] text-white cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {reqSending
                    ? '...'
                    : locale === 'ar'
                      ? 'إرسال الطلب للسيرفر'
                      : 'Send Request'}
                </span>
              </button>
            </div>
            </>
            )}
          </form>
        </div>
      )}
      {disabledAccountNotice && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-red-500/40 bg-[var(--bg-surface)] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-red-500/15 border border-red-500/35 flex items-center justify-center text-red-400 shrink-0">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-red-400">
                    {disabledAccountNotice.message || 'حسابك معطل، توجه للدعم'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {locale === 'ar'
                      ? 'تم تقييد الوصول من هذا الحساب أو عنوان الـ IP بواسطة إدارة ايجيس.'
                      : 'Access from this account or IP address has been disabled by ايجيس administration.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDisabledAccountNotice(null)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {disabledAccountNotice.reason && (
              <div className="rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-200 leading-relaxed">
                <span className="font-semibold block mb-1 text-red-300">
                  {locale === 'ar' ? 'سبب التعطيل:' : 'Disable Reason:'}
                </span>
                {disabledAccountNotice.reason}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDisabledAccountNotice(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-[var(--border-hairline)] text-[var(--text-muted)] cursor-pointer"
              >
                {locale === 'ar' ? 'إغلاق' : 'Dismiss'}
              </button>
              <button
                type="button"
                onClick={() => openSupportForDisabled(disabledAccountNotice.reason)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-[var(--brand-accent)] text-white cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>{locale === 'ar' ? 'توجه للدعم' : 'Contact Support'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
