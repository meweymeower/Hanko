import type { Item, Progress } from '../types';

export interface Ctx {
  items: Item[];
  byId: Map<string, Item>;
  progress: Map<string, Progress>;
  now: () => number;
  rng: () => number;
  otherMeanings: (item: Item) => string[];
  save: (...ps: Progress[]) => Promise<void>;
  replaceAll: (ps: Progress[]) => Promise<void>;
  /** Re-render the current screen. */
  refresh: () => void;
}
