import { uid } from './ids';

/** Colour themes. A theme is four colours; every other colour the UI paints
    with is worked out from them, so a preset and a theme the user made are the
    same thing and go through the same readability rules. */

export interface Palette {
  id: string;
  name: string;
  /** Behind everything. Its lightness decides whether the theme is dark or light. */
  background: string;
  /** Module cards and tiles. */
  card: string;
  text: string;
  accent: string;
}

export type PaletteColor = 'background' | 'card' | 'text' | 'accent';

export type CardCorners = 'rounded' | 'square';

/** The colours the native window frame needs, which no stylesheet reaches. */
export interface WindowColors {
  space: string;
  chrome: string;
  danger: string;
  muted: string;
  ink: string;
}

export interface Appearance {
  paletteId: string;
  /** Replaces the preset's own accent; empty keeps it. A custom theme holds
      its accent itself. */
  accentColor: string;
  cardCorners: CardCorners;
  customPalettes: Palette[];
}

const DEFAULT_DARK = 'plectrify-dark';
const DEFAULT_LIGHT = 'plectrify-light';

/** The first two are the stylesheet's own themes (app.css): listed so they can
    be picked and copied, but never expanded into tokens. */
export const PRESET_PALETTES: readonly Palette[] = [
  {
    id: DEFAULT_DARK,
    name: 'Plectrify Dark',
    background: '#090a0d',
    card: '#1a1d22',
    text: '#ffffff',
    accent: '#00ffcc',
  },
  {
    id: DEFAULT_LIGHT,
    name: 'Plectrify Light',
    background: '#eef0f3',
    card: '#ffffff',
    text: '#0b0d10',
    accent: '#00ffcc',
  },
  {
    id: 'catppuccin-mocha',
    name: 'Catppuccin Mocha',
    background: '#11111b',
    card: '#1e1e2e',
    text: '#cdd6f4',
    accent: '#cba6f7',
  },
  {
    id: 'catppuccin-latte',
    name: 'Catppuccin Latte',
    background: '#dce0e8',
    card: '#eff1f5',
    text: '#4c4f69',
    accent: '#8839ef',
  },
  {
    id: 'dracula',
    name: 'Dracula',
    background: '#21222c',
    card: '#282a36',
    text: '#f8f8f2',
    accent: '#bd93f9',
  },
  {
    id: 'gruvbox-dark',
    name: 'Gruvbox Dark',
    background: '#1d2021',
    card: '#32302f',
    text: '#ebdbb2',
    accent: '#8ec07c',
  },
  {
    id: 'monokai',
    name: 'Monokai',
    background: '#1e1f1c',
    card: '#272822',
    text: '#f8f8f2',
    accent: '#a6e22e',
  },
  {
    id: 'nord',
    name: 'Nord',
    background: '#2e3440',
    card: '#3b4252',
    text: '#eceff4',
    accent: '#88c0d0',
  },
  {
    id: 'rose-pine',
    name: 'Rosé Pine',
    background: '#191724',
    card: '#26233a',
    text: '#e0def4',
    accent: '#ebbcba',
  },
  {
    id: 'solarized-dark',
    name: 'Solarized Dark',
    background: '#002b36',
    card: '#073642',
    text: '#eee8d5',
    accent: '#2aa198',
  },
  {
    id: 'solarized-light',
    name: 'Solarized Light',
    background: '#eee8d5',
    card: '#fdf6e3',
    text: '#073642',
    accent: '#268bd2',
  },
  {
    id: 'tokyo-night',
    name: 'Tokyo Night',
    background: '#16161e',
    card: '#24283b',
    text: '#c0caf5',
    accent: '#7aa2f7',
  },
];

export const MAX_CUSTOM_PALETTES = 50;
export const MAX_PALETTE_NAME = 40;

// --- Colour arithmetic, all on #rrggbb strings ------------------------------

const HEX = /^#[0-9a-f]{6}$/i;

function channels(hex: string): number[] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

