export type ItemType = 'radical' | 'kanji' | 'vocab';
export type ReadingType = 'on' | 'kun';

interface Base {
  /** `r:<char>`, `k:<char>` or `v:<word>`. Unique across all levels. */
  id: string;
  type: ItemType;
  level: number;
  /** Accepted meanings; the first one is the one shown. */
  meanings: string[];
  /** Ids of items that must reach Guru before this one unlocks. */
  requires: string[];
}

export interface Radical extends Base {
  type: 'radical';
  char: string;
  mnemonic: { meaning: string };
}

export interface Kanji extends Base {
  type: 'kanji';
  char: string;
  jlpt: number;
  /** Hiragana. Kun readings are stems without okurigana. */
  readings: { on: string[]; kun: string[] };
  /** Which reading type the review asks for; the other type triggers a "retry". */
  asked: ReadingType;
  mnemonic: { meaning: string; reading: string };
}

export interface Vocab extends Base {
  type: 'vocab';
  word: string;
  readings: string[];
  /** JMdict entry id (ent_seq). */
  jmdict: number;
}

export type Item = Radical | Kanji | Vocab;

export interface LevelData {
  level: number;
  radicals: Radical[];
  kanji: Kanji[];
  vocab: Vocab[];
}

/** Per-item SRS state. Items with no Progress record have not been started. */
export interface Progress {
  id: string;
  /** 1-4 Apprentice, 5-6 Guru, 7 Master, 8 Enlightened, 9 Burned. */
  stage: number;
  /** Epoch ms of next review; null when burned. */
  nextReview: number | null;
  /** Epoch ms when the item first reached Guru; null before that. */
  passedAt: number | null;
  startedAt: number;
  /** Finished reviews, and how many of them had at least one wrong answer. Absent in old backups. */
  reviews?: number;
  lapses?: number;
}

// ---- source / authored content shapes (see content/) ----

export interface SourceKanji {
  char: string;
  jlpt: number;
  strokes: number;
  meanings: string[];
  on: string[];
  kun: string[];
  components: string[];
}

export interface SourceVocab {
  seq: number;
  word: string;
  readings: string[];
  meanings: string[];
  /** JMdict frequency bucket (1 = most common); 99 = none. */
  nf: number;
}

export interface LevelPlan {
  level: number;
  kanji: string[];
}

/** One entry in content/mnemonics/level-NN.json, keyed by item id. */
export interface Authored {
  meanings?: string[];
  asked?: ReadingType;
  meaning?: string;
  reading?: string;
}
export type MnemonicFile = Record<string, Authored>;
