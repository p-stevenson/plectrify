import { activePalette, paletteTokens, type Appearance } from './engine/palettes';
import { bootAppearance } from './theme';

/**
 * Plays and takes down the start-up splash screen that index.html puts up.
 *
 * index.html puts up only the backdrop: the animation is started here, by
 * `playSplash`, once the bundle has run, and main.ts mounts the app when it
 * has played. Both halves of that order are measured, not tidiness: in the
 * Linux web view, evaluating the bundle held the page's main thread for two
 * stalls of about 200 ms in its first 650 ms, and mounting the app and its
 * first engine round trips dropped frames for a second after that — the
 * opening strike of the animation, where it moves most, played at 15–20 fps.
 * With the main thread left alone it plays at 60 (Assets/Splashscreen/README.md).
 *
 * The splash comes down when its animation has played through and the app is
 * ready, whichever is later: a slow start holds the final frame. The page
 * passes the "ready" half by calling `dismissSplash` once the stored settings
 * have arrived. With no splash on the page (a reload, a DAW, a test) both
 * functions do nothing.
 *
 * The picture is a blend of three colours, which `splashColorMatrix` swaps for
 * the theme's background, accent and text. The theme is the one the last
 * session left, since the stored settings have not arrived yet.
 */

/** How long the fade-out takes; index.html's transition says the same. */
const FADE_MS = 280;
/** If the picture has not even started by the time the app is ready, give it
    this long before giving up on it, rather than holding a blank screen. */
const LOAD_GRACE_MS = 1500;

/** The picture's own backdrop, `dark` in Assets/Splashscreen/render.py. Its
    pick is #00ffcc and its lettering near-white. */
const SOURCE_BACKDROP = { red: 0x02 / 255, green: 0x03 / 255 };

export function splashColors(appearance: Appearance) {
  const palette = activePalette(appearance);
  // Empty for the stylesheet's own theme, whose palette has its exact colours.
  const tokens = paletteTokens(appearance);
  return {
    background: tokens['--color-space'] ?? palette.background,
    accent: tokens['--color-accent'] ?? palette.accent,
    text: tokens['--color-ink'] ?? palette.text,
  };
}

/**
 * The feColorMatrix that redraws the picture in a theme's colours. Red is
 * found only in the white parts and green in both white and mint, so for each
 * output channel: background + red * (text - accent) + green * (accent - background).
 */
export function splashColorMatrix(colors: ReturnType<typeof splashColors>): number[] {
  const rows = [1, 3, 5].flatMap((at) => {
    const channel = (hex: string) => parseInt(hex.slice(at, at + 2), 16) / 255;
    const background = channel(colors.background);
    const accent = channel(colors.accent);
    const red = channel(colors.text) - accent;
    const green = accent - background;
    const offset = background - SOURCE_BACKDROP.red * red - SOURCE_BACKDROP.green * green;
    return [red, green, 0, 0, offset];
  });
  return [...rows, 0, 0, 0, 1, 0];
}

function applyThemeColors(splash: HTMLElement, img: HTMLImageElement): void {
  const colors = splashColors(bootAppearance());
  splash.style.backgroundColor = colors.background;
  splash.insertAdjacentHTML(
    'beforeend',
    `<svg width="0" height="0" style="position:absolute">
      <filter id="splash-colors" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
        <feColorMatrix values="${splashColorMatrix(colors).join(' ')}" />
      </filter>
    </svg>`,
  );
  img.style.filter = 'url(#splash-colors)';
}

/**
 * Starts the animation and resolves once it has played, so the app can mount
 * behind a finished picture. Resolves at once with no splash on the page, and
 * without waiting further if the picture fails or has not loaded within
 * `LOAD_GRACE_MS`: the splash is never a reason for the app not to start.
 */
export function playSplash(doc: Document = document): Promise<void> {
  const splash = doc.getElementById('splash');
  const img = splash?.querySelector('img');
  const src = splash?.dataset.src;
  if (!splash || !img || !src) return Promise.resolve();
  applyThemeColors(splash, img);
  return new Promise((resolve) => {
    const grace = setTimeout(resolve, LOAD_GRACE_MS);
    img.onload = () => {
      clearTimeout(grace);
      // The animation's clock starts when its first frame can be drawn.
      splash.dataset.shownAt = String(performance.now());
      img.style.opacity = '1';
      // A still (reduced motion) has no frames to drop: mount right away.
      if (splash.dataset.still) resolve();
      else setTimeout(resolve, Number(splash.dataset.duration ?? 0));
    };
    img.onerror = () => {
      clearTimeout(grace);
      splash.dataset.failed = '1';
      resolve();
    };
    img.src = src;
  });
}

export function dismissSplash(doc: Document = document): void {
  const splash = doc.getElementById('splash');
  if (!splash || splash.dataset.leaving) return;
  splash.dataset.leaving = '1';
  const readyAt = performance.now();

  const remove = () => {
    splash.style.opacity = '0';
    setTimeout(() => splash.remove(), FADE_MS);
  };
  const wait = () => {
    if (splash.dataset.failed) return remove();
    const shownAt = Number(splash.dataset.shownAt);
    if (!shownAt) {
      if (performance.now() - readyAt > LOAD_GRACE_MS) return remove();
      setTimeout(wait, 50);
      return;
    }
    const left = shownAt + Number(splash.dataset.duration ?? 0) - performance.now();
    if (left > 0) setTimeout(remove, left);
    else remove();
  };
  wait();
}
