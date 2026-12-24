import { describe, expect, it } from 'vitest';
import { normalizeAppSettings } from './appSettings';
import {
  activePalette,
  contrast,
  copyPalette,
  MAX_CUSTOM_PALETTES,
  normalizeAppearance,
  paletteMode,
  paletteTokens,
  PRESET_PALETTES,
  windowColors,
  type Palette,
} from './palettes';

const custom = (change: Partial<Palette> = {}): Palette => ({
  id: 'custom-1',
  name: 'Mine',
  background: '#101010',
  card: '#202020',
  text: '#eeeeee',
  accent: '#ff8800',
  ...change,
});

const tokensOf = (palette: Palette) =>
  paletteTokens(normalizeAppearance({ paletteId: palette.id, customPalettes: [{ ...palette }] }));

const SURFACES = ['--color-space', '--color-chrome', '--color-panel', '--color-menu'];

function expectReadable(tokens: Record<string, string>) {
  for (const surface of SURFACES) {
    for (const text of [
      '--color-ink',
      '--color-muted',
      '--color-accent',
      '--color-warn',
      '--ink-hint',
    ])
      expect(contrast(tokens[text], tokens[surface]), `${text} on ${surface}`).toBeGreaterThan(
        4.49,
      );
    for (const fill of ['--color-danger', '--color-hot'])
      expect(contrast(tokens[fill], tokens[surface]), `${fill} on ${surface}`).toBeGreaterThan(
        2.99,
      );
  }
  expect(
    contrast(tokens['--chrome-control-active-text'], tokens['--chrome-control-active-bg']),
  ).toBeGreaterThan(4.49);
}

describe('palette tokens', () => {
  it("leaves the stylesheet's own themes alone", () => {
    for (const paletteId of ['plectrify-dark', 'plectrify-light']) {
      const appearance = normalizeAppearance({ paletteId });
      expect(paletteTokens(appearance)).toEqual({});
      expect(windowColors(appearance)).toBeNull();
    }
  });

  it('changes only the accent when only the accent was changed', () => {
    const tokens = paletteTokens(
      normalizeAppearance({ paletteId: 'plectrify-dark', accentColor: '#ff8800' }),
    );
    expect(tokens['--color-accent']).toBe('#ff8800');
    expect(tokens['--color-space']).toBeUndefined();
  });

  it.each(PRESET_PALETTES.slice(2).map((p) => [p.name, p] as const))(
    'keeps %s readable',
    (_, palette) => expectReadable(paletteTokens(normalizeAppearance({ paletteId: palette.id }))),
  );

  it.each([
    ['text the colour of the background', custom({ text: '#101010' })],
    ['a light card on a dark background', custom({ card: '#ffffff' })],
    ['a dark card on a light background', custom({ background: '#ffffff', card: '#000000' })],
    ['an accent the colour of the card', custom({ accent: '#202020' })],
    ['everything mid-grey', custom({ background: '#757575', card: '#777777', text: '#777777' })],
    ['everything a lighter grey', custom({ background: '#7c7c7c', card: '#707070' })],
  ])('keeps a custom theme readable with %s', (_, palette) => expectReadable(tokensOf(palette)));

  it('keeps a picked accent exact on solid fills', () => {
    const tokens = tokensOf(custom({ accent: '#202020' }));
    expect(tokens['--chrome-control-active-bg']).toBe('#202020');
  });
});

describe('appearance settings', () => {
  it('reads a settings file from before the presets', () => {
    expect(normalizeAppSettings({ theme: 'light' })).toMatchObject({
      paletteId: 'plectrify-light',
      theme: 'light',
      cardCorners: 'rounded',
    });
    expect(normalizeAppSettings({ theme: 'dark' }).paletteId).toBe('plectrify-dark');
  });

  it('takes light or dark from the palette, not from what was stored', () => {
    const settings = normalizeAppSettings({ theme: 'dark', paletteId: 'solarized-light' });
    expect(settings.theme).toBe('light');
    expect(settings.windowColors?.space).toBe('#eee8d5');
  });

  it('survives a save and a reload', () => {
    const settings = normalizeAppSettings({
      paletteId: 'custom-1',
      customPalettes: [custom()],
      cardCorners: 'square',
    });
    expect(normalizeAppSettings(JSON.parse(JSON.stringify(settings)))).toEqual(settings);
  });

  it('drops malformed custom themes and falls back when the chosen one is gone', () => {
    const appearance = normalizeAppearance({
      paletteId: 'custom-1',
      accentColor: 'red;',
      customPalettes: [custom({ card: 'url(x)' }), custom({ id: 'nord' })],
    });
    expect(appearance.customPalettes).toEqual([]);
    expect(appearance.accentColor).toBe('');
    expect(activePalette(appearance).id).toBe('plectrify-dark');
  });

  it('caps how many custom themes are kept', () => {
    const customPalettes = Array.from({ length: 60 }, (_, i) => custom({ id: `custom-${i}` }));
    expect(normalizeAppearance({ customPalettes }).customPalettes).toHaveLength(
      MAX_CUSTOM_PALETTES,
    );
  });

  it('copies a theme under a name of its own', () => {
    const nord = PRESET_PALETTES.find((p) => p.id === 'nord')!;
    const first = copyPalette(nord, []);
    const second = copyPalette(nord, [first]);
    expect([first.name, second.name]).toEqual(['My theme', 'My theme 2']);
    expect(first).toMatchObject({ background: nord.background, accent: nord.accent });
    expect(first.id).not.toBe(second.id);
    expect(normalizeAppearance({ customPalettes: [first] }).customPalettes).toEqual([first]);
  });

  it('calls each preset dark or light by its background', () => {
    const light = PRESET_PALETTES.filter((p) => paletteMode(p) === 'light').map((p) => p.id);
    expect(light).toEqual(['plectrify-light', 'catppuccin-latte', 'solarized-light']);
  });
});
