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
  if (fixture) await ctx.route('**/data/streets.js', r => r.fulfill({ contentType: 'text/javascript',
    body: 'const STREETS=' + JSON.stringify(Array.from({ length: 30 }, (_, i) => ({
      n: 'דוגמה' + String.fromCharCode(1488 + i % 22) + i, k: i % 5 ? 'רחוב' : 'שדרות', g: 'g' + i % 3, e: i % 2,
      t: `הגדרה מומצאת מספר ${i}: [[שם נסתר ${i}]] היה דמות לבדיקה בלבד, ופעל בעיר שנים רבות.` }))) }));
  if (fixture) await ctx.route('**/data/meets.js', r => r.fulfill({ contentType: 'text/javascript',  // a 5x5 grid of streets
    body: 'const MEETS=' + JSON.stringify({
      streets: Array.from({ length: 30 }, (_, i) => ['דוגמה' + String.fromCharCode(1488 + i) + i, 'שלט' + i, 'הגדרה קצרה ' + i]),
      pairs: Array.from({ length: 25 }, (_, i) => [i % 5, 5 + Math.floor(i / 5)]) }) }));
  await page.goto('file://' + path.resolve(__dirname, process.env.PAGE || '../index.html'));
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
  // the group game: a second phone sees the same key, then a full game by that key
  await page.locator('.levels .go').nth(3).tap();
  await fits('rules'); await shot('rules');
  await page.tap('.rules .go');
  const code = await page.textContent('.score .no b'), faces = () => page.$$eval('.board .sign', b => b.map(x => x.textContent));
  const plain = await faces();
  assert.equal(new Set(plain).size, 24);
  await fits('board'); await shot('board');
  const phone = await ctx.newPage();
  await phone.goto(page.url());
  await phone.locator('.levels .go').nth(3).tap();
  await phone.fill('.code', '12'); await phone.tap('.join .go');
  assert.equal(await phone.locator('.board').count(), 0);
  await phone.fill('.code', code); await phone.tap('.join .go');
  const map = await phone.$$eval('.board .sign', b => b.map(x => ({ name: x.firstChild.textContent, side: /side-(.)/.exec(x.className)[1] })));
  if (shots) await phone.screenshot({ path: `${shots}/key.png` });
  await phone.close();
  assert.deepEqual(map.map(x => x.name), plain);
  const count = s => map.filter(x => x.side === s).length;
  assert.deepEqual([count('n') + count('s'), Math.abs(count('n') - count('s')), count('x'), count('t')], [17, 1, 6, 1]);
  const first = count('n') > count('s') ? 'n' : 's', other = first === 'n' ? 's' : 'n';
  const now = async () => /side-(.)/.exec(await page.getAttribute('.score .now', 'class'))[1];
  const open = async i => { await page.locator('.board .sign').nth(i).tap(); await page.tap('.panel .go'); };
  const all = s => map.flatMap((x, i) => x.side === s ? [i] : []);
  assert.equal(await now(), first);
  await open(all('x')[0]); assert.equal(await now(), other);
  await open(all(first)[0]); assert.equal(await now(), first);   // the other team's sign passes the turn
  await page.getByText('סיום תור').tap(); assert.equal(await now(), other);
  await open(all(other)[0]); assert.equal(await now(), other);
  await shot('board2');
  await page.reload();                                           // the game survives a reload
  await page.locator('.levels .go').nth(3).tap(); await page.getByText('להמשיך במשחק').tap();
  assert.equal(await now(), other);
  assert.equal(await page.locator('.board [class*=side-]').count(), 3);
  await page.getByText('לקפטנים').tap(); assert.equal(await page.locator('.board').count(), 0);
  await page.tap('.go'); assert.equal(await page.locator('.board [class*=side-]').count(), 24);
  await page.getByText('חזרה').tap(); await page.tap('.go');
  for (const i of all(other).slice(1)) await open(i);
  assert.match(await page.textContent('.panel'), new RegExp((other === 'n' ? 'צפון' : 'דרום') + ' מנצחת'));
  await fits('group end'); await shot('board3');
  await page.tap('.panel .go'); await page.tap('.rules .go');    // the light rail loses at once
  const team = await now(), bad = await page.evaluate(() => deal(+document.querySelector('.score .no b').textContent).cards.findIndex(c => c.side === 't'));
  await open(bad);
  assert.match(await page.textContent('.panel'), new RegExp((team === 'n' ? 'דרום' : 'צפון') + ' מנצחת'));
  await page.tap('.panel .go'); await page.getByText('חזרה למסך הראשי').tap();
  await fits('home with scores');
  await shot('home2');
  assert.deepEqual(errors, []);
  await browser.close();
  console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
