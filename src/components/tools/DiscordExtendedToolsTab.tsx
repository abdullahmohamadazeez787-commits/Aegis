import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Download,
  Eraser,
  ExternalLink,
  KeyRound,
  LayoutGrid,
  Link2,
  Palette,
  RefreshCw,
  Search,
  ShieldCheck,
  Smile,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ChannelDecorPreset,
  DiscordBadgeInfo,
  DiscordEmojiCatalogItem,
  DiscordGuildSummary,
  Locale,
  PublicUser,
  SavedDiscordToken,
  ServerBuilderPresetMeta,
} from '../../types/cloud';
import { api } from '../../lib/api';

export type ExtendedToolId =
  | 'badges'
  | 'dmclean'
  | 'emojipack'
  | 'channeldecor'
  | 'serverbuilder'
  | 'linkcheck'
  | 'usergen';

interface DiscordExtendedToolsTabProps {
  activeTool: ExtendedToolId;
  locale: Locale;
  user: PublicUser | null;
  savedTokens: SavedDiscordToken[];
  selectedSavedTokenId: string;
  rawToken: string;
  allGuilds: DiscordGuildSummary[];
  onSelectSavedTokenId: (id: string) => void;
  onChangeRawToken: (val: string) => void;
  onInspectToken: () => void;
  onTokensChanged: () => void;
  onRequireAuth: () => void;
}

const COLOR_SWATCHES = [
  '#336795',
  '#5865f2',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
  '#06b6d4',
  '#ffffff',
];

const EMOJI_CATEGORY_LABELS: Record<string, { ar: string; en: string }> = {
  all: { ar: 'الكل (750)', en: 'All (750)' },
  coding: { ar: 'البرمجة واللغات', en: 'Coding & Languages' },
  comms: { ar: 'الاتصال والتواصل', en: 'Calls & Comms' },
  payments: { ar: 'طرق الدفع والمال', en: 'Payments & Money' },
  tools: { ar: 'الأدوات والصيانة', en: 'Tools & Utilities' },
  stream: { ar: 'البث والإشعارات', en: 'Stream & Alerts' },
  crowns: { ar: 'تيجان وألماس', en: 'Crowns & Gems' },
  gaming: { ar: 'ألعاب وتحديات', en: 'Gaming' },
  shields: { ar: 'دروع وحماية', en: 'Shields' },
  stars: { ar: 'نجوم وكواكب', en: 'Stars & Space' },
  arrows: { ar: 'أسهم وطاقة', en: 'Arrows & Energy' },
  hearts: { ar: 'قلوب', en: 'Hearts' },
  badges: { ar: 'شارات وتوثيق', en: 'Badges & VIP' },
  tech: { ar: 'تقنية وروبوت', en: 'Tech & Bot' },
  music: { ar: 'موسيقى وصوت', en: 'Music & Audio' },
  nature: { ar: 'عناصر وطبيعة', en: 'Nature & Elements' },
};

