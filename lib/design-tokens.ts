import type { Design, Neutral, Radius } from '@/lib/site-config';

/**
 * Turns the Design system settings into CSS custom properties that override globals.css.
 * Colours are "H S% L%" triples, the format the Tailwind theme wraps in hsl().
 */

export function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, Math.round(l * 1000) / 10];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round(h * 60 * 10) / 10, Math.round(s * 1000) / 10, Math.round(l * 1000) / 10];
}

export function hslToHex(h: number, s: number, l: number): string {
  const sat = s / 100;
  const lig = l / 100;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = lig - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
};

/** WCAG contrast ratio between two colours, 1 to 21 */
export function contrastRatio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const WHITE_TEXT = '#F8FAFC';
const DARK_TEXT = '#0F172A';

/** Text colour for buttons filled with the brand colour: whichever of near-white or near-black reads better */
export const textOn = (hex: string) => (contrastRatio(hex, WHITE_TEXT) >= contrastRatio(hex, DARK_TEXT) ? WHITE_TEXT : DARK_TEXT);

/** Dark mode uses a lighter shade of the brand colour so it stands out on the dark background */
export function darkShade(hex: string) {
  const [h, s, l] = hexToHsl(hex);
  return hslToHex(h, s, Math.min(l + 8, 80));
}

const triple = (hex: string) => {
  const [h, s, l] = hexToHsl(hex);
  return `${h} ${s}% ${l}%`;
};

// Tailwind's grey families as [hue, saturation] plus the lightness of each shade used
type Shade = 50 | 100 | 200 | 300 | 400 | 500 | 700 | 800 | 900 | 950;
const PALETTES: Record<Exclude<Neutral, 'slate'>, Record<Shade, string>> = {
  gray: { 50: '210 20% 98%', 100: '220 14.3% 95.9%', 200: '220 13% 91%', 300: '216 12.2% 83.9%', 400: '217.9 10.6% 64.9%', 500: '220 8.9% 46.1%', 700: '216.9 19.1% 26.7%', 800: '215 27.9% 16.9%', 900: '220.9 39.3% 11%', 950: '224 71.4% 4.1%' },
  zinc: { 50: '0 0% 98%', 100: '240 4.8% 95.9%', 200: '240 5.9% 90%', 300: '240 4.9% 83.9%', 400: '240 5% 64.9%', 500: '240 3.8% 46.1%', 700: '240 5.3% 26.1%', 800: '240 3.7% 15.9%', 900: '240 5.9% 10%', 950: '240 10% 3.9%' },
  neutral: { 50: '0 0% 98%', 100: '0 0% 96.1%', 200: '0 0% 89.8%', 300: '0 0% 83.1%', 400: '0 0% 63.9%', 500: '0 0% 45.1%', 700: '0 0% 25.1%', 800: '0 0% 14.9%', 900: '0 0% 9%', 950: '0 0% 3.9%' },
  stone: { 50: '60 9.1% 97.8%', 100: '60 4.8% 95.9%', 200: '20 5.9% 90%', 300: '24 5.7% 82.9%', 400: '24 5.4% 63.9%', 500: '25 5.3% 44.7%', 700: '33.3 5.5% 32.4%', 800: '30 6.3% 25.1%', 900: '24 9.8% 10%', 950: '20 14.3% 4.1%' },
};

