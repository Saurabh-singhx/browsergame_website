const BG_PALETTE = [
  '#F5C542',
  '#FF5A1F',
  '#F2A7B8',
  '#63E6BE',
  '#74C0FC',
  '#B197FC',
  '#FFA94D',
  '#A9E34B',
] as const;

const GLYPHS = [
  // Bot visor
  '<rect x="6" y="7" width="12" height="10" rx="3" fill="#0B1F19"/><rect x="8" y="10" width="8" height="3" rx="1.5" fill="#FFFFFF"/><path d="M12 4v3" stroke="#0B1F19" stroke-width="2" stroke-linecap="round"/>',
  // Knight helm
  '<path d="M6 10a6 6 0 0 1 12 0v6l-6 3-6-3v-6Z" fill="#0B1F19"/><path d="M9 11h6v2H9z" fill="#FFFFFF"/><path d="M12 11v5" stroke="#FFFFFF" stroke-width="1.6"/>',
  // Cat arcade
  '<path d="M6 18V9l3 3h6l3-3v9H6Z" fill="#0B1F19"/><circle cx="10" cy="14" r="1.3" fill="#FFFFFF"/><circle cx="14" cy="14" r="1.3" fill="#FFFFFF"/>',
  // Cosmic phantom
  '<path d="M7 18v-6a5 5 0 0 1 10 0v6l-2.5-2-2.5 2-2.5-2L7 18Z" fill="#0B1F19"/><circle cx="10" cy="11.5" r="1.3" fill="#FFFFFF"/><circle cx="14" cy="11.5" r="1.3" fill="#FFFFFF"/>',
  // Ninja mask
  '<circle cx="12" cy="12" r="7" fill="#0B1F19"/><rect x="7" y="10" width="10" height="3.5" rx="1.5" fill="#FFFFFF"/><circle cx="10" cy="11.8" r="1" fill="#0B1F19"/><circle cx="14" cy="11.8" r="1" fill="#0B1F19"/>',
  // Star ace
  '<path d="M12 5l2.1 4.4 4.9.7-3.5 3.4.8 4.9L12 16l-4.3 2.4.8-4.9L5 10.1l4.9-.7L12 5Z" fill="#0B1F19"/>',
  // Alien saucer
  '<ellipse cx="12" cy="13" rx="7.5" ry="3.5" fill="#0B1F19"/><path d="M8.5 11a3.5 3.5 0 0 1 7 0" fill="#FFFFFF"/><circle cx="9" cy="13.5" r="0.9" fill="#FFFFFF"/><circle cx="12" cy="14" r="0.9" fill="#FFFFFF"/><circle cx="15" cy="13.5" r="0.9" fill="#FFFFFF"/>',
  // Shield crest
  '<path d="M12 5l6 2.5v4.8c0 3.7-2.6 6.2-6 7.7-3.4-1.5-6-4-6-7.7V7.5L12 5Z" fill="#0B1F19"/><path d="M10 12l1.6 1.6L14.8 10" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
] as const;

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Renders a crisp deterministic SVG profile avatar for a player handle or ID. */
export function renderProfileAvatar(seed: string, size = 28): string {
  const h = hashSeed(seed || 'guest');
  const bg = BG_PALETTE[h % BG_PALETTE.length] ?? '#F5C542';
  const glyph = GLYPHS[(h >>> 4) % GLYPHS.length] ?? GLYPHS[0];
  return `<span class="profile-avatar-badge" style="width:${size}px;height:${size}px;background:${bg};" aria-hidden="true"><svg viewBox="0 0 24 24" width="${Math.round(size * 0.82)}" height="${Math.round(size * 0.82)}">${glyph}</svg></span>`;
}
