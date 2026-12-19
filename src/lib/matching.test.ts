import { describe, expect, it } from 'vitest';
import { closeness, emptyAnswer, validCount, type Answer, type QuestionStances } from './matching';

const ans = (value: Answer['value'], weight: 1 | 2 = 1): Answer => ({ value, skipped: false, weight, touched: true });
const skip = (): Answer => ({ value: null, skipped: true, weight: 1, touched: true });

describe('closeness', () => {
  it('全問一致なら 100', () => {
    const stances: QuestionStances[] = [{ a: 2 }, { a: -1 }];
    expect(closeness([ans(2), ans(-1)], stances, 'a')).toEqual({ pct: 100, compared: 2 });
  });

  it('全問が正反対なら 0', () => {
    const stances: QuestionStances[] = [{ a: 2 }, { a: -2 }];
    expect(closeness([ans(-2), ans(2)], stances, 'a')).toEqual({ pct: 0, compared: 2 });
  });

  it('「わからない」は計算から除外される', () => {
    const stances: QuestionStances[] = [{ a: 2 }, { a: -2 }];
    expect(closeness([ans(2), skip()], stances, 'a')).toEqual({ pct: 100, compared: 1 });
  });

  it('政党が「記載なし」(null) の質問は除外される', () => {
    const stances: QuestionStances[] = [{ a: null }, { a: 1 }];
    expect(closeness([ans(-2), ans(1)], stances, 'a')).toEqual({ pct: 100, compared: 1 });
  });

  it('重視（重み2倍）が分子・分母に効く', () => {
    // 差0（重み2）+ 差4（重み1）: 1 - 4/(8+4) = 0.666… → 67
    const stances: QuestionStances[] = [{ a: 1 }, { a: 2 }];
    expect(closeness([ans(1, 2), ans(-2)], stances, 'a').pct).toBe(67);
  });

  it('比較できる質問が無ければ pct は null', () => {
    expect(closeness([skip()], [{ a: 1 }], 'a')).toEqual({ pct: null, compared: 0 });
  });

  it('同じ入力は常に同じ結果（決定性）', () => {
    const stances: QuestionStances[] = [{ a: 1 }, { a: 0 }, { a: -2 }];
    const answers = [ans(2), ans(-1, 2), ans(0)];
    expect(closeness(answers, stances, 'a')).toEqual(closeness(answers, stances, 'a'));
  });
});

describe('validCount', () => {
  it('未回答と「わからない」は数えない', () => {
    expect(validCount([ans(1), skip(), emptyAnswer(), ans(0)])).toBe(2);
  });
});
