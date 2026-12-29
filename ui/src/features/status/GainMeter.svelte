<script lang="ts">
  import { onDestroy } from 'svelte';
  import type { Snippet } from 'svelte';
  import { cn } from '../../lib/components/classNames';
  import {
    formatLevel,
    louderDb,
    METER_CLIP_DB,
    METER_FLOOR_DB,
    type HeldLevels,
    type MeterReading,
  } from '../../lib/engine/levelMeter';
  import LevelTrack from '../levels/LevelTrack.svelte';

  /**
   * One level zone of the status bar (IN or OUT): meter, draggable gain marker,
   * clip indicator with a 2s hold, and the peak readout. The other readings and
   * the gain in dB are in the slideout (MeterPanel). All per-side interaction
   * state lives here — the bar renders the component twice instead of writing
   * the meter twice.
   */
  interface Props {
    side: 'input' | 'output';
    /** Zone caption: "IN" / "OUT". */
    label: string;
    reading: MeterReading;
    held: HeldLevels | null;
    gainDb: number;
    onSetGain: (db: number) => void;
    /** Replaces the readout slot entirely (the IN meter's standby badge). */
    badge?: Snippet;
  }

  let { side, label, reading, held, gainDb, onSetGain, badge }: Props = $props();

  const sideName = $derived(side === 'input' ? 'Input' : 'Output');

  let clip = $state(false);
  let clipTimer: ReturnType<typeof setTimeout> | undefined;
  const clipHoldMs = 2000;
  let markerHovered = $state(false);
  let pointerActive = false;
  let pointerStartX = 0;
  let pointerMoved = false;
  const minGainDb = -24;
  const maxGainDb = 24;
  const gainStepDb = 0.5;
  const defaultGainDb = 0;
  const dragThresholdPx = 3;

  const gainPosition = (gain: number) => `${((gain + 24) / 48) * 100}%`;
  const peakDb = $derived(Math.max(METER_FLOOR_DB, louderDb(reading.peakDb)));
  const gainText = $derived(`${gainDb >= 0 ? '+' : ''}${gainDb.toFixed(1)} dB`);

  function pointerIsOnMarker(gain: number, event: PointerEvent) {
    const input = event.currentTarget as HTMLInputElement;
    const bounds = input.getBoundingClientRect();
    const markerX = bounds.left + ((gain + 24) / 48) * bounds.width;
    return Math.abs(event.clientX - markerX) <= 10;
  }

  function setGainFromPointer(event: PointerEvent) {
    const input = event.currentTarget as HTMLInputElement;
    const bounds = input.getBoundingClientRect();
    if (bounds.width <= 0) return;
    const normalized = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    onSetGain(Math.round((-24 + normalized * 48) * 2) / 2);
  }

  function handlePointerDown(event: PointerEvent) {
    const input = event.currentTarget as HTMLInputElement;
    event.preventDefault();

    pointerActive = pointerIsOnMarker(gainDb, event);
    if (pointerActive) {
      pointerStartX = event.clientX;
      pointerMoved = false;
      input.focus();
      input.setPointerCapture(event.pointerId);
      markerHovered = true;
    }
  }

  function handlePointerMove(event: PointerEvent) {
    markerHovered = pointerActive || pointerIsOnMarker(gainDb, event);
    if (pointerActive) {
      if (Math.abs(event.clientX - pointerStartX) >= dragThresholdPx) pointerMoved = true;
      if (pointerMoved) setGainFromPointer(event);
    }
  }

  function handlePointerUp(event: PointerEvent) {
    const input = event.currentTarget as HTMLInputElement;
    const resetToDefault = pointerActive && !pointerMoved;
    pointerActive = false;
    if (input.hasPointerCapture(event.pointerId)) input.releasePointerCapture(event.pointerId);
    if (resetToDefault) onSetGain(defaultGainDb);
    markerHovered = resetToDefault || pointerIsOnMarker(Number(input.value), event);
  }

  function handlePointerCancel() {
    pointerActive = false;
    markerHovered = false;
  }

  function handlePointerLeave() {
    markerHovered = false;
  }

  function handleDoubleClick(event: MouseEvent) {
    event.preventDefault();
    onSetGain(defaultGainDb);
    markerHovered = true;
  }

  // A non-passive listener is required so adjusting a gain marker consumes the
  // wheel gesture instead of scrolling whatever sits behind the status bar.
  function wheelAdjust(node: HTMLInputElement) {
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      event.preventDefault();

      const direction = event.deltaY < 0 ? 1 : -1;
      const next = Math.max(minGainDb, Math.min(maxGainDb, gainDb + direction * gainStepDb));
      if (next !== gainDb) onSetGain(next);
    };

    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }

  function clearClip() {
    clip = false;
    if (clipTimer !== undefined) clearTimeout(clipTimer);
    clipTimer = undefined;
  }

  // Every clipping sample re-arms the hold, so the marker stays lit for 2s past
  // the *last* clip, not the first.
  // Effect: the peak is a stream with no event of its own, and the hold is a timer.
  $effect(() => {
    if (peakDb < METER_CLIP_DB) return;
    clip = true;
    if (clipTimer !== undefined) clearTimeout(clipTimer);
    clipTimer = setTimeout(() => {
      clip = false;
      clipTimer = undefined;
    }, clipHoldMs);
  });

  // Deliberately not the effect's teardown: that runs before every re-run, so
  // the first sample below the threshold would cancel the hold and leave `clip`
  // latched on. The timer has to outlive the effect run that armed it.
  onDestroy(() => {
    if (clipTimer !== undefined) clearTimeout(clipTimer);
  });
