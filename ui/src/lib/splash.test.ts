import { describe, expect, it } from 'vitest';
import { contrast, normalizeAppearance, PRESET_PALETTES } from './engine/palettes';
import { splashColorMatrix, splashColors } from './splash';

const LIGHT = {
  id: 'custom-light',
  name: 'Light',
  background: '#eff1f5',
  card: '#ffffff',
  text: '#4c4f69',
  accent: '#8839ef',
};

const themes = [...PRESET_PALETTES, LIGHT].map((palette) => ({
  name: palette.name,
  colors: splashColors(normalizeAppearance({ paletteId: palette.id, customPalettes: [LIGHT] })),
}));

function recolor(hex: string, matrix: number[]): number[] {
  const input = [...channels(hex).map((c) => c / 255), 1, 1];
  return [0, 1, 2].map(
    (row) => 255 * input.reduce((sum, c, i) => sum + c * matrix[row * 5 + i], 0),
  );
}

function channels(hex: string): number[] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

function expectClose(actual: number[], hex: string, tolerance: number): void {
  channels(hex).forEach((c, i) => expect(Math.abs(actual[i] - c)).toBeLessThanOrEqual(tolerance));
}

describe('splash colours', () => {
  it.each(themes)('draws the picture in the colours of $name', ({ colors }) => {
    const matrix = splashColorMatrix(colors);
    // The backdrop has to be exact, or the picture shows as a box.
    expectClose(recolor('#020305', matrix), colors.background, 0.01);
    expectClose(recolor('#00ffcc', matrix), colors.accent, 3);
    expectClose(recolor('#ffffff', matrix), colors.text, 3);
  });

  it.each(themes)('keeps the pick and wordmark readable in $name', ({ colors }) => {
    expect(contrast(colors.text, colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.accent, colors.background)).toBeGreaterThanOrEqual(4.5);
  });

  it('follows an accent override on the default theme', () => {
    const colors = splashColors(normalizeAppearance({ accentColor: '#ff8800' }));
    expect(colors).toEqual({ background: '#090a0d', accent: '#ff8800', text: '#ffffff' });
  });
});
