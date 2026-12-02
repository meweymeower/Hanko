import type { Item, Progress } from '../types';

export type ItemRef = Pick<Item, 'id' | 'type' | 'level' | 'requires'>;
export type ProgressMap = ReadonlyMap<string, Progress>;

/** "Guru" for unlocking means: reached Guru at least once (a later drop does not re-lock). */
const hasPassed = (progress: ProgressMap, id: string) => progress.get(id)?.passedAt != null;

const TYPE_ORDER = { radical: 0, kanji: 1, vocab: 2 } as const;

export function levelProgress(items: ItemRef[], progress: ProgressMap, level: number) {
  const kanji = items.filter((i) => i.level === level && i.type === 'kanji');
  return { total: kanji.length, passed: kanji.filter((k) => hasPassed(progress, k.id)).length };
}

/** The lowest level is always open; each next one opens when 90% of the previous level's kanji passed. */
export function unlockedLevels(items: ItemRef[], progress: ProgressMap): Set<number> {
  const levels = [...new Set(items.map((i) => i.level))].sort((a, b) => a - b);
  const open = new Set<number>();
  levels.forEach((level, idx) => {
    if (idx === 0) return void open.add(level);
    const prev = levels[idx - 1];
    if (!open.has(prev)) return;
    const { total, passed } = levelProgress(items, progress, prev);
    if (passed * 10 >= total * 9) open.add(level);
  });
  return open;
}

/** Items that can be learned now: not started, level open, and every prerequisite has passed. */
export function availableLessons(items: ItemRef[], progress: ProgressMap): ItemRef[] {
  const open = unlockedLevels(items, progress);
  return items
    .map((item, idx) => ({ item, idx }))
    .filter(
      ({ item }) =>
        !progress.has(item.id) && open.has(item.level) && item.requires.every((r) => hasPassed(progress, r)),
    )
    .sort(
      (a, b) =>
        a.item.level - b.item.level || TYPE_ORDER[a.item.type] - TYPE_ORDER[b.item.type] || a.idx - b.idx,
    )
    .map(({ item }) => item);
}
