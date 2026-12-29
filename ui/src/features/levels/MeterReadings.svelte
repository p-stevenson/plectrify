<script lang="ts">
  import {
    combinedDb,
    formatDifference,
    formatLevel,
    type MeterReading,
    type StereoDb,
  } from '../../lib/engine/levelMeter';
  import type { MeterMemory } from './meterHold.svelte';

  /** The numbers behind one or more meters: peak, average and loudness, and
      while holding how far they have moved from the held ones. */
  interface Props {
    meters: {
      label: string;
      reading: MeterReading;
      memory: MeterMemory;
      /** Adds the Gain row. */
      gainDb?: number;
    }[];
    holding: boolean;
  }

  let { meters, holding }: Props = $props();

  const showGain = $derived(meters.some(({ gainDb }) => gainDb !== undefined));
  const formatGain = (db: number) => (db > 0 ? '+' : '') + formatLevel(db);
</script>

{#snippet channels(levels: StereoDb, reading: MeterReading)}
  <span class="flex justify-end gap-2">
    <span class="w-[2.6rem] text-right">{reading.stereo ? formatLevel(levels[0]) : ''}</span>
    <span class="w-[2.6rem] text-right">{formatLevel(levels[reading.stereo ? 1 : 0])}</span>
  </span>
{/snippet}

{#snippet difference(live: number, held: number | undefined)}
  <span class="inline-block w-[2.6rem] text-right text-meter-held"
    >{holding ? formatDifference(live, held) : ''}</span
  >
{/snippet}

<table class="tabular-nums">
  <thead>
    <tr>
      <td></td>
      {#each meters as { label, reading } (label)}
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
      {#each meters as { label, reading, memory } (label)}
        <td>{@render channels(memory.maxPeakDb, reading)}</td>
        <td></td>
      {/each}
    </tr>
    <tr>
      <th scope="row">Avg 3 s</th>
      {#each meters as { label, reading, memory } (label)}
        <td class="text-meter-average">{@render channels(reading.averageDb, reading)}</td>
        <td>{@render difference(combinedDb(reading.averageDb), memory.held?.averageDb)}</td>
      {/each}
    </tr>
    <tr>
      <th scope="row">LUFS 3 s</th>
      {#each meters as { label, reading, memory } (label)}
        <td class="text-right">{formatLevel(reading.lufs)}</td>
        <td>{@render difference(reading.lufs, memory.held?.lufs)}</td>
      {/each}
    </tr>
    {#if showGain}
      <tr>
        <th scope="row">Gain</th>
        {#each meters as { label, gainDb } (label)}
          <td class="text-right">{gainDb === undefined ? '' : formatGain(gainDb)}</td>
          <td></td>
        {/each}
      </tr>
    {/if}
  </tbody>
</table>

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
