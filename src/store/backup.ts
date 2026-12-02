import type { Progress } from '../types';

export const BACKUP_VERSION = 1;

export function serializeBackup(progress: Progress[], now: number): string {
  const sorted = [...progress].sort((a, b) => a.id.localeCompare(b.id));
  return JSON.stringify({ app: 'hanko', version: BACKUP_VERSION, exportedAt: new Date(now).toISOString(), progress: sorted }, null, 1);
}

const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** Parse and strictly validate a backup file. Throws an Error with a readable message. */
export function parseBackup(text: string): Progress[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Not a valid JSON file.');
  }
  const d = data as { app?: unknown; version?: unknown; progress?: unknown };
  if (!d || typeof d !== 'object' || d.app !== 'hanko') throw new Error('This is not a Hanko backup.');
  if (d.version !== BACKUP_VERSION) throw new Error(`Unsupported backup version ${String(d.version)}.`);
  if (!Array.isArray(d.progress)) throw new Error('Backup has no progress list.');

  const seen = new Set<string>();
  return d.progress.map((raw: unknown, i) => {
    const p = raw as Record<string, unknown>;
    const where = `entry ${i + 1}`;
    if (!p || typeof p !== 'object') throw new Error(`${where} is not an object.`);
    if (typeof p.id !== 'string' || !/^[rkv]:.+/.test(p.id)) throw new Error(`${where} has a bad id.`);
    if (seen.has(p.id)) throw new Error(`${p.id} appears twice.`);
    seen.add(p.id);
    if (!Number.isInteger(p.stage) || (p.stage as number) < 1 || (p.stage as number) > 9) throw new Error(`${p.id} has a bad stage.`);
    if (!(p.nextReview === null || isNum(p.nextReview))) throw new Error(`${p.id} has a bad review time.`);
    if (!(p.passedAt === null || isNum(p.passedAt))) throw new Error(`${p.id} has a bad passed time.`);
    if (!isNum(p.startedAt)) throw new Error(`${p.id} has a bad start time.`);
    for (const f of ['reviews', 'lapses'] as const) {
      if (p[f] !== undefined && !(Number.isInteger(p[f]) && (p[f] as number) >= 0)) throw new Error(`${p.id} has a bad ${f} count.`);
    }
    if (p.nextReview === null && p.stage !== 9) throw new Error(`${p.id} has no review time but is not burned.`);
    const out: Progress = {
      id: p.id, stage: p.stage as number, nextReview: p.nextReview as number | null,
      passedAt: p.passedAt as number | null, startedAt: p.startedAt,
    };
    if (p.reviews !== undefined) out.reviews = p.reviews as number;
    if (p.lapses !== undefined) out.lapses = p.lapses as number;
    return out;
  });
}
