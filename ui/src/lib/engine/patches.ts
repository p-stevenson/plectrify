import type { Patch, PluginInfo, RackModule } from './types';
import { pluginFormatOf, type PluginFormat } from './legacyPlugins';
import type {
  CardPicture,
  ModuleIcon,
  ModulePicture,
  ModuleStyleVariant,
  ModuleTexture,
} from './moduleAppearance';
import {
  asCardPicture,
  asModuleIcon,
  asModulePicture,
  asModuleTexture,
  asStyleVariant,
} from './moduleAppearance';
import type { LookChange } from './moduleAppearance';
import { normalizePositions } from './knobLayout';

/**
 * Patches: a module's knob layout plus the plugin's own tone, one file each.
 *
 * `patches/<id>.patch` is the whole patch — its name, the plugin it was
 * built for, the knob mapping, and the plugin's serialised state. There is no
 * index file: the list is built by reading the directory. A patch is a small
 * number of files read once at startup, so an index would buy nothing and cost
 * the usual price of a second place for the same facts to live — a rename that
 * lands in one and not the other, sidecars orphaned by a delete that only got
 * half done.
 *
 * **The file name is the identity.** `id` is never stored inside the document;
 * it is the base name, which is what every path is built from.
 */

/** Directory under the app-data dir holding the user's patches. */
export const PATCH_DIR = 'patches';

const PATCH_EXT = '.patch';

/** What a stored look field holds when the patch asks for the default
    explicitly — see `StoredPatch`. Colour, icon and texture have no named
    default, so they share this word; the other two name theirs. */
const STORED_NONE = 'none';

/** Ids that may be turned into a file name. Ids come off disk — a file the
    user can rename — so one must not be
    able to steer a read, a write or, worst, a delete. `resolveAppFile`
    sandboxes as well; this is the second, visible gate. */
const SAFE_ID = /^[A-Za-z0-9_-]+$/;

/** One patch exactly as stored. The id is absent on purpose: it is the file
    name, so there is nothing to keep in step.

    `state` is the plugin's own serialised state, base64'd for JSON transport —
    opaque to TypeScript, which only ever moves it between the disk and the
    engine. It is optional: a capture can fail, and the patch then loads
    as just a layout. */
export interface StoredPatch {
  name: string;
  pluginName: string;
  /** The plugin's format; absent in every document written before the legacy
      format existed, all of which were `'vst3'`. See `Patch.pluginFormat`. */
  pluginFormat?: PluginFormat;
  /** The card title the patch asks for, plus the card's look at capture time —
      accent colour, style variant, icon and texture. A patch is what gives a
      module its identity, and half of that identity is what the card says and
      how it looks, so they travel together. Saving stamps `displayName` with
      the patch's own name rather than whatever the card happened to be wearing
      — that title is the *previous* patch's as often as the user's, and a
      patch called "Repeats" whose tile and card keep saying "Dark Repeats" is
      a patch that looks unsaved (see `storedFromModule`). The look fields are
      absent when the module was left at its defaults, and absent means "leave
      the card alone" on load: patches written before any of these fields carry
      none of them.

      A look field can also hold the default *by name* — `"none"` for colour,
      icon and texture, `"subtle"` and `"show"` for the two that have a named
      default — which is a patch asking for that default rather than leaving
      the card alone. Only the drawer tile's look picker writes these (issue
      #91): saving from a module still writes nothing for a default, so what a
      save does is unchanged. A build older than this reads `"none"` as an id
      it does not know and leaves the card alone, which is what it always did. */
  displayName?: string;
  color?: string;
  styleVariant?: ModuleStyleVariant;
  icon?: ModuleIcon | typeof STORED_NONE;
  texture?: ModuleTexture | typeof STORED_NONE;
  picture?: ModulePicture;
  /** See `Patch.cardPicture`. */
  cardPicture?: CardPicture;
  knobs: Patch['knobs'];
  /** A heading from before tags, read as a tag. See `Patch.category`. */
  category?: string;
  /** The plugin's version at capture time. Advisory — a plugin owns its own
      state versioning — but worth logging when a restore looks wrong. */
  pluginVersion?: string;
  state?: string;
}

