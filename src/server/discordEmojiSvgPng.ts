import zlib from 'node:zlib';

export type EmojiCategory =
  | 'coding'
  | 'comms'
  | 'payments'
  | 'tools'
  | 'stream'
  | 'crowns'
  | 'gaming'
  | 'shields'
  | 'stars'
  | 'arrows'
  | 'hearts'
  | 'badges'
  | 'tech'
  | 'music'
  | 'nature';

export interface EmojiDesignSpec {
  id: string;
  name: string;
  category: EmojiCategory;
  labelAr: string;
  labelEn: string;
  shapeSeed: number;
  baseType: number;
}

const CATEGORIES: EmojiCategory[] = [
  'coding',
  'comms',
  'payments',
  'tools',
  'stream',
  'crowns',
  'gaming',
  'shields',
  'stars',
  'arrows',
  'hearts',
  'badges',
  'tech',
  'music',
  'nature',
];

const ADJECTIVES: Array<{ en: string; ar: string }> = [
  { en: 'royal', ar: 'ملكي' },
  { en: 'neon', ar: 'نيون' },
  { en: 'nova', ar: 'نوفا' },
  { en: 'apex', ar: 'قمة' },
  { en: 'cyber', ar: 'سايبر' },
  { en: 'mythic', ar: 'أسطوري' },
  { en: 'prime', ar: 'برايم' },
  { en: 'ultra', ar: 'ألترا' },
  { en: 'frost', ar: 'جليدي' },
  { en: 'crimson', ar: 'قرمزي' },
  { en: 'amber', ar: 'عنبر' },
  { en: 'shadow', ar: 'ظل' },
  { en: 'solar', ar: 'شمسي' },
  { en: 'lunar', ar: 'قمري' },
  { en: 'turbo', ar: 'تيربو' },
  { en: 'crystal', ar: 'كريستال' },
  { en: 'elite', ar: 'نخبة' },
  { en: 'hyper', ar: 'هايبر' },
  { en: 'velvet', ar: 'مخملي' },
  { en: 'storm', ar: 'عاصفة' },
  { en: 'gold', ar: 'ذهبي' },
  { en: 'silver', ar: 'فضي' },
  { en: 'vortex', ar: 'دوامة' },
  { en: 'pulse', ar: 'نبض' },
  { en: 'prism', ar: 'موشور' },
  { en: 'emerald', ar: 'زمردي' },
  { en: 'cobalt', ar: 'كوبالت' },
  { en: 'obsidian', ar: 'أوبسيديان' },
  { en: 'radiant', ar: 'مشع' },
  { en: 'omega', ar: 'أوميغا' },
  { en: 'alpha', ar: 'ألفا' },
  { en: 'zenith', ar: 'ذروة' },
  { en: 'pixel', ar: 'بكسل' },
  { en: 'flare', ar: 'وهج' },
  { en: 'phantom', ar: 'شبح' },
  { en: 'titanium', ar: 'تيتانيوم' },
  { en: 'aether', ar: 'أثير' },
  { en: 'glory', ar: 'مجد' },
  { en: 'comet', ar: 'مذنب' },
  { en: 'aurora', ar: 'شفق' },
  { en: 'chrono', ar: 'زمني' },
  { en: 'quantum', ar: 'كمي' },
  { en: 'astral', ar: 'نجمي' },
  { en: 'imperial', ar: 'إمبراطوري' },
  { en: 'radiance', ar: 'سطوع' },
  { en: 'mirage', ar: 'سراب' },
  { en: 'zen', ar: 'زين' },
  { en: 'spark', ar: 'شرارة' },
  { en: 'onyx', ar: 'أونيكس' },
  { en: 'ivory', ar: 'عاجي' },
];

const NOUNS: Record<EmojiCategory, Array<{ en: string; ar: string }>> = {
  coding: [
    { en: 'terminal', ar: 'طرفية' },
    { en: 'braces', ar: 'أقواس كود' },
    { en: 'database', ar: 'قاعدة بيانات' },
    { en: 'gitbranch', ar: 'فرع جت' },
    { en: 'apicube', ar: 'حزمة API' },
    { en: 'debugger', ar: 'مصحح أخطاء' },
    { en: 'jsdev', ar: 'كود JS' },
    { en: 'python', ar: 'بايثون' },
    { en: 'html5', ar: 'ويب HTML' },
    { en: 'server', ar: 'خادم سحابي' },
  ],
  comms: [
    { en: 'phone', ar: 'مكالمة' },
    { en: 'chat', ar: 'محادثة' },
    { en: 'email', ar: 'بريد' },
    { en: 'mic', ar: 'مايكروفون' },
    { en: 'videocam', ar: 'اتصال فيديو' },
    { en: 'megaphone', ar: 'مكبر إعلان' },
    { en: 'tower', ar: 'برج اتصال' },
    { en: 'globe', ar: 'شبكة عالمية' },
    { en: 'headset', ar: 'دعم صوتي' },
    { en: 'send', ar: 'إرسال سريع' },
  ],
  payments: [
    { en: 'card', ar: 'بطاقة فيزا' },
    { en: 'wallet', ar: 'محفظة' },
    { en: 'dollar', ar: 'دولار' },
    { en: 'bank', ar: 'بنك' },
    { en: 'invoice', ar: 'فاتورة' },
    { en: 'shopbag', ar: 'متجر دفع' },
    { en: 'qrpay', ar: 'دفع QR' },
    { en: 'transfer', ar: 'تحويل مالي' },
    { en: 'vault', ar: 'خزنة أموال' },
    { en: 'crypto', ar: 'عملة رقمية' },
  ],
  tools: [
    { en: 'wrench', ar: 'مفتاح ربط' },
    { en: 'hammer', ar: 'مطرقة' },
    { en: 'toolbox', ar: 'أدوات صيانة' },
    { en: 'key', ar: 'مفتاح وصول' },
    { en: 'search', ar: 'عدسة فحص' },
    { en: 'brush', ar: 'فرشاة تصميم' },
    { en: 'sliders', ar: 'لوحة تحكم' },
    { en: 'scissors', ar: 'قص وتعديل' },
    { en: 'folder', ar: 'مجلد ملفات' },
    { en: 'magnet', ar: 'مغناطيس' },
  ],
  stream: [
    { en: 'bell', ar: 'إشعار جرس' },
    { en: 'live', ar: 'بث مباشر' },
    { en: 'play', ar: 'تشغيل بث' },
    { en: 'clapper', ar: 'مونتاج' },
    { en: 'cast', ar: 'مشاركة شاشة' },
    { en: 'viewers', ar: 'مشاهدات' },
    { en: 'alert', ar: 'تنبيه هام' },
    { en: 'record', ar: 'تسجيل بث' },
    { en: 'pin', ar: 'تثبيت إعلان' },
    { en: 'clock', ar: 'موعد بث' },
  ],
  crowns: [
    { en: 'crown', ar: 'تاج' },
    { en: 'tiara', ar: 'إكليل' },
    { en: 'diamond', ar: 'ألماسة' },
    { en: 'scepter', ar: 'صولجان' },
    { en: 'monarch', ar: 'عرش' },
  ],
  gaming: [
    { en: 'pad', ar: 'يد تحكم' },
    { en: 'blade', ar: 'سيفين' },
    { en: 'trophy', ar: 'كأس' },
    { en: 'target', ar: 'هدف' },
    { en: 'dice', ar: 'نرد' },
  ],
  shields: [
    { en: 'shield', ar: 'درع' },
    { en: 'crest', ar: 'شعار درع' },
    { en: 'lock', ar: 'قفل حماية' },
    { en: 'aegis', ar: 'درع سداسي' },
    { en: 'ward', ar: 'حارس' },
  ],
  stars: [
    { en: 'star', ar: 'نجمة' },
    { en: 'sparkle', ar: 'بريق' },
    { en: 'sun', ar: 'شمس' },
    { en: 'moon', ar: 'هلال' },
    { en: 'nova', ar: 'انفجار نجمي' },
  ],
  arrows: [
    { en: 'arrow', ar: 'سهم' },
    { en: 'bolt', ar: 'صاعقة' },
    { en: 'chevron', ar: 'شيفرون' },
    { en: 'rocket', ar: 'صاروخ' },
    { en: 'orbit', ar: 'مسار' },
  ],
  hearts: [
    { en: 'heart', ar: 'قلب' },
    { en: 'gemheart', ar: 'قلب ماسي' },
    { en: 'wingheart', ar: 'قلب مجنح' },
    { en: 'pulseheart', ar: 'نبض قلب' },
    { en: 'haloheart', ar: 'قلب هالة' },
  ],
  badges: [
    { en: 'verify', ar: 'توثيق' },
    { en: 'medal', ar: 'ميدالية' },
    { en: 'vip', ar: 'شارة VIP' },
    { en: 'seal', ar: 'ختم' },
    { en: 'rosette', ar: 'وسام' },
  ],
  tech: [
    { en: 'chip', ar: 'معالج' },
    { en: 'gear', ar: 'ترس' },
    { en: 'wifi', ar: 'شبكة' },
    { en: 'code', ar: 'كود' },
    { en: 'bot', ar: 'روبوت' },
  ],
  music: [
    { en: 'note', ar: 'نوتة' },
    { en: 'headset', ar: 'سماعة' },
    { en: 'equalizer', ar: 'إيكولايزر' },
    { en: 'vinyl', ar: 'أسطوانة' },
    { en: 'speaker', ar: 'مكبر صوت' },
  ],
  nature: [
    { en: 'flame', ar: 'شعلة' },
    { en: 'droplet', ar: 'قطرة' },
    { en: 'snow', ar: 'ندفة ثلج' },
    { en: 'leaf', ar: 'ورقة' },
    { en: 'cloud', ar: 'سحابة' },
  ],
};

