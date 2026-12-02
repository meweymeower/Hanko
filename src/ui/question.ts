import { romajiToKana } from '../lib/romaji';
import { nextRaw } from '../lib/readingInput';
import type { Feedback, Question, Session } from '../srs/session';
import type { Item } from '../types';
import { canSpeak, speak } from './audio';
import { h, mount } from './dom';

export const itemText = (it: Item) => (it.type === 'vocab' ? it.word : it.char);
const typeLabel = { radical: 'Radical', kanji: 'Kanji', vocab: 'Vocabulary' } as const;

function hint(q: Question): string | null {
  const it = q.item;
  if (it.type === 'radical') return it.mnemonic.meaning;
  if (it.type === 'kanji') return q.kind === 'meaning' ? it.mnemonic.meaning : it.mnemonic.reading;
  return null;
}

/**
 * Runs a Session in `root`. Calls onFinished when an item's last question is answered correctly
 * (so progress can be saved right away) and onDone when the queue is empty.
 */
export function runSession(
  root: HTMLElement,
  session: Session,
  hooks: {
    autoAudio?: boolean; onFinished: (id: string, incorrectCount: number) => Promise<void> | void; onDone: () => void },
) {
  const render = () => {
    const q = session.current();
    if (!q) return hooks.onDone();
    const isReading = q.kind === 'reading';
    let raw = '';
    let state: 'answering' | 'feedback' = 'answering';

    const input = h('input', {
      type: 'text', class: 'answer', autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off', spellcheck: 'false',
      enterkeyhint: 'go', lang: isReading ? 'ja' : 'en',
      placeholder: isReading ? 'type the reading in romaji or kana' : 'type the meaning',
      'aria-label': isReading ? 'Reading' : 'Meaning',
    });
    const message = h('div', { class: 'message', role: 'status' });
    const info = h('div', { class: 'info' });
    const button = h('button', { type: 'submit', class: 'primary' }, 'Check');

    if (isReading) {
      input.addEventListener('input', (e) => {
        const ev = e as InputEvent;
        raw = nextRaw(raw, { inputType: ev.inputType, data: ev.data, value: input.value });
        input.value = romajiToKana(raw);
      });
    }

    const showFeedback = (fb: Feedback) => {
      state = 'feedback';
      input.readOnly = true;
      input.classList.add(fb.result);
      button.textContent = 'Next';
      const say = q.item.type === 'vocab' ? q.item.readings[0] : q.item.type === 'kanji' && q.kind === 'reading' ? q.item.readings[q.item.asked][0] : null;
      if (say && canSpeak()) {
        info.after(h('button', { type: 'button', onclick: () => speak(say) }, '🔊 Play'));
        if (hooks.autoAudio && q.item.type === 'vocab' && q.kind === 'reading') speak(say);
      }
      if (fb.result === 'correct') {
        message.textContent = fb.typo ? `Correct (small typo: ${fb.accepted[0]})` : 'Correct';
      } else {
        message.textContent = `Not quite. Answer: ${fb.accepted.join(', ')}`;
        const m = hint(q);
        if (m) info.textContent = m;
      }
    };

    const form = h('form', { class: 'qform', autocomplete: 'off' }, input, button, message, info);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state === 'feedback') {
        session.next();
        return render();
      }
      const text = input.value.trim();
      if (!text) return;
      const fb = session.submit(isReading ? raw || text : text);
      if (fb.result === 'retry') {
        message.textContent = 'That is a valid reading, but not the one asked for. Try again.';
        input.classList.remove('shake');
        void input.offsetWidth; // restart the animation
        input.classList.add('shake');
        raw = '';
        input.value = '';
        return;
      }
      showFeedback(fb);
      if (fb.finished) await hooks.onFinished(fb.finished.id, fb.finished.incorrectCount);
    });

    mount(
      root,
      h('div', { class: 'progress' }, `${session.remainingItems} item${session.remainingItems === 1 ? '' : 's'} left`),
      h('div', { class: `prompt ${q.item.type}` },
        h('div', { class: 'kind' }, typeLabel[q.item.type]),
        h('div', { class: 'glyph', lang: 'ja' }, itemText(q.item))),
      h('div', { class: `ask ${q.kind}` }, isReading ? 'Reading' : 'Meaning'),
      form,
    );
    input.focus();
  };
  render();
}
