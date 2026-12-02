import { describe, expect, it } from 'vitest';
import type { Kanji, Radical, Vocab } from '../types';
import { makeOtherMeanings, Session } from './session';

const rad: Radical = { id: 'r:a', type: 'radical', level: 1, char: 'a', meanings: ['sun'], requires: [], mnemonic: { meaning: '' } };
const kan: Kanji = {
  id: 'k:山', type: 'kanji', level: 1, char: '山', jlpt: 5, meanings: ['mountain'], requires: ['r:a'],
  readings: { on: ['さん'], kun: ['やま'] }, asked: 'kun', mnemonic: { meaning: '', reading: '' },
};
const voc: Vocab = { id: 'v:山', type: 'vocab', level: 1, word: '山', meanings: ['mountain'], readings: ['やま'], jmdict: 1, requires: ['k:山'] };

const first = () => 0; // deterministic: shuffle keeps a stable order for these tests
const run = (items = [rad, kan]) => new Session(items, { rng: first });

/** Answer whatever is asked with the right answer; returns the finished events. */
function answerAllCorrectly(s: Session) {
  const finished: string[] = [];
  while (!s.done) {
    const q = s.current()!;
    const ans = q.kind === 'meaning' ? q.item.meanings[0] : q.item.type === 'vocab' ? q.item.readings[0] : (q.item as Kanji).readings.kun[0];
    const fb = s.submit(ans);
    if (fb.finished) finished.push(fb.finished.id);
    s.next();
  }
  return finished;
}

describe('Session', () => {
  it('asks one question for a radical and two for a kanji', () => {
    expect(new Session([rad], { rng: first }).current()!.kind).toBe('meaning');
    const k = new Session([kan], { rng: first });
    const kinds = new Set<string>();
    let guard = 0;
    while (!k.done && guard++ < 10) {
      const q = k.current()!;
      kinds.add(q.kind);
      k.submit(q.kind === 'meaning' ? 'mountain' : 'やま');
      k.next();
    }
    expect(kinds).toEqual(new Set(['meaning', 'reading']));
  });

  it('finishes an item with 0 wrong when everything is right', () => {
    const s = run();
    const out: { id: string; n: number }[] = [];
    while (!s.done) {
      const q = s.current()!;
      const fb = s.submit(q.kind === 'meaning' ? q.item.meanings[0] : 'やま');
      if (fb.finished) out.push({ id: fb.finished.id, n: fb.finished.incorrectCount });
      s.next();
    }
    expect(out.sort((a, b) => a.id.localeCompare(b.id))).toEqual([{ id: 'k:山', n: 0 }, { id: 'r:a', n: 0 }]);
    expect(s.remainingItems).toBe(0);
  });

  it('counts a wrong answer and re-asks the question later', () => {
    const s = new Session([rad], { rng: first });
    const fb = s.submit('wrong');
    expect(fb.result).toBe('incorrect');
    expect(fb.accepted).toEqual(['sun']);
    expect(fb.finished).toBeUndefined();
    s.next();
    expect(s.done).toBe(false);
    const ok = s.submit('sun');
    expect(ok.result).toBe('correct');
    expect(ok.finished).toEqual({ id: 'r:a', incorrectCount: 1 });
    s.next();
    expect(s.done).toBe(true);
  });

  it('adds up wrong answers across both questions of a kanji', () => {
    const s = new Session([kan], { rng: first });
    let finished: { incorrectCount: number } | undefined;
    s.submit('nope'); s.next();            // wrong #1 (whichever question came first)
    while (!s.done) {
      const q = s.current()!;
      if (s.incorrectCount('k:山') < 2 && q.kind === 'reading') { s.submit('nope'); s.next(); continue; }
      const fb = s.submit(q.kind === 'meaning' ? 'mountain' : 'やま');
      if (fb.finished) finished = fb.finished;
      s.next();
    }
    expect(finished!.incorrectCount).toBeGreaterThanOrEqual(1);
  });

  it('retry keeps the question open and costs nothing', () => {
    const s = new Session([kan], { rng: first });
    while (s.current()!.kind !== 'reading') { s.submit('mountain'); s.next(); }
    const fb = s.submit('san'); // valid on reading, but kun is asked
    expect(fb.result).toBe('retry');
    expect(s.incorrectCount('k:山')).toBe(0);
    expect(s.current()!.kind).toBe('reading');
    expect(s.submit('yama').result).toBe('correct'); // no next() needed after retry
  });

  it('vocab reading has no retry: another reading is simply wrong', () => {
    const s = new Session([voc], { rng: first });
    while (s.current()!.kind !== 'reading') { s.submit('mountain'); s.next(); }
    expect(s.submit('san').result).toBe('incorrect');
  });

  it('flags a typo-accepted meaning', () => {
    const s = new Session([kan], { rng: first });
    while (s.current()!.kind !== 'meaning') { s.submit('やま'); s.next(); }
    const fb = s.submit('mountian');
    expect(fb).toMatchObject({ result: 'correct', typo: true });
  });

  it('refuses double submits and advancing with nothing to advance', () => {
    const s = new Session([rad], { rng: first });
    expect(() => s.next()).toThrow();
    s.submit('sun');
    expect(() => s.submit('sun')).toThrow();
  });

  it('uses other items\' meanings to reject near-misses', () => {
    const month: Radical = { ...rad, id: 'r:m', meanings: ['month'] };
    const mouth: Radical = { ...rad, id: 'r:o', meanings: ['mouth'] };
    const s = new Session([month], { rng: first, otherMeanings: makeOtherMeanings([month, mouth]) });
    expect(s.submit('mouth').result).toBe('incorrect');
  });

  it('finishes every item exactly once when answered correctly', () => {
    const s = new Session([rad, kan, voc], { rng: Math.random });
    const done = answerAllCorrectly(s);
    expect(done.sort()).toEqual(['k:山', 'r:a', 'v:山']);
  });
});
