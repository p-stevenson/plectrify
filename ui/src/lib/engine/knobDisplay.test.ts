import { describe, expect, it } from 'vitest';
import {
  asKnobDisplay,
  fittingRanges,
  knobReadout,
  knobScale,
  knobZero,
  parseReading,
  probeValue,
  READOUT_PRESETS,
  readoutKind,
  scaleAgrees,
  snapToStep,
  stepBy,
} from './knobDisplay';

/** A plugin's text across 0..1, as the engine samples it. */
const table = (text: (v: number) => string) => Array.from({ length: 257 }, (_, i) => text(i / 256));
const db = (v: number) => `${(v * 48 - 24).toFixed(1)} dB`;

describe('asKnobDisplay', () => {
  it('keeps usable settings and drops the rest', () => {
    expect(asKnobDisplay({ min: -24, max: 24, decimals: 9, unit: ' dB ', step: 0.5 })).toEqual({
      min: -24,
      max: 24,
      decimals: 3,
      unit: 'dB',
      step: 0.5,
    });
    expect(asKnobDisplay({ min: 5, max: 5, step: -1, unit: ' ' })).toBeUndefined();
    expect(asKnobDisplay({ min: 5 })).toBeUndefined();
    for (const value of [null, 'x', 3, {}]) expect(asKnobDisplay(value)).toBeUndefined();
  });
});

describe('parseReading', () => {
  it('reads numbers the ways plugins write them', () => {
    expect(parseReading('-6.0 dB')).toEqual({ number: -6, digits: '-6.0', suffix: 'dB' });
    expect(parseReading('−3,5')?.number).toBe(-3.5);
    expect(parseReading('20,000 Hz')?.number).toBe(20000);
    expect(parseReading('0,500')?.number).toBe(0.5);
    expect(parseReading('4:1')?.suffix).toBe(':1');
    expect(parseReading('-inf dB')).toBeUndefined();
  });
});

describe('knobReadout', () => {
  it('fills in a unit the plugin left out, and only then', () => {
    expect(knobReadout(0.5, '-6.0', undefined, 'dB')).toBe('-6.0 dB');
    expect(knobReadout(0.5, '-6.0 dB', undefined, 'dB')).toBe('-6.0 dB');
    expect(knobReadout(0.5, '50', undefined, '%')).toBe('50%');
    expect(knobReadout(0.5, 'Off', undefined, 'dB')).toBe('Off');
    expect(knobReadout(0.5, undefined, undefined, 'dB')).toBeUndefined();
  });

  it('shows the user’s own range and decimals', () => {
    expect(knobReadout(0.25, '0.25', READOUT_PRESETS.db)).toBe('-12.0 dB');
    expect(knobReadout(0.5, '0.5', READOUT_PRESETS.percent)).toBe('50%');
    expect(knobReadout(0.55, '0.55', READOUT_PRESETS.ten)).toBe('5.5');
    expect(knobReadout(0.4999, '', READOUT_PRESETS.db)).toBe('0.0 dB');
    expect(knobReadout(0.5, '-6.0234 dB', { decimals: 1 })).toBe('-6.0 dB');
  });
});

describe('knobScale', () => {
  it('finds a typed value that the plugin then reads back', () => {
    const tapers = [db, (v: number) => `${(20 * 1000 ** v).toFixed(0)} Hz`];
    const typed = [
      ['-6.3 dB', '-6.3', '24', '-24'],
      ['1000', '440 Hz', '1.2k'],
    ];
    const reads = [
      ['-6.3 dB', '-6.3 dB', '24.0 dB', '-24.0 dB'],
      ['1000 Hz', '440 Hz', '1200 Hz'],
    ];
    tapers.forEach((text, i) => {
      const scale = knobScale(undefined, table(text))!;
      expect(typed[i].map((t) => text(scale.parse(t)!))).toEqual(reads[i]);
    });
  });

  it('takes a bare number in the unit shown when the plugin mixes units', () => {
    const text = (v: number) => {
      const hz = 100 + v * 9900;
      return hz < 1000 ? `${hz.toFixed(0)} Hz` : `${(hz / 1000).toFixed(2)} kHz`;
    };
    const scale = knobScale(undefined, table(text))!;
    expect(text(scale.parse('5', '2.00 kHz')!)).toBe('5.00 kHz');
    expect(text(scale.parse('500 Hz', '2.00 kHz')!)).toBe('500 Hz');
  });

  it('allows words at the ends and refuses anything else', () => {
    const texts = ['-inf dB', '-20 dB', '-10 dB', '0 dB'];
    expect(knobScale(undefined, texts)?.parse('-inf dB')).toBe(0);
    expect(knobScale(undefined, texts)?.parse('-10')).toBeCloseTo(2 / 3);
    expect(knobScale(undefined, texts)?.parse('loud')).toBeUndefined();
    expect(knobScale(undefined, ['Room', 'Hall', 'Plate'])).toBeUndefined();
    expect(knobScale(undefined, ['50 L', '0 C', '50 R'])).toBeUndefined();
    expect(knobScale(undefined, ['1 dB', '3 dB', '2 dB'])).toBeUndefined();
    expect(knobScale(undefined, undefined)).toBeUndefined();
  });

  it('uses the user’s range, clamped', () => {
    const scale = knobScale(READOUT_PRESETS.ten, undefined)!;
    expect(scale.parse('6.5')).toBeCloseTo(0.65);
    expect(scale.parse('99')).toBe(1);
  });
});

