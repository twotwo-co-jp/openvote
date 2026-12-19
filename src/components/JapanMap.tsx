import { useState } from 'react';
import { Button } from '@ui-sdk/react/button';
import {
  SegmentedControl, SegmentedControlIndicator, SegmentedControlItem,
} from '@ui-sdk/react/segmented-control';
import Dialog from './Dialog';

export interface MapRegion { id: string; name: string; x: number; y: number; turnout: number }
export interface MapElection { name: string; region: string; date: string }
interface Props { regions: MapRegion[]; elections: MapElection[]; initialId: string }

type Mode = 'election' | 'turnout';

/** 概略図。行政区画ではなく位置の目安（真の地図データへの置換は今後の課題） */
export default function JapanMap({ regions, elections, initialId }: Props) {
  const [selectedId, setSelectedId] = useState(initialId);
  const [mode, setMode] = useState<Mode>('election');
  const [scale, setScale] = useState(1);
  const [detailOpen, setDetailOpen] = useState(false);

  const selected = regions.find((r) => r.id === selectedId) ?? regions[0];
  const regionElections = elections.filter((e) => e.region === selected.id);
  const zoom = (d: number) => setScale((s) => Math.max(1, Math.min(2, s + d * 0.25)));

  return (
    <section className="card overflow-hidden !p-0">
      <div className="flex items-center justify-between gap-2.5 px-[23px] pb-4 pt-[21px]">
        <div>
          <h2 className="text-[21px] font-extrabold">選挙マップ</h2>
          <div className="text-xs text-sub">地域を選択して情報を見る</div>
        </div>
        <SegmentedControl aria-label="地図の表示切替" value={mode} onValueChange={(v) => v && setMode(v as Mode)}>
          <SegmentedControlIndicator />
          <SegmentedControlItem value="election">選挙</SegmentedControlItem>
          <SegmentedControlItem value="turnout">投票率</SegmentedControlItem>
        </SegmentedControl>
      </div>

      <div className="relative h-[365px] overflow-hidden border-y border-line bg-surface2 max-sm:h-[285px]">
        <svg viewBox="0 0 640 370" className="block size-full" role="group" aria-label="日本の地域選択用概略地図">
          <g transform={`translate(320 185) scale(${scale}) translate(-320 -185)`}>
            <g className="fill-line stroke-sub/40" strokeWidth="1.4" strokeLinejoin="round">
              <path d="M490 24 509 31 528 24 539 37 555 40 566 53 553 62 540 59 527 73 511 72 500 84 486 77 480 68 464 64 461 52 472 43 478 29Z" />
              <path d="M477 85 487 91 492 106 486 119 479 132 469 141 466 158 457 170 451 185 435 191 422 200 407 211 390 220 374 226 355 225 340 233 320 234 306 242 291 240 277 247 264 245 252 256 239 255 229 266 214 267 204 277 188 273 177 280 164 276 156 266 164 252 177 246 190 236 203 231 218 220 237 213 251 205 265 204 280 194 294 196 307 184 318 186 325 174 337 175 348 164 357 164 363 152 374 150 385 137 394 138 400 126 408 129 420 119 425 108 436 109 444 95 455 100 462 87Z" />
              <path d="M163 283 177 280 187 286 204 281 217 285 223 294 210 300 198 300 187 308 174 309 165 301 155 302 150 293Z" />
              <path d="M129 264 143 270 155 281 149 292 153 304 145 317 140 328 128 331 124 320 111 319 105 306 112 293 104 285 114 275 116 267Z" />
              <path d="M84 340 91 338 96 343 90 349 81 349Z M60 355 67 351 71 356 65 362 58 361Z M449 196 455 193 460 197 452 202Z" />
            </g>
            {regions.map((r) => {
              const on = r.id === selected.id;
              return (
                <g key={r.id} role="button" tabIndex={0} aria-label={r.name} aria-pressed={on} className="cursor-pointer outline-none"
                  onClick={() => setSelectedId(r.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(r.id); } }}>
                  <circle cx={r.x} cy={r.y} r={16} fill="transparent" />
                  <circle cx={r.x} cy={r.y} r={on ? 14 : 9} className="fill-navy/25" />
                  <circle cx={r.x} cy={r.y} r={on ? 7 : 5} className={on ? 'fill-accent' : 'fill-navy'} stroke="white" strokeWidth="2.6" />
                  <text x={r.x + 10} y={r.y - 7} className="fill-ink text-xs font-bold" stroke="var(--surface2)" strokeWidth="3" paintOrder="stroke">
                    {r.name.replace(/[都府県]$/, '')}{mode === 'turnout' ? ` ${r.turnout}%` : ''}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
        <div className="absolute right-3 top-3 grid gap-1">
          <Button aria-label="拡大" onClick={() => zoom(1)}>＋</Button>
          <Button aria-label="縮小" onClick={() => zoom(-1)}>−</Button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-[22px] py-[15px]">
        <div>
          <div className="text-xs text-sub">選択中の地域</div>
          <strong className="text-base">{selected.name}</strong>{' '}
          <span className="text-xs text-sub">{mode === 'turnout' ? `直近の投票率 ${selected.turnout}%` : '地域の選挙情報'}</span>
        </div>
        <Button onClick={() => setDetailOpen(true)}>地域を見る →</Button>
      </div>
      <p className="src mx-[22px] mb-4 !mt-0">総務省・各選管 公表資料（架空サンプル）。地図は概略図です</p>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen} title={selected.name} description="地域の選挙情報（デモ）">
        <p className="mb-2 text-[13px] text-sub">直近の投票率：{selected.turnout}%（架空）</p>
        {regionElections.length === 0
          ? <p className="text-sm">この地域の登録選挙はありません。</p>
          : <ul className="grid gap-2">{regionElections.map((e) => (
              <li className="rounded-lg border border-line p-3"><b>{e.name}</b><div className="text-xs text-sub">{e.date}</div></li>
            ))}</ul>}
      </Dialog>
    </section>
  );
}
