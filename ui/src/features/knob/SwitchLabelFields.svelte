<script lang="ts">
  import TextField from '../../lib/components/TextField.svelte';
  import { MAX_SWITCH_LABEL_LENGTH } from '../../lib/engine/knobLayout';
  import type { SwitchLabels } from '../../lib/engine/types';

  interface Props {
    /** The switch's name, for the fields' accessible names. */
    label: string;
    labels?: SwitchLabels;
    onChange: (labels: SwitchLabels) => void;
    onDone: () => void;
  }

  let { label, labels, onChange, onDone }: Props = $props();

  // Drafts of their own: the engine trims, which would eat a space mid-typing.
  // svelte-ignore state_referenced_locally
  let off = $state(labels?.off ?? '');
  // svelte-ignore state_referenced_locally
  let on = $state(labels?.on ?? '');

  const change = () => onChange({ off, on });
  const onkeydown = (e: KeyboardEvent) => {
    if (e.key === 'Enter') onDone();
  };

  // A frame late: Popover moves its panel after mounting it, which drops focus.
  function focusOnOpen(el: HTMLInputElement) {
    const frame = requestAnimationFrame(() => el.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }
</script>

<div class="grid w-44 grid-cols-[auto_1fr] items-center gap-2 p-2 text-[11px] text-muted">
  <span>Off</span>
  <TextField
    {@attach focusOnOpen}
    bind:value={() => off, (v) => ((off = v), change())}
    size="sm"
    placeholder="Plugin's text"
    maxlength={MAX_SWITCH_LABEL_LENGTH}
    aria-label="{label} text when off"
    {onkeydown}
  />
  <span>On</span>
  <TextField
    bind:value={() => on, (v) => ((on = v), change())}
    size="sm"
    placeholder="Plugin's text"
    maxlength={MAX_SWITCH_LABEL_LENGTH}
    aria-label="{label} text when on"
    {onkeydown}
  />
</div>
