import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Cloud,
  Code2,
  Database,
  FileText,
  Gamepad2,
  Globe,
  History,
  Link2,
  Moon,
  Package,
  Radio,
  Server,
  ShoppingBag,
  Sun,
  Trophy,
} from 'lucide-react';
import type { Locale, NavSection, PublicUser, ThemeMode, ToolTab } from '../types/cloud';
import type { ResumeState } from '../lib/resume';
import { COPY } from '../data/i18n';
import { REGIONS } from '../data/catalog';

interface HomeViewProps {
  locale: Locale;
  theme: ThemeMode;
  user: PublicUser | null;
  resumeState?: ResumeState | null;
  onResumeLast?: () => void;
  onOpenToolTab?: (tab: ToolTab) => void;
  onToggleLocale: () => void;
  onToggleTheme: () => void;
  onNavigate: (section: NavSection) => void;
}

export function HomeView({
  locale,
  theme,
  user,
  resumeState,
  onResumeLast,
  onOpenToolTab,
  onToggleLocale,
  onToggleTheme,
  onNavigate,
}: HomeViewProps) {
  const t = COPY[locale];
  const ArrowIcon = locale === 'ar' ? ArrowLeft : ArrowRight;
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [hostImgFailed, setHostImgFailed] = useState(false);
  const [makerImgFailed, setMakerImgFailed] = useState(false);

  const cloudModules: {
    id: NavSection;
    title: string;
    domain: string;
    descAr: string;
    descEn: string;
    icon: typeof Database;
  }[] = [
    {
      id: 'database',
      title: 'AEGIS Database',
      domain: 'db.aegis-cloud.io',
      descAr: 'قواعد بيانات JSON و Key-Value مُدارة مع نقطة REST API فورية ومفتاح وصول.',
      descEn: 'Managed JSON & KV databases with instant REST API endpoints and keys.',
      icon: Database,
    },
    {
      id: 'store',
      title: 'AEGIS Store',
      domain: 'store.aegis-cloud.io',
      descAr: 'متجر القوالب والسكربتات وبوتات ديسكورد مع تثبيت بنقرة واحدة على خادمك.',
      descEn: 'Scripts, web templates, and bot packs with one-click deployment to your host.',
      icon: ShoppingBag,
    },
    {
      id: 'x',
      title: 'AEGIS X',
      domain: 'x.aegis-cloud.io',
      descAr: 'اختصار روابط سريع وحفظ مقاطع الأكواد والملفات النصية مع عداد زيارات حقيقي.',
      descEn: 'Fast custom short links and developer code pastes with real visit counters.',
      icon: Link2,
    },
    {
      id: 'cv',
      title: 'AEGIS CV',
      domain: 'cv.aegis-cloud.io',
      descAr: 'أنشئ صفحتك التعريفية وسيرتك الذاتية البرمجية الاحترافية برابط عام قابل للمشاركة.',
      descEn: 'Build and publish your developer portfolio and resume with a live public link.',
      icon: FileText,
    },
  ];

  const announcements = [
    {
      id: 'host' as const,
      titleAr: 'استضف المواقع والتطبيقات وسيرفرات الألعاب على AEGIS Host',
      titleEn: 'Host live websites, apps, and game servers on AEGIS Host',
      domain: 'host.aegis-cloud.io',
      icon: Server,
    },
    {
      id: 'free-host' as const,
      titleAr: 'استضافة مجانية للبوتات وسيرفرات الألعاب والمواقع (حتى 6 خوادم)',
      titleEn: 'Free hosting for Discord bots, Node.js apps, and game nodes (up to 6 servers)',
      domain: 'freehost.aegis-cloud.io',
      icon: Cloud,
    },
    {
      id: 'maker' as const,
      titleAr: 'اصنع بوتات ديسكورد وتيليجرام وشغّلها 24/7 مع AEGIS Maker',
      titleEn: 'Build and run live Discord & Telegram bots 24/7 on AEGIS Maker',
      domain: 'maker.aegis-cloud.io',
      icon: Bot,
    },
  ];

  return (
    <div className="space-y-16 pb-16">
      {/* Utility controls bar below top header (keeps header strictly 3-zone) */}
      <section className="mx-auto max-w-[1200px] px-6 pt-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-8 border-b border-[var(--border-hairline)]">
          <p className="text-xs font-medium text-[var(--text-muted)]">{t.hero.kicker}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleLocale}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{locale === 'ar' ? 'English' : 'العربية'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>
                {theme === 'dark'
                  ? locale === 'ar'
                    ? 'الوضع الفاتح'
                    : 'Light Mode'
                  : locale === 'ar'
                    ? 'الوضع الداكن'
                    : 'Dark Mode'}
              </span>
            </button>
          </div>
        </div>

        {/* Continue Where You Left Off ("أكمل من حيث تركت") */}
        {user && resumeState && onResumeLast && (
          <div className="mt-6 rounded-xl border border-[var(--brand-accent)]/40 bg-[var(--bg-surface)] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] flex items-center justify-center shrink-0">
                <History className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  {locale === 'ar' ? 'أكمل من حيث تركت' : 'Continue Where You Left Off'}
                </div>
                <div className="text-xs text-[var(--text-muted)] truncate">
                  {locale === 'ar'
                    ? `آخر مساحة عمل: ${resumeState.labelAr} · توكناتك محفوظة تلقائياً`
                    : `Last workspace: ${resumeState.labelEn} · Saved tokens preserved`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onResumeLast}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{locale === 'ar' ? 'أكمل من حيث تركت' : 'Resume Now'}</span>
              <ArrowIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Hero 2-column balanced split */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-8">
            <div className="space-y-5">
              <h1
                className="text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.12] tracking-tight text-[var(--text-primary)]"
                style={{ textWrap: 'balance' }}
              >
                {t.hero.title}
              </h1>
              <p className="text-base leading-relaxed text-[var(--text-muted)] max-w-[60ch]">
                {t.hero.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
              >
                <span>
                  {user
                    ? locale === 'ar'
                      ? 'فتح لوحة تحكم حسابي'
                      : 'Open Account Console'
                    : t.hero.ctaPrimary}
                </span>
                <ArrowIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('host')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
              >
                <span>{t.hero.ctaSecondary}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden border border-[var(--border-hairline)] bg-[#0b0608]">
              {!heroImgFailed ? (
                <img
                  src="/assets/aistudio/7cbe0d6d1db7ed70_0a8f399d.webp"
                  alt="ايجيس Official Winter Infrastructure"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[#19090d] to-[#300d16] text-[#fdf2f4]">
                  <Server className="w-10 h-10 mb-3 text-[#ef4444]" />
                  <span className="text-sm font-semibold">ايجيس Infrastructure</span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex items-end p-6">
                <div className="text-white space-y-1">
                  <div className="text-xs font-medium text-red-200/90">
                    {locale === 'ar'
                      ? 'بنية تحتية سحابية 24/7 · طابع كرسمس الشتوي · حماية Anycast'
                      : '24/7 Cloud Compute · Winter Holiday Edition · Anycast Protection'}
                  </div>
                  <div className="text-base font-semibold">
                    ايجيس — Host · Free Host · Maker · General Tools · Database · Store · X · CV
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column KPI strip below hero */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-[var(--border-hairline)] rounded-xl bg-[var(--bg-surface)] divide-y lg:divide-y-0 lg:divide-x rtl:lg:divide-x-reverse divide-[var(--border-hairline)]">
          {t.hero.stats.map((stat) => (
            <div key={stat.label} className="p-6 space-y-1.5">
              <div className="text-xs text-[var(--text-muted)]">{stat.label}</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Announcements Strip */}
      <section className="mx-auto max-w-[1200px] px-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            {locale === 'ar' ? 'إعلانات ومنتجات ايجيس' : 'ايجيس Platform Announcements'}
          </h2>
          <span className="text-xs text-[var(--text-muted)] font-mono" dir="ltr">
            Live 24/7 Services
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {announcements.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="frost-tile rounded-xl p-4 flex items-center justify-between gap-4 text-start transition-all cursor-pointer"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-semibold text-white leading-snug">
                    {locale === 'ar' ? item.titleAr : item.titleEn}
                  </div>
                  <div className="text-[11px] font-mono text-[#fca5a5]" dir="ltr">
                    {item.domain}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-[#fecaca] shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Ecosystem Bento Showcase */}
      <section className="mx-auto max-w-[1200px] px-6 space-y-8">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {t.ecosystem.heading}
          </h2>
          <p className="text-sm text-[var(--text-muted)]">{t.ecosystem.subheading}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* 01. AEGIS Host */}
          <div className="md:col-span-7 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden flex flex-col justify-between">
            <div className="grid grid-cols-1 sm:grid-cols-12 items-stretch h-full">
              <div className="sm:col-span-7 p-6 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="text-xs font-mono font-semibold text-[var(--brand-accent)]">
                    {t.ecosystem.items[0].num}
                  </div>
                  <h3 className="text-lg font-bold text-[var(--text-primary)]">
                    {t.ecosystem.items[0].title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                    {t.ecosystem.items[0].desc}
                  </p>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => onNavigate('host')}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{t.ecosystem.items[0].cta}</span>
                    <ArrowIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="sm:col-span-5 min-h-[200px] bg-[var(--bg-soft)]">
                {!hostImgFailed ? (
                  <img
                    src="/src/assets/images/host_server_node_1796740804386.jpg"
                    alt="AEGIS Host Compute Node"
                    referrerPolicy="no-referrer"
                    onError={() => setHostImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-6 text-[var(--text-muted)]">
                    <Server className="w-8 h-8" />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 02. AEGIS Free Host */}
          <div className="md:col-span-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="text-xs font-mono font-semibold text-[var(--brand-accent)]">
                {t.ecosystem.items[1].num}
              </div>
              <h3 className="text-lg font-bold text-[var(--text-primary)]">
                {t.ecosystem.items[1].title}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                {t.ecosystem.items[1].desc}
              </p>
              <div className="pt-2 text-xs text-[var(--text-muted)] flex flex-wrap gap-2">
                <span>Live HTML/JS</span>
                <span>·</span>
                <span>Node.js 22</span>
                <span>·</span>
                <span>PaperMC</span>
              </div>
            </div>
            <div>
              <button
                type="button"
                onClick={() => onNavigate('free-host')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{t.ecosystem.items[1].cta}</span>
                <ArrowIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 03. AEGIS Maker */}
          <div className="md:col-span-7 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden flex flex-col justify-between">
            <div className="grid grid-cols-1 sm:grid-cols-12 items-stretch h-full">
              <div className="sm:col-span-5 min-h-[200px] bg-[var(--bg-soft)]">
                {!makerImgFailed ? (
                  <img
                    src="/src/assets/images/maker_bot_module_1796740804305.jpg"
                    alt="AEGIS Bot Maker Modular Runtime"
                    referrerPolicy="no-referrer"
                    onError={() => setMakerImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-6 text-[var(--text-muted)]">
                    <Server className="w-8 h-8" />
                  </div>
                )}
              </div>
              <div className="sm:col-span-7 p-6 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="text-xs font-mono font-semibold text-[var(--brand-accent)]">
                    {t.ecosystem.items[2].num}
                  </div>
                  <h3 className="text-lg font-bold text-[var(--text-primary)]">
                    {t.ecosystem.items[2].title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                    {t.ecosystem.items[2].desc}
                  </p>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => onNavigate('maker')}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{t.ecosystem.items[2].cta}</span>
                    <ArrowIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 04. General Tools (الأدوات العامة) */}
          <div className="md:col-span-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="text-xs font-mono font-semibold text-[var(--brand-accent)]">
                {t.ecosystem.items[4].num}
              </div>
              <h3 className="text-lg font-bold text-[var(--text-primary)]">
                {t.ecosystem.items[4].title}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                {locale === 'ar'
                  ? 'تشغيل شارة نظارة ميتا VR الحقيقية، حالة الحساب 24/7، إكمال الكويستات، الكتابة على البكج، صانع الكودات ومابات روبلوكس، وخزنة التوكنات.'
                  : 'Real Meta Quest VR status, 24/7 Rich Presence, Quests Runner, Package Text Designer, AI Code & Roblox Studio, and Token Vault.'}
              </p>
              <div className="pt-2 flex flex-wrap gap-2">
                {onOpenToolTab && (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenToolTab('vr')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] hover:border-[var(--brand-accent)] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Radio className="w-3 h-3 text-[var(--brand-accent)]" />
                      <span>{locale === 'ar' ? 'نظارة ميتا VR' : 'Meta Quest VR'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenToolTab('status')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] hover:border-[var(--brand-accent)] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Radio className="w-3 h-3 text-[var(--brand-accent)]" />
                      <span>{locale === 'ar' ? 'حالة الحساب' : 'Account Status'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenToolTab('voicepin')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] hover:border-[var(--brand-accent)] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Radio className="w-3 h-3 text-emerald-400" />
                      <span>{locale === 'ar' ? 'تثبيت فويس 24/7' : '24/7 Voice Pin'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenToolTab('quests')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] hover:border-[var(--brand-accent)] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Trophy className="w-3 h-3 text-amber-400" />
                      <span>{locale === 'ar' ? 'مهام كويست' : 'Quests'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenToolTab('stats')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] hover:border-[var(--brand-accent)] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Server className="w-3 h-3 text-[var(--brand-accent)]" />
                      <span>{locale === 'ar' ? 'إحصائيات السيرفر' : 'Server Stats'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenToolTab('codegen')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] hover:border-[var(--brand-accent)] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Code2 className="w-3 h-3 text-[var(--brand-accent)]" />
                      <span>{locale === 'ar' ? 'صانع الكودات' : 'Code Studio'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenToolTab('roblox')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] hover:border-[var(--brand-accent)] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Gamepad2 className="w-3 h-3 text-[var(--brand-accent)]" />
                      <span>{locale === 'ar' ? 'مابات روبلوكس' : 'Roblox Studio'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('design')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] hover:border-[var(--brand-accent)] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Package className="w-3 h-3 text-red-400" />
                      <span>{t.nav.design}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
            <div>
              <button
                type="button"
                onClick={() => onNavigate('tools')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{t.ecosystem.items[4].cta}</span>
                <ArrowIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Dedicated Public Design Studio Card (خدمات التصميم) */}
        <div className="rounded-xl border border-red-500/30 bg-[var(--bg-surface)] p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-xs font-mono font-semibold text-[var(--brand-accent)]">
              {t.ecosystem.items[3].num}
            </div>
            <h3 className="text-lg font-bold text-[var(--text-primary)]">
              {t.ecosystem.items[3].title}
            </h3>
            <p className="text-sm text-[var(--text-muted)]">
              {t.ecosystem.items[3].desc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('design')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{t.ecosystem.items[3].cta}</span>
            <ArrowIcon className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Extended Cloud Services: Database, Store, AEGIS X, AEGIS CV */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {cloudModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.id}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-9 h-9 rounded-lg bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[11px] font-mono text-[var(--text-muted)]" dir="ltr">
                      {mod.domain}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">{mod.title}</h3>
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    {locale === 'ar' ? mod.descAr : mod.descEn}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate(mod.id)}
                  className="w-full py-2 px-3 text-xs font-semibold text-[var(--text-primary)] bg-[var(--bg-soft)] border border-[var(--border-hairline)] hover:border-[var(--brand-accent)] rounded-lg transition-colors cursor-pointer"
                >
                  {locale === 'ar' ? 'فتح الخدمة' : 'Open Service'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Network Edge Regions */}
      <section className="mx-auto max-w-[1200px] px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-[var(--text-primary)]">
              {locale === 'ar' ? 'مراكز البيانات والشبكة' : 'Global & Regional Edge Locations'}
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              {locale === 'ar'
                ? 'توجيه منخفض الكمون للمطورين واللاعبين في الشرق الأوسط وأوروبا وأمريكا.'
                : 'Low-latency routing engineered for Middle East, European, and global workloads.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {REGIONS.map((region) => (
            <div
              key={region.id}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span className="font-mono uppercase">{region.id}</span>
                <span className="font-mono tabular-nums text-[var(--text-primary)] font-semibold">
                  {region.pingEstimate}
                </span>
              </div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {locale === 'ar' ? region.nameAr : region.nameEn}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
