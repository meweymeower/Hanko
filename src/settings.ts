import type { ReviewOrder } from './srs/order';

export interface Settings {
  lessonBatch: number;
  /** Max items per review session; 0 = everything that is due. */
  reviewBatch: number;
  reviewOrder: ReviewOrder;
  autoAudio: boolean;
}

export const DEFAULT_SETTINGS: Settings = { lessonBatch: 5, reviewBatch: 50, reviewOrder: 'random', autoAudio: false };
const KEY = 'hanko.settings';
const ORDERS: ReviewOrder[] = ['random', 'weakest', 'level'];

/** Coerce anything (including junk from storage) into valid settings. */
export function sanitizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const int = (v: unknown, lo: number, hi: number, d: number) =>
    typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : d;
  return {
    lessonBatch: int(r.lessonBatch, 1, 20, DEFAULT_SETTINGS.lessonBatch),
    reviewBatch: int(r.reviewBatch, 0, 500, DEFAULT_SETTINGS.reviewBatch),
    reviewOrder: ORDERS.includes(r.reviewOrder as ReviewOrder) ? (r.reviewOrder as ReviewOrder) : DEFAULT_SETTINGS.reviewOrder,
    autoAudio: typeof r.autoAudio === 'boolean' ? r.autoAudio : DEFAULT_SETTINGS.autoAudio,
  };
}

export function loadSettings(storage: Pick<Storage, 'getItem'> = localStorage): Settings {
  try {
    return sanitizeSettings(JSON.parse(storage.getItem(KEY) ?? 'null'));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: Settings, storage: Pick<Storage, 'setItem'> = localStorage) {
  try {
    storage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable: settings last for this session only */
  }
}
