import './style.css';
import { startApp } from './app';
import { loadItems } from './data/items';
import { openProgressStore } from './store/db';
import { registerSW } from 'virtual:pwa-register';

try {
  registerSW({ immediate: true });
} catch {
  /* offline support is optional */
}

const root = document.getElementById('app')!;
const fail = (m: string) => { root.textContent = `Hanko failed to start: ${m}`; };
root.textContent = 'Loading…';
window.addEventListener('error', (e) => fail(e.message));
window.addEventListener('unhandledrejection', (e) => fail(String((e.reason as Error)?.message ?? e.reason)));
(async () => {
  try {
    const base = `${import.meta.env.BASE_URL}data/`;
    const items = await loadItems(async (f) => (await fetch(base + f)).json());
    await startApp(root, { items, store: await openProgressStore() });
  } catch (e) {
    fail((e as Error).message);
  }
})();
