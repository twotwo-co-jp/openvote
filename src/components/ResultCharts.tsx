import { useState } from 'react';

export interface TurnoutPoint { t: number; label: string; detail: string; value: number } // t: 小数の西暦（例 2024.8）
export interface TurnoutSeries { name: string; dash?: boolean; points: TurnoutPoint[] }
export interface SeatRound {
  label: string;
  total: number;
  bars: { id: string; name: string; seats: number }[]; // 五十音順の政党 + その他（id: 'other'）
}
export interface PartyKey { id: string; name: string }

const W = 640;
export const colorOf = (id: string, parties: PartyKey[]) => {
  const i = parties.findIndex((p) => p.id === id);
  return i < 0 ? 'var(--series-other)' : `var(--series-${i + 1})`;
};
const M = { l: 44, r: 16, t: 14, b: 30 };

/** 投票率の推移（2本の線・時間軸）。系列は色相でなく線種と記号で区別し、政党色と混ざらないようにする。 */
export function TurnoutChart({ series }: { series: TurnoutSeries[] }) {
  const H = 270;
  const R = 104; // 右端の直接ラベル用の余白
  const [hover, setHover] = useState<{ s: number; i: number }>();
  const all = series.flatMap((s) => s.points);
  const t0 = Math.floor(Math.min(...all.map((p) => p.t)) - 0.5);
  const t1 = Math.ceil(Math.max(...all.map((p) => p.t)) + 0.5);
  const lo = 40, hi = 70;
  const x = (t: number) => M.l + ((t - t0) * (W - M.l - R)) / (t1 - t0);
  const y = (v: number) => M.t + ((hi - v) * (H - M.t - M.b)) / (hi - lo);
  const years: number[] = [];
  for (let yr = Math.ceil(t0); yr <= t1; yr++) if (yr % 2 === 0) years.push(yr);
  const hv = hover ? series[hover.s]!.points[hover.i]! : undefined;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img"
        aria-label={`投票率の推移。${series.map((s) => `${s.name} ${s.points.map((p) => `${p.label} ${p.value}%`).join('、')}`).join('。')}`}
        onMouseLeave={() => setHover(undefined)}>
        {[40, 50, 60, 70].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - R + 8} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth="1" />
            <text x={M.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--sub)">{v}%</text>
          </g>
        ))}
        {years.map((yr) => <text key={yr} x={x(yr)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--sub)">{yr}</text>)}
        {series.map((s, si) => {
          const color = si === 0 ? 'var(--ink)' : 'var(--sub)';
          const d = s.points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t)},${y(p.value)}`).join('');
          const last = s.points.at(-1)!;
          return (
            <g key={s.name}>
              <path d={d} fill="none" stroke={color} strokeWidth="2" strokeDasharray={s.dash ? '6 4' : undefined} strokeLinejoin="round" />
              {s.points.map((p, i) => (
                si === 0
                  ? <circle key={i} cx={x(p.t)} cy={y(p.value)} r="4" fill={color} stroke="var(--surface)" strokeWidth="2" />
                  : <rect key={i} x={x(p.t) - 4} y={y(p.value) - 4} width="8" height="8" fill={color} stroke="var(--surface)" strokeWidth="2" />
              ))}
              <text x={x(last.t) + 12} y={y(last.value) + 4} fontSize="12" fontWeight="700" fill="var(--ink)">{s.name} {last.value}%</text>
            </g>
          );
        })}
        {series.flatMap((s, si) => s.points.map((p, i) => (
          <circle key={`${si}-${i}`} cx={x(p.t)} cy={y(p.value)} r="14" fill="transparent" tabIndex={0}
            stroke={hover?.s === si && hover.i === i ? 'var(--ink)' : 'none'} strokeWidth="1.5"
            aria-label={`${s.name} ${p.label} ${p.detail} ${p.value}%`}
            onMouseEnter={() => setHover({ s: si, i })} onFocus={() => setHover({ s: si, i })} onBlur={() => setHover(undefined)} />
        )))}
      </svg>
      {hover && hv && (
        <div role="status" className="pointer-events-none absolute top-2 rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] shadow-card"
          style={{ left: `${(x(hv.t) / W) * 100}%`, transform: hv.t > (t0 + t1) / 2 ? 'translateX(-105%)' : 'translateX(10px)' }}>
          <b>{series[hover.s]!.name} {hv.label}</b>
          <div>{hv.detail}</div>
          <div>投票率 {hv.value}%</div>
        </div>
      )}
    </div>
  );
}

/** 衆議院の議席の推移（積み上げ縦棒）。政党は五十音順に積み、規模順にはしない。 */
export function SeatsChart({ rounds, parties }: { rounds: SeatRound[]; parties: PartyKey[] }) {
  const H = 340;
  const [hover, setHover] = useState<{ r: number; id: string }>();
  const total = rounds[0]!.total;
  const bw = 64;
  const x = (i: number) => M.l + (i + 0.5) * ((W - M.l - M.r) / rounds.length) - bw / 2;
  const y = (v: number) => M.t + ((total - v) * (H - M.t - M.b)) / total;
  const ticks = [0, 100, 200, 300, 400];
  const hv = hover ? rounds[hover.r]!.bars.find((b) => b.id === hover.id) : undefined;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img"
        aria-label={`衆議院の議席の推移。${rounds.map((r) => `${r.label}：${r.bars.map((b) => `${b.name} ${b.seats}`).join('、')}`).join('。')}`}
        onMouseLeave={() => setHover(undefined)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth="1" />
            <text x={M.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--sub)">{t}</text>
          </g>
        ))}
        {rounds.map((r, ri) => {
          let acc = 0;
          return (
            <g key={r.label}>
              {r.bars.map((b) => {
                const y0 = y(acc), y1 = y(acc + b.seats);
                acc += b.seats;
                const h = y0 - y1;
                const on = hover?.r === ri && hover.id === b.id;
                return (
                  <g key={b.id}>
                    {/* 2px の面色の隙間で隣り合う塗りを分ける */}
                    <rect x={x(ri)} y={y1} width={bw} height={Math.max(h, 0)} fill={colorOf(b.id, parties)}
                      stroke={on ? 'var(--ink)' : 'var(--surface)'} strokeWidth="2" tabIndex={0}
                      aria-label={`${r.label} ${b.name} ${b.seats}議席`}
                      onMouseEnter={() => setHover({ r: ri, id: b.id })} onFocus={() => setHover({ r: ri, id: b.id })} onBlur={() => setHover(undefined)} />
                    {h >= 16 && <text x={x(ri) + bw / 2} y={y1 + h / 2 + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#16233a" pointerEvents="none">{b.seats}</text>}
                  </g>
                );
              })}
              <text x={x(ri) + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--sub)">{r.label}</text>
            </g>
          );
        })}
      </svg>
      {hover && hv && (
        <div role="status" className="pointer-events-none absolute top-2 right-2 rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] shadow-card">
          <b>{rounds[hover.r]!.label}</b><div>{hv.name}：{hv.seats}議席（{((hv.seats / total) * 100).toFixed(1)}%）</div>
        </div>
      )}
      <ul className="m-0 mt-2 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[12.5px]">
        {[...parties, { id: 'other', name: '無所属・その他' }].map((p) => (
          <li key={p.id} className="flex items-center gap-1.5">
            <span className="inline-block size-3 rounded-[3px]" style={{ background: colorOf(p.id, parties) }} />{p.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
