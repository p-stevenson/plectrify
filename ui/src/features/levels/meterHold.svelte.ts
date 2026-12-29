import { untrack } from 'svelte';
import {
  holdLevels,
  SILENCE_DB,
  type HeldLevels,
  type MeterReading,
  type StereoDb,
} from '../../lib/engine/levelMeter';
import type { ModuleLevels } from '../../lib/engine/types';

/** One meter's memory: its highest peak and the levels Hold remembered. */
export class MeterMemory {
  held = $state.raw<HeldLevels | null>(null);
  maxPeakDb = $state.raw<StereoDb>([SILENCE_DB, SILENCE_DB]);

  /** Called with every reading, so a peak between two looks is not missed. */
  track({ peakDb }: MeterReading): void {
    const [left, right] = this.maxPeakDb;
    if (peakDb[0] > left || peakDb[1] > right)
      this.maxPeakDb = [Math.max(left, peakDb[0]), Math.max(right, peakDb[1])];
  }

  resetPeak(): void {
    this.maxPeakDb = [SILENCE_DB, SILENCE_DB];
  }

  hold(reading: MeterReading): void {
    this.held = holdLevels(reading);
  }

  clear(): void {
    this.held = null;
  }
}

/** The status bar's IN and OUT meters, which hold and reset together. Never
    saved: levels from an earlier session mean nothing to the next one. */
export class StatusMeters {
  readonly input = new MeterMemory();
  readonly output = new MeterMemory();

  get holding(): boolean {
    return this.input.held !== null || this.output.held !== null;
  }

  track(status: { inputMeter: MeterReading; outputMeter: MeterReading }): void {
    this.input.track(status.inputMeter);
    this.output.track(status.outputMeter);
  }

  toggleHold(status: { inputMeter: MeterReading; outputMeter: MeterReading }): void {
    if (this.holding) {
      this.input.clear();
      this.output.clear();
    } else {
      this.input.hold(status.inputMeter);
      this.output.hold(status.outputMeter);
    }
  }

  resetPeaks(): void {
    this.input.resetPeak();
    this.output.resetPeak();
  }
}

/** Every module's meter memory. Each card holds and resets its own. */
export class ModuleMeters {
  // Kept for the session: a few numbers per module ever loaded.
  private readonly memories = new Map<string, MeterMemory>();

  of(id: string): MeterMemory {
    let memory = this.memories.get(id);
    if (!memory) {
      // Untracked, because a card asks for this while rendering, and Svelte does
      // not follow state created by the same render that reads it.
      memory = untrack(() => new MeterMemory());
      this.memories.set(id, memory);
    }
    return memory;
  }

  track(levels: ModuleLevels): void {
    for (const [id, { meter }] of Object.entries(levels)) this.of(id).track(meter);
  }
}
