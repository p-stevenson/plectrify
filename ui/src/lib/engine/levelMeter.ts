/** The page's half of the engine's LevelMeter (`Source/audio/LevelMeter.h`). */

/** Left and right, in dB. Identical when the signal is mono. */
export type StereoDb = readonly [number, number];

export interface MeterReading {
  /** Highest peak since the previous reading. */
  peakDb: StereoDb;
  /** RMS over about 300 ms. */
  rmsDb: StereoDb;
  /** RMS over the last 3 seconds. */
  averageDb: StereoDb;
  /** Short-term loudness (3 s), both channels summed. */
  lufs: number;
  stereo: boolean;
}

/** Levels remembered by Hold, to compare the live ones against. */
export interface HeldLevels {
  averageDb: number;
  lufs: number;
}

export const SILENCE_DB = -100;

/** Where the bars change colour. */
export const METER_FLOOR_DB = -60;
export const METER_WARM_DB = -12;
export const METER_OVER_DB = -3;
export const METER_CLIP_DB = -0.1;

export const SILENT_METER: MeterReading = {
  peakDb: [SILENCE_DB, SILENCE_DB],
  rmsDb: [SILENCE_DB, SILENCE_DB],
  averageDb: [SILENCE_DB, SILENCE_DB],
  lufs: SILENCE_DB,
  stereo: false,
};

/** How many values an encoded reading holds. */
export const METER_FIELDS = 8;

/** Reads the status tick's encoding: peak, RMS and average as left and right,
    then LUFS and a stereo flag. Null when it is malformed. */
export function decodeMeter(encoded: unknown): MeterReading | null {
  if (typeof encoded !== 'string') return null;
  const fields = encoded.split(',').map(Number);
  if (fields.length !== METER_FIELDS || !fields.every(Number.isFinite)) return null;
  const [peakL, peakR, rmsL, rmsR, averageL, averageR, lufs, stereo] = fields;
  return {
    peakDb: [peakL, peakR],
    rmsDb: [rmsL, rmsR],
    averageDb: [averageL, averageR],
    lufs,
    stereo: stereo === 1,
  };
}

export const isSilent = (db: number) => db <= SILENCE_DB + 1;

/** The two channels' average power as one level. Equal channels read as either. */
export function combinedDb([left, right]: StereoDb): number {
  return 10 * Math.log10((10 ** (left / 10) + 10 ** (right / 10)) / 2);
}

export const louderDb = (levels: StereoDb) => Math.max(...levels);

/** Null when there is no signal to hold. */
export function holdLevels(reading: MeterReading): HeldLevels | null {
  const averageDb = combinedDb(reading.averageDb);
  if (isSilent(averageDb) || isSilent(reading.lufs)) return null;
  return { averageDb, lufs: reading.lufs };
}

/** A level's place on the bar, from 0 to 1. */
export const meterPosition = (db: number) =>
  Math.max(0, Math.min(1, (db - METER_FLOOR_DB) / -METER_FLOOR_DB));

export const formatLevel = (db: number, digits = 1) =>
  isSilent(db) ? '–' : withMinus(db.toFixed(digits));

/** The change since Hold, or a dash when either side is missing. */
export function formatDifference(live: number, held: number | undefined): string {
  if (held === undefined || isSilent(live)) return '–';
  const text = (live - held).toFixed(1);
  if (Number(text) === 0) return '0.0';
  return live > held ? `+${text}` : withMinus(text);
}

const withMinus = (text: string) =>
  Number(text) === 0 ? text.replace('-', '') : text.replace('-', '−');
