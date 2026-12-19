// 手動実行用スモークテスト：pnpm build && pnpm preview & してから node e2e/quiz-radio.mjs
import { chromium } from 'playwright';

const url = process.env.URL ?? 'http://localhost:4321/match/';
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(url);
await page.waitForSelector('[data-slot="radio-group"]');

const checkedText = () => page.locator('.opts .opt:has([data-checked]) .opt-text').allInnerTexts();
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };

ok((await checkedText()).length === 0, '初期は未選択');
await page.locator('.opts .opt', { hasText: 'やや賛成' }).click();
ok((await checkedText()).join().includes('やや賛成'), 'クリックで選択される');
ok((await page.locator('#topic-list, .topic-list').first().innerText()).includes('やや賛成'), '回答が質問一覧に反映される');

await page.keyboard.press('ArrowRight');
ok((await checkedText()).join().includes('どちらとも'), '矢印キーで選択が移動する');
await page.locator('.skip-btn').click();
ok((await checkedText()).length === 0, '「わからない」で選択が解除される');

await page.locator('.opts .opt', { hasText: '反対' }).last().click();
await page.getByRole('button', { name: /次の質問/ }).click();
ok((await checkedText()).length === 0, '次の質問は未選択');
await page.getByRole('button', { name: /前の質問/ }).click();
ok((await checkedText()).join().includes('反対'), '戻ると回答が復元される');

const weight = page.locator('.weight-toggle button');
const pressed = () => weight.getAttribute('aria-pressed');
ok((await pressed()) === 'false', '「重視する」は初期オフ');
await weight.click();
ok((await pressed()) === 'true', 'クリックでオン');
ok((await page.locator('.topic-list').innerText()).includes('重視'), '重視が質問一覧に反映される');
await page.getByRole('button', { name: /次の質問/ }).click();
ok((await pressed()) === 'false', '次の質問では重視オフ');
await page.getByRole('button', { name: /前の質問/ }).click();
ok((await pressed()) === 'true', '戻ると重視が復元される');
await weight.focus();
await page.keyboard.press('Space');
ok((await pressed()) === 'false', 'キーボード(Space)でオフ');
ok(errors.length === 0, `ページエラーなし ${errors.join('|')}`);

// 結果画面：meter と accordion
await page.goto(url);
await page.waitForSelector('[data-slot="radio-group"]');
for (let i = 0; i < 8; i++) {
  await page.locator('.opts .opt').nth(i % 2).click();
  await page.getByRole('button', { name: /次の質問|結果を見る/ }).click();
}
ok((await page.locator('[data-slot="meter"][role="meter"]').count()) === 5, '結果に meter が5つ');
const w = await page.locator('.result-bar [data-slot="meter-indicator"]').first().evaluate((e) => e.style.width);
ok(/%$/.test(w) && parseFloat(w) > 0, `meter の幅が設定される (${w})`);
const trig = page.locator('.breakdown [data-slot="accordion-trigger"]').first();
ok((await trig.getAttribute('aria-expanded')) === 'false', '内訳は初期で閉じている');
await trig.click();
ok((await trig.getAttribute('aria-expanded')) === 'true', 'クリックで内訳が開く');
ok(await page.locator('.breakdown [data-slot="accordion-panel"]').first().locator('blockquote').first().isVisible(), '根拠原文が表示される');
await page.locator('.breakdown [data-slot="accordion-trigger"]').nth(1).click();
ok((await trig.getAttribute('aria-expanded')) === 'true', '複数同時に開ける');
await browser.close();
