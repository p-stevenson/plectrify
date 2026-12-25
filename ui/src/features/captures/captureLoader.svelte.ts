import type { EngineBridge, ModuleInsertTarget } from '../../lib/engine/EngineBridge';
import {
  captureKey,
  capturePlayer,
  EMPTY_CAPTURES,
  playsCaptures,
  type CaptureFile,
  type CaptureLocation,
  type CaptureState,
} from '../../lib/engine/captures';
import type { PluginInfo, RackModule } from '../../lib/engine/types';

/**
 * Loads the user's captures into the rack, and holds what the Captures tab
 * shows. Owned by the rack, so the place in the folders survives a change of
 * tab or the drawer closing.
 */
export class CaptureLoader {
  library = $state.raw<CaptureState>(EMPTY_CAPTURES);
  location = $state.raw<CaptureLocation>(null);
  /** The key of the file loaded last. */
  loaded = $state<string>();
  /** The key of the file being loaded. */
  loading = $state<string>();
  error = $state<string>();
  /** The card touched or loaded into last, whichever plugin it hosts: the one
      the rack highlights. */
  lastTouchedId = $state<string>();

  /** The card touched last of those that play captures: where a double-click
      loads. */
  #lastModuleId: string | undefined;
  /** A module added for a capture that the rack does not show yet. */
  #arrivingId: string | undefined;

  constructor(
    private readonly engine: EngineBridge,
    private readonly rack: () => { modules: RackModule[]; plugins: PluginInfo[] },
  ) {}

  /** Subscribes to the library; returns the unsubscribe function. */
  connect(): () => void {
    const off = this.engine.subscribeCaptures((library) => {
      this.library = library;
      const at = this.location;
      if (at && !library.folders.some((f) => f.path === at.folder)) this.location = null;
    });
    this.engine.refreshCaptures();
    return off;
  }

  get player(): PluginInfo | undefined {
    return capturePlayer(this.rack().plugins);
  }

  touch(module: RackModule): void {
    this.lastTouchedId = module.id;
    if (playsCaptures(module)) this.#lastModuleId = module.id;
  }

  /** Loads into the card touched last, or the first that plays captures. With
      none in the rack, adds one at the end of the chain. */
  open(file: CaptureFile): void {
    const players = this.rack().modules.filter(playsCaptures);
    const target =
      this.#arrivingId ?? (players.find((m) => m.id === this.#lastModuleId) ?? players[0])?.id;
    if (target) void this.loadInto(target, file);
    else this.insert(file, { serialPosition: this.rack().modules.filter((m) => !m.laneId).length });
  }

  insert(file: CaptureFile, target: ModuleInsertTarget): void {
    this.#loadIntoNew(file, (player) =>
      this.engine.insertModule(player.id, target, undefined, false),
    );
  }

  replace(moduleId: string, file: CaptureFile): void {
    this.#loadIntoNew(file, (player) =>
      this.engine.replaceModule(moduleId, player.id, undefined, false),
    );
  }

  async loadInto(moduleId: string, file: CaptureFile): Promise<void> {
    const key = captureKey(file);
    this.lastTouchedId = moduleId;
    this.#lastModuleId = moduleId;
    this.loading = key;
    this.error = undefined;
    const error = await this.engine.loadCapture(moduleId, file);
    // Another file may have been asked for meanwhile; its answer counts.
    if (this.loading !== key) return;
    this.loading = undefined;
    if (error === null) this.loaded = key;
    else this.error = error;
  }

  #loadIntoNew(file: CaptureFile, create: (player: PluginInfo) => string | null): void {
    const player = this.player;
    if (!player) {
      this.error = 'Gateway was not found. Install it, then rescan in the Plugins tab.';
      return;
    }
    const moduleId = create(player);
    if (!moduleId) return;
    this.#arrivingId = moduleId;
    void this.loadInto(moduleId, file).then(() => {
      if (this.#arrivingId === moduleId) this.#arrivingId = undefined;
    });
  }
}
