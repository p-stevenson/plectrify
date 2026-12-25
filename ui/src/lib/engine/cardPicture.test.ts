import { beforeEach, describe, expect, it, vi } from 'vitest';
import { asCardPicture } from './moduleAppearance';
import { rigSignature } from './rigSignature';
import type { CardPicture } from './moduleAppearance';
import type { RackModule } from './types';

const store = new Map<string, string>();
const globals = globalThis as unknown as Record<string, unknown>;
globals.localStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
};
globals.location = { search: '' };
globals.document = { createElement: () => ({ getContext: () => null }) };
globals.window = { setInterval: () => 0, setTimeout };

const { MockEngine } = await import('./MockEngine');

const ID = '0123456789abcdef0123456789abcdef';
const picture: CardPicture = { id: ID, width: 600, height: 400 };

describe('asCardPicture', () => {
  it('admits what the engine sends', () => {
    expect(asCardPicture({ ...picture, requestId: 'q1' })).toEqual(picture);
  });

  it('refuses an id that is not one, since it becomes part of an address', () => {
    expect(asCardPicture({ ...picture, id: '../settings' })).toBeUndefined();
    expect(asCardPicture({ ...picture, id: ID.toUpperCase() })).toBeUndefined();
    expect(asCardPicture({ ...picture, width: 0 })).toBeUndefined();
    expect(asCardPicture({ id: ID })).toBeUndefined();
    expect(asCardPicture(null)).toBeUndefined();
    expect(asCardPicture('x')).toBeUndefined();
  });
});

describe('rigSignature', () => {
  it('changes with the card picture, and only then', () => {
    const module: RackModule = {
      id: 'm1',
      name: 'Amp',
      bypassed: false,
      params: [],
      availableParams: [],
    };
    const sign = (m: RackModule) => rigSignature([m], { groups: [] }, []);
    expect(sign({ ...module, cardPicture: undefined })).toBe(sign(module));
    expect(sign({ ...module, cardPicture: picture })).not.toBe(sign(module));
  });
});

describe('a card picture', () => {
  let engine: InstanceType<typeof MockEngine>;
  let rack: RackModule[] = [];

  beforeEach(() => {
    store.clear();
    engine = new MockEngine();
    engine.subscribeRack((next) => (rack = next));
    engine.insertModule('Mock Amp', { serialPosition: 0 });
    engine.insertModule('Mock Amp', { serialPosition: 1 });
  });

  it('belongs to the captured card alone, and can be cleared', async () => {
    expect(await engine.captureCardPicture(rack[0].id)).toBeNull();
    expect(rack[0].cardPicture).toBeDefined();
    expect(rack[1].cardPicture).toBeUndefined();

    engine.clearCardPicture(rack[0].id);
    expect(rack[0].cardPicture).toBeUndefined();
  });

  it('travels with a patch, and a patch without one takes it away', async () => {
    const plain = await engine.savePatch(rack[0].id, 'Plain');
    await engine.captureCardPicture(rack[0].id);
    const taken = rack[0].cardPicture;
    const drive = await engine.savePatch(rack[0].id, 'Drive');

    engine.loadPatch(rack[1].id, drive!);
    expect(rack[1].cardPicture).toEqual(taken);
    engine.loadPatch(rack[1].id, plain!);
    expect(rack[1].cardPicture).toBeUndefined();
  });

  it('comes with a patch dropped into a gap or onto another module', async () => {
    await engine.captureCardPicture(rack[0].id);
    const taken = rack[0].cardPicture;
    const drive = await engine.savePatch(rack[0].id, 'Drive');

    const added = engine.insertModule('Mock Amp', { serialPosition: 2 }, drive!);
    expect(rack.find((m) => m.id === added)?.cardPicture).toEqual(taken);
    const swapped = engine.replaceModule(rack[1].id, 'Mock Amp', drive!);
    expect(rack.find((m) => m.id === swapped)?.cardPicture).toEqual(taken);
  });

  it('is deleted with the last rig or patch using it, and not before', async () => {
    await engine.captureCardPicture(rack[0].id);
    const { id } = rack[0].cardPicture!;
    const patch = await engine.savePatch(rack[0].id, 'Drive');
    const rig = await engine.saveRig('Lead');

    engine.deletePatch(patch!);
    engine.clearCardPicture(rack[0].id);
    expect(engine.cardPictureUrl(id)).toBeDefined();
    engine.deleteRig(rig!);
    expect(engine.cardPictureUrl(id)).toBeUndefined();
  });

  it('goes once a deleted rig has left the rack', async () => {
    await engine.captureCardPicture(rack[0].id);
    const { id } = rack[0].cardPicture!;
    const rig = await engine.saveRig('Lead');
    let changes = 0;
    engine.subscribeCardPictureUse(() => changes++);

    engine.deleteRig(rig!);
    expect(changes).toBeGreaterThan(0);
    expect(engine.cardPictureUrl(id)).toBeDefined();
    engine.removeModule(rack[0].id);
    expect(engine.cardPictureUrl(id)).toBeUndefined();
  });

  it('counts as unused once retaken, and can then be cleared', async () => {
    await engine.captureCardPicture(rack[0].id);
    const old = rack[0].cardPicture!.id;
    expect((await engine.unusedCardPictures())?.count).toBe(0);
    await engine.captureCardPicture(rack[0].id);
    expect((await engine.unusedCardPictures())?.count).toBe(1);

    expect((await engine.unusedCardPictures(true))?.count).toBe(0);
    expect(engine.cardPictureUrl(old)).toBeUndefined();
    expect(engine.cardPictureUrl(rack[0].cardPicture!.id)).toBeDefined();
  });
});