/** Where a patch's document lives, or null for an id that may not become a
    path. */
export function patchPath(id: string): string | null {
  if (!SAFE_ID.test(id)) return null;
  return `${PATCH_DIR}/${id}${PATCH_EXT}`;
}

/** What a patch was called, and where it lived, before it was called a patch:
    one `presets/<id>.preset` per patch, and before that a `presets.json` index
    beside tone-only sidecars of the same name. These three names are frozen —
    they are not what Plectrify writes any more, they are what is already on
    users' disks, so renaming them here would simply lose the files. Read once
    at startup and migrated into `patches/`; see
    `JuceEngine.migrateLegacyPatches`. */
const LEGACY_DIR = 'presets';
const LEGACY_EXT = '.preset';
export const LEGACY_INDEX_FILE = 'presets.json';

/** Where a patch was stored under the old name, or null for an id that may not
    become a path — the same gate `patchPath` applies, since these ids reach the
    new files. */
export function legacyPatchPath(id: string): string | null {
  if (!SAFE_ID.test(id)) return null;
  return `${LEGACY_DIR}/${id}${LEGACY_EXT}`;
}

/** The whole legacy directory, for the one listing the migration makes. */
export const LEGACY_PATCH_DIR = LEGACY_DIR;

function idsWithExtension(names: string[], extension: string): string[] {
  return names
    .filter((name) => name.endsWith(extension))
    .map((name) => name.slice(0, -extension.length))
    .filter((id) => SAFE_ID.test(id));
}

/** The patch ids among the user's patch files. Anything that is not a patch
    is left alone: the folder is the user's. */
export function patchIdsFrom(names: string[]): string[] {
  return idsWithExtension(names, PATCH_EXT);
}

/** The same, for the pre-rename directory. */
export function legacyPatchIdsFrom(names: string[]): string[] {
  return idsWithExtension(names, LEGACY_EXT);
}

/** Capture a module's current knob layout, ready to be written as a patch. An
    empty name falls back to the plugin name (patches match by plugin). The
    tone is added by the caller, which is the only side that can ask the engine
    for it.

    The card title is the patch's own name, never the module's current one:
    the module is titled by whatever patch was loaded last, so copying it
    would bake the previous patch's name into this one — a patch saved as
    "Repeats" off a card still saying "Dark Repeats" must not answer to
    "Dark Repeats" for the rest of its life. */
export function storedFromModule(module: RackModule, name: string): StoredPatch {
  const resolved = name.trim() || module.name;
  return {
    name: resolved,
    pluginName: module.name,
    pluginFormat: pluginFormatOf(module.format),
    displayName: resolved,
    color: module.color,
    styleVariant: module.styleVariant,
    icon: module.icon,
    texture: module.texture,
    picture: module.picture,
    cardPicture: module.cardPicture,
    knobs: normalizePositions(module.params).map((p) => ({
      paramIndex: p.paramIndex,
      label: p.label,
      isMeter: p.isMeter,
      meterBipolar: p.meterBipolar,
      switchLabels: p.switchLabels,
      display: p.display,
      pos: p.pos,
    })),
  };
}

/** The identity a patch is matched against: the plugin's name *and* format.
    The name alone was the key until the legacy format arrived, and a vendor
    that ships "Foo" as both a `.vst3` and a `.dll` has two plugins called Foo
    whose saved state is not interchangeable — feeding one the other's blob is
    at best ignored and at worst a crash. One function so every match in the
    app (card menu, drawer tile, drop target, tone load) agrees, and so the
    pre-field documents (`format` absent → `'vst3'`) read the same everywhere. */
export function pluginIdentityKey(name: string, format: PluginFormat | undefined): string {
  return `${pluginFormatOf(format)}\u0000${name}`;
}

/** Whether `patch` was built for the plugin `module` hosts. */
export function patchFitsModule(
  patch: Pick<Patch, 'pluginName' | 'pluginFormat'>,
  module: Pick<RackModule, 'name' | 'format'>,
): boolean {
  return (
    patch.pluginName === module.name &&
    pluginFormatOf(patch.pluginFormat) === pluginFormatOf(module.format)
  );
}

