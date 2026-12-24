// node tests/smoke.js [--fixture] : plays three full rounds with real touch on a phone-sized screen.
// --fixture uses invented streets instead of the data files.
const { chromium, devices } = require('playwright');
const path = require('path'), assert = require('assert');
const fixture = process.argv.includes('--fixture'), shots = process.env.SHOTS;
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'] , defaultBrowserType: undefined });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  if (fixture) await page.route('**/data/streets.js', r => r.fulfill({ contentType: 'text/javascript',
    body: 'const STREETS=' + JSON.stringify(Array.from({ length: 30 }, (_, i) => ({
      n: 'דוגמה' + String.fromCharCode(1488 + i % 22) + i, k: i % 5 ? 'רחוב' : 'שדרות', g: 'g' + i % 3, e: i % 2,
      t: `הגדרה מומצאת מספר ${i}: [[שם נסתר ${i}]] היה דמות לבדיקה בלבד, ופעל בעיר שנים רבות.` }))) }));
  if (fixture) await page.route('**/data/meets.js', r => r.fulfill({ contentType: 'text/javascript',  // a 5x5 grid of streets
    body: 'const MEETS=' + JSON.stringify({
      streets: Array.from({ length: 10 }, (_, i) => ['דוגמה' + String.fromCharCode(1488 + i) + i, 'שלט' + i, 'הגדרה קצרה ' + i]),
      pairs: Array.from({ length: 25 }, (_, i) => [i % 5, 5 + Math.floor(i / 5)]) }) }));
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  // compared with the screen itself: innerWidth grows together with a page that is too wide
  const fits = async where => assert(await page.evaluate(() => document.documentElement.scrollWidth) <= page.viewportSize().width, 'too wide: ' + where);
  const shot = n => shots && page.screenshot({ path: `${shots}/${n}.png` });
  await fits('home');
  await shot('home');
  const easy = new Set(await page.evaluate(() => STREETS.filter(s => s.e).map(s => s.k + s.n)));
  // every corner question: 4 different real corners, one right, each sharing a street with another whenever the map allows
  assert.deepEqual(await page.evaluate(() => MEETS.pairs.flatMap(p => Array.from({ length: 20 }, () => corners(p)).filter(o =>
    new Set(o.map(x => [...x].sort().join())).size !== 4 || !o.every(([a, b]) => meets[a].has(b)) ||
    o.filter(x => x[0] === p[0] && x[1] === p[1]).length !== 1).map(() => p))), []);
  for (let r = 0; r < 3; r++) {  // round 0 easy, round 1 all streets, round 2 meetings
    await page.locator('.levels .go').nth(r).tap();
    let right = 0;
    for (let i = 0; i < 10; i++) {
      assert.equal(await page.locator(".track .now").count(), 1);
      const names = await page.$$eval('.opts .sign', b => b.map(x => x.textContent));
      assert.equal(new Set(names).size, 4);
      if (!r) assert(names.every(n => easy.has(n)), 'not easy: ' + names);
      assert.equal(await page.locator('.clue mark').count(), 0);
      await fits('question');
      if (r === 2) assert.equal(await page.locator('.clue .half').count(), 2);
      if (r !== 1 && !i) await shot(r ? 'meet' : 'question');
      await page.locator('.opts .sign').nth(i % 4).tap();
      assert.equal(await page.locator('.right').count(), 1);
      right += await page.locator('.wrong').count() ? 0 : 1;
      if (r !== 1 && !i) await shot(r ? 'meet-answer' : 'answer');
      await fits('answer');
      await page.tap('.after .go');
    }
    assert.equal(await page.textContent('.end h2'), `${right} מתוך 10`);
    assert.equal(await page.locator('.miss li').count(), 10 - right);
    await fits('end');
    if (r !== 1) await shot(r ? 'meet-end' : 'end');
    await page.tap('.link');
  }
  await fits('home with scores');
  await shot('home2');
  assert.deepEqual(errors, []);
  await browser.close();
  console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
