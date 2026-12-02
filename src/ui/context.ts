import type { Settings } from '../settings';
import type { Item, Progress } from '../types';

export interface Ctx {
  items: Item[];
  byId: Map<string, Item>;
  progress: Map<string, Progress>;
  settings: Settings;
  now: () => number;
  rng: () => number;
  otherMeanings: (item: Item) => string[];
  save: (...ps: Progress[]) => Promise<void>;
  replaceAll: (ps: Progress[]) => Promise<void>;
  /** Re-render the current screen. */
  refresh: () => void;
}
