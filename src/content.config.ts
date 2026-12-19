import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** 出典：全データに必須。原資料と確認日（対照日）を持つ。 */
const source = z.string().min(1);
const asOf = z.string().min(1);

const parties = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/data/parties' }),
  schema: z.object({
    name: z.string(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    leader: z.string(),
    founded: z.string(),
    members: z.string(),
    seatsLower: z.number().int().nonnegative(),
    seatsUpper: z.number().int().nonnegative(),
    grant: z.string(),
    policy: z.array(z.object({ topic: z.string(), quote: z.string(), source })),
    voteRecords: z.array(
      z.object({ promise: z.string(), bill: z.string(), vote: z.enum(['賛成', '反対', '棄権']) }),
    ),
    funds: z.object({
      total: z.string(),
      income: z.array(z.object({ label: z.string(), pct: z.number() })),
      expense: z.array(z.object({ label: z.string(), pct: z.number() })),
    }),
  }),
});

/**
 * 政策マッチングの質問と、各政党の立場コーディング。
 * 中立ルール「推測しない」をスキーマで強制する：
 *  - score があるなら原文引用(quote)が必須
 *  - score が null（記載なし）なら理由(reason)が必須
 */
const stance = z
  .object({
    party: z.string(),
    score: z.union([z.literal(-2), z.literal(-1), z.literal(0), z.literal(1), z.literal(2), z.null()]),
    quote: z.string().optional(),
    reason: z.string().optional(),
    source,
    asOf,
  })
  .refine((s) => (s.score === null ? !!s.reason : !!s.quote), {
    message: 'score があるなら quote、score が null なら reason が必要です',
  });

const questions = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/data/questions' }),
  schema: z.object({
    order: z.number().int().positive(),
    topic: z.string(),
    text: z.string(),
    note: z.string(),
    stances: z.array(stance).min(1),
  }),
});

const members = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/data/members' }),
  schema: z.object({
    name: z.string(),
    /** ひらがなの読み。五十音順の並べ替えに使う（漢字の字コード順にしない） */
    reading: z.string().regex(/^[\u3041-\u3096ー 　]+$/, 'ひらがなで入力してください'),
    party: z.string(),
    house: z.enum(['衆議院', '参議院']),
    district: z.string(),
    terms: z.number().int().positive(),
    committee: z.string(),
    role: z.string(),
    source,
    asOf,
  }),
});

/**
 * 議題対照：議題ごとに各党の記載を並べる。
 * 「記載なし」は空欄ではなく明示し、その理由を必須にする（推測しない）。
 */
const issuePosition = z
  .object({
    party: z.string(),
    text: z.string().nullable(),
    reason: z.string().optional(),
    source,
    asOf,
  })
  .refine((p) => (p.text === null ? !!p.reason : true), { message: 'text が null のときは reason が必要です' });

const issues = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/data/issues' }),
  schema: z.object({
    order: z.number().int().positive(),
    topic: z.string(),
    positions: z.array(issuePosition).min(1),
  }),
});

/** 確定した選挙結果。予測・合成値は置かない。 */
const results = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/data/results' }),
  schema: z
    .object({
      house: z.enum(['衆議院', '参議院']),
      round: z.number().int().positive(),
      totalSeats: z.number().int().positive(),
      seats: z.array(z.object({ party: z.string(), seats: z.number().int().nonnegative() })),
      otherSeats: z.number().int().nonnegative(),
      source,
      asOf,
    })
    .refine((r) => r.seats.reduce((a, s) => a + s.seats, 0) + r.otherSeats === r.totalSeats, {
      message: '議席数の合計が totalSeats と一致しません',
    }),
});

/**
 * 政党支持率：調査主体ごとにそのまま並べる。平均・合成・予測は作らない。
 * 調査方法が違えば数値は比べられないので、方法・件数・対象を必ず持たせる。
 */
const approval = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/data/approval' }),
  schema: z.object({
    name: z.string(),
    method: z.string(),
    sampleSize: z.number().int().positive(),
    population: z.string(),
    surveys: z
      .array(
        z
          .object({
            label: z.string(),
            fieldwork: z.string(),
            values: z.array(z.object({ party: z.string(), pct: z.number().min(0).max(100) })).min(1),
            /** 上記以外（その他の政党・支持なし・わからない） */
            others: z.number().min(0).max(100),
            source,
            asOf,
          })
          .refine((s) => Math.abs(s.values.reduce((a, v) => a + v.pct, 0) + s.others - 100) < 0.3, {
            message: '各値の合計が100%になりません',
          }),
      )
      .min(2),
  }),
});

/** 地域（都道府県）。選挙の所在地を地図に結びつける。code は JIS X 0401 の2桁 */
const regions = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/data/regions' }),
  schema: z.object({ name: z.string(), code: z.string().regex(/^\d{2}$/) }),
});

/**
 * 確定した投票率（実データ）。総務省の選挙結果調の表をそのまま転記する。
 * 架空サンプルの results・approval とは別コレクションで、混ぜない。
 */
const turnout = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/data/turnout' }),
  schema: z
    .object({
      house: z.enum(['衆議院', '参議院']),
      round: z.number().int().positive(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      name: z.string(),
      /** 都道府県別の値の基礎となる表：衆議院は小選挙区、参議院は選挙区 */
      basis: z.string(),
      national: z.number().min(0).max(100),
      prefectures: z.record(z.string().regex(/^\d{2}$/), z.number().min(0).max(100)),
      source,
      url: z.url(),
      pageUrl: z.url(),
      asOf,
    })
    .refine((t) => Object.keys(t.prefectures).length === 47, { message: '都道府県は47件必要です' }),
});

const elections = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/data/elections' }),
  schema: z.object({
    name: z.string(),
    region: z.string(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    type: z.enum(['国政選挙', '首長選挙', '地方議会']),
    status: z.enum(['予定', '告示済み', '終了']),
    source,
    asOf,
  }),
});

const candidates = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/data/candidates' }),
  schema: z.object({
    name: z.string(),
    election: z.string(),
    party: z.string().nullable(),
    bio: z.string(),
    source,
    asOf,
  }),
});

/**
 * 参考調査。世論を代表しないため、結果には必ず方法(method)と件数(count)を併記する。
 * 結果の数値はデータとして固定し、閲覧者の操作では変化させない（中立ルール案 docs/NEUTRALITY.md 参照）。
 */
const polls = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/data/polls' }),
  schema: z.object({
    tag: z.string(),
    question: z.string(),
    options: z.array(z.object({ label: z.string(), pct: z.number().min(0).max(100) })).length(2),
    count: z.number().int().nonnegative(),
    method: z.string(),
    source,
    asOf,
  }),
});

export const collections = { parties, questions, members, issues, results, approval, turnout, regions, elections, candidates, polls };