// Generates 15 * 50 = 750 unique, crisp geometric emoji designs
export const EMOJI_PACK_CATALOG: EmojiDesignSpec[] = (() => {
  const list: EmojiDesignSpec[] = [];
  let idx = 0;
  for (const cat of CATEGORIES) {
    const nouns = NOUNS[cat];
    for (let i = 0; i < ADJECTIVES.length; i++) {
      const adj = ADJECTIVES[i];
      const noun = nouns[i % nouns.length];
      idx += 1;
      list.push({
        id: `emj_${cat}_${i + 1}`,
        name: `iraq_${adj.en}_${noun.en}`.slice(0, 30),
        category: cat,
        labelAr: `${noun.ar} ${adj.ar}`,
        labelEn: `${adj.en.charAt(0).toUpperCase() + adj.en.slice(1)} ${noun.en}`,
        shapeSeed: idx,
        baseType: CATEGORIES.indexOf(cat),
      });
    }
  }
  return list;
})();

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return [51, 103, 149];
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodeRgbaToPng(width: number, height: number, rgba: Uint8Array): Buffer {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    const srcStart = y * stride;
    raw.set(rgba.subarray(srcStart, srcStart + stride), rowStart + 1);
  }

  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

type ShadePart = 'none' | 'outer' | 'inner' | 'highlight';

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function inRoundedBox(nx: number, ny: number, hw: number, hh: number, radius: number): boolean {
  const ax = Math.max(0, Math.abs(nx) - (hw - radius));
  const ay = Math.max(0, Math.abs(ny) - (hh - radius));
  return Math.hypot(ax, ay) <= radius;
}

