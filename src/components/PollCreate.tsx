import { useCallback, useState } from 'react';
import { actions } from 'astro:actions';
import { Button } from '@ui-sdk/react/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { Textarea } from '@ui-sdk/react/textarea';
import { LIMITS } from '../lib/poll/core';
import Turnstile from './Turnstile';

interface Created { id: string; adminToken: string }

function CopyRow({ label, url, warn }: { label: string; url: string; warn?: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="grid gap-1.5">
      <b>{label}</b>
      <div className="flex gap-2">
        <Input readOnly value={url} className="flex-1" onFocus={(e) => e.currentTarget.select()} />
        <Button type="button" onClick={() => navigator.clipboard.writeText(url).then(() => setDone(true))}>
          {done ? 'コピーしました' : 'コピー'}
        </Button>
      </div>
      {warn && <p className="m-0 text-[13px] text-warn-ink">{warn}</p>}
    </div>
  );
}

export default function PollCreate({ turnstileSiteKey }: { turnstileSiteKey?: string }) {
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [options, setOptions] = useState(['', '', '']);
  const [token, setToken] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [created, setCreated] = useState<Created>();
  const onToken = useCallback((t: string | undefined) => setToken(t), []);

  const filled = options.map((o) => o.trim()).filter(Boolean);
  const canSubmit = title.trim() && filled.length >= LIMITS.optionsMin && (!turnstileSiteKey || token) && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    const { data, error } = await actions.createPoll({ title, note, options: filled, turnstile: token });
    setBusy(false);
    if (error) return setError(error.message);
    setCreated(data);
  }

  if (created) {
    const origin = location.origin;
    return (
      <div className="card grid gap-5">
        <h2 className="m-0">投票を作成しました</h2>
        <CopyRow label="回答者に共有するリンク" url={`${origin}/poll/${created.id}`} />
        <CopyRow
          label="管理リンク（あなた専用）"
          url={`${origin}/poll/${created.id}#a=${created.adminToken}`}
          warn="このリンクは再表示できません。削除や回答の管理に必要なので、今のうちに保存してください。"
        />
        <p className="m-0 text-[13px] text-mute">最後の回答から{LIMITS.retentionDays}日たつと、投票と回答はすべて自動で削除されます。</p>
        <div><Button data-variant="solid" onClick={() => (location.href = `/poll/${created.id}`)}>投票ページを開く</Button></div>
      </div>
    );
  }

  return (
    <form className="card grid gap-5" onSubmit={submit}>
      <Field>
        <FieldLabel>タイトル</FieldLabel>
        <Input value={title} onValueChange={setTitle} maxLength={LIMITS.titleMax} placeholder="例：勉強会の日程" required />
      </Field>
      <Field>
        <FieldLabel>補足（任意）</FieldLabel>
        <Textarea value={note} onValueChange={setNote} maxLength={LIMITS.noteMax} rows={2} />
        <FieldDescription>場所や締切など。個人情報は書かないでください。</FieldDescription>
      </Field>
      <div className="grid gap-2">
        <b>候補（{LIMITS.optionsMin}〜{LIMITS.optionsMax}件）</b>
        {options.map((o, i) => (
          <div key={i} className="flex gap-2">
            <Input
              className="flex-1"
              aria-label={`候補${i + 1}`}
              value={o}
              maxLength={LIMITS.optionMax}
              placeholder={i === 0 ? '例：1/10（土）14:00〜' : ''}
              onValueChange={(v) => setOptions((cur) => cur.map((c, j) => (j === i ? v : c)))}
            />
            {options.length > LIMITS.optionsMin && (
              <Button type="button" aria-label={`候補${i + 1}を削除`} onClick={() => setOptions((cur) => cur.filter((_, j) => j !== i))}>削除</Button>
            )}
          </div>
        ))}
        {options.length < LIMITS.optionsMax && (
          <div><Button type="button" onClick={() => setOptions((cur) => [...cur, ''])}>候補を追加</Button></div>
        )}
      </div>
      <p className="m-0 text-[13px] text-mute">
        日程調整などの私的な集まり向けです。政党・候補者への支持を集計する用途には使えません（<a href="/neutrality/">中立ルール</a>）。
      </p>
      <Turnstile siteKey={turnstileSiteKey} onToken={onToken} />
      {error && <p role="alert" className="m-0 text-accent">{error}</p>}
      <div><Button type="submit" data-variant="solid" disabled={!canSubmit}>{busy ? '作成中…' : '投票を作成'}</Button></div>
    </form>
  );
}
