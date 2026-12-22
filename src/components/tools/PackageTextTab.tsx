import { useCallback, useEffect, useRef, useState, type ChangeEvent, type PointerEvent } from 'react';
import {
  Circle,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Move,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type { Locale } from '../../types/cloud';

interface PackageTextTabProps {
  locale: Locale;
}

type FrameAspectId = 'banner-wide' | 'avatar-square' | 'cover-hd' | 'package-box' | 'custom';
type SurfaceId =
  | 'transparent'
  | 'banner-dark'
  | 'banner-discord'
  | 'banner-gold'
  | 'kraft-box'
  | 'clean-white'
  | 'custom';
type TextBlendMode = 'source-over' | 'multiply' | 'soft-light' | 'overlay' | 'screen';
type TextPresetStyle = 'clean' | 'gradient' | 'neon' | 'ink' | 'foil-gold' | 'label-tag';
type TextDirection = 'auto' | 'rtl' | 'ltr';

interface BannerTextLayer {
  id: string;
  text: string;
  xPct: number;
  yPct: number;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  fontFamily: string;
  fontWeight: '500' | '700' | '800' | '900';
  color: string;
  useGradient: boolean;
  gradientColor2: string;
  strokeColor: string;
  strokeWidth: number;
  opacity: number;
  rotationDeg: number;
  skewXDeg: number;
  skewYDeg: number;
  blendMode: TextBlendMode;
  presetStyle: TextPresetStyle;
  glowColor: string;
  shadowStrength: number;
  badgeColor: string;
  direction: TextDirection;
}

const FRAME_PRESETS: Array<{
  id: Exclude<FrameAspectId, 'custom'>;
  labelAr: string;
  labelEn: string;
  w: number;
  h: number;
}> = [
  { id: 'banner-wide', labelAr: 'بنر عريض (1600×560)', labelEn: 'Wide Banner (1600×560)', w: 1600, h: 560 },
  { id: 'avatar-square', labelAr: 'صورة صغيرة / لوجو (800×800)', labelEn: 'Small Image / Avatar (800×800)', w: 800, h: 800 },
  { id: 'cover-hd', labelAr: 'كفر / بوستر (1600×900)', labelEn: 'HD Cover (1600×900)', w: 1600, h: 900 },
  { id: 'package-box', labelAr: 'باكج / علبة (1200×900)', labelEn: 'Package Box (1200×900)', w: 1200, h: 900 },
];

const SURFACE_PRESETS: Array<{
  id: Exclude<SurfaceId, 'custom'>;
  labelAr: string;
  labelEn: string;
  swatch: string;
}> = [
  { id: 'transparent', labelAr: 'خلفية شفافة (PNG)', labelEn: 'Transparent', swatch: 'transparent' },
  { id: 'banner-dark', labelAr: 'بنر داكن أنيق', labelEn: 'Dark Slate Banner', swatch: '#0f172a' },
  { id: 'banner-discord', labelAr: 'بنر أزرق دسكورد', labelEn: 'Discord Blue/Violet', swatch: '#4f46e5' },
  { id: 'banner-gold', labelAr: 'فخم أسود وذهبي', labelEn: 'Royal Gold & Black', swatch: '#18140d' },
  { id: 'clean-white', labelAr: 'خلفية بيضاء نظيفة', labelEn: 'Clean White', swatch: '#f1f5f9' },
  { id: 'kraft-box', labelAr: 'كرتون كرافت طبيعي', labelEn: 'Kraft Box', swatch: '#b9936c' },
];

const COLOR_SWATCHES = [
  '#ffffff',
  '#0f172a',
  '#ef4444',
  '#f59e0b',
  '#eab308',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#f43f5e',
  '#d4af37',
];

const STYLE_PRESETS: Array<{
  id: TextPresetStyle;
  labelAr: string;
  labelEn: string;
  apply: (current: BannerTextLayer) => Partial<BannerTextLayer>;
}> = [
  {
    id: 'clean',
    labelAr: 'كتابة صافية بارزة',
    labelEn: 'Crisp Clear Text',
    apply: () => ({
      presetStyle: 'clean',
      useGradient: false,
      blendMode: 'source-over',
      opacity: 1,
      strokeWidth: 0,
      shadowStrength: 0.35,
      glowColor: '#000000',
    }),
  },
  {
    id: 'gradient',
    labelAr: 'حروف بتدرج ألوان',
    labelEn: 'Gradient Letters',
    apply: (cur) => ({
      presetStyle: 'gradient',
      useGradient: true,
      color: cur.color === '#0f172a' ? '#38bdf8' : cur.color,
      gradientColor2: '#ec4899',
      blendMode: 'source-over',
      opacity: 1,
      strokeWidth: 2,
      strokeColor: '#090d16',
      shadowStrength: 0.45,
      glowColor: '#38bdf8',
    }),
  },
  {
    id: 'neon',
    labelAr: 'حروف نيون متوهجة',
    labelEn: 'Neon Glow',
    apply: (cur) => ({
      presetStyle: 'neon',
      useGradient: false,
      color: '#ffffff',
      strokeColor: cur.color === '#ffffff' || cur.color === '#0f172a' ? '#06b6d4' : cur.color,
      strokeWidth: 3,
      glowColor: cur.color === '#ffffff' || cur.color === '#0f172a' ? '#06b6d4' : cur.color,
      blendMode: 'source-over',
      opacity: 1,
      shadowStrength: 0.9,
    }),
  },
  {
    id: 'foil-gold',
    labelAr: 'طباعة ذهبية فاخرة',
    labelEn: 'Luxury Gold Foil',
    apply: () => ({
      presetStyle: 'foil-gold',
      useGradient: true,
      color: '#f7e5a3',
      gradientColor2: '#b8860b',
      blendMode: 'source-over',
      opacity: 1,
      strokeWidth: 1,
      strokeColor: '#4a3500',
      shadowStrength: 0.45,
      glowColor: '#000000',
    }),
  },
  {
    id: 'ink',
    labelAr: 'حبر مطبوع على الخامة',
    labelEn: 'Natural Ink Blend',
    apply: () => ({
      presetStyle: 'ink',
      useGradient: false,
      color: '#1b1612',
      blendMode: 'multiply',
      opacity: 0.88,
      strokeWidth: 0,
      shadowStrength: 0.14,
      glowColor: '#000000',
    }),
  },
  {
    id: 'label-tag',
    labelAr: 'تيكيت / ملصق مرتب',
    labelEn: 'Badge Label Tag',
    apply: () => ({
      presetStyle: 'label-tag',
      useGradient: false,
      color: '#0f172a',
      badgeColor: '#f8fafc',
      blendMode: 'source-over',
      opacity: 1,
      strokeWidth: 0,
      shadowStrength: 0.4,
      glowColor: '#000000',
    }),
  },
];

const FONT_OPTIONS = [
  { labelAr: 'عربي / كردي / إنجليزي (Noto Sans)', labelEn: 'Universal (Noto / Cairo)', value: "'Noto Sans Arabic', 'Cairo', 'Tajawal', 'Plus Jakarta Sans', sans-serif" },
  { labelAr: 'عصري جريء (Modern Display)', labelEn: 'Modern Bold Display', value: "'Plus Jakarta Sans', 'Noto Sans Arabic', 'Segoe UI', sans-serif" },
  { labelAr: 'فخم كلاسيكي (Editorial Serif)', labelEn: 'Editorial Serif', value: "'Amiri', Georgia, 'Times New Roman', serif" },
  { labelAr: 'تقني وأكواد (JetBrains Mono)', labelEn: 'Mono / Code', value: "'JetBrains Mono', ui-monospace, monospace" },
  { labelAr: 'عريض بارز (Heavy Title)', labelEn: 'Heavy Impact', value: "Impact, 'Arial Black', 'Noto Sans Arabic', sans-serif" },
];

function drawStudioSurface(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  surface: Exclude<SurfaceId, 'custom'>,
  forExport: boolean
) {
  ctx.clearRect(0, 0, w, h);

  if (surface === 'transparent') {
    if (!forExport) {
      // Editor-only subtle checkerboard so user sees transparent regions clearly
      const cell = 24;
      for (let y = 0; y < h; y += cell) {
        for (let x = 0; x < w; x += cell) {
          const isEven = ((x / cell) + (y / cell)) % 2 === 0;
          ctx.fillStyle = isEven ? '#181e29' : '#222a38';
          ctx.fillRect(x, y, cell, cell);
        }
      }
    }
    return;
  }

  if (surface === 'banner-dark') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#090d16');
    grad.addColorStop(0.55, '#111827');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createRadialGradient(w * 0.28, h * 0.3, w * 0.04, w * 0.32, h * 0.35, w * 0.55);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    const glow2 = ctx.createRadialGradient(w * 0.78, h * 0.75, w * 0.02, w * 0.78, h * 0.75, w * 0.45);
    glow2.addColorStop(0, 'rgba(139, 92, 246, 0.2)');
    glow2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  if (surface === 'banner-discord') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#312e81');
    grad.addColorStop(0.5, '#4f46e5');
    grad.addColorStop(1, '#7c3aed');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const spot = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.04, w * 0.5, h * 0.45, w * 0.6);
    spot.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    spot.addColorStop(1, 'rgba(0, 0, 0, 0.15)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  if (surface === 'banner-gold') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0d0b08');
    grad.addColorStop(0.5, '#19150d');
    grad.addColorStop(1, '#090806');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const goldGlow = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.55);
    goldGlow.addColorStop(0, 'rgba(212, 175, 55, 0.22)');
    goldGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = goldGlow;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
    ctx.lineWidth = Math.max(2, Math.round(w * 0.0025));
    const pad = Math.round(Math.min(w, h) * 0.045);
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    return;
  }

  if (surface === 'clean-white') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#e8edf3');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  // kraft-box natural textured cardboard
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#c69f79');
  bg.addColorStop(1, '#a9825c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {
    const px = (i * 197 + 31) % w;
    const py = (i * 313 + 79) % h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(40,22,8,0.04)';
    ctx.fillRect(px, py, (i % 4) + 1, 1);
  }
}

