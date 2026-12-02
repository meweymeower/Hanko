import type { Item, LevelData } from '../types';

const CJK = /[一-鿿]/g;
const blank = (s: string | undefined) => !s || !s.trim();

/** Returns every problem found; an empty array means the data is valid. */
export function validateLevels(levels: LevelData[]): string[] {
  const errors: string[] = [];
  const err = (m: string) => errors.push(m);

  levels.forEach((l, i) => {
    if (l.level !== i + 1) err(`levels must be numbered 1..n in order; found level ${l.level} at position ${i + 1}`);
    if (l.kanji.length === 0) err(`level ${l.level} has no kanji`);
  });

  const items: Item[] = levels.flatMap((l) => [...l.radicals, ...l.kanji, ...l.vocab]);
  const byId = new Map<string, Item>();
  for (const it of items) {
    if (byId.has(it.id)) err(`duplicate id ${it.id}`);
    byId.set(it.id, it);
  }
  for (const l of levels) {
    for (const it of [...l.radicals, ...l.kanji, ...l.vocab]) {
      if (it.level !== l.level) err(`${it.id} says level ${it.level} but is in level ${l.level}`);
    }
  }
  const kanjiByChar = new Map<string, Item>();
  for (const it of items) if (it.type === 'kanji') kanjiByChar.set(it.char, it);

  const primary = new Map<string, string>();
  for (const it of items) {
    if (it.type !== 'kanji' || !it.meanings[0]) continue;
    const m = it.meanings[0].trim().toLowerCase();
    if (primary.has(m)) err(`${it.id} and ${primary.get(m)} share the primary meaning "${m}"`);
    else primary.set(m, it.id);
  }

  for (const it of items) {
    if (it.meanings.length === 0 || it.meanings.some(blank)) err(`${it.id} has no meaning`);

    if (it.type === 'radical') {
      if (blank(it.mnemonic.meaning)) err(`${it.id} has no meaning mnemonic`);
    }

    if (it.type === 'kanji') {
      if (it.readings[it.asked].length === 0) err(`${it.id} has no ${it.asked} reading`);
      if (blank(it.mnemonic.meaning)) err(`${it.id} has no meaning mnemonic`);
      if (blank(it.mnemonic.reading)) err(`${it.id} has no reading mnemonic`);
      if (it.requires.length === 0) err(`${it.id} has no radicals`);
      for (const r of it.requires) {
        const rad = byId.get(r);
        if (!rad || rad.type !== 'radical') err(`${it.id} uses unknown radical ${r}`);
        else if (rad.level > it.level) err(`${it.id} (level ${it.level}) uses untaught radical ${r} (level ${rad.level})`);
      }
    }

    if (it.type === 'vocab') {
      if (it.readings.length === 0 || it.readings.some(blank)) err(`${it.id} has no reading`);
      const chars = it.word.match(CJK) ?? [];
      if (chars.length === 0) err(`${it.id} contains no kanji`);
      for (const ch of chars) {
        const k = kanjiByChar.get(ch);
        if (!k) err(`${it.id} uses kanji ${ch} which is not taught anywhere`);
        else if (k.level > it.level) err(`${it.id} (level ${it.level}) uses kanji ${ch} not taught until level ${k.level}`);
      }
      for (const r of it.requires) {
        const k = byId.get(r);
        if (!k || k.type !== 'kanji') err(`${it.id} requires unknown kanji ${r}`);
      }
    }
  }
  return errors;
}
