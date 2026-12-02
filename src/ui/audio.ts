/** Speak Japanese with the device's own voice (no audio files to ship). Safe to call anywhere. */
export function speak(text: string) {
  const synth = (globalThis as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ja-JP';
  u.rate = 0.85;
  synth.speak(u);
}

export const canSpeak = () => typeof (globalThis as { speechSynthesis?: unknown }).speechSynthesis !== 'undefined';
