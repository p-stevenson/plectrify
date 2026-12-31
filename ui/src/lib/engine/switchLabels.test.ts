import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Patch, RackModule } from './types';

const LABELS = { off: 'Jazz', on: 'Rock' };
const DISPLAY = { min: 0, max: 10, decimals: 1, step: 0.5 };
const store = new Map<string, string>();
const globals = globalThis as unknown as Record<string, unknown>;
globals.localStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
};
globals.location = { search: '' };
globals.document = { createElement: () => ({ getContext: () => null }) };

beforeEach(() => store.clear());

describe('switch labels in the mock engine', () => {
  it('come back with a patch, and go when the switch is remapped', async () => {
    globals.window = { setInterval: () => 0, setTimeout };
    const { MockEngine } = await import('./MockEngine');
    const engine = new MockEngine();
    let rack: RackModule[] = [];
    let patches: Patch[] = [];
    engine.subscribeRack((next) => (rack = next));
    engine.subscribePatches((next) => (patches = next));
    engine.insertModule('Mock Amp', { serialPosition: 0 });
    const module = rack[0];
    const mute = module.availableParams.find((p) => p.name === 'Mute')!;
    engine.addKnob(module.id, mute.index);
    const knob = () => rack[0].params[0];

    engine.setKnobSwitchLabels(module.id, knob().knobId, LABELS);
    const patchId = await engine.savePatch(module.id, 'Two voices');
    expect(patches.find((p) => p.id === patchId)?.knobs[0].switchLabels).toEqual(LABELS);

    engine.setKnobSwitchLabels(module.id, knob().knobId, { off: '', on: ' ' });
    expect(knob().switchLabels).toBeUndefined();
    engine.loadPatch(module.id, patchId!);
    expect(knob().switchLabels).toEqual(LABELS);

    engine.remapKnob(module.id, knob().knobId, module.availableParams[1].index);
    expect(knob().switchLabels).toBeUndefined();
  });

  it('go with a knob’s own readout, which behaves the same', async () => {
    globals.window = { setInterval: () => 0, setTimeout };
    const { MockEngine } = await import('./MockEngine');
    const engine = new MockEngine();
    let rack: RackModule[] = [];
    engine.subscribeRack((next) => (rack = next));
    engine.insertModule('Mock Amp', { serialPosition: 0 });
    const { id, availableParams } = rack[0];
    engine.addKnob(id, availableParams[0].index);
    const knob = () => rack[0].params[0];

    engine.setKnobDisplay(id, knob().knobId, DISPLAY);
    const patchId = await engine.savePatch(id, 'Zero to ten');
    engine.setKnobDisplay(id, knob().knobId, {});
    expect(knob().display).toBeUndefined();
    engine.loadPatch(id, patchId!);
    expect(knob().display).toEqual(DISPLAY);
    engine.remapKnob(id, knob().knobId, availableParams[1].index);
    expect(knob().display).toBeUndefined();
  });
});

describe('switch labels in the real engine', () => {
  it('survive saving and reloading a rig', async () => {
    vi.resetModules();
    const handlers = new Map<string, ((data: unknown) => void)[]>();
    const files: Record<string, string> = {};
    let live = 'm1';
    let revision = 0;
    const emit = (id: string, data: unknown) => handlers.get(id)?.forEach((fn) => fn(data));
    const pushRack = () =>
      emit('rackChanged', {
        revision: String(++revision),
        modules: [
          {
            id: live,
            name: 'Amp',
            bypassed: false,
            availableParams: [{ index: 0, name: 'Voice', defaultValue: 0, isBoolean: true }],
          },
        ],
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
    globals.window = {
      setInterval: () => 0,
      setTimeout,
      __JUCE__: {
        backend: {
          addEventListener: (id: string, fn: (data: unknown) => void) =>
            handlers.set(id, [...(handlers.get(id) ?? []), fn]),
          removeEventListener: () => {},
          emitEvent: (id: string, payload: Record<string, unknown>) => {
            const answer = answers[id]?.(payload);
            if (answer)
              queueMicrotask(() => emit(answer[0], { ...answer[1], requestId: payload.requestId }));
          },
        },
        initialisationData: { host: ['standalone'] },
      },
    };

    const { JuceEngine } = await import('./JuceEngine');
    const engine = new JuceEngine();
    let rack: RackModule[] = [];
    engine.subscribeRack((next) => (rack = next));
    await engine.settingsReady();
    await new Promise((resolve) => setTimeout(resolve, 100));
    pushRack();

    engine.addKnob('m1', 0);
    engine.setKnobSwitchLabels('m1', rack[0].params[0].knobId, LABELS);
    engine.setKnobDisplay('m1', rack[0].params[0].knobId, DISPLAY);
    const rigId = await engine.saveRig('Lead');
    engine.setKnobSwitchLabels('m1', rack[0].params[0].knobId, {});
    engine.setKnobDisplay('m1', rack[0].params[0].knobId, {});
    expect(rack[0].params[0].switchLabels).toBeUndefined();
    expect(await engine.loadRig(rigId!)).toBe(true);
    expect(rack[0].params[0].switchLabels).toEqual(LABELS);
    expect(rack[0].params[0].display).toEqual(DISPLAY);
  });
});
