<script lang="ts">
  import { EMPTY_THUMBNAILS, type PluginThumbnailState } from './lib/engine/pluginThumbnails';
  import { onMount } from 'svelte';
  import { MockEngine } from './lib/engine/MockEngine';
  import { JuceEngine, juceAvailable } from './lib/engine/JuceEngine';
  import { DEFAULT_APP_SETTINGS } from './lib/engine/appSettings';
  import { legacyPluginExtension } from './lib/engine/legacyPlugins';
  import { applyAppearance, bootAppearance } from './lib/theme';
  import { dismissSplash } from './lib/splash';
  import type { EngineBridge, PluginScanState } from './lib/engine/EngineBridge';
  import {
    DEFAULT_APP_INFO,
    DEFAULT_STATUS_STATE,
    STANDALONE_CAPABILITIES,
  } from './lib/engine/types';
  import type {
    AppInfo,
    AppSettings,
    BlacklistedPlugin,
    EngineBusyState,
    Patch,
    PluginInfo,
    Rig,
    RackModule,
    RoutingState,
    SceneState,
    StatusState,
    ToolId,
  } from './lib/engine/types';
  import { EMPTY_CATALOGUE_STATE, type CatalogueState } from './lib/engine/catalogue';
  import type { BrowserFacts } from './features/info/browserFacts';
  import { buildDiagnostics, type DiagReport } from './features/info/diagnostics';
  import { UI_BUILD_STAMP, UI_COMMIT } from './lib/buildStamp';
  import UpdateNotice from './features/info/UpdateNotice.svelte';
  import { registerTap } from './features/metronome/tapTempo';
  import { MAX_BPM, MIN_BPM } from './features/metronome/metronomeBeat';
  import Rack from './features/rack/Rack.svelte';
  import SetupWizard from './features/setup/SetupWizard.svelte';
  import ToolSidebar from './features/sidebar/ToolSidebar.svelte';
  import PersistenceNotice from './features/status/PersistenceNotice.svelte';
  import StandbyOverlay from './features/status/StandbyOverlay.svelte';
  import StatusBar from './features/status/StatusBar.svelte';
  import AutoLevelToast from './features/levels/AutoLevelToast.svelte';
  import { AutoLevelController } from './features/levels/autoLevelController.svelte';
  import EditorResizeHandles from './features/window/EditorResizeHandles.svelte';
  import WindowResizeHandles from './features/window/WindowResizeHandles.svelte';
  import TooltipLayer from './lib/components/TooltipLayer.svelte';
  import { exportCurrentView } from './lib/exportView';

  // Real JUCE engine when hosted in the app; MockEngine in a plain browser.
  const nativeHost = juceAvailable();
  const engine: EngineBridge = nativeHost ? new JuceEngine() : new MockEngine();

  // Engine-pushed state is `$state.raw`: every push replaces the value whole
  // and nothing on the page mutates it, so a deep proxy would only add cost —
  // a fresh proxy for every object on every push, which made every reader
  // re-run whether its part changed or not. Raw state is compared by identity
  // instead, and the engines keep the objects of whatever did not change (see
  // `shareStructure`), so a knob's value moving redraws that knob alone.
  let rack = $state.raw<RackModule[]>([]);
  let patches = $state.raw<Patch[]>([]);
  let rigs = $state<Rig[]>([]);
  let plugins = $state.raw<PluginInfo[]>([]);
  let routing = $state.raw<RoutingState>({ groups: [] });
  let busy = $state<EngineBusyState>({ isBusy: true });
  let status = $state.raw<StatusState>({ ...DEFAULT_STATUS_STATE });
  // The look is seeded from the boot mirror rather than the plain defaults:
  // subscribeAppSettings emits synchronously with the defaults before the
  // engine's stored copy has been read, and a dark default here would flash
  // over the page index.html already painted light.
  let appSettings = $state<AppSettings>({ ...DEFAULT_APP_SETTINGS, ...bootAppearance() });
  let sceneState = $state.raw<SceneState>({ scenes: [], activeSceneId: null });
  // Plugin-internal drift: a plugin changed its own state (native editor edit,
  // program switch) — invisible to the rack signature but part of a rig save.
  let toneDirty = $state(false);
  // Host version, plugin-scan state and the scanner's blacklist are owned here
  // because the Info panel's diagnostics report needs all three; the rack's
  // scan/blacklist dialogs read the latter two as props.
  let appInfo = $state<AppInfo>({ ...DEFAULT_APP_INFO });
  // Absence means standalone (which has everything): the field postdates the
  // engines that lacked it, so the page never flashes a degraded layout
  // before the push lands.
  //
  // Merged per key rather than taken whole, and that is the load-bearing part:
  // a missing key is `undefined`, which is falsy, so an engine that does not
  // know a capability would hide the feature everywhere instead of offering it.
  // The rule is the same at both granularities — what the engine does not
  // mention, the standalone answers for.
  const caps = $derived({ ...STANDALONE_CAPABILITIES, ...appInfo.capabilities });
  // Auto level and the module levels (features/levels). Fed from the engine
  // callbacks below, so it reacts to pushes without an effect of its own.
  const autoLevel = new AutoLevelController(engine, () => ({
    rack,
    routing,
    status,
    settings: appSettings,
    busy,
  }));
  let pluginScan = $state<PluginScanState>({ status: 'idle', pluginCount: 0 });
  let blacklistedPlugins = $state<BlacklistedPlugin[]>([]);
  let pluginFolders = $state<string[]>([]);
  // The drawer's pictures of plugins, shown on its entries and on module cards
  // and managed from the drawer (see pluginThumbnails.ts).
  let pluginThumbnails = $state.raw<PluginThumbnailState>(EMPTY_THUMBNAILS);
  // The catalogue is owned here for the rack's module drawer, which files
  // patches under their package's category. The Packages panel keeps its own
  // subscription — subscribeCatalogue replays the last known state, so two
  // subscribers cost nothing.
  let catalogue = $state<CatalogueState>(EMPTY_CATALOGUE_STATE);
  // True only during a fresh installation's automatic starter-bundle download.
  // The engine starts that run itself, so the empty rack is the only place the
  // first few minutes are accounted for.
  let starterInstalling = $state(false);
  // True while the tuner's MIDI learn (in the status bar's slideout) is armed.
  // Owned here because two siblings need it: the status bar arms it, and the
  // rack pauses live MIDI dispatch while it is armed — and disarms it when
  // the MIDI settings dialog opens (one armed learn app-wide).
  let tunerMidiLearning = $state(false);
  // Same shape for the mute's learn, armed from the mute pill's own slideout.
  let muteMidiLearning = $state(false);
  // And for the noise gate's, armed from the GATE pill's slideout.
  let gateMidiLearning = $state(false);
  // Same shape for the looper's main-switch learn (in the tools sidebar). The
  // rack sees these as one combined midiLearnActive flag below.
  let looperMidiLearning = $state(false);
  let metronomeMidiLearning = $state(false);
  let setlistMidiLearning = $state(false);
  // Kept above the panel because a MIDI tap must still work while it is closed.
  let metronomeTaps = $state<number[]>([]);
  // And for the MIDI settings view's armed learn (also in the sidebar).
  let settingsMidiLearning = $state(false);
  // The tool staged across the full workspace, or null. Session-only (like
  // the stage tuner): raised by a panel's maximize button or by a looper
  // action arriving from a MIDI pedal — a foot on the looper switch means
  // the player's eyes are about to look for the looper's state.
  let stagedTool = $state<ToolId | null>(null);
  // Mirror in the other direction: true while the rack has a knob/module/lane
  // learn armed, so the tuner's Learn button refuses to arm a second one.
  let rackMidiLearning = $state(false);
  // For rack.disarmContentLearn() — the one disarm that flows downward.
  let rackComponent = $state<ReturnType<typeof Rack>>();
  /** True once the engine's stored preferences have actually been read. The
      first-run wizard hangs off `setupCompleted`, whose *default* claims this
      machine is new — so acting before this would greet every existing user
      with a welcome screen for half a second. */
  let settingsLoaded = $state(false);
  /** The wizard reopened deliberately from Settings, as opposed to owed. */
  let setupReopened = $state(false);
  // Gated on the capability: in a DAW the host owns the audio device, so the
  // first-run audio wizard must never appear.
  const setupOpen = $derived(
    caps.audioDevices && (setupReopened || (settingsLoaded && !appSettings.setupCompleted)),
  );
  /** Finished or waved away — the same write either way. A player who dismissed
      it must not be asked again on every launch, and Settings keeps the way
      back. */
  function closeSetup() {
    setupReopened = false;
    if (!appSettings.setupCompleted) engine.setAppSettings({ setupCompleted: true });
  }
  function handleMetronomeTap() {
    const result = registerTap(metronomeTaps, performance.now());
    metronomeTaps = result.taps;
    if (result.bpm === null) return;
    engine.setStatus({ metronomeBpm: result.bpm });
    engine.metronomeCommand('sync');
  }
  /** MIDI tempo nudge — the pedal equivalent of the panel's − / + buttons. */
  function nudgeMetronomeBpm(step: number) {
    const bpm = Math.max(MIN_BPM, Math.min(MAX_BPM, status.metronomeBpm + step));
    engine.setStatus({ metronomeBpm: bpm });
  }
  // onMount rather than $effect: the engine is created once for the app's
  // lifetime, so there is nothing to react to, and onMount tracks nothing —
  // the returned unsubscribe is the teardown.
  // One mount, one teardown: every subscription is registered together and
  // every unsubscribe is returned as a single function.
  onMount(() => {
    const unsubscribes = [
      engine.subscribeRack((r) => {
        rack = r;
        autoLevel.chainChanged();
      }),
      engine.subscribeScenes((s) => (sceneState = s)),
      engine.subscribePatches((a) => (patches = a)),
      engine.subscribeRigs((r) => (rigs = r)),
      engine.subscribePlugins((p) => (plugins = p)),
      engine.subscribeRouting((r) => {
        routing = r;
        autoLevel.chainChanged();
      }),
      engine.subscribeBusy((state) => {
        busy = state;
        autoLevel.busyChanged();
      }),
      engine.subscribeToneDirty((d) => (toneDirty = d)),
      engine.subscribeStatus((state) => {
        status = state;
        autoLevel.statusTick();
      }),
      autoLevel.connect(),
      engine.subscribeAppSettings((settings) => (appSettings = settings)),
      engine.subscribeBlacklistedPlugins((entries) => (blacklistedPlugins = entries)),
      engine.subscribePluginFolders((folders) => (pluginFolders = folders)),
      engine.subscribePluginThumbnails((state) => (pluginThumbnails = state)),
      engine.subscribeAppInfo((info) => (appInfo = info)),
      engine.subscribePluginScan((state) => (pluginScan = state)),
      engine.subscribeCatalogue((state) => (catalogue = state)),
      engine.subscribeStarterInstall((running) => (starterInstalling = running)),
    ];
    // The first-run wizard's gate: the defaults say "never set up", which is
    // true of a fresh machine and a lie everywhere else, so nothing may act on
    // them until the stored file has answered.
    void engine.settingsReady().then(() => {
      settingsLoaded = true;
      // The splash (index.html) can go once the stored settings are in: the
      // theme, the layout and whether the setup wizard is owed are all known.
      dismissSplash();
    });
    // And whatever the bridge does: a start that never hears back must not
    // leave the splash standing over a working app.
    const splashCap = setTimeout(() => dismissSplash(), 10_000);
    // Resolve the catalogue once at boot: nothing else requests it until the
    // Packages panel opens, and without it every patch in the drawer files
    // under "Uncategorised". Offline this falls back to the verified cache,
    // and failing that degrades to cosmetic grouping only.
    void engine.refreshCatalogue();
    return () => {
      clearTimeout(splashCap);
      unsubscribes.forEach((off) => off());
    };
  });
  /** The Info panel's diagnostics report, built from the live state above.
      Plugin and audio-device identities are in (they are what breaks); nothing
      the user typed is — no rig, scene, lane or module names — because the
      report is written to be pasted into a public issue. See diagnostics.ts.
      The panel supplies the browser facts it measured once at mount, so the
      15 Hz status stream doesn't re-measure the DOM. */
  function getReport(browser: BrowserFacts): DiagReport {
    return buildDiagnostics({
      info: appInfo,
      status,
      rack,
      routing,
      scan: pluginScan,
      plugins,
      blacklisted: blacklistedPlugins,
      busy,
      settings: appSettings,
      browser,
      ui: { buildStamp: UI_BUILD_STAMP, commit: UI_COMMIT },
      library: { rigs: rigs.length, scenes: sceneState.scenes.length },
    });
  }

  /** Open the sidebar's Info panel — the home of the diagnostics report and
      the issue links. Un-stages first so the panel is actually visible rather
      than hidden behind a staged tool. */
  function openInfoPanel() {
    stagedTool = null;
    engine.setAppSettings({ activeTool: 'info' });
  }

  // index.html's boot script paints the mirrored theme before the first frame;
  // this keeps <html> in step once the engine's stored value lands and on every
  // later change. <html> rather than the app's own root div because <body>
  // paints the page and the resize handles and tooltips render outside it.
  // Effect: writes the document root and localStorage, outside this tree.
  $effect(() => applyAppearance(appSettings));

  // Auto Standby's activity ping. The engine can only see the guitar input, so
  // silent interaction — editing a rig, reading the manual with the window
  // focused — has to be reported from here or standby would engage mid-session.
  // Throttled hard: this fires on raw pointer/key/wheel traffic, and the engine
  // only needs to know the user is present, not how busy they are.
  const ACTIVITY_PING_MS = 5000;
  let lastActivityPing = 0;
  function pingStandbyActivity() {
    // While asleep every interaction must get through: the throttle is there to
    // spare the bridge, not to delay a wake the user is asking for.
    const asleep = status.standbyStage !== 'active';
    const now = performance.now();
    if (!asleep && now - lastActivityPing < ACTIVITY_PING_MS) return;
    lastActivityPing = now;
    engine.standbyCommand('activity');
  }

  function handleGlobalKeyDown(e: KeyboardEvent) {
    // Keep Chromium/WebView2 page zoom separate from the rack's own zoom.
    // Account for both main-keyboard and numpad representations.
    const modifier = e.ctrlKey || e.metaKey;
    const zoomKey = ['+', '-', '=', '_', '0'].includes(e.key);
    if (modifier && !e.altKey && zoomKey) e.preventDefault();
  }

  function preventBrowserZoomWheel(e: WheelEvent) {
    // Trackpad pinch is exposed by Chromium as a Ctrl+wheel gesture.
    if (e.ctrlKey || e.metaKey) e.preventDefault();
  }

  function preventHostedContextMenu(e: MouseEvent) {
    // Keep browser inspection available during standalone MockEngine
    // development, but hide WebView2's native menu in the shipped host.
    if (nativeHost) e.preventDefault();
  }
