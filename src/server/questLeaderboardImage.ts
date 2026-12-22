import { Resvg } from '@resvg/resvg-js';

export interface QuestLeaderboardEntry {
  rank: number;
  username: string;
  count: number;
  avatarUrl?: string;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncateLabel(raw: string, maxLen: number): string {
  const clean = (raw || '').trim();
  if (!clean) return '—';
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

async function fetchImageDataUri(url?: string): Promise<string | null> {
  if (!url || !/^https:\/\/cdn\.discordapp\.com\//i.test(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1800) });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || 'image/png';
    if (!ct.startsWith('image/')) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 512 * 1024) return null;
    return `data:${ct.split(';')[0]};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

function renderAvatarCircle(opts: {
  cx: number;
  cy: number;
  r: number;
  clipId: string;
  label: string;
  dataUri?: string | null;
  fill: string;
  stroke: string;
  strokeWidth?: number;
}): string {
  const sw = opts.strokeWidth ?? 3;
  const initial = escapeXml((opts.label || '?').replace(/^@/, '').slice(0, 1).toUpperCase() || '?');
  if (opts.dataUri) {
    return `
      <defs><clipPath id="${opts.clipId}"><circle cx="${opts.cx}" cy="${opts.cy}" r="${opts.r}"/></clipPath></defs>
      <circle cx="${opts.cx}" cy="${opts.cy}" r="${opts.r + sw * 0.6}" fill="${opts.stroke}" />
      <image href="${opts.dataUri}" x="${opts.cx - opts.r}" y="${opts.cy - opts.r}" width="${opts.r * 2}" height="${opts.r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${opts.clipId})" />
    `;
  }
  return `
    <circle cx="${opts.cx}" cy="${opts.cy}" r="${opts.r}" fill="${opts.fill}" stroke="${opts.stroke}" stroke-width="${sw}" />
    <text x="${opts.cx}" y="${opts.cy + opts.r * 0.34}" text-anchor="middle" fill="#e2e8f0" font-family="DejaVu Sans, Arial, sans-serif" font-size="${Math.round(opts.r * 0.72)}" font-weight="700">${initial}</text>
  `;
}

export async function renderQuestTop10Png(
  entries: QuestLeaderboardEntry[],
  brandSubtitle = 'AEGIS — Quest completers'
): Promise<Buffer> {
  const top10 = entries.slice(0, 10);
  const avatarMap = new Map<number, string | null>();
  await Promise.all(
    top10.map(async (item, idx) => {
      if (item.avatarUrl) {
        avatarMap.set(idx, await fetchImageDataUri(item.avatarUrl));
      }
    })
  );

  const first = top10[0] || null;
  const second = top10[1] || null;
  const third = top10[2] || null;
  const rest = Array.from({ length: 7 }, (_, i) => top10[i + 3] || null);
  const maxScore = Math.max(1, ...top10.map((e) => e.count || 0));

  const podiumCards = [
    // #2 Left
    {
      entry: second,
      idx: 1,
      x: 34,
      y: 126,
      w: 146,
      h: 224,
      rankNum: 2,
      ringColor: '#60a5fa',
      cardBg: '#121c30',
      border: '#2d456b',
      scoreColor: '#e2e8f0',
      avatarR: 30,
      crown: false,
    },
    // #1 Center
    {
      entry: first,
      idx: 0,
      x: 192,
      y: 96,
      w: 164,
      h: 254,
      rankNum: 1,
      ringColor: '#f5b942',
      cardBg: '#1b2029',
      border: '#a17c2f',
      scoreColor: '#fbbf24',
      avatarR: 38,
      crown: true,
    },
    // #3 Right
    {
      entry: third,
      idx: 2,
      x: 368,
      y: 138,
      w: 146,
      h: 212,
      rankNum: 3,
      ringColor: '#f59e0b',
      cardBg: '#141926',
      border: '#3b3746',
      scoreColor: '#f8fafc',
      avatarR: 28,
      crown: false,
    },
  ];

  const podiumSvg = podiumCards
    .map((p) => {
      const cx = p.x + p.w / 2;
      const avatarY = p.y + (p.crown ? 68 : 62);
      const badgeY = avatarY + p.avatarR - 2;
      const name = p.entry ? truncateLabel(p.entry.username, 14) : 'No one';
      const score = p.entry ? String(p.entry.count) : '0';
      const dataUri = p.entry ? avatarMap.get(p.idx) || null : null;
      return `
        <g>
          <rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="18" fill="${p.cardBg}" stroke="${p.border}" stroke-width="${p.crown ? 2.5 : 1.5}" />
          ${
            p.crown
              ? `<path d="M${cx - 13} ${p.y + 22} L${cx - 9} ${p.y + 11} L${cx} ${p.y + 18} L${cx + 9} ${p.y + 11} L${cx + 13} ${p.y + 22} Z" fill="#fbbf24" />`
              : ''
          }
          ${renderAvatarCircle({
            cx,
            cy: avatarY,
            r: p.avatarR,
            clipId: `av_podium_${p.rankNum}`,
            label: p.entry ? p.entry.username : '—',
            dataUri,
            fill: '#1e293b',
            stroke: p.ringColor,
            strokeWidth: 3.5,
          })}
          <circle cx="${cx}" cy="${badgeY}" r="11" fill="#0f172a" stroke="${p.ringColor}" stroke-width="1.5" />
          <text x="${cx}" y="${badgeY + 4}" text-anchor="middle" fill="#f8fafc" font-family="DejaVu Sans, Arial, sans-serif" font-size="11" font-weight="800">${p.rankNum}</text>
          <text x="${cx}" y="${avatarY + p.avatarR + 30}" text-anchor="middle" fill="${p.entry ? '#f1f5f9' : '#64748b'}" font-family="DejaVu Sans, Arial, sans-serif" font-size="13" font-weight="700">${escapeXml(name)}</text>
          <text x="${cx}" y="${avatarY + p.avatarR + 62}" text-anchor="middle" fill="${p.entry ? p.scoreColor : '#475569'}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${p.crown ? 28 : 24}" font-weight="800">${score}</text>
          <text x="${cx}" y="${p.y + p.h - 16}" text-anchor="middle" fill="#334155" font-family="DejaVu Sans, Arial, sans-serif" font-size="42" font-weight="900" opacity="0.28">${p.rankNum}</text>
        </g>
      `;
    })
    .join('\n');

  const rowsSvg = rest
    .map((entry, i) => {
      const rank = i + 4;
      const ry = 94 + i * 38;
      const rx = 540;
      const rw = 424;
      const barMaxW = 190;
      const barW = entry ? Math.max(12, Math.round((entry.count / maxScore) * barMaxW)) : 0;
      const name = entry ? truncateLabel(entry.username, 20) : 'Empty slot';
      const score = entry ? String(entry.count) : '0';
      const dataUri = entry ? avatarMap.get(i + 3) || null : null;
      return `
        <g>
          <rect x="${rx}" y="${ry}" width="${rw}" height="32" rx="9" fill="#101827" stroke="#1e2d45" stroke-width="1" />
          <text x="${rx + 18}" y="${ry + 20}" text-anchor="middle" fill="#64748b" font-family="DejaVu Sans, Arial, sans-serif" font-size="12" font-weight="700">${rank}</text>
          ${renderAvatarCircle({
            cx: rx + 44,
            cy: ry + 16,
            r: 10,
            clipId: `av_row_${rank}`,
            label: entry ? entry.username : '-',
            dataUri,
            fill: '#1e293b',
            stroke: entry ? '#3b82f6' : '#334155',
            strokeWidth: 1.5,
          })}
          <text x="${rx + 64}" y="${ry + 14}" fill="${entry ? '#e2e8f0' : '#475569'}" font-family="DejaVu Sans, Arial, sans-serif" font-size="11.5" font-weight="700">${escapeXml(name)}</text>
          <rect x="${rx + 64}" y="${ry + 21}" width="${barMaxW}" height="4" rx="2" fill="#1e293b" />
          ${barW > 0 ? `<rect x="${rx + 64}" y="${ry + 21}" width="${barW}" height="4" rx="2" fill="#3b82f6" />` : ''}
          <text x="${rx + rw - 16}" y="${ry + 21}" text-anchor="end" fill="${entry ? '#f8fafc' : '#475569'}" font-family="DejaVu Sans, Arial, sans-serif" font-size="13" font-weight="800">${score}</text>
        </g>
      `;
    })
    .join('\n');

  const emptyWatermark =
    top10.length === 0
      ? `<text x="274" y="382" text-anchor="middle" fill="#64748b" font-family="DejaVu Sans, Arial, sans-serif" font-size="12" font-weight="700">No users completed quests yet</text>`
      : '';

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="400" viewBox="0 0 1000 400">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b1220" />
      <stop offset="55%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#0a1020" />
    </linearGradient>
    <linearGradient id="topLine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.9" />
      <stop offset="50%" stop-color="#3b82f6" stop-opacity="0.2" />
      <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.9" />
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="1000" height="400" rx="22" fill="url(#bgGrad)" />
  <rect x="1" y="1" width="998" height="398" rx="21" fill="none" stroke="#1e3a5f" stroke-width="2" />
  <rect x="26" y="0" width="948" height="2" fill="url(#topLine)" />

  <text x="34" y="44" fill="#f8fafc" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="800" letter-spacing="0.5">TOP 10 USERS</text>
  <text x="34" y="65" fill="#64748b" font-family="DejaVu Sans, Arial, sans-serif" font-size="11.5" font-weight="600">${escapeXml(brandSubtitle)}</text>

  <rect x="814" y="25" width="150" height="28" rx="14" fill="#0f1e36" stroke="#2563eb" stroke-opacity="0.55" stroke-width="1" />
  <circle cx="831" cy="39" r="3.5" fill="#38bdf8" />
  <text x="842" y="43" fill="#bae6fd" font-family="DejaVu Sans, Arial, sans-serif" font-size="11.5" font-weight="700">Quests completed</text>

  ${podiumSvg}
  ${rowsSvg}
  ${emptyWatermark}
</svg>`;

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1000 },
    background: '#0b1220',
  });
  return Buffer.from(resvg.render().asPng());
}
