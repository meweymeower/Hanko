import type { Item, LevelData } from '../types';

/** Flatten level files into one list: per level radicals, then kanji, then vocab. */
export async function loadItems(getJson: (path: string) => Promise<unknown>): Promise<Item[]> {
  const manifest = (await getJson('manifest.json')) as { levels: number[] };
  const out: Item[] = [];
  for (const n of manifest.levels) {
    const l = (await getJson(`level-${String(n).padStart(2, '0')}.json`)) as LevelData;
    out.push(...l.radicals, ...l.kanji, ...l.vocab);
  }
  return out;
}
