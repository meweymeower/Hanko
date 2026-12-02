import { toHiragana } from './answer';
import { normalizeMeaning } from './answer';
import { romajiToKana } from './romaji';
import type { Item } from '../types';

const texts = (it: Item): { glyph: string; readings: string[] } => {
  if (it.type === 'radical') return { glyph: it.char, readings: [] };
  if (it.type === 'kanji') return { glyph: it.char, readings: [...it.readings.on, ...it.readings.kun] };
  return { glyph: it.word, readings: it.readings };
};

/** Search by glyph, English meaning, or reading (romaji or kana). Best matches first, max 60. */
export function searchItems(items: Item[], query: string): Item[] {
  const q = query.trim();
  if (!q) return [];
  const nq = normalizeMeaning(q);
  const kana = toHiragana(romajiToKana(q, { flush: true }));
  const hasKana = /[ぁ-ゖ]/.test(kana);
  const scored: [number, Item][] = [];
  for (const it of items) {
    const { glyph, readings } = texts(it);
    let score = 0;
    if (glyph === q) score = 100;
    else if (glyph.includes(q)) score = 60;
    for (const m of it.meanings.map(normalizeMeaning)) {
      if (nq && m === nq) score = Math.max(score, 90);
      else if (nq && m.startsWith(nq)) score = Math.max(score, 70);
      else if (nq.length >= 2 && m.includes(nq)) score = Math.max(score, 40);
    }
    if (hasKana) {
      for (const r of readings.map(toHiragana)) {
        if (r === kana) score = Math.max(score, 80);
        else if (r.startsWith(kana)) score = Math.max(score, 50);
      }
    }
    if (score > 0) scored.push([score, it]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, 60).map(([, it]) => it);
}

/** Items that list `item` as a prerequisite: the kanji built from a radical, the words using a kanji. */
export const usedBy = (items: Item[], item: Item): Item[] => items.filter((i) => i.requires.includes(item.id));
