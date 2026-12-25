<script lang="ts">
  import {
    ArrowClockwiseIcon,
    CaretRightIcon,
    FolderIcon,
    FolderPlusIcon,
    SpeakerHifiIcon,
    WaveformIcon,
    XIcon,
  } from 'phosphor-svelte';
  import type { EngineBridge } from '../../lib/engine/EngineBridge';
  import {
    browseCaptures,
    captureKey,
    captureName,
    captureTrail,
    folderName,
    isImpulseResponse,
    type CaptureFile,
    type CaptureLocation,
  } from '../../lib/engine/captures';
  import { tooltip } from '../../lib/components/tooltip.svelte';
  import type { CaptureLoader } from './captureLoader.svelte';

  /** The drawer's Captures tab: the user's folders of NAM captures and cabinet
      impulse responses, opened like folders or searched all at once. */
  interface Props {
    loader: CaptureLoader;
    engine: Pick<EngineBridge, 'addCaptureFolder' | 'removeCaptureFolder' | 'refreshCaptures'>;
    /** The search's matches, or undefined while nothing is typed. */
    matches?: CaptureFile[];
    onDragStart: (file: CaptureFile) => void;
    onDragEnd: () => void;
  }

  let { loader, engine, matches, onDragStart, onDragEnd }: Props = $props();

  const PAGE = 300;

  const library = $derived(loader.library);
  const listing = $derived(
    matches ? { folders: [], files: matches } : browseCaptures(library.folders, loader.location),
  );
  let limit = $derived.by(() => {
    void matches;
    void loader.location;
    return PAGE;
  });
  const truncated = $derived(library.folders.filter((f) => f.truncated));

  let root = $state<HTMLElement>();

  function go(location: CaptureLocation) {
    loader.location = location;
    root?.closest('[role="tabpanel"]')?.scrollTo({ top: 0 });
  }

  function startDrag(e: DragEvent, file: CaptureFile) {
    if (!e.dataTransfer) return;
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('text/plain', captureName(file));
    onDragStart(file);
  }

  /** Where a match is, since the search leaves the folders. */
  const whereabouts = ({ folder, file }: CaptureFile) =>
    [folderName({ folder, dir: '' }), ...file.split('/').slice(0, -1)].join(' / ');
</script>

