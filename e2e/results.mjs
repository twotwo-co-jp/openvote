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
// 実データ：投票率（総務省）
const tc = p.locator('svg[role=img]').first();
const pts = await tc.locator('circle[tabindex="0"]').evaluateAll((n) => n.map((e) => e.getAttribute('aria-label')));
ok(pts.length === 10, '投票率の点は衆参5回ずつ計10');
ok(pts.some((l) => l.includes('衆議院') && l.includes('2024年') && l.includes('53.85%')), '2024衆院選 53.85%');
ok(pts.some((l) => l.includes('参議院') && l.includes('2025年') && l.includes('58.51%')), '2025参院選 58.51%');
await tc.locator('circle[tabindex="0"]').nth(4).hover();
ok((await p.locator('[role=status]').first().innerText()).includes('第50回衆議院議員総選挙'), '投票率の点にホバーで選挙名');
ok((await p.locator('.badge-check, span', { hasText: '実データ・総務省' }).count()) > 0, '実データのラベル');
ok((await p.locator('span', { hasText: '架空サンプル' }).count()) > 0, '架空サンプルのラベル');
// 架空：議席グラフ（5回 × (5政党+その他) = 30）
const segs = p.locator('svg[role=img]').nth(1).locator('rect[aria-label*="議席"]');
ok((await segs.count()) === 30, '積み上げ30セグメント');
const labels = await segs.evaluateAll((n) => n.map((e) => e.getAttribute('aria-label')));
const last = labels.filter((l) => l.startsWith('第50回')).reduce((a, l) => a + Number(/ (\d+)議席/.exec(l)[1]), 0);
ok(last === 465, '第50回の議席合計=465');
await segs.nth(0).hover();
ok((await p.locator('[role=status]').last().innerText()).includes('議席'), '議席グラフのホバーでツールチップ');
await p.locator('summary', { hasText: '表で見る' }).first().click();
const tbl = await p.locator('table').first().innerText();
ok(tbl.includes('53.85%') && tbl.includes('58.51%'), '表ビューに実データ');
ok((await p.locator('table a[href^="https://www.soumu.go.jp/"]').count()) === 10, '各選挙の出典リンク10件');
ok(errs.length === 0, 'ページエラーなし ' + errs.join('|'));
if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: true });
await b.close();
