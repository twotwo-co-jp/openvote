import { chromium } from 'playwright';
// 手動実行用：astro preview --port 4350 してから URL=http://localhost:4350/ node e2e/home.mjs
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto(process.env.URL ?? 'http://localhost:4350/');
await p.waitForSelector('svg[aria-label="日本の都道府県地図"] path');
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) process.exitCode = 1; };
const map = p.locator('svg[aria-label="日本の都道府県地図"]');
ok((await map.locator('path[role=button]').count()) === 47, '47都道府県が描画される');
await map.locator('path[aria-label^="大阪府"]').dispatchEvent('click'); // 凹形の県は外接箱の中心が県外になるため
await p.waitForTimeout(150);
ok((await p.locator('strong').first().innerText()) === '大阪府', '地図クリックで都道府県が切り替わる');
ok((await p.locator('body').innerText()).includes('登録選挙 1件'), '大阪府の登録選挙(サンプル)が1件');

// 投票率：実データ（総務省）
await p.locator('[data-slot="segmented-control-item"]', { hasText: '投票率' }).click();
const status = async () => (await p.locator('strong').first().locator('xpath=..').innerText()).replace(/\s+/g, ' ');
ok((await status()).includes('第27回参院選 59.14%（全国 58.51%）'), `既定は最新の第27回参院選：大阪府59.14%（全国58.51%）`);
await p.locator('[data-slot="segmented-control-item"]', { hasText: '第50回衆院選' }).click();
ok((await status()).includes('第50回衆院選 52.61%（全国 53.85%）'), '第50回衆院選：大阪府52.61%（全国53.85%）');
ok((await p.locator('ul[aria-label="凡例"] li').count()) === 5, '凡例5段階');
await p.locator('[data-slot="segmented-control-item"]', { hasText: '第27回参院選' }).click();
await map.locator('path[aria-label^="東京都"]').dispatchEvent('click');
await p.waitForTimeout(150);
ok((await status()).includes('東京都 第27回参院選') && (await status()).includes('（全国 58.51%）'), '東京都を選択し参院選に切り替え');

await p.getByRole('button', { name: /地域を見る/ }).click();
await p.waitForTimeout(400);
const dlg = p.locator('[data-slot="dialog-content"][data-open]');
ok(await dlg.isVisible(), '地域ダイアログが開く');
const t = await dlg.innerText();
ok(t.includes('東京都知事選挙') && t.includes('架空サンプル'), 'ダイアログに登録選挙(サンプル)と注記');
ok(t.includes('第50回衆院選') && t.includes('第27回参院選') && t.includes('出典'), 'ダイアログに両院の投票率と出典');
ok((await dlg.locator('a[href^="https://www.soumu.go.jp/"]').count()) === 2, '出典は総務省の表へのリンク');
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
ok((await p.locator('[data-slot="dialog-content"][data-open]').count()) === 0, 'Escで閉じる');
await p.getByRole('button', { name: '詳細・回答する' }).first().click(); await p.waitForTimeout(400);
await p.locator('[data-slot="dialog-content"][data-open] button', { hasText: '交通の利便性' }).click();
ok((await p.locator('[data-slot="dialog-content"][data-open]').innerText()).includes('送信・保存・集計はされません'), '参考調査の回答はローカル表示のみ');
ok(errs.length === 0, 'ページエラーなし ' + errs.join('|'));
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
if (process.env.SHOT) { await p.locator('section.card').first().screenshot({ path: process.env.SHOT }); }
await b.close();
