import type { NavSection, ToolTab, UserWorkspaceSnapshot } from '../types/cloud';
import { getMemoryToken } from './api';

const RESUME_STORAGE_KEY = 'iraq_cloud_resume_v1';

export type ResumableAccountTab =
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

export interface ResumeState {
  userId?: string;
  section: NavSection;
  accountTab?: ResumableAccountTab;
  toolsTab?: ToolTab;
  selectedBotId?: string;
  selectedServiceId?: string;
  selectedSavedTokenId?: string;
  lastAiRecordId?: string;
  labelAr: string;
  labelEn: string;
  updatedAt: string;
}

export function getResumeDestinationLabel(
  partial: Pick<ResumeState, 'section' | 'accountTab' | 'toolsTab'>
): { labelAr: string; labelEn: string } {
  if (partial.section === 'tools') {
    const map: Record<ToolTab, { ar: string; en: string }> = {
      vr: { ar: 'وضع VR / نظارة ميتا الحقيقية', en: 'Real Meta Quest VR Status' },
      status: { ar: 'حالة الحساب (Streaming / Playing)', en: 'Account Status (Streaming / Playing)' },
      voicepin: { ar: 'تثبيت الحساب في الفويس 24/7', en: '24/7 Voice Channel Pin' },
      quests: { ar: 'إكمال مهام دسكورد كويست', en: 'Discord Quests Runner' },
      badges: { ar: 'إشارات الحساب والـ HypeSquad', en: 'Discord Badges & HypeSquad' },
      stats: { ar: 'إحصائيات السيرفر الحية', en: 'Live Server Statistics' },
      emojipack: { ar: 'منشئ 750 إيموجي وتحميل ZIP', en: '750 Emoji Studio & ZIP' },
      channeldecor: { ar: 'مزخرف رومات دسكورد', en: 'Channel Name Decorator' },
      serverbuilder: { ar: 'منشئ السيرفرات الجاهزة', en: 'Server Template Builder' },
      dmclean: { ar: 'تنظيف رسائل الخاص بأمان', en: 'Safe DM Message Cleaner' },
      linkcheck: { ar: 'فاحص الروابط وتوكن البوت', en: 'Link & Bot Token Checker' },
      usergen: { ar: 'مولد اليوزرات النادرة (3-5 أحرف)', en: 'Rare Username Generator' },
      videodl: { ar: 'تحميل فيديو بدون علامة مائية', en: 'No-Watermark Video Downloader' },
      packagetext: { ar: 'استوديو الكتابة على البنر والصور', en: 'Banner & Image Text Studio' },
      codegen: { ar: 'صانع الكودات البرمجية', en: 'AI Code Generator' },
      roblox: { ar: 'صانع مابات وكودات روبلوكس', en: 'Roblox Map & Luau Studio' },
      leave: { ar: 'خدمات دسكورد (مغادرة السيرفرات)', en: 'Discord Services (Leave Guilds)' },
      cloner: { ar: 'ناسخ السيرفرات الكامل (300+ رتبة)', en: 'Full Server Cloner (300+ Roles)' },
      vault: { ar: 'خزنة التوكنات المحفوظة', en: 'Saved Token Vault' },
      embed: { ar: 'منشئ Embed و Webhook', en: 'Embed & Webhook Builder' },
      network: { ar: 'فاحص DNS والمنافذ', en: 'DNS & Port Checker' },
      formatter: { ar: 'منسق JSON و .env', en: 'JSON & .env Formatter' },
      cron: { ar: 'مولد أوامر Cron', en: 'Cron & Startup Generator' },
    };
    const sub = partial.toolsTab ? map[partial.toolsTab] : null;
    return sub
      ? { labelAr: sub.ar, labelEn: sub.en }
      : { labelAr: 'الأدوات وخدمات دسكورد', labelEn: 'Tools & Discord Services' };
  }

  if (partial.section === 'account') {
    const map: Record<ResumableAccountTab, { ar: string; en: string }> = {
      overview: { ar: 'لوحة تحكم حسابي', en: 'Account Console' },
      bots: { ar: 'إدارة البوتات والميوزك', en: 'Bot & Music Console' },
      services: { ar: 'خوادم الاستضافة والملفات', en: 'Hosting & File Manager' },
      billing: { ar: 'المحفظة والفواتير', en: 'Wallet & Billing' },
      tickets: { ar: 'تذاكر الدعم الفني', en: 'Support Tickets' },
      messages: { ar: 'الرسائل الخاصة', en: 'Private Inbox' },
      linked: { ar: 'الحسابات المرتبطة', en: 'Linked Accounts' },
      memberships: { ar: 'العضويات والباقات', en: 'Memberships' },
      security: { ar: 'الأمان والتحقق 2FA', en: 'Security & 2FA' },
      preferences: { ar: 'التفضيلات', en: 'Preferences' },
      owner: { ar: 'لوحة المالك', en: 'Owner Console' },
    };
    const sub = partial.accountTab ? map[partial.accountTab] : null;
    return sub
      ? { labelAr: sub.ar, labelEn: sub.en }
      : { labelAr: 'لوحة تحكم حسابي', labelEn: 'Account Console' };
  }

  const sectionLabels: Record<NavSection, { ar: string; en: string }> = {
    home: { ar: 'الرئيسية', en: 'Home' },
    host: { ar: 'استضافة السيرفرات', en: 'AEGIS Host' },
    'free-host': { ar: 'الاستضافة المجانية', en: 'AEGIS Free Host' },
    maker: { ar: 'صانع البوتات (Maker)', en: 'AEGIS Maker' },
    tools: { ar: 'الأدوات العامة', en: 'General Tools' },
    design: { ar: 'خدمات التصميم', en: 'Design Studio' },
    database: { ar: 'قواعد البيانات السحابية', en: 'AEGIS Database' },
    store: { ar: 'متجر السكربتات', en: 'AEGIS Store' },
    x: { ar: 'اختصار الروابط والأكواد', en: 'AEGIS X' },
    cv: { ar: 'السيرة الذاتية للمطور', en: 'AEGIS CV' },
    account: { ar: 'حسابي السحابي', en: 'Account Console' },
  };
  const info = sectionLabels[partial.section];
  return { labelAr: info.ar, labelEn: info.en };
}