<div bind:this={root} class="flex flex-col gap-2 pt-2.5 text-[length:var(--drawer-font-label)]">
  <div class="flex min-w-0 items-center gap-3">
    {#if matches}
      <span class="text-muted">Matches in all folders</span>
    {:else}
      <nav class="flex min-w-0 flex-wrap items-center gap-1" aria-label="Folder">
        {#each captureTrail(loader.location) as step, i (i)}
          {#if i > 0}
            <CaretRightIcon size={10} class="flex-none text-muted" aria-hidden="true" />
          {/if}
          <button
            type="button"
            class="max-w-60 cursor-pointer truncate rounded px-1 py-0.5 font-semibold text-muted last:text-ink hover:text-ink"
            onclick={() => go(step.location)}>{step.name}</button
          >
        {/each}
      </nav>
    {/if}
    <span class="ml-auto flex flex-none items-center gap-1.5">
      {#if library.folders.length > 0}
        <button
          type="button"
          class="tool"
          disabled={library.scanning}
          onclick={() => engine.refreshCaptures(true)}
        >
          <ArrowClockwiseIcon
            size={13}
            weight="bold"
            class={[library.scanning && 'animate-spin']}
            aria-hidden="true"
          />
          {library.scanning ? 'Scanning…' : 'Rescan'}
        </button>
      {/if}
      <button type="button" class="tool" onclick={() => engine.addCaptureFolder()}>
        <FolderPlusIcon size={14} weight="bold" aria-hidden="true" />
        Add folder
      </button>
    </span>
  </div>

  {#if loader.error}
    <p class="flex items-center gap-2 text-hot" role="alert">
      {loader.error}
      <button
        type="button"
        class="cursor-pointer"
        aria-label="Dismiss"
        onclick={() => (loader.error = undefined)}><XIcon size={12} weight="bold" /></button
      >
    </p>
  {/if}
  {#each truncated as folder (folder.path)}
    <p class="text-hot">
      {folderName({ folder: folder.path, dir: '' })} holds more files than Plectrify lists. Add its subfolders
      instead to see them all.
    </p>
  {/each}

  <div class="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-1.5" role="list">
    {#each listing.folders as folder (folder.location.folder + folder.location.dir)}
      <div class="entry" role="listitem">
        <button
          type="button"
          class="flex min-w-0 flex-1 cursor-pointer items-center gap-2 self-stretch px-2 text-left"
          onclick={() => go(folder.location)}
        >
          <FolderIcon size={16} weight="fill" class="flex-none text-accent" aria-hidden="true" />
          <span class="title">{folder.name}</span>
          <span class="flex-none text-muted tabular-nums">{folder.count}</span>
        </button>
        {#if loader.location === null}
          <button
            type="button"
            class="mr-1 flex-none cursor-pointer rounded p-1 text-muted hover:text-ink"
            aria-label="Remove {folder.name} from the list"
            onclick={() => engine.removeCaptureFolder(folder.location.folder)}
            {@attach tooltip(`Remove from the list. The files stay in ${folder.location.folder}`)}
          >
            <XIcon size={12} weight="bold" aria-hidden="true" />
          </button>
        {/if}
      </div>
    {/each}

    {#each listing.files.slice(0, limit) as file (captureKey(file))}
      {@const key = captureKey(file)}
      {@const ir = isImpulseResponse(file)}
      <div role="listitem" class="flex min-w-0">
        <button
          type="button"
          class={[
            'entry w-full cursor-grab gap-2 px-2 text-left',
            loader.loaded === key && 'is-loaded',
            loader.loading === key && 'opacity-60',
          ]}
          aria-current={loader.loaded === key}
          draggable={loader.player !== undefined}
          ondragstart={(e) => startDrag(e, file)}
          ondragend={onDragEnd}
          ondblclick={() => loader.open(file)}
          onkeydown={(e) => {
            if (e.key === 'Enter' && !e.repeat) loader.open(file);
          }}
          {@attach tooltip(`${captureName(file)} · double-click to load, or drag onto the rack`)}
        >
          {#if ir}
            <SpeakerHifiIcon size={16} class="flex-none text-muted" aria-hidden="true" />
          {:else}
            <WaveformIcon size={16} class="flex-none text-muted" aria-hidden="true" />
          {/if}
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="title">{captureName(file)}</span>
            {#if matches}
              <span class="truncate text-muted">{whereabouts(file)}</span>
            {/if}
          </span>
          <span class="flex-none font-mono text-[length:var(--drawer-font-micro)] text-muted"
            >{ir ? 'IR' : 'NAM'}</span
          >
        </button>
      </div>
    {/each}
  </div>

  {#if listing.files.length > limit}
    <button type="button" class="tool self-center" onclick={() => (limit += PAGE)}>
      Show more ({listing.files.length - limit} left)
    </button>
  {:else if library.folders.length === 0 && !library.scanning}
    <p class="text-muted">
      Add the folder that holds your NAM captures or cabinet impulse responses (.wav). Plectrify
      lists the files where they are and does not copy them.
    </p>
  {:else if listing.files.length === 0 && listing.folders.length === 0 && !library.scanning}
    <p class="text-muted">
      {matches ? 'Nothing here matches.' : 'No NAM captures or impulse responses here.'}
    </p>
  {/if}
</div>

<style>
  .entry {
    display: flex;
    min-width: 0;
    min-height: 2.1rem;
    align-items: center;
    border: 1px solid color-mix(in srgb, var(--color-ink) 14%, transparent);
    border-radius: var(--radius-lg);
    background: var(--color-panel);
    box-shadow: var(--shadow-tile);
    color: var(--color-ink);
    transition: border-color 0.15s ease;
  }
  .entry:hover {
    border-color: color-mix(in srgb, var(--color-ink) 32%, transparent);
  }
  .entry.is-loaded {
    border-color: var(--drawer-accent, var(--color-accent));
  }
  .title {
    min-width: 0;
    flex: 1;
    overflow: hidden;
    font-size: var(--drawer-font-title);
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tool {
    display: flex;
    cursor: pointer;
    align-items: center;
    gap: 0.35rem;
    border: 1px solid var(--chrome-control-border);
    border-radius: var(--radius-md);
    padding: 0.25rem 0.6rem;
    font-weight: 600;
    color: var(--color-ink);
  }
  .tool:disabled {
    cursor: default;
    opacity: 0.6;
  }
</style>
