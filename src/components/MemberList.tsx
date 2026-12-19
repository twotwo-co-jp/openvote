import { useState } from 'react';
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@ui-sdk/react/segmented-control';

export interface MemberView {
  id: string;
  name: string;
  party: string;
  house: '衆議院' | '参議院';
  district: string;
  terms: number;
  committee: string;
  role: string;
}
export interface PartyView { id: string; name: string; color: string }

const ALL = 'all';

export default function MemberList({ members, parties, source, asOf }: { members: MemberView[]; parties: PartyView[]; source: string; asOf: string }) {
  const [house, setHouse] = useState<string>(ALL);
  const [party, setParty] = useState<string>(ALL);
  const byId = Object.fromEntries(parties.map((p) => [p.id, p]));
  const shown = members.filter((m) => (house === ALL || m.house === house) && (party === ALL || m.party === party));

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <SegmentedControl aria-label="院" value={house} onValueChange={(v) => setHouse(v as string)}>
          <SegmentedControlIndicator />
          {[[ALL, 'すべて'], ['衆議院', '衆議院'], ['参議院', '参議院']].map(([v, l]) => (
            <SegmentedControlItem key={v} value={v!}>{l}</SegmentedControlItem>
          ))}
        </SegmentedControl>
        <SegmentedControl aria-label="政党" value={party} onValueChange={(v) => setParty(v as string)}>
          <SegmentedControlIndicator />
          <SegmentedControlItem value={ALL}>全政党</SegmentedControlItem>
          {parties.map((p) => <SegmentedControlItem key={p.id} value={p.id}>{p.name}</SegmentedControlItem>)}
        </SegmentedControl>
      </div>
      <p className="m-0 text-[13px] text-sub" role="status">{shown.length}名を表示（五十音順）</p>
      <div className="grid grid-cols-3 gap-3.5 max-lg:grid-cols-2 max-sm:grid-cols-1">
        {shown.map((m) => {
          const p = byId[m.party]!;
          return (
            <div key={m.id} className="card">
              <div className="font-serif text-[18px] font-extrabold">{m.name}</div>
              <a className="text-[13px] no-underline" href={`/parties/${p.id}/`}>
                <span className="dot" style={{ background: p.color }} />{p.name}
              </a>
              <dl className="mt-2 mb-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[13px]">
                <dt className="text-sub">院</dt><dd className="m-0">{m.house}</dd>
                <dt className="text-sub">選挙区</dt><dd className="m-0">{m.district}</dd>
                <dt className="text-sub">当選回数</dt><dd className="m-0">{m.terms}回</dd>
                <dt className="text-sub">委員会</dt><dd className="m-0">{m.committee}</dd>
                <dt className="text-sub">党内役職</dt><dd className="m-0">{m.role}</dd>
              </dl>
            </div>
          );
        })}
      </div>
      <p className="src m-0 text-xs text-sub">{source}（{asOf}時点）</p>
    </div>
  );
}