</script>

<section
  class={cn(
    'grid h-full w-[min(100%,18rem)] min-w-0 grid-cols-[auto_minmax(4rem,13rem)_2.5rem] items-center justify-start gap-[.45rem] justify-self-start rounded-[.3rem] px-[.7rem] max-[620px]:w-full max-[620px]:grid-cols-[auto_minmax(2.5rem,1fr)] max-[620px]:gap-[.35rem] max-[620px]:px-[.55rem]',
    side === 'output' && 'relative justify-self-end',
  )}
  aria-label="{sideName} level"
>
  <span
    class="font-mono text-[length:var(--footer-font-size)] font-bold tracking-[.08em] text-[color:color-mix(in_srgb,var(--color-ink)_calc(55%_*_var(--ink-k)),transparent)]"
    >{label}</span
  >
  <div class="relative flex h-[.65rem] items-center" style:--gain={gainPosition(gainDb)}>
    <LevelTrack {reading} {held} smooth />
    <span
      class="pointer-events-none absolute top-1/2 left-(--gain) z-[1] h-[.95rem] w-[.14rem] -translate-1/2 rounded-full bg-ink"
      aria-hidden="true"
    ></span>
    <input
      class={cn(
        'absolute inset-x-0 inset-y-[-0.5rem] z-2 m-0 w-full cursor-default opacity-0',
        markerHovered && 'cursor-ew-resize',
      )}
      aria-label="{sideName} gain"
      aria-valuetext={gainText}
      type="range"
      min={minGainDb}
      max={maxGainDb}
      step={gainStepDb}
      value={gainDb}
      {@attach wheelAdjust}
      onpointerleave={handlePointerLeave}
      onpointermove={handlePointerMove}
      onpointerdown={handlePointerDown}
      onpointerup={handlePointerUp}
      onpointercancel={handlePointerCancel}
      ondblclick={handleDoubleClick}
      oninput={(e) => onSetGain(Number(e.currentTarget.value))}
    />
  </div>
  {#if badge}{@render badge()}{:else if clip}<button
      class="w-10 cursor-pointer rounded-[.2rem] border-0 bg-danger py-[.2rem] font-mono text-[length:var(--footer-font-size)] font-bold tracking-[.03em] text-lit hover:bg-[color:color-mix(in_srgb,var(--color-danger)_80%,var(--color-ink))]"
      onclick={clearClip}
      aria-label="Clear {sideName.toLowerCase()} clip indicator">CLIP</button
    >{:else}<output
      class="text-right font-mono text-[length:var(--footer-font-size)] font-bold tracking-[.08em] text-[color:color-mix(in_srgb,var(--color-ink)_calc(75%_*_var(--ink-k)),transparent)] max-[620px]:hidden"
      >{formatLevel(peakDb, 0)}</output
    >{/if}
</section>
