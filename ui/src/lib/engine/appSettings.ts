import type {
  AppSettings,
  KnobDef,
  MidiTrigger,
  NeedlePrecision,
  StrobePrecision,
  ToolId,
  TunerDisplayMode,
} from './types';
import { isMidiTrigger } from './midi';
import { activePalette, normalizeAppearance, paletteMode, windowColors } from './palettes';
import { asSwitchLabels, normalizePositions } from './knobLayout';
import { normalizeHiddenPlugins } from './hiddenPlugins';
import { normalizeTagMap } from './drawerTags';
import { MAX_RECENT_JAM_TRACKS, normalizeJamTracks, normalizeVideoIds } from './jamTracks';
import {
  DEFAULT_BACKGROUND_BLUR,
  DEFAULT_BACKGROUND_HUE,
  DEFAULT_BACKGROUND_DIM,
  normalizeBackgroundChoice,
  normalizeBackgroundBlur,
  normalizeBackgroundHue,
  normalizeBackgroundDim,
  normalizePulseValue,
  PULSE_DECAY_MS,
  PULSE_DEPTH,
  PULSE_SENSITIVITY,
  normalizeBackgroundFilter,
} from './rackBackground';
import {
  normalizeActiveSetlistId,
  normalizeActiveSongId,
  normalizeSetlists,
  normalizeSongs,
} from './songs';

/** Selectable strobe precisions, coarsest first. Each is the harmonic the top row
    watches; the row below always watches four times that. */
export const STROBE_PRECISIONS: readonly StrobePrecision[] = [1, 2, 4];

/** Selectable needle-scale magnifications, linear first. Each is how many times
    wider the cents around zero render than on the linear scale. */
export const NEEDLE_PRECISIONS: readonly NeedlePrecision[] = [1, 2, 4];

export const MIN_RACK_ZOOM = 0.5;
export const MAX_RACK_ZOOM = 2;
export const RACK_ZOOM_STEP = 0.05;

/** Chrome scale (toolbar, sidebar, status bar). Same 50–200% range as the rack
    zoom so both readouts move over the same span. */
export const MIN_UI_SCALE = 0.5;
export const MAX_UI_SCALE = 2;
export const UI_SCALE_STEP = 0.05;

/** Module-drawer height range, CSS pixels before the chrome scale. The floor
    keeps one row of patch tiles usable; the ceiling is only the persistence
    cap — at runtime the drawer is further limited to the workspace's actual
    height, so "as tall as it goes" survives a move to a bigger window. */
export const MIN_DRAWER_HEIGHT = 150;
export const MAX_DRAWER_HEIGHT = 1600;

/** Offered Auto Standby delays, in minutes. Discrete rather than a free slider
    because every write rewrites settings.json over the bridge — a dragged
    control would hammer it. */
export const STANDBY_LIGHT_DELAYS: readonly number[] = [1, 2, 5, 10, 20, 30];
/** Deep-standby delays. Longer than the light ones because waking re-creates
    every plugin: an IR loader alone can take seconds, so parking after a short
    break would cost more than it saves. */
export const STANDBY_DEEP_DELAYS: readonly number[] = [15, 30, 45, 60, 120];
/** Offered wake thresholds, in dBFS. -60 is the meter's own floor; the quieter
    settings suit a hot pickup or a noisy room. */
export const STANDBY_THRESHOLDS: readonly number[] = [-70, -60, -50, -40, -30];

