/**
 * How a knob reads, steps and takes typed values. A plugin parameter is always
 * 0..1 underneath; this turns that into the numbers the user sees, either from
 * the plugin's own text or from a range the user gave the knob. Nothing here
 * changes what the plugin does with a value.
 */

import type { KnobDisplay } from './types';

export const MAX_UNIT_LENGTH = 8;
export const MAX_DECIMALS = 3;
const DEFAULT_DECIMALS = 1;

/** Usable settings from user input or a stored file, or undefined when they
    leave the knob as the plugin has it. */
export function asKnobDisplay(value: unknown): KnobDisplay | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { min, max, decimals, unit, step } = value as Record<keyof KnobDisplay, unknown>;
  const display: KnobDisplay = {};
  if (isNumber(min) && isNumber(max) && min < max) {
    display.min = min;
    display.max = max;
  }
  if (isNumber(decimals))
    display.decimals = Math.max(0, Math.min(MAX_DECIMALS, Math.round(decimals)));
  if (typeof unit === 'string' && unit.trim())
    display.unit = unit.trim().slice(0, MAX_UNIT_LENGTH).trim();
  if (isNumber(step) && step > 0) display.step = step;
  return Object.keys(display).length > 0 ? display : undefined;
}

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

interface Reading {
  number: number;
  /** The number as it was written. */
  digits: string;
  /** Whatever follows it: "dB", "%", ":1". */
  suffix: string;
}

export function parseReading(text: string): Reading | undefined {
  const match = /^([+\-−]?)\s*(\d+(?:[.,]\d+)*|[.,]\d+)\s*(.*)$/.exec(text.trim());
  if (!match) return undefined;
  const [, sign, digits, suffix] = match;
  const thousands = /^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(digits);
  const number = Number(thousands ? digits.replaceAll(',', '') : digits.replace(',', '.'));
  if (!Number.isFinite(number)) return undefined;
  return {
    number: sign && sign !== '+' ? -number : number,
    digits: sign + digits,
    suffix: suffix.trim(),
  };
}

const joinUnit = (digits: string, unit = '') =>
  /^[a-z]/i.test(unit) ? `${digits} ${unit}` : digits + unit;

function toFixed(number: number, decimals: number): string {
  const digits = number.toFixed(decimals);
  return Number(digits) === 0 ? digits.replace('-', '') : digits;
}

/** What a knob or meter shows: the user's range where there is one, otherwise
    the plugin's text with its unit filled in if it left that out. */
export function knobReadout(
  value: number,
  text: string | undefined,
  display?: KnobDisplay,
  pluginUnit?: string,
): string | undefined {
  if (display?.min !== undefined && display.max !== undefined) {
    const number = display.min + value * (display.max - display.min);
    return joinUnit(toFixed(number, display.decimals ?? DEFAULT_DECIMALS), display.unit);
  }
  const reading = text ? parseReading(text) : undefined;
  if (!reading) return text;
  const unit = reading.suffix || display?.unit || pluginUnit?.trim();
  if (display?.decimals === undefined && unit === reading.suffix) return text;
  const digits =
    display?.decimals === undefined ? reading.digits : toFixed(reading.number, display.decimals);
  return joinUnit(digits, unit);
}

/** A knob's readable numbers, both ways. */
export interface KnobScale {
  min: number;
  max: number;
  toNumber: (value: number) => number;
  toValue: (number: number) => number;
  /** The knob value for something typed, or undefined when it is no reading.
      `shown` is the current readout, whose unit a bare number takes. */
  parse: (typed: string, shown?: string) => number | undefined;
}

const UNITS: Record<string, { base: string; factor: number }> = {
  '': { base: '', factor: 1 },
  k: { base: '', factor: 1000 },
  hz: { base: 'hz', factor: 1 },
  khz: { base: 'hz', factor: 1000 },
  ms: { base: 'ms', factor: 1 },
  s: { base: 'ms', factor: 1000 },
};

/** How many `reference` units one `typed` unit is worth. */
function unitRatio(typed: string, reference: string): number {
  const from = UNITS[typed.toLowerCase()];
  const to = UNITS[reference.toLowerCase()];
  if (!typed || !from) return 1;
  if (typed.toLowerCase() === 'k') return from.factor / (to?.factor ?? 1);
  return from.base === to?.base ? from.factor / to.factor : 1;
}

