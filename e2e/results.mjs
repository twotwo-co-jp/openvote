import { chromium } from 'playwright';
// 手動実行用：astro preview --port 4350 してから BASE=http://localhost:4350 node e2e/results.mjs
const BASE = process.env.BASE ?? 'http://localhost:4350';
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1000, height: 900 } });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) process.exitCode = 1; };
await p.goto(`${BASE}/results/`);
await p.waitForSelector('svg[role=img]');
ok((await p.locator('svg[role=img]').count()) === 2, 'グラフ2つ');
// 議席グラフ：5回 × (5政党+その他) = 30セグメント
const segs = p.locator('svg[role=img]').nth(1).locator('rect[aria-label*="議席"]');
ok((await segs.count()) === 30, '積み上げ30セグメント');
// 最新回の合計は定数に一致（アクセシブルラベルから集計）
const labels = await segs.evaluateAll((n) => n.map((e) => e.getAttribute('aria-label')));
const last = labels.filter((l) => l.startsWith('第50回')).reduce((a, l) => a + Number(/ (\d+)議席/.exec(l)[1]), 0);
ok(last === 465, '第50回の議席合計=465');
await segs.nth(0).hover();
ok((await p.locator('[role=status]').innerText()).includes('議席'), '議席グラフのホバーでツールチップ');
const hit = p.locator('svg[role=img]').first().locator('rect[tabindex="0"]').nth(4);
await hit.hover();
ok((await p.locator('[role=status]').first().innerText()).includes('最新'), '投票率グラフのホバーでツールチップ');
await p.locator('summary', { hasText: '表で見る' }).first().click();
ok((await p.locator('table').first().innerText()).includes('55.1%'), '表ビューに値');
ok((await p.locator('.src').innerText()).includes('架空'), '出典と架空の注記');
// 政党色の整合（ページ内の凡例と政党ページ）
ok(errs.length === 0, 'ページエラーなし ' + errs.join('|'));
await p.emulateMedia({ colorScheme: 'dark' });
if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: true });
await b.close();