</script>

<svelte:window
  onkeydown={handleGlobalKeyDown}
  onwheelcapture={preventBrowserZoomWheel}
  oncontextmenu={preventHostedContextMenu}
  onpointerdowncapture={pingStandbyActivity}
  onkeydowncapture={pingStandbyActivity}
  onwheel={pingStandbyActivity}
/>

<!-- Owned here (state, learn bindings) but rendered inside the rack shell,
     beside the viewport and *below* the toolbar — the toolbar keeps the full
     window width. Still a flex sibling of the viewport, never an overlay:
     expanding pushes the rack narrower instead of covering modules. -->
{#snippet toolsSidebar()}
  <ToolSidebar
    {engine}
    {status}
    {appSettings}
    onSetAppSettings={(settings) => engine.setAppSettings(settings)}
    {appInfo}
    {pluginFolders}
    capabilities={caps}
    {getReport}
    bind:looperMidiLearning
    bind:metronomeMidiLearning
    bind:setlistMidiLearning
    bind:settingsMidiLearning
    otherLearnActive={rackMidiLearning || tunerMidiLearning || muteMidiLearning || gateMidiLearning}
    onMidiSettingsOpen={() => {
      // One armed learn app-wide: the MIDI view brings its own Learn buttons,
      // so a learn still listening elsewhere would capture the same press.
      tunerMidiLearning = false;
      muteMidiLearning = false;
      gateMidiLearning = false;
      looperMidiLearning = false;
      metronomeMidiLearning = false;
      setlistMidiLearning = false;
      rackComponent?.disarmContentLearn();
    }}
    onMetronomeTap={handleMetronomeTap}
    {rigs}
    {sceneState}
    {busy}
    onRecallSong={(song) => rackComponent?.recallSong(song)}
    onOpenSetup={() => (setupReopened = true)}
    bind:stagedTool
  />
{/snippet}

<!-- --ui-scale drives the CSS zoom each chrome piece (toolbar, sidebar,
     status bar) applies to its own root — one setting, three consumers.
     Set here rather than on <html> because everything it governs lives in
     this layout column. -->
<div class="flex h-screen min-h-0 flex-col overflow-hidden" style:--ui-scale={appSettings.uiScale}>
  <main class="relative min-h-0 flex-1 overflow-hidden">
    <Rack
      bind:this={rackComponent}
      {toolsSidebar}
      onLooperMidiAction={() => (stagedTool = 'looper')}
      onToolMaximizeMidiAction={(tool) => (stagedTool = stagedTool === tool ? null : tool)}
      onMetronomeMidiAction={(action) => {
        if (action === 'tap') handleMetronomeTap();
        else if (action === 'tempoUp') nudgeMetronomeBpm(1);
        else if (action === 'tempoDown') nudgeMetronomeBpm(-1);
        stagedTool = 'metronome';
      }}
      onSetlistMidiAction={() => (stagedTool = 'setlist')}
      toolStaged={stagedTool !== null}
      {engine}
      {rack}
      {routing}
      {patches}
      {rigs}
      {plugins}
      {catalogue}
      {starterInstalling}
      {busy}
      {status}
      {appSettings}
      {autoLevel}
      {sceneState}
      onExportView={import.meta.env.DEV ? exportCurrentView : undefined}
      {toneDirty}
      {pluginScan}
      {blacklistedPlugins}
      {pluginThumbnails}
      pictureCapture={caps.thumbnailBatch}
      legacyExtension={appInfo.buildInfo?.legacyPlugins === true
        ? legacyPluginExtension(appInfo.platform)
        : undefined}
      platform={appInfo.platform}
      onSetAppSettings={(settings) => engine.setAppSettings(settings)}
      midiLearnActive={tunerMidiLearning ||
        muteMidiLearning ||
        gateMidiLearning ||
        looperMidiLearning ||
        metronomeMidiLearning ||
        setlistMidiLearning ||
        settingsMidiLearning}
      bind:rackMidiLearning
    />
  </main>
  <StatusBar
    {engine}
    {status}
    onSetStatus={(next) => engine.setStatus(next)}
    {appSettings}
    onSetAppSettings={(settings) => engine.setAppSettings(settings)}
    capabilities={caps}
    {autoLevel}
    otherLearnActive={rackMidiLearning ||
      looperMidiLearning ||
      metronomeMidiLearning ||
      setlistMidiLearning ||
      settingsMidiLearning}
    bind:tunerMidiLearning
    bind:muteMidiLearning
    bind:gateMidiLearning
  />
</div>

<!-- App level, over everything, and the first thing a fresh installation shows:
     the audio device is what stands between installing Plectrify and hearing a
     guitar, and it is the one part of the rig the app cannot choose entirely
     on its own. Shown once ever — finished or skipped settles it. -->
{#if setupOpen}
  <SetupWizard {engine} {status} {appInfo} {starterInstalling} onDone={closeSetup} />
{/if}

<StandbyOverlay {status} onWake={() => engine.standbyCommand('wake')} onReport={openInfoPanel} />

<!-- App level: every writer goes through the same engine, so one notice covers
     rigs, patches, settings and the session autosave alike. -->
<PersistenceNotice {status} onReport={openInfoPanel} />

<!-- App level: auto level acts on the whole chain at once, and says so once. -->
{#if autoLevel.result}
  <AutoLevelToast
    result={autoLevel.result}
    {rack}
    onUndo={() => autoLevel.undo()}
    onDismiss={() => autoLevel.dismiss()}
  />
{/if}

<!-- App level rather than inside the rack: checking for a newer Plectrify is a
     start-up concern of the whole app, and it belongs beside the other things
     that float over everything. -->
<UpdateNotice
  {engine}
  capabilities={caps}
  dismissedVersion={appSettings.updateDismissedVersion}
  onDismiss={(version) => engine.setAppSettings({ updateDismissedVersion: version })}
/>

<!-- Also capability-gated: the DAW owns the plugin window's frame. -->
{#if nativeHost && caps.windowChrome}
  <WindowResizeHandles {engine} />
{:else if nativeHost}
  <!-- The mirror case: the DAW owns the frame, so there is no OS sizing loop
       to hand a drag to — and its border is a hairline this web view abuts,
       dead to the pointer a step inside. The page therefore carries handles
       of its own and drives the editor size over the bridge. (An AU host
       offers no border drag at all: AUv2 cannot be told a view is
       resizable.) -->
  <EditorResizeHandles {engine} />
{/if}

<TooltipLayer />