export const DEFAULT_APP_SETTINGS: AppSettings = {
  rackZoom: 1,
  uiScale: 1,
  editMode: false,
  drawerHeight: 248,
  drawerCollapsed: false,
  drawerOpenBar: null,
  drawerTagRow: false,
  patchTags: {},
  pluginTags: {},
  favoritePatches: [],
  favoritePlugins: [],
  favoriteOrder: [],
  favoriteCustomOrder: [],
  favoritesSort: 'name',
  drawerPluginSize: 'medium',
  rackPictures: 'perModule',
  rackBackground: 'none',
  rackBackgroundDim: DEFAULT_BACKGROUND_DIM,
  rackBackgroundBlur: DEFAULT_BACKGROUND_BLUR,
  rackBackgroundColorize: false,
  rackBackgroundHue: DEFAULT_BACKGROUND_HUE,
  rackBackgroundPulse: true,
  rackBackgroundPulseDepth: PULSE_DEPTH.fallback,
  rackBackgroundPulseDecay: PULSE_DECAY_MS.fallback,
  rackBackgroundPulseSensitivity: PULSE_SENSITIVITY.fallback,
  rackBackgroundFilter: 'none',
  hiddenPlugins: [],
  catalogueHintDismissed: false,
  starterInstallAttempted: false,
  setupCompleted: false,
  storedTextRepaired: false,
  activeRigId: '',
  lastSceneByRig: {},
  ...normalizeAppearance(null),
  theme: 'dark',
  windowColors: null,
  tunerDisplay: 'needle',
  tunerStrobePrecision: 2,
  tunerNeedlePrecision: 2,
  standbyEnabled: false,
  standbyLightAfterMinutes: 10,
  standbyDeepAfterMinutes: 0,
  standbyWakeThresholdDb: -50,
  looperViewMode: 'simple',
  metronomeViewMode: 'simple',
  noiseGateViewMode: 'simple',
  autoLevel: false,
  moduleLevelBars: false,
  songEditMode: false,
  looperSessionAutoCleanup: true,
  looperSessionAutoCleanupLimit: 20,
  updateDismissedVersion: '',
  midiBindings: {},
  activeTool: null,
  songs: [],
  setlists: [],
  activeSetlistId: '',
  activeSongId: '',
  jamTracks: [],
  favoriteJamTracks: [],
  recentJamTracks: [],
  hiddenJamTracks: [],
};

/** Every panel the rail offers. Must list the whole ToolId union: a member
    missing here is silently rejected by `activeTool()` below, so that panel can
    never be restored as the open one. The Record type makes the compiler catch
    the omission instead of leaving it to be found by hand. */
const TOOL_ID_SET: Record<ToolId, true> = {
  looper: true,
  metronome: true,
  setlist: true,
  jamtracks: true,
  plugins: true,
  info: true,
  settings: true,
};

export const TOOL_IDS: readonly ToolId[] = Object.keys(TOOL_ID_SET) as ToolId[];

/** Guard the tuner-readout union, falling back rather than
    leaving the status bar blank. Falls back to the
    needle, which works at any window width and needs no motion. */
function tunerDisplayMode(value: unknown): TunerDisplayMode {
  return value === 'needle' || value === 'strobe' ? value : DEFAULT_APP_SETTINGS.tunerDisplay;
}

/** Guard the strobe precision against the offered set, so a hand-edited or
    stale settings file can't ask for a multiplier the display never offers. */
function strobePrecision(value: unknown): StrobePrecision {
  return (
    STROBE_PRECISIONS.find((precision) => precision === value) ??
    DEFAULT_APP_SETTINGS.tunerStrobePrecision
  );
}

/** Guard the needle magnification the same way. */
function needlePrecision(value: unknown): NeedlePrecision {
  return (
    NEEDLE_PRECISIONS.find((precision) => precision === value) ??
    DEFAULT_APP_SETTINGS.tunerNeedlePrecision
  );
}

/** Guard a performance tool's progressive-disclosure choice. */
function toolViewMode(value: unknown, fallback: 'simple' | 'expert'): 'simple' | 'expert' {
  return value === 'simple' || value === 'expert' ? value : fallback;
}

/** Clamp a zoom/scale factor into its range on the 0.05 grid the ± buttons
    step on, falling back when the stored value isn't a finite number. */
function scaleFactor(value: unknown, min: number, max: number, fallback: number): number {
  const factor = Number(value);
  return Number.isFinite(factor)
    ? Math.round(Math.max(min, Math.min(max, factor)) * 20) / 20
    : fallback;
}

/** Guard a standby delay/threshold against the offered set. A hand-edited or
    stale settings file must not be able to ask the engine for a two-second
    timeout — the engine clamps too, but the UI has to render a real choice. */
