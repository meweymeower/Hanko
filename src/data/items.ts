import type { Item, LevelData } from '../types';

/** Flatten level files into one list: per level radicals, then kanji, then vocab. */
export async function loadItems(getJson: (path: string) => Promise<unknown>): Promise<Item[]> {
  const manifest = (await getJson('manifest.json')) as { levels: number[] };
  // All levels at once: 200+ requests one after another left the screen blank for a long time.
  const levels = (await Promise.all(
    manifest.levels.map((n) => getJson(`level-${String(n).padStart(2, '0')}.json`)),
  )) as LevelData[];
  return levels.flatMap((l) => [...l.radicals, ...l.kanji, ...l.vocab]);
}
