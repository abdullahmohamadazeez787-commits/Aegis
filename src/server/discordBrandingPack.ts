import fs from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import type {
  BrandingGradientStyle,
  BrandingIconCatalogItem,
  BrandingIconSet,
  BrandingTemplateCatalogItem,
  BrandingTemplateId,
  DesignPackColor,
} from '../types/cloud.ts';
import { BRANDING_ICON_CATALOG, BRANDING_TEMPLATES_CATALOG } from '../data/brandingCatalog.ts';
import { renderEmblemVectorSvg, renderTemplateOrnamentSvg } from './brandingIconsSvg.ts';

export { BRANDING_TEMPLATES_CATALOG, BRANDING_ICON_CATALOG };

export function resolveTemplateCatalogItem(templateId?: string): BrandingTemplateCatalogItem {
  const clean = (templateId || '').trim().toLowerCase();
  return (
    BRANDING_TEMPLATES_CATALOG.find((t) => t.id.toLowerCase() === clean) ||
    BRANDING_TEMPLATES_CATALOG[0]
  );
}

export function resolveIconCatalogItem(iconId?: string): BrandingIconCatalogItem {
  const clean = (iconId || '').trim().toLowerCase();
  return (
    BRANDING_ICON_CATALOG.find((ic) => ic.id.toLowerCase() === clean) ||
    BRANDING_ICON_CATALOG[0]
  );
}

const FONT_FILES = [
  '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
  '/usr/share/fonts/truetype/noto/NotoNaskhArabic-Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
].filter((p) => fs.existsSync(p));

function escXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function normalizeHex(hex: string, fallback = '#7b2847'): string {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return (
      '#' +
      cleaned
        .split('')
        .map((c) => c + c)
        .join('')
        .toLowerCase()
    );
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  return fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = normalizeHex(hex).slice(1);
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((x) => clampByte(x).toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(hexA: string, hexB: string, ratioB: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const t = Math.max(0, Math.min(1, ratioB));
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

function hslToHex(h: number, s: number, l: number): string {
  const s1 = s / 100;
  const l1 = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s1 * Math.min(l1, 1 - l1);
  const f = (n: number) => l1 - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
}

function makePaletteColor(
  id: string,
  nameAr: string,
  nameEn: string,
  baseHex: string,
  category: string,
  borderOverride?: string
): DesignPackColor {
  const primary = normalizeHex(baseHex);
  const secondary = mixHex(primary, '#070b14', 0.42);
  const accent = mixHex(primary, '#ffffff', 0.34);
  const border = borderOverride ? normalizeHex(borderOverride) : mixHex(primary, '#f4d9b5', 0.56);
  return {
    id,
    nameAr,
    nameEn,
    primaryHex: primary,
    secondaryHex: secondary,
    accentHex: accent,
    borderHex: border,
    category,
  };
}

const CORE_NAMED_COLORS: DesignPackColor[] = [
  makePaletteColor('burgundy', 'عنابي', 'Burgundy', '#8c3154', 'Red & Rose', '#e2c2b3'),
  makePaletteColor('crimson', 'قرمزي', 'Crimson', '#b91c1c', 'Red & Rose'),
  makePaletteColor('scarlet', 'أحمر ناري', 'Scarlet Red', '#dc2626', 'Red & Rose'),
  makePaletteColor('ruby', 'ياقوتي', 'Ruby', '#9f1239', 'Red & Rose'),
  makePaletteColor('wine', 'نبيذي داكن', 'Deep Wine', '#6b1d37', 'Red & Rose'),
  makePaletteColor('rose-gold', 'روز جولد', 'Rose Gold', '#b76e79', 'Red & Rose', '#f3d2c1'),
  makePaletteColor('coral', 'مرجاني', 'Coral', '#ea5858', 'Red & Rose'),
  makePaletteColor('blush-pink', 'وردي ناعم', 'Blush Pink', '#db6191', 'Red & Rose'),
  makePaletteColor('magenta', 'ماجنتا', 'Magenta', '#c026d3', 'Red & Rose'),
  makePaletteColor('hot-pink', 'وردي فوشيا', 'Hot Pink', '#ec4899', 'Red & Rose'),
  makePaletteColor('cherry', 'كرزي', 'Cherry', '#be123c', 'Red & Rose'),
  makePaletteColor('salmon', 'سلموني', 'Salmon', '#e07a5f', 'Red & Rose'),
  makePaletteColor('sunset-orange', 'برتقالي غروب', 'Sunset Orange', '#ea580c', 'Warm & Gold'),
  makePaletteColor('amber', 'كهرماني', 'Amber', '#d97706', 'Warm & Gold'),
  makePaletteColor('luxury-gold', 'ذهبي فاخر', 'Luxury Gold', '#c59b27', 'Warm & Gold', '#fde68a'),
  makePaletteColor('bronze', 'برونزي', 'Bronze', '#9a6332', 'Warm & Gold', '#e8c49b'),
  makePaletteColor('copper', 'نحاسي', 'Copper', '#b45309', 'Warm & Gold'),
  makePaletteColor('peach', 'خوخي', 'Peach', '#e58e6b', 'Warm & Gold'),
  makePaletteColor('tangerine', 'يوسفي', 'Tangerine', '#f97316', 'Warm & Gold'),
  makePaletteColor('mustard', 'خردلي', 'Mustard Gold', '#ca8a04', 'Warm & Gold'),
  makePaletteColor('terracotta', 'تيراكوتا', 'Terracotta', '#9e472c', 'Warm & Gold'),
  makePaletteColor('sand-beige', 'رملي دافئ', 'Warm Sand', '#a68a64', 'Warm & Gold'),
  makePaletteColor('mocha', 'موكا قهوة', 'Mocha Brown', '#6f4e37', 'Warm & Gold'),
  makePaletteColor('espresso', 'إسبريسو', 'Espresso', '#4a3222', 'Warm & Gold'),
  makePaletteColor('emerald', 'زمردي', 'Emerald', '#059669', 'Green & Mint'),
  makePaletteColor('jade', 'يشمي', 'Jade Green', '#10b981', 'Green & Mint'),
  makePaletteColor('forest', 'غابي داكن', 'Forest Green', '#166534', 'Green & Mint'),
  makePaletteColor('olive', 'زيتوني', 'Olive Green', '#4d7c0f', 'Green & Mint'),
  makePaletteColor('sage', 'ميرمية', 'Sage Green', '#4b7f52', 'Green & Mint'),
  makePaletteColor('mint', 'نعناعي', 'Mint Teal', '#14b8a6', 'Green & Mint'),
  makePaletteColor('pine', 'صنوبري', 'Pine Dark', '#0f5132', 'Green & Mint'),
  makePaletteColor('lime-neon', 'ليموني نيون', 'Neon Lime', '#65a30d', 'Green & Mint'),
  makePaletteColor('seafoam', 'رغوة البحر', 'Seafoam', '#2dd4bf', 'Green & Mint'),
  makePaletteColor('moss', 'طحلبي', 'Moss', '#3f6212', 'Green & Mint'),
  makePaletteColor('royal-blue', 'أزرق ملكي', 'Royal Blue', '#1d4ed8', 'Blue & Cyan'),
  makePaletteColor('cobalt', 'كوبالت', 'Cobalt Blue', '#2563eb', 'Blue & Cyan'),
  makePaletteColor('navy', 'كحلي عميق', 'Deep Navy', '#1e3a8a', 'Blue & Cyan'),
  makePaletteColor('sapphire', 'ياقوت أزرق', 'Sapphire', '#0369a1', 'Blue & Cyan'),
  makePaletteColor('ocean', 'محيطي', 'Ocean Blue', '#0284c7', 'Blue & Cyan'),
  makePaletteColor('sky-blue', 'سماوي', 'Sky Blue', '#38bdf8', 'Blue & Cyan'),
  makePaletteColor('ice-blue', 'ثلجي أزرق', 'Ice Blue', '#60a5fa', 'Blue & Cyan'),
  makePaletteColor('cyan', 'سيان نيون', 'Electric Cyan', '#06b6d4', 'Blue & Cyan'),
  makePaletteColor('turquoise', 'فيروزي', 'Turquoise', '#0d9488', 'Blue & Cyan'),
  makePaletteColor('steel-blue', 'أزرق فولاذي', 'Steel Blue', '#336795', 'Blue & Cyan'),
  makePaletteColor('denim', 'أزرق جينز', 'Denim Blue', '#2c4a70', 'Blue & Cyan'),
  makePaletteColor('midnight-blue', 'أزرق منتصف الليل', 'Midnight Blue', '#172554', 'Blue & Cyan'),
  makePaletteColor('indigo', 'نيلي', 'Indigo', '#4338ca', 'Purple & Violet'),
  makePaletteColor('royal-purple', 'بنفسجي ملكي', 'Royal Purple', '#6d28d9', 'Purple & Violet'),
  makePaletteColor('violet', 'أرجواني', 'Vivid Violet', '#7c3aed', 'Purple & Violet'),
  makePaletteColor('lavender', 'لافندر', 'Lavender', '#8b5cf6', 'Purple & Violet'),
  makePaletteColor('plum', 'خوخي غامق', 'Plum Purple', '#581c87', 'Purple & Violet'),
  makePaletteColor('amethyst', 'جمشتي', 'Amethyst', '#9333ea', 'Purple & Violet'),
  makePaletteColor('orchid', 'أوركيد', 'Orchid', '#a855f7', 'Purple & Violet'),
  makePaletteColor('grape', 'عنبي داكن', 'Dark Grape', '#4c1d95', 'Purple & Violet'),
  makePaletteColor('lilac', 'ليلكي', 'Lilac', '#a78bfa', 'Purple & Violet'),
  makePaletteColor('mulberry', 'توتي', 'Mulberry', '#701a75', 'Purple & Violet'),
  makePaletteColor('obsidian', 'أوبسيديان', 'Obsidian', '#18181b', 'Dark & Metallic', '#a1a1aa'),
  makePaletteColor('carbon', 'كربوني أسود', 'Carbon Black', '#27272a', 'Dark & Metallic', '#d4d4d8'),
  makePaletteColor('graphite', 'جرافيت رمادي', 'Graphite', '#3f3f46', 'Dark & Metallic', '#e4e4e7'),
  makePaletteColor('slate', 'رمادي أردوازي', 'Slate Gray', '#475569', 'Dark & Metallic', '#cbd5e1'),
  makePaletteColor('titanium', 'تيتانيوم فضي', 'Titanium Silver', '#64748b', 'Dark & Metallic', '#e2e8f0'),
  makePaletteColor('platinum', 'بلاتيني', 'Platinum', '#71717a', 'Dark & Metallic', '#f4f4f5'),
  makePaletteColor('gunmetal', 'معدني داكن', 'Gunmetal', '#334155', 'Dark & Metallic', '#94a3b8'),
  makePaletteColor('pearl', 'لؤلؤي', 'Pearl Gray', '#78716c', 'Dark & Metallic', '#e7e5e4'),
];

// Extend programmatically across the full spectrum so we always provide 96 curated named colors (>90)
const SPECTRUM_EXTRAS: Array<[string, string, number, number, number]> = [
  ['ياقوتي فاتح', 'Light Ruby', 345, 72, 48],
  ['وردي ملكي', 'Royal Rose', 330, 68, 46],
  ['توتي مشرق', 'Bright Berry', 318, 65, 42],
  ['أحمر داكن كلاسيكي', 'Classic Maroon', 355, 62, 34],
  ['خوخي ذهبي', 'Golden Peach', 22, 76, 52],
  ['عسلي دافئ', 'Warm Honey', 38, 78, 45],
  ['ذهبي صحراوي', 'Desert Gold', 44, 65, 44],
  ['نحاسي لامع', 'Burnished Copper', 18, 68, 40],
  ['فستقي ناعم', 'Pistachio', 95, 48, 42],
  ['زمردي غامق', 'Deep Emerald', 155, 72, 30],
  ['أكوا بحري', 'Aqua Marine', 172, 74, 40],
  ['تركوازي غامق', 'Deep Teal', 184, 78, 34],
  ['أزرق سماوي عميق', 'Cerulean', 198, 78, 44],
  ['أزرق تيفاني', 'Tiffany Teal', 175, 64, 44],
  ['أزرق بترولي', 'Petrol Blue', 196, 60, 32],
  ['أزرق جليدي غامق', 'Arctic Slate', 210, 52, 46],
  ['أزرق باريسي', 'Parisian Blue', 224, 64, 42],
  ['نيلي سماوي', 'Twilight Indigo', 238, 56, 46],
  ['بنفسجي كوني', 'Cosmic Purple', 262, 68, 44],
  ['بنفسجي نيون ساطع', 'Neon Violet', 274, 82, 52],
  ['أرجواني مخملي', 'Velvet Magenta', 292, 62, 38],
  ['وردي كريستالي', 'Crystal Pink', 310, 66, 54],
  ['برونز أوروبي', 'Antique Bronze', 32, 44, 36],
  ['رمادي فحمي دافئ', 'Warm Charcoal', 20, 12, 26],
  ['أخضر نيون تقني', 'Cyber Green', 142, 76, 40],
  ['سماوي تقني', 'Cyber Blue', 205, 86, 48],
  ['قرمزي سايبر', 'Cyber Crimson', 350, 82, 46],
  ['عنبر سايبر', 'Cyber Amber', 35, 88, 48],
  ['فضي مزرق', 'Silver Blue', 214, 28, 48],
  ['بنفسجي دخاني', 'Smoky Violet', 268, 32, 38],
  ['عاجي ذهبي', 'Ivory Gold', 42, 40, 52],
  ['كستنائي غامق', 'Chestnut', 12, 54, 32],
  // 42 Additional Curated Shades across Pastel, Neon Cyber, Royal Jewels, Matte & Metallic -> 138 total colors
  ['نيون ماجنتا', 'Neon Magenta', 312, 92, 54],
  ['نيون تركواز', 'Neon Turquoise', 176, 94, 46],
  ['نيون ليموني حاد', 'Electric Lime', 88, 90, 48],
  ['نيون أزرق كهربائي', 'Electric Cobalt', 222, 95, 56],
  ['نيون أرجواني ساطع', 'Hyper Purple', 276, 92, 58],
  ['نيون برتقالي', 'Laser Orange', 24, 96, 54],
  ['باستيل وردي حالم', 'Pastel Rose', 340, 62, 70],
  ['باستيل خوخي', 'Pastel Peach', 20, 74, 72],
  ['باستيل نعناعي', 'Pastel Mint', 158, 54, 66],
  ['باستيل سماوي', 'Pastel Sky', 202, 68, 70],
  ['باستيل لافندر', 'Pastel Lavender', 262, 58, 72],
  ['باستيل ليموني', 'Pastel Butter', 48, 72, 68],
  ['أزرق ياقوتي داكن', 'Deep Sapphire', 216, 78, 30],
  ['أخضر غابات عميق', 'Abyssal Pine', 148, 65, 22],
  ['عنابي قاتم فاخر', 'Velvet Bordeaux', 344, 70, 26],
  ['بنفسجي ليلي', 'Nocturne Violet', 268, 62, 24],
  ['كحلي فخم', 'Imperial Navy', 228, 72, 22],
  ['بني شوكولاتة', 'Dark Chocolate', 24, 48, 22],
  ['ذهبي وردي لامع', 'Champagne Rose', 15, 58, 62],
  ['ذهبي ملكي عتيق', 'Imperial Gold', 45, 76, 48],
  ['ذهبي أبيض', 'White Gold', 48, 36, 68],
  ['فضي مرآتي', 'Chrome Silver', 210, 14, 64],
  ['تيتانيوم أزرق', 'Blue Titanium', 215, 26, 36],
  ['أونيكس أسود', 'Matte Onyx', 240, 8, 13],
  ['فولكانو بركاني', 'Volcanic Red', 6, 84, 42],
  ['زئبق سائل', 'Liquid Mercury', 200, 16, 54],
  ['لازورد ملكي', 'Lapis Lazuli', 220, 80, 44],
  ['مرجان ناري', 'Fiery Coral', 12, 86, 58],
  ['زمرد كولومبي', 'Colombian Emerald', 150, 82, 36],
  ['فيروز سينائي', 'Sinai Turquoise', 178, 72, 42],
  ['زعفراني دافئ', 'Saffron Gold', 36, 90, 50],
  ['عنبر مدخن', 'Smoked Amber', 28, 72, 34],
  ['جمشت ملكي داكن', 'Royal Amethyst', 282, 66, 36],
  ['فوشيا داكن', 'Deep Fuchsia', 320, 78, 38],
  ['كاريبي أزرق', 'Caribbean Teal', 188, 86, 40],
  ['نيلي بحري', 'Marine Indigo', 234, 68, 36],
  ['زيتوني ملكي', 'Royal Olive', 74, 46, 32],
  ['رمادي أسمنتي', 'Architectural Slate', 212, 12, 42],
  ['أبيض ثلجي بارد', 'Frost White', 204, 30, 84],
  ['ياقوت أرجواني', 'Plum Ruby', 332, 62, 32],
  ['أخضر نيون غامق', 'Matrix Green', 135, 86, 36],
  ['سماوي جليدي ساطع', 'Glacier Cyan', 192, 90, 54],
];

export const BRANDING_PACK_COLORS: DesignPackColor[] = [
  ...CORE_NAMED_COLORS,
  ...SPECTRUM_EXTRAS.map(([nameAr, nameEn, h, s, l], i) =>
    makePaletteColor(
      `spectrum-${i + 1}`,
      nameAr,
      nameEn,
      hslToHex(h, s, l),
      s <= 20 || l <= 18
        ? 'Dark & Metallic'
        : s >= 88
          ? 'Neon & Cyber'
          : l >= 65
            ? 'Pastel & Soft'
            : h < 60
              ? 'Warm & Gold'
              : h < 170
                ? 'Green & Mint'
                : h < 250
                  ? 'Blue & Cyan'
                  : h < 310
                    ? 'Purple & Violet'
                    : 'Red & Rose'
    )
  ),
];

export function resolveDesignColor(colorInput?: string): DesignPackColor {
  const raw = (colorInput || '').trim();
  if (!raw) return BRANDING_PACK_COLORS[0];
  if (/^#?[0-9a-fA-F]{3,6}$/.test(raw)) {
    const hex = normalizeHex(raw);
    const exactHex = BRANDING_PACK_COLORS.find((c) => c.primaryHex.toLowerCase() === hex);
    if (exactHex) return exactHex;
    return makePaletteColor(`custom-${hex.slice(1)}`, `لون مخصص (${hex})`, `Custom (${hex})`, hex, 'Custom');
  }
  const low = raw.toLowerCase();
  const matched =
    BRANDING_PACK_COLORS.find(
      (c) => c.id.toLowerCase() === low || c.nameAr.toLowerCase() === low || c.nameEn.toLowerCase() === low
    ) ||
    BRANDING_PACK_COLORS.find(
      (c) => c.nameAr.toLowerCase().includes(low) || c.nameEn.toLowerCase().includes(low) || c.id.toLowerCase().includes(low)
    );
  return matched || BRANDING_PACK_COLORS[0];
}

export type BrandingPackStyle = BrandingGradientStyle;

export interface BrandingCustomPalette {
  primaryHex?: string;
  secondaryHex?: string;
  accentHex?: string;
  borderHex?: string;
  textHex?: string;
  bgHex?: string;
  gradientStyle?: BrandingPackStyle;
}

export interface BrandingRenderInput {
  serverName: string;
  serverType?: string;
  colorInput?: string;
  subtitle?: string;
  templateId?: BrandingTemplateId;
  arabicTag?: string;
  stripText?: string;
  greetingText?: string;
  descriptionText?: string;
  iconSet?: BrandingIconSet;
  customPalette?: BrandingCustomPalette;
}

function resolvePackPalette(
  input: BrandingRenderInput
): DesignPackColor & { gradientStyle: BrandingPackStyle; textHex: string; bgHex: string } {
  const base = resolveDesignColor(input.colorInput);
  const cp = input.customPalette;
  const primaryHex = cp?.primaryHex ? normalizeHex(cp.primaryHex, base.primaryHex) : base.primaryHex;
  const secondaryHex = cp?.secondaryHex
    ? normalizeHex(cp.secondaryHex, base.secondaryHex)
    : cp?.primaryHex
      ? mixHex(primaryHex, '#070b14', 0.44)
      : base.secondaryHex;
  const accentHex = cp?.accentHex
    ? normalizeHex(cp.accentHex, base.accentHex)
    : cp?.primaryHex
      ? mixHex(primaryHex, '#ffffff', 0.34)
      : base.accentHex;
  const borderHex = cp?.borderHex
    ? normalizeHex(cp.borderHex, base.borderHex)
    : cp?.primaryHex
      ? mixHex(primaryHex, '#f4d9b5', 0.56)
      : base.borderHex;
  const textHex = cp?.textHex ? normalizeHex(cp.textHex, '#ffffff') : '#ffffff';
  const bgHex = cp?.bgHex ? normalizeHex(cp.bgHex, '#0b111c') : '#0b111c';

  return {
    ...base,
    primaryHex,
    secondaryHex,
    accentHex,
    borderHex,
    textHex,
    bgHex,
    gradientStyle: cp?.gradientStyle || 'silk',
  };
}

function getInitials(name: string): string {
  const cleaned = name.trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase();
  }
  const letters = cleaned.replace(/[^A-Za-z\u0600-\u06FF0-9]/g, '');
  if (letters.length >= 2) return letters.slice(0, 2).toUpperCase();
  return (cleaned.slice(0, 2) || 'IC').toUpperCase();
}

function getFontSizeForTitle(name: string, maxPx: number, threshold = 11): number {
  const len = name.trim().length;
  if (len <= threshold) return maxPx;
  const scaled = Math.round(maxPx * (threshold / Math.max(len, threshold)));
  return Math.max(Math.round(maxPx * 0.48), scaled);
}

function packSurfaceSvgGroup(
  idPrefix: string,
  x: number,
  y: number,
  w: number,
  h: number,
  c1: string,
  c2: string,
  c3: string,
  style: BrandingPackStyle = 'silk'
): string {
  if (style === 'neon') {
    return `
      <g>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#070a14" />
        <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${idPrefix}grad)" opacity="0.55" />
        <circle cx="${x + w * 0.16}" cy="${y + h * 0.25}" r="${Math.max(40, Math.round(h * 0.42))}" fill="${c1}" opacity="0.34" />
        <circle cx="${x + w * 0.85}" cy="${y + h * 0.78}" r="${Math.max(40, Math.round(h * 0.42))}" fill="${c3}" opacity="0.28" />
        <line x1="${x}" y1="${y + h * 0.18}" x2="${x + w}" y2="${y + h * 0.06}" stroke="${c3}" stroke-opacity="0.55" stroke-width="${Math.max(2, Math.round(h * 0.015))}" />
        <line x1="${x}" y1="${y + h * 0.88}" x2="${x + w}" y2="${y + h * 0.74}" stroke="${c1}" stroke-opacity="0.65" stroke-width="${Math.max(3, Math.round(h * 0.02))}" />
      </g>
    `;
  }
  if (style === 'gold-luxury') {
    return `
      <g>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${idPrefix}grad)" />
        <polygon points="${x},${y + h * 0.7} ${x + w * 0.55},${y} ${x + w * 0.78},${y} ${x},${y + h}" fill="#ffffff" opacity="0.06" />
        <polygon points="${x + w * 0.35},${y + h} ${x + w},${y + h * 0.2} ${x + w},${y + h * 0.45} ${x + w * 0.58},${y + h}" fill="${c3}" opacity="0.18" />
        <rect x="${x + 12}" y="${y + 12}" width="${Math.max(10, w - 24)}" height="${Math.max(10, h - 24)}" rx="18" fill="none" stroke="${c3}" stroke-opacity="0.45" stroke-width="2" />
      </g>
    `;
  }
  if (style === 'duotone') {
    return `
      <g>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c2}" />
        <polygon points="${x},${y} ${x + w * 0.62},${y} ${x + w * 0.44},${y + h} ${x},${y + h}" fill="${c1}" />
        <circle cx="${x + w * 0.8}" cy="${y + h * 0.32}" r="${Math.max(24, Math.round(h * 0.28))}" fill="${c3}" opacity="0.22" />
        <circle cx="${x + w * 0.22}" cy="${y + h * 0.8}" r="${Math.max(20, Math.round(h * 0.2))}" fill="#ffffff" opacity="0.08" />
      </g>
    `;
  }
  if (style === 'minimal') {
    return `
      <g>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${idPrefix}grad)" />
        <rect x="${x}" y="${y}" width="${w}" height="${Math.round(h * 0.48)}" fill="#ffffff" opacity="0.04" />
      </g>
    `;
  }
  return `
    <g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${idPrefix}grad)" />
      <path d="M ${x} ${y + h * 0.35} C ${x + w * 0.28} ${y + h * 0.05}, ${x + w * 0.65} ${y + h * 0.65}, ${x + w} ${y + h * 0.25} L ${x + w} ${y + h} L ${x} ${y + h} Z" fill="${c2}" opacity="0.52" />
      <path d="M ${x} ${y + h * 0.62} C ${x + w * 0.35} ${y + h * 0.32}, ${x + w * 0.68} ${y + h * 0.88}, ${x + w} ${y + h * 0.50} L ${x + w} ${y + h} L ${x} ${y + h} Z" fill="${c3}" opacity="0.28" />
      <path d="M ${x - w * 0.1} ${y + h * 0.18} Q ${x + w * 0.45} ${y + h * 0.48} ${x + w * 1.1} ${y + h * 0.14}" fill="none" stroke="#ffffff" stroke-opacity="0.16" stroke-width="${Math.max(4, Math.round(h * 0.055))}" />
      <path d="M ${x - w * 0.1} ${y + h * 0.72} Q ${x + w * 0.52} ${y + h * 0.42} ${x + w * 1.1} ${y + h * 0.78}" fill="none" stroke="${c3}" stroke-opacity="0.32" stroke-width="${Math.max(3, Math.round(h * 0.04))}" />
      <circle cx="${x + w * 0.78}" cy="${y + h * 0.24}" r="${Math.max(24, Math.round(h * 0.22))}" fill="#ffffff" opacity="0.06" />
    </g>
  `;
}

function renderBoldSurfaceGroup(
  idPrefix: string,
  x: number,
  y: number,
  w: number,
  h: number,
  c1: string,
  c2: string,
  c3: string,
  style: BrandingPackStyle
): string {
  const darkBase = mixHex(c2, '#04060a', 0.62);
  return `
    <g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${darkBase}" />
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${idPrefix}grad)" opacity="${style === 'minimal' ? '0.45' : '0.72'}" />
      <!-- Organic metallic wave silhouette -->
      <path d="M ${x - w * 0.05} ${y + h * 0.68} C ${x + w * 0.12} ${y + h * 0.16}, ${x + w * 0.52} ${y + h * 0.04}, ${x + w * 0.42} ${y - h * 0.05} L ${x} ${y} Z" fill="${c1}" opacity="0.22" />
      <path d="M ${x + w * 0.06} ${y + h} C ${x - w * 0.04} ${y + h * 0.42}, ${x + w * 0.14} ${y + h * 0.08}, ${x + w * 0.36} ${y - h * 0.04}" fill="none" stroke="${c3}" stroke-width="${Math.max(10, Math.round(h * 0.075))}" stroke-opacity="0.58" stroke-linecap="round" />
      <path d="M ${x + w * 0.06} ${y + h} C ${x - w * 0.04} ${y + h * 0.42}, ${x + w * 0.14} ${y + h * 0.08}, ${x + w * 0.36} ${y - h * 0.04}" fill="none" stroke="#ffffff" stroke-width="${Math.max(2, Math.round(h * 0.012))}" stroke-opacity="0.4" stroke-linecap="round" />
      <path d="M ${x + w * 0.72} ${y + h * 1.05} Q ${x + w * 0.82} ${y + h * 0.76} ${x + w * 1.02} ${y + h * 0.84}" fill="none" stroke="${c3}" stroke-width="${Math.max(10, Math.round(h * 0.075))}" stroke-opacity="0.5" stroke-linecap="round" />
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#dotMesh)" opacity="0.25" />
    </g>
  `;
}

function renderProSurfaceGroup(
  idPrefix: string,
  x: number,
  y: number,
  w: number,
  h: number,
  c1: string,
  c2: string,
  c3: string,
  style: BrandingPackStyle
): string {
  const deepBase = mixHex(c2, '#06050c', 0.68);
  return `
    <g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${deepBase}" />
      <circle cx="${x + w * 0.22}" cy="${y + h * 0.3}" r="${Math.max(40, Math.round(h * 0.48))}" fill="${c1}" opacity="${style === 'minimal' ? '0.2' : '0.38'}" />
      <circle cx="${x + w * 0.82}" cy="${y + h * 0.75}" r="${Math.max(36, Math.round(h * 0.44))}" fill="${c3}" opacity="0.24" />
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#halftoneGrid)" opacity="0.34" />
      <!-- 3D beveled metallic ribbons top-left & bottom-right -->
      <polygon points="${x - w * 0.03},${y + h * 0.28} ${x + w * 0.22},${y + h * 0.16} ${x + w * 0.24},${y + h * 0.28} ${x - w * 0.03},${y + h * 0.38}" fill="${c3}" opacity="0.88" />
      <polygon points="${x - w * 0.03},${y + h * 0.38} ${x + w * 0.24},${y + h * 0.28} ${x + w * 0.19},${y + h * 0.36} ${x - w * 0.03},${y + h * 0.44}" fill="${c1}" opacity="0.72" />
      <polygon points="${x + w * 0.75},${y + h * 0.76} ${x + w * 1.04},${y + h * 0.56} ${x + w * 1.04},${y + h * 0.69} ${x + w * 0.77},${y + h * 0.85}" fill="${c3}" opacity="0.88" />
      <polygon points="${x + w * 0.77},${y + h * 0.85} ${x + w * 1.04},${y + h * 0.69} ${x + w * 1.04},${y + h * 0.78} ${x + w * 0.81},${y + h * 0.91}" fill="${c1}" opacity="0.72" />
    </g>
  `;
}

function renderCircularIconArtwork(
  iconSet: BrandingIconSet,
  slot: 1 | 2,
  cx: number,
  cy: number,
  color: string,
  accent: string
): string {
  return renderEmblemVectorSvg(iconSet || 'community', slot, cx, cy, color, accent);
}

function renderProMonogramBadge(cx: number, cy: number, size: number, initials: string, accent: string, c1: string): string {
  const half = Math.round(size / 2);
  return `
    <g>
      <path d="M ${cx - half} ${cy - half * 0.72} L ${cx + half * 0.25} ${cy - half * 0.72} Q ${cx + half} ${cy - half * 0.72} ${cx + half} ${cy - half * 0.05} L ${cx + half} ${cy + half * 0.15} Q ${cx + half} ${cy + half * 0.7} ${cx + half * 0.22} ${cy + half * 0.7} L ${cx - half} ${cy + half * 0.7} Z" fill="url(#proEmblemGrad)" stroke="${accent}" stroke-opacity="0.65" stroke-width="2" />
      <rect x="${cx - half}" y="${cy + half * 0.82}" width="${Math.round(size * 0.44)}" height="${Math.max(14, Math.round(size * 0.24))}" rx="${Math.max(6, Math.round(size * 0.1))}" fill="${accent}" opacity="0.92" />
      <text x="${cx}" y="${cy + Math.round(size * 0.13)}" text-anchor="middle" fill="${mixHex(c1, '#0b0914', 0.65)}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="${Math.round(size * 0.44)}" font-weight="700">${escXml(initials)}</text>
    </g>
  `;
}

function svgToPng(svg: string): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'original' },
    font: {
      fontFiles: FONT_FILES,
      loadSystemFonts: false,
      defaultFontFamily: 'Noto Sans',
    },
  });
  const rendered = resvg.render();
  return Buffer.from(rendered.asPng());
}

