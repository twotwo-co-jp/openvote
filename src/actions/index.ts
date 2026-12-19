import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { env } from 'cloudflare:workers';
import {
  ADMIN_TOKEN_BYTES, LIMITS, POLL_ID_BYTES, isAdminToken, isPollId, isVoteString, randomToken, sha256Hex,
} from '../lib/poll/core';
import {
  addResponse, deletePoll, deleteResponse, getPoll, insertPoll, purgeExpired, takeCreateSlot, verifyAdmin,
} from '../lib/poll/db';
import { verifyTurnstile } from '../lib/poll/turnstile';

const text = (max: number) => z.string().trim().min(1).max(max);
const pollId = z.string().refine(isPollId, 'invalid id');
const adminToken = z.string().refine(isAdminToken, 'invalid token');

const e = env as unknown as { DB: D1Database; TURNSTILE_SECRET?: string };

async function requireHuman(token: string | undefined) {
  if (!(await verifyTurnstile(e.TURNSTILE_SECRET, token))) {
    throw new ActionError({ code: 'FORBIDDEN', message: '確認に失敗しました。もう一度お試しください。' });
  }
}

export const server = {
  createPoll: defineAction({
    accept: 'json',
    input: z.object({
      title: text(LIMITS.titleMax),
      note: z.string().trim().max(LIMITS.noteMax).default(''),
      options: z.array(text(LIMITS.optionMax)).min(LIMITS.optionsMin).max(LIMITS.optionsMax)
        .refine((o) => new Set(o).size === o.length, '候補が重複しています'),
      turnstile: z.string().optional(),
    }),
    handler: async (input) => {
      await requireHuman(input.turnstile);
      const now = Date.now();
      await purgeExpired(e.DB, now);
      if (!(await takeCreateSlot(e.DB, now))) {
        throw new ActionError({ code: 'TOO_MANY_REQUESTS', message: '本日の作成上限に達しました。明日またお試しください。' });
      }
      const id = randomToken(POLL_ID_BYTES);
      const admin = randomToken(ADMIN_TOKEN_BYTES);
      await insertPoll(e.DB, { id, adminHash: await sha256Hex(admin), title: input.title, note: input.note, options: input.options }, now);
      // The admin token is returned exactly once and never stored in plain form.
      return { id, adminToken: admin };
    },
  }),

  respond: defineAction({
    accept: 'json',
    input: z.object({
      id: pollId,
      name: text(LIMITS.nameMax),
      votes: z.string(),
      turnstile: z.string().optional(),
    }),
    handler: async (input) => {
      await requireHuman(input.turnstile);
      const now = Date.now();
      const poll = await getPoll(e.DB, input.id, now);
      if (!poll) throw new ActionError({ code: 'NOT_FOUND', message: 'この投票は見つかりません。' });
      if (!isVoteString(input.votes, poll.options.length)) {
        throw new ActionError({ code: 'BAD_REQUEST', message: 'すべての候補に回答してください。' });
      }
      const r = await addResponse(e.DB, poll.id, input.name, input.votes, now);
      if (r === 'full') throw new ActionError({ code: 'CONFLICT', message: `回答は最大${LIMITS.responsesMax}件までです。` });
      return { ok: true as const };
    },
  }),

  removePoll: defineAction({
    accept: 'json',
    input: z.object({ id: pollId, adminToken }),
    handler: async ({ id, adminToken }) => {
      if (!(await verifyAdmin(e.DB, id, adminToken))) {
        throw new ActionError({ code: 'FORBIDDEN', message: '管理リンクが正しくありません。' });
      }
      await deletePoll(e.DB, id);
      return { ok: true as const };
    },
  }),

  removeResponse: defineAction({
    accept: 'json',
    input: z.object({ id: pollId, adminToken, responseId: z.number().int().positive() }),
    handler: async ({ id, adminToken, responseId }) => {
      if (!(await verifyAdmin(e.DB, id, adminToken))) {
        throw new ActionError({ code: 'FORBIDDEN', message: '管理リンクが正しくありません。' });
      }
      await deleteResponse(e.DB, id, responseId);
      return { ok: true as const };
    },
  }),
};
