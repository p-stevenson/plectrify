<script lang="ts">
  import { PianoKeysIcon } from 'phosphor-svelte';
  import Button from '../../lib/components/Button.svelte';
  import {
    combinedDb,
    formatDifference,
    formatLevel,
    type MeterReading,
    type StereoDb,
  } from '../../lib/engine/levelMeter';
  import { describeTrigger } from '../../lib/engine/midi';
  import type { MidiTrigger, StatusState } from '../../lib/engine/types';
  import type { StatusMeters } from '../levels/meterHold.svelte';
  import StatusSlideout from './StatusSlideout.svelte';

  /** The IN and OUT meters' slideout: every reading for both, and Hold, which
      remembers the levels now and shows how far the live ones move from them. */
  interface Props {
    status: StatusState;
    meters: StatusMeters;
    midiBinding: MidiTrigger | undefined;
    midiLearning: boolean;
    onMidiLearnToggle: () => void;
    onMidiClear: () => void;
  }

  let { status, meters, midiBinding, midiLearning, onMidiLearnToggle, onMidiClear }: Props =
    $props();

  const sides = $derived([
    {
      label: 'IN',
      reading: status.inputMeter,
      memory: meters.input,
      gainDb: status.inputGainDb,
    },
    {
      label: 'OUT',
      reading: status.outputMeter,
      memory: meters.output,
      gainDb: status.outputGainDb,
    },
  ]);
  const holding = $derived(meters.holding);
  const formatGain = (db: number) => (db > 0 ? '+' : '') + formatLevel(db);
</script>

{#snippet channels(levels: StereoDb, reading: MeterReading)}
  <span class="flex justify-end gap-2">
    <span class="w-[2.6rem] text-right">{reading.stereo ? formatLevel(levels[0]) : ''}</span>
    <span class="w-[2.6rem] text-right">{formatLevel(levels[reading.stereo ? 1 : 0])}</span>
  </span>
{/snippet}

{#snippet difference(live: number, held: number | undefined)}
  <span class="w-[2.6rem] text-right text-meter-held"
    >{holding ? formatDifference(live, held) : ''}</span
  >
{/snippet}

<StatusSlideout class="w-max">
  <table class="tabular-nums">
    <thead>
      <tr>
        <td></td>
        {#each sides as { label, reading } (label)}
          <th scope="col" colspan="2" class="py-[.1rem] pr-[.35rem] text-right font-[650]">
            {label}
            <span class="text-[.62rem] text-ink/50">{reading.stereo ? 'STEREO' : 'MONO'}</span>
          </th>
        {/each}
      </tr>
    </thead>
    <tbody>
      <tr>
        <th scope="row">Peak</th>
        {#each sides as { label, reading, memory } (label)}
          <td>{@render channels(memory.maxPeakDb, reading)}</td>
          <td></td>
        {/each}
      </tr>
      <tr>
        <th scope="row">Avg 3 s</th>
        {#each sides as { label, reading, memory } (label)}
          <td class="text-meter-average">{@render channels(reading.averageDb, reading)}</td>
          <td>{@render difference(combinedDb(reading.averageDb), memory.held?.averageDb)}</td>
        {/each}
      </tr>
      <tr>
        <th scope="row">LUFS 3 s</th>
        {#each sides as { label, reading, memory } (label)}
          <td class="text-right">{formatLevel(reading.lufs)}</td>
          <td>{@render difference(reading.lufs, memory.held?.lufs)}</td>
        {/each}
      </tr>
      <tr>
        <th scope="row">Gain</th>
        {#each sides as { label, gainDb } (label)}
          <td class="text-right">{formatGain(gainDb)}</td>
          <td></td>
        {/each}
      </tr>
    </tbody>
  </table>

  <div class="my-[.2rem] h-px bg-ink/10"></div>

  <div class="flex items-center justify-end gap-2 py-[.1rem]">
    <Button size="sm" onclick={() => meters.resetPeaks()}>Reset peaks</Button>
    <Button
      size="sm"
      tone={holding ? 'accent' : 'neutral'}
      aria-pressed={holding}
      onclick={() => meters.toggleHold(status)}
      tip={holding
        ? 'Forget the held levels'
        : 'Remember these levels and show the difference from them'}
      tipPlacement="top">{holding ? 'Clear hold' : 'Hold'}</Button
    >
    <Button
      size="sm"
      tone={midiLearning ? 'accent' : 'neutral'}
      learn={midiLearning ? 'armed' : midiBinding ? 'bound' : 'off'}
      aria-pressed={midiLearning}
      aria-label={midiBinding ? "Clear Hold's MIDI binding" : 'Learn a MIDI trigger for Hold'}
      onclick={() => (midiBinding ? onMidiClear() : onMidiLearnToggle())}
      tip={midiBinding
        ? 'Click to clear Hold’s MIDI trigger'
        : midiLearning
          ? 'Listening — press a switch'
          : 'Click, then press the switch that should hold the levels'}
      tipPlacement="top"
    >
      <PianoKeysIcon size={14} weight={midiBinding ? 'fill' : 'regular'} aria-hidden="true" />
      <span role="status"
        >{midiBinding
          ? describeTrigger(midiBinding)
          : midiLearning
            ? 'Press a switch'
            : 'MIDI learn'}</span
      >
    </Button>
  </div>
</StatusSlideout>

<style>
  tbody th {
    padding: 0.1rem 0.75rem 0.1rem 0.35rem;
    font-weight: inherit;
    text-align: left;
    color: color-mix(in srgb, var(--color-ink) 58%, transparent);
  }
  tbody td {
    padding: 0.1rem 0.35rem 0.1rem 0;
  }
</style>
