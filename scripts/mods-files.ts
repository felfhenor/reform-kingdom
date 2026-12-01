import type { ModFile } from '@interfaces';
import { Uint8ArrayReader, Uint8ArrayWriter, ZipWriter } from '@zip.js/zip.js';
import fs from 'fs-extra';
import path from 'path';
import rec from 'recursive-readdir';

export const MODS_DIR = path.resolve('mods');
export const MAPDATA_DIR = path.resolve('public/mapdata');

const encoder = new TextEncoder();
const decoder = new TextDecoder();

// Tiled needs the tilesets on disk to open a map; the game swaps in its own by file name.
export function modMapJson(
  map: { tilesets: { source?: string }[] },
  indent = 1,
): string {
  return JSON.stringify(
    {
      ...map,
      tilesets: map.tilesets.map((tileset) =>
        tileset.source
          ? { ...tileset, source: `tilesets/${path.basename(tileset.source)}` }
          : tileset,
      ),
    },
    null,
    indent,
  );
}

const gameTilesets = (): string[] =>
  fs.readdirSync(MAPDATA_DIR).filter((file) => file.endsWith('.tsj'));

// A mod's maps as Tiled can open them anywhere: game tilesets the map reaches outside the mod for are pointed at
// maps/tilesets/ and copied in (with their images), so a packed mod doesn't depend on the game's folders.
export function modMapsPortable(files: ModFile[]): ModFile[] {
  const game = new Set(gameTilesets());
  const has = new Set(files.map((file) => file.path));
  const needed = new Set<string>();
  const out = files.map((file) => {
    if (!/^maps\/[^/]+\.json$/.test(file.path) || file.path.includes('.patch.'))
      return file;
    const map = JSON.parse(decoder.decode(file.data)) as {
      tilesets: { source?: string }[];
    };
    const outside = (t: { source?: string }) =>
      !!t.source &&
      game.has(path.basename(t.source)) &&
      !has.has(path.posix.join('maps', t.source));
    const tilesets = map.tilesets ?? [];
    if (!tilesets.some(outside)) return file;
    // Only the game's tilesets move; the mod's own art keeps its path.
    const moved = tilesets.map((t) => {
      if (!outside(t)) return t;
      needed.add(path.basename(t.source!));
      return { ...t, source: `tilesets/${path.basename(t.source!)}` };
    });
    return {
      ...file,
      data: encoder.encode(
        JSON.stringify({ ...map, tilesets: moved }, null, 1),
      ),
    };
  });
  for (const tsj of needed) {
    const image = String(
      fs.readJsonSync(path.join(MAPDATA_DIR, tsj)).image ?? '',
    );
    for (const name of [tsj, image].filter(Boolean)) {
      const to = `maps/tilesets/${name}`;
      if (has.has(to)) continue;
      out.push({
        path: to,
        data: new Uint8Array(fs.readFileSync(path.join(MAPDATA_DIR, name))),
      });
      has.add(to);
    }
  }
  return out;
}

export function modDirs(only?: string): string[] {
  return fs
    .readdirSync(MODS_DIR)
    .filter((name) => fs.statSync(path.join(MODS_DIR, name)).isDirectory())
    .filter((name) => !only || name === only);
}

export async function modDirFiles(name: string): Promise<ModFile[]> {
  const dir = path.join(MODS_DIR, name);
  const files = await rec(dir);
  return files.map((file: string) => ({
    path: path.relative(dir, file).split(path.sep).join('/'),
    data: new Uint8Array(fs.readFileSync(file)),
  }));
}

export async function zipModFiles(files: ModFile[]): Promise<Uint8Array> {
  const writer = new ZipWriter(new Uint8ArrayWriter());
  for (const file of files) {
    await writer.add(file.path, new Uint8ArrayReader(file.data));
  }
  return writer.close();
}
