<script lang="ts">
  import SegmentedControl from '../../lib/components/SegmentedControl.svelte';
  import TextField from '../../lib/components/TextField.svelte';
  import {
    knobReadout,
    knobScale,
    MAX_DECIMALS,
    MAX_UNIT_LENGTH,
    parseReading,
    READOUT_PRESETS,
    readoutKind,
    type ReadoutKind,
  } from '../../lib/engine/knobDisplay';
  import type { KnobDisplay } from '../../lib/engine/types';

  interface Props {
    /** The knob's name, for the fields' accessible names. */
    label: string;
    value: number;
    /** The plugin's own text for the current value. */
    text?: string;
    unit?: string;
    display?: KnobDisplay;
    /** The plugin fixes the positions, so there is no step to choose. */
    discrete: boolean;
    getTexts: () => string[] | undefined;
    onChange: (display: KnobDisplay) => void;
    onDone: () => void;
  }

  let { label, value, text, unit, display, discrete, getTexts, onChange, onDone }: Props = $props();

  const KINDS: { value: ReadoutKind; label: string; tip?: string }[] = [
    { value: 'plugin', label: 'Plugin', tip: "The plugin's own text" },
    { value: 'db', label: 'dB' },
    { value: 'percent', label: '%' },
    { value: 'ten', label: '0–10' },
    { value: 'custom', label: 'Custom' },
  ];

  const toDraft = (d: KnobDisplay = {}) => ({
    min: d.min?.toString() ?? '',
    max: d.max?.toString() ?? '',
    decimals: d.decimals?.toString() ?? '',
    unit: d.unit ?? '',
    step: d.step?.toString() ?? '',
  });
  type Field = keyof ReturnType<typeof toDraft>;

  // Drafts of their own, so a half-typed number is never rewritten.
  // svelte-ignore state_referenced_locally
  let kind = $state(readoutKind(display));
  // svelte-ignore state_referenced_locally
  let draft = $state(toDraft(display));

  const number = (field: Field) => parseReading(draft[field])?.number;
  const problem = $derived.by(() => {
    if (kind !== 'plugin') {
      const [min, max] = [number('min'), number('max')];
      if (min === undefined || max === undefined) return 'Enter a lowest and a highest value.';
      if (min >= max) return 'Highest must be above lowest.';
    }
    if (draft.step.trim() && !((number('step') ?? 0) > 0)) return 'Step must be above 0.';
    if (draft.decimals.trim() && !/^[0-3]$/.test(draft.decimals.trim()))
      return `Decimals go from 0 to ${MAX_DECIMALS}.`;
    return undefined;
  });

  function apply() {
    if (problem) return;
    onChange({
      ...(kind !== 'plugin' && { min: number('min'), max: number('max') }),
      decimals: number('decimals'),
      unit: draft.unit,
      step: number('step'),
    });
  }

  function choose(next: ReadoutKind) {
    const previous = kind;
    kind = next;
    if (next === 'plugin') draft = toDraft();
    else if (next !== 'custom') draft = toDraft(READOUT_PRESETS[next]);
    else if (previous === 'plugin') {
      const scale = knobScale(undefined, getTexts());
      const shown = text ? parseReading(text) : undefined;
      draft = toDraft({
        min: scale?.min ?? 0,
        max: scale?.max ?? 1,
        decimals: 1,
        unit: (shown?.suffix || unit)?.slice(0, MAX_UNIT_LENGTH),
      });
    }
    apply();
  }

  const onkeydown = (e: KeyboardEvent) => {
    if (e.key === 'Enter') onDone();
  };
</script>

{#snippet field(name: Field, title: string, placeholder = '')}
  <label class="flex min-w-0 flex-col gap-1">
    <span>{title}</span>
    <TextField
      bind:value={() => draft[name], (v) => ((draft[name] = v), apply())}
      size="sm"
      {placeholder}
      maxlength={name === 'unit' ? MAX_UNIT_LENGTH : 10}
      aria-label="{label} {title.toLowerCase()}"
      {onkeydown}
    />
  </label>
{/snippet}

<div class="flex w-72 flex-col gap-2.5 p-2.5 text-[11px] text-muted">
  <SegmentedControl
    options={KINDS}
    value={kind}
    onSelect={choose}
    label="{label} readout"
    fill
    class="[&_button]:px-1 [&_button]:text-[11px]"
  />
  <div class="grid grid-cols-6 gap-2 [&>label]:col-span-2">
    {#if kind !== 'plugin'}
      <div class="col-span-6 grid grid-cols-2 gap-2">
        {@render field('min', 'Lowest')}
        {@render field('max', 'Highest')}
      </div>
    {/if}
    {@render field('decimals', 'Decimals', kind === 'plugin' ? 'As plugin' : '1')}
    {@render field('unit', 'Unit', (kind === 'plugin' && unit) || 'None')}
    {#if !discrete}
      {@render field('step', 'Step', 'Smooth')}
    {/if}
  </div>
  {#if problem}
    <p class="m-0 text-danger" role="alert">{problem}</p>
  {:else}
    <p class="m-0">
      Now reads <span class="font-bold text-accent"
        >{knobReadout(value, text, display, unit) ?? 'nothing yet'}</span
      >{#if kind !== 'plugin' && text}, and the plugin says
        <span class="font-bold text-ink">{knobReadout(value, text, undefined, unit)}</span>{/if}.
    </p>
  {/if}
</div>
