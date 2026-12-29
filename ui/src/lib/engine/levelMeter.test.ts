import { describe, expect, it } from 'vitest';
import {
  combinedDb,
  decodeMeter,
  formatDifference,
  formatLevel,
  holdLevels,
  meterPosition,
  SILENT_METER,
} from './levelMeter';

describe('level meter', () => {
  it('decodes the engine’s reading', () => {
    expect(decodeMeter('-6.00,-7.50,-15.00,-16.00,-17.00,-18.00,-14.20,1')).toEqual({
      peakDb: [-6, -7.5],
      rmsDb: [-15, -16],
      averageDb: [-17, -18],
      lufs: -14.2,
      stereo: true,
    });
  });

  it.each([undefined, '', '1,2,3', '-6,-6,-9,-9,nan,-9,-9,0'])('rejects %o', (encoded) =>
    expect(decodeMeter(encoded)).toBeNull(),
  );

  it('averages the power of two channels', () => {
    expect(combinedDb([-20, -20])).toBeCloseTo(-20);
    expect(combinedDb([-20, -100])).toBeCloseTo(-23.01, 1);
  });

  it('holds nothing while there is no signal', () => {
    expect(holdLevels(SILENT_METER)).toBeNull();
    expect(holdLevels({ ...SILENT_METER, averageDb: [-20, -20], lufs: -18 })).toEqual({
      averageDb: expect.closeTo(-20),
      lufs: -18,
    });
  });

  it('shows levels and differences', () => {
    expect(formatLevel(-18.24)).toBe('−18.2');
    expect(formatLevel(-0.02)).toBe('0.0');
    expect(formatLevel(-100)).toBe('–');
    expect(formatDifference(-16, -18.1)).toBe('+2.1');
    expect(formatDifference(-19, -18)).toBe('−1.0');
    expect(formatDifference(-18.02, -18)).toBe('0.0');
    expect(formatDifference(-100, -18)).toBe('–');
    expect(formatDifference(-18, undefined)).toBe('–');
  });

  it('keeps positions on the bar', () => {
    expect([-100, -60, -30, 0, 6].map(meterPosition)).toEqual([0, 0, 0.5, 1, 1]);
  });
});