function offered(value: unknown, choices: readonly number[], fallback: number): number {
  return choices.find((choice) => choice === value) ?? fallback;
}

/** Guard the open-tool choice against the offered set. Carries a one-way
    migration from the pre-rail boolean: a settings file with
    toolsSidebarOpen: true meant "the looper panel is open". */
function activeTool(value: unknown, legacyOpen: unknown): ToolId | null {
  return TOOL_IDS.find((tool) => tool === value) ?? (legacyOpen === true ? 'looper' : null);
}

/** Keep only well-formed string→string entries from a persisted scene map. */
function sceneMap(value: unknown): Record<string, string> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(([, sceneId]) => typeof sceneId === 'string'),
  ) as Record<string, string>;
}

/** The drawer's open bar. A value stored by this build is kept; failing that,
    the open sections the category accordion stored before it say which bar
    the user was last in: Plugins when that was all that was open, Patches when
    any patch heading was. Older still, the single `drawerOpenSection` key
    reads the same way. A bar is always open, so a stored `none` (an earlier
    build of this one allowed both shut) and nothing open read as not
    chosen. */
function openBar(candidate: Record<string, unknown> | null): AppSettings['drawerOpenBar'] {
  const stored = candidate?.drawerOpenBar;
  if (stored === 'favorites' || stored === 'patches' || stored === 'plugins') return stored;
  const legacy = Array.isArray(candidate?.drawerOpenSections)
    ? stringList(candidate.drawerOpenSections)
    : typeof candidate?.drawerOpenSection === 'string' && candidate.drawerOpenSection !== ''
      ? [candidate.drawerOpenSection]
      : [];
  if (legacy.some((key) => key.startsWith('patches:'))) return 'patches';
  return legacy.includes('plugins') ? 'plugins' : null;
}

/** Distinct non-empty strings; anything else is dropped. */
function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((v): v is string => typeof v === 'string' && v !== ''))];
}

/** Action keys a MIDI binding may be stored under: index-based rig/scene
    selects plus the fixed verbs. Anything else in a persisted file is stale
    or hand-edited and is dropped. */
const MIDI_ACTION_KEY =
  /^(?:rig:\d+|scene:\d+|rigNext|rigPrev|sceneNext|scenePrev|tunerToggle|outputMute|noiseGateToggle|looperToggle|looperStop|looperClear|looperUndo|looperMaximize|metronomeToggle|metronomeTapTempo|metronomeTempoDown|metronomeTempoUp|metronomeMaximize|songNext|songPrev|songMaximize)$/;

/** Keep only well-formed action→trigger entries from a persisted binding map,
    re-built field by field so stray extra properties don't survive a load. */
function midiBindingsMap(value: unknown): Record<string, MidiTrigger> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value)
      .filter(([action, trigger]) => MIDI_ACTION_KEY.test(action) && isMidiTrigger(trigger))
      .map(([action, trigger]) => [
        action,
        { type: trigger.type, channel: trigger.channel, number: trigger.number },
      ]),
  );
}

/** Did this come from a stored settings document at all? Only
    `starterInstallAttempted` asks, and only to tell a machine that has saved
    settings before from one that never has. */