function insideShape(
  cat: EmojiCategory,
  variant: number,
  nx: number,
  ny: number
): ShadePart {
  const zeroIdx = (variant - 1) % 50;
  const nounCount = NOUNS[cat].length;
  const sub = zeroIdx % nounCount;
  const mod = Math.floor(zeroIdx / nounCount);
  const frameMode = mod % 3;
  const tilt = (mod % 4) * 0.08 - 0.12;
  const rx = nx * Math.cos(tilt) - ny * Math.sin(tilt);
  const ry = nx * Math.sin(tilt) + ny * Math.cos(tilt);
  const r = Math.hypot(nx, ny);
  const rr = Math.hypot(rx, ry);
  const angle = Math.atan2(ny, nx);

  const hasHaloRing = mod === 4 || mod === 8 || mod === 9;
  const haloAt = (rad: number) => (hasHaloRing && Math.abs(r - rad) < 0.042 ? 'outer' : null);

  // ================= NEW: CODING & LANGUAGES =================
  if (cat === 'coding') {
    if (sub === 0) {
      // Terminal >_
      if (inRoundedBox(nx, ny, 0.78, 0.64, 0.16)) {
        if (ny < -0.36 && inRoundedBox(nx, ny, 0.72, 0.58, 0.12)) {
          if (Math.hypot(nx + 0.5, ny + 0.48) < 0.06 || Math.hypot(nx + 0.32, ny + 0.48) < 0.06) {
            return 'highlight';
          }
          return 'outer';
        }
        const prompt =
          distToSegment(nx, ny, -0.44, -0.1, -0.14, 0.12) < 0.068 ||
          distToSegment(nx, ny, -0.14, 0.12, -0.44, 0.34) < 0.068;
        const cursor = ny > 0.25 && ny < 0.37 && nx > 0.02 && nx < 0.44;
        if (prompt || cursor) return 'highlight';
        return inRoundedBox(nx, ny, 0.64, 0.5, 0.1) ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 1) {
      // Curly Braces { / }
      const leftBrace =
        (Math.abs(nx + 0.42) < 0.1 && Math.abs(ny) < 0.56 && Math.abs(ny) > 0.1) ||
        Math.hypot(nx + 0.52, ny) < 0.12 ||
        (ny < -0.45 && nx > -0.42 && nx < -0.18 && Math.abs(ny + 0.54) < 0.09) ||
        (ny > 0.45 && nx > -0.42 && nx < -0.18 && Math.abs(ny - 0.54) < 0.09);
      const rightBrace =
        (Math.abs(nx - 0.42) < 0.1 && Math.abs(ny) < 0.56 && Math.abs(ny) > 0.1) ||
        Math.hypot(nx - 0.52, ny) < 0.12 ||
        (ny < -0.45 && nx < 0.42 && nx > 0.18 && Math.abs(ny + 0.54) < 0.09) ||
        (ny > 0.45 && nx < 0.42 && nx > 0.18 && Math.abs(ny - 0.54) < 0.09);
      const slash = distToSegment(nx, ny, 0.12, -0.34, -0.12, 0.34) < 0.068;
      if (slash) return 'highlight';
      if (leftBrace || rightBrace) return Math.abs(ny) < 0.22 ? 'highlight' : 'inner';
      return haloAt(0.86) || 'none';
    }
    if (sub === 2) {
      // Database Cylinder (3 tiers)
      const topOval = Math.hypot(nx * 0.9, (ny + 0.46) * 2.5) < 0.58;
      const body = Math.abs(nx) < 0.64 && ny >= -0.46 && ny <= 0.54;
      const botOval = Math.hypot(nx * 0.9, (ny - 0.54) * 2.5) < 0.58;
      if (topOval || body || botOval) {
        const band1 = Math.abs(ny + 0.12) < 0.055 && Math.abs(nx) < 0.62;
        const band2 = Math.abs(ny - 0.22) < 0.055 && Math.abs(nx) < 0.62;
        if (band1 || band2 || Math.hypot(nx * 0.9, (ny + 0.46) * 2.5) < 0.34) return 'highlight';
        return Math.abs(nx) < 0.48 ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 3) {
      // Git Branch
      const n1 = Math.hypot(nx + 0.34, ny + 0.46) < 0.19;
      const n2 = Math.hypot(nx + 0.34, ny - 0.46) < 0.19;
      const n3 = Math.hypot(nx - 0.36, ny + 0.14) < 0.19;
      const trunk = distToSegment(nx, ny, -0.34, -0.46, -0.34, 0.46) < 0.085;
      const fork = distToSegment(nx, ny, -0.34, 0.32, 0.36, -0.14) < 0.085;
      if (n1 || n2 || n3) {
        return Math.hypot(nx + 0.34, ny + 0.46) < 0.09 ||
          Math.hypot(nx + 0.34, ny - 0.46) < 0.09 ||
          Math.hypot(nx - 0.36, ny + 0.14) < 0.09
          ? 'highlight'
          : 'outer';
      }
      if (trunk || fork) return 'inner';
      return haloAt(0.86) || 'none';
    }
    if (sub === 4) {
      // API Hexagon Cube
      const hex = Math.max(Math.abs(nx) * 0.866 + Math.abs(ny) * 0.5, Math.abs(ny));
      if (hex < 0.72) {
        const seam =
          (ny >= 0 && Math.abs(nx) < 0.05) ||
          (ny <= 0 && Math.abs(Math.abs(nx) * 0.5 + ny * 0.866) < 0.055);
        if (seam || r < 0.14) return 'highlight';
        return hex < 0.52 ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 5) {
      // Debugger Bug
      const body = Math.hypot(nx * 1.25, (ny - 0.06) * 0.9) < 0.52;
      const head = Math.hypot(nx * 1.1, (ny + 0.48) * 1.2) < 0.25;
      const legs =
        (Math.abs(nx) > 0.35 && Math.abs(nx) < 0.78 && (Math.abs(ny + 0.15) < 0.06 || Math.abs(ny - 0.14) < 0.06 || Math.abs(ny - 0.42) < 0.06));
      if (body || head || legs) {
        if (body && Math.abs(nx) < 0.045) return 'highlight';
        return body ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 6) {
      // JS Rounded Square Badge + Brackets
      if (inRoundedBox(nx, ny, 0.72, 0.72, 0.18)) {
        const lt = distToSegment(nx, ny, -0.18, -0.26, -0.44, 0) < 0.065 || distToSegment(nx, ny, -0.44, 0, -0.18, 0.26) < 0.065;
        const gt = distToSegment(nx, ny, 0.18, -0.26, 0.44, 0) < 0.065 || distToSegment(nx, ny, 0.44, 0, 0.18, 0.26) < 0.065;
        const slash = distToSegment(nx, ny, 0.1, -0.32, -0.1, 0.32) < 0.06;
        if (lt || gt || slash) return 'highlight';
        return inRoundedBox(nx, ny, 0.54, 0.54, 0.12) ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 7) {
      // Python Dual Interlocking Blocks
      const topSnake = inRoundedBox(nx + 0.08, ny + 0.26, 0.42, 0.24, 0.14) || inRoundedBox(nx - 0.24, ny + 0.04, 0.22, 0.26, 0.1);
      const botSnake = inRoundedBox(nx - 0.08, ny - 0.26, 0.42, 0.24, 0.14) || inRoundedBox(nx + 0.24, ny - 0.04, 0.22, 0.26, 0.1);
      const eye1 = Math.hypot(nx + 0.18, ny + 0.34) < 0.065;
      const eye2 = Math.hypot(nx - 0.18, ny - 0.34) < 0.065;
      if (eye1 || eye2) return 'highlight';
      if (topSnake && !botSnake) return 'inner';
      if (botSnake) return 'outer';
      return haloAt(0.85) || 'none';
    }
    if (sub === 8) {
      // Web HTML5 Shield
      const inShield = ny > -0.68 && ny < 0.72 && Math.abs(nx) < 0.68 - Math.max(0, ny - 0.1) * 0.55;
      if (inShield) {
        const barTop = Math.abs(ny + 0.32) < 0.08 && Math.abs(nx) < 0.34;
        const barMid = Math.abs(ny + 0.02) < 0.08 && Math.abs(nx) < 0.34;
        const barBot = Math.abs(ny - 0.28) < 0.08 && Math.abs(nx) < 0.34;
        const leftVert = nx > -0.34 && nx < -0.18 && ny > -0.32 && ny < 0.02;
        const rightVert = nx > 0.18 && nx < 0.34 && ny > -0.02 && ny < 0.28;
        if (barTop || barMid || barBot || leftVert || rightVert) return 'highlight';
        return nx > 0 ? 'outer' : 'inner';
      }
      return 'none';
    }
    // sub === 9: Server Rack Stack
    const r1 = inRoundedBox(nx, ny + 0.42, 0.72, 0.17, 0.07);
    const r2 = inRoundedBox(nx, ny, 0.72, 0.17, 0.07);
    const r3 = inRoundedBox(nx, ny - 0.42, 0.72, 0.17, 0.07);
    if (r1 || r2 || r3) {
      const led =
        Math.hypot(nx + 0.48, ny + 0.42) < 0.065 ||
        Math.hypot(nx + 0.48, ny) < 0.065 ||
        Math.hypot(nx + 0.48, ny - 0.42) < 0.065 ||
        (nx > 0.12 && nx < 0.54 && (Math.abs(ny + 0.42) < 0.035 || Math.abs(ny) < 0.035 || Math.abs(ny - 0.42) < 0.035));
      if (led) return 'highlight';
      return Math.abs(nx) < 0.6 ? 'inner' : 'outer';
    }
    return 'none';
  }

  // ================= NEW: CALLS & COMMS =================
  if (cat === 'comms') {
    if (sub === 0) {
      // Classic Phone Receiver + Signal
      const arc = Math.abs(Math.hypot(nx - 0.45, ny + 0.45) - 0.58) < 0.14 && nx < 0.36 && ny > -0.36;
      const ear = Math.hypot(nx + 0.26, ny + 0.28) < 0.21;
      const mouth = Math.hypot(nx - 0.28, ny - 0.26) < 0.21;
      const handle = distToSegment(nx, ny, -0.26, -0.28, 0.28, 0.26) < 0.12;
      const sig1 = nx > 0.05 && ny < -0.05 && Math.abs(Math.hypot(nx - 0.15, ny + 0.15) - 0.36) < 0.065;
      const sig2 = nx > 0.18 && ny < -0.18 && Math.abs(Math.hypot(nx - 0.15, ny + 0.15) - 0.56) < 0.065;
      if (sig1 || sig2) return 'highlight';
      if (ear || mouth || arc || handle) return handle ? 'inner' : 'outer';
      return 'none';
    }
    if (sub === 1) {
      // Chat Speech Bubble
      const box = inRoundedBox(nx, ny + 0.08, 0.72, 0.54, 0.22);
      const tail = ny >= 0.38 && ny < 0.76 && nx > -0.48 && nx < -0.08 && nx > -0.48 + (ny - 0.38) * 0.55;
      if (box || tail) {
        const dots =
          Math.hypot(nx + 0.32, ny + 0.08) < 0.085 ||
          Math.hypot(nx, ny + 0.08) < 0.085 ||
          Math.hypot(nx - 0.32, ny + 0.08) < 0.085;
        if (dots) return 'highlight';
        return inRoundedBox(nx, ny + 0.08, 0.58, 0.4, 0.16) ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 2) {
      // Envelope / Email
      if (inRoundedBox(nx, ny, 0.76, 0.52, 0.1)) {
        const flap =
          distToSegment(nx, ny, -0.68, -0.42, 0, 0.08) < 0.065 ||
          distToSegment(nx, ny, 0, 0.08, 0.68, -0.42) < 0.065;
        if (flap) return 'highlight';
        return inRoundedBox(nx, ny, 0.62, 0.38, 0.06) ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 3) {
      // Studio Microphone
      const cap = inRoundedBox(nx, ny + 0.2, 0.24, 0.4, 0.23);
      const cradle = ny > -0.15 && Math.abs(Math.hypot(nx, ny + 0.06) - 0.42) < 0.075 && ny < 0.42;
      const stem = Math.abs(nx) < 0.075 && ny >= 0.34 && ny < 0.66;
      const base = Math.abs(ny - 0.68) < 0.075 && Math.abs(nx) < 0.34;
      if (cap) {
        return Math.abs(ny + 0.2) < 0.045 || Math.abs(ny + 0.36) < 0.045 ? 'highlight' : 'inner';
      }
      if (cradle || stem || base) return 'outer';
      return 'none';
    }
    if (sub === 4) {
      // Video Call Camera
      const body = inRoundedBox(nx + 0.16, ny, 0.48, 0.44, 0.12);
      const lens = nx >= 0.32 && nx <= 0.78 && Math.abs(ny) < (nx - 0.24) * 0.85;
      if (body || lens) {
        if (Math.hypot(nx + 0.26, ny + 0.12) < 0.12) return 'highlight';
        return body ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 5) {
      // Megaphone Broadcast
      const horn = nx >= -0.45 && nx <= 0.42 && Math.abs(ny + 0.08) < 0.16 + (nx + 0.45) * 0.46;
      const grip = distToSegment(nx, ny, -0.2, 0.1, -0.08, 0.56) < 0.1;
      const w1 = nx > 0.48 && Math.abs(Math.hypot(nx - 0.35, ny + 0.08) - 0.28) < 0.065;
      const w2 = nx > 0.56 && Math.abs(Math.hypot(nx - 0.35, ny + 0.08) - 0.46) < 0.065;
      if (w1 || w2) return 'highlight';
      if (horn || grip) return horn && nx > -0.1 ? 'inner' : 'outer';
      return 'none';
    }
    if (sub === 6) {
      // Signal Tower
      const mast = ny > -0.24 && ny < 0.74 && Math.abs(nx) < (ny + 0.32) * 0.28;
      const tip = Math.hypot(nx, ny + 0.34) < 0.13;
      const w1 = Math.abs(nx) > 0.14 && Math.abs(Math.hypot(nx, ny + 0.34) - 0.36) < 0.065;
      const w2 = Math.abs(nx) > 0.26 && Math.abs(Math.hypot(nx, ny + 0.34) - 0.58) < 0.065;
      if (tip || w1 || w2) return 'highlight';
      if (mast) return Math.abs(ny - 0.22) < 0.05 ? 'highlight' : 'inner';
      return 'none';
    }
    if (sub === 7) {
      // Globe Network
      if (r < 0.74) {
        const merid = Math.abs(Math.abs(nx) - 0.36 * Math.sqrt(Math.max(0, 1 - ny * ny))) < 0.05;
        const eq = Math.abs(ny) < 0.05 || Math.abs(Math.abs(ny) - 0.38) < 0.045;
        if (merid || eq || Math.abs(nx) < 0.045) return 'highlight';
        return r < 0.58 ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 8) {
      // Support Headset
      const arch = ny < 0.12 && Math.abs(Math.hypot(nx, ny + 0.02) - 0.58) < 0.095;
      const earL = inRoundedBox(nx + 0.56, ny - 0.14, 0.16, 0.24, 0.09);
      const earR = inRoundedBox(nx - 0.56, ny - 0.14, 0.16, 0.24, 0.09);
      const boom = distToSegment(nx, ny, 0.52, 0.32, 0.06, 0.58) < 0.06 || Math.hypot(nx - 0.04, ny - 0.58) < 0.1;
      if (boom) return 'highlight';
      if (earL || earR) return 'inner';
      if (arch) return 'outer';
      return 'none';
    }
    // sub === 9: Paper Plane Send
    const wingTop = distToSegment(nx, ny, -0.66, -0.06, 0.72, -0.58) < 0.26 && nx > -0.68 && ny > -0.62 && ny < 0.15;
    const planeShape =
      nx >= -0.68 &&
      nx <= 0.74 &&
      ny >= -0.62 + (0.74 - nx) * 0.36 &&
      ny <= 0.64 - Math.abs(nx) * 0.25 &&
      (ny < 0.15 + nx * 0.3 || Math.abs(nx - 0.1) < 0.42);
    void wingTop;
    if (planeShape) {
      const crease = distToSegment(nx, ny, -0.22, 0.16, 0.72, -0.56) < 0.06;
      if (crease) return 'highlight';
      return nx + ny > 0.1 ? 'outer' : 'inner';
    }
    return 'none';
  }

  // ================= NEW: PAYMENTS & BILLING =================
  if (cat === 'payments') {
    if (sub === 0) {
      // Credit / Debit Card
      if (inRoundedBox(nx, ny, 0.78, 0.52, 0.12)) {
        const stripe = ny > -0.28 && ny < -0.06;
        const chip = inRoundedBox(nx + 0.42, ny - 0.14, 0.16, 0.12, 0.04);
        const cardLine = ny > 0.24 && ny < 0.33 && nx > -0.05 && nx < 0.58;
        if (chip || cardLine) return 'highlight';
        if (stripe) return 'outer';
        return inRoundedBox(nx, ny, 0.66, 0.4, 0.08) ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 1) {
      // Digital Wallet
      const body = inRoundedBox(nx + 0.04, ny, 0.7, 0.54, 0.14);
      const clasp = inRoundedBox(nx - 0.56, ny - 0.02, 0.22, 0.18, 0.08);
      if (clasp) return Math.hypot(nx - 0.54, ny - 0.02) < 0.075 ? 'highlight' : 'outer';
      if (body) return inRoundedBox(nx + 0.04, ny, 0.56, 0.4, 0.09) ? 'inner' : 'outer';
      return 'none';
    }
    if (sub === 2) {
      // Dollar Coin $
      if (r < 0.76) {
        const bar = Math.abs(nx) < 0.06 && Math.abs(ny) < 0.52;
        const sTop = Math.abs(ny + 0.2) < 0.18 && nx > -0.26 && nx < 0.26 && (Math.abs(ny + 0.32) < 0.08 || (nx < -0.12 && ny < -0.02));
        const sMid = Math.abs(ny) < 0.075 && Math.abs(nx) < 0.26;
        const sBot = Math.abs(ny - 0.2) < 0.18 && nx > -0.26 && nx < 0.26 && (Math.abs(ny - 0.32) < 0.08 || (nx > 0.12 && ny > 0.02));
        if (bar || sTop || sMid || sBot) return 'highlight';
        return r < 0.58 ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 3) {
      // Bank Building
      const roof = ny < -0.22 && ny > -0.74 && Math.abs(nx) < (ny + 0.74) * 1.48;
      const pillars =
        ny >= -0.22 &&
        ny < 0.42 &&
        (Math.abs(nx + 0.44) < 0.1 || Math.abs(nx) < 0.1 || Math.abs(nx - 0.44) < 0.1);
      const floor = Math.abs(nx) < 0.76 && ny >= 0.42 && ny < 0.66;
      if (roof || pillars || floor) {
        if (Math.hypot(nx, ny + 0.42) < 0.1) return 'highlight';
        return pillars ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 4) {
      // Receipt / Invoice
      const sheet = Math.abs(nx) < 0.54 && ny > -0.72 && ny < 0.68 - 0.12 * Math.abs(Math.sin(nx * 14));
      if (sheet) {
        const line1 = Math.abs(ny + 0.34) < 0.06 && Math.abs(nx) < 0.34;
        const line2 = Math.abs(ny + 0.06) < 0.06 && Math.abs(nx) < 0.34;
        const line3 = Math.abs(ny - 0.22) < 0.06 && nx > -0.34 && nx < 0.14;
        if (line1 || line2 || line3) return 'highlight';
        return Math.abs(nx) < 0.42 ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 5) {
      // Shopping Bag
      const handle = ny < -0.24 && Math.abs(Math.hypot(nx, ny + 0.24) - 0.28) < 0.085;
      const bag = ny >= -0.26 && ny < 0.68 && Math.abs(nx) < 0.48 + (ny + 0.26) * 0.2;
      if (handle || bag) {
        if (bag && Math.hypot(nx, ny - 0.18) < 0.14) return 'highlight';
        return bag ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 6) {
      // QR Code Pay
      if (inRoundedBox(nx, ny, 0.72, 0.72, 0.12)) {
        const qTL = Math.abs(nx + 0.36) < 0.22 && Math.abs(ny + 0.36) < 0.22;
        const qTR = Math.abs(nx - 0.36) < 0.22 && Math.abs(ny + 0.36) < 0.22;
        const qBL = Math.abs(nx + 0.36) < 0.22 && Math.abs(ny - 0.36) < 0.22;
        const qDot = Math.abs(nx - 0.34) < 0.14 && Math.abs(ny - 0.34) < 0.14;
        if (qTL || qTR || qBL || qDot) return 'highlight';
        return inRoundedBox(nx, ny, 0.58, 0.58, 0.08) ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 7) {
      // Money Transfer Arrows ⇄
      const topShaft = Math.abs(ny + 0.28) < 0.095 && nx > -0.68 && nx < 0.44;
      const topHead = nx >= 0.28 && nx < 0.72 && Math.abs(ny + 0.28) < (0.72 - nx) * 0.78;
      const botShaft = Math.abs(ny - 0.28) < 0.095 && nx > -0.44 && nx < 0.68;
      const botHead = nx <= -0.28 && nx > -0.72 && Math.abs(ny - 0.28) < (nx + 0.72) * 0.78;
      if (topShaft || topHead) return 'highlight';
      if (botShaft || botHead) return 'inner';
      return haloAt(0.86) || 'none';
    }
    if (sub === 8) {
      // Vault Safe
      if (inRoundedBox(nx, ny, 0.7, 0.7, 0.14)) {
        if (r < 0.36 && r > 0.16) return 'highlight';
        if (r <= 0.16) return 'outer';
        return inRoundedBox(nx, ny, 0.52, 0.52, 0.09) ? 'inner' : 'outer';
      }
      return 'none';
    }
    // sub === 9: Crypto Token
    const oct = Math.max(Math.abs(nx), Math.abs(ny), (Math.abs(nx) + Math.abs(ny)) * 0.707);
    if (oct < 0.76) {
      if (Math.abs(nx) + Math.abs(ny) < 0.38) return 'highlight';
      return oct < 0.56 ? 'inner' : 'outer';
    }
    return 'none';
  }

  // ================= NEW: TOOLS & UTILITIES =================
  if (cat === 'tools') {
    if (sub === 0) {
      // Wrench
      const shaft = distToSegment(nx, ny, -0.56, 0.56, 0.32, -0.32) < 0.125;
      const head = Math.hypot(nx - 0.4, ny + 0.4) < 0.32;
      const jawCut = distToSegment(nx, ny, 0.4, -0.4, 0.76, -0.76) < 0.13;
      if ((shaft || head) && !jawCut) {
        if (distToSegment(nx, ny, -0.45, 0.45, 0.1, -0.1) < 0.045) return 'highlight';
        return shaft ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 1) {
      // Hammer
      const handle = Math.abs(nx) < 0.11 && ny > -0.24 && ny < 0.74;
      const head = inRoundedBox(nx, ny + 0.38, 0.56, 0.2, 0.08);
      if (handle || head) {
        if (head && Math.abs(ny + 0.38) < 0.07 && Math.abs(nx) < 0.38) return 'highlight';
        return head ? 'outer' : 'inner';
      }
      return 'none';
    }
    if (sub === 2) {
      // Crossed Tools X
      const t1 = distToSegment(nx, ny, -0.58, -0.58, 0.58, 0.58) < 0.12;
      const t2 = distToSegment(nx, ny, -0.58, 0.58, 0.58, -0.58) < 0.12;
      const knob = Math.hypot(nx + 0.52, ny + 0.52) < 0.2 || Math.hypot(nx - 0.52, ny + 0.52) < 0.2;
      if (t1 || t2 || knob) {
        return r < 0.2 ? 'highlight' : t1 ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 3) {
      // Access Key
      const ring = Math.hypot(nx + 0.38, ny) < 0.32;
      const hole = Math.hypot(nx + 0.38, ny) < 0.13;
      const shaft = Math.abs(ny) < 0.095 && nx > -0.14 && nx < 0.74;
      const teeth = (nx > 0.32 && nx < 0.46 && ny > 0.08 && ny < 0.3) || (nx > 0.56 && nx < 0.7 && ny > 0.08 && ny < 0.34);
      if ((ring && !hole) || shaft || teeth) {
        return teeth ? 'highlight' : shaft ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 4) {
      // Magnifier Search
      const lensRing = Math.abs(Math.hypot(nx + 0.16, ny + 0.16) - 0.42) < 0.11;
      const lensFill = Math.hypot(nx + 0.16, ny + 0.16) < 0.31;
      const handle = distToSegment(nx, ny, 0.18, 0.18, 0.64, 0.64) < 0.12;
      if (lensFill && Math.hypot(nx + 0.26, ny + 0.26) < 0.12) return 'highlight';
      if (lensRing || handle) return handle ? 'outer' : 'inner';
      return 'none';
    }
    if (sub === 5) {
      // Design Paintbrush
      const stick = distToSegment(nx, ny, 0.58, -0.58, -0.1, 0.1) < 0.1;
      const ferrule = distToSegment(nx, ny, -0.08, 0.08, -0.22, 0.22) < 0.13;
      const tip = Math.hypot(nx + 0.4, ny - 0.4) < 0.26 || (nx < -0.45 && ny > 0.45 && Math.hypot(nx + 0.6, ny - 0.6) < 0.16);
      if (ferrule) return 'highlight';
      if (tip) return 'inner';
      if (stick) return 'outer';
      return 'none';
    }
    if (sub === 6) {
      // Control Sliders
      const bar1 = Math.abs(ny + 0.42) < 0.075 && Math.abs(nx) < 0.68;
      const bar2 = Math.abs(ny) < 0.075 && Math.abs(nx) < 0.68;
      const bar3 = Math.abs(ny - 0.42) < 0.075 && Math.abs(nx) < 0.68;
      const k1 = Math.hypot(nx + 0.28, ny + 0.42) < 0.16;
      const k2 = Math.hypot(nx - 0.26, ny) < 0.16;
      const k3 = Math.hypot(nx + 0.12, ny - 0.42) < 0.16;
      if (k1 || k2 || k3) return 'highlight';
      if (bar1 || bar2 || bar3) return 'inner';
      return 'none';
    }
    if (sub === 7) {
      // Scissors
      const ringL = Math.abs(Math.hypot(nx + 0.34, ny - 0.42) - 0.22) < 0.09;
      const ringR = Math.abs(Math.hypot(nx - 0.34, ny - 0.42) - 0.22) < 0.09;
      const blade1 = distToSegment(nx, ny, -0.22, 0.24, 0.38, -0.64) < 0.085;
      const blade2 = distToSegment(nx, ny, 0.22, 0.24, -0.38, -0.64) < 0.085;
      if (Math.hypot(nx, ny + 0.06) < 0.1) return 'highlight';
      if (ringL || ringR || blade1 || blade2) return blade1 || blade2 ? 'inner' : 'outer';
      return 'none';
    }
    if (sub === 8) {
      // Folder Files
      const tab = nx > -0.74 && nx < -0.06 && ny > -0.58 && ny < -0.32;
      const body = inRoundedBox(nx, ny - 0.08, 0.74, 0.48, 0.1);
      if (tab || body) {
        if (Math.abs(ny - 0.04) < 0.055 && Math.abs(nx) < 0.42) return 'highlight';
        return inRoundedBox(nx, ny - 0.08, 0.58, 0.34, 0.07) ? 'inner' : 'outer';
      }
      return 'none';
    }
    // sub === 9: Horseshoe Magnet
    const uCurve = ny < 0.16 && Math.abs(Math.hypot(nx, ny - 0.12) - 0.48) < 0.18;
    const armL = ny >= 0.12 && ny < 0.66 && Math.abs(nx + 0.48) < 0.18;
    const armR = ny >= 0.12 && ny < 0.66 && Math.abs(nx - 0.48) < 0.18;
    if (uCurve || armL || armR) {
      if ((armL || armR) && ny > 0.44) return 'highlight';
      return Math.hypot(nx, ny - 0.12) < 0.48 ? 'inner' : 'outer';
    }
    return 'none';
  }

  // ================= NEW: STREAMING & NOTIFICATIONS =================
  if (cat === 'stream') {
    if (sub === 0) {
      // Notification Bell
      const dome = ny < 0.26 && Math.hypot(nx * 1.1, (ny + 0.12) * 0.85) < 0.46;
      const skirt = ny >= 0.14 && ny < 0.44 && Math.abs(nx) < 0.44 + (ny - 0.14) * 0.7;
      const clapper = Math.hypot(nx, ny - 0.56) < 0.15;
      const knob = Math.hypot(nx, ny + 0.62) < 0.1;
      const badgeDot = Math.hypot(nx - 0.4, ny + 0.44) < 0.16;
      if (badgeDot || clapper) return 'highlight';
      if (dome || skirt || knob) return ny < 0.15 ? 'inner' : 'outer';
      return 'none';
    }
    if (sub === 1) {
      // LIVE Broadcast Waves
      const core = r < 0.22;
      const w1 = Math.abs(nx) > 0.16 && Math.abs(r - 0.44) < 0.085 && Math.abs(ny) < r * 0.82;
      const w2 = Math.abs(nx) > 0.3 && Math.abs(r - 0.7) < 0.085 && Math.abs(ny) < r * 0.82;
      if (core) return 'highlight';
      if (w1 || w2) return w1 ? 'inner' : 'outer';
      return 'none';
    }
    if (sub === 2) {
      // Play Button
      if (inRoundedBox(nx, ny, 0.74, 0.58, 0.18)) {
        const tri = nx > -0.24 && nx < 0.34 && Math.abs(ny) < (0.34 - nx) * 0.62;
        if (tri) return 'highlight';
        return inRoundedBox(nx, ny, 0.6, 0.44, 0.12) ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 3) {
      // Clapperboard
      const slate = inRoundedBox(nx, ny - 0.14, 0.72, 0.44, 0.08);
      const topBar = inRoundedBox(nx, ny + 0.42, 0.72, 0.14, 0.06);
      if (topBar) {
        return Math.sin((nx + ny) * 14) > 0 ? 'highlight' : 'outer';
      }
      if (slate) {
        const playMini = nx > -0.14 && nx < 0.2 && Math.abs(ny - 0.14) < (0.2 - nx) * 0.65;
        if (playMini) return 'highlight';
        return 'inner';
      }
      return 'none';
    }
    if (sub === 4) {
      // Screen Cast
      const frame = inRoundedBox(nx, ny, 0.76, 0.56, 0.1);
      const screen = inRoundedBox(nx, ny, 0.62, 0.42, 0.05);
      const c1 = nx > -0.58 && ny < 0.4 && Math.hypot(nx + 0.58, ny - 0.4) < 0.14;
      const c2 = nx > -0.58 && ny < 0.4 && Math.abs(Math.hypot(nx + 0.58, ny - 0.4) - 0.3) < 0.065;
      const c3 = nx > -0.58 && ny < 0.4 && Math.abs(Math.hypot(nx + 0.58, ny - 0.4) - 0.48) < 0.065;
      if (c1 || c2 || c3) return 'highlight';
      if (frame && !screen) return 'outer';
      if (screen) return 'inner';
      return 'none';
    }
    if (sub === 5) {
      // Eye / Viewers
      const eyeOutline = Math.abs(ny) < 0.52 * (1 - nx * nx * 1.4) && Math.abs(nx) < 0.84;
      if (eyeOutline) {
        if (r < 0.14) return 'highlight';
        if (r < 0.32) return 'outer';
        return 'inner';
      }
      return 'none';
    }
    if (sub === 6) {
      // Alert Warning Triangle !
      const tri = ny > -0.66 && ny < 0.64 && Math.abs(nx) < (ny + 0.68) * 0.64;
      if (tri) {
        const exBar = Math.abs(nx) < 0.075 && ny > -0.24 && ny < 0.24;
        const exDot = Math.hypot(nx, ny - 0.42) < 0.085;
        if (exBar || exDot) return 'highlight';
        return ny < 0.48 && Math.abs(nx) < (ny + 0.54) * 0.5 ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 7) {
      // Record Ring
      if (r < 0.76) {
        if (r < 0.34) return 'highlight';
        if (r < 0.52) return 'none';
        return r < 0.64 ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 8) {
      // Pushpin Announcement
      const cap = Math.abs(ny + 0.56) < 0.14 && Math.abs(nx) < 0.42;
      const neck = Math.abs(nx) < 0.24 && ny > -0.44 && ny < 0.02;
      const collar = Math.abs(ny - 0.08) < 0.14 && Math.abs(nx) < 0.5;
      const needle = ny >= 0.2 && ny < 0.76 && Math.abs(nx) < 0.08 * (1 - (ny - 0.2) * 0.8);
      if (collar) return 'highlight';
      if (cap || neck || needle) return neck ? 'inner' : 'outer';
      return 'none';
    }
    // sub === 9: Clock Schedule
    if (r < 0.76) {
      const hand1 = Math.abs(nx) < 0.065 && ny > -0.46 && ny <= 0.04;
      const hand2 = Math.abs(ny) < 0.065 && nx >= -0.02 && nx < 0.4;
      if (hand1 || hand2 || r < 0.12) return 'highlight';
      return r < 0.6 ? 'inner' : 'outer';
    }
    return 'none';
  }

  // ================= ORIGINAL 10 CATEGORIES =================
  if (cat === 'crowns') {
    if (sub === 0 || sub === 1 || sub === 4) {
      const spikes = sub === 1 ? 5 : sub === 4 ? 4 : 3;
      const w = sub === 1 ? 0.78 : 0.72;
      const inBase = Math.abs(nx) < w && ny > 0.24 && ny < (sub === 4 ? 0.62 : 0.56);
      const crownTop =
        Math.abs(nx) < w &&
        ny <= 0.24 &&
        ny > -0.46 + 0.36 * Math.abs(Math.sin(((nx + w) / (2 * w)) * Math.PI * spikes));
      if (inBase || crownTop || (sub === 4 && Math.hypot(nx, ny + 0.52) < 0.12)) {
        if (
          Math.hypot(nx, ny - 0.08) < 0.13 ||
          Math.hypot(Math.abs(nx) - 0.4, ny - 0.16) < 0.085 ||
          (sub === 4 && Math.hypot(nx, ny + 0.52) < 0.07)
        ) {
          return 'highlight';
        }
        return Math.abs(nx) < w * 0.78 && ny > 0.31 && ny < 0.48 ? 'inner' : 'outer';
      }
      return haloAt(0.86) || 'none';
    }
    if (sub === 2) {
      const inTop = ny >= -0.58 && ny < -0.1 && Math.abs(nx) < 0.46 + (ny + 0.58) * 0.65;
      const inBot = ny >= -0.1 && ny <= 0.72 && Math.abs(nx) < Math.max(0, (0.72 - ny) * 0.94);
      if (inTop || inBot) {
        if (Math.abs(nx) < 0.2 && ny > -0.4 && ny < 0.22) return 'highlight';
        if (Math.abs(ny + 0.1) < 0.05 || (mod % 2 === 1 && Math.abs(nx) < 0.04)) return 'highlight';
        return Math.abs(nx) < 0.42 && ny < 0.42 ? 'inner' : 'outer';
      }
      return haloAt(0.85) || 'none';
    }
    const orb = Math.hypot(rx, ry + 0.34) < 0.34;
    const shaft = Math.abs(rx) < 0.1 && ry > -0.05 && ry < 0.76;
    const cross = Math.abs(ry - 0.08) < 0.08 && Math.abs(rx) < 0.34;
    if (orb || shaft || cross) {
      if (Math.hypot(rx, ry + 0.34) < 0.14 || Math.abs(rx) < 0.045) return 'highlight';
      return Math.hypot(rx, ry + 0.34) < 0.25 ? 'inner' : 'outer';
    }
    return haloAt(0.86) || 'none';
  }

  if (cat === 'gaming') {
    if (sub === 0) {
      const leftGrip = Math.hypot((nx + 0.44) * 0.9, (ny - 0.18) * 0.72) < 0.34;
      const rightGrip = Math.hypot((nx - 0.44) * 0.9, (ny - 0.18) * 0.72) < 0.34;
      const bridge = Math.abs(nx) < 0.46 && ny > -0.32 && ny < 0.22;
      if (leftGrip || rightGrip || bridge) {
        const dpad =
          (Math.abs(nx + 0.36) < 0.06 && Math.abs(ny + 0.04) < 0.16) ||
          (Math.abs(nx + 0.36) < 0.16 && Math.abs(ny + 0.04) < 0.06);
        const btnA = Math.hypot(nx - 0.42, ny - 0.04) < 0.065;
        const btnB = Math.hypot(nx - 0.29, ny + 0.08) < 0.065;
        if (dpad || btnA || btnB) return 'highlight';
        return Math.abs(nx) < 0.35 && Math.abs(ny + 0.04) < 0.2 ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 1) {
      const b1 = distToSegment(nx, ny, -0.62, -0.62, 0.56, 0.56) < 0.11;
      const b2 = distToSegment(nx, ny, 0.62, -0.62, -0.56, 0.56) < 0.11;
      const hilt1 = distToSegment(nx, ny, -0.48, 0.22, -0.22, 0.48) < 0.075;
      const hilt2 = distToSegment(nx, ny, 0.48, 0.22, 0.22, 0.48) < 0.075;
      if (b1 || b2 || hilt1 || hilt2) {
        if (r < 0.18 || Math.abs(Math.abs(nx) - Math.abs(ny)) < 0.035) return 'highlight';
        return r < 0.5 ? 'inner' : 'outer';
      }
      return haloAt(0.84) || 'none';
    }
    if (sub === 2) {
      const cup = ny > -0.62 && ny < 0.14 && Math.abs(nx) < 0.48 - (ny + 0.62) * 0.28;
      const stem = Math.abs(nx) < 0.11 && ny >= 0.12 && ny < 0.5;
      const base = Math.abs(nx) < 0.38 && ny >= 0.48 && ny < 0.68;
      const handles =
        Math.abs(Math.hypot(Math.abs(nx) - 0.45, ny + 0.28) - 0.2) < 0.065 && ny < 0.05;
      if (cup || stem || base || handles) {
        if (Math.hypot(nx, ny + 0.28) < 0.14) return 'highlight';
        return cup ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 3) {
      if (r < 0.8) {
        if (r < 0.2) return 'highlight';
        if (r < 0.42) return 'inner';
        if (r < 0.6) return 'highlight';
        return 'outer';
      }
      return 'none';
    }
    const dice = Math.max(Math.abs(rx), Math.abs(ry)) < 0.68 && Math.abs(rx) + Math.abs(ry) < 1.16;
    if (dice) {
      const pipCount = (mod % 3) + 1;
      const centerPip = pipCount % 2 === 1 && Math.hypot(rx, ry) < 0.11;
      const cornerPips =
        pipCount >= 2 &&
        (Math.hypot(rx + 0.3, ry + 0.3) < 0.1 || Math.hypot(rx - 0.3, ry - 0.3) < 0.1);
      if (centerPip || cornerPips) return 'highlight';
      return Math.max(Math.abs(rx), Math.abs(ry)) < 0.5 ? 'inner' : 'outer';
    }
    return 'none';
  }

  if (cat === 'shields') {
    if (sub === 2) {
      const shackle =
        ny < -0.05 && Math.abs(Math.hypot(nx, ny + 0.26) - 0.33) < 0.1 && ny > -0.68;
      const body = Math.abs(nx) < 0.56 && ny >= -0.08 && ny < 0.68;
      if (shackle || body) {
        const keyhole = Math.hypot(nx, ny - 0.24) < 0.11 || (Math.abs(nx) < 0.06 && ny > 0.24 && ny < 0.46);
        if (keyhole) return 'highlight';
        return body && Math.abs(nx) < 0.4 && ny > 0.06 && ny < 0.54 ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 3) {
      const poly = Math.max(Math.abs(nx), Math.abs(nx) * 0.5 + Math.abs(ny) * 0.866);
      if (poly < 0.78) {
        if (poly < 0.24) return 'highlight';
        return poly < 0.56 ? 'inner' : 'outer';
      }
      return 'none';
    }
    const widthCurve = sub === 4 ? 0.74 - Math.max(0, ny) * 0.38 : 0.68 - Math.max(0, ny) * 0.46;
    const crest = Math.abs(nx) < widthCurve && ny > -0.68 && ny < 0.76;
    const wings = sub === 4 && Math.abs(nx) >= widthCurve * 0.88 && Math.abs(nx) < 0.88 && ny > -0.45 && ny < 0.15;
    if (!crest && !wings) return 'none';
    if (sub === 1) {
      return nx * ny < 0 && r < 0.52 ? 'highlight' : r < 0.52 ? 'inner' : 'outer';
    }
    if (Math.abs(nx) < widthCurve * 0.68 && ny > -0.48 && ny < 0.52) {
      return Math.abs(nx) < 0.12 || Math.abs(ny + 0.06) < 0.11 ? 'highlight' : 'inner';
    }
    return 'outer';
  }

  if (cat === 'stars') {
    if (sub === 3) {
      const inOuter = Math.hypot(nx + 0.08, ny) < 0.72;
      const cutInner = Math.hypot(nx - 0.24, ny + 0.14) < 0.56;
      const miniStar = Math.hypot(nx - 0.36, ny + 0.28) < 0.14;
      if (miniStar) return 'highlight';
      if (inOuter && !cutInner) {
        return Math.hypot(nx + 0.16, ny) < 0.54 ? 'inner' : 'outer';
      }
      return haloAt(0.84) || 'none';
    }
    if (sub === 1) {
      const star4 = Math.pow(Math.abs(rx), 0.55) + Math.pow(Math.abs(ry), 0.55) < 0.85;
      if (star4) {
        if (rr < 0.22) return 'highlight';
        return rr < 0.48 ? 'inner' : 'outer';
      }
      return 'none';
    }
    const spikes = sub === 2 ? 10 : sub === 4 ? 7 : 5;
    const sharpness = sub === 2 ? 0.25 : 0.38;
    const baseR = sub === 2 ? 0.48 : 0.42;
    const rot = -Math.PI / 2 + (mod % 3) * 0.18;
    const wave = baseR + sharpness * Math.abs(Math.cos(((angle - rot) * spikes) / 2));
    if (r < wave) {
      if (r < wave * (frameMode === 2 ? 0.42 : 0.32)) return 'highlight';
      return r < wave * 0.68 ? 'inner' : 'outer';
    }
    return 'none';
  }

  if (cat === 'arrows') {
    if (sub === 1) {
      const upper = ny >= -0.76 && ny <= 0.08 && nx > -0.24 - (ny + 0.76) * 0.3 && nx < 0.32 - (ny + 0.76) * 0.4;
      const lower = ny >= -0.08 && ny <= 0.76 && nx > -0.06 - (ny + 0.08) * 0.42 && nx < 0.48 - (ny + 0.08) * 0.55;
      if (upper || lower) {
        return Math.abs(nx - 0.02) < 0.1 ? 'highlight' : 'inner';
      }
      return haloAt(0.84) || 'none';
    }
    if (sub === 2) {
      const c1 = Math.abs(ny + 0.14 + Math.abs(nx) * 0.75) < 0.14 && Math.abs(nx) < 0.65;
      const c2 = Math.abs(ny - 0.32 + Math.abs(nx) * 0.75) < 0.14 && Math.abs(nx) < 0.65;
      if (c1 || c2) return c1 ? 'highlight' : 'inner';
      return 'none';
    }
    if (sub === 3) {
      const nose = ry < -0.1 && ry > -0.78 && Math.abs(rx) < (ry + 0.78) * 0.48;
      const body = ry >= -0.1 && ry < 0.48 && Math.abs(rx) < 0.32;
      const finL = ry > 0.18 && ry < 0.62 && rx < -0.24 && rx > -0.56 + (ry - 0.18) * 0.25;
      const finR = ry > 0.18 && ry < 0.62 && rx > 0.24 && rx < 0.56 - (ry - 0.18) * 0.25;
      if (nose || body || finL || finR) {
        if (Math.hypot(rx, ry + 0.12) < 0.14) return 'highlight';
        return body ? 'inner' : 'outer';
      }
      return 'none';
    }
    if (sub === 4) {
      const ring = Math.abs(r - 0.56) < 0.12 && !(nx > 0.2 && ny < -0.1);
      const tip = nx > 0.18 && ny < 0.02 && ny > -0.58 && Math.abs(nx - 0.45) < 0.26;
      if (ring || tip) return tip ? 'highlight' : 'inner';
      return 'none';
    }
    const dir = mod % 4;
    const ax = dir === 0 ? nx : dir === 1 ? -ny : dir === 2 ? -nx : ny;
    const ay = dir === 0 ? ny : dir === 1 ? nx : dir === 2 ? -ny : -nx;
    const head = ay < 0.14 && ay > -0.74 && Math.abs(ax) < (ay + 0.74) * 0.9;
    const shaft = ay >= 0.06 && ay < 0.72 && Math.abs(ax) < 0.24;
    if (head || shaft) {
      return Math.abs(ax) < 0.1 && ay < 0.4 && ay > -0.45 ? 'highlight' : head ? 'outer' : 'inner';
    }
    return 'none';
  }

  if (cat === 'hearts') {
    const x = nx * 1.15;
    const y = -ny * 1.15 - 0.1;
    const eq = Math.pow(x * x + y * y - 0.52, 3) - x * x * y * y * y;
    const inHeart = eq <= 0;

    if (sub === 2) {
      const wingL = nx < -0.4 && nx > -0.88 && ny > -0.45 && ny < 0.15 && Math.abs(ny + nx * 0.28) < 0.22;
      const wingR = nx > 0.4 && nx < 0.88 && ny > -0.45 && ny < 0.15 && Math.abs(ny - nx * 0.28) < 0.22;
      if (wingL || wingR) return 'outer';
    }
    if (sub === 4) {
      const halo = Math.abs(ny + 0.66) < 0.065 && Math.abs(nx) < 0.46;
      if (halo) return 'highlight';
    }
    if (!inHeart) return 'none';
    if (sub === 3 && Math.abs(ny + Math.sin(nx * 10) * 0.14) < 0.07) {
      return 'highlight';
    }
    if (sub === 1 && (Math.abs(nx) < 0.05 || Math.abs(ny + 0.08) < 0.05)) {
      return 'highlight';
    }
    if (nx < -0.15 && nx > -0.45 && ny < -0.1 && ny > -0.42) return 'highlight';
    return eq < -0.05 ? 'inner' : 'outer';
  }

  if (cat === 'badges') {
    if (sub === 1 || sub === 4) {
      const lobes = sub === 4 ? 12 : 8;
      const rim = 0.56 + 0.1 * Math.cos(angle * lobes);
      const inMedallion = Math.hypot(nx, ny + 0.14) < rim;
      const ribL = ny > 0.24 && ny < 0.78 && Math.abs(nx + 0.2) < 0.16;
      const ribR = ny > 0.24 && ny < 0.78 && Math.abs(nx - 0.2) < 0.16;
      if (inMedallion) {
        if (Math.hypot(nx, ny + 0.14) < 0.22) return 'highlight';
        return Math.hypot(nx, ny + 0.14) < 0.44 ? 'inner' : 'outer';
      }
      if (ribL || ribR) return 'outer';
      return 'none';
    }
    const sides = sub === 3 ? 6 : 8;
    const poly = 0.72 / Math.cos((angle % ((2 * Math.PI) / sides)) - Math.PI / sides);
    if (r < Math.min(0.84, Math.abs(poly))) {
      if (sub === 0) {
        const c1 = distToSegment(nx, ny, -0.34, 0.02, -0.08, 0.28) < 0.095;
        const c2 = distToSegment(nx, ny, -0.08, 0.28, 0.38, -0.26) < 0.095;
        if (c1 || c2) return 'highlight';
      } else if (sub === 2) {
        const bar = Math.abs(ny) < 0.16 && Math.abs(nx) < 0.48;
        if (bar) return 'highlight';
      } else if (r < 0.25) {
        return 'highlight';
      }
      return r < 0.55 ? 'inner' : 'outer';
    }
    return 'none';
  }

  if (cat === 'tech') {
    if (sub === 1) {
      const gearRim = 0.58 + 0.16 * (Math.cos(angle * 8) > 0.2 ? 1 : 0);
      if (r < gearRim && r > 0.22) {
        return r < 0.42 ? 'inner' : 'outer';
      }
      if (r <= 0.22 && r > 0.14) return 'highlight';
      return 'none';
    }
    if (sub === 2) {
      const dot = Math.hypot(nx, ny - 0.52) < 0.13;
      const w1 = ny < 0.42 && Math.abs(Math.hypot(nx, ny - 0.52) - 0.42) < 0.085 && Math.abs(nx) < (0.52 - ny) * 1.1;
      const w2 = ny < 0.22 && Math.abs(Math.hypot(nx, ny - 0.52) - 0.72) < 0.085 && Math.abs(nx) < (0.52 - ny) * 1.1;
      const w3 = ny < 0.02 && Math.abs(Math.hypot(nx, ny - 0.52) - 1.02) < 0.085 && Math.abs(nx) < (0.52 - ny) * 1.1;
      if (dot) return 'highlight';
      if (w1 || w2 || w3) return w2 ? 'inner' : 'outer';
      return 'none';
    }
    if (sub === 3) {
      const leftB =
        distToSegment(nx, ny, -0.28, -0.38, -0.68, 0) < 0.095 ||
        distToSegment(nx, ny, -0.68, 0, -0.28, 0.38) < 0.095;
      const rightB =
        distToSegment(nx, ny, 0.28, -0.38, 0.68, 0) < 0.095 ||
        distToSegment(nx, ny, 0.68, 0, 0.28, 0.38) < 0.095;
      const slash = distToSegment(nx, ny, 0.14, -0.46, -0.14, 0.46) < 0.085;
      if (slash) return 'highlight';
      if (leftB || rightB) return 'inner';
      return 'none';
    }
    if (sub === 4) {
      const head = Math.abs(nx) < 0.68 && ny > -0.42 && ny < 0.62;
      const ant = Math.abs(nx) < 0.06 && ny <= -0.42 && ny > -0.74;
      const antTip = Math.hypot(nx, ny + 0.74) < 0.11;
      if (antTip) return 'highlight';
      if (head || ant) {
        const eyeL = Math.hypot(nx + 0.28, ny - 0.02) < 0.13;
        const eyeR = Math.hypot(nx - 0.28, ny - 0.02) < 0.13;
        if (eyeL || eyeR) return 'highlight';
        return Math.abs(nx) < 0.52 && ny > -0.24 && ny < 0.32 ? 'inner' : 'outer';
      }
      return 'none';
    }
    const core = Math.max(Math.abs(nx), Math.abs(ny)) < 0.56;
    const pins =
      (Math.abs(nx) >= 0.56 && Math.abs(nx) < 0.78 && (Math.abs(ny) < 0.1 || Math.abs(Math.abs(ny) - 0.34) < 0.08)) ||
      (Math.abs(ny) >= 0.56 && Math.abs(ny) < 0.78 && (Math.abs(nx) < 0.1 || Math.abs(Math.abs(nx) - 0.34) < 0.08));
    if (core || pins) {
      if (r < 0.22) return 'highlight';
      return core && r < 0.42 ? 'inner' : 'outer';
    }
    return 'none';
  }

  if (cat === 'music') {
    if (sub === 0) {
      const head1 = Math.hypot(nx + 0.32, ny - 0.42) < 0.22;
      const head2 = Math.hypot(nx - 0.28, ny - 0.32) < 0.22;
      const stem1 = Math.abs(nx + 0.15) < 0.065 && ny > -0.52 && ny < 0.42;
      const stem2 = Math.abs(nx - 0.45) < 0.065 && ny > -0.62 && ny < 0.32;
      const bar = nx >= -0.21 && nx <= 0.51 && Math.abs(ny + 0.52 - (nx + 0.15) * -0.15) < 0.11;
      if (head1 || head2 || stem1 || stem2 || bar) {
        return head1 || head2 ? 'highlight' : 'inner';
      }
      return 'none';
    }
    if (sub === 1) {
      const arch = ny < 0.15 && Math.abs(Math.hypot(nx, ny - 0.05) - 0.62) < 0.1;
      const cupL = Math.abs(nx + 0.56) < 0.18 && ny > 0.02 && ny < 0.56;
      const cupR = Math.abs(nx - 0.56) < 0.18 && ny > 0.02 && ny < 0.56;
      if (cupL || cupR) {
        return Math.abs(nx) > 0.58 ? 'highlight' : 'inner';
      }
      if (arch) return 'outer';
      return 'none';
    }
    if (sub === 2) {
      const bars = [-0.52, -0.26, 0, 0.26, 0.52];
      const heights = [0.32, 0.62, 0.78, 0.48, 0.38];
      for (let i = 0; i < bars.length; i++) {
        const h = heights[(i + mod) % heights.length];
        if (Math.abs(nx - bars[i]) < 0.095 && Math.abs(ny) < h) {
          return Math.abs(ny) > h * 0.7 ? 'highlight' : 'inner';
        }
      }
      return 'none';
    }
    if (sub === 3) {
      if (r < 0.78) {
        if (r < 0.09) return 'none';
        if (r < 0.28) return 'highlight';
        if (Math.abs(r - 0.48) < 0.035 || Math.abs(r - 0.64) < 0.035) return 'inner';
        return 'outer';
      }
      return 'none';
    }
    const cone = nx > -0.66 && nx < 0.12 && Math.abs(ny) < (nx < -0.25 ? 0.26 : 0.26 + (nx + 0.25) * 1.05);
    const wave1 = nx > 0.18 && Math.abs(Math.hypot(nx - 0.05, ny) - 0.34) < 0.075;
    const wave2 = nx > 0.28 && Math.abs(Math.hypot(nx - 0.05, ny) - 0.56) < 0.075;
    if (wave1 || wave2) return 'highlight';
    if (cone) return nx < -0.25 ? 'outer' : 'inner';
    return 'none';
  }

  // cat === 'nature'
  if (sub === 0) {
    const inFlame =
      ny > -0.78 &&
      ny < 0.76 &&
      Math.abs(nx + Math.sin(ny * 3.5) * 0.12) < (0.76 - ny) * 0.56 * (ny > 0.25 ? 1 - (ny - 0.25) * 1.15 : 1);
    if (inFlame) {
      if (ny > 0.05 && ny < 0.55 && Math.abs(nx) < 0.22) return 'highlight';
      return ny > -0.25 && Math.abs(nx) < 0.38 ? 'inner' : 'outer';
    }
    return 'none';
  }
  if (sub === 1) {
    const drop =
      ny >= -0.72 &&
      ny < 0.74 &&
      (ny < 0.18
        ? Math.abs(nx) < (ny + 0.72) * 0.62
        : Math.hypot(nx, (ny - 0.18) * 1.0) < 0.56);
    if (drop) {
      if (Math.hypot(nx + 0.18, ny - 0.2) < 0.12) return 'highlight';
      return Math.hypot(nx, ny - 0.16) < 0.38 ? 'inner' : 'outer';
    }
    return 'none';
  }
  if (sub === 2) {
    const a1 = Math.abs(nx) < 0.075 && Math.abs(ny) < 0.76;
    const a2 = Math.abs(nx * 0.5 + ny * 0.866) < 0.075 && r < 0.76;
    const a3 = Math.abs(nx * 0.5 - ny * 0.866) < 0.075 && r < 0.76;
    if (a1 || a2 || a3) {
      return r < 0.24 ? 'highlight' : 'inner';
    }
    return 'none';
  }
  if (sub === 3) {
    const inLeaf =
      Math.hypot(rx * 1.25, ry * 0.85) < 0.68 &&
      Math.abs(rx) < 0.72 - Math.abs(ry) * 0.65;
    if (inLeaf) {
      if (Math.abs(rx) < 0.055 && ry > -0.55 && ry < 0.65) return 'highlight';
      return Math.abs(rx) < 0.35 ? 'inner' : 'outer';
    }
    return 'none';
  }
  const c1 = Math.hypot(nx + 0.34, ny - 0.14) < 0.32;
  const c2 = Math.hypot(nx - 0.34, ny - 0.18) < 0.28;
  const c3 = Math.hypot(nx, ny + 0.1) < 0.38;
  const cBase = Math.abs(nx) < 0.42 && ny > 0 && ny < 0.46;
  if (c1 || c2 || c3 || cBase) {
    if (Math.hypot(nx, ny + 0.1) < 0.18) return 'highlight';
    return ny > 0.18 ? 'outer' : 'inner';
  }
  return 'none';
}

export function renderEmojiPngBuffer(
  design: EmojiDesignSpec,
  colorHex = '#336795',
  sizePx = 96
): Buffer {
  const size = Math.max(32, Math.min(256, Math.round(sizePx)));
  const [cr, cg, cb] = parseHexRgb(colorHex);
  const rgba = new Uint8Array(size * size * 4);
  const variant = design.shapeSeed;

  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      const part = insideShape(design.category, variant, nx, ny);
      const idx = (y * size + x) * 4;
      if (part === 'none') {
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 0;
      } else if (part === 'highlight') {
        rgba[idx] = clampByte(cr + (255 - cr) * 0.74);
        rgba[idx + 1] = clampByte(cg + (255 - cg) * 0.74);
        rgba[idx + 2] = clampByte(cb + (255 - cb) * 0.74);
        rgba[idx + 3] = 255;
      } else if (part === 'inner') {
        rgba[idx] = clampByte(cr * 1.15);
        rgba[idx + 1] = clampByte(cg * 1.15);
        rgba[idx + 2] = clampByte(cb * 1.15);
        rgba[idx + 3] = 255;
      } else {
        rgba[idx] = clampByte(cr * 0.82);
        rgba[idx + 1] = clampByte(cg * 0.82);
        rgba[idx + 2] = clampByte(cb * 0.82);
        rgba[idx + 3] = 255;
      }
    }
  }

  return encodeRgbaToPng(size, size, rgba);
}

// Zero-dependency standard PKZIP (STORE method = 0) archive generator
export function buildZipArchive(entries: Array<{ filename: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.filename, 'utf8');
    const crc = crc32(entry.data);
    const size = entry.data.length;

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32BE(0x504b0304, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(0x0800, 6);
    lfh.writeUInt16LE(0, 8);
    lfh.writeUInt16LE(dosTime, 10);
    lfh.writeUInt16LE(dosDate, 12);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(size, 18);
    lfh.writeUInt32LE(size, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);

    localParts.push(lfh, nameBuf, entry.data);

    const cdh = Buffer.alloc(46);
    cdh.writeUInt32BE(0x504b0102, 0);
    cdh.writeUInt16LE(20, 4);
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(0x0800, 8);
    cdh.writeUInt16LE(0, 10);
    cdh.writeUInt16LE(dosTime, 12);
    cdh.writeUInt16LE(dosDate, 14);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(size, 20);
    cdh.writeUInt32LE(size, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);
    cdh.writeUInt16LE(0, 32);
    cdh.writeUInt16LE(0, 34);
    cdh.writeUInt16LE(0, 36);
    cdh.writeUInt32LE(0, 38);
    cdh.writeUInt32LE(offset, 42);

    centralParts.push(cdh, nameBuf);
    offset += 30 + nameBuf.length + size;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32BE(0x504b0506, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

export function buildEmojiZipBuffer(params: {
  emojiIds: string[];
  colorHex: string;
  sizePx: number;
}): { zip: Buffer; count: number } {
  const mapById = new Map(EMOJI_PACK_CATALOG.map((item) => [item.id, item]));
  const picked: EmojiDesignSpec[] = [];
  const seenIds = new Set<string>();

  for (const id of params.emojiIds) {
    if (seenIds.has(id)) continue;
    const found = mapById.get(id);
    if (found) {
      seenIds.add(id);
      picked.push(found);
      if (picked.length >= EMOJI_PACK_CATALOG.length) break;
    }
  }

  const targets = picked.length > 0 ? picked : EMOJI_PACK_CATALOG;
  const usedNames = new Map<string, number>();
  const entries: Array<{ filename: string; data: Buffer }> = [];

  for (const item of targets) {
    const base = item.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const prevCount = usedNames.get(base) ?? 0;
    usedNames.set(base, prevCount + 1);
    const uniqueName = prevCount === 0 ? base : `${base}_${prevCount + 1}`;
    const filename = `${item.category}/${uniqueName}.png`;
    const data = renderEmojiPngBuffer(item, params.colorHex, params.sizePx);
    entries.push({ filename, data });
  }

  return { zip: buildZipArchive(entries), count: entries.length };
}
