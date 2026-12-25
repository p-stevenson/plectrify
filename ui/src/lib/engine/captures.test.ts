import { describe, expect, it } from 'vitest';
import {
  browseCaptures,
  captureName,
  capturePlayer,
  captureTrail,
  isImpulseResponse,
  parseCaptureState,
  playsCaptures,
  searchCaptures,
  type CaptureFolder,
} from './captures';

const FOLDERS: CaptureFolder[] = [
  {
    path: 'D:\\NAM',
    files: ['Fender/Twin/Clean 10.nam', 'Fender/Twin/Clean 2.nam', 'Fender/Champ.nam', 'Zed.nam'],
    truncated: false,
  },
  { path: 'D:\\IRs', files: ['4x12 V30.WAV'], truncated: false },
];

describe('browseCaptures', () => {
  it('starts at the folders the user added', () => {
    const { folders, files } = browseCaptures(FOLDERS, null);
    expect(folders.map((f) => [f.name, f.count])).toEqual([
      ['NAM', 4],
      ['IRs', 1],
    ]);
    expect(files).toEqual([]);
  });

  it('shows subfolders and the folder’s own files', () => {
    const top = browseCaptures(FOLDERS, { folder: 'D:\\NAM', dir: '' });
    expect(top.folders.map((f) => [f.name, f.count])).toEqual([['Fender', 3]]);
    expect(top.files.map(captureName)).toEqual(['Zed']);

    const fender = browseCaptures(FOLDERS, top.folders[0].location);
    expect(fender.folders.map((f) => f.location.dir)).toEqual(['Fender/Twin/']);
    expect(fender.files.map((f) => f.file)).toEqual(['Fender/Champ.nam']);
  });

  it('sorts numbers by value', () => {
    const { files } = browseCaptures(FOLDERS, { folder: 'D:\\NAM', dir: 'Fender/Twin/' });
    expect(files.map(captureName)).toEqual(['Clean 2', 'Clean 10']);
  });

  it('is empty for a folder that has gone', () => {
    expect(browseCaptures(FOLDERS, { folder: 'E:\\', dir: '' })).toEqual({
      folders: [],
      files: [],
    });
  });
});

it('searches every folder, matching each word against the whole path', () => {
  expect(searchCaptures(FOLDERS, 'clean fender').map(captureName)).toEqual(['Clean 2', 'Clean 10']);
  expect(searchCaptures(FOLDERS, 'irs').map(captureName)).toEqual(['4x12 V30']);
  expect(searchCaptures(FOLDERS, '  ')).toEqual([]);
});

it('knows an impulse response by its extension', () => {
  expect(isImpulseResponse({ folder: '', file: '4x12.WAV' })).toBe(true);
  expect(isImpulseResponse({ folder: '', file: 'wav.nam' })).toBe(false);
});

it('leads back up from a subfolder', () => {
  expect(captureTrail({ folder: 'D:\\NAM', dir: 'Fender/Twin/' }).map((s) => s.name)).toEqual([
    'All folders',
    'NAM',
    'Fender',
    'Twin',
  ]);
});

it('picks Gateway over the open-source plugin, and nothing else', () => {
  const plugin = (name: string) => ({ id: name, name });
  expect(playsCaptures({ name: 'Neural Amp Modeler' })).toBe(true);
  expect(playsCaptures({ name: 'TONEX' })).toBe(false);
  expect(playsCaptures({ name: 'Gateway', format: 'legacy' })).toBe(false);
  expect(capturePlayer(['TONEX', 'NeuralAmpModeler', 'Gateway'].map(plugin))?.name).toBe('Gateway');
  expect(capturePlayer([plugin('TONEX')])).toBeUndefined();
});

it('ignores what it cannot read from the engine', () => {
  expect(parseCaptureState(undefined)).toEqual({ folders: [], scanning: false });
  expect(
    parseCaptureState({
      scanning: true,
      folders: [null, { path: 'D:\\NAM', files: ['a.nam', 3] }],
    }),
  ).toEqual({
    scanning: true,
    folders: [{ path: 'D:\\NAM', files: ['a.nam'], truncated: false }],
  });
});
