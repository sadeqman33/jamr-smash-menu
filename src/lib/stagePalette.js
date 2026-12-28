/**
 * Dynamic 3D Stage Color Palette Engine for Maazab (MS Group).
 * Drives CSS custom properties (--stage-*) across the entire 3D Stage theme,
 * including Hero Spotlight Stage, Pedestal Cards, Floating Cart Bar, and all BottomSheets.
 */

export const STAGE_PALETTE_OPTIONS = [
  {
    id: 'red',
    labelAr: 'أحمر جمر الناري',
    shortAr: 'أحمر',
    swatch: '#B91C1C',
    ctaSwatch: '#FFB020',
  },
  {
    id: 'burgundy',
    labelAr: 'عنّابي فخم',
    shortAr: 'عنّابي',
    swatch: '#701426',
    ctaSwatch: '#FFF7F2',
  },
  {
    id: 'forest',
    labelAr: 'أخضر زمردي',
    shortAr: 'أخضر',
    swatch: '#193F32',
    ctaSwatch: '#E6624D',
  },
  {
    id: 'obsidian',
    labelAr: 'فحمي ملكي',
    shortAr: 'فحمي',
    swatch: '#1C1917',
    ctaSwatch: '#DC2626',
  },
  {
    id: 'custom',
    labelAr: 'لون البراند المخصّص',
    shortAr: 'مخصّص',
    swatch: '#C8281D',
    ctaSwatch: '#FFF8F2',
  },
];

const PRESETS = {
  red: {
    id: 'red',
    bg: '#8E1616',
    heroTop: '#B52020',
    heroMid: '#8E1616',
    deep: '#5C0C0C',
    card: '#A31D1D',
    cardHover: '#B42323',
    overlay: 'rgba(32, 4, 4, 0.72)',
    text: '#FFF8F2',
    ctaBg: '#FFB020',
    ctaFg: '#1D0B09',
    accent: '#FFB020',
    badgeBg: '#FFB020',
    badgeFg: '#1D0B09',
    themeColor: '#8E1616',
  },
  burgundy: {
    id: 'burgundy',
    bg: '#5C0F1E',
    heroTop: '#7E172C',
    heroMid: '#5C0F1E',
    deep: '#3A0812',
    card: '#701426',
    cardHover: '#82192E',
    overlay: 'rgba(24, 3, 8, 0.72)',
    text: '#FFF7F2',
    ctaBg: '#FFF7F2',
    ctaFg: '#5C0F1E',
    accent: '#FDA4AF',
    badgeBg: '#F59E0B',
    badgeFg: '#1A0805',
    themeColor: '#5C0F1E',
  },
  forest: {
    id: 'forest',
    bg: '#193F32',
    heroTop: '#235644',
    heroMid: '#193F32',
    deep: '#10291F',
    card: '#22503F',
    cardHover: '#275A47',
    overlay: 'rgba(8, 23, 17, 0.72)',
    text: '#F6EFE4',
    ctaBg: '#E6624D',
    ctaFg: '#FFF8F2',
    accent: '#E6624D',
    badgeBg: '#E6624D',
    badgeFg: '#FFF8F2',
    themeColor: '#193F32',
  },
  obsidian: {
    id: 'obsidian',
    bg: '#161413',
    heroTop: '#2A1715',
    heroMid: '#161413',
    deep: '#0D0C0B',
    card: '#221E1D',
    cardHover: '#2B2624',
    overlay: 'rgba(0, 0, 0, 0.75)',
    text: '#FAF6F0',
    ctaBg: '#DC2626',
    ctaFg: '#FFFFFF',
    accent: '#EF4444',
    badgeBg: '#DC2626',
    badgeFg: '#FFFFFF',
    themeColor: '#161413',
  },
};

function hexToHsl(hex) {
  const clean = /^#[0-9A-Fa-f]{6}$/.test(hex || '') ? hex : '#C8281D';
  const r = parseInt(clean.slice(1, 3), 16) / 255;
  const g = parseInt(clean.slice(3, 5), 16) / 255;
  const b = parseInt(clean.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToHex(h, s, l) {
  const sNorm = Math.max(0, Math.min(100, s)) / 100;
  const lNorm = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function resolveStagePalette(paletteId = 'red', customHex = '#C8281D') {
  if (paletteId && PRESETS[paletteId]) {
    return PRESETS[paletteId];
  }
  if (paletteId === 'custom') {
    const { h, s, l } = hexToHsl(customHex);
    const baseL = Math.max(22, Math.min(34, l));
    const baseS = Math.min(82, Math.max(s, 14));
    const bg = hslToHex(h, baseS, baseL);
    const heroTop = hslToHex(h, Math.min(86, baseS + 4), Math.min(44, baseL + 8));
    const card = hslToHex(h, baseS, Math.min(40, baseL + 5));
    const cardHover = hslToHex(h, baseS, Math.min(45, baseL + 9));
    const deep = hslToHex(h, Math.min(85, baseS + 4), Math.max(10, baseL - 11));
    return {
      id: 'custom',
      bg,
      heroTop,
      heroMid: bg,
      deep,
      card,
      cardHover,
      overlay: 'rgba(12, 8, 8, 0.72)',
      text: '#FFF8F2',
      ctaBg: '#FFF8F2',
      ctaFg: bg,
      accent: '#FFB020',
      badgeBg: '#FFB020',
      badgeFg: '#1D0B09',
      themeColor: bg,
    };
  }
  return PRESETS.red;
}

export function buildStageCssVars(palette) {
  const p = palette || PRESETS.red;
  return {
    '--stage-bg': p.bg,
    '--stage-hero-top': p.heroTop,
    '--stage-hero-mid': p.heroMid,
    '--stage-deep': p.deep,
    '--stage-card': p.card,
    '--stage-card-hover': p.cardHover,
    '--stage-overlay': p.overlay,
    '--stage-text': p.text,
    '--stage-cta-bg': p.ctaBg,
    '--stage-cta-fg': p.ctaFg,
    '--stage-badge-bg': p.badgeBg,
    '--stage-badge-fg': p.badgeFg,
    '--brand-accent': p.accent,
  };
}
