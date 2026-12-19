import { useState } from 'react';
import { colorOf, type PartyKey } from './ResultCharts';

export interface SurveyPoint { label: string; values: Record<string, number> }

const W = 560, H = 250, M = { l: 40, r: 14, t: 12, b: 28 };
const MAX = 40;

/** 1つの調査主体の政党支持率の推移。主体ごとに別パネルにし、平均や合成はしない。 */
export default function SupportChart({ name, points, parties }: { name: string; points: SurveyPoint[]; parties: PartyKey[] }) {
  const [hover, setHover] = useState<number>();
  const n = points.length;
  const x = (i: number) => M.l + (i * (W - M.l - M.r)) / (n - 1);
  const y = (v: number) => M.t + ((MAX - v) * (H - M.t - M.b)) / MAX;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img"
        aria-label={`${name}の政党支持率の推移。${points.map((p) => `${p.label}：${parties.map((q) => `${q.name} ${p.values[q.id]}%`).join('、')}`).join('。')}`}
        onMouseLeave={() => setHover(undefined)}>
        {[0, 10, 20, 30, 40].map((t) => (
          <g key={t}>
            <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth="1" />
            <text x={M.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--sub)">{t}%</text>
          </g>
        ))}
        {points.map((p, i) => <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--sub)">{p.label}</text>)}
        {hover !== undefined && <line x1={x(hover)} x2={x(hover)} y1={M.t} y2={H - M.b} stroke="var(--sub)" strokeWidth="1" strokeDasharray="3 3" />}
        {parties.map((q) => (
          <g key={q.id}>
            <path d={points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.values[q.id]!)}`).join('')}
              fill="none" stroke={colorOf(q.id, parties)} strokeWidth="2" strokeLinejoin="round" />
            {points.map((p, i) => (
              <circle key={i} cx={x(i)} cy={y(p.values[q.id]!)} r="4" fill={colorOf(q.id, parties)} stroke="var(--surface)" strokeWidth="2" />
            ))}
          </g>
        ))}
        {points.map((p, i) => (
          <rect key={i} x={x(i) - 24} y={M.t} width="48" height={H - M.t - M.b} fill="transparent" tabIndex={0}
            aria-label={`${name} ${p.label}：${parties.map((q) => `${q.name} ${p.values[q.id]}%`).join('、')}`}
            onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(undefined)} />
        ))}
      </svg>
      {hover !== undefined && (
        <div role="status" className="pointer-events-none absolute top-2 rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] shadow-card"
          style={{ left: `${(x(hover) / W) * 100}%`, transform: hover > n / 2 ? 'translateX(-105%)' : 'translateX(8px)' }}>
          <b>{points[hover]!.label}</b>
          {parties.map((q) => (
            <div key={q.id} className="flex items-center gap-1.5">
              <span className="inline-block size-2.5 rounded-[2px]" style={{ background: colorOf(q.id, parties) }} />{q.name}：{points[hover]!.values[q.id]}%
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
