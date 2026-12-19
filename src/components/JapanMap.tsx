import { useMemo, useState } from 'react';
import { Button } from '@ui-sdk/react/button';
import {
  SegmentedControl, SegmentedControlIndicator, SegmentedControlItem,
} from '@ui-sdk/react/segmented-control';
import Dialog from './Dialog';

export interface MapGeometry {
  width: number;
  height: number;
  inset: { x: number; y: number; w: number; h: number };
  prefectures: { code: string; name: string; d: string }[];
}
export interface TurnoutView {
  id: string;
  label: string; // 例：第50回衆議院議員総選挙
  date: string; // 表示用の日付
  basis: string;
  national: number;
  prefectures: Record<string, number>;
  source: string;
  url: string;
  asOf: string;
}
export interface MapElection { name: string; regionCode: string; date: string; type: string }
interface Props { geometry: MapGeometry; turnouts: TurnoutView[]; elections: MapElection[]; initialCode: string }

type Mode = 'election' | 'turnout';

/** 値を5段階に分ける。端を丸めた等間隔。 */
function bins(values: number[]) {
  const lo = Math.floor(Math.min(...values));
  const hi = Math.ceil(Math.max(...values));
  const step = (hi - lo) / 5;
  const edges = Array.from({ length: 6 }, (_, i) => +(lo + step * i).toFixed(1));
  const idx = (v: number) => Math.min(4, Math.max(0, Math.floor((v - lo) / step)));
  return { edges, idx };
}

