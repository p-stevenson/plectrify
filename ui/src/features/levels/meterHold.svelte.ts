import {
  holdLevels,
  SILENCE_DB,
  type HeldLevels,
  type MeterReading,
  type StereoDb,
} from '../../lib/engine/levelMeter';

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