// globals.css values, needed when a preview has to show the defaults explicitly
const SLATE = {
  light: {
    background: '0 0% 100%', foreground: '222.2 84% 4.9%', card: '0 0% 100%', 'card-foreground': '222.2 84% 4.9%', popover: '0 0% 100%', 'popover-foreground': '222.2 84% 4.9%',
    secondary: '210 40% 96.1%', 'secondary-foreground': '222.2 47.4% 11.2%', muted: '210 40% 96.1%', 'muted-foreground': '215.4 16.3% 46.9%', accent: '210 40% 96.1%', 'accent-foreground': '222.2 47.4% 11.2%',
    border: '214.3 31.8% 88%', input: '214.3 31.8% 84%',
  },
  dark: {
    background: '222.2 84% 4.9%', foreground: '210 40% 98%', card: '222.2 84% 4.9%', 'card-foreground': '210 40% 98%', popover: '222.2 84% 4.9%', 'popover-foreground': '210 40% 98%',
    secondary: '217.2 32.6% 17.5%', 'secondary-foreground': '210 40% 98%', muted: '217.2 32.6% 17.5%', 'muted-foreground': '215 20.2% 65.1%', accent: '217.2 32.6% 17.5%', 'accent-foreground': '210 40% 98%',
    border: '217.2 32.6% 20%', input: '217.2 32.6% 26%',
  },
};

function neutralVars(neutral: Neutral, full: boolean) {
  if (neutral === 'slate') return full ? SLATE : null; // globals.css already holds the slate values
  const p = PALETTES[neutral];
  const light = {
    background: '0 0% 100%', foreground: p[950], card: '0 0% 100%', 'card-foreground': p[950], popover: '0 0% 100%', 'popover-foreground': p[950],
    secondary: p[100], 'secondary-foreground': p[900], muted: p[100], 'muted-foreground': p[500], accent: p[100], 'accent-foreground': p[900],
    border: p[200], input: p[300],
  };
  const dark = {
    background: p[950], foreground: p[50], card: p[950], 'card-foreground': p[50], popover: p[950], 'popover-foreground': p[50],
    secondary: p[800], 'secondary-foreground': p[50], muted: p[800], 'muted-foreground': p[400], accent: p[800], 'accent-foreground': p[50],
    border: p[800], input: p[700],
  };
  return { light, dark };
}

// Tailwind v4 reads rounded-* sizes from these variables; each setting scales the default scale
const RADIUS_SCALE: Record<Radius, number> = { none: 0, sm: 0.5, md: 1, lg: 1.5, xl: 2 };
const TW_RADII = { sm: 0.25, md: 0.375, lg: 0.5, xl: 0.75, '2xl': 1, '3xl': 1.5 };

const block = (selector: string, vars: Record<string, string>) => `${selector}{${Object.entries(vars).map(([k, v]) => `--${k}:${v}`).join(';')}}`;

/**
 * The CSS to put in the page head. Only settings that differ from globals.css are written, so the default site is
 * unchanged. For the admin preview, `scope` limits the rules to one element and `full` writes every value.
 */
export function designCss(d: Design, fontVar: (key: Design['font']) => string, opts: { scope?: string; full?: boolean } = {}): string {
  const { scope = ':root', full = false } = opts;
  const light: Record<string, string> = {};
  const dark: Record<string, string> = {};

  if (full || d.primary.toUpperCase() !== '#4F46E5') {
    const darkPrimary = darkShade(d.primary);
    Object.assign(light, { primary: triple(d.primary), ring: triple(d.primary), 'primary-foreground': triple(textOn(d.primary)) });
    Object.assign(dark, { primary: triple(darkPrimary), ring: triple(darkPrimary), 'primary-foreground': triple(textOn(darkPrimary)) });
  }
  const neutrals = neutralVars(d.neutral, full);
  if (neutrals) {
    Object.assign(light, neutrals.light);
    Object.assign(dark, neutrals.dark);
  }
  if (full || d.radius !== 'md') {
    const scale = RADIUS_SCALE[d.radius];
    for (const [k, v] of Object.entries(TW_RADII)) light[`radius-${k}`] = `${+(v * scale).toFixed(4)}rem`;
    light.radius = `${0.5 * scale}rem`;
  }
  light['font-body'] = `var(${fontVar(d.font)})`;
  light['font-heading'] = `var(${fontVar(d.headingFont)})`;

  // Both blocks are needed: these rules sit outside the CSS layers, so a :root rule here would also beat globals.css's .dark
  return [block(scope, light), Object.keys(dark).length ? block(`${scope}.dark`, dark) : ''].join('');
}
