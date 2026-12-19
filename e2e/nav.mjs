import { chromium } from 'playwright';
// 手動実行用：astro preview --port 4350 してから BASE=http://localhost:4350 node e2e/nav.mjs
const BASE = process.env.BASE ?? 'http://localhost:4350';
const b = await chromium.launch({ channel: 'chrome' });
const errs = [];
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) process.exitCode = 1; };
for (const [name, width] of [['desktop', 1100], ['mobile', 390]]) {
  const p = await b.newPage({ viewport: { width, height: 800 } });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${BASE}/`);
  await p.waitForSelector('ui-navigation-menu-trigger button');
  const navH = await p.locator('ui-navigation-menu').evaluate((e) => e.getBoundingClientRect().height);
  ok(navH < 60, `${name}: ナビは1行に収まる (${Math.round(navH)}px)`);
  const trig = p.locator('ui-navigation-menu-trigger button', { hasText: '選挙' });
  await trig.click();
  await p.waitForTimeout(300);
  const links = await p.locator('ui-navigation-menu-content a:visible').allInnerTexts();
  ok(links.length === 4 && links.join('').includes('選挙データ'), `${name}: 「選挙」を開くと4リンク`);
  if (name === 'desktop' && process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  ok((await p.locator('ui-navigation-menu-content a:visible').count()) === 0, `${name}: Escで閉じる`);
  await trig.click(); await p.waitForTimeout(300);
  await p.locator('ui-navigation-menu-content a:visible', { hasText: '支持率' }).click();
  await p.waitForURL('**/approval/');
  ok(true, `${name}: メニューから /approval/ に遷移`);
  const cur = await p.locator('ui-navigation-menu-trigger[current]').count();
  ok(cur === 1, `${name}: 現在地のグループがマークされる`);
}
// 全11ページへ到達できる
const p = await b.newPage({ viewport: { width: 1100, height: 800 } });
await p.goto(`${BASE}/`); await p.waitForSelector('ui-navigation-menu-trigger button');
const hrefs = await p.locator('ui-navigation-menu a').evaluateAll((n) => n.map((a) => a.getAttribute('href')));
ok(hrefs.length === 11, '11リンクすべてがDOMにある');
ok(errs.length === 0, 'ページエラーなし ' + errs.join('|'));
await b.close();
