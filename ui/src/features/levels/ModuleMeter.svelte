<script lang="ts">
  import { formatTrimDb, MAX_TRIM_DB, MIN_TRIM_DB } from '../../lib/engine/autoLevel';
  import {
    combinedDb,
    formatDifference,
    formatLevel,
    louderDb,
    METER_FLOOR_DB,
    type HeldLevels,
    type MeterReading,
  } from '../../lib/engine/levelMeter';
  import LevelTrack from './LevelTrack.svelte';

  /**
   * One module's level: what it puts out after its trim, and the trim, a marker
   * on the same track that drags. The status bar's meters at card size — same
   * track, same marker, same double-click to reset — with the range of a trim
   * rather than a master fader (−24 to +12 dB, 0 at two thirds).
   *
   * Three knobs wide on every card, so levels read alike along the chain.
   */
  interface Props {
    reading: MeterReading;
    held: HeldLevels | null;
    trimDb: number;
    /** The trim was set by auto level, not by hand. */
    auto: boolean;
    /** How far auto level just moved the trim, in dB, while that is being
        shown. The marker slides to its new place, and the movement is what
        shows the change. Null during a drag, which must follow the pointer. */
    change?: number | null;
    /** The module is off: its trim waits, and the meter shows what passes. */
    bypassed: boolean;
    onSetTrim: (db: number) => void;
    /** A drag started or ended, so the card can hold the bar open for its
        length even when the pointer strays off the card. */
    onDraggingChange?: (dragging: boolean) => void;
  }

  let {
    reading,
    held,
    trimDb,
    auto,
    change = null,
    bypassed,
    onSetTrim,
    onDraggingChange,
  }: Props = $props();

  const STEP_DB = 0.5;
  const span = MAX_TRIM_DB - MIN_TRIM_DB;
  const peakDb = $derived(Math.max(METER_FLOOR_DB, louderDb(reading.peakDb)));
  const markerAt = $derived(`${((trimDb - MIN_TRIM_DB) / span) * 100}%`);
  const trimText = $derived(`${formatTrimDb(trimDb)} dB`);

  let dragging = false;
  let moved = false;
  let startX = 0;
  // Where the track was when the drag began: the drag maps the pointer against
  // this, not the live rect, so nothing that moves during the drag can change
  // which value a pointer position means.
  let dragBounds: DOMRect | null = null;

  const clampTrim = (value: number) =>
    Math.max(MIN_TRIM_DB, Math.min(MAX_TRIM_DB, Math.round(value / STEP_DB) * STEP_DB));

  function trimAt(event: PointerEvent) {
    const bounds = dragBounds ?? (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (bounds.width <= 0) return trimDb;
    const t = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    return clampTrim(MIN_TRIM_DB + t * span);
  }

  function onpointerdown(event: PointerEvent) {
    event.preventDefault();
    const input = event.currentTarget as HTMLInputElement;
    input.focus();
    input.setPointerCapture(event.pointerId);
    dragging = true;
    dragBounds = input.getBoundingClientRect();
    onDraggingChange?.(true);
    moved = false;
    startX = event.clientX;
  }

  function onpointermove(event: PointerEvent) {
    if (!dragging) return;
    if (Math.abs(event.clientX - startX) >= 3) moved = true;
    if (moved) {
      const next = trimAt(event);
      if (next !== trimDb) onSetTrim(next);
    }
  }

  function onpointerup(event: PointerEvent) {
    const input = event.currentTarget as HTMLInputElement;
    if (input.hasPointerCapture(event.pointerId)) input.releasePointerCapture(event.pointerId);
    endDrag();
  }

  function endDrag() {
    if (!dragging) return;
    dragging = false;
    dragBounds = null;
    onDraggingChange?.(false);
  }

  // Non-passive so the wheel nudges the trim instead of scrolling the rack.
  function wheelAdjust(node: HTMLInputElement) {
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      event.preventDefault();
      const next = clampTrim(trimDb + (event.deltaY < 0 ? STEP_DB : -STEP_DB));
      if (next !== trimDb) onSetTrim(next);
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }
</script>

<div
  class="w-[calc(3*var(--ctl-cell)+1rem)] font-mono text-[.66rem] font-bold whitespace-nowrap text-ink/75 tabular-nums"
  style:--trim={markerAt}
>
  <!-- A fixed height: the track is taller while the signal is stereo. -->
  <div class="relative flex h-[.65rem] items-center">
    <LevelTrack {reading} {held} />
    <span
      class={[
        'pointer-events-none absolute top-1/2 left-(--trim) z-[1] h-[.95rem] w-[.14rem] -translate-1/2 rounded-full',
        change === null
          ? 'bg-ink'
          : 'bg-accent [transition:left_450ms_ease-out] motion-reduce:[transition:none]',
        bypassed && 'opacity-40',
      ]}
      aria-hidden="true"
    ></span>
    <input
      class="absolute inset-x-0 inset-y-[-0.5rem] z-2 m-0 w-full cursor-ew-resize opacity-0"
      type="range"
      aria-label="Module output trim"
      aria-valuetext={trimText}
      min={MIN_TRIM_DB}
      max={MAX_TRIM_DB}
      step={STEP_DB}
      value={trimDb}
      {@attach wheelAdjust}
      {onpointerdown}
      {onpointermove}
      {onpointerup}
      onpointercancel={endDrag}
      ondblclick={(e) => {
        e.preventDefault();
        onSetTrim(0);
      }}
      oninput={(e) => onSetTrim(Number(e.currentTarget.value))}
    />
  </div>
  <div class="mt-[.4rem] flex items-baseline justify-between leading-none">
    <span><span class="text-ink/50">PEAK</span> {formatLevel(peakDb, 0)}</span>
    {#if change !== null}
      <span class="text-accent">{formatTrimDb(change)} dB</span>
    {:else if held}
      <span class="text-meter-held"
        >Δ {formatDifference(combinedDb(reading.averageDb), held.averageDb)}</span
      >
    {/if}
    <span class={[auto && 'text-accent']}
      ><span class={[!auto && 'text-ink/50']}>{auto ? 'AUTO' : 'TRIM'}</span>
      {formatTrimDb(trimDb)}</span
    >
  </div>
</div>
