const table: Record<string, string> = {};
const add = (s: string) => {
  const p = s.split(' ');
  for (let i = 0; i < p.length; i += 2) table[p[i]] = p[i + 1];
};

add('a あ i い u う e え o お');
add('ka か ki き ku く ke け ko こ ga が gi ぎ gu ぐ ge げ go ご');
add('sa さ si し su す se せ so そ za ざ zi じ zu ず ze ぜ zo ぞ');
add('ta た ti ち tu つ te て to と da だ di ぢ du づ de で do ど');
add('na な ni に nu ぬ ne ね no の ha は hi ひ hu ふ he へ ho ほ');
add('ba ば bi び bu ぶ be べ bo ぼ pa ぱ pi ぴ pu ぷ pe ぺ po ぽ');
add('ma ま mi み mu む me め mo も ya や yu ゆ yo よ ye いぇ');
add('ra ら ri り ru る re れ ro ろ wa わ wi うぃ wu う we うぇ wo を');
add('shi し chi ち tsu つ fu ふ ji じ');
add('she しぇ che ちぇ je じぇ fa ふぁ fi ふぃ fe ふぇ fo ふぉ');
add('xa ぁ xi ぃ xu ぅ xe ぇ xo ぉ la ぁ li ぃ lu ぅ le ぇ lo ぉ');
add('xya ゃ xyu ゅ xyo ょ lya ゃ lyu ゅ lyo ょ xwa ゎ lwa ゎ');
add('xtu っ xtsu っ ltu っ ltsu っ - ー');

const yoon: [string, string][] = [
  ['ky', 'き'], ['gy', 'ぎ'], ['sy', 'し'], ['sh', 'し'], ['zy', 'じ'], ['jy', 'じ'],
  ['ty', 'ち'], ['cy', 'ち'], ['ch', 'ち'], ['dy', 'ぢ'], ['ny', 'に'], ['hy', 'ひ'],
  ['by', 'び'], ['py', 'ぴ'], ['my', 'み'], ['ry', 'り'], ['j', 'じ'],
];
for (const [p, k] of yoon) {
  table[p + 'a'] = k + 'ゃ';
  table[p + 'u'] = k + 'ゅ';
  table[p + 'o'] = k + 'ょ';
}

/** Every proper prefix of a table key: input that may still become a kana. */
const prefixes = new Set<string>(['n']);
for (const key of Object.keys(table)) {
  for (let i = 1; i < key.length; i++) prefixes.add(key.slice(0, i));
}

const VOWELS = 'aiueo';
const isVowel = (c: string | undefined) => c !== undefined && VOWELS.includes(c);
/** Consonants that become small tsu (っ) when doubled. */
const DOUBLING = new Set('bcdfghjkmpqrstvwz');

/**
 * Convert romaji to hiragana. Anything that is not romaji (kana, digits, ...) passes through.
 *
 * Live mode (default): a trailing "n" and other unfinished sequences ("k", "sh") are left as typed,
 * so the result is safe to show while the user is still typing.
 * `flush: true` is for submitting: a trailing "n" becomes ん.
 *
 * Rules worth knowing: "nn" and "n'" give ん; "nn" directly before a vowel or y is ん plus the
 * next syllable (konnichiha -> こんにちは); "n" before any other consonant is ん; doubled
 * consonants and "tch" give っ; long vowels are plain sequences (ou, oo, uu, ...).
 */
export function romajiToKana(raw: string, opts: { flush?: boolean } = {}): string {
  const s = raw.toLowerCase();
  let out = '';
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (DOUBLING.has(ch) && s[i + 1] === ch) {
      out += 'っ';
      i += 1;
      continue;
    }
    if (ch === 't' && s[i + 1] === 'c' && s[i + 2] === 'h') {
      out += 'っ';
      i += 1;
      continue;
    }
    if (ch === 'n') {
      const next = s[i + 1];
      if (next === undefined) {
        out += opts.flush ? 'ん' : 'n';
        i += 1;
        continue;
      }
      if (next === "'" || next === '’') {
        out += 'ん';
        i += 2;
        continue;
      }
      if (next === 'n') {
        const after = s[i + 2];
        out += 'ん';
        i += isVowel(after) || after === 'y' ? 1 : 2;
        continue;
      }
      if (!isVowel(next) && next !== 'y') {
        out += 'ん';
        i += 1;
        continue;
      }
      // vowel or y: fall through to the table (na, ni, nya, ...)
    }
    let matched = false;
    for (let len = Math.min(4, s.length - i); len >= 1; len--) {
      const kana = table[s.slice(i, i + len)];
      if (kana) {
        out += kana;
        i += len;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    const rest = s.slice(i);
    if (prefixes.has(rest)) {
      out += rest;
      break;
    }
    out += ch;
    i += 1;
  }
  return out;
}