function isSettingsObject(value: unknown): boolean {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Validate persisted preferences independently of rigs and the working session. */
export function normalizeAppSettings(value: unknown): AppSettings {
  const candidate = value as Partial<AppSettings> | null;
  const bool = (flag: unknown, fallback: boolean) => (typeof flag === 'boolean' ? flag : fallback);
  // Order matters: the setlists are validated against the library that survived
  // (so a dropped song can't linger as a reference), and both selections against
  // what those two produced.
  const songs = normalizeSongs(candidate?.songs);
  const setlists = normalizeSetlists(candidate?.setlists, songs);
  const appearance = normalizeAppearance(candidate);
  return {
    rackZoom: scaleFactor(
      candidate?.rackZoom,
      MIN_RACK_ZOOM,
      MAX_RACK_ZOOM,
      DEFAULT_APP_SETTINGS.rackZoom,
    ),
    uiScale: scaleFactor(
      candidate?.uiScale,
      MIN_UI_SCALE,
      MAX_UI_SCALE,
      DEFAULT_APP_SETTINGS.uiScale,
    ),
    editMode: bool(candidate?.editMode, DEFAULT_APP_SETTINGS.editMode),
    drawerHeight: Number.isFinite(Number(candidate?.drawerHeight))
      ? Math.max(
          MIN_DRAWER_HEIGHT,
          Math.min(MAX_DRAWER_HEIGHT, Math.round(Number(candidate?.drawerHeight))),
        )
      : DEFAULT_APP_SETTINGS.drawerHeight,
    drawerCollapsed: bool(candidate?.drawerCollapsed, DEFAULT_APP_SETTINGS.drawerCollapsed),
    drawerOpenBar: openBar(candidate as Record<string, unknown> | null),
    drawerTagRow: bool(candidate?.drawerTagRow, DEFAULT_APP_SETTINGS.drawerTagRow),
    patchTags: normalizeTagMap(candidate?.patchTags),
    pluginTags: normalizeTagMap(candidate?.pluginTags),
    favoritePatches: stringList(candidate?.favoritePatches),
    favoritePlugins: stringList(candidate?.favoritePlugins),
    favoriteOrder: stringList(candidate?.favoriteOrder),
    favoriteCustomOrder: stringList(candidate?.favoriteCustomOrder),
    favoritesSort:
      candidate?.favoritesSort === 'starred' || candidate?.favoritesSort === 'custom'
        ? candidate.favoritesSort
        : 'name',
    drawerPluginSize:
      (['small', 'medium', 'large', 'xlarge'] as const).find(
        (size) => size === candidate?.drawerPluginSize,
      ) ?? 'medium',
    rackPictures:
      (['perModule', 'showAll', 'hideAll'] as const).find(
        (mode) => mode === candidate?.rackPictures,
      ) ?? 'perModule',
    rackBackground: normalizeBackgroundChoice(candidate?.rackBackground),
    rackBackgroundDim: normalizeBackgroundDim(candidate?.rackBackgroundDim),
    rackBackgroundBlur: normalizeBackgroundBlur(candidate?.rackBackgroundBlur),
    rackBackgroundColorize: candidate?.rackBackgroundColorize === true,
    rackBackgroundHue: normalizeBackgroundHue(candidate?.rackBackgroundHue),
    rackBackgroundPulse: candidate?.rackBackgroundPulse !== false,
    rackBackgroundPulseDepth: normalizePulseValue(PULSE_DEPTH, candidate?.rackBackgroundPulseDepth),
    rackBackgroundPulseDecay: normalizePulseValue(
      PULSE_DECAY_MS,
      candidate?.rackBackgroundPulseDecay,
    ),
    rackBackgroundPulseSensitivity: normalizePulseValue(
      PULSE_SENSITIVITY,
      candidate?.rackBackgroundPulseSensitivity,
    ),
    rackBackgroundFilter: normalizeBackgroundFilter(candidate?.rackBackgroundFilter),
    hiddenPlugins: normalizeHiddenPlugins(candidate?.hiddenPlugins),
    catalogueHintDismissed: bool(
      candidate?.catalogueHintDismissed,
      DEFAULT_APP_SETTINGS.catalogueHintDismissed,
    ),
    // A settings object that predates this field is not a first run: something
    // has been saved on this machine, so the starter bundle is not owed and
    // must not arrive under an existing user who simply never installed a
    // catalogue package. Only the absence of settings.json altogether means a
    // fresh installation — and there normalize is never reached at all, so the
    // default (false) stands and the install runs.
    starterInstallAttempted: bool(candidate?.starterInstallAttempted, isSettingsObject(value)),
    // Same reading, for the same reason: a settings file that predates this
    // field belongs to a machine somebody has already played on, and walking an
    // existing user through "plug your guitar in" is not a welcome, it is an
    // interruption. Only a machine with no settings.json is new.
    setupCompleted: bool(candidate?.setupCompleted, isSettingsObject(value)),
    // The opposite reading from the two above: a settings object without the
    // field is exactly the one that predates the repair, so it is still owed.
    storedTextRepaired: candidate?.storedTextRepaired === true,
    activeRigId: typeof candidate?.activeRigId === 'string' ? candidate.activeRigId : '',
    lastSceneByRig: sceneMap(candidate?.lastSceneByRig),
    ...appearance,
    theme: paletteMode(activePalette(appearance)),
    windowColors: windowColors(appearance),
    tunerDisplay: tunerDisplayMode(candidate?.tunerDisplay),
    tunerStrobePrecision: strobePrecision(candidate?.tunerStrobePrecision),
    tunerNeedlePrecision: needlePrecision(candidate?.tunerNeedlePrecision),
    standbyEnabled: bool(candidate?.standbyEnabled, DEFAULT_APP_SETTINGS.standbyEnabled),
    standbyLightAfterMinutes: offered(
      candidate?.standbyLightAfterMinutes,
      STANDBY_LIGHT_DELAYS,
      DEFAULT_APP_SETTINGS.standbyLightAfterMinutes,
    ),
    // 0 is a real value here — it means "never go deep" — so it is accepted
    // alongside the offered delays rather than falling back.
    standbyDeepAfterMinutes: offered(
      candidate?.standbyDeepAfterMinutes,
      [0, ...STANDBY_DEEP_DELAYS],
      DEFAULT_APP_SETTINGS.standbyDeepAfterMinutes,
    ),
    standbyWakeThresholdDb: offered(
      candidate?.standbyWakeThresholdDb,
      STANDBY_THRESHOLDS,
      DEFAULT_APP_SETTINGS.standbyWakeThresholdDb,
    ),
    looperViewMode: toolViewMode(candidate?.looperViewMode, DEFAULT_APP_SETTINGS.looperViewMode),
    metronomeViewMode: toolViewMode(
      candidate?.metronomeViewMode,
      DEFAULT_APP_SETTINGS.metronomeViewMode,
    ),
    noiseGateViewMode: toolViewMode(
      candidate?.noiseGateViewMode,
      DEFAULT_APP_SETTINGS.noiseGateViewMode,
    ),
    autoLevel: bool(candidate?.autoLevel, DEFAULT_APP_SETTINGS.autoLevel),
    moduleLevelBars: bool(candidate?.moduleLevelBars, DEFAULT_APP_SETTINGS.moduleLevelBars),
    songEditMode: bool(candidate?.songEditMode, DEFAULT_APP_SETTINGS.songEditMode),
    looperSessionAutoCleanup: bool(
      candidate?.looperSessionAutoCleanup,
      DEFAULT_APP_SETTINGS.looperSessionAutoCleanup,
    ),
    looperSessionAutoCleanupLimit: Number.isFinite(Number(candidate?.looperSessionAutoCleanupLimit))
      ? Math.max(1, Math.min(999, Math.round(Number(candidate?.looperSessionAutoCleanupLimit))))
      : DEFAULT_APP_SETTINGS.looperSessionAutoCleanupLimit,
    // Not validated against a version pattern: an unrecognisable value simply
    // matches no release, which fails safe by showing the notice.
    updateDismissedVersion:
      typeof candidate?.updateDismissedVersion === 'string' ? candidate.updateDismissedVersion : '',
    midiBindings: midiBindingsMap(candidate?.midiBindings),
    activeTool: activeTool(
      candidate?.activeTool,
      (value as Record<string, unknown> | null)?.['toolsSidebarOpen'],
    ),
    songs,
    setlists,
    activeSetlistId: normalizeActiveSetlistId(candidate?.activeSetlistId, setlists),
    activeSongId: normalizeActiveSongId(candidate?.activeSongId, songs),
    jamTracks: normalizeJamTracks(candidate?.jamTracks),
    // Ids are kept whether or not a track by that id is known: the shipped list
    // changes, and a star must survive a track leaving it and coming back.
    favoriteJamTracks: normalizeVideoIds(candidate?.favoriteJamTracks),
    recentJamTracks: normalizeVideoIds(candidate?.recentJamTracks, MAX_RECENT_JAM_TRACKS),
    hiddenJamTracks: normalizeVideoIds(candidate?.hiddenJamTracks),
  };
}
