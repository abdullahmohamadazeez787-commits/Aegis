/**
 * Clean vector SVG renderer for 46+ Discord package icons/emblems + seasonal ornaments.
 * Zero watermarks, crisp at any resolution.
 */

export function renderEmblemVectorSvg(
  iconId: string,
  slot: 1 | 2,
  cx: number,
  cy: number,
  color: string,
  accent: string
): string {
  // Handle legacy composite sets gracefully
  if (iconId === 'tech') {
    return renderSingleEmblem(slot === 1 ? 'server' : 'system', cx, cy, color, accent);
  }
  if (iconId === 'store') {
    return renderSingleEmblem(slot === 1 ? 'ticket' : 'layers', cx, cy, color, accent);
  }
  if (iconId === 'gaming') {
    return renderSingleEmblem(slot === 1 ? 'crown' : 'headphones', cx, cy, color, accent);
  }
  if (iconId === 'community') {
    return renderSingleEmblem(slot === 1 ? 'community' : 'headphones', cx, cy, color, accent);
  }

  // Pair primary icon with a complementary secondary badge for slot 2
  const companionMap: Record<string, string> = {
    bot: 'terminal',
    system: 'cpu',
    bank: 'wallet',
    wallet: 'bank',
    shield: 'lock',
    lock: 'key',
    key: 'shield',
    crown: 'diamond',
    diamond: 'sparkles',
    sword: 'shield',
    fire: 'bolt',
    bolt: 'sparkles',
    music: 'headphones',
    headphones: 'mic',
    mic: 'radio',
    radio: 'music',
    film: 'star',
    gamepad: 'trophy',
    ticket: 'megaphone',
    gift: 'star',
    star: 'sparkles',
    heart: 'sparkles',
    snowflake: 'tree',
    tree: 'bell',
    bell: 'snowflake',
    trophy: 'crown',
    rocket: 'bolt',
    globe: 'compass',
    code: 'terminal',
    terminal: 'code',
    database: 'server',
    cart: 'gift',
    glasses: 'eye',
    eye: 'shield',
    dragon: 'fire',
    phoenix: 'fire',
    compass: 'globe',
    megaphone: 'bell',
    layers: 'server',
    sparkles: 'star',
    server: 'database',
    cpu: 'bolt',
  };

  const resolvedId = slot === 1 ? iconId : companionMap[iconId] || 'sparkles';
  return renderSingleEmblem(resolvedId, cx, cy, color, accent);
}

