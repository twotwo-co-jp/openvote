import { useCallback, useEffect, useState } from 'react';
import { actions } from 'astro:actions';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@ui-sdk/react/segmented-control';
import { LIMITS, VOTE_LABEL, isAdminToken, type Vote } from '../lib/poll/core';
import Turnstile from './Turnstile';

interface Props {
  id: string;
  options: string[];
  responses: { id: number; name: string }[];
  turnstileSiteKey?: string;
}

export default function PollRespond({ id, options, responses, turnstileSiteKey }: Props) {
  const [name, setName] = useState('');
  const [votes, setVotes] = useState<(Vote | null)[]>(() => options.map(() => null));
  const [token, setToken] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [admin, setAdmin] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const onToken = useCallback((t: string | undefined) => setToken(t), []);

  // The admin token lives in the URL fragment, which browsers never send to the server or in Referer.
  useEffect(() => {
    const m = /^#a=([A-Za-z0-9_-]+)$/.exec(location.hash);
    if (m && isAdminToken(m[1]!)) setAdmin(m[1]);
  }, []);

  const complete = votes.every((v) => v !== null);
  const canSubmit = name.trim() && complete && (!turnstileSiteKey || token) && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    const { error } = await actions.respond({ id, name, votes: votes.join(''), turnstile: token });
    if (error) {
      setBusy(false);
      return setError(error.message);
    }
    location.reload();
  }

  async function adminCall(run: () => Promise<{ error?: { message: string } }>, then: () => void) {
    setBusy(true);
    const { error } = await run();
    setBusy(false);
    if (error) return setError(error.message);
    then();
  }

  return (
    <div className="grid gap-8">
      <form className="card grid gap-5" onSubmit={submit}>
        <h2 className="m-0 text-[18px]">回答する</h2>
        <Field>
          <FieldLabel>お名前（ニックネーム可）</FieldLabel>
          <Input value={name} onValueChange={setName} maxLength={LIMITS.nameMax} required />
        </Field>
        <div className="grid gap-3">
          {options.map((o, i) => (
            <div key={i} className="grid gap-1.5">
              <span>{o}</span>
              <SegmentedControl
                aria-label={o}
                value={votes[i] ?? undefined}
                onValueChange={(v) => setVotes((cur) => cur.map((c, j) => (j === i ? (v as Vote) : c)))}
              >
                <SegmentedControlIndicator />
                {(['2', '1', '0'] as const).map((v) => (
                  <SegmentedControlItem key={v} value={v} aria-label={`${o}：${VOTE_LABEL[v]}`}>{VOTE_LABEL[v]}</SegmentedControlItem>
                ))}
              </SegmentedControl>
            </div>
          ))}
        </div>
        <Turnstile siteKey={turnstileSiteKey} onToken={onToken} />
        {error && <p role="alert" className="m-0 text-accent">{error}</p>}
        <div><Button type="submit" data-variant="solid" disabled={!canSubmit}>{busy ? '送信中…' : '回答を送信'}</Button></div>
      </form>

      {admin && (
        <section className="card grid gap-4" aria-label="管理">
          <h2 className="m-0 text-[18px]">管理</h2>
          {responses.length > 0 && (
            <ul className="m-0 grid list-none gap-2 p-0">
              {responses.map((r) => (
                <li key={r.id} className="flex items-center gap-3">
                  <span className="flex-1">{r.name}</span>
                  <Button
                    type="button"
                    disabled={busy}
                    aria-label={`${r.name}の回答を削除`}
                    onClick={() => adminCall(() => actions.removeResponse({ id, adminToken: admin, responseId: r.id }), () => location.reload())}
                  >削除</Button>
                </li>
              ))}
            </ul>
          )}
          {confirmDelete ? (
            <div className="flex flex-wrap items-center gap-2">
              <span>この投票と全回答を完全に削除します。元に戻せません。</span>
              <Button type="button" data-variant="solid" disabled={busy}
                onClick={() => adminCall(() => actions.removePoll({ id, adminToken: admin }), () => (location.href = '/poll/new/'))}>削除する</Button>
              <Button type="button" onClick={() => setConfirmDelete(false)}>やめる</Button>
            </div>
          ) : (
            <div><Button type="button" onClick={() => setConfirmDelete(true)}>この投票を削除</Button></div>
          )}
        </section>
      )}
    </div>
  );
}
