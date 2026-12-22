import { useEffect, useMemo, useState } from 'react';
import { Download, Palette, Search, Sparkles } from 'lucide-react';
import type {
  BrandingGradientStyle,
  BrandingIconSet,
  BrandingTemplateId,
  DesignPackColor,
  Locale,
} from '../../types/cloud';
import {
  BRANDING_ICON_CATALOG,
  BRANDING_TEMPLATES_CATALOG,
} from '../../data/brandingCatalog';
import { api } from '../../lib/api';

const TEMPLATE_CATEGORY_FILTERS: Array<{ id: string; labelAr: string; labelEn: string }> = [
  { id: 'all', labelAr: `الكل (${BRANDING_TEMPLATES_CATALOG.length})`, labelEn: `All (${BRANDING_TEMPLATES_CATALOG.length})` },
  { id: 'winter', labelAr: 'شتوي وكرسمس', labelEn: 'Winter & Xmas' },
  { id: 'bank', labelAr: 'بنوك وأرصدة', labelEn: 'Banks & Credit' },
  { id: 'system', labelAr: 'سيستم وبوتات', labelEn: 'System & Bots' },
  { id: 'store', labelAr: 'متاجر', labelEn: 'Stores' },
  { id: 'royal', labelAr: 'ملكي', labelEn: 'Royal' },
  { id: 'cyber', labelAr: 'سايبر', labelEn: 'Cyber' },
  { id: 'gaming', labelAr: 'ألعاب', labelEn: 'Gaming' },
  { id: 'community', labelAr: 'مجتمع', labelEn: 'Community' },
  { id: 'media', labelAr: 'سينما وميديا', labelEn: 'Media' },
  { id: 'minimal', labelAr: 'مينيمال', labelEn: 'Minimal' },
];

const DESIGNER_STYLES: Array<{ id: BrandingGradientStyle; labelAr: string; labelEn: string }> = [
  { id: 'silk', labelAr: 'حريري ناعم', labelEn: 'Silk Wave' },
  { id: 'neon', labelAr: 'نيون سايبر', labelEn: 'Neon Cyber' },
  { id: 'gold-luxury', labelAr: 'ملكي ذهبي', labelEn: 'Gold Luxury' },
  { id: 'duotone', labelAr: 'ثنائي اللون', labelEn: 'Duotone' },
  { id: 'minimal', labelAr: 'بسيط نظيف', labelEn: 'Minimal' },
];

interface PackageCreatorStudioProps {
  locale: Locale;
}

