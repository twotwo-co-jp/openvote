import { LIMITS, expiryFrom, safeEqual, sha256Hex, utcDay } from './core';

export interface PollRow {
  id: string;
  title: string;
  note: string;
  options: string[];
  createdAt: number;
  expiresAt: number;
}
export interface ResponseRow {
  id: number;
  name: string;
  votes: string;
  createdAt: number;
}

/** Remove everything past its retention date. Cheap enough to run on each create. */
export async function purgeExpired(db: D1Database, now: number): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM responses WHERE poll_id IN (SELECT id FROM polls WHERE expires_at <= ?)').bind(now),
    db.prepare('DELETE FROM polls WHERE expires_at <= ?').bind(now),
    // Counters older than a week carry no value.
    db.prepare('DELETE FROM daily_counter WHERE day < ?').bind(utcDay(now - 7 * 86_400_000)),
  ]);
}

/** Atomically take one slot from today's global creation budget. */
export async function takeCreateSlot(db: D1Database, now: number): Promise<boolean> {
  const day = utcDay(now);
  const row = await db
    .prepare(
      `INSERT INTO daily_counter (day, count) VALUES (?, 1)
       ON CONFLICT(day) DO UPDATE SET count = count + 1 WHERE count < ?
       RETURNING count`,
    )
    .bind(day, LIMITS.createPerDay)
    .first<{ count: number }>();
  return row !== null;
}

export async function insertPoll(
  db: D1Database,
  p: { id: string; adminHash: string; title: string; note: string; options: string[] },
  now: number,
): Promise<void> {
  await db
    .prepare('INSERT INTO polls (id, admin_hash, title, note, options, created_at, expires_at) VALUES (?,?,?,?,?,?,?)')
    .bind(p.id, p.adminHash, p.title, p.note, JSON.stringify(p.options), now, expiryFrom(now))
    .run();
}

export async function getPoll(db: D1Database, id: string, now: number): Promise<PollRow | null> {
  const r = await db
    .prepare('SELECT id, title, note, options, created_at, expires_at FROM polls WHERE id = ? AND expires_at > ?')
    .bind(id, now)
    .first<{ id: string; title: string; note: string; options: string; created_at: number; expires_at: number }>();
  if (!r) return null;
  return { id: r.id, title: r.title, note: r.note, options: JSON.parse(r.options) as string[], createdAt: r.created_at, expiresAt: r.expires_at };
}

export async function listResponses(db: D1Database, pollId: string): Promise<ResponseRow[]> {
  const { results } = await db
    .prepare('SELECT id, name, votes, created_at FROM responses WHERE poll_id = ? ORDER BY id LIMIT ?')
    .bind(pollId, LIMITS.responsesMax)
    .all<{ id: number; name: string; votes: string; created_at: number }>();
  return results.map((r) => ({ id: r.id, name: r.name, votes: r.votes, createdAt: r.created_at }));
}

export type AddResponseResult = 'ok' | 'full';

/** Insert a response unless the poll is full, and push the expiry out. One atomic batch. */
export async function addResponse(
  db: D1Database,
  pollId: string,
  name: string,
  votes: string,
  now: number,
): Promise<AddResponseResult> {
  const [ins] = await db.batch([
    db
      .prepare(
        `INSERT INTO responses (poll_id, name, votes, created_at)
         SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM responses WHERE poll_id = ?) < ?`,
      )
      .bind(pollId, name, votes, now, pollId, LIMITS.responsesMax),
    db.prepare('UPDATE polls SET expires_at = ? WHERE id = ?').bind(expiryFrom(now), pollId),
  ]);
  return ins!.meta.changes > 0 ? 'ok' : 'full';
}

/** True when `token` is the admin token of poll `id`. Compares hashes in constant time. */
export async function verifyAdmin(db: D1Database, id: string, token: string): Promise<boolean> {
  const r = await db.prepare('SELECT admin_hash FROM polls WHERE id = ?').bind(id).first<{ admin_hash: string }>();
  const given = await sha256Hex(token);
  // Compare against a fixed-length dummy when the poll is missing so timing does not reveal existence.
  return safeEqual(r?.admin_hash ?? '0'.repeat(64), given) && r !== null;
}

export async function deletePoll(db: D1Database, id: string): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM responses WHERE poll_id = ?').bind(id),
    db.prepare('DELETE FROM polls WHERE id = ?').bind(id),
  ]);
}

export async function deleteResponse(db: D1Database, pollId: string, responseId: number): Promise<void> {
  await db.prepare('DELETE FROM responses WHERE poll_id = ? AND id = ?').bind(pollId, responseId).run();
}