/** Whether `patch` was built for the installed plugin `plugin`. */
export function patchFitsPlugin(
  patch: Pick<Patch, 'pluginName' | 'pluginFormat'>,
  plugin: Pick<PluginInfo, 'name' | 'format'>,
): boolean {
  return (
    patch.pluginName === plugin.name &&
    pluginFormatOf(patch.pluginFormat) === pluginFormatOf(plugin.format)
  );
}

export function isStoredPatch(value: unknown): value is StoredPatch {
  const doc = value as Partial<StoredPatch> | null;
  return (
    typeof doc?.name === 'string' &&
    typeof doc?.pluginName === 'string' &&
    (doc.pluginFormat === undefined ||
      doc.pluginFormat === 'vst3' ||
      doc.pluginFormat === 'legacy') &&
    (doc.displayName === undefined || typeof doc.displayName === 'string') &&
    (doc.color === undefined || typeof doc.color === 'string') &&
    // String-typed only, not union-validated: an id this build doesn't know
    // must not reject the whole patch file — `toPatch` degrades it instead.
    (doc.styleVariant === undefined || typeof doc.styleVariant === 'string') &&
    (doc.icon === undefined || typeof doc.icon === 'string') &&
    (doc.texture === undefined || typeof doc.texture === 'string') &&
    (doc.picture === undefined || typeof doc.picture === 'string') &&
    Array.isArray(doc?.knobs) &&
    doc.knobs.every((k) => typeof k?.paramIndex === 'number' && typeof k?.label === 'string') &&
    (doc.category === undefined || typeof doc.category === 'string') &&
    (doc.pluginVersion === undefined || typeof doc.pluginVersion === 'string') &&
    (doc.state === undefined || (typeof doc.state === 'string' && doc.state.length > 0))
  );
}

/** The list entry for a stored patch. The tone stays on disk: the UI never
    sees it, exactly as it never sees a `Rig`'s, and a rack's worth of captures
    has no business sitting in memory all session. The card's look does come
    along, since loading a patch applies it in the same pass as the mapping —
    it is a couple of short strings, not a blob. */
export function toPatch(id: string, doc: StoredPatch): Patch {
  return {
    id,
    name: doc.name,
    pluginName: doc.pluginName,
    pluginFormat: doc.pluginFormat,
    displayName: doc.displayName,
    ...patchLookOf(doc),
    cardPicture: asCardPicture(doc.cardPicture),
    knobs: doc.knobs,
    category: doc.category,
  };
}

/** A stored patch's look in `Patch` form: absent stays absent ("leave the card
    alone"), a named default becomes `null` ("clear the card's"), and an id this
    build does not know degrades to absent rather than rejecting the patch. */
export function patchLookOf(doc: StoredPatch): LookChange {
  return {
    color: doc.color === STORED_NONE ? null : doc.color,
    styleVariant: doc.styleVariant === 'subtle' ? null : asStyleVariant(doc.styleVariant),
    icon: doc.icon === STORED_NONE ? null : asModuleIcon(doc.icon),
    texture: doc.texture === STORED_NONE ? null : asModuleTexture(doc.texture),
    picture: doc.picture === 'show' ? null : asModulePicture(doc.picture),
  };
}

/** The stored fields for a look change made on a patch: only the fields the
    change names, a `null` written as that field's named default, so a pick of
    "No colour" survives the round trip as a request and not as silence. */
export function storedLookChange(change: LookChange): Partial<StoredPatch> {
  const out: Partial<StoredPatch> = {};
  if (change.color !== undefined) out.color = change.color ?? STORED_NONE;
  if (change.styleVariant !== undefined) out.styleVariant = change.styleVariant ?? 'subtle';
  if (change.icon !== undefined) out.icon = change.icon ?? STORED_NONE;
  if (change.texture !== undefined) out.texture = change.texture ?? STORED_NONE;
  if (change.picture !== undefined) out.picture = change.picture ?? 'show';
  return out;
}

/** Display order. A directory listing's order is the file system's business,
    so the list is sorted rather than inherited; the id breaks ties, since two
    patches may share a name. */
export function byName(a: Patch, b: Patch): number {
  return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
}
