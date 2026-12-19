import { chromium } from 'playwright';
// 手動実行用：astro preview --port 4350 してから BASE=http://localhost:4350 node e2e/members.mjs
const BASE = process.env.BASE ?? 'http://localhost:4350';
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) process.exitCode = 1; };
const item = (group, text) => p.locator(`[data-slot="segmented-control"][aria-label="${group}"] [data-slot="segmented-control-item"]`, { hasText: text }).first();

await p.goto(`${BASE}/members/`);
await p.waitForSelector('[data-slot="segmented-control"]');
const status = () => p.locator('[role=status]').innerText();
ok((await status()).startsWith('15名'), '初期表示は全15名');
const names = await p.locator('.card .font-serif').allInnerTexts();
ok(names[0] === '青山 そら' && names[1] === '朝日 ゆき' && names.at(-1) === '若葉 めい', '読み（五十音）順：青山→朝日…若葉');
await item('院', '参議院').click();
ok((await status()).startsWith('5名'), '参議院は5名');
await item('院', 'すべて').click();
await item('政党', 'あおぞら党').click();
ok((await status()).startsWith('3名'), 'あおぞら党は3名');
const cards = await p.locator('.card').allInnerTexts();
ok(cards.length === 3 && cards.every((t) => t.includes('あおぞら党')), '全員があおぞら党');
ok((await p.locator('.src').innerText()).includes('時点'), '出典と対照日を表示');

await p.goto(`${BASE}/issues/`);
const rows = await p.locator('tbody tr').count();
ok(rows === 6, '議題6行');
ok((await p.locator('thead th').count()) === 6, '政党5列＋議題');
ok((await p.locator('tbody').innerText()).includes('記載なし'), '「記載なし」を明示');
ok(errs.length === 0, 'ページエラーなし ' + errs.join('|'));
await b.close();
