import { describe, expect, it } from 'vitest';
import { UNKNOWN_MAKER, groupPluginsByMaker } from './drawerGroups';
import type { PluginInfo } from './types';

const plugin = (over: Partial<PluginInfo> & { id: string }): PluginInfo => ({
  name: over.id,
  ...over,
});

describe('groupPluginsByMaker', () => {
  it('buckets vendors A→Z with entries name-sorted', () => {
    const groups = groupPluginsByMaker([
      plugin({ id: 'b', name: 'Zeta', manufacturer: 'Valhalla' }),
      plugin({ id: 'a', name: 'Alpha', manufacturer: 'Valhalla' }),
      plugin({ id: 'c', name: 'Hall', manufacturer: 'Dragonfly' }),
      plugin({ id: 'd', name: 'Room', manufacturer: 'Dragonfly' }),
    ]);
    expect(groups.map(([maker]) => maker)).toEqual(['Dragonfly', 'Valhalla']);
    expect(groups[1][1].map((p) => p.name)).toEqual(['Alpha', 'Zeta']);
  });

  it('merges single-plugin vendors and the vendorless into a trailing catch-all', () => {
    const groups = groupPluginsByMaker([
      plugin({ id: 'a', name: 'Solo', manufacturer: 'One Hit' }),
      plugin({ id: 'b', name: 'Anon' }),
      plugin({ id: 'c', name: 'Hall', manufacturer: 'Dragonfly' }),
      plugin({ id: 'd', name: 'Room', manufacturer: 'Dragonfly' }),
    ]);
    expect(groups.map(([maker]) => maker)).toEqual(['Dragonfly', UNKNOWN_MAKER]);
    expect(groups[1][1].map((p) => p.name)).toEqual(['Anon', 'Solo']);
  });

  it('treats a whitespace manufacturer as none', () => {
    const groups = groupPluginsByMaker([plugin({ id: 'a', name: 'Anon', manufacturer: '  ' })]);
    expect(groups).toEqual([[UNKNOWN_MAKER, [expect.objectContaining({ name: 'Anon' })]]]);
  });
});
