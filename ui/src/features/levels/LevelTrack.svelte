<script lang="ts">
  import {
    combinedDb,
    isSilent,
    METER_OVER_DB,
    METER_WARM_DB,
    meterPosition,
    type HeldLevels,
    type MeterReading,
  } from '../../lib/engine/levelMeter';

  /** A meter bar: RMS solid, peak fainter, and ticks for the 3-second average
      and the held one. A stereo signal gets a bar per channel. */
  interface Props {
    reading: MeterReading;
    held?: HeldLevels | null;
  }

  let { reading, held = null }: Props = $props();

  const channels = $derived(reading.stereo ? [0, 1] : [0]);
  const averageDb = $derived(combinedDb(reading.averageDb));
  const percent = (db: number) => `${meterPosition(db) * 100}%`;
</script>

{#snippet fill(db: number, className: string)}
  <!-- Slid rather than resized: a transform animates on the compositor, while a
       width transition would run layout on every frame. The colours slide back
       by the same amount, so each stays at its own level. -->
  <span class={['fill', className]} style:--level={meterPosition(db)}><span></span></span>
{/snippet}

{#snippet tick(db: number, className: string)}
  <span
    class={['absolute inset-y-[-.15rem] w-[.2rem] -translate-x-1/2 rounded-full', className]}
    style:left={percent(db)}
  ></span>
{/snippet}

<div
  class={['pointer-events-none relative w-full', reading.stereo ? 'h-[.65rem]' : 'h-[.4rem]']}
  style:--warm={percent(METER_WARM_DB)}
  style:--over={percent(METER_OVER_DB)}
  aria-hidden="true"
>
  <div class="flex h-full flex-col gap-[.125rem]">
    {#each channels as channel (channel)}
      <span class="relative min-h-0 flex-1 overflow-hidden rounded-full bg-ink/10">
        {@render fill(reading.peakDb[channel], 'opacity-55')}
        {@render fill(reading.rmsDb[channel], '')}
      </span>
    {/each}
  </div>
  {#if held}{@render tick(held.averageDb, 'bg-meter-held')}{/if}
  {#if !isSilent(averageDb)}{@render tick(averageDb, 'bg-meter-average')}{/if}
</div>

<style>
  .fill,
  .fill > span {
    position: absolute;
    inset: 0;
    transition: transform 70ms linear;
    will-change: transform;
  }
  .fill {
    overflow: hidden;
    transform: translateX(calc((var(--level) - 1) * 100%));
  }
  .fill > span {
    background: linear-gradient(
      90deg,
      var(--color-meter-ok) 0 var(--warm),
      var(--color-meter-warm) var(--warm) var(--over),
      var(--color-meter-over) var(--over)
    );
    transform: translateX(calc((1 - var(--level)) * 100%));
  }
</style>
