<script lang="ts">
  import Button from '../../lib/components/Button.svelte';
  import type { MeterReading } from '../../lib/engine/levelMeter';
  import MeterReadings from './MeterReadings.svelte';
  import type { MeterMemory } from './meterHold.svelte';

  /** A module meter's numbers and its Hold, shown while the meter is pointed
      at. Lives in <body>, like every other popup, because the rack clips what
      hangs outside it. */
  interface Props {
    reading: MeterReading;
    memory: MeterMemory;
    /** What the panel must not cover: the card, its toolbar, its meter. */
    avoid: DOMRect;
    onEnter: () => void;
    onLeave: () => void;
    onClose: () => void;
  }

  let { reading, memory, avoid, onEnter, onLeave, onClose }: Props = $props();

  const GAP_PX = 6;
  const MARGIN_PX = 8;

  const holding = $derived(memory.held !== null);

  let panel: HTMLElement | undefined;

  /** Below the card, else above it, else beside it. */
  function place(node: HTMLElement) {
    panel = node;
    document.body.appendChild(node);
    const { offsetWidth: width, offsetHeight: height } = node;
    const clamp = (at: number, size: number, room: number) =>
      Math.max(MARGIN_PX, Math.min(at, room - size - MARGIN_PX));

    let left = avoid.left + (avoid.width - width) / 2;
    let top = avoid.bottom + GAP_PX;
    if (top + height + MARGIN_PX > window.innerHeight) {
      top = avoid.top - GAP_PX - height;
      if (top < MARGIN_PX) {
        const fitsRight = avoid.right + GAP_PX + width + MARGIN_PX <= window.innerWidth;
        left = fitsRight ? avoid.right + GAP_PX : avoid.left - GAP_PX - width;
        top = avoid.bottom - height;
      }
    }
    node.style.left = `${clamp(left, width, window.innerWidth)}px`;
    node.style.top = `${clamp(top, height, window.innerHeight)}px`;
    return () => node.remove();
  }

  function closeOnPressElsewhere(e: PointerEvent) {
    const target = e.target as Element;
    // The trim is dragged with the numbers in view.
    if (!panel?.contains(target) && !target.closest('[data-module-meter]')) onClose();
  }
</script>

<!-- A press elsewhere may be the start of a card drag, and a scrolled rack
     leaves the panel behind. -->
<svelte:window
  onpointerdowncapture={closeOnPressElsewhere}
  onscrollcapture={onClose}
  onresize={onClose}
  onkeydown={(e) => e.key === 'Escape' && onClose()}
/>

<div
  {@attach place}
  role="group"
  aria-label="Level readings"
  class="fixed top-0 left-0 z-80 w-max rounded-md border border-ink/20 bg-panel-solid px-2 py-1.5 font-mono text-[.7rem] font-[650] text-ink/80 shadow-panel"
  onpointerenter={onEnter}
  onpointerleave={onLeave}
  onfocusin={onEnter}
>
  <MeterReadings meters={[{ label: '', reading, memory }]} {holding} />
  <div class="mt-1 flex justify-end gap-2">
    <Button size="sm" onclick={() => memory.resetPeak()}>Reset peak</Button>
    <Button
      size="sm"
      tone={holding ? 'accent' : 'neutral'}
      aria-pressed={holding}
      onclick={() => (holding ? memory.clear() : memory.hold(reading))}
      >{holding ? 'Clear hold' : 'Hold'}</Button
    >
  </div>
</div>
