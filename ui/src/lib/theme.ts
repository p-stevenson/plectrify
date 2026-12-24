import {
  activePalette,
  normalizeAppearance,
  paletteMode,
  paletteTokens,
  type Appearance,
} from './engine/palettes';
import type { ThemeName } from './engine/types';

/** Pre-paint mirror of the chosen look. The engine's stored settings arrive
    asynchronously (a file read over the JUCE bridge in the host), so the boot
    script in ui/index.html reads this key synchronously to paint the first
    frame, unless the theme the engine baked into its initialisation data says
    the mirror is out of date. That script hardcodes the same key and the
    `theme`, `tokens` and `cardCorners` fields; keep them in step. */
const MIRROR_KEY = 'plectrify.appearance';

/** The look the boot script already painted with, so the app's initial state
    matches the DOM. Without this the first render would flip an already
    themed page to the default and back again on every launch. */
export function bootAppearance(): Appearance & { theme: ThemeName } {
  const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  let mirror: Record<string, unknown> | null = null;
  try {
    mirror = JSON.parse(localStorage.getItem(MIRROR_KEY) ?? 'null');
  } catch {
    // No usable mirror: the plain theme is what the boot script painted.
  }
  return { ...normalizeAppearance(mirror?.theme === theme ? mirror : { theme }), theme };
}

/** Paint the look and keep the boot mirror in step. */
export function applyAppearance(appearance: Appearance): void {
  const root = document.documentElement;
  const theme = paletteMode(activePalette(appearance));
  const tokens = paletteTokens(appearance);

  root.dataset.theme = theme;
  root.dataset.corners = appearance.cardCorners;
  for (const name of [...root.style])
    if (name.startsWith('--') && !(name in tokens)) root.style.removeProperty(name);
  for (const [name, value] of Object.entries(tokens)) root.style.setProperty(name, value);
  // Chromium keys the canvas, native scrollbars and form controls off
  // color-scheme — the parts our own CSS can't reach.
  root.style.colorScheme = theme;
  root.style.backgroundColor = 'var(--color-space)';

  try {
    localStorage.setItem(MIRROR_KEY, JSON.stringify({ ...appearance, theme, tokens }));
  } catch {
    // Storage can be unavailable; the look still applies for this session and
    // the next launch simply starts from the default until settings load.
  }
}
