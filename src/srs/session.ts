import { checkMeaning, checkReading } from '../lib/answer';
import type { Item } from '../types';

export type QuestionKind = 'meaning' | 'reading';
export interface Question {
  item: Item;
  kind: QuestionKind;
}
export interface Feedback {
  result: 'correct' | 'incorrect' | 'retry';
  typo: boolean;
  /** What would have been accepted (for showing after a wrong answer). */
  accepted: string[];
  /** Set when this answer completed the item's last question. */
  finished?: { id: string; incorrectCount: number };
}

export const questionKinds = (item: Item): QuestionKind[] =>
  item.type === 'radical' ? ['meaning'] : ['meaning', 'reading'];

export function acceptedFor(q: Question): string[] {
  if (q.kind === 'meaning') return q.item.meanings;
  if (q.item.type === 'kanji') return q.item.readings[q.item.asked];
  if (q.item.type === 'vocab') return q.item.readings;
  return [];
}

function alternateFor(q: Question): string[] {
  if (q.kind === 'reading' && q.item.type === 'kanji') return q.item.readings[q.item.asked === 'on' ? 'kun' : 'on'];
  return [];
}

/** Every meaning of every *other* item, for the typo-vs-different-word guard. */
export function makeOtherMeanings(items: Item[]): (item: Item) => string[] {
  const all = items.flatMap((i) => i.meanings.map((m) => [i.id, m] as const));
  return (item) => all.filter(([id]) => id !== item.id).map(([, m]) => m);
}

function shuffle<T>(xs: T[], rng: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * A quiz/review run. All questions of all items are shuffled together; an item is finished
 * once each of its questions has been answered correctly. A wrong answer counts against the
 * item and the question comes back at the end of the queue. A "retry" (valid but unasked
 * reading) counts for nothing and keeps the same question open.
 *
 * Flow: current() -> submit(text) -> (unless retry) next() -> current() ...
 */
export class Session {
  private queue: Question[];
  private incorrect = new Map<string, number>();
  private pendingKinds = new Map<string, number>();
  private awaitingNext: 'correct' | 'incorrect' | null = null;
  readonly total: number;

  constructor(
    items: Item[],
    private opts: { otherMeanings?: (item: Item) => Iterable<string>; rng?: () => number } = {},
  ) {
    const qs = items.flatMap((item) => questionKinds(item).map((kind) => ({ item, kind })));
    this.total = items.length;
    for (const it of items) this.pendingKinds.set(it.id, questionKinds(it).length);
    this.queue = shuffle(qs, opts.rng ?? Math.random);
  }

  current(): Question | null {
    return this.queue[0] ?? null;
  }
  get done(): boolean {
    return this.queue.length === 0;
  }
  /** Items not yet finished. */
  get remainingItems(): number {
    return [...this.pendingKinds.values()].filter((n) => n > 0).length;
  }
  incorrectCount(id: string): number {
    return this.incorrect.get(id) ?? 0;
  }

  submit(input: string): Feedback {
    const q = this.current();
    if (!q) throw new Error('session is finished');
    if (this.awaitingNext) throw new Error('call next() before submitting again');
    const accepted = acceptedFor(q);

    if (q.kind === 'meaning') {
      const r = checkMeaning(input, q.item.meanings, { otherMeanings: this.opts.otherMeanings?.(q.item) });
      return this.record(q, r.correct ? 'correct' : 'incorrect', r.typo, accepted);
    }
    const r = checkReading(input, accepted, alternateFor(q));
    if (r === 'retry') return { result: 'retry', typo: false, accepted };
    return this.record(q, r, false, accepted);
  }

  private record(q: Question, result: 'correct' | 'incorrect', typo: boolean, accepted: string[]): Feedback {
    this.awaitingNext = result;
    const fb: Feedback = { result, typo, accepted };
    if (result === 'incorrect') {
      this.incorrect.set(q.item.id, this.incorrectCount(q.item.id) + 1);
    } else {
      const left = (this.pendingKinds.get(q.item.id) ?? 1) - 1;
      this.pendingKinds.set(q.item.id, left);
      if (left === 0) fb.finished = { id: q.item.id, incorrectCount: this.incorrectCount(q.item.id) };
    }
    return fb;
  }

  next(): void {
    if (!this.awaitingNext) throw new Error('nothing to advance from');
    const q = this.queue.shift()!;
    if (this.awaitingNext === 'incorrect') this.queue.push(q);
    this.awaitingNext = null;
  }
}