/** The scale a knob's numbers follow, or undefined when it has none: a plugin
    whose text is names, or whose table has not arrived. `texts` is the
    plugin's text sampled evenly across 0..1. */
export function knobScale(
  display: KnobDisplay | undefined,
  texts: string[] | undefined,
): KnobScale | undefined {
  if (display?.min === undefined || display.max === undefined) return pluginScale(texts);
  const { min, max, unit = '' } = display;
  const toValue = (number: number) => clamp01((number - min) / (max - min));
  return {
    min,
    max,
    toNumber: (value) => min + value * (max - min),
    toValue,
    parse: (typed) => {
      const reading = parseReading(typed);
      return reading && toValue(reading.number * unitRatio(reading.suffix, unit));
    },
  };
}

function pluginScale(texts: string[] | undefined): KnobScale | undefined {
  if (!texts || texts.length < 2) return undefined;
  const readings = texts.map(parseReading);
  // The ends may be words, such as "-inf" or "Off".
  const first = readings.findIndex((r) => r);
  const last = readings.findLastIndex((r) => r);
  const numeric = readings.slice(first, last + 1);
  if (first < 0 || !numeric.every((r) => r !== undefined)) return undefined;

  const suffixes = new Set(numeric.map((r) => r.suffix.toLowerCase()));
  const mixed = suffixes.size > 1;
  if (mixed && new Set([...suffixes].map((s) => UNITS[s]?.base ?? s)).size > 1) return undefined;
  const factorOf = (suffix: string) => (mixed ? (UNITS[suffix.toLowerCase()]?.factor ?? 1) : 1);

  const numbers = numeric.map((r) => r.number * factorOf(r.suffix));
  const lastIndex = numbers.length - 1;
  const direction = Math.sign(numbers[lastIndex] - numbers[0]);
  if (direction === 0) return undefined;
  if (numbers.some((n, i) => i > 0 && (n - numbers[i - 1]) * direction < 0)) return undefined;

  const valueAt = (index: number) => (first + index) / (texts.length - 1);
  const toNumber = (value: number) => {
    const index = Math.max(0, Math.min(lastIndex, value * (texts.length - 1) - first));
    const below = Math.floor(index);
    const above = Math.min(lastIndex, below + 1);
    return numbers[below] + (numbers[above] - numbers[below]) * (index - below);
  };
  const toValue = (number: number) => {
    if ((number - numbers[0]) * direction <= 0) return valueAt(0);
    if ((number - numbers[lastIndex]) * direction >= 0) return valueAt(lastIndex);
    const from = numbers.findIndex((n) => (n - number) * direction >= 0);
    const to = numbers.findLastIndex((n) => (n - number) * direction <= 0);
    // Rounded text repeats across several samples: aim for the middle of them.
    if (from <= to) return valueAt((from + to) / 2);
    return valueAt(to + (number - numbers[to]) / (numbers[from] - numbers[to]));
  };
  return {
    min: Math.min(numbers[0], numbers[lastIndex]),
    max: Math.max(numbers[0], numbers[lastIndex]),
    toNumber,
    toValue,
    parse: (typed, shown) => {
      const reading = parseReading(typed);
      if (!reading) {
        const word = typed.trim().toLowerCase();
        const index = texts.findIndex((t) => t.trim().toLowerCase() === word);
        return word && index >= 0 ? index / (texts.length - 1) : undefined;
      }
      const reference = (mixed && shown && parseReading(shown)?.suffix) || numeric[0].suffix;
      return toValue(reading.number * unitRatio(reading.suffix, reference) * factorOf(reference));
    },
  };
}

/** Whether a sampled scale still describes the plugin: it reads `text` at
    `value`. A plugin may ignore the value it is asked to format, or change what
    a parameter means after the table was taken. */
