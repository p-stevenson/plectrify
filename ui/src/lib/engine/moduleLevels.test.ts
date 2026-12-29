import { describe, expect, it } from 'vitest';
import { decodeModuleLevels } from './moduleLevels';

describe('decodeModuleLevels', () => {
  it('files each reading under the module it names', () => {
    const levels = decodeModuleLevels(
      'm-1,-6,-6,-20,-20,-21,-21,-18,0,0;m-2,1.5,-3,-12,-15,-13,-16,-11,1,1',
    );
    expect(levels?.['m-1']).toMatchObject({ clipped: false, meter: { lufs: -18, stereo: false } });
    expect(levels?.['m-2']).toEqual({
      clipped: true,
      meter: {
        peakDb: [1.5, -3],
        rmsDb: [-12, -15],
        averageDb: [-13, -16],
        lufs: -11,
        stereo: true,
      },
    });
  });

  it('keeps an id that holds a comma whole', () => {
    expect(Object.keys(decodeModuleLevels('a,b,-6,-6,-20,-20,-21,-21,-18,0,0') ?? {})).toEqual([
      'a,b',
    ]);
  });

  it('reads an empty rack as no levels, and junk as nothing', () => {
    expect(decodeModuleLevels('')).toEqual({});
    expect(decodeModuleLevels(undefined)).toBeNull();
    expect(decodeModuleLevels('broken;m-1,nan,0;m-2,-6,-6,-20,-20,-21,-21,x,0,0')).toEqual({});
  });
});
