import type {
  Kanji, LevelData, LevelPlan, MnemonicFile, Radical, SourceKanji, SourceVocab, Vocab,
} from '../types';

/** Target/cap of vocabulary words per new kanji in a level (cap = this x kanji in the level). */
export const VOCAB_PER_KANJI = 3;
/**
 * The original fixed per-level cap. The first selection pass still runs with it so that every word
 * picked before the per-kanji cap existed stays in the same level (saved progress is keyed by id).
 */
export const LEGACY_VOCAB_PER_LEVEL = 12;
const CJK = /[一-鿿]/g;

export interface BuildInput {
  kanji: SourceKanji[];
  vocab: SourceVocab[];
  plan: LevelPlan[];
  /** Keyed by level number. */
  mnemonics: Record<number, MnemonicFile>;
  /** Words never to pick (editorial blocklist). */
  excludeVocab?: string[];
  /** Curated component glyphs per kanji char; replaces the source `components` for radicals and `requires`. */
  components?: Record<string, string[]>;
}

/**
 * Pure transform: source snapshot + level plan + authored text -> levels.
 * Missing authored text is left empty on purpose; `validateLevels` reports it.
 * Throws only when the plan itself is unusable (unknown or repeated kanji).
 */
export function buildLevels({ kanji: source, vocab: sourceVocab, plan, mnemonics, excludeVocab = [], components: overrides = {} }: BuildInput): LevelData[] {
  const src = new Map(source.map((k) => [k.char, k]));
  const kanjiLevel = new Map<string, number>();
  for (const p of plan) {
    for (const ch of p.kanji) {
      if (!src.has(ch)) throw new Error(`level ${p.level}: kanji ${ch} is not in the source data`);
      if (kanjiLevel.has(ch)) throw new Error(`kanji ${ch} appears in the level plan twice`);
      kanjiLevel.set(ch, p.level);
    }
  }

  const seenRadicals = new Set<string>();
  const usedVocab = new Set<string>(excludeVocab);
  const levels: LevelData[] = [];

  for (const p of plan) {
    const authored = mnemonics[p.level] ?? {};
    const radicals: Radical[] = [];
    const kanji: Kanji[] = [];

    for (const ch of p.kanji) {
      const s = src.get(ch)!;
      const comps = Object.hasOwn(overrides, ch) ? overrides[ch] : s.components;
      for (const comp of comps) {
        if (seenRadicals.has(comp)) continue;
        seenRadicals.add(comp);
        const a = authored[`r:${comp}`] ?? {};
        radicals.push({
          id: `r:${comp}`, type: 'radical', level: p.level, char: comp,
          meanings: a.meanings ?? [], requires: [], mnemonic: { meaning: a.meaning ?? '' },
        });
      }
      const a = authored[`k:${ch}`] ?? {};
      kanji.push({
        id: `k:${ch}`, type: 'kanji', level: p.level, char: ch, jlpt: s.jlpt,
        meanings: a.meanings ?? s.meanings.slice(0, 1),
        requires: comps.map((c) => `r:${c}`),
        readings: { on: s.on, kun: s.kun },
        asked: a.asked ?? (s.on.length > 0 ? 'on' : 'kun'),
        mnemonic: { meaning: a.meaning ?? '', reading: a.reading ?? '' },
      });
    }

    // Vocab: every kanji taught by this level, at least one of them new in this level.
    const rank = (v: SourceVocab) => [v.nf, v.word.length, v.seq] as const;
    const candidates = sourceVocab
      .filter((v) => {
        const chars = v.word.match(CJK) ?? [];
        if (chars.length === 0 || usedVocab.has(v.word)) return false;
        const lv = chars.map((c) => kanjiLevel.get(c));
        return lv.every((x) => x !== undefined && x <= p.level) && lv.some((x) => x === p.level);
      })
      .sort((a, b) => {
        const [x, y] = [rank(a), rank(b)];
        return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
      });
    const chosen: SourceVocab[] = [];
    for (const ch of p.kanji) {
      // coverage pass: make sure each new kanji appears in at least one word
      if (chosen.some((v) => v.word.includes(ch))) continue;
      const v = candidates.find((c) => c.word.includes(ch) && !chosen.includes(c));
      if (v) chosen.push(v);
    }
    const cap = VOCAB_PER_KANJI * p.kanji.length;
    for (const v of candidates) {
      if (chosen.length >= Math.min(LEGACY_VOCAB_PER_LEVEL, cap)) break;
      if (!chosen.includes(v)) chosen.push(v);
    }
    // Extension: add words (never removing any picked above), always serving the new kanji
    // that currently has the fewest chosen words.
    const count = new Map(p.kanji.map((ch) => [ch, chosen.filter((v) => v.word.includes(ch)).length]));
    while (chosen.length < cap) {
      let pick: SourceVocab | undefined;
      let best = Infinity;
      for (const ch of p.kanji) {
        const n = count.get(ch)!;
        if (n >= best) continue;
        const v = candidates.find((c) => c.word.includes(ch) && !chosen.includes(c));
        if (v) { best = n; pick = v; }
      }
      if (!pick) break;
      chosen.push(pick);
      for (const ch of p.kanji) if (pick.word.includes(ch)) count.set(ch, count.get(ch)! + 1);
    }
    const vocab: Vocab[] = chosen.map((v) => {
      usedVocab.add(v.word);
      const chars = [...new Set(v.word.match(CJK) ?? [])];
      return {
        id: `v:${v.word}`, type: 'vocab', level: p.level, word: v.word,
        meanings: v.meanings, readings: v.readings, jmdict: v.seq,
        requires: chars.map((c) => `k:${c}`),
      };
    });

    levels.push({ level: p.level, radicals, kanji, vocab });
  }
  return levels;
}
