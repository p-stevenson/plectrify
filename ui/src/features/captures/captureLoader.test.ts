import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EngineBridge } from '../../lib/engine/EngineBridge';
import type { PluginInfo, RackModule } from '../../lib/engine/types';
import { CaptureLoader } from './captureLoader.svelte';

const FILE = { folder: 'D:\\NAM', file: 'Clean.nam' };
const module = (id: string, name = 'Gateway', laneId?: string) =>
  ({ id, name, laneId }) as RackModule;

describe('CaptureLoader', () => {
  let modules: RackModule[];
  let plugins: PluginInfo[];
  const engine = {
    insertModule: vi.fn(() => 'new'),
    replaceModule: vi.fn(() => 'new'),
    loadCapture: vi.fn(async (): Promise<string | null> => null),
  };
  let loader: CaptureLoader;

  beforeEach(() => {
    vi.clearAllMocks();
    modules = [];
    plugins = [{ id: 'gw', name: 'Gateway' }];
    loader = new CaptureLoader(engine as unknown as EngineBridge, () => ({ modules, plugins }));
  });

  it('loads into the card touched last, and otherwise the first', () => {
    modules = [module('tonex', 'TONEX'), module('a'), module('b')];
    loader.open(FILE);
    expect(engine.loadCapture).toHaveBeenLastCalledWith('a', FILE);
    loader.touch(modules[2]);
    loader.touch(modules[0]);
    loader.open(FILE);
    expect(engine.loadCapture).toHaveBeenLastCalledWith('b', FILE);
    expect(engine.insertModule).not.toHaveBeenCalled();
  });

  it('highlights the card touched last, and the card a capture loads into', () => {
    modules = [module('tonex', 'TONEX'), module('a'), module('b')];
    loader.touch(modules[2]);
    expect(loader.lastTouchedId).toBe('b');
    loader.touch(modules[0]);
    expect(loader.lastTouchedId).toBe('tonex');
    loader.open(FILE);
    expect(engine.loadCapture).toHaveBeenLastCalledWith('b', FILE);
    expect(loader.lastTouchedId).toBe('b');
  });

  it('adds one card at the end when there is none, however fast the clicks', () => {
    modules = [module('tonex', 'TONEX'), module('laned', 'TONEX', 'lane')];
    loader.open(FILE);
    loader.open(FILE);
    expect(engine.insertModule).toHaveBeenCalledExactlyOnceWith(
      'gw',
      { serialPosition: 1 },
      undefined,
      false,
    );
    expect(engine.loadCapture).toHaveBeenCalledTimes(2);
  });

  it('says so when no plugin can play the file', () => {
    plugins = [];
    loader.open(FILE);
    expect(loader.error).toContain('Gateway was not found');
    expect(engine.insertModule).not.toHaveBeenCalled();
  });

  it('marks what loaded, and reports what did not', async () => {
    await loader.loadInto('a', FILE);
    expect(loader.loaded).toBe('D:\\NAM|Clean.nam');
    engine.loadCapture.mockResolvedValueOnce('Damaged.');
    await loader.loadInto('a', { ...FILE, file: 'Bad.nam' });
    expect(loader.error).toBe('Damaged.');
    expect(loader.loaded).toBe('D:\\NAM|Clean.nam');
  });
});