/**
 * Vision BOLD Template Sheet (1600x1050) — 100% Watermark-Free.
 */
function renderVisionBoldSheetPng(input: BrandingRenderInput): Buffer {
  const color = resolvePackPalette(input);
  const name = input.serverName.trim().slice(0, 32) || 'BOLD';
  const subDisplay = (input.subtitle || input.serverType || 'Community').trim().slice(0, 28);
  const arabicTag = (input.arabicTag || '').trim().slice(0, 18);
  const stripText = (input.stripText || 'Rules').trim().slice(0, 24);
  const desc = (
    input.descriptionText ||
    `${name} is a ${subDisplay.toLowerCase()} server dedicated to quality, active community & events.`
  )
    .trim()
    .slice(0, 110);
  const iconSet: BrandingIconSet = input.iconSet || 'community';

  const bannerTitlePx = getFontSizeForTitle(name, 94, 8);
  const avatarTitlePx = getFontSizeForTitle(name, 62, 8);
  const stripTitlePx = getFontSizeForTitle(stripText, 52, 10);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1050" viewBox="0 0 1600 1050">
  <defs>
    <pattern id="bgPattern" width="60" height="60" patternUnits="userSpaceOnUse">
      <circle cx="30" cy="30" r="22" fill="none" stroke="#ffffff" stroke-opacity="0.025" stroke-width="2" />
      <path d="M 0 60 L 60 0" stroke="#ffffff" stroke-opacity="0.02" stroke-width="1.5" />
    </pattern>
    <pattern id="dotMesh" width="18" height="18" patternUnits="userSpaceOnUse">
      <circle cx="4" cy="4" r="1.4" fill="#ffffff" fill-opacity="0.22" />
    </pattern>
    <linearGradient id="pkgrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${color.secondaryHex}" />
      <stop offset="52%" stop-color="${color.primaryHex}" />
      <stop offset="100%" stop-color="${color.accentHex}" />
    </linearGradient>
    <linearGradient id="swatchA" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f8fafc" />
      <stop offset="100%" stop-color="${color.accentHex}" />
    </linearGradient>
    <linearGradient id="swatchB" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${color.primaryHex}" />
      <stop offset="100%" stop-color="${color.secondaryHex}" />
    </linearGradient>
    <clipPath id="clipIcon1"><circle cx="152" cy="240" r="88" /></clipPath>
    <clipPath id="clipIcon2"><circle cx="152" cy="480" r="88" /></clipPath>
    <clipPath id="clipMainBanner"><rect x="336" y="128" width="710" height="442" rx="14" /></clipPath>
    <clipPath id="clipMainAvatar"><circle cx="1320" cy="348" r="186" /></clipPath>
    <clipPath id="clipStrip"><rect x="424" y="714" width="510" height="152" rx="10" /></clipPath>
    <clipPath id="clipPillCut"><rect x="1030" y="688" width="490" height="204" rx="22" /></clipPath>
  </defs>

  <!-- Studio Patterned Background (Zero Watermark) -->
  <rect width="1600" height="1050" fill="${color.bgHex}" />
  <rect width="1600" height="1050" fill="url(#bgPattern)" />

  <!-- Left 2 Circular Icons -->
  <circle cx="152" cy="240" r="102" fill="none" stroke="${color.borderHex}" stroke-opacity="0.35" stroke-width="2.5" />
  <g clip-path="url(#clipIcon1)">
    ${renderBoldSurfaceGroup('pk', 64, 152, 176, 176, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
  </g>
  <circle cx="152" cy="240" r="88" fill="none" stroke="${color.borderHex}" stroke-opacity="0.5" stroke-width="2" />
  ${renderCircularIconArtwork(iconSet, 1, 152, 240, color.primaryHex, color.accentHex)}

  <circle cx="152" cy="480" r="102" fill="none" stroke="${color.borderHex}" stroke-opacity="0.35" stroke-width="2.5" />
  <g clip-path="url(#clipIcon2)">
    ${renderBoldSurfaceGroup('pk', 64, 392, 176, 176, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
  </g>
  <circle cx="152" cy="480" r="88" fill="none" stroke="${color.borderHex}" stroke-opacity="0.5" stroke-width="2" />
  ${renderCircularIconArtwork(iconSet, 2, 152, 480, color.primaryHex, color.accentHex)}

  <!-- Center Main Server Banner -->
  <rect x="314" y="106" width="754" height="486" rx="26" fill="none" stroke="${color.borderHex}" stroke-opacity="0.36" stroke-width="2.5" />
  <g clip-path="url(#clipMainBanner)">
    ${renderBoldSurfaceGroup('pk', 336, 128, 710, 442, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
  </g>
  ${
    arabicTag
      ? `<text x="868" y="254" text-anchor="middle" fill="${color.textHex}" fill-opacity="0.88" font-family="Noto Naskh Arabic, Noto Sans, DejaVu Sans" font-size="24" font-weight="700">${escXml(arabicTag)}</text>`
      : ''
  }
  <text x="691" y="370" text-anchor="middle" fill="${color.accentHex}" opacity="0.22" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="${bannerTitlePx + 14}" font-weight="700">${escXml(name)}</text>
  <text x="691" y="362" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="${bannerTitlePx}" font-weight="700">${escXml(name)}</text>
  <text x="808" y="514" text-anchor="middle" fill="${color.textHex}" fill-opacity="0.88" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="22" font-weight="700" letter-spacing="3">${escXml(subDisplay)}</text>
  <text x="456" y="502" fill="${color.textHex}" fill-opacity="0.72" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="11.5" font-weight="700">${escXml(desc.slice(0, 44))}</text>
  <text x="456" y="519" fill="${color.textHex}" fill-opacity="0.58" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="11.5" font-weight="700">${escXml(desc.slice(44, 88))}</text>

  <!-- Right Circular Server Avatar -->
  <circle cx="1320" cy="348" r="204" fill="none" stroke="${color.borderHex}" stroke-opacity="0.36" stroke-width="2.5" />
  <g clip-path="url(#clipMainAvatar)">
    ${renderBoldSurfaceGroup('pk', 1134, 162, 372, 372, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
  </g>
  <circle cx="1320" cy="348" r="186" fill="none" stroke="${color.borderHex}" stroke-opacity="0.55" stroke-width="2" />
  <text x="1320" y="366" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="${avatarTitlePx}" font-weight="700">${escXml(name)}</text>

  <!-- Bottom Left Color Palette Bars -->
  <rect x="132" y="700" width="44" height="184" rx="10" fill="url(#swatchA)" />
  <rect x="196" y="700" width="44" height="184" rx="10" fill="url(#swatchB)" />

  <!-- Bottom Center Rules / Strip Banner -->
  <rect x="396" y="688" width="566" height="204" rx="22" fill="none" stroke="${color.borderHex}" stroke-opacity="0.36" stroke-width="2.5" />
  <g clip-path="url(#clipStrip)">
    ${renderBoldSurfaceGroup('pk', 424, 714, 510, 152, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
  </g>
  <text x="679" y="806" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="${stripTitlePx}" font-weight="700">${escXml(stripText)}</text>

  <!-- Bottom Right Organic Cutout Badge -->
  <g clip-path="url(#clipPillCut)">
    <rect x="1030" y="688" width="490" height="204" rx="22" fill="#0c0e14" />
    <path d="M 1245 730 C 1295 700, 1385 710, 1395 795 C 1405 865, 1320 885, 1255 865 C 1210 852, 1195 765, 1245 730 Z" fill="url(#pkgrad)" opacity="0.9" />
    <text x="1305" y="756" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="16" font-weight="700">${escXml(name.slice(0, 12))}</text>
  </g>
  <rect x="1030" y="688" width="490" height="204" rx="22" fill="none" stroke="${color.borderHex}" stroke-opacity="0.36" stroke-width="2.5" />
  <circle cx="1212" cy="790" r="64" fill="#ffffff" />
</svg>`;

  return svgToPng(svg);
}

/**
 * Vision PRO STUDIO Template Sheet (1600x1050) — 100% Watermark-Free.
 */
function renderVisionProSheetPng(input: BrandingRenderInput): Buffer {
  const color = resolvePackPalette(input);
  const name = input.serverName.trim().slice(0, 28) || 'PRO STUDIO';
  const subDisplay = (input.subtitle || input.serverType || 'STUDIO').trim().slice(0, 24);
  const greeting = (input.greetingText || '#1').trim().slice(0, 16);
  const stripText = (input.stripText || 'تذكرة الدعم').trim().slice(0, 24);
  const desc = (
    input.descriptionText || 'Leading high-performance software & custom services.'
  )
    .trim()
    .slice(0, 90);
  const initials = getInitials(name);
  const iconSet: BrandingIconSet = input.iconSet || 'tech';

  const nameParts = name.split(/\s+/).filter(Boolean);
  const topWord = (nameParts[0] || name).slice(0, 14);
  const bottomWord = nameParts.slice(1).join(' ').slice(0, 14) || subDisplay;
  const stripPx = getFontSizeForTitle(stripText, 44, 12);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1050" viewBox="0 0 1600 1050">
  <defs>
    <pattern id="bgPatternPro" width="60" height="60" patternUnits="userSpaceOnUse">
      <circle cx="30" cy="30" r="24" fill="none" stroke="#ffffff" stroke-opacity="0.022" stroke-width="2" />
    </pattern>
    <pattern id="halftoneGrid" width="14" height="14" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.5" fill="#ffffff" fill-opacity="0.2" />
    </pattern>
    <linearGradient id="pkgrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${color.secondaryHex}" />
      <stop offset="52%" stop-color="${color.primaryHex}" />
      <stop offset="100%" stop-color="${color.accentHex}" />
    </linearGradient>
    <linearGradient id="proEmblemGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="60%" stop-color="${color.accentHex}" />
      <stop offset="100%" stop-color="${color.primaryHex}" />
    </linearGradient>
    <linearGradient id="swatchA" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f8fafc" />
      <stop offset="100%" stop-color="${color.accentHex}" />
    </linearGradient>
    <linearGradient id="swatchB" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${color.primaryHex}" />
      <stop offset="100%" stop-color="${color.secondaryHex}" />
    </linearGradient>
    <clipPath id="clipIcon1"><circle cx="152" cy="240" r="88" /></clipPath>
    <clipPath id="clipIcon2"><circle cx="152" cy="480" r="88" /></clipPath>
    <clipPath id="clipMainBanner"><rect x="336" y="128" width="710" height="442" rx="14" /></clipPath>
    <clipPath id="clipMainAvatar"><circle cx="1320" cy="348" r="186" /></clipPath>
    <clipPath id="clipStrip"><rect x="424" y="714" width="510" height="152" rx="10" /></clipPath>
    <clipPath id="clipPillCut"><rect x="1030" y="688" width="490" height="204" rx="22" /></clipPath>
  </defs>

  <rect width="1600" height="1050" fill="${color.bgHex}" />
  <rect width="1600" height="1050" fill="url(#bgPatternPro)" />

  <!-- Left 2 Circular Tech Icons -->
  <circle cx="152" cy="240" r="102" fill="none" stroke="${color.borderHex}" stroke-opacity="0.35" stroke-width="2.5" />
  <g clip-path="url(#clipIcon1)">
    ${renderProSurfaceGroup('pk', 64, 152, 176, 176, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
  </g>
  <circle cx="152" cy="240" r="88" fill="none" stroke="${color.borderHex}" stroke-opacity="0.5" stroke-width="2" />
  ${renderCircularIconArtwork(iconSet, 1, 152, 240, color.primaryHex, color.accentHex)}

  <circle cx="152" cy="480" r="102" fill="none" stroke="${color.borderHex}" stroke-opacity="0.35" stroke-width="2.5" />
  <g clip-path="url(#clipIcon2)">
    ${renderProSurfaceGroup('pk', 64, 392, 176, 176, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
  </g>
  <circle cx="152" cy="480" r="88" fill="none" stroke="${color.borderHex}" stroke-opacity="0.5" stroke-width="2" />
  ${renderCircularIconArtwork(iconSet, 2, 152, 480, color.primaryHex, color.accentHex)}

  <!-- Center Main Banner -->
  <rect x="314" y="106" width="754" height="486" rx="26" fill="none" stroke="${color.borderHex}" stroke-opacity="0.36" stroke-width="2.5" />
  <g clip-path="url(#clipMainBanner)">
    ${renderProSurfaceGroup('pk', 336, 128, 710, 442, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
  </g>
  <!-- Left #1 + description -->
  <text x="458" y="346" text-anchor="middle" fill="${color.accentHex}" font-family="Noto Sans, DejaVu Sans" font-size="68" font-weight="700">${escXml(greeting)}</text>
  <text x="404" y="382" fill="${color.textHex}" fill-opacity="0.68" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="11.5" font-weight="700">${escXml(desc.slice(0, 34))}</text>
  <text x="404" y="399" fill="${color.textHex}" fill-opacity="0.54" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="11.5" font-weight="700">${escXml(desc.slice(34, 68))}</text>
  <!-- Center Emblem -->
  ${renderProMonogramBadge(668, 336, 134, initials, color.accentHex, color.primaryHex)}
  <!-- Right Stacked Title -->
  <text x="874" y="344" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="${getFontSizeForTitle(topWord, 56, 7)}" font-weight="700">${escXml(topWord)}</text>
  <text x="874" y="388" text-anchor="middle" fill="${color.accentHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="${getFontSizeForTitle(bottomWord, 36, 9)}" font-weight="700">${escXml(bottomWord)}</text>

  <!-- Right Circular Monogram Avatar -->
  <circle cx="1320" cy="348" r="204" fill="none" stroke="${color.borderHex}" stroke-opacity="0.36" stroke-width="2.5" />
  <g clip-path="url(#clipMainAvatar)">
    ${renderProSurfaceGroup('pk', 1134, 162, 372, 372, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
  </g>
  <circle cx="1320" cy="348" r="186" fill="none" stroke="${color.borderHex}" stroke-opacity="0.55" stroke-width="2" />
  ${renderProMonogramBadge(1320, 336, 152, initials, color.accentHex, color.primaryHex)}

  <!-- Bottom Left Color Swatch Bars -->
  <rect x="132" y="700" width="44" height="184" rx="10" fill="url(#swatchA)" />
  <rect x="196" y="700" width="44" height="184" rx="10" fill="url(#swatchB)" />

  <!-- Bottom Center Ticket / Channel Strip Banner -->
  <rect x="396" y="688" width="566" height="204" rx="22" fill="none" stroke="${color.borderHex}" stroke-opacity="0.36" stroke-width="2.5" />
  <g clip-path="url(#clipStrip)">
    ${renderProSurfaceGroup('pk', 424, 714, 510, 152, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
  </g>
  <text x="688" y="806" text-anchor="middle" fill="${color.textHex}" font-family="Noto Naskh Arabic, Noto Sans, DejaVu Sans" font-size="${stripPx}" font-weight="700">${escXml(stripText)}</text>

  <!-- Bottom Right Cutout Emblem Card -->
  <g clip-path="url(#clipPillCut)">
    <rect x="1030" y="688" width="490" height="204" rx="22" fill="#0c0b12" />
    ${renderProMonogramBadge(1264, 790, 132, initials, color.primaryHex, color.secondaryHex)}
  </g>
  <rect x="1030" y="688" width="490" height="204" rx="22" fill="none" stroke="${color.borderHex}" stroke-opacity="0.36" stroke-width="2.5" />
  <circle cx="1296" cy="790" r="64" fill="#ffffff" />
</svg>`;

  return svgToPng(svg);
}

/**
 * Full Server Branding Showcase Sheet (1600x1200 or 1600x1050) across 3 templates.
 * 100% Watermark-Free ("بدون حقوق").
 */
export function renderBrandingSheetPng(input: BrandingRenderInput): Buffer {
  const tplMeta = resolveTemplateCatalogItem(input.templateId);
  const resolvedInput: BrandingRenderInput = {
    ...input,
    iconSet: input.iconSet || tplMeta.defaultIcon,
    subtitle: input.subtitle || input.serverType || tplMeta.defaultSub,
    stripText: input.stripText || tplMeta.defaultStrip,
    greetingText: input.greetingText || tplMeta.defaultGreeting,
  };
  if (tplMeta.baseEngine === 'vision-bold') {
    return renderVisionBoldSheetPng(resolvedInput);
  }
  if (tplMeta.baseEngine === 'vision-pro') {
    return renderVisionProSheetPng(resolvedInput);
  }

  const color = resolvePackPalette(resolvedInput);
  const name = resolvedInput.serverName.trim().slice(0, 32) || 'AEGIS Store';
  const rawSub = (resolvedInput.subtitle || resolvedInput.serverType || 'store').trim().slice(0, 28);
  const subDisplay = rawSub;
  const greeting = (resolvedInput.greetingText || 'Thank You For Choosing Us').trim().slice(0, 36);
  const stripText = (resolvedInput.stripText || 'welcome').trim().slice(0, 22);
  const initials = getInitials(name);
  const iconSet = resolvedInput.iconSet || 'store';

  const bannerTitlePx = getFontSizeForTitle(name, 88, 11);
  const avatarTitlePx = getFontSizeForTitle(name, 48, 10);
  const welcomeTitlePx = getFontSizeForTitle(name, 44, 12);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200" viewBox="0 0 1600 1200">
  <defs>
    <linearGradient id="bgCanvas" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${color.bgHex}" />
      <stop offset="55%" stop-color="${mixHex(color.bgHex, '#18243b', 0.35)}" />
      <stop offset="100%" stop-color="#09101c" />
    </linearGradient>
    <linearGradient id="pkgrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${color.secondaryHex}" />
      <stop offset="52%" stop-color="${color.primaryHex}" />
      <stop offset="100%" stop-color="${color.accentHex}" />
    </linearGradient>
    <clipPath id="clipBanner"><rect x="130" y="92" width="880" height="492" rx="34" /></clipPath>
    <clipPath id="clipAvatar"><circle cx="1272" cy="340" r="218" /></clipPath>
    <clipPath id="clipBar"><rect x="150" y="810" width="840" height="58" rx="22" /></clipPath>
    <clipPath id="clipPill"><rect x="1088" y="660" width="372" height="126" rx="63" /></clipPath>
    <clipPath id="clipSquare"><rect x="148" y="948" width="168" height="168" rx="34" /></clipPath>
    <clipPath id="clipWelcome"><rect x="518" y="950" width="570" height="178" rx="24" /></clipPath>
  </defs>

  <!-- Deep Clean Backdrop (NO WATERMARK) -->
  <rect width="1600" height="1200" fill="url(#bgCanvas)" />
  <circle cx="520" cy="360" r="460" fill="${color.primaryHex}" opacity="0.11" />
  <circle cx="1260" cy="820" r="380" fill="${color.primaryHex}" opacity="0.08" />

  <!-- Top-Right Greeting Header -->
  <text x="1272" y="80" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="30" font-weight="700" letter-spacing="0.5">${escXml(greeting)}</text>

  <!-- 1. Main Server Banner -->
  <g clip-path="url(#clipBanner)">
    ${packSurfaceSvgGroup('pk', 130, 92, 880, 492, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
    ${renderTemplateOrnamentSvg(tplMeta.accentOrnament, 130, 92, 880, 492, color.accentHex)}
  </g>
  <rect x="130" y="92" width="880" height="492" rx="34" fill="none" stroke="${color.borderHex}" stroke-width="4.5" />
  <text x="570" y="346" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="${bannerTitlePx}" font-weight="700">${escXml(name)}</text>
  <text x="570" y="418" text-anchor="middle" fill="${color.textHex}" fill-opacity="0.92" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="28" font-weight="700" letter-spacing="6">${escXml(subDisplay)}</text>

  <!-- 2. Circular Server Avatar -->
  <g clip-path="url(#clipAvatar)">
    ${packSurfaceSvgGroup('pk', 1054, 122, 436, 436, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
  </g>
  <circle cx="1272" cy="340" r="218" fill="none" stroke="${color.borderHex}" stroke-width="14" />
  <text x="1272" y="342" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="${avatarTitlePx}" font-weight="700">${escXml(name)}</text>
  <text x="1272" y="400" text-anchor="middle" fill="${color.textHex}" fill-opacity="0.9" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="22" font-weight="700" letter-spacing="3">${escXml(subDisplay)}</text>

  <!-- 3. Four Circular Channel Icons (Dynamic selected emblem + secondary badges) -->
  <g>
    <circle cx="250" cy="686" r="64" fill="${color.primaryHex}" stroke="${color.borderHex}" stroke-width="4.5" />
    ${renderCircularIconArtwork(iconSet, 1, 250, 686, color.primaryHex, color.accentHex)}

    <circle cx="400" cy="686" r="64" fill="${color.primaryHex}" stroke="${color.borderHex}" stroke-width="4.5" />
    ${renderCircularIconArtwork(iconSet, 2, 400, 686, color.primaryHex, color.accentHex)}

    <circle cx="550" cy="686" r="64" fill="${color.primaryHex}" stroke="${color.borderHex}" stroke-width="4.5" />
    ${renderEmblemVectorSvg('system', 1, 550, 686, color.primaryHex, color.accentHex)}

    <circle cx="700" cy="686" r="64" fill="${color.primaryHex}" stroke="${color.borderHex}" stroke-width="4.5" />
    ${renderEmblemVectorSvg(iconSet === 'music' ? 'mic' : 'shield', 1, 700, 686, color.primaryHex, color.accentHex)}
  </g>

  <!-- 4. Long Name Bar -->
  <rect x="132" y="790" width="876" height="98" rx="44" fill="#060911" stroke="${color.borderHex}" stroke-width="2.5" />
  <g clip-path="url(#clipBar)">
    ${packSurfaceSvgGroup('pk', 150, 810, 840, 58, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
  </g>
  <rect x="150" y="810" width="840" height="58" rx="22" fill="none" stroke="${color.borderHex}" stroke-width="1.5" opacity="0.6" />
  <text x="570" y="847" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="24" font-weight="700">${escXml(name)}</text>

  <!-- 5. Status / Profile Pill Card -->
  <rect x="1044" y="618" width="460" height="210" rx="28" fill="#05070d" stroke="${color.borderHex}" stroke-width="3" />
  <g clip-path="url(#clipPill)">
    ${packSurfaceSvgGroup('pk', 1088, 660, 372, 126, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
  </g>
  <circle cx="1152" cy="723" r="44" fill="#ffffff" />

  <!-- 6. Tilted Rounded Square Icon -->
  <g transform="rotate(-6 232 1032)">
    <g clip-path="url(#clipSquare)">
      ${packSurfaceSvgGroup('pk', 148, 948, 168, 168, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
    </g>
    <rect x="148" y="948" width="168" height="168" rx="34" fill="none" stroke="${color.textHex}" stroke-width="6" />
    <text x="232" y="1032" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="24" font-weight="700">${escXml(name.slice(0, 14))}</text>
    <text x="232" y="1064" text-anchor="middle" fill="${color.textHex}" fill-opacity="0.85" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="13" font-weight="700">${escXml(subDisplay.slice(0, 16))}</text>
  </g>

  <!-- 7. Circular Initials Badge -->
  <circle cx="420" cy="1036" r="56" fill="${color.primaryHex}" stroke="${color.borderHex}" stroke-width="6" />
  <text x="420" y="1051" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="38" font-weight="700">${escXml(initials)}</text>

  <!-- 8. Welcome Strip -->
  <g clip-path="url(#clipWelcome)">
    ${packSurfaceSvgGroup('pk', 518, 950, 570, 178, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)}
  </g>
  <rect x="518" y="950" width="570" height="178" rx="24" fill="none" stroke="${color.borderHex}" stroke-width="3" />
  <text x="803" y="998" text-anchor="middle" fill="${color.textHex}" fill-opacity="0.92" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="24" font-weight="700">${escXml(stripText)}</text>
  <text x="803" y="1060" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="${welcomeTitlePx}" font-weight="700">${escXml(name)}</text>
  <line x1="728" y1="1090" x2="878" y2="1090" stroke="${color.borderHex}" stroke-opacity="0.65" stroke-width="2" />

  <!-- 9. Three Stylish Divider Lines -->
  <line x1="1142" y1="952" x2="1528" y2="952" stroke="${color.borderHex}" stroke-opacity="0.6" stroke-width="2" />
  <polygon points="1335,938 1344,952 1335,966 1326,952" fill="${color.accentHex}" />

  ${Array.from({ length: 19 }, (_, idx) => {
    const cx = 1152 + idx * 20;
    const dist = Math.abs(9 - idx);
    const ry = Math.max(2, 11 - dist * 1.0);
    const rx = Math.max(2, 4.5 - dist * 0.35);
    return `<ellipse cx="${cx}" cy="1018" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${color.accentHex}" opacity="${(1 - dist * 0.08).toFixed(2)}" />`;
  }).join('')}

  <path d="M 1142 1094 Q 1172 1076 1202 1094 T 1262 1094 T 1322 1094 T 1382 1094 T 1442 1094 T 1502 1094 T 1532 1094" fill="none" stroke="${color.accentHex}" stroke-width="5" stroke-linecap="round" />
</svg>`;

  return svgToPng(svg);
}

/**
 * High-res Server Avatar PNG (1024x1024) - completely watermark-free.
 */
export function renderBrandingAvatarPng(input: BrandingRenderInput): Buffer {
  const tplMeta = resolveTemplateCatalogItem(input.templateId);
  const color = resolvePackPalette(input);
  const name = input.serverName.trim().slice(0, 32) || 'AEGIS Store';
  const sub = (input.subtitle || input.serverType || tplMeta.defaultSub).trim().slice(0, 28);
  const initials = getInitials(name);
  const titlePx = getFontSizeForTitle(name, 146, 9);
  const iconSet = input.iconSet || tplMeta.defaultIcon;

  const surface =
    tplMeta.baseEngine === 'vision-bold'
      ? renderBoldSurfaceGroup('av', 28, 28, 968, 968, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)
      : tplMeta.baseEngine === 'vision-pro'
        ? renderProSurfaceGroup('av', 28, 28, 968, 968, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)
        : packSurfaceSvgGroup('av', 28, 28, 968, 968, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle);

  const emblemTop = iconSet
    ? `<g transform="translate(512, 270) scale(2.1) translate(-512, -270)">${renderCircularIconArtwork(iconSet, 1, 512, 270, color.primaryHex, color.accentHex)}</g>`
    : '';

  const centerArtwork =
    tplMeta.baseEngine === 'vision-pro'
      ? `
        ${renderProMonogramBadge(512, 460, 380, initials, color.accentHex, color.primaryHex)}
        <text x="512" y="790" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="64" font-weight="700">${escXml(name)}</text>
      `
      : `
        ${emblemTop}
        <text x="512" y="560" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="${titlePx}" font-weight="700">${escXml(name)}</text>
        <text x="512" y="655" text-anchor="middle" fill="${color.textHex}" fill-opacity="0.9" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="44" font-weight="700" letter-spacing="8">${escXml(sub)}</text>
      `;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <pattern id="dotMesh" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="5" cy="5" r="2" fill="#ffffff" fill-opacity="0.2" />
    </pattern>
    <pattern id="halftoneGrid" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="5" cy="5" r="2" fill="#ffffff" fill-opacity="0.2" />
    </pattern>
    <linearGradient id="avgrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${color.secondaryHex}" />
      <stop offset="50%" stop-color="${color.primaryHex}" />
      <stop offset="100%" stop-color="${color.accentHex}" />
    </linearGradient>
    <linearGradient id="proEmblemGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="60%" stop-color="${color.accentHex}" />
      <stop offset="100%" stop-color="${color.primaryHex}" />
    </linearGradient>
    <clipPath id="clipAv"><rect x="28" y="28" width="968" height="968" rx="86" /></clipPath>
  </defs>
  <rect width="1024" height="1024" fill="${color.bgHex}" />
  <g clip-path="url(#clipAv)">
    ${surface}
    ${renderTemplateOrnamentSvg(tplMeta.accentOrnament, 28, 28, 968, 968, color.accentHex)}
  </g>
  <rect x="28" y="28" width="968" height="968" rx="86" fill="none" stroke="${color.borderHex}" stroke-width="18" />
  ${centerArtwork}
</svg>`;

  return svgToPng(svg);
}

/**
 * High-res Server Banner PNG (1600x900) - completely watermark-free.
 */
export function renderBrandingBannerPng(input: BrandingRenderInput): Buffer {
  const tplMeta = resolveTemplateCatalogItem(input.templateId);
  const color = resolvePackPalette(input);
  const name = input.serverName.trim().slice(0, 32) || 'AEGIS Store';
  const sub = (input.subtitle || input.serverType || tplMeta.defaultSub).trim().slice(0, 28);
  const arabicTag = (input.arabicTag || '').trim().slice(0, 18);
  const titlePx = getFontSizeForTitle(name, 140, 11);
  const iconSet = input.iconSet || tplMeta.defaultIcon;

  const surface =
    tplMeta.baseEngine === 'vision-bold'
      ? renderBoldSurfaceGroup('bn', 30, 30, 1540, 840, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)
      : tplMeta.baseEngine === 'vision-pro'
        ? renderProSurfaceGroup('bn', 30, 30, 1540, 840, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)
        : packSurfaceSvgGroup('bn', 30, 30, 1540, 840, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
  <defs>
    <pattern id="dotMesh" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="5" cy="5" r="2" fill="#ffffff" fill-opacity="0.2" />
    </pattern>
    <pattern id="halftoneGrid" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="5" cy="5" r="2" fill="#ffffff" fill-opacity="0.2" />
    </pattern>
    <linearGradient id="bngrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${color.secondaryHex}" />
      <stop offset="52%" stop-color="${color.primaryHex}" />
      <stop offset="100%" stop-color="${color.accentHex}" />
    </linearGradient>
    <clipPath id="clipBn"><rect x="30" y="30" width="1540" height="840" rx="52" /></clipPath>
  </defs>
  <rect width="1600" height="900" fill="${color.bgHex}" />
  <g clip-path="url(#clipBn)">
    ${surface}
    ${renderTemplateOrnamentSvg(tplMeta.accentOrnament, 30, 30, 1540, 840, color.accentHex)}
  </g>
  <rect x="30" y="30" width="1540" height="840" rx="52" fill="none" stroke="${color.borderHex}" stroke-width="10" />
  <g transform="translate(800, 220) scale(1.65) translate(-800, -220)">
    ${renderCircularIconArtwork(iconSet, 1, 800, 220, color.primaryHex, color.accentHex)}
  </g>
  ${
    arabicTag
      ? `<text x="1180" y="250" text-anchor="middle" fill="${color.textHex}" fill-opacity="0.88" font-family="Noto Naskh Arabic, Noto Sans, DejaVu Sans" font-size="42" font-weight="700">${escXml(arabicTag)}</text>`
      : ''
  }
  <text x="800" y="478" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="${titlePx}" font-weight="700">${escXml(name)}</text>
  <text x="800" y="576" text-anchor="middle" fill="${color.textHex}" fill-opacity="0.9" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="42" font-weight="700" letter-spacing="10">${escXml(sub)}</text>
</svg>`;

  return svgToPng(svg);
}

/**
 * Standalone Channel/Rules/Ticket Strip Banner PNG (1200x360) — completely watermark-free.
 */
export function renderBrandingStripPng(input: BrandingRenderInput): Buffer {
  const tplMeta = resolveTemplateCatalogItem(input.templateId);
  const color = resolvePackPalette(input);
  const stripText = (input.stripText || input.serverName || tplMeta.defaultStrip).trim().slice(0, 26);
  const titlePx = getFontSizeForTitle(stripText, 110, 10);

  const surface =
    tplMeta.baseEngine === 'vision-bold'
      ? renderBoldSurfaceGroup('st', 16, 16, 1168, 328, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)
      : tplMeta.baseEngine === 'vision-pro'
        ? renderProSurfaceGroup('st', 16, 16, 1168, 328, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle)
        : packSurfaceSvgGroup('st', 16, 16, 1168, 328, color.primaryHex, color.secondaryHex, color.accentHex, color.gradientStyle);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="360" viewBox="0 0 1200 360">
  <defs>
    <pattern id="dotMesh" width="18" height="18" patternUnits="userSpaceOnUse">
      <circle cx="4" cy="4" r="1.4" fill="#ffffff" fill-opacity="0.22" />
    </pattern>
    <pattern id="halftoneGrid" width="16" height="16" patternUnits="userSpaceOnUse">
      <circle cx="4" cy="4" r="1.5" fill="#ffffff" fill-opacity="0.2" />
    </pattern>
    <linearGradient id="stgrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${color.secondaryHex}" />
      <stop offset="52%" stop-color="${color.primaryHex}" />
      <stop offset="100%" stop-color="${color.accentHex}" />
    </linearGradient>
    <clipPath id="clipSt"><rect x="16" y="16" width="1168" height="328" rx="34" /></clipPath>
  </defs>
  <rect width="1200" height="360" fill="${color.bgHex}" />
  <g clip-path="url(#clipSt)">
    ${surface}
  </g>
  <rect x="16" y="16" width="1168" height="328" rx="34" fill="none" stroke="${color.borderHex}" stroke-width="6" />
  <text x="600" y="212" text-anchor="middle" fill="${color.textHex}" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="${titlePx}" font-weight="700">${escXml(stripText)}</text>
</svg>`;

  return svgToPng(svg);
}

/**
 * Graphical Auto-Line Divider PNG (1200x90) rendered cleanly for Discord chats.
 * Transparent background + crisp vector neon/silk/gold/double/wave artwork (Zero watermarks).
 */
export function renderAutoLineDividerPng(opts?: {
  style?: 'neon' | 'silk' | 'gold' | 'double' | 'wave';
  primaryHex?: string;
  secondaryHex?: string;
  text?: string;
}): Buffer {
  const style = opts?.style || 'neon';
  const c1 = normalizeHex(opts?.primaryHex || '#38bdf8', '#38bdf8');
  const c2 = normalizeHex(opts?.secondaryHex || mixHex(c1, '#a855f7', 0.45), '#a855f7');
  const light = mixHex(c1, '#ffffff', 0.45);
  const label = (opts?.text || '').trim().slice(0, 34);

  let shapeSvg = '';
  if (style === 'wave') {
    shapeSvg = `
      <path d="M 40 45 Q 112 18 184 45 T 328 45 T 472 45 T 616 45 T 760 45 T 904 45 T 1048 45 T 1160 45" fill="none" stroke="url(#lineGrad)" stroke-width="7" stroke-linecap="round" opacity="0.45" />
      <path d="M 40 45 Q 112 18 184 45 T 328 45 T 472 45 T 616 45 T 760 45 T 904 45 T 1048 45 T 1160 45" fill="none" stroke="${light}" stroke-width="3" stroke-linecap="round" />
      <circle cx="40" cy="45" r="7" fill="${c1}" />
      <circle cx="1160" cy="45" r="7" fill="${c2}" />
    `;
  } else if (style === 'gold') {
    shapeSvg = `
      <line x1="60" y1="45" x2="1140" y2="45" stroke="url(#lineGrad)" stroke-width="3.5" stroke-linecap="round" />
      <line x1="180" y1="36" x2="1020" y2="36" stroke="${light}" stroke-opacity="0.35" stroke-width="1.2" />
      <line x1="180" y1="54" x2="1020" y2="54" stroke="${light}" stroke-opacity="0.35" stroke-width="1.2" />
      <polygon points="600,26 616,45 600,64 584,45" fill="${c1}" stroke="${light}" stroke-width="2" />
      <polygon points="340,37 347,45 340,53 333,45" fill="${light}" />
      <polygon points="860,37 867,45 860,53 853,45" fill="${light}" />
    `;
  } else if (style === 'double') {
    shapeSvg = `
      <line x1="55" y1="36" x2="1145" y2="36" stroke="url(#lineGrad)" stroke-width="3" stroke-linecap="round" />
      <line x1="105" y1="54" x2="1095" y2="54" stroke="url(#lineGrad)" stroke-width="3" stroke-linecap="round" opacity="0.85" />
      <circle cx="600" cy="45" r="10" fill="#0b1322" stroke="${light}" stroke-width="3" />
      <circle cx="600" cy="45" r="4" fill="${c1}" />
    `;
  } else if (style === 'silk') {
    shapeSvg = `
      <rect x="60" y="39" width="1080" height="12" rx="6" fill="url(#lineGrad)" opacity="0.88" />
      <rect x="140" y="42" width="920" height="6" rx="3" fill="${light}" opacity="0.55" />
    `;
  } else {
    // neon
    shapeSvg = `
      <line x1="50" y1="45" x2="1150" y2="45" stroke="url(#lineGrad)" stroke-width="14" stroke-linecap="round" opacity="0.22" />
      <line x1="70" y1="45" x2="1130" y2="45" stroke="url(#lineGrad)" stroke-width="6" stroke-linecap="round" opacity="0.72" />
      <line x1="90" y1="45" x2="1110" y2="45" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.92" />
      ${Array.from({ length: 13 }, (_, idx) => {
        const cx = 300 + idx * 50;
        const dist = Math.abs(6 - idx);
        const r = Math.max(2, 6.5 - dist * 0.75);
        return `<circle cx="${cx}" cy="45" r="${r.toFixed(1)}" fill="${dist === 0 ? '#ffffff' : light}" opacity="${(1 - dist * 0.1).toFixed(2)}" />`;
      }).join('')}
    `;
  }

  const labelOverlay = label
    ? `
      <rect x="440" y="21" width="320" height="48" rx="24" fill="#0b1322" stroke="${c1}" stroke-width="2" />
      <text x="600" y="53" text-anchor="middle" fill="#ffffff" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="22" font-weight="700">${escXml(label)}</text>
    `
    : '';

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="90" viewBox="0 0 1200 90">
  <defs>
    <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${c1}" stop-opacity="0.1" />
      <stop offset="25%" stop-color="${c1}" stop-opacity="1" />
      <stop offset="50%" stop-color="${light}" stop-opacity="1" />
      <stop offset="75%" stop-color="${c2}" stop-opacity="1" />
      <stop offset="100%" stop-color="${c2}" stop-opacity="0.1" />
    </linearGradient>
  </defs>
  ${shapeSvg}
  ${labelOverlay}
</svg>`;

  return svgToPng(svg);
}

/**
 * Fetch image safely (HTTPS/HTTP with 2.5s timeout & 1.5MB cap) and detect MIME for SVG embedding.
 */
export async function fetchImageDataUriSafe(url?: string): Promise<string | undefined> {
  if (!url || !/^https:\/\/(cdn\.discordapp\.com|media\.discordapp\.net)\//i.test(url)) {
    return undefined;
  }
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return undefined;
    const arr = new Uint8Array(await res.arrayBuffer());
    if (arr.length < 32 || arr.length > 1_500_000) return undefined;
    const mime =
      arr[0] === 0x89 && arr[1] === 0x50
        ? 'image/png'
        : arr[0] === 0xff && arr[1] === 0xd8
          ? 'image/jpeg'
          : arr[0] === 0x52 && arr[1] === 0x49
            ? 'image/webp'
            : '';
    if (!mime) return undefined;
    return `data:${mime};base64,${Buffer.from(arr).toString('base64')}`;
  } catch {
    return undefined;
  }
}

/**
 * Visual Server Stats PNG Card (1200x520) showing Guild Avatar, Members, Bots Count, Channels, Roles, Boosts.
 */
export function renderServerStatsCardPng(opts: {
  guildName: string;
  guildId: string;
  memberCount: number;
  onlineCount: number;
  botCount: number;
  roleCount: number;
  channelCount: number;
  boostTier: number;
  boostCount: number;
  iconDataUri?: string;
}): Buffer {
  const gName = (opts.guildName || 'Discord Server').trim().slice(0, 28);
  const initials = getInitials(gName);
  const humans = Math.max(0, opts.memberCount - opts.botCount);
  const titlePx = getFontSizeForTitle(gName, 44, 15);

  const statBoxes: Array<{ label: string; value: string; accent: string }> = [
    { label: 'إجمالي الأعضاء', value: opts.memberCount.toLocaleString('en-US'), accent: '#38bdf8' },
    { label: 'عدد البوتات', value: opts.botCount.toLocaleString('en-US'), accent: '#a855f7' },
    { label: 'الأعضاء البشر', value: humans.toLocaleString('en-US'), accent: '#10b981' },
    { label: 'المتصلين الآن', value: opts.onlineCount.toLocaleString('en-US'), accent: '#22c55e' },
    { label: 'الرومات', value: opts.channelCount.toLocaleString('en-US'), accent: '#60a5fa' },
    { label: 'الرتب', value: opts.roleCount.toLocaleString('en-US'), accent: '#f59e0b' },
  ];

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="520" viewBox="0 0 1200 520">
  <defs>
    <linearGradient id="stbg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#090f1d" />
      <stop offset="100%" stop-color="#111c33" />
    </linearGradient>
    <clipPath id="iconClip"><circle cx="130" cy="130" r="76" /></clipPath>
  </defs>
  <rect width="1200" height="520" rx="28" fill="url(#stbg)" stroke="#243554" stroke-width="3" />
  <circle cx="1050" cy="90" r="190" fill="#336795" opacity="0.14" />
  <circle cx="200" cy="460" r="220" fill="#a855f7" opacity="0.08" />

  <!-- Server Icon -->
  <circle cx="130" cy="130" r="80" fill="#17243d" stroke="#38bdf8" stroke-width="4" />
  ${
    opts.iconDataUri
      ? `<image href="${opts.iconDataUri}" x="54" y="54" width="152" height="152" clip-path="url(#iconClip)" preserveAspectRatio="xMidYMid slice" />`
      : `<text x="130" y="148" text-anchor="middle" fill="#ffffff" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="48" font-weight="700">${escXml(initials)}</text>`
  }

  <!-- Server Title & Boost Badge -->
  <text x="242" y="114" fill="#ffffff" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="${titlePx}" font-weight="700">${escXml(gName)}</text>
  <text x="242" y="156" fill="#94a3b8" font-family="Noto Sans, DejaVu Sans" font-size="20" font-weight="700">ID: ${escXml(opts.guildId)}  ·  Level ${opts.boostTier} Boost (${opts.boostCount})</text>
  <rect x="242" y="176" width="210" height="32" rx="10" fill="#0f253c" stroke="#38bdf8" stroke-opacity="0.4" stroke-width="1.5" />
  <text x="347" y="198" text-anchor="middle" fill="#38bdf8" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="16" font-weight="700">LIVE SERVER STATS</text>

  <!-- 6 Metric Cards (3x2 grid) -->
  ${statBoxes
    .map((b, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const bx = 54 + col * 372;
      const by = 248 + row * 124;
      return `
        <rect x="${bx}" y="${by}" width="348" height="102" rx="18" fill="#0e172a" stroke="#1e2f4d" stroke-width="2" />
        <rect x="${bx + 18}" y="${by + 20}" width="6" height="62" rx="3" fill="${b.accent}" />
        <text x="${bx + 324}" y="${by + 42}" text-anchor="end" fill="#94a3b8" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="20" font-weight="700">${escXml(b.label)}</text>
        <text x="${bx + 324}" y="${by + 82}" text-anchor="end" fill="#ffffff" font-family="Noto Sans, DejaVu Sans" font-size="36" font-weight="700">${escXml(b.value)}</text>
      `;
    })
    .join('')}
</svg>`;

  return svgToPng(svg);
}

/**
 * Visual Bots Roster PNG Card (1200x540) showing Guild Bot Count + Named Bot List.
 */
export function renderBotsOverviewCardPng(opts: {
  guildName: string;
  totalBots: number;
  totalMembers: number;
  bots: Array<{ username: string; id: string }>;
  iconDataUri?: string;
}): Buffer {
  const gName = (opts.guildName || 'Server Bots').trim().slice(0, 28);
  const shown = opts.bots.slice(0, 12);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="540" viewBox="0 0 1200 540">
  <defs>
    <linearGradient id="btbg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#090f1d" />
      <stop offset="100%" stop-color="#141933" />
    </linearGradient>
    <clipPath id="btIconClip"><circle cx="96" cy="84" r="46" /></clipPath>
  </defs>
  <rect width="1200" height="540" rx="28" fill="url(#btbg)" stroke="#312e81" stroke-width="3" />
  <circle cx="96" cy="84" r="48" fill="#1e1b4b" stroke="#8b5cf6" stroke-width="3" />
  ${
    opts.iconDataUri
      ? `<image href="${opts.iconDataUri}" x="50" y="38" width="92" height="92" clip-path="url(#btIconClip)" preserveAspectRatio="xMidYMid slice" />`
      : `<text x="96" y="96" text-anchor="middle" fill="#ffffff" font-family="Noto Sans, DejaVu Sans" font-size="28" font-weight="700">BOT</text>`
  }
  <text x="168" y="76" fill="#ffffff" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="34" font-weight="700">${escXml(gName)}</text>
  <text x="168" y="114" fill="#c4b5fd" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="22" font-weight="700">عدد البوتات: ${opts.totalBots}  ·  إجمالي الأعضاء: ${opts.totalMembers}</text>

  ${
    shown.length
      ? shown
          .map((b, i) => {
            const col = i % 3;
            const row = Math.floor(i / 3);
            const x = 50 + col * 372;
            const y = 160 + row * 86;
            const nm = b.username.slice(0, 20);
            return `
              <rect x="${x}" y="${y}" width="352" height="72" rx="14" fill="#0e172a" stroke="#3730a3" stroke-width="1.5" />
              <circle cx="${x + 28}" cy="${y + 36}" r="8" fill="#10b981" />
              <text x="${x + 50}" y="${y + 33}" fill="#ffffff" font-family="Noto Sans, DejaVu Sans" font-size="19" font-weight="700">${escXml(nm)}</text>
              <text x="${x + 50}" y="${y + 56}" fill="#94a3b8" font-family="Noto Sans, DejaVu Sans" font-size="14" font-weight="700">${escXml(b.id)}</text>
            `;
          })
          .join('')
      : `<text x="600" y="330" text-anchor="middle" fill="#94a3b8" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="28" font-weight="700">تم رصد ${opts.totalBots} بوتات داخل السيرفر</text>`
  }
</svg>`;

  return svgToPng(svg);
}

/**
 * Visual User Profile Card PNG (1000x360) for `userinfo` command.
 */
export function renderUserProfileCardPng(opts: {
  username: string;
  displayName: string;
  userId: string;
  createdAtText: string;
  accountAgeDays: number;
  rolesCount: number;
  avatarDataUri?: string;
}): Buffer {
  const dn = (opts.displayName || opts.username || 'User').trim().slice(0, 26);
  const un = (opts.username || 'user').trim().slice(0, 26);
  const initials = getInitials(dn);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="360" viewBox="0 0 1000 360">
  <defs>
    <linearGradient id="upbg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b1322" />
      <stop offset="100%" stop-color="#13223a" />
    </linearGradient>
    <clipPath id="upAvClip"><circle cx="150" cy="180" r="96" /></clipPath>
  </defs>
  <rect width="1000" height="360" rx="28" fill="url(#upbg)" stroke="#2b456e" stroke-width="3" />
  <circle cx="150" cy="180" r="102" fill="#17243d" stroke="#38bdf8" stroke-width="5" />
  ${
    opts.avatarDataUri
      ? `<image href="${opts.avatarDataUri}" x="54" y="84" width="192" height="192" clip-path="url(#upAvClip)" preserveAspectRatio="xMidYMid slice" />`
      : `<text x="150" y="200" text-anchor="middle" fill="#ffffff" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="56" font-weight="700">${escXml(initials)}</text>`
  }
  <text x="290" y="110" fill="#ffffff" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="40" font-weight="700">${escXml(dn)}</text>
  <text x="290" y="148" fill="#38bdf8" font-family="Noto Sans, DejaVu Sans" font-size="22" font-weight="700">@${escXml(un)}  ·  ID: ${escXml(opts.userId)}</text>

  <rect x="290" y="185" width="210" height="98" rx="16" fill="#0e172a" stroke="#1e2f4d" stroke-width="2" />
  <text x="395" y="218" text-anchor="middle" fill="#94a3b8" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="16" font-weight="700">تاريخ الإنشاء</text>
  <text x="395" y="258" text-anchor="middle" fill="#ffffff" font-family="Noto Sans, DejaVu Sans" font-size="22" font-weight="700">${escXml(opts.createdAtText)}</text>

  <rect x="520" y="185" width="200" height="98" rx="16" fill="#0e172a" stroke="#1e2f4d" stroke-width="2" />
  <text x="620" y="218" text-anchor="middle" fill="#94a3b8" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="16" font-weight="700">عمر الحساب</text>
  <text x="620" y="258" text-anchor="middle" fill="#10b981" font-family="Noto Sans, DejaVu Sans" font-size="24" font-weight="700">${opts.accountAgeDays} Days</text>

  <rect x="740" y="185" width="200" height="98" rx="16" fill="#0e172a" stroke="#1e2f4d" stroke-width="2" />
  <text x="840" y="218" text-anchor="middle" fill="#94a3b8" font-family="Noto Sans, Noto Naskh Arabic, DejaVu Sans" font-size="16" font-weight="700">عدد الرتب</text>
  <text x="840" y="258" text-anchor="middle" fill="#f59e0b" font-family="Noto Sans, DejaVu Sans" font-size="26" font-weight="700">${opts.rolesCount}</text>
</svg>`;

  return svgToPng(svg);
}

const CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildBrandingZipBuffer(input: BrandingRenderInput): Buffer {
  const color = resolvePackPalette(input);
  const sheet = renderBrandingSheetPng(input);
  const avatar = renderBrandingAvatarPng(input);
  const banner = renderBrandingBannerPng(input);
  const strip = renderBrandingStripPng(input);
  const readme = Buffer.from(
    [
      `Template: ${input.templateId || 'classic-store'}`,
      `Server Name: ${input.serverName}`,
      `Server Type: ${input.serverType || 'General'}`,
      `Style: ${color.gradientStyle}`,
      `Primary: ${color.primaryHex} | Secondary: ${color.secondaryHex} | Accent: ${color.accentHex} | Border: ${color.borderHex} | Text: ${color.textHex} | BG: ${color.bgHex}`,
      `Generated cleanly without watermarks.`,
    ].join('\n'),
    'utf8'
  );

  const entries: Array<{ name: string; data: Buffer }> = [
    { name: 'pack-sheet.png', data: sheet },
    { name: 'server-avatar.png', data: avatar },
    { name: 'server-banner.png', data: banner },
    { name: 'channel-strip.png', data: strip },
    { name: 'pack-info.txt', data: readme },
  ];

  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const data = entry.data;
    const crc = crc32(data);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    localParts.push(local, data);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    centralParts.push(central);

    offset += local.length + data.length;
  }

  const centralSize = centralParts.reduce((s, b) => s + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}
