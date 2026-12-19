import { describe, expect, it } from 'vitest';
import {
  ADMIN_TOKEN_BYTES, POLL_ID_BYTES, bestOptions, expiryFrom, isAdminToken, isPollId,
  isVoteString, randomToken, safeEqual, sha256Hex, tally, utcDay, LIMITS,
} from './core';

describe('tokens', () => {
  it('poll id has ≥128 bits and validates', () => {
    const id = randomToken(POLL_ID_BYTES);
    expect(id).toHaveLength(22);
    expect(isPollId(id)).toBe(true);
    expect(isAdminToken(id)).toBe(false);
  });
  it('admin token validates and ids are unique', () => {
    const t = randomToken(ADMIN_TOKEN_BYTES);
    expect(isAdminToken(t)).toBe(true);
    const set = new Set(Array.from({ length: 500 }, () => randomToken()));
    expect(set.size).toBe(500);
  });
  it('rejects malformed ids', () => {
    expect(isPollId('')).toBe(false);
    expect(isPollId('a'.repeat(21) + '/')).toBe(false);
    expect(isPollId('../'.repeat(8))).toBe(false);
  });
  it('sha256 is stable and safeEqual compares correctly', async () => {
    const h = await sha256Hex('abc');
    expect(h).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(safeEqual(h, h)).toBe(true);
    expect(safeEqual(h, h.replace(/.$/, '0'))).toBe(h.endsWith('0'));
    expect(safeEqual('a', 'ab')).toBe(false);
  });
});

describe('time', () => {
  it('expires 90 days out and formats UTC day', () => {
    const now = Date.UTC(2026, 11, 20, 12);
    expect(expiryFrom(now) - now).toBe(LIMITS.retentionDays * 86_400_000);
    expect(utcDay(now)).toBe('2026-12-20');
  });
});

describe('tally and best option', () => {
  const rs = [{ votes: '210' }, { votes: '211' }, { votes: '201' }];
  it('counts votes', () => {
    expect(tally(3, rs)).toEqual([
      { yes: 3, maybe: 0, no: 0 },
      { yes: 0, maybe: 2, no: 1 },
      { yes: 0, maybe: 2, no: 1 },
    ]);
  });
  it('picks most ○, then △, then fewest ×', () => {
    expect(bestOptions(tally(3, rs))).toEqual([0]);
    expect(bestOptions(tally(2, [{ votes: '21' }, { votes: '12' }]))).toEqual([0, 1]);
    expect(bestOptions(tally(2, [{ votes: '20' }, { votes: '12' }]))).toEqual([0]);
    expect(bestOptions([{ yes: 1, maybe: 0, no: 2 }, { yes: 1, maybe: 0, no: 0 }])).toEqual([1]);
  });
  it('no responses -> no best', () => {
    expect(bestOptions(tally(3, []))).toEqual([]);
  });
});

describe('vote string', () => {
  it('validates length and alphabet', () => {
    expect(isVoteString('210', 3)).toBe(true);
    expect(isVoteString('21', 3)).toBe(false);
    expect(isVoteString('213', 3)).toBe(false);
    expect(isVoteString('2 0', 3)).toBe(false);
  });
});
