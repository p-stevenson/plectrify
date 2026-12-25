import type { PluginInfo } from './types';

/**
 * How the edit-mode module drawer groups the plugin list: by manufacturer.
 * What the user adds on top is tags, which filter rather than file
 * (drawerTags.ts).
 */

/** Manufacturer heading for plugins that report no vendor. Also absorbs
    single-plugin vendors, so a big plugin folder stays a short list of real
    groups instead of a column of one-item headings. Sorts last. */
export const UNKNOWN_MAKER = 'Other';

const pluginNameCollator = new Intl.Collator(undefined, {
  sensitivity: 'base',
  numeric: true,
});

/** The makers that tag their plugins automatically, so a company is a filter
    chip in the Plugins tab: every maker with a heading of its own in the plugin list, which
    is every one reporting at least two of the drawer's plugins. A maker with
    one plugin is a chip that narrows to one card, the same reason it gets no
    heading. Never the catch-all: "Other" is not a company. */
export function makerTagNames(plugins: readonly PluginInfo[]): Set<string> {
  const counts = new Map<string, number>();
  for (const plugin of plugins) {
    const maker = plugin.manufacturer?.trim();
    if (maker && maker !== UNKNOWN_MAKER) counts.set(maker, (counts.get(maker) ?? 0) + 1);
  }
  return new Set([...counts].filter(([, n]) => n > 1).map(([maker]) => maker));
}

/** The plugins bucketed under their manufacturer, vendors A→Z with the
    catch-all bucket pushed to the end. A vendor with a single plugin is no
    group worth a heading, so it joins the catch-all alongside the plugins
    that report no vendor at all. Entries are name-sorted within a bucket. */
export function groupPluginsByMaker(plugins: readonly PluginInfo[]): [string, PluginInfo[]][] {
  const sorted = [...plugins].sort((a, b) => pluginNameCollator.compare(a.name, b.name));

  const buckets = new Map<string, PluginInfo[]>();
  for (const plugin of sorted) {
    const maker = plugin.manufacturer?.trim() || UNKNOWN_MAKER;
    const bucket = buckets.get(maker);
    if (bucket) bucket.push(plugin);
    else buckets.set(maker, [plugin]);
  }

  const others = buckets.get(UNKNOWN_MAKER) ?? [];
  buckets.delete(UNKNOWN_MAKER);
  for (const [maker, makerPlugins] of buckets) {
    if (makerPlugins.length === 1) {
      others.push(makerPlugins[0]);
      buckets.delete(maker);
    }
  }

  const groups = [...buckets].sort(([a], [b]) => pluginNameCollator.compare(a, b));
  // Merged from several vendors, so the drawer needs sorting of its own.
  if (others.length) {
    groups.push([UNKNOWN_MAKER, others.sort((a, b) => pluginNameCollator.compare(a.name, b.name))]);
  }
  return groups;
}