export function readResumeState(): ResumeState | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(RESUME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ResumeState>;
    if (!parsed || !parsed.section || parsed.section === 'home') return null;
    const fallbackLabels = getResumeDestinationLabel({
      section: parsed.section,
      accountTab: parsed.accountTab,
      toolsTab: parsed.toolsTab,
    });
    return {
      userId: parsed.userId,
      section: parsed.section,
      accountTab: parsed.accountTab,
      toolsTab: parsed.toolsTab,
      selectedBotId: parsed.selectedBotId,
      selectedServiceId: parsed.selectedServiceId,
      selectedSavedTokenId: parsed.selectedSavedTokenId,
      lastAiRecordId: parsed.lastAiRecordId,
      labelAr: parsed.labelAr || fallbackLabels.labelAr,
      labelEn: parsed.labelEn || fallbackLabels.labelEn,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

let serverSyncTimer: number | null = null;

function buildServerSnapshot(state: ResumeState): UserWorkspaceSnapshot {
  return {
    section: state.section,
    accountTab: state.accountTab,
    toolsTab: state.toolsTab,
    selectedBotId: state.selectedBotId,
    selectedServiceId: state.selectedServiceId,
    selectedSavedTokenId: state.selectedSavedTokenId,
    lastAiRecordId: state.lastAiRecordId,
    labelAr: state.labelAr,
    labelEn: state.labelEn,
    updatedAt: state.updatedAt,
  };
}

export async function syncResumeToServer(state: ResumeState | null, keepalive = false): Promise<boolean> {
  if (!state || state.section === 'home') return false;
  if (typeof window === 'undefined' || !getMemoryToken()) return false;
  try {
    const res = await fetch('/api/workspace/state', {
      method: 'POST',
      keepalive,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getMemoryToken()}`,
      },
      body: JSON.stringify(buildServerSnapshot(state)),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function scheduleServerWorkspaceSync(state: ResumeState | null): void {
  if (!state || state.section === 'home' || !getMemoryToken()) return;
  if (typeof window === 'undefined') return;
  if (serverSyncTimer !== null) {
    window.clearTimeout(serverSyncTimer);
  }
  serverSyncTimer = window.setTimeout(() => {
    serverSyncTimer = null;
    void syncResumeToServer(state, false);
  }, 550);
}

export function flushWorkspaceKeepalive(override?: ResumeState | null): void {
  const snap = override || readResumeState();
  if (!snap || snap.section === 'home') return;
  void syncResumeToServer(snap, true);
}

export function hydrateResumeFromServer(
  serverSnap?: UserWorkspaceSnapshot | null,
  currentUserId?: string
): ResumeState | null {
  try {
    const local = readResumeState();
    const localBelongsToOtherUser =
      Boolean(currentUserId && local?.userId && local.userId !== currentUserId);

    if (!serverSnap || !serverSnap.section || serverSnap.section === 'home') {
      return localBelongsToOtherUser ? null : local;
    }

    const localTime = local?.updatedAt ? new Date(local.updatedAt).getTime() : 0;
    const serverTime = serverSnap.updatedAt ? new Date(serverSnap.updatedAt).getTime() : 0;

    if (!local || localBelongsToOtherUser || serverTime >= localTime) {
      const normalized: ResumeState = {
        userId: currentUserId,
        section: serverSnap.section,
        accountTab: serverSnap.accountTab as ResumableAccountTab | undefined,
        toolsTab: serverSnap.toolsTab as ToolTab | undefined,
        selectedBotId: serverSnap.selectedBotId,
        selectedServiceId: serverSnap.selectedServiceId,
        selectedSavedTokenId: serverSnap.selectedSavedTokenId,
        lastAiRecordId: serverSnap.lastAiRecordId,
        labelAr:
          serverSnap.labelAr ||
          getResumeDestinationLabel({
            section: serverSnap.section,
            accountTab: serverSnap.accountTab as ResumableAccountTab | undefined,
            toolsTab: serverSnap.toolsTab as ToolTab | undefined,
          }).labelAr,
        labelEn:
          serverSnap.labelEn ||
          getResumeDestinationLabel({
            section: serverSnap.section,
            accountTab: serverSnap.accountTab as ResumableAccountTab | undefined,
            toolsTab: serverSnap.toolsTab as ToolTab | undefined,
          }).labelEn,
        updatedAt: serverSnap.updatedAt || new Date().toISOString(),
      };
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(normalized));
      }
      return normalized;
    }

    return local;
  } catch {
    return readResumeState();
  }
}

export function patchResumeState(patch: Partial<ResumeState>, skipServerSync = false): ResumeState | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const current = readResumeState();
    const targetSection = patch.section || current?.section || 'home';
    if (targetSection === 'home') return current;

    const nextAccountTab = 'accountTab' in patch ? patch.accountTab : current?.accountTab;
    const nextToolsTab = 'toolsTab' in patch ? patch.toolsTab : current?.toolsTab;
    const merged: ResumeState = {
      userId: 'userId' in patch ? patch.userId : current?.userId,
      section: targetSection,
      accountTab: nextAccountTab,
      toolsTab: nextToolsTab,
      selectedBotId: 'selectedBotId' in patch ? patch.selectedBotId : current?.selectedBotId,
      selectedServiceId:
        'selectedServiceId' in patch ? patch.selectedServiceId : current?.selectedServiceId,
      selectedSavedTokenId:
        'selectedSavedTokenId' in patch
          ? patch.selectedSavedTokenId
          : current?.selectedSavedTokenId,
      lastAiRecordId:
        'lastAiRecordId' in patch ? patch.lastAiRecordId : current?.lastAiRecordId,
      ...getResumeDestinationLabel({
        section: targetSection,
        accountTab: nextAccountTab,
        toolsTab: nextToolsTab,
      }),
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(merged));
    if (!skipServerSync) {
      scheduleServerWorkspaceSync(merged);
    }
    return merged;
  } catch {
    return null;
  }
}
