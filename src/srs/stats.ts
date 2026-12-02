import type { Item, Progress } from '../types';
import { isDue, stageInfo, type StageGroup } from './scheduler';

type ProgressMap = ReadonlyMap<string, Progress>;
const HOUR = 3600_000;

export function dueItems(progress: ProgressMap, now: number): Progress[] {
  return [...progress.values()].filter((p) => isDue(p, now)).sort((a, b) => a.nextReview! - b.nextReview!);
}

/** Reviews that become due in each of the next `hours` one-hour windows (already-due ones excluded). */
export function upcomingByHour(progress: ProgressMap, now: number, hours = 24): number[] {
  return window(progress, now, hours, HOUR);
}

/** Same, in 24-hour windows. */
export function upcomingByDay(progress: ProgressMap, now: number, days = 7): number[] {
  return window(progress, now, days, 24 * HOUR);
}

function window(progress: ProgressMap, now: number, n: number, size: number): number[] {
  const out = new Array<number>(n).fill(0);
  for (const p of progress.values()) {
    if (p.nextReview === null || p.nextReview <= now) continue;
    const i = Math.floor((p.nextReview - now) / size);
    if (i < n) out[i]++;
  }
  return out;
}

export type Breakdown = Record<StageGroup | 'notStarted', number>;

/** How many items of a level sit in each stage group. */
export function levelBreakdown(items: Item[], progress: ProgressMap, level: number): Breakdown {
  const b: Breakdown = { notStarted: 0, apprentice: 0, guru: 0, master: 0, enlightened: 0, burned: 0 };
  for (const it of items) {
    if (it.level !== level) continue;
    const p = progress.get(it.id);
    if (p) b[stageInfo(p.stage).group]++;
    else b.notStarted++;
  }
  return b;
}

/** Overall counts per stage group, like the dashboard totals. */
export function stageTotals(progress: ProgressMap): Record<StageGroup, number> {
  const t: Record<StageGroup, number> = { apprentice: 0, guru: 0, master: 0, enlightened: 0, burned: 0 };
  for (const p of progress.values()) t[stageInfo(p.stage).group]++;
  return t;
}

/** Items you keep getting wrong: enough reviews and a high lapse ratio, worst first. */
export function troubleItems(progress: ProgressMap, minReviews = 4, minRatio = 0.4): Progress[] {
  return [...progress.values()]
    .filter((p) => (p.reviews ?? 0) >= minReviews && (p.lapses ?? 0) / (p.reviews ?? 1) >= minRatio && p.stage < 9)
    .sort((a, b) => (b.lapses ?? 0) / (b.reviews ?? 1) - (a.lapses ?? 0) / (a.reviews ?? 1) || (b.reviews ?? 0) - (a.reviews ?? 0));
}
