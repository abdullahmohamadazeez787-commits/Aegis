import { useCallback, useEffect, useRef, useState, type ChangeEvent, type MouseEvent } from 'react';
import {
  Download,
  Eraser,
  Maximize2,
  RotateCcw,
  Sparkles,
  Upload,
  Droplets,
  Lock,
  Unlock,
} from 'lucide-react';
import type { Locale } from '../../types/cloud';
import { pickText } from '../../data/i18n';

export type ImageDesignToolMode = 'enhance' | 'rembg' | 'blur' | 'resize';

interface ImageDesignToolsProps {
  locale: Locale;
  mode: ImageDesignToolMode;
}

const RESIZE_PRESETS = [
  { id: 'discord-av', label: 'Discord Avatar', w: 512, h: 512 },
  { id: 'discord-bn', label: 'Discord Banner', w: 960, h: 540 },
  { id: 'ig-sq', label: 'Square Post', w: 1080, h: 1080 },
  { id: 'yt-hd', label: 'Thumbnail HD', w: 1280, h: 720 },
  { id: 'fhd', label: 'Full HD', w: 1920, h: 1080 },
  { id: 'story', label: 'Story / Reel', w: 1080, h: 1920 },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}

export function ImageDesignTools({ locale, mode }: ImageDesignToolsProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [sourceName, setSourceName] = useState('aegis-design');
  const [origSize, setOrigSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [showOriginal, setShowOriginal] = useState(false);
  const [processing, setProcessing] = useState(false);

  // Enhance controls
  const [sharpness, setSharpness] = useState(55);
  const [contrast, setContrast] = useState(112);
  const [saturation, setSaturation] = useState(112);
  const [brightness, setBrightness] = useState(103);

  // Remove background controls
  const [bgColorHex, setBgColorHex] = useState('#ffffff');
  const [bgTolerance, setBgTolerance] = useState(42);
  const [bgFeather, setBgFeather] = useState(18);
  const [bgMode, setBgMode] = useState<'flood' | 'global'>('flood');
  const [eyedropperActive, setEyedropperActive] = useState(false);

  // Blur controls
  const [blurRadius, setBlurRadius] = useState(10);
  const [blurStyle, setBlurStyle] = useState<'full' | 'radial'>('full');
  const [focusPct, setFocusPct] = useState(38);

  // Resize controls
  const [targetW, setTargetW] = useState(1080);
  const [targetH, setTargetH] = useState(1080);
  const [lockRatio, setLockRatio] = useState(true);
  const [exportFormat, setExportFormat] = useState<'image/png' | 'image/webp' | 'image/jpeg'>('image/png');
  const [exportQuality, setExportQuality] = useState(92);

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    setSourceName(file.name.replace(/\.[^.]+$/, '') || 'aegis-design');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setSourceImg(img);
        setOrigSize({ w: img.naturalWidth, h: img.naturalHeight });
        setTargetW(img.naturalWidth);
        setTargetH(img.naturalHeight);

        // Auto-sample top-left corner color for smarter background removal
        const sample = document.createElement('canvas');
        sample.width = 4;
        sample.height = 4;
        const sctx = sample.getContext('2d');
        if (sctx) {
          sctx.drawImage(img, 0, 0, 4, 4);
          const d = sctx.getImageData(0, 0, 1, 1).data;
          setBgColorHex(rgbToHex(d[0], d[1], d[2]));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const resetControls = () => {
    setSharpness(55);
    setContrast(112);
    setSaturation(112);
    setBrightness(103);
    setBgTolerance(42);
    setBgFeather(18);
    setBgMode('flood');
    setBlurRadius(10);
    setBlurStyle('full');
    setFocusPct(38);
    if (origSize.w > 0) {
      setTargetW(origSize.w);
      setTargetH(origSize.h);
    }
  };

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceImg) return;
    setProcessing(true);

    const maxPreview = 1600;
    let outW = mode === 'resize' ? Math.max(16, Math.min(4096, Math.round(targetW || sourceImg.naturalWidth))) : sourceImg.naturalWidth;
    let outH = mode === 'resize' ? Math.max(16, Math.min(4096, Math.round(targetH || sourceImg.naturalHeight))) : sourceImg.naturalHeight;

    if (mode !== 'resize' && Math.max(outW, outH) > maxPreview) {
      const scale = maxPreview / Math.max(outW, outH);
      outW = Math.round(outW * scale);
      outH = Math.round(outH * scale);
    }

    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      setProcessing(false);
      return;
    }

    ctx.clearRect(0, 0, outW, outH);

    if (showOriginal) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sourceImg, 0, 0, outW, outH);
      setProcessing(false);
      return;
    }

    if (mode === 'resize') {
      if (exportFormat === 'image/jpeg') {
        ctx.fillStyle = '#0f0a0c';
        ctx.fillRect(0, 0, outW, outH);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sourceImg, 0, 0, outW, outH);
      setProcessing(false);
      return;
    }

    if (mode === 'blur') {
      if (blurStyle === 'full') {
        ctx.filter = `blur(${blurRadius}px)`;
        ctx.drawImage(sourceImg, -blurRadius, -blurRadius, outW + blurRadius * 2, outH + blurRadius * 2);
        ctx.filter = 'none';
      } else {
        // Radial focus blur: blurred background with crisp circular/elliptical center
        ctx.filter = `blur(${blurRadius}px)`;
        ctx.drawImage(sourceImg, -blurRadius, -blurRadius, outW + blurRadius * 2, outH + blurRadius * 2);
        ctx.filter = 'none';

        const sharpCanvas = document.createElement('canvas');
        sharpCanvas.width = outW;
        sharpCanvas.height = outH;
        const sctx = sharpCanvas.getContext('2d');
        if (sctx) {
          sctx.drawImage(sourceImg, 0, 0, outW, outH);
          const cx = outW / 2;
          const cy = outH / 2;
          const rx = Math.max(20, (Math.min(outW, outH) * focusPct) / 100);
          sctx.globalCompositeOperation = 'destination-in';
          const grad = sctx.createRadialGradient(cx, cy, rx * 0.55, cx, cy, rx * 1.35);
          grad.addColorStop(0, 'rgba(0,0,0,1)');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          sctx.fillStyle = grad;
          sctx.fillRect(0, 0, outW, outH);
          ctx.drawImage(sharpCanvas, 0, 0);
        }
      }
      setProcessing(false);
      return;
    }

    if (mode === 'enhance') {
      ctx.filter = `contrast(${contrast}%) saturate(${saturation}%) brightness(${brightness}%)`;
      ctx.drawImage(sourceImg, 0, 0, outW, outH);
      ctx.filter = 'none';

      if (sharpness > 0) {
        const imgData = ctx.getImageData(0, 0, outW, outH);
        const src = new Uint8ClampedArray(imgData.data);
        const dst = imgData.data;
        const amt = (sharpness / 100) * 0.85;
        const row = outW * 4;
        for (let y = 1; y < outH - 1; y++) {
          for (let x = 1; x < outW - 1; x++) {
            const idx = y * row + x * 4;
            for (let c = 0; c < 3; c++) {
              const center = src[idx + c];
              const neighbors =
                src[idx - 4 + c] + src[idx + 4 + c] + src[idx - row + c] + src[idx + row + c];
              const sharpened = center + amt * (4 * center - neighbors);
              dst[idx + c] = sharpened < 0 ? 0 : sharpened > 255 ? 255 : sharpened;
            }
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }
      setProcessing(false);
      return;
    }

    if (mode === 'rembg') {
      ctx.drawImage(sourceImg, 0, 0, outW, outH);
      const imgData = ctx.getImageData(0, 0, outW, outH);
      const d = imgData.data;
      const [tr, tg, tb] = hexToRgb(bgColorHex);
      const maxDist = Math.max(4, bgTolerance * 2.5);
      const featherBand = Math.max(1, bgFeather * 2.2);

      const colorDist = (idx: number) => {
        const dr = d[idx] - tr;
        const dg = d[idx + 1] - tg;
        const db = d[idx + 2] - tb;
        return Math.sqrt(dr * dr + dg * dg + db * db);
      };

      if (bgMode === 'global') {
        for (let i = 0; i < d.length; i += 4) {
          const dist = colorDist(i);
          if (dist <= maxDist) {
            d[i + 3] = 0;
          } else if (dist <= maxDist + featherBand) {
            d[i + 3] = Math.round(((dist - maxDist) / featherBand) * d[i + 3]);
          }
        }
      } else {
        // Smart edge flood-fill so inner subject matching colors remain untouched
        const total = outW * outH;
        const visited = new Uint8Array(total);
        const stack: number[] = [];
        const pushSeed = (x: number, y: number) => {
          const p = y * outW + x;
          if (!visited[p]) {
            const dist = colorDist(p * 4);
            if (dist <= maxDist + featherBand) {
              visited[p] = 1;
              stack.push(p);
            }
          }
        };

        for (let x = 0; x < outW; x++) {
          pushSeed(x, 0);
          pushSeed(x, outH - 1);
        }
        for (let y = 0; y < outH; y++) {
          pushSeed(0, y);
          pushSeed(outW - 1, y);
        }

        while (stack.length > 0) {
          const p = stack.pop()!;
          const idx = p * 4;
          const dist = colorDist(idx);
          if (dist <= maxDist) {
            d[idx + 3] = 0;
          } else {
            d[idx + 3] = Math.round(((dist - maxDist) / featherBand) * d[idx + 3]);
          }

          const x = p % outW;
          const y = (p - x) / outW;
          if (x > 0 && !visited[p - 1] && colorDist((p - 1) * 4) <= maxDist + featherBand) {
            visited[p - 1] = 1;
            stack.push(p - 1);
          }
          if (x < outW - 1 && !visited[p + 1] && colorDist((p + 1) * 4) <= maxDist + featherBand) {
            visited[p + 1] = 1;
            stack.push(p + 1);
          }
          if (y > 0 && !visited[p - outW] && colorDist((p - outW) * 4) <= maxDist + featherBand) {
            visited[p - outW] = 1;
            stack.push(p - outW);
          }
          if (y < outH - 1 && !visited[p + outW] && colorDist((p + outW) * 4) <= maxDist + featherBand) {
            visited[p + outW] = 1;
            stack.push(p + outW);
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
      setProcessing(false);
    }
  }, [
    sourceImg,
    mode,
    showOriginal,
    sharpness,
    contrast,
    saturation,
    brightness,
    bgColorHex,
    bgTolerance,
    bgFeather,
    bgMode,
    blurRadius,
    blurStyle,
    focusPct,
    targetW,
    targetH,
    exportFormat,
  ]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => renderCanvas());
    return () => cancelAnimationFrame(raf);
  }, [renderCanvas]);

  const handleCanvasClick = (e: MouseEvent<HTMLCanvasElement>) => {
    if (mode !== 'rembg' || !eyedropperActive || !sourceImg) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * sourceImg.naturalWidth);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * sourceImg.naturalHeight);
    const tmp = document.createElement('canvas');
    tmp.width = sourceImg.naturalWidth;
    tmp.height = sourceImg.naturalHeight;
    const tctx = tmp.getContext('2d');
    if (tctx) {
      tctx.drawImage(sourceImg, 0, 0);
      const px = tctx.getImageData(Math.max(0, Math.min(tmp.width - 1, x)), Math.max(0, Math.min(tmp.height - 1, y)), 1, 1).data;
      setBgColorHex(rgbToHex(px[0], px[1], px[2]));
    }
    setEyedropperActive(false);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceImg) return;
    const mime = mode === 'rembg' ? 'image/png' : exportFormat;
    const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png';
    const dataUrl = canvas.toDataURL(mime, exportQuality / 100);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${sourceName}-${mode}.${ext}`;
    a.click();
  };

  const toolTitle =
    mode === 'enhance'
      ? pickText(locale, { ar: 'توضيح وتحسين الصورة', ku: 'ڕوونکردنەوە و باشکردنی وێنە', en: 'Image Enhance & Clarity', tr: 'Görsel Netleştirme', fr: 'Améliorer la netteté' })
      : mode === 'rembg'
        ? pickText(locale, { ar: 'إزالة الخلفية الفورية', ku: 'لابردنی پاشبنەما', en: 'Instant Background Removal', tr: 'Arka Plan Kaldır', fr: 'Supprimer l’arrière-plan' })
        : mode === 'blur'
          ? pickText(locale, { ar: 'أداة البلور الاحترافي', ku: 'ئامرازی بلۆر', en: 'Pro Blur Studio', tr: 'Bulanıklaştırma Aracı', fr: 'Studio Flou Pro' })
          : pickText(locale, { ar: 'تغيير حجم الصورة والمقاسات', ku: 'گۆڕینی قەبارەی وێنە', en: 'Smart Image Resizer', tr: 'Görsel Boyutlandırma', fr: 'Redimensionnement' });

  const ToolIcon = mode === 'enhance' ? Sparkles : mode === 'rembg' ? Eraser : mode === 'blur' ? Droplets : Maximize2;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Preview Surface */}
      <div className="lg:col-span-8 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg border border-red-500/30 bg-red-600/15 flex items-center justify-center text-red-400">
              <ToolIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">{toolTitle}</h3>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {origSize.w > 0 ? `${origSize.w} × ${origSize.h} px` : pickText(locale, { ar: 'معالجة محلية فورية بدون انتظار', ku: 'چارەسەری خێرا لەسەر ئامێرەکەت', en: 'Instant browser processing · Zero delay', tr: 'Anında tarayıcıda işleme', fr: 'Traitement instantané local' })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-soft)] text-xs font-semibold text-[var(--text-primary)] hover:border-red-500/60 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {pickText(locale, { ar: 'رفع صورة', ku: 'بارکردنی وێنە', en: 'Upload Image', tr: 'Görsel Yükle', fr: 'Importer' })}
            </button>
            {sourceImg && (
              <>
                <button
                  type="button"
                  onMouseDown={() => setShowOriginal(true)}
                  onMouseUp={() => setShowOriginal(false)}
                  onMouseLeave={() => setShowOriginal(false)}
                  onClick={() => setShowOriginal((v) => !v)}
                  className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showOriginal
                    ? pickText(locale, { ar: 'الأصلية', ku: 'بنەڕەتی', en: 'Original', tr: 'Orijinal', fr: 'Original' })
                    : pickText(locale, { ar: 'قارن بالأصل', ku: 'بەراوردکردن', en: 'Compare', tr: 'Karşılaştır', fr: 'Comparer' })}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--brand-accent)] hover:bg-[var(--brand-hover)] text-white text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {pickText(locale, { ar: 'تحميل النتيجة', ku: 'داگرتن', en: 'Download', tr: 'İndir', fr: 'Télécharger' })}
                </button>
              </>
            )}
          </div>
        </div>

        <div
          className={`relative min-h-[360px] rounded-xl border border-[var(--border-hairline)] flex items-center justify-center overflow-hidden ${
            mode === 'rembg' ? 'bg-[linear-gradient(45deg,#1d1417_25%,transparent_25%),linear-gradient(-45deg,#1d1417_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#1d1417_75%),linear-gradient(-45deg,transparent_75%,#1d1417_75%)] bg-[length:20px_20px] bg-[position:0_0,0_10px,10px_-10px,-10px_0px] bg-[#120b0e]' : 'bg-[#0b0608]'
          }`}
        >
          {!sourceImg ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center gap-3 p-10 text-center cursor-pointer hover:opacity-90"
            >
              <div className="w-14 h-14 rounded-2xl border border-red-500/35 bg-red-600/10 flex items-center justify-center text-red-400">
                <Upload className="w-6 h-6" />
              </div>
              <span className="text-sm font-bold text-[var(--text-primary)]">
                {pickText(locale, { ar: 'اختر صورة للبدء فوراً', ku: 'وێنەیەک هەڵبژێرە بۆ دەستپێکردن', en: 'Drop or pick an image to start instantly', tr: 'Başlamak için görsel seçin', fr: 'Choisissez une image pour commencer' })}
              </span>
              <span className="text-xs text-[var(--text-muted)]">PNG · JPG · WEBP</span>
            </button>
          ) : (
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              className={`max-w-full max-h-[520px] object-contain ${eyedropperActive ? 'cursor-crosshair ring-2 ring-red-500' : ''}`}
            />
          )}
          {processing && (
            <div className="absolute top-3 end-3 px-2.5 py-1 rounded-md bg-black/70 text-[11px] text-rose-100">
              {pickText(locale, { ar: 'جاري التحديث...', ku: 'نوێدەکرێتەوە...', en: 'Processing...', tr: 'İşleniyor...', fr: 'Calcul...' })}
            </div>
          )}
        </div>
      </div>

      {/* Controls Sidebar */}
      <div className="lg:col-span-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-5">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
          <h4 className="text-xs font-bold text-[var(--text-primary)]">
            {pickText(locale, { ar: 'إعدادات الأداة', ku: 'ڕێکخستنەکان', en: 'Adjustments', tr: 'Ayarlar', fr: 'Réglages' })}
          </h4>
          <button
            type="button"
            onClick={resetControls}
            className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            {pickText(locale, { ar: 'إعادة ضبط', ku: 'ڕیسێت', en: 'Reset', tr: 'Sıfırla', fr: 'Réinitialiser' })}
          </button>
        </div>

        {mode === 'enhance' && (
          <div className="space-y-4">
            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-muted)]">{pickText(locale, { ar: 'الحدة والتوضيح', ku: 'تیژی و ڕوونی', en: 'Sharpness', tr: 'Keskinlik', fr: 'Netteté' })}</span>
                <span className="font-mono text-[var(--text-primary)] tabular-nums">{sharpness}%</span>
              </div>
              <input type="range" min={0} max={100} value={sharpness} onChange={(e) => setSharpness(Number(e.target.value))} className="w-full accent-red-600" />
            </label>
            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-muted)]">{pickText(locale, { ar: 'التباين', ku: 'کۆنتراست', en: 'Contrast', tr: 'Kontrast', fr: 'Contraste' })}</span>
                <span className="font-mono text-[var(--text-primary)] tabular-nums">{contrast}%</span>
              </div>
              <input type="range" min={70} max={170} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full accent-red-600" />
            </label>
            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-muted)]">{pickText(locale, { ar: 'حيوية الألوان', ku: 'ڕەنگی زیندوو', en: 'Vibrance', tr: 'Doygunluk', fr: 'Saturation' })}</span>
                <span className="font-mono text-[var(--text-primary)] tabular-nums">{saturation}%</span>
              </div>
              <input type="range" min={50} max={180} value={saturation} onChange={(e) => setSaturation(Number(e.target.value))} className="w-full accent-red-600" />
            </label>
            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-muted)]">{pickText(locale, { ar: 'الإضاءة', ku: 'ڕووناکی', en: 'Brightness', tr: 'Parlaklık', fr: 'Luminosité' })}</span>
                <span className="font-mono text-[var(--text-primary)] tabular-nums">{brightness}%</span>
              </div>
              <input type="range" min={60} max={150} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-red-600" />
            </label>
          </div>
        )}

        {mode === 'rembg' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBgMode('flood')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                  bgMode === 'flood' ? 'border-red-500 bg-red-600/20 text-white' : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                }`}
              >
                {pickText(locale, { ar: 'ذكي (من الحواف)', ku: 'زیرەک (لە قەراغ)', en: 'Smart Edge', tr: 'Akıllı Kenar', fr: 'Contour intelligent' })}
              </button>
              <button
                type="button"
                onClick={() => setBgMode('global')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                  bgMode === 'global' ? 'border-red-500 bg-red-600/20 text-white' : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                }`}
              >
                {pickText(locale, { ar: 'كل اللون المطابق', ku: 'هەموو ڕەنگەکە', en: 'Full Color Key', tr: 'Tüm Renk', fr: 'Couleur globale' })}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)]">
              <div className="flex items-center gap-2">
                <input type="color" value={bgColorHex} onChange={(e) => setBgColorHex(e.target.value)} className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent" />
                <span className="text-xs font-mono text-[var(--text-primary)]">{bgColorHex}</span>
              </div>
              <button
                type="button"
                onClick={() => setEyedropperActive((v) => !v)}
                className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                  eyedropperActive ? 'border-red-500 bg-red-600 text-white' : 'border-[var(--border-strong)] text-[var(--text-primary)]'
                }`}
              >
                {eyedropperActive
                  ? pickText(locale, { ar: 'اضغط على الصورة', ku: 'کلیک لە وێنە بکە', en: 'Click image', tr: 'Görsele tıkla', fr: 'Cliquez l’image' })
                  : pickText(locale, { ar: 'قطارة اللون', ku: 'هەڵگرتنی ڕەنگ', en: 'Pick Color', tr: 'Renk Seç', fr: 'Pipette' })}
              </button>
            </div>

            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-muted)]">{pickText(locale, { ar: 'الحساسية (Tolerance)', ku: 'هەستیاری', en: 'Tolerance', tr: 'Tolerans', fr: 'Tolérance' })}</span>
                <span className="font-mono text-[var(--text-primary)] tabular-nums">{bgTolerance}</span>
              </div>
              <input type="range" min={5} max={100} value={bgTolerance} onChange={(e) => setBgTolerance(Number(e.target.value))} className="w-full accent-red-600" />
            </label>
            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-muted)]">{pickText(locale, { ar: 'تنعيم الحواف', ku: 'نەرمکردنی قەراغ', en: 'Edge Feather', tr: 'Kenar Yumuşatma', fr: 'Contour progressif' })}</span>
                <span className="font-mono text-[var(--text-primary)] tabular-nums">{bgFeather}</span>
              </div>
              <input type="range" min={0} max={50} value={bgFeather} onChange={(e) => setBgFeather(Number(e.target.value))} className="w-full accent-red-600" />
            </label>
          </div>
        )}

        {mode === 'blur' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBlurStyle('full')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                  blurStyle === 'full' ? 'border-red-500 bg-red-600/20 text-white' : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                }`}
              >
                {pickText(locale, { ar: 'بلور كامل', ku: 'بلۆری تەواو', en: 'Full Blur', tr: 'Tam Bulanık', fr: 'Flou total' })}
              </button>
              <button
                type="button"
                onClick={() => setBlurStyle('radial')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                  blurStyle === 'radial' ? 'border-red-500 bg-red-600/20 text-white' : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                }`}
              >
                {pickText(locale, { ar: 'عزل الخلفية (تركيز)', ku: 'تەرکیزی ناوەند', en: 'Radial Focus', tr: 'Odak (Portre)', fr: 'Focus radial' })}
              </button>
            </div>
            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-muted)]">{pickText(locale, { ar: 'قوة البلور', ku: 'هێزی بلۆر', en: 'Blur Intensity', tr: 'Bulanıklık', fr: 'Intensité' })}</span>
                <span className="font-mono text-[var(--text-primary)] tabular-nums">{blurRadius}px</span>
              </div>
              <input type="range" min={1} max={36} value={blurRadius} onChange={(e) => setBlurRadius(Number(e.target.value))} className="w-full accent-red-600" />
            </label>
            {blurStyle === 'radial' && (
              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--text-muted)]">{pickText(locale, { ar: 'حجم منطقة التركيز', ku: 'قەبارەی تەرکیز', en: 'Focus Radius', tr: 'Odak Alanı', fr: 'Zone nette' })}</span>
                  <span className="font-mono text-[var(--text-primary)] tabular-nums">{focusPct}%</span>
                </div>
                <input type="range" min={15} max={80} value={focusPct} onChange={(e) => setFocusPct(Number(e.target.value))} className="w-full accent-red-600" />
              </label>
            )}
          </div>
        )}

        {mode === 'resize' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'العرض (px)', ku: 'پانی', en: 'Width', tr: 'Genişlik', fr: 'Largeur' })}</span>
                <input
                  type="number"
                  min={16}
                  max={4096}
                  value={targetW}
                  onChange={(e) => {
                    const nextW = Math.max(16, Number(e.target.value) || 16);
                    setTargetW(nextW);
                    if (lockRatio && origSize.w > 0) {
                      setTargetH(Math.max(16, Math.round((nextW / origSize.w) * origSize.h)));
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-xs font-mono text-[var(--text-primary)] tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-muted)]">{pickText(locale, { ar: 'الارتفاع (px)', ku: 'بەرزی', en: 'Height', tr: 'Yükseklik', fr: 'Hauteur' })}</span>
                <input
                  type="number"
                  min={16}
                  max={4096}
                  value={targetH}
                  onChange={(e) => {
                    const nextH = Math.max(16, Number(e.target.value) || 16);
                    setTargetH(nextH);
                    if (lockRatio && origSize.h > 0) {
                      setTargetW(Math.max(16, Math.round((nextH / origSize.h) * origSize.w)));
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-xs font-mono text-[var(--text-primary)] tabular-nums"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={() => setLockRatio((v) => !v)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] text-xs text-[var(--text-primary)] cursor-pointer"
            >
              {lockRatio ? <Lock className="w-3.5 h-3.5 text-red-400" /> : <Unlock className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
              {lockRatio
                ? pickText(locale, { ar: 'قفل نسبة الأبعاد مفعّل', ku: 'ڕێژەی قەبارە قفڵکراوە', en: 'Aspect Ratio Locked', tr: 'Oran Kilitli', fr: 'Ratio verrouillé' })
                : pickText(locale, { ar: 'حجم حر (بدون قفل)', ku: 'قەبارەی ئازاد', en: 'Free Resize', tr: 'Serbest Boyut', fr: 'Taille libre' })}
            </button>

            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                {pickText(locale, { ar: 'مقاسات جاهزة', ku: 'قەبارە ئامادەکان', en: 'Quick Presets', tr: 'Hazır Boyutlar', fr: 'Formats rapides' })}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {RESIZE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setLockRatio(false);
                      setTargetW(p.w);
                      setTargetH(p.h);
                    }}
                    className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-soft)] hover:border-red-500/50 text-start cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold text-[var(--text-primary)]">{p.label}</div>
                    <div className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums">{p.w}×{p.h}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {mode !== 'rembg' && (
          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2.5">
            <div className="grid grid-cols-3 gap-1.5">
              {(['image/png', 'image/webp', 'image/jpeg'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setExportFormat(fmt)}
                  className={`py-1.5 rounded-md text-[11px] font-bold border cursor-pointer ${
                    exportFormat === fmt ? 'border-red-500 bg-red-600/20 text-white' : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                  }`}
                >
                  {fmt === 'image/png' ? 'PNG' : fmt === 'image/webp' ? 'WEBP' : 'JPG'}
                </button>
              ))}
            </div>
            {exportFormat !== 'image/png' && (
              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[var(--text-muted)]">{pickText(locale, { ar: 'الجودة', ku: 'کوالێتی', en: 'Quality', tr: 'Kalite', fr: 'Qualité' })}</span>
                  <span className="font-mono text-[var(--text-primary)] tabular-nums">{exportQuality}%</span>
                </div>
                <input type="range" min={40} max={100} value={exportQuality} onChange={(e) => setExportQuality(Number(e.target.value))} className="w-full accent-red-600" />
              </label>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
