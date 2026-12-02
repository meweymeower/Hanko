import type { Progress } from '../types';

export interface ProgressStore {
  getAll(): Promise<Progress[]>;
  put(p: Progress): Promise<void>;
  putMany(ps: Progress[]): Promise<void>;
  /** Delete everything, then write `ps`, in one transaction. */
  replaceAll(ps: Progress[]): Promise<void>;
}

const STORE = 'progress';

const done = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('transaction aborted'));
  });

export async function openProgressStore(name = 'hanko', factory: IDBFactory = indexedDB): Promise<ProgressStore> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = factory.open(name, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  return {
    async getAll() {
      const req = db.transaction(STORE).objectStore(STORE).getAll();
      return new Promise<Progress[]>((resolve, reject) => {
        req.onsuccess = () => resolve(req.result as Progress[]);
        req.onerror = () => reject(req.error);
      });
    },
    async put(p) {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(p);
      await done(tx);
    },
    async putMany(ps) {
      const tx = db.transaction(STORE, 'readwrite');
      for (const p of ps) tx.objectStore(STORE).put(p);
      await done(tx);
    },
    async replaceAll(ps) {
      const tx = db.transaction(STORE, 'readwrite');
      const os = tx.objectStore(STORE);
      os.clear();
      for (const p of ps) os.put(p);
      await done(tx);
    },
  };
}
