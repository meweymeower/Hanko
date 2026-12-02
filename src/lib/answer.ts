import { romajiToKana } from './romaji';

export interface MeaningResult {
  correct: boolean;
  /** True when accepted only thanks to typo tolerance. */
  typo: boolean;
  /** The accepted meaning that matched. */
  match?: string;
}

export function normalizeMeaning(s: string): string {
  let t = s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/-/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  // "to eat" == "eat", "a person" == "person"
  t = t.replace(/^to (?=\S)/, '').replace(/^(a|an|the) (?=\S)/, '');
  return t;
}

/** Optimal-string-alignment distance: insert, delete, substitute, swap adjacent. */
export function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** Allowed typos by length of the accepted answer: 1-3 letters none, 4-6 one, 7+ two. */
export function maxTypos(len: number): number {
  return len <= 3 ? 0 : len <= 6 ? 1 : 2;
}

/**
 * Check a typed English meaning.
 * `otherMeanings` is every meaning of the *other* items; typing one of those exactly is wrong,
 * never a typo (stops "mouth" passing for "month").
 */
export function checkMeaning(
  input: string,
  accepted: string[],
  opts: { otherMeanings?: Iterable<string> } = {},
): MeaningResult {
  const n = normalizeMeaning(input);
  const acc = accepted.map((a) => ({ raw: a, norm: normalizeMeaning(a) })).filter((a) => a.norm);
  if (!n) return { correct: false, typo: false };
  const exact = acc.find((a) => a.norm === n);
  if (exact) return { correct: true, typo: false, match: exact.raw };
  for (const o of opts.otherMeanings ?? []) {
    if (normalizeMeaning(o) === n) return { correct: false, typo: false };
  }
  for (const a of acc) {
    if (editDistance(n, a.norm) <= maxTypos(a.norm.length)) return { correct: true, typo: true, match: a.raw };
  }
  return { correct: false, typo: false };
}

export function toHiragana(s: string): string {
  return s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

export type ReadingResult = 'correct' | 'retry' | 'incorrect';

/**
 * Check a typed reading (romaji or kana; romaji is converted, katakana is treated as hiragana).
 * Exact match against `accepted` is correct. A match against `alternate` (a valid reading of a
 * kanji that is not the one being asked for) is "retry": shake and let the user try again.
 */
export function checkReading(input: string, accepted: string[], alternate: string[] = []): ReadingResult {
  const norm = (s: string) => toHiragana(s.normalize('NFKC').trim());
  const typed = norm(romajiToKana(input.trim(), { flush: true }));
  if (!typed) return 'incorrect';
  if (accepted.some((a) => norm(a) === typed)) return 'correct';
  if (alternate.some((a) => norm(a) === typed)) return 'retry';
  return 'incorrect';
}