export default function JapanMap({ geometry, turnouts, elections, initialCode }: Props) {
  const [code, setCode] = useState(initialCode);
  const [mode, setMode] = useState<Mode>('election');
  const [turnoutId, setTurnoutId] = useState(turnouts[0]!.id);
  const [scale, setScale] = useState(1);
  const [detailOpen, setDetailOpen] = useState(false);

  const turnout = turnouts.find((t) => t.id === turnoutId)!;
  const scheme = useMemo(() => bins(Object.values(turnout.prefectures)), [turnout]);
  const withElections = useMemo(() => new Set(elections.map((e) => e.regionCode)), [elections]);
  const selected = geometry.prefectures.find((p) => p.code === code)!;
  const selElections = elections.filter((e) => e.regionCode === code);
  const zoom = (d: number) => setScale((s) => Math.max(1, Math.min(2.5, s + d * 0.25)));
  const { width: W, height: H, inset } = geometry;

  return (
    <section className="card overflow-hidden !p-0">
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-[23px] pb-4 pt-[21px]">
        <div>
          <h2 className="text-[21px] font-extrabold">選挙マップ</h2>
          <div className="text-xs text-sub">都道府県を選択して情報を見る</div>
        </div>
        <SegmentedControl aria-label="地図の表示切替" value={mode} onValueChange={(v) => v && setMode(v as Mode)}>
          <SegmentedControlIndicator />
          <SegmentedControlItem value="election">選挙</SegmentedControlItem>
          <SegmentedControlItem value="turnout">投票率</SegmentedControlItem>
        </SegmentedControl>
      </div>

      {mode === 'turnout' && (
        <div className="grid gap-2 px-[23px] pb-3">
          <SegmentedControl aria-label="表示する選挙" value={turnoutId} onValueChange={(v) => v && setTurnoutId(v as string)}>
            <SegmentedControlIndicator />
            {turnouts.map((t) => <SegmentedControlItem key={t.id} value={t.id}>{t.label}</SegmentedControlItem>)}
          </SegmentedControl>
        </div>
      )}

      <div className="relative h-[480px] overflow-hidden border-y border-line bg-surface2 max-sm:h-[380px]">
        <svg viewBox={`0 0 ${W} ${H}`} className="block size-full" role="group" aria-label="日本の都道府県地図">
          <g transform={`translate(${W / 2} ${H / 2}) scale(${scale}) translate(${-W / 2} ${-H / 2})`}>
            <rect x={inset.x} y={inset.y} width={inset.w} height={inset.h} fill="none" stroke="var(--line)" strokeDasharray="3 3" />
            {geometry.prefectures.map((p) => {
              const on = p.code === code;
              const v = turnout.prefectures[p.code]!;
              const has = withElections.has(p.code);
              const fill = mode === 'turnout' ? `var(--seq-${scheme.idx(v) + 1})` : has ? 'var(--accent)' : 'var(--line)';
              return (
                <path key={p.code} d={p.d} fill={fill} fillOpacity={mode === 'election' && has ? 0.55 : 1}
                  stroke={on ? 'var(--ink)' : 'var(--surface)'} strokeWidth={on ? 2 : 0.8 / scale + 0.2} strokeLinejoin="round"
                  className="cursor-pointer outline-none" role="button" tabIndex={0} aria-pressed={on}
                  aria-label={`${p.name}${mode === 'turnout' ? ` ${v}%` : has ? '（登録選挙あり）' : ''}`}
                  onClick={() => setCode(p.code)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setCode(p.code); } }} />
              );
            })}
          </g>
        </svg>
        <div className="absolute right-3 top-3 grid gap-1">
          <Button aria-label="拡大" onClick={() => zoom(1)}>＋</Button>
          <Button aria-label="縮小" onClick={() => zoom(-1)}>−</Button>
        </div>
        {mode === 'turnout' && (
          <ul className="absolute bottom-3 left-3 m-0 grid list-none gap-0.5 rounded-lg bg-surface/90 p-2 text-[11.5px]" aria-label="凡例">
            {scheme.edges.slice(0, 5).map((lo, i) => (
              <li key={i} className="flex items-center gap-1.5">
                <span className="inline-block h-3 w-5 rounded-[2px]" style={{ background: `var(--seq-${i + 1})` }} />
                {lo}〜{scheme.edges[i + 1]}%
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 px-[22px] py-[15px]">
        <div>
          <div className="text-xs text-sub">選択中の地域</div>
          <strong className="text-base">{selected.name}</strong>{' '}
          <span className="text-xs text-sub">
            {mode === 'turnout' ? `${turnout.label} ${turnout.prefectures[code]}%（全国 ${turnout.national}%）` : `登録選挙 ${selElections.length}件（サンプル）`}
          </span>
        </div>
        <Button onClick={() => setDetailOpen(true)}>地域を見る →</Button>
      </div>
      <p className="src mx-[22px] mb-4 !mt-0">
        {mode === 'turnout' ? `${turnout.source}（${turnout.asOf}取得）` : '地図は Natural Earth（パブリックドメイン）を簡略化。離島の一部は省略。登録選挙は架空サンプル'}
      </p>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen} title={selected.name} description="投票率と登録されている選挙">
        <h3 className="mb-1.5 mt-0 text-sm">投票率（確定値）</h3>
        <ul className="m-0 mb-3 grid list-none gap-1 p-0 text-[13px]">
          {turnouts.map((t) => (
            <li key={t.id} className="flex justify-between gap-3">
              <span>{t.label}（{t.date}）<span className="text-sub">／{t.basis}</span></span>
              <b className="tabular-nums">{t.prefectures[code]}%</b>
            </li>
          ))}
        </ul>
        <p className="mb-3 text-xs text-sub">
          出典：{turnouts.map((t, i) => <span key={t.id}>{i ? '、' : ''}<a href={t.url}>{t.label}</a></span>)}（総務省）
        </p>
        <h3 className="mb-1.5 mt-0 text-sm">登録されている選挙（架空サンプル）</h3>
        {selElections.length === 0
          ? <p className="text-sm">この地域の登録選挙はありません。</p>
          : <ul className="m-0 grid list-none gap-2 p-0">{selElections.map((e) => (
              <li key={e.name} className="rounded-lg border border-line p-3"><b>{e.name}</b><div className="text-xs text-sub">{e.date}</div></li>
            ))}</ul>}
      </Dialog>
    </section>
  );
}
