// Pure helpers for community polls. No I/O so they are unit-testable.

export const LIMITS = {
  titleMax: 60,
  noteMax: 200,
  optionsMin: 2,
  optionsMax: 20,
  optionMax: 40,
  nameMax: 20,
  responsesMax: 100,
  createPerDay: 2000,
  retentionDays: 90,
} as const;

/** Vote values stored one char per option. */
export type Vote = '2' | '1' | '0'; // ○ △ ×
export const VOTE_LABEL: Record<Vote, string> = { '2': '○', '1': '△', '0': '×' };

const B64URL = /^[A-Za-z0-9_-]+$/;

function toBase64Url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Random URL-safe token from the platform CSPRNG. 16 bytes = 128 bits -> 22 chars. */
export function randomToken(bytes = 16): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export const POLL_ID_BYTES = 16;
export const ADMIN_TOKEN_BYTES = 32;
/** Length of a base64url string for n bytes. */
const b64Len = (n: number) => Math.ceil((n * 4) / 3);

export function isPollId(s: string): boolean {
  return s.length === b64Len(POLL_ID_BYTES) && B64URL.test(s);
}
export function isAdminToken(s: string): boolean {
  return s.length === b64Len(ADMIN_TOKEN_BYTES) && B64URL.test(s);
}

export async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Constant-time string compare (for equal-length hex digests). */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function expiryFrom(nowMs: number): number {
  return nowMs + LIMITS.retentionDays * 24 * 60 * 60 * 1000;
}

export function utcDay(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export interface Tally {
  yes: number;
  maybe: number;
  no: number;
}

/** Per-option counts across all responses. */
export function tally(optionCount: number, responses: { votes: string }[]): Tally[] {
  const t: Tally[] = Array.from({ length: optionCount }, () => ({ yes: 0, maybe: 0, no: 0 }));
  for (const r of responses) {
    for (let i = 0; i < optionCount; i++) {
      const v = r.votes[i];
      if (v === '2') t[i]!.yes++;
      else if (v === '1') t[i]!.maybe++;
      else if (v === '0') t[i]!.no++;
    }
  }
  return t;
}

/**
 * Indices of the best option(s): most ○, then most △, then fewest ×.
 * Empty when there are no responses.
 */
export function bestOptions(tallies: Tally[]): number[] {
  if (tallies.every((t) => t.yes + t.maybe + t.no === 0)) return [];
  const key = (t: Tally) => [t.yes, t.maybe, -t.no] as const;
  const cmp = (a: Tally, b: Tally) => {
    const ka = key(a);
    const kb = key(b);
    for (let i = 0; i < 3; i++) if (ka[i] !== kb[i]) return ka[i]! - kb[i]!;
    return 0;
  };
  let best = tallies[0]!;
  for (const t of tallies) if (cmp(t, best) > 0) best = t;
  return tallies.flatMap((t, i) => (cmp(t, best) === 0 ? [i] : []));
}

/** Valid vote string for `optionCount` options. */
export function isVoteString(s: string, optionCount: number): boolean {
  return s.length === optionCount && /^[012]+$/.test(s);
}
