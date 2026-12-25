/**
 * "Show me this in the drawer" — the one signal into the module drawer, asked
 * by a save about the patch it has just written, and by a module card's menu
 * about the plugin behind it.
 *
 * The asker and the drawer are not related by the component tree (the drawer sits at the foot of
 * the rack) and, more to the point, the drawer is
 * only mounted in edit mode: a request turns edit mode on and *then* has
 * something to talk to. So it is held until a drawer subscribes, rather than
 * emitted into a listener that does not exist yet.
 *
 * Held briefly. A request nobody ever came for is stale — leaving it in place
 * would make the next entry into edit mode, minutes later, scroll and flash for
 * no reason the user could connect to anything.
 */

import type { PluginFormat } from '../../lib/engine/legacyPlugins';
import type { PluginInfo } from '../../lib/engine/types';

/** What was asked for. A plugin is named by its identity
    (name + format), which is all a module knows of it: `PluginInfo.id`
    hashes the file's path, and a module never sees it. */
export type RevealRequest =
  | { kind: 'patch'; id: string }
  | { kind: 'plugin'; name: string; format: PluginFormat | undefined };

/** How long an undelivered request survives. Long enough for edit mode to turn
    on and the drawer to mount; far short of a second visit. */
const PENDING_TTL_MS = 5000;

let pending: { request: RevealRequest; at: number } | null = null;
let listener: ((request: RevealRequest) => void) | null = null;

/** Ask the module drawer to scroll to a patch that has just been saved and
    flag it. Safe to call with the drawer closed — see above. Only ever one
    request in flight: a second supersedes the first. */
export function revealPatchInDrawer(patchId: string): void {
  send({ kind: 'patch', id: patchId });
}

/** The same, for an installed plugin — the one a module card is hosting. */
export function revealPluginInDrawer(plugin: Pick<PluginInfo, 'name' | 'format'>): void {
  send({ kind: 'plugin', name: plugin.name, format: plugin.format });
}

function send(request: RevealRequest): void {
  if (listener) {
    listener(request);
    return;
  }
  pending = { request, at: performance.now() };
}

/** Subscribe the (single, at most) drawer. Returns the unsubscribe. */
export function onRevealRequest(handler: (request: RevealRequest) => void): () => void {
  listener = handler;

  const held = pending;
  pending = null;
  if (held && performance.now() - held.at < PENDING_TTL_MS) {
    // Never synchronously during the drawer's own mount: the handler measures
    // and scrolls the list it is being registered from.
    queueMicrotask(() => handler(held.request));
  }

  return () => {
    if (listener === handler) listener = null;
  };
}
