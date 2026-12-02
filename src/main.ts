import './style.css';
import { startApp } from './app';
import { loadItems } from './data/items';
import { openProgressStore } from './store/db';
import { registerSW } from 'virtual:pwa-register';

registerSW({ immediate: true });

const root = document.getElementById('app')!;
(async () => {
  try {
    const base = `${import.meta.env.BASE_URL}data/`;
    const items = await loadItems(async (f) => (await fetch(base + f)).json());
    await startApp(root, { items, store: await openProgressStore() });
  } catch (e) {
    root.textContent = `Hanko failed to start: ${(e as Error).message}`;
  }
})();
