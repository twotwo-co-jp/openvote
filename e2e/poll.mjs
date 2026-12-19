import { chromium } from 'playwright';
// 手動実行用：pnpm build && astro preview --port 4350 でページを一度開き、scripts/db-local.sh を実行してから
// BASE=http://localhost:4350 node e2e/poll.mjs
const BASE = process.env.BASE ?? 'http://localhost:4350';
const b = await chromium.launch({ channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 1100, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const reqs = [];
p.on('request', (r) => reqs.push(r.url()));
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) process.exitCode = 1; };

// --- create
await p.goto(`${BASE}/poll/new/`);
await p.getByLabel('タイトル').fill('勉強会の日程');
await p.getByLabel('候補1', { exact: true }).fill('1/10 14:00');
await p.getByLabel('候補2', { exact: true }).fill('1/11 14:00');
await p.getByLabel('候補3', { exact: true }).fill('1/12 14:00');
await p.getByRole('button', { name: '投票を作成' }).click();
await p.getByText('投票を作成しました').waitFor();
const urls = await p.locator('input[readonly]').evaluateAll((n) => n.map((e) => e.value));
const [share, admin] = urls;
ok(/\/poll\/[A-Za-z0-9_-]{22}$/.test(share), '共有リンクは22文字のID');
ok(/#a=[A-Za-z0-9_-]{43}$/.test(admin) && admin.startsWith(share), '管理トークンはURLフラグメント(256bit)');

// --- respond as guest (no admin fragment)
const g = await ctx.newPage();
const res = await g.goto(share);
const h = res.headers();
ok(h['cache-control'] === 'no-store' && h['referrer-policy'] === 'no-referrer' && /noindex/.test(h['x-robots-tag']), 'セキュリティヘッダー');
ok((await g.locator('meta[name=robots]').getAttribute('content')).includes('noindex'), 'meta noindex');
ok((await g.getByText('管理', { exact: true }).count()) === 0, '共有リンクでは管理UIが出ない');
async function answer(page, name, votes) {
  await page.getByLabel('お名前（ニックネーム可）').fill(name);
  for (const [i, v] of votes.entries()) {
    await page.locator('[data-slot="segmented-control"]').nth(i).locator('[data-slot="segmented-control-item"]', { hasText: v }).click();
  }
  await page.getByRole('button', { name: '回答を送信' }).click();
}
await g.waitForSelector('[data-slot="segmented-control"]');
ok(await g.getByRole('button', { name: '回答を送信' }).isDisabled(), '未回答では送信できない');
await answer(g, 'はなこ', ['○', '△', '×']);
await g.getByRole('cell', { name: '○' }).first().waitFor();
await g.reload();
await g.waitForSelector('[data-slot="segmented-control"]');
await answer(g, 'たろう', ['○', '○', '×']);
await g.waitForFunction(() => document.querySelectorAll('thead th').length === 4);
const tableText = await g.locator('table').innerText();
ok(tableText.includes('はなこ') && tableText.includes('たろう'), '回答が表に反映');
ok(tableText.includes('2 / 0 / 0'), '集計 2 / 0 / 0');
ok((await g.getByText('いちばん合う').count()) === 1, '最適候補を表示');

// --- admin sees management, deletes one response then the poll
await p.goto(admin); await p.reload();
await p.getByRole('button', { name: 'はなこの回答を削除' }).click();
await p.waitForFunction(() => document.querySelectorAll('thead th').length === 3);
ok(!(await p.locator('table').innerText()).includes('はなこ'), '管理者が回答を削除');
await p.getByRole('button', { name: 'この投票を削除' }).click();
await p.getByRole('button', { name: '削除する' }).click();
await p.waitForURL('**/poll/new/');
const gone = await g.goto(share);
ok(gone.status() === 404, '削除後は404');

ok(errs.length === 0, 'ページエラーなし（通常操作） ' + errs.join('|'));

// --- server-side checks via the action endpoint (these deliberately provoke 4xx responses)
const call = (name, body) => p.evaluate(async ([n, b]) => {
  const r = await fetch(`/_actions/${n}/`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  return { status: r.status };
}, [name, body]);
const mk = await p.evaluate(async () => {
  const r = await fetch('/_actions/createPoll/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 't', options: ['a', 'b'] }) });
  return r.json();
});
const id = mk[1]; // devalue payload: [{id:1,adminToken:2}, id, token]
const bad = await call('removePoll', { id, adminToken: 'A'.repeat(43) });
ok(bad.status === 403, '誤った管理トークンでは削除できない');
ok((await call('respond', { id, name: 'x', votes: '2' })).status === 400, '候補数と合わない回答は拒否');
ok((await call('respond', { id, name: 'x', votes: '22' })).status === 200, '正しい回答は受理');
ok((await call('createPoll', { title: 't', options: ['a', 'a'] })).status === 400, '重複候補は拒否');
ok((await call('createPoll', { title: 'x'.repeat(61), options: ['a', 'b'] })).status === 400, '長すぎるタイトルは拒否');
ok(reqs.every((u) => new URL(u).origin === new URL(BASE).origin), '外部オリジンへのリクエストなし');
await b.close();