describe('a card picture in the real engine', () => {
  it('comes back with its rig, and with a patch dropped in as a new module', async () => {
    const files: Record<string, string> = {};
    const sent: [string, Record<string, unknown>][] = [];
    const handlers = new Map<string, ((data: unknown) => void)[]>();
    const emit = (id: string, data: unknown) => handlers.get(id)?.forEach((fn) => fn(data));
    const node = (id: string) => ({ id, name: 'TONEX', bypassed: false, availableParams: [] });
    let live = 'm1';
    let revision = 0;
    const pushRack = () =>
      emit('rackChanged', {
        revision: String(++revision),
        modules: [node(live)],
        routing: { groups: [] },
      });

    const answers: Record<string, (p: Record<string, unknown>) => [string, object]> = {
      readFile: ({ path }) => [
        'fileRead',
        { ok: String(path) in files, text: files[String(path)] ?? '' },
      ],
      writeFile: ({ path, text }) => {
        files[String(path)] = String(text);
        return ['fileWritten', { ok: true }];
      },
      listFiles: () => ['filesListed', { names: [], dirs: [] }],
      captureCardPicture: () => ['cardPictureCaptured', picture],
      deleteDocument: ({ inUse }) => ['documentDeleted', { kept: inUse as string[] }],
      unusedCardPictures: () => ['unusedCardPictures', { count: 0, bytes: 0 }],
      captureModuleState: () => ['moduleStateCaptured', { ok: true, state: 'QQ==' }],
      captureRig: () => [
        'rigCaptured',
        { rack: [{ id: live, description: '<P/>', state: 'QQ==', bypassed: false }] },
      ],
      applyRig: ({ rack }) => {
        live = (rack as { clientId: string }[])[0].clientId;
        pushRack();
        return ['rigApplied', { failures: [] }];
      },
    };
    const backend = {
      addEventListener: (id: string, fn: (data: unknown) => void) =>
        handlers.set(id, [...(handlers.get(id) ?? []), fn]),
      removeEventListener: () => {},
      emitEvent: (id: string, payload: Record<string, unknown>) => {
        if (id === 'insertModule') {
          live = String(payload.clientId);
          pushRack();
        }
        sent.push([id, payload]);
        const answer = answers[id]?.(payload);
        if (answer)
          queueMicrotask(() => emit(answer[0], { ...answer[1], requestId: payload.requestId }));
      },
    };
    globals.window = {
      setInterval: () => 0,
      setTimeout,
      __JUCE__: {
        backend,
        initialisationData: { host: ['standalone'], cardPictures: ['juce://x/card-pictures/'] },
      },
    };

    const { JuceEngine } = await import('./JuceEngine');
    const engine = new JuceEngine();
    let rack: RackModule[] = [];
    engine.subscribeRack((next) => (rack = next));
    await engine.settingsReady();
    await new Promise((resolve) => setTimeout(resolve, 100));
    pushRack();

    expect(await engine.captureCardPicture('m1')).toBeNull();
    expect(engine.cardPictureUrl(ID)).toBe(`juce://x/card-pictures/${ID}.jpg`);
    const rigId = await engine.saveRig('Lead');
    const rigFile = Object.keys(files).find((path) => path.endsWith('.rig'))!;
    expect(JSON.parse(files[rigFile]).modules[0].cardPicture).toEqual(picture);

    engine.clearCardPicture('m1');
    expect(rack[0].cardPicture).toBeUndefined();
    expect(await engine.loadRig(rigId!)).toBe(true);
    expect(rack[0].cardPicture).toEqual(picture);

    const patchId = await engine.savePatch(rack[0].id, 'Lead');
    const added = engine.insertModule('TONEX', { serialPosition: 0 }, patchId!);
    expect(rack[0].id).toBe(added);
    expect(rack[0].cardPicture).toEqual(picture);

    engine.deletePatch(patchId!);
    engine.deleteRig(rigId!);
    expect(sent.filter(([id]) => id === 'deleteDocument')).toMatchObject([
      ['deleteDocument', { inUse: [ID] }],
      ['deleteDocument', { path: rigFile, inUse: [ID] }],
    ]);

    const sweeps = () => sent.filter(([id]) => id === 'unusedCardPictures');
    expect(sweeps()).toEqual([]);
    engine.clearCardPicture(added!);
    await vi.waitFor(() => expect(sweeps()).toHaveLength(1), 5000);
    expect(sweeps()[0][1]).toMatchObject({ clear: true, only: [ID], inUse: [] });
  }, 15_000);
});
