import { useState } from 'react';
import { Button } from '@ui-sdk/react/button';
import { Meter, MeterIndicator, MeterTrack } from '@ui-sdk/react/meter';
import Dialog from './Dialog';

export interface PollView {
  id: string; tag: string; question: string;
  options: { label: string; pct: number }[];
  count: number; method: string; source: string;
}

/**
 * 参考調査（デモ）。結果の数値は固定データで、閲覧者の回答では変化しない。
 * 回答はこの画面の表示にだけ使い、送信・保存・集計しない（docs/NEUTRALITY.md）。
 */
export default function Polls({ polls, compact = false }: { polls: PollView[]; compact?: boolean }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [mine, setMine] = useState<Record<string, number>>({});
  const current = polls.find((p) => p.id === openId);

  return (
    <>
      <div className={`grid gap-3.5 ${compact ? 'grid-cols-3 max-md:grid-cols-1' : 'grid-cols-2 max-md:grid-cols-1'}`}>
        {polls.map((p) => (
          <div className="card" key={p.id}>
            <span className="rounded-full bg-surface2 px-2.5 py-0.5 text-[11px] font-bold text-sub">{p.tag}</span>
            <h3 className="mb-3 mt-2.5 font-sans text-base font-bold leading-normal">{p.question}</h3>
            <Meter value={p.options[0].pct} min={0} max={100} aria-label={`${p.options[0].label} ${p.options[0].pct}%`}>
              <MeterTrack><MeterIndicator /></MeterTrack>
            </Meter>
            <div className="mb-3.5 mt-1.5 flex justify-between text-xs text-sub">
              <span>{p.options[0].label} {p.options[0].pct}%</span><span>{p.count.toLocaleString()} 件</span>
            </div>
            <Button onClick={() => setOpenId(p.id)}>詳細・回答する</Button>
          </div>
        ))}
      </div>

      <Dialog
        open={openId !== null}
        onOpenChange={(o) => { if (!o) setOpenId(null); }}
        title={current?.question ?? ''}
        description="任意参加の参考調査です。日本全体の世論を示すものではありません。"
      >
        {current && (
          <div className="grid gap-3">
            {mine[current.id] === undefined ? (
              <div className="flex flex-wrap gap-2">
                {current.options.map((o, j) => (
                  <Button key={o.label} onClick={() => setMine({ ...mine, [current.id]: j })}>{o.label}</Button>
                ))}
              </div>
            ) : (
              <p className="rounded-lg bg-surface2 p-2.5 text-[13px]">
                あなたの選択：<b>{current.options[mine[current.id]].label}</b>（この画面にだけ表示。送信・保存・集計はされません）
              </p>
            )}
            {current.options.map((o) => (
              <div key={o.label}>
                <div className="mb-1 flex justify-between text-sm"><span>{o.label}</span><b>{o.pct}%</b></div>
                <Meter value={o.pct} min={0} max={100} aria-label={`${o.label} ${o.pct}%`}>
                  <MeterTrack><MeterIndicator /></MeterTrack>
                </Meter>
              </div>
            ))}
            <p className="text-xs text-sub">件数 {current.count.toLocaleString()} 件／方法：{current.method}</p>
            <p className="src !mt-0">{current.source}</p>
          </div>
        )}
      </Dialog>
    </>
  );
}