export function PackageCreatorStudio({ locale }: PackageCreatorStudioProps) {
  const isAr = locale === 'ar' || locale === 'ku';

  const [colors, setColors] = useState<DesignPackColor[]>([]);
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState('all');
  const [templateSearch, setTemplateSearch] = useState('');
  const [iconSearch, setIconSearch] = useState('');
  const [colorQuery, setColorQuery] = useState('');

  const [templateId, setTemplateId] = useState<BrandingTemplateId>('aegis-crimson-winter');
  const [iconSet, setIconSet] = useState<BrandingIconSet>('snowflake');
  const [selectedColor, setSelectedColor] = useState('#b91c1c');
  const [secondaryColor, setSecondaryColor] = useState('#3b0712');
  const [accentColor, setAccentColor] = useState('#fca5a5');
  const [borderColor, setBorderColor] = useState('#fecaca');
  const [textColor, setTextColor] = useState('#ffffff');
  const [bgColor, setBgColor] = useState('#0b0608');
  const [gradientStyle, setGradientStyle] = useState<BrandingGradientStyle>('silk');

  const [serverName, setServerName] = useState('AEGIS Winter');
  const [serverType, setServerType] = useState('WINTER EDITION');
  const [arabicTag, setArabicTag] = useState('شتاء إيجيس');
  const [stripText, setStripText] = useState('Rules / تذكرة الدعم');
  const [greetingText, setGreetingText] = useState('ايجيس');
  const [descriptionText, setDescriptionText] = useState(
    'Crimson Christmas & Winter edition community branding kit.'
  );

  const [generatingPack, setGeneratingPack] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [packPreview, setPackPreview] = useState<{
    color: DesignPackColor;
    sheetDataUrl: string;
    avatarDataUrl: string;
    bannerDataUrl: string;
    stripDataUrl?: string;
  } | null>(null);

  useEffect(() => {
    api
      .getDesignerColors()
      .then((res) => setColors(res.colors))
      .catch(() => undefined);
  }, []);

  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    return BRANDING_TEMPLATES_CATALOG.filter((tpl) => {
      if (templateCategoryFilter !== 'all' && tpl.category !== templateCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        tpl.nameAr.toLowerCase().includes(q) ||
        tpl.nameEn.toLowerCase().includes(q) ||
        tpl.defaultSub.toLowerCase().includes(q) ||
        tpl.id.toLowerCase().includes(q)
      );
    });
  }, [templateCategoryFilter, templateSearch]);

  const filteredIcons = useMemo(() => {
    const q = iconSearch.trim().toLowerCase();
    if (!q) return BRANDING_ICON_CATALOG;
    return BRANDING_ICON_CATALOG.filter(
      (ic) =>
        ic.labelAr.toLowerCase().includes(q) ||
        ic.labelEn.toLowerCase().includes(q) ||
        ic.category.toLowerCase().includes(q) ||
        ic.id.toLowerCase().includes(q)
    );
  }, [iconSearch]);

  const filteredColors = useMemo(() => {
    const q = colorQuery.trim().toLowerCase();
    if (!q) return colors;
    return colors.filter(
      (c) =>
        c.nameAr.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.primaryHex.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
    );
  }, [colors, colorQuery]);

  const selectBrandingTemplate = (tplId: BrandingTemplateId) => {
    const preset = BRANDING_TEMPLATES_CATALOG.find((t) => t.id === tplId) || BRANDING_TEMPLATES_CATALOG[0];
    const matchedColor = colors.find((c) => c.id === preset.defaultColorId);
    setTemplateId(preset.id);
    setServerName(preset.nameEn);
    setServerType(preset.defaultSub);
    setArabicTag(preset.nameAr);
    setStripText(preset.defaultStrip);
    setGreetingText(preset.defaultGreeting);
    setDescriptionText(isAr ? preset.descAr : preset.descEn);
    setIconSet(preset.defaultIcon);
    setGradientStyle(preset.defaultStyle);
    if (matchedColor) {
      setSelectedColor(matchedColor.primaryHex);
      setSecondaryColor(matchedColor.secondaryHex);
      setAccentColor(matchedColor.accentHex);
      setBorderColor(matchedColor.borderHex);
    } else {
      setSelectedColor('#dc2626');
      setSecondaryColor('#3b0712');
      setAccentColor('#fca5a5');
      setBorderColor('#fecaca');
    }
    setTextColor('#ffffff');
    setBgColor('#0b0608');
  };

  const buildDesignerPayload = () => ({
    serverName: serverName.trim() || 'AEGIS Server',
    serverType: serverType.trim() || 'COMMUNITY',
    templateId,
    iconSet,
    arabicTag: arabicTag.trim() || undefined,
    stripText: stripText.trim() || undefined,
    greetingText: greetingText.trim() || undefined,
    descriptionText: descriptionText.trim() || undefined,
    color: selectedColor,
    primaryHex: /^#[0-9a-fA-F]{6}$/.test(selectedColor) ? selectedColor : undefined,
    secondaryHex: /^#[0-9a-fA-F]{6}$/.test(secondaryColor) ? secondaryColor : undefined,
    accentHex: /^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : undefined,
    borderHex: /^#[0-9a-fA-F]{6}$/.test(borderColor) ? borderColor : undefined,
    textHex: /^#[0-9a-fA-F]{6}$/.test(textColor) ? textColor : undefined,
    bgHex: /^#[0-9a-fA-F]{6}$/.test(bgColor) ? bgColor : undefined,
    gradientStyle,
  });

  const handleGeneratePack = async () => {
    setGeneratingPack(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await api.generateDesignerPack(buildDesignerPayload());
      setPackPreview(res);
      setNotice(
        isAr
          ? 'تم إنشاء معاينة البكج الكامل بدون أي حقوق مائية.'
          : 'Watermark-free package preview rendered successfully.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Design generation failed');
    } finally {
      setGeneratingPack(false);
    }
  };

  const handleDownloadPackZip = async () => {
    setDownloadingZip(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const blob = await api.downloadDesignerZip(buildDesignerPayload());
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(serverName || 'server').toLowerCase().replace(/[^a-z0-9-_]+/g, '-')}-branding-pack.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setNotice(
        isAr
          ? 'تم تحميل ملف ZIP للبكج الكامل (الأفتار + البنر + الشريط + اللوحة) بدون حقوق.'
          : 'Full branding pack ZIP downloaded (watermark-free).'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ZIP download failed');
    } finally {
      setDownloadingZip(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="space-y-1">
          <h2 className="text-lg font-extrabold text-[var(--text-primary)] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--brand-accent)]" />
            <span>
              {isAr
                ? 'استوديو إنشاء بكجات السيرفرات (بدون حقوق وبدون بوت)'
                : 'Server Package Creator Studio (Watermark-Free)'}
            </span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] max-w-3xl">
            {isAr
              ? `كل أدوات إنشاء البكج الآن مباشرة في الموقع مجاناً للجميع: ${BRANDING_TEMPLATES_CATALOG.length} نموذجاً احترافياً، ${BRANDING_ICON_CATALOG.length} شعاراً جاهزاً، وأكثر من ${colors.length || 138} لوناً مع تحميل ملف ZIP كامل بدون أي حقوق مائية.`
              : `All package creation lives right here in the website: ${BRANDING_TEMPLATES_CATALOG.length} templates, ${BRANDING_ICON_CATALOG.length} vector logos, and ${colors.length || 138}+ colors with instant watermark-free ZIP export.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={generatingPack}
            onClick={() => void handleGeneratePack()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] rounded-lg cursor-pointer disabled:opacity-50"
          >
            <Palette className="w-3.5 h-3.5" />
            <span>{generatingPack ? '...' : isAr ? 'إنشاء ومعاينة البكج' : 'Render Preview'}</span>
          </button>
          <button
            type="button"
            disabled={downloadingZip}
            onClick={() => void handleDownloadPackZip()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloadingZip ? '...' : isAr ? 'تحميل البكج كامل (.zip)' : 'Download ZIP'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
          {errorMsg}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
          {notice}
        </div>
      )}

      {/* 1. Templates Grid */}
      <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[var(--text-primary)]">
            {isAr
              ? `1. اختر نموذج البكج (${BRANDING_TEMPLATES_CATALOG.length} نموذج):`
              : `1. Select Package Template (${BRANDING_TEMPLATES_CATALOG.length}):`}
          </span>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
            <input
              type="text"
              value={templateSearch}
              onChange={(e) => setTemplateSearch(e.target.value)}
              placeholder={isAr ? 'بحث في النماذج...' : 'Search templates...'}
              className="w-56 ps-8 pe-3 py-1.5 text-[11px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {TEMPLATE_CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setTemplateCategoryFilter(cat.id)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border cursor-pointer transition-colors ${
                templateCategoryFilter === cat.id
                  ? 'bg-[var(--brand-accent)] text-white border-[var(--brand-accent)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
              }`}
            >
              {isAr ? cat.labelAr : cat.labelEn}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[300px] overflow-y-auto p-1">
          {filteredTemplates.map((tpl) => {
            const active = templateId === tpl.id;
            const tplColor = colors.find((c) => c.id === tpl.defaultColorId);
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => selectBrandingTemplate(tpl.id)}
                className={`p-3 rounded-xl border text-start transition-all cursor-pointer ${
                  active
                    ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 ring-1 ring-[var(--brand-accent)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--brand-accent)]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {isAr ? tpl.nameAr : tpl.nameEn}
                  </span>
                  <span
                    className="w-4 h-4 rounded-full border border-white/30 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${tplColor?.primaryHex || '#dc2626'}, ${tplColor?.secondaryHex || '#3b0712'})`,
                    }}
                  />
                </div>
                <div className="text-[11px] text-[var(--text-muted)] leading-snug line-clamp-2">
                  {isAr ? tpl.descAr : tpl.descEn}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Editable Texts + Active Emblem */}
      <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-3">
        <div className="text-xs font-bold text-[var(--text-primary)]">
          {isAr ? '2. نصوص ومحتوى البكج:' : '2. Package Texts & Labels:'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
              {isAr ? 'الاسم الرئيسي' : 'Main Name'}
            </label>
            <input
              type="text"
              value={serverName}
              onChange={(e) => setServerName(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
              {isAr ? 'النوع / العنوان الفرعي' : 'Subtitle / Type'}
            </label>
            <input
              type="text"
              value={serverType}
              onChange={(e) => setServerType(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
              {isAr ? 'الوسم العربي (اختياري)' : 'Arabic Tag (Optional)'}
            </label>
            <input
              type="text"
              value={arabicTag}
              onChange={(e) => setArabicTag(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
              {isAr ? 'نص البانر السفلي' : 'Bottom Strip Text'}
            </label>
            <input
              type="text"
              value={stripText}
              onChange={(e) => setStripText(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
              {isAr ? 'عبارة الشارة / الترحيب' : 'Badge / Greeting'}
            </label>
            <input
              type="text"
              value={greetingText}
              onChange={(e) => setGreetingText(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
              {isAr ? 'الشعار النشط' : 'Active Emblem'}
            </label>
            <div className="px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--brand-accent)]/40 bg-[var(--bg-surface)] text-[var(--text-primary)] truncate">
              {(() => {
                const ic = BRANDING_ICON_CATALOG.find((x) => x.id === iconSet);
                return ic ? `${ic.labelAr} (${ic.labelEn})` : iconSet;
              })()}
            </div>
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
            {isAr ? 'الوصف الصغير داخل البنر' : 'Mini Description'}
          </label>
          <input
            type="text"
            value={descriptionText}
            onChange={(e) => setDescriptionText(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          />
        </div>
      </div>

      {/* 3. Vector Emblem Logos Picker */}
      <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[var(--text-primary)]">
            {isAr
              ? `3. اختر شعار البكج (${BRANDING_ICON_CATALOG.length} شعار جاهز):`
              : `3. Select Logo (${BRANDING_ICON_CATALOG.length} Vector Emblems):`}
          </span>
          <input
            type="text"
            value={iconSearch}
            onChange={(e) => setIconSearch(e.target.value)}
            placeholder={isAr ? 'بحث في الشعارات...' : 'Search logos...'}
            className="w-48 px-2.5 py-1 text-[11px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          />
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-1.5 max-h-[175px] overflow-y-auto p-0.5">
          {filteredIcons.map((ic) => {
            const active = iconSet === ic.id;
            return (
              <button
                key={ic.id}
                type="button"
                onClick={() => setIconSet(ic.id)}
                className={`px-2 py-1.5 rounded-lg border text-center cursor-pointer transition-all ${
                  active
                    ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/20 text-[var(--text-primary)] ring-1 ring-[var(--brand-accent)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--brand-accent)]/50 hover:text-[var(--text-primary)]'
                }`}
              >
                <div className="text-[11px] font-bold truncate">{isAr ? ic.labelAr : ic.labelEn}</div>
                <div className="text-[9px] opacity-70 truncate">{ic.labelEn}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Styles + 6-Layer Colors + 138+ Presets */}
      <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[var(--text-primary)]">
            {isAr ? '4. الستايل والألوان (6 طبقات + 138+ لون):' : '4. Style & Colors (6 Layers + 138+ Presets):'}
          </span>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={colorQuery}
              onChange={(e) => setColorQuery(e.target.value)}
              placeholder={isAr ? `بحث في ${colors.length || 138} لون...` : `Search ${colors.length || 138}+ colors...`}
              className="w-44 px-2.5 py-1 text-[11px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={() => selectBrandingTemplate(templateId)}
              className="text-[11px] text-amber-300 hover:underline cursor-pointer"
            >
              {isAr ? 'إعادة ضبط الألوان' : 'Reset'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {DESIGNER_STYLES.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setGradientStyle(st.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                gradientStyle === st.id
                  ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
              }`}
            >
              {isAr ? st.labelAr : st.labelEn}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
          {[
            { label: isAr ? 'الأساسي' : 'Primary', val: selectedColor, set: setSelectedColor, fallback: '#7b2847' },
            { label: isAr ? 'الثانوي' : 'Secondary', val: secondaryColor, set: setSecondaryColor, fallback: '#1f162b' },
            { label: isAr ? 'الإبراز' : 'Accent', val: accentColor, set: setAccentColor, fallback: '#f472b6' },
            { label: isAr ? 'الإطار' : 'Border', val: borderColor, set: setBorderColor, fallback: '#f5d0c5' },
            { label: isAr ? 'النصوص' : 'Text', val: textColor, set: setTextColor, fallback: '#ffffff' },
            { label: isAr ? 'الخلفية' : 'BG', val: bgColor, set: setBgColor, fallback: '#0b0608' },
          ].map((item) => (
            <label
              key={item.label}
              className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] cursor-pointer"
            >
              <span className="text-[var(--text-muted)] truncate">{item.label}</span>
              <input
                type="color"
                value={/^#[0-9a-fA-F]{6}$/.test(item.val) ? item.val : item.fallback}
                onChange={(e) => item.set(e.target.value)}
                className="w-7 h-6 rounded bg-transparent cursor-pointer shrink-0"
              />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-10 md:grid-cols-12 gap-1.5 max-h-[210px] overflow-y-auto p-1">
          {filteredColors.map((c) => {
            const active = selectedColor.toLowerCase() === c.primaryHex.toLowerCase();
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedColor(c.primaryHex);
                  setSecondaryColor(c.secondaryHex);
                  setAccentColor(c.accentHex);
                  setBorderColor(c.borderHex);
                }}
                title={`${isAr ? c.nameAr : c.nameEn} (${c.primaryHex})`}
                className={`p-1 rounded-lg border text-center cursor-pointer transition-all ${
                  active
                    ? 'border-white ring-2 ring-[var(--brand-accent)] bg-[var(--bg-surface)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 hover:border-[var(--brand-accent)]'
                }`}
              >
                <div
                  className="w-full h-5 rounded"
                  style={{
                    background: `linear-gradient(135deg, ${c.primaryHex}, ${c.secondaryHex})`,
                  }}
                />
                <div className="text-[9px] truncate mt-0.5 text-[var(--text-muted)]">
                  {isAr ? c.nameAr : c.nameEn}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Preview Output */}
      {packPreview && (
        <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-soft)] space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[var(--text-primary)]">
              {serverName} · {serverType}
            </span>
            <span className="font-mono text-[var(--text-muted)]" dir="ltr">
              {isAr ? packPreview.color.nameAr : packPreview.color.nameEn} ({selectedColor})
            </span>
          </div>
          <img
            src={packPreview.sheetDataUrl}
            alt="Server Branding Sheet"
            className="w-full rounded-xl border border-[var(--border-hairline)]"
          />
          {packPreview.stripDataUrl && (
            <img
              src={packPreview.stripDataUrl}
              alt="Channel Strip Banner"
              className="w-full rounded-xl border border-[var(--border-hairline)]"
            />
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
            <img
              src={packPreview.avatarDataUrl}
              alt="Avatar PNG"
              className="w-28 h-28 rounded-full border border-[var(--border-hairline)] mx-auto"
            />
            <img
              src={packPreview.bannerDataUrl}
              alt="Banner PNG"
              className="sm:col-span-2 w-full rounded-xl border border-[var(--border-hairline)]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
