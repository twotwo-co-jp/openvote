import { useState } from 'react';
import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger } from '@ui-sdk/react/accordion';
import { Button } from '@ui-sdk/react/button';
import { Label } from '@ui-sdk/react/label';
import { Listbox, ListboxItem } from '@ui-sdk/react/listbox';
import { Meter, MeterIndicator, MeterTrack } from '@ui-sdk/react/meter';
import { Progress, ProgressIndicator, ProgressTrack } from '@ui-sdk/react/progress';
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio';
import { Separator } from '@ui-sdk/react/separator';
import { Toggle } from '@ui-sdk/react/toggle';
import {
  MIN_VALID_ANSWERS, closeness, emptyAnswer, validCount,
  type Answer, type Score,
} from '../lib/matching';

export interface QuizParty { id: string; name: string; color: string }
export interface QuizStance { score: Score | null; text: string; source: string }
export interface QuizQuestion {
  topic: string; text: string; note: string;
  stances: Record<string, QuizStance>;
}
interface Props { parties: QuizParty[]; questions: QuizQuestion[] }

const SCALE: [string, Score][] = [['賛成', 2], ['やや賛成', 1], ['どちらとも', 0], ['やや反対', -1], ['反対', -2]];
const label = (v: Score | null) => SCALE.find((s) => s[1] === v)?.[0] ?? '記載なし';
const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`);

export default function Quiz({ parties, questions }: Props) {
  const [answers, setAnswers] = useState<Answer[]>(() => questions.map(emptyAnswer));
  const [idx, setIdx] = useState(0);
  const [warn, setWarn] = useState('');
  const [showResult, setShowResult] = useState(false);

  const q = questions[idx];
  const a = answers[idx];
  const checked = a.touched && !a.skipped && a.value !== null ? String(a.value) : null;
  const last = idx === questions.length - 1;
  const stanceTable = questions.map((qq) =>
    Object.fromEntries(parties.map((p) => [p.id, qq.stances[p.id]?.score ?? null])),
  );

  const update = (patch: Partial<Answer>) => {
    setWarn('');
    setAnswers((prev) => prev.map((x, i) => (i === idx ? { ...x, ...patch, touched: true } : x)));
  };
  const goto = (i: number) => { setIdx(i); setWarn(''); };

  const next = () => {
    if (!a.touched) return setWarn('選択肢を選ぶか、「わからない」を選んでから進んでください。');
    if (!last) return goto(idx + 1);
    if (validCount(answers) < MIN_VALID_ANSWERS)
      return setWarn(`結果を出すには、「わからない」以外の回答が${MIN_VALID_ANSWERS}問以上必要です（現在 ${validCount(answers)}問）。`);
    setShowResult(true);
    window.scrollTo(0, 0);
  };
  const reset = () => {
    setAnswers(questions.map(emptyAnswer)); setIdx(0); setShowResult(false); setWarn('');
    window.scrollTo(0, 0);
  };

  if (showResult) {
    const results = parties
      .map((p) => ({ party: p, ...closeness(answers, stanceTable, p.id) }))
      .sort((x, y) => (y.pct ?? -1) - (x.pct ?? -1));
    return (
      <div key="result">
        <div className="card !p-6">
          <h2 className="mb-1 font-serif text-2xl">あなたの回答との近さ</h2>
          <p className="mb-2 text-[13.5px] text-sub">
            「わからない」以外の{validCount(answers)}問への回答と、各政党の公式文書からコーディングした立場との近さです。
            並び順はあなた個人の回答との近さ順であり、政党の評価や順位付けではありません。この結果は集計・公表されません。
          </p>
          {results.map((r) => (
            <div className="result-bar grid grid-cols-[150px_1fr_96px] items-center gap-3 py-2.5 max-sm:grid-cols-[104px_1fr_84px]" key={r.party.id}>
              <span className="font-serif text-[16.5px] font-extrabold"><span className="dot" style={{ background: r.party.color }} />{r.party.name}</span>
              <Meter value={r.pct ?? 0} min={0} max={100} aria-label={`${r.party.name}との近さ`}>
                <MeterTrack><MeterIndicator /></MeterTrack>
              </Meter>
              <span className="text-right text-[19px] font-black tabular-nums">
                {r.pct === null ? '—' : `${r.pct}%`}
                <small className="block text-[10.5px] font-normal text-sub">近さ・{r.compared}問で比較</small>
              </span>
            </div>
          ))}
          <p className="src">立場コーディング：各党公式文書の原文に基づく（架空サンプル）。「記載なし」の課題は政党ごとに計算から除外しているため、比較した質問数が政党によって異なります</p>
          <div className="mt-6 flex gap-2.5">
            <Button onClick={() => { setShowResult(false); setIdx(0); window.scrollTo(0, 0); }}>回答を見直す</Button>
            <Button onClick={reset}>最初からやり直す</Button>
          </div>
        </div>
        <h3 className="mb-1.5 mt-7 font-serif text-xl">内訳とコーディング根拠</h3>
        <p className="mb-4 text-[13.5px] text-sub">政党ごとに、質問別のあなたの回答・政党のコーディング・差・根拠原文を確認できます。</p>
        <Accordion multiple keepMounted className="!max-w-none">
          {results.map((r) => (
            <AccordionItem className="breakdown" value={r.party.id} key={r.party.id}>
              <AccordionHeader>
                <AccordionTrigger>
                  <span><span className="dot" style={{ background: r.party.color }} />{r.party.name}　近さ {r.pct === null ? '—' : `${r.pct}%`}</span>
                  <span className="ml-auto text-xs font-normal text-sub max-sm:hidden">質問ごとの内訳と根拠原文</span>
                </AccordionTrigger>
              </AccordionHeader>
              <AccordionPanel className="pb-0 text-ink">
                {questions.map((qq, i) => {
                  const ans = answers[i];
                  const st = qq.stances[r.party.id];
                  const excluded = !ans.touched || ans.skipped || st.score === null;
                  const mine = !ans.touched ? '未回答' : ans.skipped ? 'わからない' : label(ans.value) + (ans.weight === 2 ? '（重視）' : '');
                  const theirs = st.score === null ? '記載なし' : `${label(st.score)}（${signed(st.score)}）`;
                  return (
                    <div key={qq.topic}>
                      {i > 0 && <Separator />}
                      <div className="py-3">
                        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 text-[13.5px]">
                          <span className="font-black">{i + 1}. {qq.topic}</span>
                          <span className="text-sub">あなた：<b className="text-ink">{mine}</b> ／ {r.party.name}：<b className="text-ink">{theirs}</b></span>
                          <span className="rounded-full bg-surface2 px-[9px] py-px text-[11px] font-black text-sub">
                            {excluded ? '計算から除外' : `差 ${Math.abs((ans.value as number) - (st.score as number))}${ans.weight === 2 ? '・重み2倍' : ''}`}
                          </span>
                        </div>
                        <blockquote className="mt-2 rounded-lg bg-surface2 px-3.5 py-2.5 text-[13.5px]">
                          {st.text}<footer className="mt-1 text-[11.5px] text-sub">コーディング根拠（架空サンプル）／出典：{st.source}</footer>
                        </blockquote>
                      </div>
                    </div>
                  );
                })}
              </AccordionPanel>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    );
  }

  const done = answers.filter((x) => x.touched).length;
  return (
    <div key="quiz" className="grid grid-cols-[1fr_300px] items-start gap-[18px] max-[900px]:grid-cols-1">
      <div className="card !p-6">
        <div className="mb-4 flex items-center gap-3 whitespace-nowrap text-[13px] font-bold text-sub">
          <span>質問 {idx + 1} / {questions.length}</span>
          <Progress className="flex-1" value={idx + 1} min={0} max={questions.length} aria-label="質問の進捗">
            <ProgressTrack><ProgressIndicator /></ProgressTrack>
          </Progress>
          <span>回答済み {done}問</span>
        </div>
        <div className="text-xs font-black tracking-[.12em] text-accent">{q.topic}</div>
        <div className="mb-1.5 mt-2 font-serif text-[clamp(21px,3.4vw,27px)] font-extrabold leading-normal">{q.text}</div>
        <p className="mb-5 text-[13.5px] text-sub">{q.note}</p>
        <RadioGroup
          className="opts"
          aria-label="回答の選択肢"
          value={checked}
          onValueChange={(v) => { if (v !== null) update({ value: Number(v) as Score, skipped: false }); }}
        >
          {SCALE.map(([text, v]) => (
            <Label key={v} className="opt">
              <Radio value={String(v)}><RadioIndicator /></Radio>
              <span className="opt-text">{text}（{signed(v)}）</span>
            </Label>
          ))}
        </RadioGroup>
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <Button className="skip-btn" aria-pressed={a.touched && a.skipped} onClick={() => update({ value: null, skipped: true })}>わからない（計算から除外）</Button>
          <span className="weight-toggle ml-auto flex items-center gap-2 text-[13.5px] text-sub">この課題を
            <Toggle pressed={a.weight === 2} onPressedChange={(p) => update({ weight: p === true ? 2 : 1 })}>重視する（重み2倍）</Toggle>
          </span>
        </div>
        <Separator className="my-6" />
        <div className="flex justify-between gap-2.5">
          <Button disabled={idx === 0} onClick={() => goto(idx - 1)}>← 前の質問</Button>
          <Button data-variant="solid" onClick={next}>{last ? '結果を見る' : '次の質問 →'}</Button>
        </div>
        {warn && <p className="mt-2.5 text-[13px] font-bold text-accent" role="alert">{warn}</p>}
      </div>
      <div className="grid gap-3.5">
        <div className="card">
          <h3 className="mb-2 text-base">質問一覧</h3>
          <Listbox className="topic-list" aria-label="質問一覧" value={String(idx)}
            onValueChange={(v) => { if (typeof v === 'string') goto(Number(v)); }}>
            {questions.map((qq, i) => {
              const x = answers[i];
              const status = !x.touched ? '未回答' : x.skipped ? 'わからない' : label(x.value) + (x.weight === 2 ? '・重視' : '');
              return (
                <ListboxItem key={qq.topic} value={String(i)}>
                  {i + 1}. {qq.topic}<span className="ml-auto text-xs text-sub">{status}</span>
                </ListboxItem>
              );
            })}
          </Listbox>
        </div>
        <div className="card">
          <h3 className="mb-2 text-base">このツールの約束</h3>
          <ul className="mt-2 list-disc space-y-1 pl-[18px] text-[13px] text-sub">
            <li>結果はあなた個人の画面にだけ表示します</li>
            <li>回答を集計して「支持率」のように公表しません</li>
            <li>回答はサーバーへ送信・保存されません</li>
            <li>計算方法とコーディング根拠（原文）を全公開します</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
