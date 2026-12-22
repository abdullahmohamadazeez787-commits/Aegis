import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Cloud,
  Database,
  FileText,
  Globe,
  Languages,
  LayoutGrid,
  Link2,
  Menu,
  Palette,
  Server,
  ShoppingBag,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import type { Locale, NavSection, PublicUser } from '../types/cloud';
import { COPY, LOCALE_OPTIONS, pickText } from '../data/i18n';

interface NavbarProps {
  locale: Locale;
  activeSection: NavSection;
  user: PublicUser | null;
  onNavigate: (section: NavSection) => void;
  onChangeLocale: (next: Locale) => void;
}

export function Navbar({ locale, activeSection, user, onNavigate, onChangeLocale }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const launcherRef = useRef<HTMLDivElement | null>(null);
  const langRef = useRef<HTMLDivElement | null>(null);
  const t = COPY[locale];

  const links: { id: NavSection; label: string }[] = [
    { id: 'home', label: t.nav.home },
    { id: 'host', label: t.nav.host },
    { id: 'free-host', label: t.nav.freeHost },
    { id: 'maker', label: t.nav.maker },
    { id: 'design', label: t.nav.design },
    { id: 'tools', label: t.nav.tools },
  ];

  const appTiles: {
    id: NavSection;
    title: string;
    subtitle: string;
    icon: typeof Cloud;
  }[] = [
    { id: 'free-host', title: 'Free Host', subtitle: pickText(locale, { ar: 'استضافة مجانية', ku: 'خۆڕایی', en: 'Free Nodes', tr: 'Ücretsiz', fr: 'Gratuit' }), icon: Cloud },
    { id: 'design', title: 'Design', subtitle: t.apps.design, icon: Palette },
    { id: 'tools', title: 'Tools', subtitle: t.nav.tools, icon: Wrench },
    { id: 'host', title: 'Host', subtitle: pickText(locale, { ar: 'الخوادم والمواقع', ku: 'سێرڤەر', en: 'Cloud Host', tr: 'Hosting', fr: 'Cloud' }), icon: Server },
    { id: 'maker', title: 'Maker', subtitle: pickText(locale, { ar: 'صانع البوتات', ku: 'بۆت', en: 'Bot Maker', tr: 'Botlar', fr: 'Bots' }), icon: Bot },
    { id: 'home', title: 'ايجيس', subtitle: t.nav.home, icon: Globe },
    { id: 'account', title: 'Account', subtitle: t.nav.account, icon: UserCheck },
    { id: 'cv', title: 'CV', subtitle: t.apps.cv, icon: FileText },
    { id: 'x', title: 'X', subtitle: t.apps.x, icon: Link2 },
    { id: 'store', title: 'Store', subtitle: t.apps.store, icon: ShoppingBag },
    { id: 'database', title: 'Database', subtitle: t.apps.database, icon: Database },
  ];

  const currentLangMeta = LOCALE_OPTIONS.find((l) => l.code === locale) || LOCALE_OPTIONS[0];

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (launcherRef.current && !launcherRef.current.contains(e.target as Node)) {
        setLauncherOpen(false);
      }
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLauncherOpen(false);
        setLangOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const handleNav = (id: NavSection) => {
    onNavigate(id);
    setMobileOpen(false);
    setLauncherOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-6 py-4">
        {/* Zone 1: Official ايجيس Logo + Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
        >
          <img
            src="/assets/aistudio/7cbe0d6d1db7ed70_0a8f399d.webp"
            alt="ايجيس"
            className="w-8 h-8 rounded-lg object-cover border border-red-500/40 shrink-0"
          />
          <span>{t.brand}</span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-[var(--text-muted)]">
          {links.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNav(link.id)}
                className={`whitespace-nowrap shrink-0 cursor-pointer pb-0.5 transition-colors border-b ${
                  isActive
                    ? 'text-[var(--text-primary)] border-[var(--brand-accent)] font-semibold'
                    : 'border-transparent hover:text-[var(--text-primary)]'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language Picker + App Launcher + Account CTA */}
        <div className="flex items-center gap-2 shrink-0 relative">
          {/* 5-Language Dropdown */}
          <div className="relative" ref={langRef}>
            <button
              type="button"
              aria-label="Language"
              onClick={() => setLangOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 h-10 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-red-400" />
              <span>{currentLangMeta.shortLabel}</span>
            </button>
            {langOpen && (
              <div className="absolute top-12 end-0 w-44 rounded-xl border border-red-400/30 bg-[#14080c]/95 backdrop-blur-md p-1.5 shadow-2xl z-50 space-y-0.5">
                {LOCALE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      onChangeLocale(opt.code);
                      setLangOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      locale === opt.code
                        ? 'bg-red-600 text-white'
                        : 'text-rose-100 hover:bg-white/10'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span className="text-[10px] opacity-80">{opt.shortLabel}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative" ref={launcherRef}>
            <button
              type="button"
              aria-label={t.apps.launcherTitle}
              title={t.apps.launcherTitle}
              onClick={() => setLauncherOpen((prev) => !prev)}
              className={`inline-flex items-center justify-center w-10 h-10 rounded-lg border transition-colors cursor-pointer ${
                launcherOpen
                  ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/20 text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>

            {launcherOpen && (
              <div className="absolute top-12 end-0 w-[min(92vw,540px)] rounded-2xl border border-red-400/30 bg-[#14080c]/95 backdrop-blur-md p-4 shadow-2xl z-50 space-y-3">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-rose-100">{t.apps.launcherTitle}</span>
                  <span className="text-[11px] font-mono text-rose-300/80" dir="ltr">
                    ايجيس Ecosystem
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {appTiles.map((tile) => {
                    const Icon = tile.icon;
                    const isCurrent = activeSection === tile.id;
                    return (
                      <button
                        key={tile.id}
                        type="button"
                        onClick={() => handleNav(tile.id)}
                        className={`frost-tile rounded-xl p-3 flex flex-col items-center justify-center text-center gap-1.5 transition-all cursor-pointer min-h-[82px] ${
                          isCurrent ? 'ring-2 ring-red-400' : ''
                        }`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center text-rose-100">
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-bold text-white leading-tight" dir="ltr">
                          {tile.title}
                        </span>
                        <span className="text-[10px] text-rose-200/80 truncate max-w-full">
                          {tile.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleNav('account')}
            className="px-4 py-2 text-xs font-semibold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            {user ? `${t.nav.account} · ${user.balance.toFixed(2)} AGC` : t.nav.signIn}
          </button>

          <button
            type="button"
            aria-label="Toggle Menu"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-4 space-y-2">
          {links.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => handleNav(link.id)}
              className={`block w-full text-start py-2.5 px-3 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                activeSection === link.id
                  ? 'bg-[var(--bg-soft)] text-[var(--text-primary)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {link.label}
            </button>
          ))}
          <div className="pt-2 border-t border-[var(--border-hairline)] grid grid-cols-2 gap-2">
            {(
              [
                { id: 'database', label: t.apps.database },
                { id: 'store', label: t.apps.store },
                { id: 'x', label: t.apps.x },
                { id: 'cv', label: t.apps.cv },
              ] as const
            ).map((extra) => (
              <button
                key={extra.id}
                type="button"
                onClick={() => handleNav(extra.id)}
                className={`py-2 px-3 rounded-lg text-xs font-medium text-start border cursor-pointer ${
                  activeSection === extra.id
                    ? 'border-[var(--brand-accent)] bg-[var(--bg-soft)] text-[var(--text-primary)]'
                    : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                }`}
              >
                {extra.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
