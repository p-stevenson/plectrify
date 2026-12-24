<script lang="ts">
  import { ArrowCounterClockwiseIcon, PlusIcon, TrashIcon } from 'phosphor-svelte';
  import { onDestroy } from 'svelte';
  import {
    activePalette,
    copyPalette,
    isCustomPalette,
    MAX_CUSTOM_PALETTES,
    MAX_PALETTE_NAME,
    PRESET_PALETTES,
    type Palette,
    type PaletteColor,
  } from '../../lib/engine/palettes';
  import type { AppSettings } from '../../lib/engine/types';
  import CardRow from '../../lib/components/CardRow.svelte';
  import IconButton from '../../lib/components/IconButton.svelte';
  import InlineConfirmRow from '../../lib/components/InlineConfirmRow.svelte';
  import RowButton from '../../lib/components/RowButton.svelte';
  import SegmentedControl from '../../lib/components/SegmentedControl.svelte';
  import Select from '../../lib/components/Select.svelte';
  import TextField from '../../lib/components/TextField.svelte';

  /**
   * The colour half of Settings → Appearance: the theme, its accent, the card
   * corners and, for a theme the user made, its name and colours.
   */
  interface Props {
    appSettings: AppSettings;
    onSetAppSettings: (settings: Partial<AppSettings>) => void;
  }

  let { appSettings, onSetAppSettings }: Props = $props();

  const palette = $derived(activePalette(appSettings));
  const custom = $derived(isCustomPalette(palette));
  const canAdd = $derived(appSettings.customPalettes.length < MAX_CUSTOM_PALETTES);
  const options = $derived(
    [...PRESET_PALETTES, ...appSettings.customPalettes].map((p) => ({
      value: p.id,
      label: p.name,
      palette: p,
    })),
  );

  const EDITABLE: { key: PaletteColor; label: string }[] = [
    { key: 'background', label: 'Background' },
    { key: 'card', label: 'Cards' },
    { key: 'text', label: 'Text' },
  ];

  let confirmingDelete = $state(false);

  /** The system colour dialog reports every step of a drag, and each write
      rewrites settings.json, so only the colour a drag rests on is stored. */
  const SETTLE_MS = 80;
  let pending: {
    key: PaletteColor;
    timer: ReturnType<typeof setTimeout>;
    write: () => void;
  } | null = null;

  function settle(key: PaletteColor, write: () => void) {
    if (pending?.key === key) clearTimeout(pending.timer);
    else flush();
    pending = { key, timer: setTimeout(flush, SETTLE_MS), write };
  }

  function flush() {
    if (!pending) return;
    const { timer, write } = pending;
    clearTimeout(timer);
    pending = null;
    write();
  }
  onDestroy(flush);

  function select(paletteId: string) {
    flush();
    confirmingDelete = false;
    onSetAppSettings({ paletteId, accentColor: '' });
  }

  function editCustom(id: string, change: Partial<Palette>) {
    onSetAppSettings({
      customPalettes: appSettings.customPalettes.map((p) =>
        p.id === id ? { ...p, ...change } : p,
      ),
    });
  }

  function setColor(key: PaletteColor, color: string) {
    const { id } = palette;
    settle(key, () =>
      custom ? editCustom(id, { [key]: color }) : onSetAppSettings({ accentColor: color }),
    );
  }

  function create() {
    flush();
    confirmingDelete = false;
    const created = copyPalette(palette, appSettings.customPalettes);
    onSetAppSettings({
      customPalettes: [...appSettings.customPalettes, created],
      paletteId: created.id,
      accentColor: '',
    });
  }

  function remove() {
    confirmingDelete = false;
    onSetAppSettings({
      customPalettes: appSettings.customPalettes.filter((p) => p.id !== palette.id),
      paletteId: PRESET_PALETTES[0].id,
    });
  }

  function rename(field: HTMLInputElement) {
    const name = field.value.trim();
    if (name) editCustom(palette.id, { name });
    else field.value = palette.name;
  }

  const rowClass = 'font-sans text-[.8rem] font-medium';
