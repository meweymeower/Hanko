import type { Item, Progress } from '../types';

export type ReviewOrder = 'random' | 'weakest' | 'level';

function shuffle<T>(xs: T[], rng: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Order due items for a review session. `weakest` = lowest stage first; `level` = lowest level first. */
export function orderReviews(items: Item[], progress: ReadonlyMap<string, Progress>, order: ReviewOrder, rng: () => number): Item[] {
  const shuffled = shuffle(items, rng); // random tie-break for every order
  const stage = (i: Item) => progress.get(i.id)?.stage ?? 0;
  if (order === 'weakest') return shuffled.sort((a, b) => stage(a) - stage(b));
  if (order === 'level') return shuffled.sort((a, b) => a.level - b.level);
  return shuffled;
}