function renderSingleEmblem(
  id: string,
  cx: number,
  cy: number,
  color: string,
  accent: string
): string {
  switch (id) {
    case 'bot':
      return `
        <line x1="${cx}" y1="${cy - 40}" x2="${cx}" y2="${cy - 26}" stroke="#ffffff" stroke-width="5" stroke-linecap="round" />
        <circle cx="${cx}" cy="${cy - 42}" r="5.5" fill="${accent}" stroke="#ffffff" stroke-width="2" />
        <rect x="${cx - 34}" y="${cy - 26}" width="68" height="48" rx="14" fill="${accent}" fill-opacity="0.92" stroke="#ffffff" stroke-width="2.5" />
        <circle cx="${cx - 14}" cy="${cy - 4}" r="7.5" fill="#ffffff" />
        <circle cx="${cx + 14}" cy="${cy - 4}" r="7.5" fill="#ffffff" />
        <circle cx="${cx - 14}" cy="${cy - 4}" r="3.5" fill="${color}" />
        <circle cx="${cx + 14}" cy="${cy - 4}" r="3.5" fill="${color}" />
        <rect x="${cx - 14}" y="${cy + 10}" width="28" height="5" rx="2.5" fill="#ffffff" opacity="0.9" />
      `;
    case 'system':
      return `
        <path d="M ${cx} ${cy - 34} A 34 34 0 1 0 ${cx} ${cy + 34}" fill="none" stroke="${accent}" stroke-width="11" stroke-dasharray="14 8" />
        <circle cx="${cx}" cy="${cy}" r="18" fill="none" stroke="#ffffff" stroke-width="5.5" />
        <line x1="${cx + 6}" y1="${cy}" x2="${cx + 38}" y2="${cy}" stroke="${accent}" stroke-width="5" stroke-linecap="round" />
        <line x1="${cx + 14}" y1="${cy - 16}" x2="${cx + 34}" y2="${cy - 16}" stroke="#ffffff" stroke-width="4" stroke-linecap="round" />
        <line x1="${cx + 14}" y1="${cy + 16}" x2="${cx + 34}" y2="${cy + 16}" stroke="#ffffff" stroke-width="4" stroke-linecap="round" />
        <circle cx="${cx + 38}" cy="${cy}" r="4.5" fill="#ffffff" />
      `;
    case 'bank':
      return `
        <polygon points="${cx},${cy - 38} ${cx - 40},${cy - 16} ${cx + 40},${cy - 16}" fill="${accent}" stroke="#ffffff" stroke-width="2" />
        <circle cx="${cx}" cy="${cy - 25}" r="4.5" fill="#ffffff" />
        <rect x="${cx - 35}" y="${cy - 13}" width="70" height="7" rx="3" fill="#ffffff" opacity="0.9" />
        <rect x="${cx - 28}" y="${cy - 2}" width="10" height="27" rx="2" fill="${accent}" />
        <rect x="${cx - 5}" y="${cy - 2}" width="10" height="27" rx="2" fill="${accent}" />
        <rect x="${cx + 18}" y="${cy - 2}" width="10" height="27" rx="2" fill="${accent}" />
        <rect x="${cx - 38}" y="${cy + 27}" width="76" height="9" rx="3" fill="#ffffff" opacity="0.92" />
      `;
    case 'wallet':
      return `
        <rect x="${cx - 36}" y="${cy - 24}" width="72" height="50" rx="11" fill="${accent}" fill-opacity="0.9" stroke="#ffffff" stroke-width="3" />
        <path d="M ${cx - 28} ${cy - 24} L ${cx + 18} ${cy - 34} L ${cx + 26} ${cy - 24}" fill="none" stroke="#ffffff" stroke-width="4" stroke-linejoin="round" />
        <rect x="${cx + 10}" y="${cy - 6}" width="30" height="16" rx="6" fill="#ffffff" />
        <circle cx="${cx + 20}" cy="${cy + 2}" r="3.5" fill="${color}" />
      `;
    case 'shield':
      return `
        <path d="M ${cx} ${cy - 38} L ${cx + 32} ${cy - 24} V ${cy + 2} C ${cx + 32} ${cy + 22}, ${cx + 14} ${cy + 34}, ${cx} ${cy + 40} C ${cx - 14} ${cy + 34}, ${cx - 32} ${cy + 22}, ${cx - 32} ${cy + 2} V ${cy - 24} Z" fill="${accent}" fill-opacity="0.9" stroke="#ffffff" stroke-width="3" />
        <path d="M ${cx - 12} ${cy + 2} L ${cx - 3} ${cy + 12} L ${cx + 15} ${cy - 9}" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" />
      `;
    case 'lock':
      return `
        <path d="M ${cx - 18} ${cy - 8} V ${cy - 22} A 18 18 0 0 1 ${cx + 18} ${cy - 22} V ${cy - 8}" fill="none" stroke="#ffffff" stroke-width="6.5" stroke-linecap="round" />
        <rect x="${cx - 28}" y="${cy - 8}" width="56" height="40" rx="10" fill="${accent}" stroke="#ffffff" stroke-width="2.5" />
        <circle cx="${cx}" cy="${cy + 10}" r="6" fill="#ffffff" />
        <rect x="${cx - 2.5}" y="${cy + 13}" width="5" height="10" rx="2.5" fill="#ffffff" />
      `;
    case 'key':
      return `
        <circle cx="${cx - 16}" cy="${cy}" r="16" fill="none" stroke="#ffffff" stroke-width="6.5" />
        <circle cx="${cx - 16}" cy="${cy}" r="5" fill="${accent}" />
        <line x1="${cx}" y1="${cy}" x2="${cx + 36}" y2="${cy}" stroke="${accent}" stroke-width="7" stroke-linecap="round" />
        <line x1="${cx + 22}" y1="${cy}" x2="${cx + 22}" y2="${cy + 14}" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round" />
        <line x1="${cx + 33}" y1="${cy}" x2="${cx + 33}" y2="${cy + 11}" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round" />
      `;
    case 'crown':
      return `
        <polygon points="${cx - 34},${cy + 20} ${cx - 38},${cy - 14} ${cx - 16},${cy + 2} ${cx},${cy - 28} ${cx + 16},${cy + 2} ${cx + 38},${cy - 14} ${cx + 34},${cy + 20}" fill="${accent}" fill-opacity="0.92" stroke="#ffffff" stroke-width="3" stroke-linejoin="round" />
        <rect x="${cx - 34}" y="${cy + 24}" width="68" height="9" rx="4" fill="#ffffff" />
      `;
    case 'diamond':
      return `
        <polygon points="${cx - 22},${cy - 28} ${cx + 22},${cy - 28} ${cx + 38},${cy - 6} ${cx},${cy + 36} ${cx - 38},${cy - 6}" fill="${accent}" fill-opacity="0.9" stroke="#ffffff" stroke-width="3" stroke-linejoin="round" />
        <line x1="${cx - 38}" y1="${cy - 6}" x2="${cx + 38}" y2="${cy - 6}" stroke="#ffffff" stroke-width="2.5" />
        <polygon points="${cx - 14},${cy - 6} ${cx},${cy - 28} ${cx + 14},${cy - 6} ${cx},${cy + 36}" fill="#ffffff" opacity="0.22" />
      `;
    case 'sword':
      return `
        <line x1="${cx - 28}" y1="${cy + 28}" x2="${cx + 28}" y2="${cy - 28}" stroke="#ffffff" stroke-width="8" stroke-linecap="round" />
        <line x1="${cx + 28}" y1="${cy + 28}" x2="${cx - 28}" y2="${cy - 28}" stroke="${accent}" stroke-width="8" stroke-linecap="round" />
        <line x1="${cx - 30}" y1="${cy + 12}" x2="${cx - 12}" y2="${cy + 30}" stroke="${accent}" stroke-width="6" stroke-linecap="round" />
        <line x1="${cx + 30}" y1="${cy + 12}" x2="${cx + 12}" y2="${cy + 30}" stroke="#ffffff" stroke-width="6" stroke-linecap="round" />
      `;
    case 'fire':
      return `
        <path d="M ${cx + 4} ${cy - 38} C ${cx + 18} ${cy - 18}, ${cx + 30} ${cy - 4}, ${cx + 24} ${cy + 16} C ${cx + 19} ${cy + 32}, ${cx + 4} ${cy + 38}, ${cx - 6} ${cy + 36} C ${cx - 26} ${cy + 32}, ${cx - 30} ${cy + 8}, ${cx - 16} ${cy - 10} C ${cx - 10} ${cy - 18}, ${cx - 4} ${cy - 26}, ${cx + 4} ${cy - 38} Z" fill="${accent}" stroke="#ffffff" stroke-width="2.5" />
        <path d="M ${cx} ${cy - 8} C ${cx + 10} ${cy + 4}, ${cx + 12} ${cy + 22}, ${cx} ${cy + 28} C ${cx - 10} ${cy + 24}, ${cx - 12} ${cy + 10}, ${cx} ${cy - 8} Z" fill="#ffffff" opacity="0.9" />
      `;
    case 'bolt':
      return `
        <polygon points="${cx + 6},${cy - 38} ${cx - 24},${cy + 4} ${cx - 2},${cy + 4} ${cx - 10},${cy + 38} ${cx + 24},${cy - 4} ${cx + 2},${cy - 4}" fill="${accent}" stroke="#ffffff" stroke-width="3" stroke-linejoin="round" />
      `;
    case 'music':
      return `
        <path d="M ${cx - 8} ${cy + 18} V ${cy - 24} L ${cx + 26} ${cy - 32} V ${cy + 10}" fill="none" stroke="#ffffff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="${cx - 16}" cy="${cy + 20}" r="11" fill="${accent}" stroke="#ffffff" stroke-width="2.5" />
        <circle cx="${cx + 18}" cy="${cy + 12}" r="11" fill="${accent}" stroke="#ffffff" stroke-width="2.5" />
      `;
    case 'film':
      return `
        <rect x="${cx - 36}" y="${cy - 26}" width="72" height="52" rx="8" fill="${accent}" fill-opacity="0.9" stroke="#ffffff" stroke-width="3" />
        <line x1="${cx - 36}" y1="${cy - 8}" x2="${cx + 36}" y2="${cy - 8}" stroke="#ffffff" stroke-width="3" />
        <polygon points="${cx - 8},${cy + 2} ${cx + 14},${cy + 14} ${cx - 8},${cy + 24}" fill="#ffffff" />
      `;
    case 'gamepad':
      return `
        <rect x="${cx - 38}" y="${cy - 18}" width="76" height="38" rx="18" fill="${accent}" fill-opacity="0.92" stroke="#ffffff" stroke-width="3" />
        <line x1="${cx - 18}" y1="${cy - 7}" x2="${cx - 18}" y2="${cy + 9}" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" />
        <line x1="${cx - 26}" y1="${cy + 1}" x2="${cx - 10}" y2="${cy + 1}" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" />
        <circle cx="${cx + 16}" cy="${cy - 4}" r="4.2" fill="#ffffff" />
        <circle cx="${cx + 25}" cy="${cy + 4}" r="4.2" fill="#ffffff" />
      `;
    case 'ticket':
      return `
        <rect x="${cx - 38}" y="${cy - 22}" width="76" height="44" rx="9" fill="none" stroke="#ffffff" stroke-width="5.5" />
        <line x1="${cx - 12}" y1="${cy - 20}" x2="${cx - 12}" y2="${cy + 20}" stroke="${accent}" stroke-width="4.5" stroke-dasharray="6 5" />
        <circle cx="${cx + 14}" cy="${cy}" r="9" fill="${accent}" />
      `;
    case 'gift':
      return `
        <rect x="${cx - 32}" y="${cy - 12}" width="64" height="42" rx="7" fill="${accent}" fill-opacity="0.9" stroke="#ffffff" stroke-width="2.5" />
        <rect x="${cx - 36}" y="${cy - 20}" width="72" height="14" rx="4" fill="#ffffff" />
        <rect x="${cx - 4}" y="${cy - 20}" width="8" height="50" fill="#ffffff" opacity="0.92" />
        <circle cx="${cx - 10}" cy="${cy - 27}" r="7" fill="none" stroke="${accent}" stroke-width="4" />
        <circle cx="${cx + 10}" cy="${cy - 27}" r="7" fill="none" stroke="${accent}" stroke-width="4" />
      `;
    case 'star':
      return `
        <polygon points="${cx},${cy - 38} ${cx + 10},${cy - 12} ${cx + 38},${cy - 10} ${cx + 16},${cy + 8} ${cx + 24},${cy + 35} ${cx},${cy + 18} ${cx - 24},${cy + 35} ${cx - 16},${cy + 8} ${cx - 38},${cy - 10} ${cx - 10},${cy - 12}" fill="${accent}" stroke="#ffffff" stroke-width="3" stroke-linejoin="round" />
      `;
    case 'heart':
      return `
        <path d="M ${cx} ${cy + 32} C ${cx - 38} ${cy + 8}, ${cx - 40} ${cy - 28}, ${cx - 16} ${cy - 28} C ${cx - 4} ${cy - 28}, ${cx} ${cy - 16}, ${cx} ${cy - 12} C ${cx} ${cy - 16}, ${cx + 4} ${cy - 28}, ${cx + 16} ${cy - 28} C ${cx + 40} ${cy - 28}, ${cx + 38} ${cy + 8}, ${cx} ${cy + 32} Z" fill="${accent}" stroke="#ffffff" stroke-width="3" />
      `;
    case 'snowflake':
      return `
        <line x1="${cx}" y1="${cy - 38}" x2="${cx}" y2="${cy + 38}" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" />
        <line x1="${cx - 33}" y1="${cy - 19}" x2="${cx + 33}" y2="${cy + 19}" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" />
        <line x1="${cx - 33}" y1="${cy + 19}" x2="${cx + 33}" y2="${cy - 19}" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" />
        <circle cx="${cx}" cy="${cy}" r="11" fill="${accent}" stroke="#ffffff" stroke-width="3" />
      `;
    case 'tree':
      return `
        <polygon points="${cx},${cy - 38} ${cx - 24},${cy - 10} ${cx + 24},${cy - 10}" fill="${accent}" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round" />
        <polygon points="${cx},${cy - 18} ${cx - 32},${cy + 14} ${cx + 32},${cy + 14}" fill="${accent}" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round" />
        <rect x="${cx - 7}" y="${cy + 14}" width="14" height="18" rx="3" fill="#ffffff" />
        <circle cx="${cx}" cy="${cy - 40}" r="5" fill="#fde047" />
      `;
    case 'bell':
      return `
        <path d="M ${cx} ${cy - 32} C ${cx - 18} ${cy - 32}, ${cx - 26} ${cy - 14}, ${cx - 26} ${cy + 6} L ${cx - 34} ${cy + 18} H ${cx + 34} L ${cx + 26} ${cy + 6} C ${cx + 26} ${cy - 14}, ${cx + 18} ${cy - 32}, ${cx} ${cy - 32} Z" fill="${accent}" stroke="#ffffff" stroke-width="3" stroke-linejoin="round" />
        <circle cx="${cx}" cy="${cy + 27}" r="7" fill="#ffffff" />
      `;
    case 'trophy':
      return `
        <path d="M ${cx - 24} ${cy - 28} H ${cx + 24} V ${cy - 2} C ${cx + 24} ${cy + 12}, ${cx + 12} ${cy + 20}, ${cx} ${cy + 20} C ${cx - 12} ${cy + 20}, ${cx - 24} ${cy + 12}, ${cx - 24} ${cy - 2} Z" fill="${accent}" stroke="#ffffff" stroke-width="3" />
        <path d="M ${cx - 24} ${cy - 20} H ${cx - 36} V ${cy - 6} C ${cx - 36} ${cy + 4}, ${cx - 28} ${cy + 6}, ${cx - 24} ${cy + 6}" fill="none" stroke="#ffffff" stroke-width="4" />
        <path d="M ${cx + 24} ${cy - 20} H ${cx + 36} V ${cy - 6} C ${cx + 36} ${cy + 4}, ${cx + 28} ${cy + 6}, ${cx + 24} ${cy + 6}" fill="none" stroke="#ffffff" stroke-width="4" />
        <rect x="${cx - 6}" y="${cy + 20}" width="12" height="12" fill="#ffffff" />
        <rect x="${cx - 20}" y="${cy + 30}" width="40" height="7" rx="3" fill="#ffffff" />
      `;
    case 'rocket':
      return `
        <path d="M ${cx} ${cy - 38} C ${cx + 18} ${cy - 20}, ${cx + 20} ${cy + 6}, ${cx + 12} ${cy + 22} H ${cx - 12} C ${cx - 20} ${cy + 6}, ${cx - 18} ${cy - 20}, ${cx} ${cy - 38} Z" fill="${accent}" stroke="#ffffff" stroke-width="3" />
        <circle cx="${cx}" cy="${cy - 8}" r="7.5" fill="#ffffff" />
        <polygon points="${cx - 14},${cy + 8} ${cx - 28},${cy + 26} ${cx - 12},${cy + 22}" fill="#ffffff" />
        <polygon points="${cx + 14},${cy + 8} ${cx + 28},${cy + 26} ${cx + 12},${cy + 22}" fill="#ffffff" />
      `;
    case 'globe':
      return `
        <circle cx="${cx}" cy="${cy}" r="34" fill="none" stroke="#ffffff" stroke-width="4.5" />
        <ellipse cx="${cx}" cy="${cy}" rx="16" ry="34" fill="none" stroke="${accent}" stroke-width="4" />
        <line x1="${cx - 34}" y1="${cy}" x2="${cx + 34}" y2="${cy}" stroke="${accent}" stroke-width="4" />
        <line x1="${cx - 28}" y1="${cy - 15}" x2="${cx + 28}" y2="${cy - 15}" stroke="#ffffff" stroke-width="2.5" opacity="0.7" />
        <line x1="${cx - 28}" y1="${cy + 15}" x2="${cx + 28}" y2="${cy + 15}" stroke="#ffffff" stroke-width="2.5" opacity="0.7" />
      `;
    case 'code':
      return `
        <polyline points="${cx - 16},${cy - 20} ${cx - 36},${cy} ${cx - 16},${cy + 20}" fill="none" stroke="#ffffff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" />
        <polyline points="${cx + 16},${cy - 20} ${cx + 36},${cy} ${cx + 16},${cy + 20}" fill="none" stroke="#ffffff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" />
        <line x1="${cx + 7}" y1="${cy - 26}" x2="${cx - 7}" y2="${cy + 26}" stroke="${accent}" stroke-width="6" stroke-linecap="round" />
      `;
    case 'terminal':
      return `
        <rect x="${cx - 36}" y="${cy - 28}" width="72" height="56" rx="10" fill="${color}" stroke="#ffffff" stroke-width="3.5" />
        <polyline points="${cx - 22},${cy - 10} ${cx - 8},${cy} ${cx - 22},${cy + 10}" fill="none" stroke="${accent}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" />
        <line x1="${cx}" y1="${cy + 11}" x2="${cx + 22}" y2="${cy + 11}" stroke="#ffffff" stroke-width="5" stroke-linecap="round" />
      `;
    case 'database':
      return `
        <ellipse cx="${cx}" cy="${cy - 22}" rx="30" ry="10" fill="${accent}" stroke="#ffffff" stroke-width="3" />
        <path d="M ${cx - 30} ${cy - 22} V ${cy + 22} A 30 10 0 0 0 ${cx + 30} ${cy + 22} V ${cy - 22}" fill="${accent}" fill-opacity="0.72" stroke="#ffffff" stroke-width="3" />
        <path d="M ${cx - 30} ${cy} A 30 10 0 0 0 ${cx + 30} ${cy}" fill="none" stroke="#ffffff" stroke-width="3" />
      `;
    case 'cart':
      return `
        <path d="M ${cx - 34} ${cy - 24} H ${cx - 22} L ${cx - 12} ${cy + 12} H ${cx + 26} L ${cx + 34} ${cy - 12} H ${cx - 16}" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="${cx - 8}" cy="${cy + 24}" r="6" fill="${accent}" stroke="#ffffff" stroke-width="2" />
        <circle cx="${cx + 22}" cy="${cy + 24}" r="6" fill="${accent}" stroke="#ffffff" stroke-width="2" />
      `;
    case 'mic':
      return `
        <rect x="${cx - 14}" y="${cy - 34}" width="28" height="42" rx="14" fill="${accent}" stroke="#ffffff" stroke-width="3" />
        <path d="M ${cx - 26} ${cy + 4} A 26 26 0 0 0 ${cx + 26} ${cy + 4}" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" />
        <line x1="${cx}" y1="${cy + 29}" x2="${cx}" y2="${cy + 39}" stroke="#ffffff" stroke-width="5" />
        <line x1="${cx - 14}" y1="${cy + 39}" x2="${cx + 14}" y2="${cy + 39}" stroke="#ffffff" stroke-width="5" stroke-linecap="round" />
      `;
    case 'headphones':
      return `
        <path d="M ${cx - 30} ${cy + 6} A 30 30 0 0 1 ${cx + 30} ${cy + 6}" fill="none" stroke="#ffffff" stroke-width="6.5" stroke-linecap="round" />
        <rect x="${cx - 36}" y="${cy + 2}" width="14" height="26" rx="7" fill="${accent}" stroke="#ffffff" stroke-width="2" />
        <rect x="${cx + 22}" y="${cy + 2}" width="14" height="26" rx="7" fill="${accent}" stroke="#ffffff" stroke-width="2" />
      `;
    case 'glasses':
      return `
        <rect x="${cx - 38}" y="${cy - 16}" width="76" height="32" rx="12" fill="${color}" stroke="#ffffff" stroke-width="4.5" />
        <rect x="${cx - 30}" y="${cy - 8}" width="24" height="16" rx="6" fill="${accent}" />
        <rect x="${cx + 6}" y="${cy - 8}" width="24" height="16" rx="6" fill="${accent}" />
      `;
    case 'eye':
      return `
        <path d="M ${cx - 38} ${cy} Q ${cx} ${cy - 34} ${cx + 38} ${cy} Q ${cx} ${cy + 34} ${cx - 38} ${cy} Z" fill="none" stroke="#ffffff" stroke-width="5" stroke-linejoin="round" />
        <circle cx="${cx}" cy="${cy}" r="14" fill="${accent}" stroke="#ffffff" stroke-width="2.5" />
        <circle cx="${cx}" cy="${cy}" r="5.5" fill="#ffffff" />
      `;
    case 'dragon':
      return `
        <polygon points="${cx - 28},${cy + 24} ${cx - 34},${cy - 8} ${cx - 10},${cy - 34} ${cx + 26},${cy - 18} ${cx + 34},${cy + 4} ${cx + 6},${cy + 10} ${cx + 18},${cy + 28}" fill="${accent}" stroke="#ffffff" stroke-width="3" stroke-linejoin="round" />
        <circle cx="${cx + 6}" cy="${cy - 12}" r="4.5" fill="#ffffff" />
      `;
    case 'phoenix':
      return `
        <path d="M ${cx} ${cy - 32} Q ${cx + 36} ${cy - 22} ${cx + 34} ${cy + 16} Q ${cx + 14} ${cy + 4} ${cx} ${cy + 34} Q ${cx - 14} ${cy + 4} ${cx - 34} ${cy + 16} Q ${cx - 36} ${cy - 22} ${cx} ${cy - 32} Z" fill="${accent}" stroke="#ffffff" stroke-width="3" />
        <circle cx="${cx}" cy="${cy - 6}" r="7" fill="#ffffff" />
      `;
    case 'compass':
      return `
        <circle cx="${cx}" cy="${cy}" r="34" fill="none" stroke="#ffffff" stroke-width="4.5" />
        <polygon points="${cx},${cy - 24} ${cx + 10},${cy} ${cx},${cy + 24} ${cx - 10},${cy}" fill="${accent}" stroke="#ffffff" stroke-width="2" />
        <circle cx="${cx}" cy="${cy}" r="4" fill="#ffffff" />
      `;
    case 'megaphone':
      return `
        <polygon points="${cx - 26},${cy - 8} ${cx + 24},${cy - 30} ${cx + 24},${cy + 24} ${cx - 26},${cy + 6}" fill="${accent}" stroke="#ffffff" stroke-width="3" stroke-linejoin="round" />
        <rect x="${cx - 34}" y="${cy - 8}" width="10" height="14" rx="3" fill="#ffffff" />
        <rect x="${cx - 18}" y="${cy + 6}" width="9" height="22" rx="3" fill="#ffffff" />
      `;
    case 'layers':
      return `
        <polygon points="${cx},${cy - 30} ${cx + 34},${cy - 14} ${cx},${cy + 2} ${cx - 34},${cy - 14}" fill="#ffffff" />
        <polyline points="${cx - 34},${cy} ${cx},${cy + 16} ${cx + 34},${cy}" fill="none" stroke="${accent}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" />
        <polyline points="${cx - 34},${cy + 14} ${cx},${cy + 30} ${cx + 34},${cy + 14}" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" />
      `;
    case 'sparkles':
      return `
        <path d="M ${cx - 4} ${cy - 36} Q ${cx - 4} ${cy - 4} ${cx - 36} ${cy - 4} Q ${cx - 4} ${cy - 4} ${cx - 4} ${cy + 28} Q ${cx - 4} ${cy - 4} ${cx + 28} ${cy - 4} Q ${cx - 4} ${cy - 4} ${cx - 4} ${cy - 36} Z" fill="#ffffff" />
        <circle cx="${cx + 24}" cy="${cy + 22}" r="9" fill="${accent}" stroke="#ffffff" stroke-width="2" />
      `;
    case 'server':
      return `
        <rect x="${cx - 36}" y="${cy - 34}" width="72" height="19" rx="5" fill="${accent}" stroke="#ffffff" stroke-width="2" />
        <circle cx="${cx - 22}" cy="${cy - 24.5}" r="3.2" fill="#ffffff" />
        <rect x="${cx - 36}" y="${cy - 9}" width="72" height="19" rx="5" fill="${accent}" stroke="#ffffff" stroke-width="2" />
        <circle cx="${cx - 22}" cy="${cy + 0.5}" r="3.2" fill="#ffffff" />
        <rect x="${cx - 36}" y="${cy + 16}" width="72" height="19" rx="5" fill="${accent}" stroke="#ffffff" stroke-width="2" />
        <circle cx="${cx - 22}" cy="${cy + 25.5}" r="3.2" fill="#ffffff" />
      `;
    case 'cpu':
      return `
        <rect x="${cx - 22}" y="${cy - 22}" width="44" height="44" rx="8" fill="${accent}" stroke="#ffffff" stroke-width="3" />
        <rect x="${cx - 10}" y="${cy - 10}" width="20" height="20" rx="4" fill="#ffffff" />
        <line x1="${cx - 34}" y1="${cy - 10}" x2="${cx - 22}" y2="${cy - 10}" stroke="#ffffff" stroke-width="4" />
        <line x1="${cx - 34}" y1="${cy + 10}" x2="${cx - 22}" y2="${cy + 10}" stroke="#ffffff" stroke-width="4" />
        <line x1="${cx + 22}" y1="${cy - 10}" x2="${cx + 34}" y2="${cy - 10}" stroke="#ffffff" stroke-width="4" />
        <line x1="${cx + 22}" y1="${cy + 10}" x2="${cx + 34}" y2="${cy + 10}" stroke="#ffffff" stroke-width="4" />
      `;
    case 'radio':
      return `
        <circle cx="${cx}" cy="${cy + 6}" r="10" fill="#ffffff" />
        <path d="M ${cx - 20} ${cy - 8} A 24 24 0 0 1 ${cx + 20} ${cy - 8}" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" />
        <path d="M ${cx - 32} ${cy - 20} A 38 38 0 0 1 ${cx + 32} ${cy - 20}" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" />
      `;
    case 'community':
    default:
      return `
        <polygon points="${cx},${cy - 36} ${cx - 38},${cy - 15} ${cx + 38},${cy - 15}" fill="${accent}" stroke="#ffffff" stroke-width="2" />
        <rect x="${cx - 34}" y="${cy - 12}" width="68" height="7" rx="3" fill="#ffffff" />
        <rect x="${cx - 26}" y="${cy - 1}" width="10" height="25" rx="2" fill="${accent}" />
        <rect x="${cx - 5}" y="${cy - 1}" width="10" height="25" rx="2" fill="${accent}" />
        <rect x="${cx + 16}" y="${cy - 1}" width="10" height="25" rx="2" fill="${accent}" />
        <rect x="${cx - 36}" y="${cy + 26}" width="72" height="9" rx="3.5" fill="#ffffff" />
      `;
  }
}

