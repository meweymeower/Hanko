import type { Progress } from '../types';

const HOUR = 3600_000;
const DAY = 24 * HOUR;

export const GURU_STAGE = 5;
export const BURNED_STAGE = 9;

/**
 * Wait after *reaching* each stage. Index = stage.
 * Months are fixed-length (30 and 120 days) so schedules never depend on the calendar or DST.
 */
const INTERVALS_MS: Record<number, number> = {
  1: 4 * HOUR,
  2: 8 * HOUR,
  3: 1 * DAY,
  4: 2 * DAY,
  5: 7 * DAY,
  6: 14 * DAY,
  7: 30 * DAY,
  8: 120 * DAY,
};

export type StageGroup = 'apprentice' | 'guru' | 'master' | 'enlightened' | 'burned';

export function stageInfo(stage: number): { group: StageGroup; label: string } {
  if (stage >= 1 && stage <= 4) return { group: 'apprentice', label: `Apprentice ${stage}` };
  if (stage === 5 || stage === 6) return { group: 'guru', label: `Guru ${stage - 4}` };
  if (stage === 7) return { group: 'master', label: 'Master' };
  if (stage === 8) return { group: 'enlightened', label: 'Enlightened' };
  if (stage === 9) return { group: 'burned', label: 'Burned' };
  throw new RangeError(`invalid stage ${stage}`);
}

export function intervalMs(stage: number): number | null {
  if (stage === BURNED_STAGE) return null;
  const v = INTERVALS_MS[stage];
  if (v === undefined) throw new RangeError(`invalid stage ${stage}`);
  return v;
}

/** Called when an item passes its lesson quiz: enters SRS at Apprentice 1. */
export function startSrs(id: string, now: number): Progress {
  return { id, stage: 1, nextReview: now + INTERVALS_MS[1], passedAt: null, startedAt: now, reviews: 0, lapses: 0 };
}

/**
 * Stage after a review with wrong answers. `incorrectCount` is the total number of wrong
 * attempts on the item in that review (meaning + reading). Every two wrong answers cost one
 * step, rounded up; the step is doubled at Guru and above. Never below Apprentice 1.
 */
export function droppedStage(stage: number, incorrectCount: number): number {
  if (incorrectCount < 1) return stage;
  const step = stage >= GURU_STAGE ? 2 : 1;
  return Math.max(1, stage - Math.ceil(incorrectCount / 2) * step);
}

/** Apply one finished review: all questions answered, `incorrectCount` wrong attempts in total. */
export function applyReview(p: Progress, incorrectCount: number, now: number): Progress {
  if (p.stage < 1 || p.stage > BURNED_STAGE) throw new RangeError(`invalid stage ${p.stage}`);
  if (p.stage === BURNED_STAGE) return p;
  const stage = incorrectCount === 0 ? p.stage + 1 : droppedStage(p.stage, incorrectCount);
  const iv = intervalMs(stage);
  return {
    ...p,
    stage,
    nextReview: iv === null ? null : now + iv,
    passedAt: p.passedAt ?? (stage >= GURU_STAGE ? now : null),
    reviews: (p.reviews ?? 0) + 1,
    lapses: (p.lapses ?? 0) + (incorrectCount > 0 ? 1 : 0),
  };
}

export function isDue(p: Progress, now: number): boolean {
  return p.nextReview !== null && p.nextReview <= now;
}