describe('a plugin whose table is no use', () => {
  it('is caught when the table disagrees with what the plugin shows', () => {
    const scale = knobScale(undefined, table(db))!;
    expect(scaleAgrees(scale, 0.25, '-12.0 dB')).toBe(true);
    expect(scaleAgrees(scale, 0.25, '25.0')).toBe(false);
    expect(scaleAgrees(scale, 0, '-inf dB')).toBe(true);
    const coarse = knobScale(
      undefined,
      table((v) => `${Math.round(v * 4)}`),
    )!;
    expect(scaleAgrees(coarse, 0.37, '1')).toBe(true);
  });

  it('has its range recognised from what it shows', () => {
    expect(fittingRanges(0.4, '40 %')).toEqual([{ min: 0, max: 100 }]);
    expect(fittingRanges(0.5, '0%')).toEqual([{ min: -100, max: 100 }]);
    expect(fittingRanges(0.72, '7.2')).toEqual([{ min: 0, max: 10 }]);
    expect(fittingRanges(0.72, '0.72')).toEqual([{ min: 0, max: 1 }]);
    for (const text of ['0.0 dB', '440 Hz', 'Room', undefined])
      expect(fittingRanges(0.5, text)).toEqual([]);
  });

  it('is told apart from others by a small move when several ranges fit', () => {
    for (const { min, max } of [
      { min: 0, max: 1 },
      { min: 0, max: 10 },
      { min: -10, max: 10 },
      { min: 0, max: 100 },
    ])
      for (const value of [0, 0.5, 1]) {
        const reads = (v: number) => (min + v * (max - min)).toFixed(max === 1 ? 2 : 1);
        const fits = fittingRanges(value, reads(value));
        const probe = probeValue(value, 0.7, fits);
        expect(probe).toBeGreaterThanOrEqual(0);
        expect(probe).toBeLessThanOrEqual(1);
        expect(fittingRanges(probe, reads(probe), fits)).toEqual([{ min, max }]);
      }
  });
});

it('finds zero only on a scale with both signs', () => {
  expect(knobZero(READOUT_PRESETS.db)).toBe(0.5);
  expect(knobZero(READOUT_PRESETS.ten)).toBeUndefined();
  expect(knobZero(undefined, table(db))).toBeCloseTo(0.5);
  expect(knobZero(undefined, ['-inf dB', '-20 dB', '0 dB', '20 dB'])).toBeCloseTo(2 / 3);
  expect(knobZero(undefined, ['Room', 'Hall'])).toBeUndefined();
});

describe('stepping', () => {
  const scale = knobScale(READOUT_PRESETS.db, undefined)!;
  const at = (value: number) => scale.toNumber(value);

  it('lands on multiples and keeps both ends in reach', () => {
    expect(at(snapToStep(scale.toValue(-6.3), 0.5, scale))).toBeCloseTo(-6.5);
    expect(snapToStep(1, 5, scale)).toBe(1);
    expect(snapToStep(0, 5, scale)).toBe(0);
  });

  it('moves one step at a time, from on or off the grid', () => {
    expect(at(stepBy(scale.toValue(-6), 1, 0.5, scale))).toBeCloseTo(-5.5);
    expect(at(stepBy(scale.toValue(-6), -1, 0.5, scale))).toBeCloseTo(-6.5);
    expect(at(stepBy(scale.toValue(-6.3), 1, 0.5, scale))).toBeCloseTo(-6);
    expect(stepBy(1, 1, 0.5, scale)).toBe(1);
  });

  it('never sticks when working from a plugin’s rounded text', () => {
    const plugin = knobScale(undefined, table(db))!;
    let value = 0;
    for (let i = 0; i < 96; i++) value = stepBy(value, 1, 0.5, plugin);
    expect(value).toBe(1);
    for (let i = 0; i < 48; i++) value = stepBy(value, -1, 0.5, plugin);
    expect(db(value)).toBe('0.0 dB');
  });

  it('turns the right way when the plugin counts down', () => {
    const plugin = knobScale(
      undefined,
      table((v) => `${(10 - v * 10).toFixed(1)}`),
    )!;
    expect(stepBy(0.5, 1, 1, plugin)).toBeCloseTo(0.6);
  });
});

it('recognises which readout the settings amount to', () => {
  expect(readoutKind()).toBe('plugin');
  expect(readoutKind({ step: 1 })).toBe('plugin');
  expect(readoutKind(READOUT_PRESETS.db)).toBe('db');
  expect(readoutKind(READOUT_PRESETS.percent)).toBe('percent');
  expect(readoutKind(READOUT_PRESETS.ten)).toBe('ten');
  expect(readoutKind({ min: 1, max: 11 })).toBe('custom');
});
