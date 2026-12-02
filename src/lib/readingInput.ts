/**
 * The reading box shows kana but keeps the raw romaji the user typed, so "sannin" can become
 * さんにん (converting the already-converted text would lose the n/nn ambiguity).
 * Returns the new raw buffer after an `input` event.
 */
export function nextRaw(raw: string, e: { inputType: string; data: string | null; value: string }): string {
  if (e.inputType === 'insertText' && e.data !== null) return raw + e.data;
  if (e.inputType === 'deleteContentBackward') return raw.slice(0, -1);
  return e.value; // paste, IME, caret edits: trust what is in the box
}