/** `amount` of `over` laid on `base`, like CSS color-mix in srgb. */
export function mix(base: string, over: string, amount: number): string {
  const top = channels(over);
  return `#${channels(base)
    .map((c, i) =>
      Math.round(c + (top[i] - c) * amount)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** WCAG relative luminance. */
function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/** `colour` moved towards `target` only as far as it takes to reach `ratio`
    against every one of `surfaces`. */
function readable(colour: string, surfaces: string[], ratio: number, target: string): string {
  for (let step = 0; step < 20; step += 1) {
    const candidate = mix(colour, target, step / 20);
    if (surfaces.every((surface) => contrast(candidate, surface) >= ratio)) return candidate;
  }
  return target;
}

// --- Choosing a palette -----------------------------------------------------

/** Above this a background takes dark text better than light. */
const LIGHT_FROM = 0.179;

export function paletteMode(palette: Palette): 'dark' | 'light' {
  return luminance(palette.background) > LIGHT_FROM ? 'light' : 'dark';
}

export function isCustomPalette(palette: Palette): boolean {
  return palette.id.startsWith('custom-');
}

/** The palette in use, with any accent override applied. */
export function activePalette(appearance: Appearance): Palette {
  const { paletteId, accentColor, customPalettes } = appearance;
  const palette =
    [...PRESET_PALETTES, ...customPalettes].find((p) => p.id === paletteId) ?? PRESET_PALETTES[0];
  return accentColor && !isCustomPalette(palette) ? { ...palette, accent: accentColor } : palette;
}

/** A new custom theme that starts out looking like `source`. */
export function copyPalette(source: Palette, existing: readonly Palette[]): Palette {
  const names = new Set(existing.map((p) => p.name));
  let name = 'My theme';
  for (let n = 2; names.has(name); n += 1) name = `My theme ${n}`;
  return { ...source, id: uid('custom'), name };
}

// --- From four colours to the UI's tokens -----------------------------------

/** Stand-ins for the hues a theme does not choose, per mode, as in app.css. */
const SIGNAL_COLORS = {
  dark: { danger: '#ff3b5c', warn: '#ff6467', hot: '#ffb000' },
  light: { danger: '#c31435', warn: '#b3261e', hot: '#b06a00' },
};

/** Text sizes here are small, so text and accents meet WCAG AA; meters and
    other fills meet its bar for graphics. */
const TEXT_CONTRAST = 4.5;
const FILL_CONTRAST = 3;

function accentTokens(accent: string, surfaces: string[], target: string) {
  const label = contrast('#08090b', accent) >= contrast('#ffffff', accent) ? '#08090b' : '#ffffff';
  return {
    '--color-accent': readable(accent, surfaces, TEXT_CONTRAST, target),
    // Solid fills keep the exact colour that was picked and adapt their label.
    '--chrome-control-active-bg': accent,
    '--chrome-control-active-border': accent,
    '--chrome-control-active-text': label,
    '--band-bg': accent,
    '--band-ink': label,
  };
}

/** The CSS custom properties that turn app.css's theme into this one. Empty
    for the stylesheet's own themes with their own accent. */
export function paletteTokens(appearance: Appearance): Record<string, string> {
  const palette = activePalette(appearance);
  const light = paletteMode(palette) === 'light';
  const extreme = light ? '#000000' : '#ffffff';
  const { background } = palette;

  if (palette.id === DEFAULT_DARK || palette.id === DEFAULT_LIGHT) {
    if (!appearance.accentColor) return {};
    // The lightest surface in dark, the darkest in light: app.css's own.
    return accentTokens(palette.accent, [light ? background : '#23272c'], extreme);
  }

  // A card on the other side of the light/dark divide could not carry the same
  // text as the background, so it is drawn back until it can.
  let ink = readable(palette.text, [background], TEXT_CONTRAST, extreme);
  const card = readable(palette.card, [extreme], TEXT_CONTRAST, background);
  const menu = light ? card : readable(mix(card, extreme, 0.05), [extreme], TEXT_CONTRAST, card);
  const chrome = mix(background, card, 0.5);
  const surfaces = [background, chrome, card, menu];
  ink = readable(ink, surfaces, TEXT_CONTRAST, extreme);

  const signals = SIGNAL_COLORS[light ? 'light' : 'dark'];
  return {
    '--color-space': background,
    '--color-chrome': chrome,
    '--color-chrome-solid': chrome,
    '--color-panel': card,
    '--color-panel-solid': card,
    '--color-tile': light ? mix(card, background, 0.4) : card,
    '--color-menu': menu,
    '--color-knob': mix(card, ink, 0.12),
    '--color-well': light ? mix(background, ink, 0.04) : mix(background, '#000000', 0.3),
    '--color-field': light ? card : mix(background, '#000000', 0.3),
    '--color-ink': ink,
    '--color-muted': readable(mix(ink, card, 0.3), surfaces, TEXT_CONTRAST, ink),
    '--ink-hint': readable(mix(chrome, ink, 0.45), surfaces, TEXT_CONTRAST, ink),
    '--color-danger': readable(signals.danger, surfaces, FILL_CONTRAST, extreme),
    '--color-warn': readable(signals.warn, surfaces, TEXT_CONTRAST, extreme),
    '--color-hot': readable(signals.hot, surfaces, FILL_CONTRAST, extreme),
    // A module's own colour is lifted clear of the card; the cube root of
    // luminance is close enough to OKLCH lightness for this.
    '--module-tint-min': Math.max(0.55, Math.cbrt(luminance(card)) + 0.28).toFixed(2),
    ...accentTokens(palette.accent, surfaces, extreme),
  };
}

/** Null for the stylesheet's own themes, whose colours the native side has. */
export function windowColors(appearance: Appearance): WindowColors | null {
  const tokens = paletteTokens(appearance);
  if (!tokens['--color-space']) return null;
  return {
    space: tokens['--color-space'],
    chrome: tokens['--color-chrome-solid'],
    danger: tokens['--color-danger'],
    muted: tokens['--color-muted'],
    ink: tokens['--color-ink'],
  };
}

// --- Reading what is on disk ------------------------------------------------

function normalizePalette(value: unknown): Palette | null {
  const { id, name, background, card, text, accent } = (value ?? {}) as Partial<Palette>;
  if (typeof id !== 'string' || !/^custom-[\w-]{1,64}$/.test(id)) return null;
  const isHex = (colour: unknown): colour is string =>
    typeof colour === 'string' && HEX.test(colour);
  if (!isHex(background) || !isHex(card) || !isHex(text) || !isHex(accent)) return null;
  const trimmed = typeof name === 'string' ? name.trim().slice(0, MAX_PALETTE_NAME) : '';
  return { id, name: trimmed || 'My theme', background, card, text, accent };
}

/** The appearance keys of a settings document. `theme` alone is what files
    from before the presets hold, so it picks between the two original themes. */
export function normalizeAppearance(
  value: (Partial<Appearance> & { theme?: unknown }) | null | undefined,
): Appearance {
  const customPalettes: Palette[] = [];
  for (const entry of Array.isArray(value?.customPalettes) ? value.customPalettes : []) {
    const palette = normalizePalette(entry);
    if (palette && !customPalettes.some((p) => p.id === palette.id)) customPalettes.push(palette);
    if (customPalettes.length === MAX_CUSTOM_PALETTES) break;
  }
  const known = [...PRESET_PALETTES, ...customPalettes].some((p) => p.id === value?.paletteId);
  const accent = value?.accentColor;
  return {
    paletteId: known
      ? (value?.paletteId as string)
      : value?.theme === 'light'
        ? DEFAULT_LIGHT
        : DEFAULT_DARK,
    accentColor: typeof accent === 'string' && HEX.test(accent) ? accent : '',
    cardCorners: value?.cardCorners === 'square' ? 'square' : 'rounded',
    customPalettes,
  };
}