export function renderTemplateOrnamentSvg(
  ornament: string | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: string
): string {
  if (!ornament || ornament === 'none') return '';
  if (ornament === 'snow') {
    return `
      <g opacity="0.28">
        <circle cx="${x + 42}" cy="${y + 42}" r="5" fill="#ffffff" />
        <circle cx="${x + 74}" cy="${y + 68}" r="3" fill="#ffffff" />
        <circle cx="${x + w - 48}" cy="${y + 48}" r="5" fill="#ffffff" />
        <circle cx="${x + w - 82}" cy="${y + 78}" r="3" fill="${accent}" />
        <circle cx="${x + 62}" cy="${y + h - 42}" r="3.5" fill="#ffffff" />
        <circle cx="${x + w - 58}" cy="${y + h - 46}" r="4.5" fill="#ffffff" />
      </g>
    `;
  }
  if (ornament === 'crown') {
    return `
      <g opacity="0.88">
        <polygon points="${x + w / 2 - 18},${y + 38} ${x + w / 2 - 22},${y + 20} ${x + w / 2 - 8},${y + 28} ${x + w / 2},${y + 14} ${x + w / 2 + 8},${y + 28} ${x + w / 2 + 22},${y + 20} ${x + w / 2 + 18},${y + 38}" fill="${accent}" />
      </g>
    `;
  }
  if (ornament === 'bank') {
    return `
      <g opacity="0.26">
        <rect x="${x + 24}" y="${y + 24}" width="${w - 48}" height="${h - 48}" rx="18" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="10 8" />
      </g>
    `;
  }
  if (ornament === 'cyber') {
    return `
      <g opacity="0.55">
        <polyline points="${x + 24},${y + 52} ${x + 24},${y + 24} ${x + 58},${y + 24}" fill="none" stroke="${accent}" stroke-width="3" />
        <polyline points="${x + w - 58},${y + h - 24} ${x + w - 24},${y + h - 24} ${x + w - 24},${y + h - 52}" fill="none" stroke="${accent}" stroke-width="3" />
      </g>
    `;
  }
  if (ornament === 'flame') {
    return `
      <g opacity="0.2">
        <polygon points="${x},${y + h} ${x + 120},${y + h} ${x},${y + h - 110}" fill="${accent}" />
        <polygon points="${x + w},${y} ${x + w - 120},${y} ${x + w},${y + 110}" fill="${accent}" />
      </g>
    `;
  }
  if (ornament === 'shield') {
    return `
      <g opacity="0.32">
        <rect x="${x + 22}" y="${y + 22}" width="${w - 44}" height="${h - 44}" rx="22" fill="none" stroke="#ffffff" stroke-width="1.5" />
      </g>
    `;
  }
  return '';
}
