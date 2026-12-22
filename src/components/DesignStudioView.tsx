import { useState } from 'react';
import { Droplets, Eraser, Maximize2, Package, Palette, Sparkles } from 'lucide-react';
import type { Locale } from '../types/cloud';
import { COPY } from '../data/i18n';
import { PackageCreatorStudio } from './tools/PackageCreatorStudio';
import { PackageTextTab } from './tools/PackageTextTab';
import { ImageDesignTools, type ImageDesignToolMode } from './tools/ImageDesignTools';

export type DesignStudioTab = 'createpack' | 'packagetext' | ImageDesignToolMode;

interface DesignStudioViewProps {
  locale: Locale;
  initialTab?: DesignStudioTab;
}

export function DesignStudioView({ locale, initialTab = 'createpack' }: DesignStudioViewProps) {
  const t = COPY[locale];
  const [activeTab, setActiveTab] = useState<DesignStudioTab>(initialTab);

  const tabs: Array<{ id: DesignStudioTab; label: string; icon: typeof Palette }> = [
    { id: 'createpack', label: t.design.tabs.createpack, icon: Package },
    { id: 'packagetext', label: t.design.tabs.packagetext, icon: Palette },
    { id: 'enhance', label: t.design.tabs.enhance, icon: Sparkles },
    { id: 'rembg', label: t.design.tabs.rembg, icon: Eraser },
    { id: 'blur', label: t.design.tabs.blur, icon: Droplets },
    { id: 'resize', label: t.design.tabs.resize, icon: Maximize2 },
  ];

  return (
    <section className="mx-auto max-w-[1200px] px-6 py-10 space-y-6">
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-2">
        <h1 className="text-2xl font-extrabold text-[var(--text-primary)]">{t.design.heading}</h1>
        <p className="text-sm text-[var(--text-muted)] max-w-3xl">{t.design.subheading}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-hairline)] pb-4">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] text-white'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div>
        {activeTab === 'createpack' ? (
          <PackageCreatorStudio locale={locale} />
        ) : activeTab === 'packagetext' ? (
          <PackageTextTab locale={locale} />
        ) : (
          <ImageDesignTools locale={locale} mode={activeTab} />
        )}
      </div>
    </section>
  );
}
