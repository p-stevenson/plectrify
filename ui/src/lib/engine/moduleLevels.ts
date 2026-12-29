import { decodeMeter, METER_FIELDS } from './levelMeter';
import type { ModuleLevel, ModuleLevels } from './types';

/** The status tick's `moduleLevels` ("id,<meter>,clip;id,<meter>,clip", each
    meter as `decodeMeter` reads it) back into levels by module id. Each reading
    names its module, so it is good whatever the page's idea of the rack
    revision — a dragged trim bumps that revision faster than its echoes arrive,
    and readings keyed by slot order had to be dropped while it did, which
    stuttered the meter. Null when there is no reading at all. */
export function decodeModuleLevels(encoded: unknown): ModuleLevels | null {
  if (typeof encoded !== 'string') return null;
  const levels: Record<string, ModuleLevel> = {};
  for (const entry of encoded === '' ? [] : encoded.split(';')) {
    // The id is everything before the meter's fields and the clip flag.
    const parts = entry.split(',');
    const clipped = parts.pop() === '1';
    const meter = decodeMeter(parts.splice(-METER_FIELDS).join(','));
    const id = parts.join(',');
    if (id && meter) levels[id] = { meter, clipped };
  }
  return levels;
}
