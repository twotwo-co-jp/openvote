/**
 * 政策マッチング計算エンジン（純関数・DOM非依存）。
 *
 * 近さ = 100 × (1 − Σ(重み×差) ÷ Σ(重み×4))
 *  - 差 = |あなたの回答 − 政党のコーディング|（0〜4）
 *  - 「わからない」と政党の「記載なし」(score=null) は分子・分母の両方から除外
 *  - 回答はこのモジュール内で完結し、外部へ送信・保存しない
 */

export type Score = -2 | -1 | 0 | 1 | 2;

export interface Answer {
  /** 未回答 / わからない のとき null */
  value: Score | null;
  /** 「わからない」を明示的に選んだ */
  skipped: boolean;
  /** 重視する = 2、通常 = 1 */
  weight: 1 | 2;
  /** 一度でも操作した */
  touched: boolean;
}

export interface QuestionStances {
  /** partyId → score（null = 記載なし） */
  [partyId: string]: Score | null;
}

export interface Closeness {
  /** 0〜100。比較できる質問が無ければ null */
  pct: number | null;
  /** 比較に使った質問数 */
  compared: number;
}

export const MAX_DIFF = 4;
/** 結果を出すために必要な、有効回答（わからない以外）の最小数 */
export const MIN_VALID_ANSWERS = 3;

export const emptyAnswer = (): Answer => ({ value: null, skipped: false, weight: 1, touched: false });

export function isValid(a: Answer): boolean {
  return a.touched && !a.skipped && a.value !== null;
}

export function validCount(answers: Answer[]): number {
  return answers.filter(isValid).length;
}

export function closeness(answers: Answer[], stances: QuestionStances[], partyId: string): Closeness {
  let num = 0;
  let den = 0;
  let compared = 0;
  stances.forEach((q, i) => {
    const a = answers[i];
    const s = q[partyId];
    if (!a || !isValid(a) || s === null || s === undefined) return;
    num += a.weight * Math.abs((a.value as Score) - s);
    den += a.weight * MAX_DIFF;
    compared++;
  });
  if (den === 0) return { pct: null, compared: 0 };
  return { pct: Math.round(100 * (1 - num / den)), compared };
}