export function PackageTextTab({ locale }: PackageTextTabProps) {
  const isAr = locale === 'ar';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const uploadedImgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    layerId: string;
    startClientX: number;
    startClientY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);

  const [aspectMode, setAspectMode] = useState<FrameAspectId>('banner-wide');
  const [surface, setSurface] = useState<SurfaceId>('banner-dark');
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({ w: 1600, h: 560 });
  const [roundPreview, setRoundPreview] = useState(false);
  const [uploadName, setUploadName] = useState<string>('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const [layers, setLayers] = useState<BannerTextLayer[]>(() => [
    {
      id: 'layer_main',
      text: 'ايجيس',
      xPct: 50,
      yPct: 45,
      fontSize: 96,
      lineHeight: 1.15,
      letterSpacing: 0,
      fontFamily: FONT_OPTIONS[0].value,
      fontWeight: '800',
      color: '#38bdf8',
      useGradient: true,
      gradientColor2: '#a855f7',
      strokeColor: '#090d16',
      strokeWidth: 2,
      opacity: 1,
      rotationDeg: 0,
      skewXDeg: 0,
      skewYDeg: 0,
      blendMode: 'source-over',
      presetStyle: 'gradient',
      glowColor: '#38bdf8',
      shadowStrength: 0.45,
      badgeColor: '#f8fafc',
      direction: 'auto',
    },
    {
      id: 'layer_sub',
      text: isAr ? 'ايجيس · أي لغة وبأي لون' : 'ايجيس · ANY COLOR · ANY LANGUAGE',
      xPct: 50,
      yPct: 70,
      fontSize: 34,
      lineHeight: 1.25,
      letterSpacing: 0,
      fontFamily: FONT_OPTIONS[0].value,
      fontWeight: '700',
      color: '#f8fafc',
      useGradient: false,
      gradientColor2: '#ec4899',
      strokeColor: '#000000',
      strokeWidth: 0,
      opacity: 0.92,
      rotationDeg: 0,
      skewXDeg: 0,
      skewYDeg: 0,
      blendMode: 'source-over',
      presetStyle: 'clean',
      glowColor: '#000000',
      shadowStrength: 0.3,
      badgeColor: '#f8fafc',
      direction: 'auto',
    },
  ]);

  const [selectedLayerId, setSelectedLayerId] = useState<string>('layer_main');
  const activeLayer = layers.find((l) => l.id === selectedLayerId) || layers[0] || null;

  const updateLayer = useCallback((id: string, patch: Partial<BannerTextLayer>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }, []);

  const renderCanvas = useCallback(
    (forExport: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { w, h } = canvasSize;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      if (surface === 'custom' && uploadedImgRef.current) {
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(uploadedImgRef.current, 0, 0, w, h);
      } else {
        drawStudioSurface(
          ctx,
          w,
          h,
          surface === 'custom' ? 'banner-dark' : surface,
          forExport
        );
      }

      const scaleFactor = Math.min(w, h) / 720;

      for (const layer of layers) {
        const lines = (layer.text || '').split('\n');
        if (lines.length === 0 || (lines.length === 1 && !lines[0].trim())) continue;

        const cx = (layer.xPct / 100) * w;
        const cy = (layer.yPct / 100) * h;
        const pxSize = Math.max(12, Math.round(layer.fontSize * Math.max(0.65, scaleFactor)));
        const lineH = pxSize * layer.lineHeight;
        const totalTextH = lines.length * lineH;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((layer.rotationDeg * Math.PI) / 180);
        const tanX = Math.tan((layer.skewXDeg * Math.PI) / 180);
        const tanY = Math.tan((layer.skewYDeg * Math.PI) / 180);
        ctx.transform(1, tanY, tanX, 1, 0, 0);

        ctx.font = `${layer.fontWeight} ${pxSize}px ${layer.fontFamily}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        if ('direction' in ctx) {
          ctx.direction = layer.direction === 'auto' ? 'inherit' : layer.direction;
        }
        if ('letterSpacing' in ctx && layer.letterSpacing > 0) {
          (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${layer.letterSpacing}px`;
        }

        let maxLineW = 0;
        for (const line of lines) {
          const m = ctx.measureText(line);
          if (m.width > maxLineW) maxLineW = m.width;
        }

        // Sticker/label backing tag
        if (layer.presetStyle === 'label-tag') {
          const padX = Math.max(18, pxSize * 0.52);
          const padY = Math.max(10, pxSize * 0.34);
          const bw = maxLineW + padX * 2;
          const bh = totalTextH + padY * 2;
          ctx.save();
          ctx.globalAlpha = layer.opacity;
          ctx.shadowColor = `rgba(0, 0, 0, ${Math.min(0.45, layer.shadowStrength)})`;
          ctx.shadowBlur = 14 * scaleFactor;
          ctx.shadowOffsetY = 5 * scaleFactor;
          ctx.fillStyle = layer.badgeColor || '#f8fafc';
          ctx.beginPath();
          ctx.roundRect(-bw / 2, -bh / 2, bw, bh, Math.max(8, pxSize * 0.22));
          ctx.fill();
          ctx.restore();
        }

        ctx.globalCompositeOperation = layer.blendMode;
        ctx.globalAlpha = layer.opacity;

        if (layer.useGradient) {
          const grad = ctx.createLinearGradient(-maxLineW / 2, -totalTextH / 2, maxLineW / 2, totalTextH / 2);
          grad.addColorStop(0, layer.color);
          grad.addColorStop(1, layer.gradientColor2 || '#ec4899');
          ctx.fillStyle = grad;
        } else {
          ctx.fillStyle = layer.color;
        }

        if (layer.shadowStrength > 0.02) {
          const hex = (layer.glowColor || '#000000').replace('#', '');
          const r = parseInt(hex.slice(0, 2) || '00', 16) || 0;
          const g = parseInt(hex.slice(2, 4) || '00', 16) || 0;
          const b = parseInt(hex.slice(4, 6) || '00', 16) || 0;
          ctx.shadowColor = `rgba(${r}, ${g}, ${b}, ${Math.min(0.92, layer.shadowStrength)})`;
          ctx.shadowBlur = layer.presetStyle === 'neon' ? Math.max(12, pxSize * 0.35) * layer.shadowStrength : Math.max(4, pxSize * 0.16) * layer.shadowStrength;
          ctx.shadowOffsetY = layer.presetStyle === 'neon' ? 0 : Math.max(1, pxSize * 0.05);
        }

        const startY = -((lines.length - 1) * lineH) / 2;
        lines.forEach((line, idx) => {
          const ly = startY + idx * lineH;
          if (layer.strokeWidth > 0) {
            ctx.save();
            ctx.lineJoin = 'round';
            ctx.strokeStyle = layer.strokeColor || '#000000';
            ctx.lineWidth = Math.max(1, layer.strokeWidth * 2 * Math.max(0.7, scaleFactor));
            ctx.strokeText(line, 0, ly);
            ctx.restore();
          }
          ctx.fillText(line, 0, ly);
        });

        // Editor-only selection outline
        if (!forExport && layer.id === selectedLayerId) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 0.92;
          ctx.shadowColor = 'transparent';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = Math.max(1.5, 2 * Math.max(0.8, scaleFactor));
          ctx.setLineDash([7, 5]);
          const boxW = Math.max(84, maxLineW + 28);
          const boxH = Math.max(42, totalTextH + 18);
          ctx.strokeRect(-boxW / 2, -boxH / 2, boxW, boxH);
        }

        ctx.restore();
      }
    },
    [canvasSize, surface, layers, selectedLayerId]
  );

  useEffect(() => {
    renderCanvas(false);
  }, [renderCanvas]);

  const handleSelectAspect = (presetId: Exclude<FrameAspectId, 'custom'>) => {
    const found = FRAME_PRESETS.find((f) => f.id === presetId);
    if (!found) return;
    setAspectMode(presetId);
    setCanvasSize({ w: found.w, h: found.h });
    if (presetId !== 'avatar-square') {
      setRoundPreview(false);
    }
    if (surface === 'custom') {
      setSurface('banner-dark');
    }
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    if (!file.type.startsWith('image/')) {
      setUploadError(isAr ? 'الرجاء اختيار صورة صالحة (PNG / JPG / WebP).' : 'Please select a valid image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        const maxSide = 1600;
        const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
        const targetW = Math.max(256, Math.round(img.width * ratio));
        const targetH = Math.max(256, Math.round(img.height * ratio));
        uploadedImgRef.current = img;
        setAspectMode('custom');
        setCanvasSize({ w: targetW, h: targetH });
        setUploadName(file.name);
        setSurface('custom');
      };
      img.onerror = () => {
        setUploadError(isAr ? 'تعذر قراءة الصورة المختارة.' : 'Unable to decode selected image.');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSelectPresetSurface = (id: Exclude<SurfaceId, 'custom'>) => {
    setUploadError(null);
    setSurface(id);
    if (aspectMode === 'custom') {
      const def = FRAME_PRESETS[0];
      setAspectMode(def.id);
      setCanvasSize({ w: def.w, h: def.h });
    }
    if ((id === 'clean-white' || id === 'kraft-box') && activeLayer && activeLayer.color === '#f8fafc') {
      updateLayer(activeLayer.id, { color: '#111827', strokeWidth: 0 });
    } else if ((id === 'banner-dark' || id === 'banner-discord' || id === 'banner-gold') && activeLayer && activeLayer.color === '#111827') {
      updateLayer(activeLayer.id, { color: '#ffffff' });
    }
  };

  const handleCanvasPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || layers.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const clickXPct = ((e.clientX - rect.left) / rect.width) * 100;
    const clickYPct = ((e.clientY - rect.top) / rect.height) * 100;

    let picked = activeLayer || layers[0];
    let bestDist = Infinity;
    for (const l of layers) {
      const dist = Math.hypot(l.xPct - clickXPct, l.yPct - clickYPct);
      if (dist < bestDist) {
        bestDist = dist;
        picked = l;
      }
    }
    if (bestDist <= 22 && picked) {
      setSelectedLayerId(picked.id);
    }
    const target = bestDist <= 22 ? picked : activeLayer || layers[0];
    if (!target) return;

    canvas.setPointerCapture(e.pointerId);
    dragRef.current = {
      layerId: target.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origXPct: target.xPct,
      origYPct: target.yPct,
    };
  };

  const handleCanvasPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dxPct = ((e.clientX - drag.startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / rect.height) * 100;
    const nextX = Math.max(4, Math.min(96, Number((drag.origXPct + dxPct).toFixed(1))));
    const nextY = Math.max(4, Math.min(96, Number((drag.origYPct + dyPct).toFixed(1))));
    updateLayer(drag.layerId, { xPct: nextX, yPct: nextY });
  };

  const handleCanvasPointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current && canvasRef.current?.hasPointerCapture(e.pointerId)) {
      canvasRef.current.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
  };

  const handleAddLayer = () => {
    const id = `layer_${Date.now()}`;
    const lightBg = surface === 'clean-white' || surface === 'kraft-box';
    const next: BannerTextLayer = {
      id,
      text: isAr ? 'حرف أو كلمة' : 'A / حرف',
      xPct: 50,
      yPct: Math.min(84, 38 + layers.length * 12),
      fontSize: aspectMode === 'avatar-square' ? 140 : 68,
      lineHeight: 1.15,
      letterSpacing: 0,
      fontFamily: FONT_OPTIONS[0].value,
      fontWeight: '800',
      color: lightBg ? '#111827' : '#ffffff',
      useGradient: false,
      gradientColor2: '#ec4899',
      strokeColor: lightBg ? '#ffffff' : '#090d16',
      strokeWidth: 0,
      opacity: 1,
      rotationDeg: 0,
      skewXDeg: 0,
      skewYDeg: 0,
      blendMode: 'source-over',
      presetStyle: 'clean',
      glowColor: '#000000',
      shadowStrength: 0.35,
      badgeColor: '#f8fafc',
      direction: 'auto',
    };
    setLayers((prev) => [...prev, next]);
    setSelectedLayerId(id);
  };

  const handleDuplicateSelected = () => {
    if (!activeLayer) return;
    const id = `layer_${Date.now()}`;
    setLayers((prev) => [
      ...prev,
      {
        ...activeLayer,
        id,
        xPct: Math.min(90, activeLayer.xPct + 4),
        yPct: Math.min(90, activeLayer.yPct + 6),
      },
    ]);
    setSelectedLayerId(id);
  };

  const handleDeleteSelected = () => {
    if (!activeLayer || layers.length <= 1) return;
    const remaining = layers.filter((l) => l.id !== activeLayer.id);
    setLayers(remaining);
    setSelectedLayerId(remaining[0].id);
  };

  const handleExport = (format: 'png' | 'jpeg') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setExporting(true);
    try {
      renderCanvas(true);
      const mime = format === 'png' ? 'image/png' : 'image/jpeg';
      canvas.toBlob(
        (blob) => {
          renderCanvas(false);
          setExporting(false);
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `iraq-cloud-design-${Date.now()}.${format === 'png' ? 'png' : 'jpg'}`;
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        },
        mime,
        0.96
      );
    } catch {
      renderCanvas(false);
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Upload + Export */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {isAr
                  ? 'استوديو الكتابة على البنر والصور الصغيرة (بأي لون وأي لغة)'
                  : 'Banner, Avatar & Letter Typography Studio (Any Color & Language)'}
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 max-w-[70ch]">
                {isAr
                  ? 'ارفع أي بنر أو صورة صغيرة (أو صمم على خلفية شفافة أو ملونة) واكتب عليها حروفاً أو جملاً بالعربي والكردي والإنجليزي بأي لون وتدرج وإطار وتوهج مع سحب حر.'
                  : 'Upload any banner or small image/avatar (or use transparent/gradient canvases), write letters or words in Arabic, Kurdish, or English in any color, gradient, outline, or glow, and export PNG/JPG.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] text-white cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{isAr ? 'رفع بنر أو صورة من الجهاز' : 'Upload Banner / Image'}</span>
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExport('png')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{surface === 'transparent' && isAr ? 'تحميل PNG شفاف' : isAr ? 'تحميل PNG' : 'Export PNG'}</span>
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExport('jpeg')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>JPG</span>
            </button>
          </div>
        </div>

        {/* Aspect / Canvas Size Selector */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-hairline)]">
          <span className="text-[11px] font-semibold text-[var(--text-muted)]">
            {isAr ? 'المقاس:' : 'Size:'}
          </span>
          {FRAME_PRESETS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => handleSelectAspect(f.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                aspectMode === f.id
                  ? 'border-[var(--brand-accent)] bg-[var(--bg-soft)] text-[var(--text-primary)] font-semibold'
                  : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {f.id === 'avatar-square' ? <Circle className="w-3 h-3" /> : <Square className="w-3 h-3" />}
              <span>{isAr ? f.labelAr : f.labelEn}</span>
            </button>
          ))}
          {aspectMode === 'avatar-square' && (
            <button
              type="button"
              onClick={() => setRoundPreview((r) => !r)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                roundPreview
                  ? 'border-sky-400 bg-sky-500/15 text-sky-300'
                  : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
              }`}
            >
              {isAr ? 'معاينة دائرية (بروفيل)' : 'Circle Avatar Preview'}
            </button>
          )}
        </div>

        {/* Surface Background Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-[var(--text-muted)]">
            {isAr ? 'الخلفية:' : 'Background:'}
          </span>
          {SURFACE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPresetSurface(p.id)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                surface === p.id
                  ? 'border-[var(--brand-accent)] bg-[var(--bg-soft)] text-[var(--text-primary)] font-semibold'
                  : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span
                className="w-3 h-3 rounded-sm border border-white/25 shrink-0"
                style={{
                  backgroundColor: p.swatch === 'transparent' ? undefined : p.swatch,
                  backgroundImage:
                    p.swatch === 'transparent'
                      ? 'linear-gradient(45deg, #334155 25%, transparent 25%), linear-gradient(-45deg, #334155 25%, transparent 25%)'
                      : undefined,
                  backgroundSize: p.swatch === 'transparent' ? '6px 6px' : undefined,
                }}
              />
              <span>{isAr ? p.labelAr : p.labelEn}</span>
            </button>
          ))}
          {uploadName && (
            <button
              type="button"
              onClick={() => {
                if (uploadedImgRef.current) {
                  const maxSide = 1600;
                  const ratio = Math.min(1, maxSide / Math.max(uploadedImgRef.current.width, uploadedImgRef.current.height));
                  setAspectMode('custom');
                  setCanvasSize({
                    w: Math.max(256, Math.round(uploadedImgRef.current.width * ratio)),
                    h: Math.max(256, Math.round(uploadedImgRef.current.height * ratio)),
                  });
                  setSurface('custom');
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                surface === 'custom'
                  ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300'
                  : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span className="max-w-[160px] truncate">{uploadName}</span>
            </button>
          )}
        </div>

        {uploadError && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
            {uploadError}
          </div>
        )}
      </div>

      {/* Main Studio: Live Interactive Canvas + Typography Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Live Stage */}
        <div className="lg:col-span-7 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <div className="flex items-center gap-1.5">
              <Move className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
              <span>
                {isAr
                  ? 'اسحب أي حرف أو كلمة بالإصبع أو الماوس لتثبيته بأي مكان'
                  : 'Drag any letter or word directly on the canvas to position'}
              </span>
            </div>
            <span className="font-mono tabular-nums text-[11px]" dir="ltr">
              {canvasSize.w}×{canvasSize.h}
            </span>
          </div>

          <div className="rounded-xl overflow-hidden border border-[var(--border-hairline)] bg-black/25 flex items-center justify-center p-2 min-h-[260px]">
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              className={`max-w-full h-auto max-h-[520px] object-contain touch-none cursor-grab active:cursor-grabbing select-none transition-all ${
                roundPreview && aspectMode === 'avatar-square' ? 'rounded-full ring-2 ring-sky-400/50' : 'rounded-lg'
              }`}
            />
          </div>
        </div>

        {/* Layers & Colorful Letter Controls */}
        <div className="lg:col-span-5 space-y-4">
          {/* Layer list */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                <Layers className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>{isAr ? `طبقات الحروف والنصوص (${layers.length})` : `Letter & Text Layers (${layers.length})`}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAddLayer}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md bg-[var(--brand-accent)] text-white cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isAr ? 'إضافة حرف / نص' : 'Add Text'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDuplicateSelected}
                  disabled={!activeLayer}
                  title={isAr ? 'نسخ الطبقة' : 'Duplicate'}
                  className="p-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] cursor-pointer disabled:opacity-40"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  disabled={!activeLayer || layers.length <= 1}
                  title={isAr ? 'حذف الطبقة' : 'Delete'}
                  className="p-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-rose-400 cursor-pointer disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {layers.map((l, idx) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setSelectedLayerId(l.id)}
                  className={`px-2.5 py-1.5 text-xs rounded-lg border max-w-[175px] truncate cursor-pointer ${
                    l.id === selectedLayerId
                      ? 'border-[var(--brand-accent)] bg-[var(--bg-soft)] text-[var(--text-primary)] font-semibold'
                      : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                  }`}
                >
                  {idx + 1}. {l.text.split('\n')[0] || (isAr ? 'فارغ' : 'Empty')}
                </button>
              ))}
            </div>
          </div>

          {activeLayer && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
              {/* Text content + language direction */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Type className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
                    <span>{isAr ? 'الحرف أو النص (بأي لغة)' : 'Letters or Text (Any Language)'}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <select
                      value={activeLayer.direction}
                      onChange={(e) => updateLayer(activeLayer.id, { direction: e.target.value as TextDirection })}
                      className="px-2 py-1 text-[11px] rounded border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                    >
                      <option value="auto">{isAr ? 'اتجاه تلقائي' : 'Auto Dir'}</option>
                      <option value="rtl">{isAr ? 'عربي / كردي (RTL)' : 'RTL'}</option>
                      <option value="ltr">{isAr ? 'إنجليزي (LTR)' : 'LTR'}</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        updateLayer(activeLayer.id, {
                          xPct: 50,
                          yPct: 50,
                          rotationDeg: 0,
                          skewXDeg: 0,
                          skewYDeg: 0,
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{isAr ? 'توسيط' : 'Center'}</span>
                    </button>
                  </div>
                </div>
                <textarea
                  rows={2}
                  dir={activeLayer.direction}
                  value={activeLayer.text}
                  onChange={(e) => updateLayer(activeLayer.id, { text: e.target.value })}
                  placeholder={isAr ? 'اكتب حرف واحد أو جملة بأي لغة: عربي، کوردی، English...' : 'Type any letters or words in any language...'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-accent)]"
                />
              </div>

              {/* Style Presets */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isAr ? 'ستايل جاهز للحروف' : 'Letter Style Presets'}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {STYLE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => updateLayer(activeLayer.id, preset.apply(activeLayer))}
                      className={`px-2 py-2 text-[11px] font-medium rounded-lg border text-center cursor-pointer transition-colors ${
                        activeLayer.presetStyle === preset.id
                          ? 'border-[var(--brand-accent)] bg-[var(--bg-soft)] text-[var(--text-primary)] font-semibold'
                          : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {isAr ? preset.labelAr : preset.labelEn}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Vibrant Color Swatches + Gradient Toggle */}
              <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {isAr ? 'لون الحروف (اختر أي لون)' : 'Letter Color (Pick Any)'}
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeLayer.useGradient}
                      onChange={(e) => updateLayer(activeLayer.id, { useGradient: e.target.checked })}
                      className="accent-[var(--brand-accent)]"
                    />
                    <span>{isAr ? 'تدرج لونين' : '2-Color Gradient'}</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateLayer(activeLayer.id, { color: hex })}
                      className={`w-6 h-6 rounded-md border cursor-pointer transition-transform ${
                        activeLayer.color.toLowerCase() === hex.toLowerCase()
                          ? 'border-white scale-110 ring-1 ring-[var(--brand-accent)]'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                  <input
                    type="color"
                    value={activeLayer.color}
                    onChange={(e) => updateLayer(activeLayer.id, { color: e.target.value })}
                    className="w-7 h-6 rounded cursor-pointer bg-transparent border border-[var(--border-hairline)]"
                    title={isAr ? 'لون مخصص' : 'Custom color'}
                  />
                  {activeLayer.useGradient && (
                    <div className="flex items-center gap-1 ms-1">
                      <span className="text-[10px] text-[var(--text-muted)]">→</span>
                      <input
                        type="color"
                        value={activeLayer.gradientColor2}
                        onChange={(e) => updateLayer(activeLayer.id, { gradientColor2: e.target.value })}
                        className="w-7 h-6 rounded cursor-pointer bg-transparent border border-[var(--border-hairline)]"
                        title={isAr ? 'اللون الثاني للتدرج' : 'Second gradient color'}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Font, Weight & Outline */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--text-muted)]">{isAr ? 'نوع الخط' : 'Font'}</label>
                  <select
                    value={activeLayer.fontFamily}
                    onChange={(e) => updateLayer(activeLayer.id, { fontFamily: e.target.value })}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>
                        {isAr ? f.labelAr : f.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--text-muted)]">{isAr ? 'سماكة الخط' : 'Weight'}</label>
                  <select
                    value={activeLayer.fontWeight}
                    onChange={(e) =>
                      updateLayer(activeLayer.id, {
                        fontWeight: e.target.value as '500' | '700' | '800' | '900',
                      })
                    }
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                  >
                    <option value="500">{isAr ? 'متوسط' : 'Medium'}</option>
                    <option value="700">{isAr ? 'عريض' : 'Bold'}</option>
                    <option value="800">{isAr ? 'سميك' : 'ExtraBold'}</option>
                    <option value="900">{isAr ? 'عريض جداً' : 'Black'}</option>
                  </select>
                </div>
              </div>

              {/* Outline & Glow */}
              <div className="grid grid-cols-2 gap-3 items-end">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span>{isAr ? 'حدود الحرف (Outline)' : 'Outline'}</span>
                    <input
                      type="color"
                      value={activeLayer.strokeColor}
                      onChange={(e) => updateLayer(activeLayer.id, { strokeColor: e.target.value })}
                      className="w-5 h-4 rounded cursor-pointer bg-transparent border-0"
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={14}
                    step={0.5}
                    value={activeLayer.strokeWidth}
                    onChange={(e) => updateLayer(activeLayer.id, { strokeWidth: Number(e.target.value) })}
                    className="w-full accent-[var(--brand-accent)]"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span>{isAr ? 'توهج / ظل ملون' : 'Glow / Shadow'}</span>
                    <input
                      type="color"
                      value={activeLayer.glowColor}
                      onChange={(e) => updateLayer(activeLayer.id, { glowColor: e.target.value })}
                      className="w-5 h-4 rounded cursor-pointer bg-transparent border-0"
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={activeLayer.shadowStrength}
                    onChange={(e) => updateLayer(activeLayer.id, { shadowStrength: Number(e.target.value) })}
                    className="w-full accent-[var(--brand-accent)]"
                  />
                </div>
              </div>

              {/* Size, Spacing, Rotation & Perspective */}
              <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-[var(--text-muted)] w-24">{isAr ? 'حجم الحرف' : 'Size'}</span>
                  <input
                    type="range"
                    min={16}
                    max={340}
                    value={activeLayer.fontSize}
                    onChange={(e) => updateLayer(activeLayer.id, { fontSize: Number(e.target.value) })}
                    className="flex-1 accent-[var(--brand-accent)]"
                  />
                  <span className="text-xs font-mono tabular-nums w-12 text-end" dir="ltr">
                    {activeLayer.fontSize}px
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-[var(--text-muted)] w-24">{isAr ? 'تباعد الحروف' : 'Spacing'}</span>
                  <input
                    type="range"
                    min={0}
                    max={28}
                    value={activeLayer.letterSpacing}
                    onChange={(e) => updateLayer(activeLayer.id, { letterSpacing: Number(e.target.value) })}
                    className="flex-1 accent-[var(--brand-accent)]"
                  />
                  <span className="text-xs font-mono tabular-nums w-12 text-end" dir="ltr">
                    {activeLayer.letterSpacing}px
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-[var(--text-muted)] w-24">{isAr ? 'الدوران' : 'Rotate'}</span>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    value={activeLayer.rotationDeg}
                    onChange={(e) => updateLayer(activeLayer.id, { rotationDeg: Number(e.target.value) })}
                    className="flex-1 accent-[var(--brand-accent)]"
                  />
                  <span className="text-xs font-mono tabular-nums w-12 text-end" dir="ltr">
                    {activeLayer.rotationDeg}°
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-[var(--text-muted)] w-24">{isAr ? 'الشفافية' : 'Opacity'}</span>
                  <input
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.02}
                    value={activeLayer.opacity}
                    onChange={(e) => updateLayer(activeLayer.id, { opacity: Number(e.target.value) })}
                    className="flex-1 accent-[var(--brand-accent)]"
                  />
                  <span className="text-xs font-mono tabular-nums w-12 text-end" dir="ltr">
                    {Math.round(activeLayer.opacity * 100)}%
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--text-muted)]">{isAr ? 'ميلان X' : 'Skew X'}</span>
                    <input
                      type="range"
                      min={-30}
                      max={30}
                      value={activeLayer.skewXDeg}
                      onChange={(e) => updateLayer(activeLayer.id, { skewXDeg: Number(e.target.value) })}
                      className="flex-1 accent-[var(--brand-accent)]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--text-muted)]">{isAr ? 'دمج' : 'Blend'}</span>
                    <select
                      value={activeLayer.blendMode}
                      onChange={(e) => updateLayer(activeLayer.id, { blendMode: e.target.value as TextBlendMode })}
                      className="px-2 py-1 text-[11px] rounded border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-[var(--text-primary)]"
                    >
                      <option value="source-over">{isAr ? 'عادي' : 'Normal'}</option>
                      <option value="multiply">{isAr ? 'حبر مدموج' : 'Multiply'}</option>
                      <option value="soft-light">{isAr ? 'ناعم' : 'Soft Light'}</option>
                      <option value="screen">{isAr ? 'ساطع' : 'Screen'}</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
