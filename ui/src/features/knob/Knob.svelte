<script lang="ts">
  import ControlLabel from './ControlLabel.svelte';
  import { tooltip } from '../../lib/components/tooltip.svelte';
  import { onEnterEscape, selectOnMount } from '../../lib/components/textInputBehaviors';
  import {
    fittingRanges,
    knobScale,
    knobZero,
    parseReading,
    probeValue,
    scaleAgrees,
    snapToStep,
    stepBy,
  } from '../../lib/engine/knobDisplay';
  import type { KnobDisplay } from '../../lib/engine/types';

  interface Props {
    label: string;
    value: number; // normalised 0..1
    defaultValue: number; // normalised 0..1
    text?: string;
    valueStrings?: string[];
    display?: KnobDisplay;
    /** Where the plugin's own text reads 0, when it runs either side of it. */
    zero?: number;
    /** The plugin's text across the range: what typing and stepping work from
        when the knob has no range of its own. */
    getTexts?: () => string[] | undefined;
    onStaleTexts?: () => void;
    onChange: (v: number) => void;
    /** When provided, the label becomes click-to-edit. */
    onRename?: (label: string) => void;
  }

  let {
    label,
    value,
    defaultValue,
    text,
    valueStrings,
    display,
    zero,
    getTexts,
    onStaleTexts,
    onChange,
    onRename,
  }: Props = $props();

  // Drag travel for the full 0..1 sweep. A continuous knob wants the whole
  // budget for fine control, but spending it on a handful of detents makes each
  // step a haul (75px to flip a 2-state knob) — so a discrete knob pays per
  // detent instead, up to the continuous budget.
  const SWEEP_PX = 150;
  const PX_PER_DETENT = 30;
  // Hold Shift to stretch the sweep for fine adjustment. Shift because Ctrl/Cmd
  // is already page zoom (App.svelte) and Shift is the convention plugin UIs use.
  const FINE_RATE = 0.25;

  const RING_PATH = 'M-17.32 17.32A24.5 24.5 0 1 1 17.32 17.32';

  let dragging = $state(false);
  let shiftHeld = $state(false);
  let lastY = 0;
  let dragVal = 0;
  let container: HTMLButtonElement;

  function currentScale() {
    if (display?.min !== undefined) return knobScale(display, undefined);
    const texts = getTexts?.();
    const scale = knobScale(undefined, texts);
    if (scale && scaleAgrees(scale, value, text)) return scale;
    if (texts) onStaleTexts?.();
    const ranges = fittingRanges(value, text);
    return ranges.length === 1 ? knobScale(ranges[0], undefined) : undefined;
  }

  const stepScale = () => (display?.step && !isDiscrete ? currentScale() : undefined);
  let dragScale: ReturnType<typeof currentScale>;

  /** The readout is a text field while a value is being typed. */
  let typing = $state(false);
  let typed = $state('');
  // Read when the pointer or focus arrives, not live: the plugin's text can
  // come after the knob has drawn, and nothing announces it.
  let canType = $state(false);
  const checkCanType = () => (canType = !!currentScale() || fittingRanges(value, text).length > 0);

  function startTyping() {
    checkCanType();
    if (!canType) return;
    typed = text ?? '';
    typing = true;
  }

  function finishTyping(commit: boolean) {
    if (!typing) return;
    typing = false;
    if (!commit || typed === text) return;
    const scale = currentScale();
    if (!scale) return void findAndSet(typed);
    const next = scale.parse(typed, text);
    if (next !== undefined) onChange(snap(next));
  }

  /** Longer than the engine takes to send back what the plugin now shows. */
  const SETTLE_MS = 250;

  /** Sets a typed value while more than one range fits what the plugin shows,
      as at either end of the knob: a small move first, to see which it is. */
  async function findAndSet(entry: string) {
    const number = parseReading(entry)?.number;
    const ranges = fittingRanges(value, text);
    if (number === undefined || ranges.length === 0) return;
    const before = value;
    onChange(probeValue(value, number, ranges));
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    if (dragging || typing) return;
    const [range] = fittingRanges(value, text, ranges);
    onChange(range ? snap(knobScale(range, undefined)!.toValue(number)) : before);
  }

  const onTypingKey = onEnterEscape(
    () => (finishTyping(true), container.focus()),
    () => (finishTyping(false), container.focus()),
  );

  const detentCount = $derived(valueStrings?.length ?? 0);
  const isDiscrete = $derived(detentCount > 1);
  /** Drives the visual only; the drag reads the live event so the value it
      applies never depends on reactivity timing. */
  const fine = $derived(shiftHeld && !isDiscrete);
  const sweepPx = $derived(
    isDiscrete ? Math.min(SWEEP_PX, PX_PER_DETENT * (detentCount - 1)) : SWEEP_PX,
  );
  const logicalSteps = $derived(
    isDiscrete ? Array.from({ length: detentCount }, (_, index) => index / (detentCount - 1)) : [],
  );
  const displayValue = $derived(isDiscrete ? logicalSteps[activeDetent()] : value);
  const angle = $derived(-135 + displayValue * 270);

  /** The ring fills from here to the value. */
  const ringFrom = $derived((display?.min === undefined ? zero : knobZero(display)) ?? 0);
  const ringStart = $derived(Math.min(ringFrom, value) * 270);
  const ringLength = $derived(Math.abs(value - ringFrom) * 270);

  function snap(v: number) {
    const clamped = Math.max(0, Math.min(1, v));
    if (!isDiscrete) return clamped;
    return logicalSteps.reduce((nearest, candidate) =>
      Math.abs(candidate - clamped) < Math.abs(nearest - clamped) ? candidate : nearest,
    );
  }

  function activeDetent() {
    if (!logicalSteps.length) return 0;
    return logicalSteps.reduce(
      (nearest, candidate, index) =>
        Math.abs(candidate - value) < Math.abs(logicalSteps[nearest] - value) ? index : nearest,
      0,
    );
  }

  // Shift can be taken or released without the pointer moving, so the cue can't
  // come from the drag alone. A pointer capture redirects pointer events only —
  // key events still reach the focused element, and pressing a knob focuses it,
  // so the button's own key handlers see the modifier mid-drag. Reading the flag
  // off the event means a Shift keyup reports false without special-casing it.
  function syncModifier(e: KeyboardEvent | PointerEvent) {
    shiftHeld = e.shiftKey;
  }

  function down(e: PointerEvent) {
    dragging = true;
    // Shift held from before the gesture fires no keydown of its own.
    syncModifier(e);
    lastY = e.clientY;
    // Discrete drags measure from the detent, not the plugin's raw value, so a
    // value sitting slightly off a step can't bias every step of the gesture.
    dragVal = displayValue;
    dragScale = stepScale();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  }

  // Travel accumulates per move rather than from the press point, so Shift can
  // be taken or released mid-gesture and only changes the rate from there on;
  // rescaling the whole delta would jump the value the instant it was pressed.
  function move(e: PointerEvent) {
    if (!dragging) return;
    // Fine adjust is meaningless with detents — there is nothing in between to
    // reach for, and slowing the drag would only put the steps back out of reach.
    const isFine = e.shiftKey && !isDiscrete;
    syncModifier(e); // heals the cue if a key event was missed
    dragVal += ((lastY - e.clientY) / sweepPx) * (isFine ? FINE_RATE : 1); // up = increase
    lastY = e.clientY;
    const step = isDiscrete ? undefined : display?.step;
    dragScale ??= stepScale();
    const next = Math.max(0, Math.min(1, dragVal));
    onChange(step && dragScale ? snapToStep(next, step, dragScale) : snap(next));
  }

  function up(e: PointerEvent) {
    dragging = false;
    // The knob keeps focus after the release, so Shift still means fine steps
    // for the arrow keys — the cue should outlast the drag, not the modifier.
    syncModifier(e);
  }

  function reset(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    onChange(snap(defaultValue));
  }

  function keydown(e: KeyboardEvent) {
    syncModifier(e); // before the early return: Shift alone is not an arrow key
    if (e.key === 'Enter') {
      e.preventDefault();
      startTyping();
      return;
    }
    if (!['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].includes(e.key)) return;
    e.preventDefault();
    const direction = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : -1;
    if (isDiscrete) {
      const next = Math.max(0, Math.min(detentCount - 1, activeDetent() + direction));
      onChange(logicalSteps[next]);
      return;
    }
    const scale = stepScale();
    if (display?.step && scale) {
      onChange(stepBy(value, direction, display.step, scale));
    } else {
      // Shift is the same fine modifier as the drag, so the two agree.
      onChange(snap(value + direction * 0.01 * (e.shiftKey ? FINE_RATE : 1)));
    }
  }
</script>

<div
  class="flex w-(--ctl-cell) flex-col items-center gap-2 pt-(--ctl-readout) text-center select-none"
>
  <div
    role="presentation"
    class={['knob-hold relative', { dragging, typing }]}
    onpointerenter={checkCanType}
    onfocusin={checkCanType}
  >
    <button
      type="button"
      bind:this={container}
      class={[
        'knob-container relative grid size-(--ctl-face) cursor-ns-resize place-items-center transition-transform duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] hover:scale-[1.08] focus:outline-none focus-visible:scale-[1.08] focus-visible:outline-none',
        { dragging, fine },
      ]}
      onkeyup={syncModifier}
      onblur={() => (shiftHeld = false)}
      onpointerdown={down}
      onpointermove={move}
      onpointerup={up}
      onpointercancel={up}
      onlostpointercapture={up}
      ondblclick={reset}
      onkeydown={keydown}
      aria-label={label}
      role="slider"
      aria-valuemin="0"
      aria-valuemax={isDiscrete ? detentCount - 1 : 1}
      aria-valuenow={isDiscrete ? activeDetent() : value}
      aria-valuetext={text}
    >
      {#if isDiscrete}
        <span class="knob-ring">
          {#each logicalSteps as stepValue, index (index)}
            <span
              class={['detent', { active: index === activeDetent() }]}
              style="--detent-angle: {-135 + stepValue * 270}deg"
              {@attach tooltip(valueStrings?.[index])}
            ></span>
          {/each}
        </span>
      {:else}
        <!-- 270 long, so lengths along it are the knob's own degrees. -->
        <svg class="knob-arc" viewBox="-28 -28 56 56" aria-hidden="true">
          <path d={RING_PATH} pathLength="270" />
          {#if ringLength > 0.5}
            <path
              class="knob-arc-fill"
              d={RING_PATH}
              pathLength="270"
              stroke-dasharray="{ringLength} 540"
              stroke-dashoffset={-ringStart}
            />
          {/if}
        </svg>
      {/if}
      <span class="knob">
        <span class="knob-indicator" style="transform: rotate({angle}deg);"></span>
      </span>
    </button>
    <!-- No readout until the first value arrives. While the card's controls are
         being edited it lets the pointer through to what it covers. -->
    {#if typing}
      <input
        class="knob-value knob-entry"
        type="text"
        bind:value={typed}
        {@attach selectOnMount}
        onkeydown={onTypingKey}
        onblur={() => finishTyping(true)}
        aria-label="{label} value"
      />
    {:else if text && !onRename && parseReading(text)}
      <button
        type="button"
        class="knob-value knob-readout"
        tabindex="-1"
        onclick={startTyping}
        {@attach tooltip(
          canType ? undefined : 'To type a value, give this knob a range in its settings',
        )}
        aria-label="Type a value for {label}">{text}</button
      >
    {:else if text}
      <span class="knob-value" aria-hidden="true">{text}</span>
    {/if}
  </div>
  <ControlLabel {label} {onRename} />
</div>

<style>
  /* The knob face, detents, rotating indicator, ring and value form one
     custom-drawn control. Keeping their coupled geometry here is clearer than
     distributing it across deeply nested arbitrary utility variants. */
  .knob {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 50%;
    background: var(--color-knob);
    border: 1px solid color-mix(in srgb, var(--color-ink) 20%, transparent);
    /* A flat face: no inward shading, just a small shadow under the knob that
       lifts it off the card, the same hovered as at rest, so the accent edge
       alone answers the pointer. Short and light — a long, heavy shadow reads
       as a dark halo around each knob. */
    box-shadow: 0 2px 6px color-mix(in srgb, var(--color-void) 38%, transparent);
    position: relative;
    transition: border-color 0.3s ease;
  }
  .knob-container:hover .knob,
  .knob-container:focus-visible .knob {
    border-color: color-mix(in srgb, var(--color-accent) 60%, transparent);
  }

  .knob-indicator {
    display: block;
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: 2;
  }
  .knob-indicator::after {
    content: '';
    position: absolute;
    top: 5px;
    left: 50%;
    transform: translateX(-50%);
    width: 3px;
    height: 9px;
    background-color: var(--color-accent);
    border-radius: 2px;
    transition:
      width 150ms ease,
      height 150ms ease,
      top 150ms ease;
  }

  .knob-ring {
    display: block;
    position: absolute;
    inset: -4px;
    border-radius: 50%;
    /* Carries the detents; a knob without them has the arc instead. */
    border: 1px solid transparent;
    pointer-events: none;
  }
  .knob-arc {
    position: absolute;
    inset: -8px;
    fill: none;
    stroke: color-mix(in srgb, var(--color-ink) 14%, transparent);
    stroke-width: 2.5;
    stroke-linecap: round;
    pointer-events: none;
    transition: stroke-width 150ms ease;
  }
  .knob-arc-fill {
    stroke: var(--color-accent);
  }
  .detent {
    position: absolute;
    inset: -1px;
    transform: rotate(var(--detent-angle));
    pointer-events: none;
  }
  .detent::after {
    content: '';
    position: absolute;
    top: -1px;
    left: 50%;
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--color-ink) 38%, transparent);
    transform: translateX(-50%);
    transition:
      background-color 120ms ease,
      box-shadow 120ms ease,
      transform 120ms ease;
  }
  .detent.active::after {
    background: var(--color-accent);
    transform: translateX(-50%) scale(1.6);
  }
  .knob-container:hover .detent::after,
  .knob-container:focus-visible .detent::after {
    background: color-mix(in srgb, var(--color-accent) 55%, var(--color-ink));
  }

  /* Fine adjust reads as the control getting sharper: the pointer narrows to a
     hairline and the ring thins. Geometry rather than a badge, so the cue never
     competes with the value sitting directly above. Only continuous knobs can enter this state (see
     `fine`). */
  .knob-container.fine .knob-indicator::after {
    width: 1px;
    height: 13px;
    top: 3px;
    border-radius: 1px;
  }
  .knob-container.fine .knob-arc {
    stroke-width: 1.25;
  }

  .knob-value {
    position: absolute;
    bottom: calc(100% + 5px);
    left: 50%;
    max-width: calc(var(--ctl-cell) + 6px);
    transform: translateX(-50%);
    padding: 2px 0;
    overflow: hidden;
    border-radius: 6px;
    border: 1px solid transparent;
    color: var(--color-ink);
    font-size: 11px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1;
    text-overflow: ellipsis;
    white-space: nowrap;
    pointer-events: none;
    transition:
      color 0.2s ease,
      border-color 0.2s ease;
  }
  /* In use, it lifts off the card and shows in full, over its neighbours if it
     has to. */
  .knob-hold:hover .knob-value,
  .knob-hold:has(:focus-visible) .knob-value,
  .knob-hold.dragging .knob-value,
  .knob-hold.typing .knob-value {
    z-index: 10;
    max-width: none;
    padding-inline: 8px;
    border-color: color-mix(in srgb, var(--color-accent) 50%, transparent);
    background: color-mix(in srgb, var(--color-void) 90%, transparent);
    color: var(--color-accent);
  }
  .knob-readout {
    pointer-events: auto;
    cursor: text;
  }
  .knob-hold.dragging .knob-readout {
    pointer-events: none;
  }
  .knob-hold .knob-readout:hover {
    border-color: var(--color-accent);
  }
  .knob-entry {
    width: 76px;
    pointer-events: auto;
    text-align: center;
    user-select: text;
    outline: none;
  }

  /* --color-void carries its own alpha in light, so the dark theme's near-opaque
     backing lands there as a mid-grey wash with the dark-teal accent text
     unreadable on it. Light uses the same surface as every other popover. */
  :global(:root[data-theme='light']) .knob-hold:hover .knob-value,
  :global(:root[data-theme='light']) .knob-hold:has(:focus-visible) .knob-value,
  :global(:root[data-theme='light']) .knob-hold.dragging .knob-value,
  :global(:root[data-theme='light']) .knob-hold.typing .knob-value {
    background: var(--color-menu);
  }

  :global(:root[data-theme='light']) .knob {
    box-shadow: 0 2px 4px color-mix(in srgb, var(--color-void) 28%, transparent);
  }
</style>
