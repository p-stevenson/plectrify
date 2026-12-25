import type { PluginInfo } from './types';

/** One of the folders the user added, and the files the engine found in it. */
export interface CaptureFolder {
  /** Absolute path. */
  path: string;
  /** Paths inside the folder, with `/` on every OS. */
  files: string[];
  /** The folder holds more files than the engine lists. */
  truncated: boolean;
}

export interface CaptureState {
  folders: CaptureFolder[];
  scanning: boolean;
}

export const EMPTY_CAPTURES: CaptureState = { folders: [], scanning: false };

/** A capture or impulse response, named the way the engine takes it. */
export interface CaptureFile {
  folder: string;
  file: string;
}

/** Where the browser is: a folder inside one of the user's (`dir` ends in `/`,
    or is empty at its top). Null is the list of the user's folders. */
export type CaptureLocation = { folder: string; dir: string } | null;

export interface CaptureListing {
  folders: { name: string; count: number; location: { folder: string; dir: string } }[];
  files: CaptureFile[];
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Plugins that load these files, best first. Compared without spaces, dashes
    or case. The engine still checks the plugin's state before changing it. */
const PLAYER_NAMES = ['gateway', 'neuralampmodeler'];

const playerRank = (plugin: Pick<PluginInfo, 'name' | 'format'>) =>
  plugin.format === 'legacy'
    ? -1
    : PLAYER_NAMES.indexOf(plugin.name.replace(/[\s_-]+/g, '').toLowerCase());

export function playsCaptures(plugin: Pick<PluginInfo, 'name' | 'format'>): boolean {
  return playerRank(plugin) >= 0;
}

/** The installed plugin a new card for a capture runs. */
export function capturePlayer(plugins: readonly PluginInfo[]): PluginInfo | undefined {
  return plugins.filter(playsCaptures).sort((a, b) => playerRank(a) - playerRank(b))[0];
}

export function parseCaptureState(data: unknown): CaptureState {
  const { folders, scanning } = (data ?? {}) as { folders?: unknown; scanning?: unknown };
  return {
    scanning: scanning === true,
    folders: (Array.isArray(folders) ? folders : []).flatMap((entry: unknown) => {
      const { path, files, truncated } = (entry ?? {}) as Partial<Record<string, unknown>>;
      if (typeof path !== 'string' || !Array.isArray(files)) return [];
      return [
        {
          path,
          files: files.filter((f): f is string => typeof f === 'string'),
          truncated: truncated === true,
        },
      ];
    }),
  };
}

const lastPart = (path: string) =>
  path
    .split(/[\\/]/)
    .filter((part) => part !== '')
    .at(-1) ?? path;

export const folderName = (location: { folder: string; dir: string }) =>
  lastPart(location.dir || location.folder);

/** The file's name without its extension. */
export const captureName = ({ file }: CaptureFile) => lastPart(file).replace(/\.[^.]+$/, '');

export const isImpulseResponse = ({ file }: CaptureFile) => /\.wav$/i.test(file);

export const captureKey = ({ folder, file }: CaptureFile) => `${folder}|${file}`;

const byCaptureName = (a: CaptureFile, b: CaptureFile) =>
  collator.compare(captureName(a), captureName(b));

/** What one folder shows: its subfolders, then its own files, each A–Z. */
export function browseCaptures(
  folders: readonly CaptureFolder[],
  at: CaptureLocation,
): CaptureListing {
  if (at === null)
    return {
      folders: folders.map(({ path, files }) => ({
        name: lastPart(path),
        count: files.length,
        location: { folder: path, dir: '' },
      })),
      files: [],
    };

  const counts = new Map<string, number>();
  const files: CaptureFile[] = [];
  for (const file of folders.find((f) => f.path === at.folder)?.files ?? []) {
    if (!file.startsWith(at.dir)) continue;
    const rest = file.slice(at.dir.length);
    const slash = rest.indexOf('/');
    if (slash < 0) files.push({ folder: at.folder, file });
    else {
      const name = rest.slice(0, slash);
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }

  return {
    folders: [...counts]
      .sort(([a], [b]) => collator.compare(a, b))
      .map(([name, count]) => ({
        name,
        count,
        location: { folder: at.folder, dir: `${at.dir}${name}/` },
      })),
    files: files.sort(byCaptureName),
  };
}

/** Every file whose path holds each word typed, wherever it is. */
export function searchCaptures(folders: readonly CaptureFolder[], query: string): CaptureFile[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return folders
    .flatMap(({ path, files }) =>
      files
        .filter((file) => {
          const text = `${lastPart(path)}/${file}`.toLowerCase();
          return words.every((word) => text.includes(word));
        })
        .map((file) => ({ folder: path, file })),
    )
    .sort(byCaptureName);
}

/** The steps from the list of folders down to `at`. */
export function captureTrail(at: CaptureLocation): { name: string; location: CaptureLocation }[] {
  const trail: { name: string; location: CaptureLocation }[] = [
    { name: 'All folders', location: null },
  ];
  if (at === null) return trail;
  trail.push({ name: lastPart(at.folder), location: { folder: at.folder, dir: '' } });
  let dir = '';
  for (const part of at.dir.split('/').filter(Boolean)) {
    dir += `${part}/`;
    trail.push({ name: part, location: { folder: at.folder, dir } });
  }
  return trail;
}