export function DiscordExtendedToolsTab({
  activeTool,
  locale,
  user,
  savedTokens,
  selectedSavedTokenId,
  rawToken,
  allGuilds,
  onSelectSavedTokenId,
  onChangeRawToken,
  onInspectToken,
  onTokensChanged,
  onRequireAuth,
}: DiscordExtendedToolsTabProps) {
  const isAr = locale === 'ar';
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Badges state
  const [badgeLoading, setBadgeLoading] = useState(false);
  const [badgeAccount, setBadgeAccount] = useState<{
    id: string;
    username: string;
    globalName?: string;
    avatarUrl?: string;
    flags: number;
    nitroLabel: string;
    isBot: boolean;
  } | null>(null);
  const [badges, setBadges] = useState<DiscordBadgeInfo[]>([]);

  // DM Clean state
  const [dmLoading, setDmLoading] = useState(false);
  const [dmRunning, setDmRunning] = useState(false);
  const [dmChannels, setDmChannels] = useState<
    Array<{ id: string; label: string; recipientId?: string; avatarUrl?: string }>
  >([]);
  const [selectedDmChannelId, setSelectedDmChannelId] = useState('');
  const [dmDelayMs, setDmDelayMs] = useState(1400);
  const [dmMaxMessages, setDmMaxMessages] = useState(25);
  const [dmResult, setDmResult] = useState<{ deleted: number; scanned: number } | null>(null);

  // Emoji Pack state
  const [emojiCatalog, setEmojiCatalog] = useState<DiscordEmojiCatalogItem[]>([]);
  const [emojiCatFilter, setEmojiCatFilter] = useState('all');
  const [emojiQuery, setEmojiQuery] = useState('');
  const [emojiColorHex, setEmojiColorHex] = useState('#336795');
  const [emojiSizePx, setEmojiSizePx] = useState<64 | 96 | 128 | 256>(128);
  const [selectedEmojiIds, setSelectedEmojiIds] = useState<string[]>([]);
  const [emojiGuildId, setEmojiGuildId] = useState('');
  const [emojiUploading, setEmojiUploading] = useState(false);
  const [emojiDownloadingZip, setEmojiDownloadingZip] = useState(false);

  // Channel Decor & Server Builder state
  const [channelPresets, setChannelPresets] = useState<ChannelDecorPreset[]>([]);
  const [serverPresets, setServerPresets] = useState<ServerBuilderPresetMeta[]>([]);
  const [decorGuildId, setDecorGuildId] = useState('');
  const [decorPresetId, setDecorPresetId] = useState('luxury-gold');
  const [decorScope, setDecorScope] = useState<'all' | 'text' | 'voice' | 'categories'>('all');
  const [decorCustomPrefix, setDecorCustomPrefix] = useState('');
  const [decorRunning, setDecorRunning] = useState(false);
  const [decorPreview, setDecorPreview] = useState<string[]>([]);

  const [builderGuildId, setBuilderGuildId] = useState('');
  const [builderPresetId, setBuilderPresetId] = useState<'community' | 'academy' | 'gaming' | 'roblox'>(
    'community'
  );
  const [builderClearExisting, setBuilderClearExisting] = useState(false);
  const [builderRunning, setBuilderRunning] = useState(false);

  // Link & Bot Token Checker state
  const [linkInput, setLinkInput] = useState('https://discord.com');
  const [linkChecking, setLinkChecking] = useState(false);
  const [linkResult, setLinkResult] = useState<{
    ok: boolean;
    url: string;
    finalUrl: string;
    statusCode: number;
    https: boolean;
    latencyMs: number;
    redirected: boolean;
    serverHeader?: string;
    contentType?: string;
    warnings: string[];
    error?: string;
  } | null>(null);

  const [botTokenInput, setBotTokenInput] = useState('');
  const [botTokenChecking, setBotTokenChecking] = useState(false);
  const [botTokenResult, setBotTokenResult] = useState<{
    ok: boolean;
    error?: string;
    bot?: {
      id: string;
      username: string;
      avatarUrl?: string;
      guildsCount: number;
      flags: number;
      publicBot?: boolean;
      messageContentIntent?: boolean;
      inviteUrl: string;
    };
  } | null>(null);

  // Live-Verified Rare Handle Generator state
  const [genLength, setGenLength] = useState<3 | 4 | 5>(4);
  const [genStyle, setGenStyle] = useState<'clean' | 'semi' | 'underscore' | 'numeric'>('clean');
  const [genLoading, setGenLoading] = useState(false);
  const [genMeta, setGenMeta] = useState<{
    checkedCount?: number;
    verifiedBy?: string;
    rateLimited?: boolean;
  } | null>(null);
  const [genIdeas, setGenIdeas] = useState<
    Array<{ handle: string; rarityScore: number; pattern: string; verifiedAvailable?: boolean }>
  >([]);
  const [copiedHandle, setCopiedHandle] = useState<string | null>(null);
  const [customCheckInput, setCustomCheckInput] = useState('');
  const [customCheckLoading, setCustomCheckLoading] = useState(false);
  const [customCheckResults, setCustomCheckResults] = useState<
    Array<{ handle: string; validSyntax: boolean; reason?: string; available: boolean; rateLimited?: boolean }>
  >([]);

  useEffect(() => {
    setNotice(null);
    setErrorMsg(null);
  }, [activeTool]);

  useEffect(() => {
    if (activeTool === 'emojipack' && emojiCatalog.length === 0) {
      api
        .getEmojiCatalog()
        .then((res) => setEmojiCatalog(res.emojis))
        .catch(() => undefined);
    }
    if (!user) return;
    if (
      (activeTool === 'channeldecor' || activeTool === 'serverbuilder') &&
      channelPresets.length === 0
    ) {
      api
        .getDiscordToolPresets()
        .then((res) => {
          setChannelPresets(res.channelPresets);
          setServerPresets(res.serverPresets);
        })
        .catch(() => undefined);
    }
  }, [activeTool, user?.id, emojiCatalog.length, channelPresets.length]);

  useEffect(() => {
    const firstId = allGuilds[0]?.id || '';
    if (!emojiGuildId && firstId) setEmojiGuildId(firstId);
    if (!decorGuildId && firstId) setDecorGuildId(firstId);
    if (!builderGuildId && firstId) setBuilderGuildId(firstId);
  }, [allGuilds, emojiGuildId, decorGuildId, builderGuildId]);

  const tokenPayload = () =>
    rawToken.trim()
      ? { token: rawToken.trim(), saveToken: true }
      : { savedTokenId: selectedSavedTokenId, saveToken: false };

  const requireTokenReady = (): boolean => {
    if (!user) {
      onRequireAuth();
      return false;
    }
    if (!rawToken.trim() && !selectedSavedTokenId) {
      setErrorMsg(
        isAr
          ? 'اختر توكن محفوظاً من الخزنة أو الصق توكن حساب دسكورد أولاً.'
          : 'Select a saved token or paste a Discord token first.'
      );
      return false;
    }
    return true;
  };

  const renderTokenBar = (requireGuilds = false) => (
    <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
        <div className="md:col-span-5">
          <select
            value={selectedSavedTokenId}
            onChange={(e) => onSelectSavedTokenId(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          >
            <option value="">
              {isAr ? '-- اختر توكن محفوظاً من الخزنة --' : '-- Saved Token Vault --'}
            </option>
            {savedTokens.map((tok) => (
              <option key={tok.id} value={tok.id}>
                [{tok.tokenType === 'bot' ? 'BOT' : 'USER'}] {tok.label} (@{tok.username})
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-5">
          <input
            type="password"
            value={rawToken}
            onChange={(e) => onChangeRawToken(e.target.value)}
            placeholder={
              isAr ? 'أو الصق توكن دسكورد مباشر (اختياري)...' : 'Or paste Discord token...'
            }
            className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            dir="ltr"
          />
        </div>
        {requireGuilds && (
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={onInspectToken}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isAr ? 'جلب السيرفرات' : 'Load Guilds'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  // Badges handlers
  const handleInspectBadges = async () => {
    if (!requireTokenReady()) return;
    setBadgeLoading(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await api.inspectBadges(tokenPayload());
      setBadgeAccount(res.account || null);
      setBadges(res.badges || []);
      onTokensChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to inspect badges');
    } finally {
      setBadgeLoading(false);
    }
  };

  const handleSetHypeSquad = async (house: 'bravery' | 'brilliance' | 'balance' | 'none') => {
    if (!requireTokenReady()) return;
    setBadgeLoading(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await api.setHypeSquad({ ...tokenPayload(), house });
      if (res.account) setBadgeAccount(res.account);
      if (res.badges) setBadges(res.badges);
      setNotice(
        house === 'none'
          ? isAr
            ? 'تمت إزالة شارة HypeSquad من الحساب.'
            : 'Removed HypeSquad badge.'
          : isAr
            ? `✅ تم تفعيل شارة HypeSquad (${house}) على حسابك مباشرة!`
            : `✅ Updated HypeSquad badge to ${house}!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update HypeSquad');
    } finally {
      setBadgeLoading(false);
    }
  };

  // DM Clean handlers
  const handleLoadDmChannels = async () => {
    if (!requireTokenReady()) return;
    setDmLoading(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await api.listDmChannels(tokenPayload());
      setDmChannels(res.channels);
      if (res.channels[0]?.id) setSelectedDmChannelId(res.channels[0].id);
      onTokensChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load DM channels');
    } finally {
      setDmLoading(false);
    }
  };

  const handleRunDmClean = async () => {
    if (!requireTokenReady()) return;
    if (!selectedDmChannelId) {
      setErrorMsg(isAr ? 'اختر محادثة الخاص أولاً.' : 'Select a DM conversation first.');
      return;
    }
    setDmRunning(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await api.cleanDmMessages({
        ...tokenPayload(),
        channelId: selectedDmChannelId,
        delayMs: dmDelayMs,
        maxMessages: dmMaxMessages,
      });
      setDmResult({ deleted: res.result.deleted, scanned: res.result.scanned });
      setNotice(
        isAr
          ? `✅ تم مسح ${res.result.deleted} رسالة من رسائلك الخاصة بأمان (تم فحص ${res.result.scanned}).`
          : `✅ Deleted ${res.result.deleted} own messages safely.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to clean DM');
    } finally {
      setDmRunning(false);
    }
  };

  // Emoji Pack computed & upload
  const emojiCategories = useMemo(() => {
    const cats = new Set(emojiCatalog.map((e) => e.category));
    return ['all', ...Array.from(cats)];
  }, [emojiCatalog]);

  const filteredEmojis = useMemo(() => {
    const q = emojiQuery.trim().toLowerCase();
    return emojiCatalog.filter((e) => {
      const catOk = emojiCatFilter === 'all' || e.category === emojiCatFilter;
      const qOk =
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.labelAr.toLowerCase().includes(q) ||
        e.labelEn.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [emojiCatalog, emojiCatFilter, emojiQuery]);

  const toggleEmojiSelection = (id: string) => {
    setSelectedEmojiIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      return [...prev, id];
    });
  };

  const handleDownloadEmojiZip = async () => {
    const targetIds =
      selectedEmojiIds.length > 0
        ? selectedEmojiIds
        : filteredEmojis.length > 0
          ? filteredEmojis.map((e) => e.id)
          : emojiCatalog.map((e) => e.id);

    if (targetIds.length === 0) {
      setErrorMsg(isAr ? 'جاري تحميل قائمة الإيموجيات...' : 'Emoji catalog is still loading.');
      return;
    }

    setEmojiDownloadingZip(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const blob = await api.downloadEmojiZip({
        emojiIds: targetIds,
        colorHex: emojiColorHex,
        sizePx: emojiSizePx,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeHex = emojiColorHex.replace(/[^0-9a-fA-F]/g, '').slice(0, 6) || '336795';
      a.href = url;
      a.download = `iraq-cloud-${targetIds.length}-emojis-${emojiSizePx}px-${safeHex}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setNotice(
        isAr
          ? `✅ تم تجهيز وتنزيل ملف ZIP يحتوي على ${targetIds.length} إيموجي بحجم ${emojiSizePx}px!`
          : `✅ Downloaded ZIP archive with ${targetIds.length} emojis at ${emojiSizePx}px!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ZIP download failed');
    } finally {
      setEmojiDownloadingZip(false);
    }
  };

  const handleUploadEmojis = async () => {
    if (!requireTokenReady()) return;
    if (!emojiGuildId) {
      setErrorMsg(isAr ? 'اضغط "جلب السيرفرات" واختر السيرفر المستهدف أولاً.' : 'Select target guild.');
      return;
    }
    if (selectedEmojiIds.length === 0) {
      setErrorMsg(isAr ? 'اختر إيموجي واحد على الأقل لرفعه.' : 'Select at least 1 emoji.');
      return;
    }
    setEmojiUploading(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const batch = selectedEmojiIds.slice(0, 50);
      const res = await api.uploadEmojiPack({
        ...tokenPayload(),
        guildId: emojiGuildId,
        emojiIds: batch,
        colorHex: emojiColorHex,
        sizePx: emojiSizePx,
      });
      setNotice(
        isAr
          ? `✅ تم رفع ${res.result.created} إيموجي بنجاح للسيرفر (${res.result.failed} فشل).`
          : `✅ Uploaded ${res.result.created} emojis (${res.result.failed} failed).`
      );
      if (res.result.errors.length > 0 && res.result.created === 0) {
        setErrorMsg(res.result.errors.join(' · '));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Emoji upload failed');
    } finally {
      setEmojiUploading(false);
    }
  };

  // Channel Decor
  const handleDecorateChannels = async () => {
    if (!requireTokenReady()) return;
    if (!decorGuildId) {
      setErrorMsg(isAr ? 'اضغط "جلب السيرفرات" واختر السيرفر أولاً.' : 'Select target guild.');
      return;
    }
    setDecorRunning(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await api.decorateChannels({
        ...tokenPayload(),
        guildId: decorGuildId,
        presetId: decorPresetId,
        scope: decorScope,
        customPrefix: decorCustomPrefix.trim() || undefined,
      });
      setDecorPreview(res.result.preview);
      setNotice(
        isAr
          ? `✅ تمت زخرفة ${res.result.updated} روم/تصنيف بنجاح!`
          : `✅ Decorated ${res.result.updated} channels!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to decorate channels');
    } finally {
      setDecorRunning(false);
    }
  };

  // Server Builder
  const handleBuildServer = async () => {
    if (!requireTokenReady()) return;
    if (!builderGuildId) {
      setErrorMsg(isAr ? 'اضغط "جلب السيرفرات" واختر السيرفر أولاً.' : 'Select target guild.');
      return;
    }
    setBuilderRunning(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await api.buildServerTemplate({
        ...tokenPayload(),
        guildId: builderGuildId,
        presetId: builderPresetId,
        clearExisting: builderClearExisting,
      });
      setNotice(
        isAr
          ? `✅ تم بناء القالب: ${res.result.rolesCreated} رتب، ${res.result.categoriesCreated} أقسام، ${res.result.channelsCreated} رومات!`
          : `✅ Built ${res.result.rolesCreated} roles, ${res.result.categoriesCreated} categories, ${res.result.channelsCreated} channels!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Server build failed');
    } finally {
      setBuilderRunning(false);
    }
  };

  // Link & Bot Token checker
  const handleCheckLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setLinkChecking(true);
    setErrorMsg(null);
    try {
      const res = await api.checkLinkSafety(linkInput.trim());
      setLinkResult(res.result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Link check failed');
    } finally {
      setLinkChecking(false);
    }
  };

  const handleCheckBotToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setBotTokenChecking(true);
    setErrorMsg(null);
    try {
      const res = await api.checkBotTokenHealth(botTokenInput.trim());
      setBotTokenResult(res.result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Token check failed');
    } finally {
      setBotTokenChecking(false);
    }
  };

  const browserCheckUsernameUnauthed = async (
    handle: string
  ): Promise<{ ok: boolean; available: boolean; rateLimited?: boolean }> => {
    try {
      const res = await fetch('https://discord.com/api/v9/unique-username/username-attempt-unauthed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: handle }),
      });
      if (res.status === 429) return { ok: false, available: false, rateLimited: true };
      if (!res.ok) return { ok: false, available: false };
      const data = (await res.json()) as { taken?: boolean };
      if (typeof data.taken === 'boolean') {
        return { ok: true, available: data.taken === false };
      }
      return { ok: false, available: false };
    } catch {
      return { ok: false, available: false };
    }
  };

  const handleGenerateUsernames = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setGenLoading(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const hasToken = Boolean(rawToken.trim() || selectedSavedTokenId);

      // If no User Token is selected, try live browser verification first (bypasses shared server IP rate limits)
      if (!hasToken) {
        const candRes = await api.getRareUsernameCandidates({
          length: genLength,
          style: genStyle,
          count: 24,
        });
        const availableFound: Array<{ handle: string; rarityScore: number; pattern: string; verifiedAvailable?: boolean }> = [];
        let checked = 0;
        let blockedOrLimited = false;
        for (const c of candRes.candidates) {
          if (availableFound.length >= 10) break;
          const chk = await browserCheckUsernameUnauthed(c.handle);
          checked += 1;
          if (chk.ok && chk.available) {
            availableFound.push({ ...c, verifiedAvailable: true });
          } else if (chk.rateLimited || !chk.ok) {
            if (chk.rateLimited) blockedOrLimited = true;
            if (checked === 1 && !chk.ok && !chk.rateLimited) {
              // Browser CORS / network blocked — fallback to server immediately
              blockedOrLimited = true;
              break;
            }
          }
          await new Promise((r) => setTimeout(r, 240));
        }

        if (availableFound.length > 0) {
          setGenIdeas(availableFound);
          setGenMeta({ checkedCount: checked, verifiedBy: 'browser-discord-live', rateLimited: blockedOrLimited });
          setNotice(
            isAr
              ? `✅ تم فحص ${checked} يوزر مباشرة من متصفحك على Discord وإيجاد ${availableFound.length} يوزر متاح 100%!`
              : `✅ Live-checked ${checked} handles directly on Discord — ${availableFound.length} verified 100% available!`
          );
          return;
        }
      }

      const res = await api.generateRareUsernames({
        length: genLength,
        style: genStyle,
        count: 24,
        ...(rawToken.trim()
          ? { token: rawToken.trim() }
          : selectedSavedTokenId
            ? { savedTokenId: selectedSavedTokenId }
            : {}),
      });
      setGenIdeas(res.ideas || []);
      setGenMeta({
        checkedCount: res.checkedCount,
        verifiedBy: res.verifiedBy,
        rateLimited: res.rateLimited,
      });
      if ((res.ideas || []).length > 0) {
        setNotice(
          isAr
            ? `✅ تم فحص ${res.checkedCount ?? res.ideas.length} اسم مباشرة على خوادم Discord وإيجاد ${res.ideas.length} يوزر متاح 100%!`
            : `✅ Live-checked ${res.checkedCount ?? res.ideas.length} handles on Discord — ${res.ideas.length} verified available!`
        );
      } else {
        setErrorMsg(
          res.rateLimited
            ? isAr
              ? 'خوادم Discord قيّدت الفحص بدون توكن مؤقتاً (Rate Limit). اختر أو الصق توكن حساب دسكورد في الأعلى وسيتم فحص اليوزرات عبر حسابك فوراً وبنسبة 100%!'
              : 'Discord rate-limited unauthenticated checks. Select or paste a saved Discord User Token above for instant 100% live pomelo checks.'
            : isAr
              ? 'لم يتم العثور على يوزرات متاحة من هذا النمط في هذه الدفعة — جرب نمط الأرقام أو الشرطة (_) أو الطول الخماسي.'
              : 'No available handles in this batch — try underscore/numeric style or 5-char length.'
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Generator error');
    } finally {
      setGenLoading(false);
    }
  };

  const handleCheckCustomUsernames = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const rawList = Array.from(
      new Set(
        customCheckInput
          .split(/[\s,،\n]+/)
          .map((u) => u.trim().toLowerCase())
          .filter(Boolean)
      )
    ).slice(0, 20);
    if (rawList.length === 0) {
      setErrorMsg(isAr ? 'اكتب يوزراً واحداً على الأقل للفحص.' : 'Enter at least one username to check.');
      return;
    }

    setCustomCheckLoading(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const hasToken = Boolean(rawToken.trim() || selectedSavedTokenId);
      if (!hasToken) {
        const localResults: Array<{
          handle: string;
          validSyntax: boolean;
          reason?: string;
          available: boolean;
          rateLimited?: boolean;
        }> = [];
        let needsServerFallback = false;

        for (const handle of rawList) {
          if (handle.length < 2 || handle.length > 32) {
            localResults.push({
              handle,
              validSyntax: false,
              reason: isAr ? 'الطول يجب أن يكون بين 2 و 32 حرفاً.' : 'Length must be 2–32 chars.',
              available: false,
            });
            continue;
          }
          if (!/^[a-z0-9_.]+$/.test(handle)) {
            localResults.push({
              handle,
              validSyntax: false,
              reason: isAr ? 'يسمح فقط بالأحرف الصغيرة والأرقام و _ و .' : 'Only lowercase letters, digits, _ and . allowed.',
              available: false,
            });
            continue;
          }
          if (handle.includes('..')) {
            localResults.push({
              handle,
              validSyntax: false,
              reason: isAr ? 'لا يُسمح بنقطتين متتاليتين (..).' : 'Consecutive dots (..) are not allowed.',
              available: false,
            });
            continue;
          }

          const chk = await browserCheckUsernameUnauthed(handle);
          if (!chk.ok && !chk.rateLimited) {
            needsServerFallback = true;
            break;
          }
          localResults.push({
            handle,
            validSyntax: true,
            available: Boolean(chk.ok && chk.available),
            ...(chk.rateLimited ? { rateLimited: true } : {}),
          });
          if (rawList.length > 1) {
            await new Promise((r) => setTimeout(r, 220));
          }
        }

        if (!needsServerFallback && localResults.length > 0) {
          setCustomCheckResults(localResults);
          return;
        }
      }

      const res = await api.checkCustomUsernames({
        usernames: rawList,
        ...(rawToken.trim()
          ? { token: rawToken.trim() }
          : selectedSavedTokenId
            ? { savedTokenId: selectedSavedTokenId }
            : {}),
      });
      setCustomCheckResults(res.customResults || []);
      if (res.rateLimited) {
        setErrorMsg(
          isAr
            ? 'بعض اليوزرات لم تُفحص بسبب ضغط مؤقت على خادم Discord — أضف توكن حساب شخصي لفحص فوري غير محدود.'
            : 'Some handles were rate-limited by Discord — select a saved User Token for instant verification.'
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Username check failed');
    } finally {
      setCustomCheckLoading(false);
    }
  };

  const handleCopyHandle = (handle: string) => {
    navigator.clipboard?.writeText(handle).catch(() => undefined);
    setCopiedHandle(handle);
    setTimeout(() => setCopiedHandle(null), 1600);
  };

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
          {errorMsg}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400">
          {notice}
        </div>
      )}

      {/* 1. BADGES INSPECTOR & HYPESQUAD */}
      {activeTool === 'badges' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Award className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>
                  {isAr
                    ? 'إشارات دسكورد ومبدّل HypeSquad المباشر'
                    : 'Discord Account Badges & Live HypeSquad Switcher'}
                </span>
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {isAr
                  ? 'افحص جميع إشارات الحساب الحقيقية وبدّل أو أزل شارة HypeSquad مباشرة لحسابك.'
                  : 'Inspect real Discord badges and switch or clear HypeSquad House.'}
              </p>
            </div>
            <button
              type="button"
              disabled={badgeLoading}
              onClick={handleInspectBadges}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer disabled:opacity-50"
            >
              {badgeLoading ? '...' : isAr ? 'فحص إشارات الحساب' : 'Inspect Account Badges'}
            </button>
          </div>

          {renderTokenBar(false)}

          {badgeAccount && (
            <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {badgeAccount.avatarUrl && (
                  <img
                    src={badgeAccount.avatarUrl}
                    alt={badgeAccount.username}
                    className="w-11 h-11 rounded-full border border-[var(--border-hairline)]"
                  />
                )}
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    {badgeAccount.globalName || badgeAccount.username}{' '}
                    <span className="text-xs font-mono text-[var(--text-muted)]">
                      @{badgeAccount.username}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    Nitro: {badgeAccount.nitroLabel} · Flags Bitmask: {badgeAccount.flags}
                  </div>
                </div>
              </div>

              {!badgeAccount.isBot && (
                <div className="flex flex-wrap gap-2">
                  {(['bravery', 'brilliance', 'balance', 'none'] as const).map((h) => (
                    <button
                      key={h}
                      type="button"
                      disabled={badgeLoading}
                      onClick={() => handleSetHypeSquad(h)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--brand-accent)] cursor-pointer disabled:opacity-50"
                    >
                      {h === 'bravery'
                        ? '🟣 Bravery'
                        : h === 'brilliance'
                          ? '🔴 Brilliance'
                          : h === 'balance'
                            ? '🟢 Balance'
                            : isAr
                              ? 'إزالة HypeSquad'
                              : 'Leave HypeSquad'}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {badges.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {badges.map((b) => (
                <div
                  key={b.id}
                  className={`p-3.5 rounded-xl border ${
                    b.unlocked
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-soft)] opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[var(--text-primary)]">
                      {b.emoji} {isAr ? b.nameAr : b.nameEn}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        b.unlocked
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                      }`}
                    >
                      {b.unlocked ? (isAr ? 'مفعّلة' : 'UNLOCKED') : isAr ? 'غير مفعّلة' : 'LOCKED'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-1.5">
                    {isAr ? b.howToGetAr : b.howToGetEn}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. SAFE DM CLEANER */}
      {activeTool === 'dmclean' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Eraser className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>
                  {isAr
                    ? 'مسح رسائل الخاص (DM) مع التحكم بالسرعة'
                    : 'Safe Own DM Message Cleaner with Speed Control'}
                </span>
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {isAr
                  ? 'يمسح رسائلك أنت فقط في أي محادثة خاص بالسرعة الآمنة التي تحددها لتفادي الحظر.'
                  : 'Deletes only your own sent messages in a selected DM with adjustable safe pacing.'}
              </p>
            </div>
            <button
              type="button"
              disabled={dmLoading}
              onClick={handleLoadDmChannels}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer disabled:opacity-50"
            >
              {dmLoading ? '...' : isAr ? 'جلب محادثات الخاص' : 'Fetch DM List'}
            </button>
          </div>

          {renderTokenBar(false)}

          <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  {isAr ? 'المحادثة الخاصة (DM)' : 'Select DM Conversation'}
                </label>
                <select
                  value={selectedDmChannelId}
                  onChange={(e) => setSelectedDmChannelId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                >
                  <option value="">
                    {dmChannels.length === 0
                      ? isAr
                        ? 'اضغط جلب محادثات الخاص أولاً'
                        : 'Click Fetch DM List first'
                      : isAr
                        ? 'اختر المحادثة...'
                        : 'Pick DM...'}
                  </option>
                  {dmChannels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  {isAr
                    ? `التأخير الآمن بين كل رسالة: ${dmDelayMs} مللي ثانية`
                    : `Safe Delay: ${dmDelayMs} ms`}
                </label>
                <input
                  type="range"
                  min={900}
                  max={5000}
                  step={100}
                  value={dmDelayMs}
                  onChange={(e) => setDmDelayMs(Number(e.target.value))}
                  className="w-full"
                />
                <div className="text-[11px] text-[var(--text-muted)]">
                  {dmDelayMs >= 1500
                    ? isAr
                      ? 'سرعة آمنة جداً (موصى بها)'
                      : 'Ultra-safe pacing'
                    : isAr
                      ? 'سرعة متوسطة (900ms+)'
                      : 'Balanced pacing'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  {isAr ? 'أقصى عدد رسائل للمسح (1 - 80)' : 'Max Messages to Clean (1 - 80)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={80}
                  value={dmMaxMessages}
                  onChange={(e) => setDmMaxMessages(Number(e.target.value) || 25)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {dmResult && (
                <div className="text-xs text-emerald-400">
                  {isAr
                    ? `تم مسح ${dmResult.deleted} رسالة من أصل ${dmResult.scanned} رسالة ممسوحة.`
                    : `Cleaned ${dmResult.deleted} of ${dmResult.scanned} scanned messages.`}
                </div>
              )}
              <button
                type="button"
                disabled={dmRunning || !selectedDmChannelId}
                onClick={handleRunDmClean}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-lg cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{dmRunning ? '...' : isAr ? 'بدء تنظيف رسائلي الآن' : 'Clean Own Messages'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. 750 EMOJI PACK STUDIO & ZIP DOWNLOAD */}
      {activeTool === 'emojipack' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Smile className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>
                  {isAr
                    ? `استوديو ${emojiCatalog.length || 750} شكل إيموجي مخصص وتحميل ZIP`
                    : `${emojiCatalog.length || 750} Custom Emoji Studio & ZIP Download`}
                </span>
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {isAr
                  ? 'يشمل برمجة، لغات، اتصال، طرق دفع، أدوات، بث، إشعارات والمزيد. اختر اللون والحجم (64–256px) وحمّلها بملف ZIP.'
                  : 'Includes coding, languages, calls, payments, tools, streaming, notifications & more. Customize color & size (64–256px) and download ZIP.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={emojiDownloadingZip || emojiCatalog.length === 0}
                onClick={handleDownloadEmojiZip}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:opacity-90 rounded-lg cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {emojiDownloadingZip
                    ? isAr
                      ? 'جاري تجهيز الـ ZIP...'
                      : 'Building ZIP...'
                    : selectedEmojiIds.length > 0
                      ? isAr
                        ? `تحميل المحدد (${selectedEmojiIds.length}) بملف ZIP`
                        : `Download ZIP (${selectedEmojiIds.length})`
                      : isAr
                        ? `تحميل الكل (${filteredEmojis.length || emojiCatalog.length || 750}) ZIP`
                        : `Download All (${filteredEmojis.length || emojiCatalog.length || 750}) ZIP`}
                </span>
              </button>
              <button
                type="button"
                disabled={emojiUploading || selectedEmojiIds.length === 0}
                onClick={handleUploadEmojis}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {emojiUploading
                    ? '...'
                    : isAr
                      ? `رفع للسيرفر (${Math.min(selectedEmojiIds.length, 50)}/50)`
                      : `Upload (${Math.min(selectedEmojiIds.length, 50)}/50)`}
                </span>
              </button>
            </div>
          </div>

          {renderTokenBar(true)}

          <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  {isAr ? 'السيرفر (للرفع المباشر فقط)' : 'Target Guild (Upload only)'}
                </label>
                <select
                  value={emojiGuildId}
                  onChange={(e) => setEmojiGuildId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                >
                  <option value="">{isAr ? 'اختر سيرفر (أو حمّل ZIP مباشرة)...' : 'Select guild (or download ZIP)...'}</option>
                  {allGuilds.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  {isAr ? `لون الإيموجيات (${emojiColorHex})` : `Emoji Color (${emojiColorHex})`}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={emojiColorHex}
                    onChange={(e) => setEmojiColorHex(e.target.value)}
                    className="w-9 h-9 rounded border border-[var(--border-hairline)] bg-transparent cursor-pointer shrink-0"
                  />
                  <div className="flex flex-wrap gap-1">
                    {COLOR_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setEmojiColorHex(c)}
                        className={`w-5 h-5 rounded-full border cursor-pointer ${
                          emojiColorHex.toLowerCase() === c.toLowerCase()
                            ? 'ring-2 ring-[var(--brand-accent)] border-white'
                            : 'border-[var(--border-hairline)]'
                        }`}
                        style={{ backgroundColor: c }}
                        title={c}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  {isAr ? 'الحجم (Size px)' : 'Render Size (px)'}
                </label>
                <div className="flex gap-1">
                  {([64, 96, 128, 256] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setEmojiSizePx(sz)}
                      className={`flex-1 py-2 text-[11px] font-mono font-bold rounded-lg border cursor-pointer ${
                        emojiSizePx === sz
                          ? 'bg-[var(--brand-accent)] text-white border-[var(--brand-accent)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                      }`}
                    >
                      {sz}px
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  {isAr ? 'بحث والتصنيف (15 فئة)' : 'Search & Category (15)'}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={emojiQuery}
                    onChange={(e) => setEmojiQuery(e.target.value)}
                    placeholder={isAr ? 'بايثون، فيزا، اتصال، بث، جرس...' : 'python, card, bell, live...'}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  />
                  <select
                    value={emojiCatFilter}
                    onChange={(e) => setEmojiCatFilter(e.target.value)}
                    className="px-2 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  >
                    {emojiCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {EMOJI_CATEGORY_LABELS[cat]
                          ? isAr
                            ? EMOJI_CATEGORY_LABELS[cat].ar
                            : EMOJI_CATEGORY_LABELS[cat].en
                          : cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span>
                {isAr
                  ? `المعروض: ${filteredEmojis.length} من ${emojiCatalog.length} شكل · المحدد للـ ZIP: ${selectedEmojiIds.length}`
                  : `Showing ${filteredEmojis.length}/${emojiCatalog.length} · Selected: ${selectedEmojiIds.length}`}
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedEmojiIds(emojiCatalog.map((e) => e.id))}
                  className="px-2.5 py-1 text-[11px] font-semibold rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
                >
                  {isAr ? `تحديد الكل (${emojiCatalog.length || 750})` : `Select All (${emojiCatalog.length || 750})`}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedEmojiIds(filteredEmojis.map((e) => e.id))}
                  className="px-2.5 py-1 text-[11px] font-semibold rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
                >
                  {isAr ? `تحديد المعروض (${filteredEmojis.length})` : `Select Filtered (${filteredEmojis.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedEmojiIds(filteredEmojis.slice(0, 50).map((e) => e.id))}
                  className="px-2.5 py-1 text-[11px] rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer"
                >
                  {isAr ? 'أول 50 (للدسكورد)' : 'First 50 (Discord)'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedEmojiIds([])}
                  className="px-2.5 py-1 text-[11px] rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer"
                >
                  {isAr ? 'مسح التحديد' : 'Clear'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2 max-h-[420px] overflow-y-auto p-1">
              {filteredEmojis.slice(0, 750).map((item) => {
                const picked = selectedEmojiIds.includes(item.id);
                const previewUrl = `/api/discord-tools/emojis/preview/${encodeURIComponent(item.id)}?color=${encodeURIComponent(emojiColorHex)}&size=64`;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleEmojiSelection(item.id)}
                    title={`${isAr ? item.labelAr : item.labelEn} (${item.name})`}
                    className={`p-2 rounded-lg border flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                      picked
                        ? 'border-emerald-500 bg-emerald-500/15'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--brand-accent)]'
                    }`}
                  >
                    <img
                      src={previewUrl}
                      alt={item.name}
                      loading="lazy"
                      className="w-9 h-9 object-contain"
                    />
                    <span className="text-[10px] font-medium text-[var(--text-primary)] truncate w-full text-center">
                      {isAr ? item.labelAr : item.labelEn}
                    </span>
                    <span className="text-[9px] font-mono text-[var(--text-muted)] truncate w-full text-center">
                      {item.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 4. CHANNEL DECORATOR */}
      {activeTool === 'channeldecor' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Palette className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>{isAr ? 'مزخرف رومات وأقسام دسكورد' : 'Discord Channel & Category Decorator'}</span>
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {isAr
                  ? 'اختر نمط زخرفة جاهز أو أضف بادئة خاصة وزخرف رومات السيرفر تلقائياً.'
                  : 'Apply clean channel formatting styles across text, voice, or category channels.'}
              </p>
            </div>
            <button
              type="button"
              disabled={decorRunning}
              onClick={handleDecorateChannels}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer disabled:opacity-50"
            >
              {decorRunning ? '...' : isAr ? 'تطبيق الزخرفة على السيرفر' : 'Apply Channel Decor'}
            </button>
          </div>

          {renderTokenBar(true)}

          <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                {isAr ? 'السيرفر' : 'Guild'}
              </label>
              <select
                value={decorGuildId}
                onChange={(e) => setDecorGuildId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                <option value="">{isAr ? 'اختر السيرفر...' : 'Select guild...'}</option>
                {allGuilds.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                {isAr ? 'قالب الزخرفة' : 'Decor Preset'}
              </label>
              <select
                value={decorPresetId}
                onChange={(e) => setDecorPresetId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                {channelPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {isAr ? p.nameAr : p.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                {isAr ? 'نطاق التعديل' : 'Scope'}
              </label>
              <select
                value={decorScope}
                onChange={(e) =>
                  setDecorScope(e.target.value as 'all' | 'text' | 'voice' | 'categories')
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                <option value="all">{isAr ? 'جميع الرومات والأقسام' : 'All Channels & Categories'}</option>
                <option value="text">{isAr ? 'الرومات الكتابية فقط' : 'Text Channels Only'}</option>
                <option value="voice">{isAr ? 'الرومات الصوتية فقط' : 'Voice Channels Only'}</option>
                <option value="categories">{isAr ? 'التصنيفات (Categories) فقط' : 'Categories Only'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                {isAr ? 'بادئة مخصصة (اختياري)' : 'Custom Prefix (optional)'}
              </label>
              <input
                type="text"
                value={decorCustomPrefix}
                onChange={(e) => setDecorCustomPrefix(e.target.value)}
                placeholder="💎・"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              />
            </div>
          </div>

          {decorPreview.length > 0 && (
            <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-1.5">
              <div className="text-xs font-bold text-[var(--text-primary)]">
                {isAr ? 'الرومات التي تمت زخرفتها:' : 'Updated Channels Preview:'}
              </div>
              {decorPreview.map((line, idx) => (
                <div key={idx} className="text-xs font-mono text-[var(--text-muted)]" dir="ltr">
                  {line}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. SERVER TEMPLATE BUILDER */}
      {activeTool === 'serverbuilder' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>
                  {isAr
                    ? 'منشئ السيرفرات التلقائي (كميونتي / أكاديمية / مجتمع / روبلوكس)'
                    : 'Automated Server Template Builder'}
                </span>
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {isAr
                  ? 'ينشئ الرتب والأقسام والرومات تلقائياً داخل سيرفرك بنقرة واحدة.'
                  : 'Creates structured roles, categories, and channels automatically.'}
              </p>
            </div>
            <button
              type="button"
              disabled={builderRunning}
              onClick={handleBuildServer}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer disabled:opacity-50"
            >
              {builderRunning ? '...' : isAr ? 'بناء وتجهيز السيرفر الآن' : 'Build Server Now'}
            </button>
          </div>

          {renderTokenBar(true)}

          <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  {isAr ? 'اختر السيرفر الهدف' : 'Target Guild'}
                </label>
                <select
                  value={builderGuildId}
                  onChange={(e) => setBuilderGuildId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                >
                  <option value="">{isAr ? 'اختر السيرفر...' : 'Select guild...'}</option>
                  {allGuilds.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2.5 text-xs text-red-400 cursor-pointer pt-5">
                <input
                  type="checkbox"
                  checked={builderClearExisting}
                  onChange={(e) => setBuilderClearExisting(e.target.checked)}
                />
                <span>
                  {isAr
                    ? 'حذف الرومات الحالية قبل البناء (تنظيف كامل)'
                    : 'Clear existing channels before building'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {serverPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setBuilderPresetId(preset.id)}
                  className={`p-4 rounded-xl border text-start cursor-pointer transition-colors ${
                    builderPresetId === preset.id
                      ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                  }`}
                >
                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    {isAr ? preset.nameAr : preset.nameEn}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-1">
                    {preset.roles.length} {isAr ? 'رتب' : 'roles'} · {preset.categories.length}{' '}
                    {isAr ? 'أقسام' : 'categories'}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. LINK SAFETY & OWN BOT TOKEN CHECKER */}
      {activeTool === 'linkcheck' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form
            onSubmit={handleCheckLink}
            className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-3"
          >
            <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[var(--brand-accent)]" />
              <span>{isAr ? 'فاحص أمان الروابط والتحويلات' : 'Safe URL & Redirect Inspector'}</span>
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {isAr
                ? 'يفحص حالة SSL، إعادة التوجيه، زمن الاستجابة، وتحذيرات الروابط المشبوهة بأمان تام.'
                : 'Checks HTTPS status, redirects, latency, and suspicious domain signals safely.'}
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="https://example.com"
                className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                dir="ltr"
              />
              <button
                type="submit"
                disabled={linkChecking}
                className="px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer disabled:opacity-50"
              >
                {linkChecking ? '...' : isAr ? 'فحص الرابط' : 'Check Link'}
              </button>
            </div>
            {linkResult && (
              <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--text-primary)]">HTTP {linkResult.statusCode}</span>
                  <span className={linkResult.https ? 'text-emerald-400 font-semibold' : 'text-amber-400'}>
                    {linkResult.https ? '🔒 HTTPS Safe' : '⚠️ HTTP'} · {linkResult.latencyMs}ms
                  </span>
                </div>
                <div className="font-mono text-[11px] text-[var(--text-muted)] break-all" dir="ltr">
                  Final: {linkResult.finalUrl}
                </div>
                {linkResult.warnings.map((w, idx) => (
                  <div key={idx} className="text-amber-400 text-[11px]">
                    ⚠️ {w}
                  </div>
                ))}
                {linkResult.error && <div className="text-red-400 text-[11px]">{linkResult.error}</div>}
              </div>
            )}
          </form>

          <form
            onSubmit={handleCheckBotToken}
            className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-3"
          >
            <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[var(--brand-accent)]" />
              <span>{isAr ? 'فاحص صحة توكن البوت وصلاحياته' : 'Discord Bot Token Health Inspector'}</span>
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {isAr
                ? 'تحقق من صلاحية توكن بوتك، عدد السيرفرات، حالة Message Content Intent، ورابط الدعوة.'
                : 'Verify your own bot token validity, guild count, Message Content Intent, and invite link.'}
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={botTokenInput}
                onChange={(e) => setBotTokenInput(e.target.value)}
                placeholder="Bot Token..."
                className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                dir="ltr"
              />
              <button
                type="submit"
                disabled={botTokenChecking}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {botTokenChecking ? '...' : isAr ? 'فحص التوكن' : 'Verify Bot'}
              </button>
            </div>
            {botTokenResult && (
              <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs space-y-2">
                {botTokenResult.ok && botTokenResult.bot ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {botTokenResult.bot.avatarUrl && (
                          <img
                            src={botTokenResult.bot.avatarUrl}
                            alt={botTokenResult.bot.username}
                            className="w-8 h-8 rounded-full"
                          />
                        )}
                        <div>
                          <div className="font-bold text-[var(--text-primary)]">
                            {botTokenResult.bot.username}
                          </div>
                          <div className="font-mono text-[11px] text-[var(--text-muted)]">
                            {botTokenResult.bot.guildsCount} {isAr ? 'سيرفر' : 'guilds'} · Message Intent:{' '}
                            {botTokenResult.bot.messageContentIntent ? '✅' : '❌'}
                          </div>
                        </div>
                      </div>
                      <a
                        href={botTokenResult.bot.inviteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[var(--brand-accent)] rounded-lg"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>{isAr ? 'دعوة البوت' : 'Invite'}</span>
                      </a>
                    </div>
                  </>
                ) : (
                  <div className="text-red-400">{botTokenResult.error}</div>
                )}
              </div>
            )}
          </form>
        </div>
      )}

      {/* 7. LIVE-VERIFIED RARE USERNAME GENERATOR */}
      {activeTool === 'usergen' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>
                  {isAr
                    ? 'صيد وتوليد اليوزرات المتاحة 100% (فحص Discord الحقيقي المباشر)'
                    : '100% Live-Verified Available Discord Username Generator'}
                </span>
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {isAr
                  ? 'يفحص كل يوزر مباشرة عبر خوادم Discord الحقيقية ولا يعرض إلا اليوزرات المتاحة بنسبة 100% للتسجيل الفوري.'
                  : 'Checks every candidate live against Discord servers and returns only 100% available handles.'}
              </p>
            </div>
            <button
              type="button"
              disabled={genLoading}
              onClick={handleGenerateUsernames}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] rounded-lg cursor-pointer disabled:opacity-50"
            >
              {genLoading
                ? isAr
                  ? 'جاري الفحص المباشر...'
                  : 'Checking Discord...'
                : isAr
                  ? 'توليد وفحص يوزرات متاحة 100%'
                  : 'Find Available Handles'}
            </button>
          </div>

          {renderTokenBar(false)}

          <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] flex flex-wrap gap-3 items-center">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                {isAr ? 'الطول:' : 'Length:'}
              </span>
              {([3, 4, 5] as const).map((len) => (
                <button
                  key={len}
                  type="button"
                  onClick={() => setGenLength(len)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg border cursor-pointer ${
                    genLength === len
                      ? 'bg-[var(--brand-accent)] text-white border-[var(--brand-accent)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                  }`}
                >
                  {len === 3 ? (isAr ? 'شبه ثلاثي (3)' : '3-char') : len === 4 ? (isAr ? 'رباعي (4)' : '4-char') : isAr ? 'خماسي (5)' : '5-char'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                {isAr ? 'النمط:' : 'Style:'}
              </span>
              {(
                [
                  { id: 'clean', ar: 'أحرف متناغمة', en: 'Clean' },
                  { id: 'semi', ar: 'شبه ثلاثي (نقطة)', en: 'Semi-Dot' },
                  { id: 'underscore', ar: 'بشرطة (_)', en: 'Underscore' },
                  { id: 'numeric', ar: 'أحرف وأرقام', en: 'Alpha-Num' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setGenStyle(st.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                    genStyle === st.id
                      ? 'bg-[var(--brand-accent)] text-white border-[var(--brand-accent)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                  }`}
                >
                  {isAr ? st.ar : st.en}
                </button>
              ))}
            </div>

            {genMeta && (
              <div className="text-[11px] text-emerald-400 font-semibold ms-auto">
                {isAr
                  ? `فحص: ${genMeta.checkedCount ?? genIdeas.length} · المصدر: ${genMeta.verifiedBy || 'Discord API'}`
                  : `Checked: ${genMeta.checkedCount ?? genIdeas.length} · Source: ${genMeta.verifiedBy || 'Discord API'}`}
              </div>
            )}
          </div>

          {genIdeas.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {genIdeas.map((item) => (
                <button
                  key={item.handle}
                  type="button"
                  onClick={() => handleCopyHandle(item.handle)}
                  className={`p-3 rounded-xl border hover:border-[var(--brand-accent)] flex items-center justify-between gap-2 cursor-pointer ${
                    item.verifiedAvailable
                      ? 'border-emerald-500/40 bg-emerald-500/5'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-soft)]'
                  }`}
                >
                  <div className="text-start">
                    <div className="text-sm font-mono font-bold text-[var(--text-primary)]" dir="ltr">
                      {item.handle}
                    </div>
                    <div className="text-[10px] text-emerald-400 font-semibold">
                      {item.verifiedAvailable
                        ? isAr
                          ? '✓ متاح 100%'
                          : '✓ 100% Available'
                        : item.pattern}
                    </div>
                  </div>
                  {copiedHandle === item.handle ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Custom User-Typed Username Live Checker */}
          <form
            onSubmit={handleCheckCustomUsernames}
            className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-3"
          >
            <div>
              <h4 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Search className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>
                  {isAr
                    ? 'فحص يوزر تكتبه بنفسك (تأكد إن كان متاحاً أم لا)'
                    : 'Check Your Own Typed Username(s)'}
                </span>
              </h4>
              <p className="text-xs text-[var(--text-muted)]">
                {isAr
                  ? 'اكتب اليوزر الذي تريده (أو عدة يوزرات مفصولة بمسافة أو فاصلة) وسيتم فحصه مباشرة عبر خوادم Discord الحقيقية.'
                  : 'Type one or more Discord handles (separated by spaces or commas) to verify real-time availability.'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={customCheckInput}
                onChange={(e) => setCustomCheckInput(e.target.value)}
                placeholder={isAr ? 'مثال: iraq, baghdad.iq, v_x1' : 'e.g. iraq, baghdad.iq, v_x1'}
                className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                dir="ltr"
              />
              <button
                type="submit"
                disabled={customCheckLoading}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {customCheckLoading
                  ? isAr
                    ? 'جاري الفحص...'
                    : 'Checking...'
                  : isAr
                    ? 'فحص توفر اليوزر الآن'
                    : 'Check Availability'}
              </button>
            </div>

            {customCheckResults.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {customCheckResults.map((resItem) => (
                  <div
                    key={resItem.handle}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                      !resItem.validSyntax
                        ? 'border-amber-500/40 bg-amber-500/10'
                        : resItem.available
                          ? 'border-emerald-500/40 bg-emerald-500/10'
                          : 'border-red-500/30 bg-red-500/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-mono font-bold text-[var(--text-primary)] truncate" dir="ltr">
                        @{resItem.handle}
                      </div>
                      <div
                        className={`text-[11px] font-semibold ${
                          !resItem.validSyntax
                            ? 'text-amber-300'
                            : resItem.available
                              ? 'text-emerald-400'
                              : 'text-red-400'
                        }`}
                      >
                        {!resItem.validSyntax
                          ? `⚠️ ${resItem.reason || (isAr ? 'صيغة غير صالحة' : 'Invalid syntax')}`
                          : resItem.rateLimited
                            ? isAr
                              ? '⏳ أضف توكن لتأكيد الفحص'
                              : '⏳ Add User Token to verify'
                            : resItem.available
                              ? isAr
                                ? '✅ متاح 100% للتسجيل'
                                : '✅ 100% Available'
                              : isAr
                                ? '❌ مأخوذ بالفعل'
                                : '❌ Already Taken'}
                      </div>
                    </div>
                    {resItem.validSyntax && resItem.available && (
                      <button
                        type="button"
                        onClick={() => handleCopyHandle(resItem.handle)}
                        className="p-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer shrink-0"
                        title={isAr ? 'نسخ' : 'Copy'}
                      >
                        {copiedHandle === resItem.handle ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