export function scaleAgrees(scale: KnobScale, value: number, text: string | undefined): boolean {
  const reading = text ? parseReading(text) : undefined;
  if (!reading) return true;
  const parsed = scale.parse(text!, text);
  if (parsed === undefined) return false;
  const tolerance = (scale.max - scale.min) * 0.02 + precisionOf(reading);
  return Math.abs(scale.toNumber(parsed) - scale.toNumber(value)) <= tolerance;
}

type Range = { min: number; max: number };

const COMMON_RANGES: Range[] = [1, 10, 100].flatMap((max) => [
  { min: 0, max },
  { min: -max, max },
]);

/** Which common ranges put the plugin's current text at the knob's current
    value: what is left to go on when its table is no use. Only bare numbers and
    percentages, since other units have no usual range. */
export function fittingRanges(
  value: number,
  text: string | undefined,
  among: Range[] = COMMON_RANGES,
): Range[] {
  const reading = text ? parseReading(text) : undefined;
  if (!reading || !['', '%'].includes(reading.suffix)) return [];
  return among.filter(
    ({ min, max }) =>
      (reading.suffix !== '%' || max === 100) &&
      Math.abs(min + value * (max - min) - reading.number) <= precisionOf(reading) * 1.01,
  );
}

/** Where to move a knob to tell several fitting ranges apart: towards the typed
    number, by the least any of them would. */
export function probeValue(value: number, number: number, ranges: Range[]): number {
  const smallestMove = 0.02;
  const moves = ranges
    .map(({ min, max }) => clamp01((number - min) / (max - min)) - value)
    .sort((a, b) => Math.abs(a) - Math.abs(b));
  if (Math.abs(moves[0]) >= smallestMove) return value + moves[0];
  const direction = Math.sign(moves[moves.length - 1]) || 1;
  const probe = value + direction * smallestMove;
  return probe > 1 || probe < 0 ? value - direction * smallestMove : probe;
}

/** Half of the last digit shown. */
function precisionOf(reading: Reading): number {
  const decimals = /[.,](\d+)$/.exec(reading.digits)?.[1].length ?? 0;
  return 0.5 / 10 ** decimals;
}

/** The knob value that reads 0, for a scale that runs either side of it. */
export function knobZero(display?: KnobDisplay, texts?: string[]): number | undefined {
  const scale = knobScale(display, texts);
  return scale && scale.min < 0 && scale.max > 0 ? scale.toValue(0) : undefined;
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

/** The knob value nearest `value` that lands on a multiple of `step`. Both ends
    of the range stay reachable. */
export function snapToStep(value: number, step: number, scale: KnobScale): number {
  return onStep(Math.round(scale.toNumber(value) / step), step, scale);
}

/** One step up or down from `value`, onto the next multiple of `step`. */
export function stepBy(value: number, direction: 1 | -1, step: number, scale: KnobScale): number {
  const steps = scale.toNumber(value) / step;
  // The slack keeps a value already on a step from counting as just short of it.
  const slack = 0.05;
  const rising = scale.toNumber(1) >= scale.toNumber(0) ? direction : -direction;
  const next = rising > 0 ? Math.floor(steps + slack) + 1 : Math.ceil(steps - slack) - 1;
  return onStep(next, step, scale);
}

const onStep = (steps: number, step: number, scale: KnobScale) =>
  scale.toValue(Math.max(scale.min, Math.min(scale.max, steps * step)));

/** The ready-made choices in a knob's settings. */
export type ReadoutKind = 'plugin' | 'db' | 'percent' | 'ten' | 'custom';

export const READOUT_PRESETS: Record<Exclude<ReadoutKind, 'plugin' | 'custom'>, KnobDisplay> = {
  db: { min: -24, max: 24, decimals: 1, unit: 'dB' },
  percent: { min: 0, max: 100, decimals: 0, unit: '%' },
  ten: { min: 0, max: 10, decimals: 1 },
};

/** Which choice a knob's settings amount to. */
export function readoutKind(display?: KnobDisplay): ReadoutKind {
  if (display?.min === undefined) return 'plugin';
  if (display.unit === 'dB') return 'db';
  if (display.min === 0 && display.max === 100 && display.unit === '%') return 'percent';
  if (display.min === 0 && display.max === 10 && !display.unit) return 'ten';
  return 'custom';
}