</script>

{#snippet colorRow(key: PaletteColor, label: string)}
  <CardRow {label} class={rowClass}>
    <span class="flex items-center gap-1">
      {#if key === 'accent' && !custom && appSettings.accentColor}
        <IconButton
          label="Reset accent colour"
          tip="Back to the theme's own accent"
          onclick={() => {
            flush();
            onSetAppSettings({ accentColor: '' });
          }}
        >
          <ArrowCounterClockwiseIcon size={13} />
        </IconButton>
      {/if}
      <input
        type="color"
        class="color-well"
        value={palette[key]}
        oninput={(e) => setColor(key, e.currentTarget.value)}
        aria-label="{label} colour"
      />
    </span>
  </CardRow>
{/snippet}

<CardRow label="Theme" class={rowClass}>
  <Select
    class="h-(--ctl-field-height) w-[9.5rem]"
    variant="plain"
    aria-label="Theme"
    filterable={false}
    value={palette.id}
    {options}
    onSelect={select}
  >
    {#snippet item(option)}
      <span class="flex items-center gap-2">
        <span
          class="flex h-3.5 w-8 flex-none overflow-hidden rounded-[3px] border border-control-edge"
          aria-hidden="true"
        >
          {#each [option.palette.background, option.palette.card, option.palette.accent] as color, i (i)}
            <span class="flex-1" style:background={color}></span>
          {/each}
        </span>
        <span class="truncate">{option.label}</span>
      </span>
    {/snippet}
  </Select>
</CardRow>
{#if custom}
  <CardRow label="Name" class={rowClass}>
    <TextField
      class="w-[9.5rem]"
      size="sm"
      value={palette.name}
      maxlength={MAX_PALETTE_NAME}
      aria-label="Theme name"
      onchange={(e) => rename(e.currentTarget)}
    />
  </CardRow>
  {#each EDITABLE as { key, label } (key)}
    {@render colorRow(key, label)}
  {/each}
{/if}
{@render colorRow('accent', 'Accent')}
{#if custom}
  <p class="px-[.6rem] pb-[.4rem] text-[.7rem] leading-[1.35] text-control-hint">
    Colours too close to read are lightened or darkened on screen.
  </p>
{/if}
{#if confirmingDelete && custom}
  <InlineConfirmRow
    message="Delete this theme?"
    confirmLabel="Delete"
    onConfirm={remove}
    onCancel={() => (confirmingDelete = false)}
  />
{:else}
  <div class="flex px-[.1rem]">
    <RowButton
      dense
      class="text-[.75rem]"
      disabled={!canAdd}
      tip="Starts as a copy of the theme in use"
      onclick={create}
    >
      <PlusIcon size={13} />New theme from this one
    </RowButton>
    {#if custom}
      <IconButton
        label="Delete theme"
        size="sm"
        tone="warn"
        onclick={() => (confirmingDelete = true)}
      >
        <TrashIcon size={14} />
      </IconButton>
    {/if}
  </div>
{/if}
<CardRow label="Card corners" class={rowClass}>
  <SegmentedControl
    label="Card corners"
    class="h-(--ctl-field-height)"
    value={appSettings.cardCorners}
    options={[
      { value: 'rounded', label: 'Rounded' },
      { value: 'square', label: 'Square' },
    ]}
    onSelect={(cardCorners) => onSetAppSettings({ cardCorners })}
  />
</CardRow>

<style>
  .color-well {
    width: 2.6rem;
    height: 1.5rem;
    padding: 0;
    cursor: pointer;
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: var(--ctl-r-sm);
    background: none;
  }
  .color-well:hover {
    border-color: var(--edge-hover);
  }
  .color-well:focus-visible {
    outline: var(--focus-ring);
    outline-offset: var(--focus-tight);
  }
  .color-well::-webkit-color-swatch-wrapper {
    padding: 0;
  }
  .color-well::-webkit-color-swatch {
    border: 0;
  }
</style>
