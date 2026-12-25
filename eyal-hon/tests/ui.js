// Real browser, touch, phone and desktop: a person against two computers until the game ends.
const { chromium, devices } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), out = process.argv[2] || '.';
  await Promise.all([['phone', { ...devices['iPhone 13'] }], ['desk', { viewport: { width: 1360, height: 860 }, hasTouch: true }]].map(async ([name, o]) => {
    const { defaultBrowserType, ...ctx } = o, p = await (await b.newContext(ctx)).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(() => { const t = setTimeout; window.setTimeout = (f, ms) => t(f, window.FAST ? 0 : ms); });
    await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/${name}-1.png` });
    await p.fill('#n0', 'איל'); await p.selectOption('#rounds', '15'); await p.tap('form .go:not(#resume)'); await p.waitForTimeout(300); await p.evaluate(() => { FAST = 1; });
    const seen = {}; let i = 0, over = false; const T = Date.now();
    while (Date.now() - T < 50000) {
      const st = await p.evaluate(() => { const s = HON_UI.state, w = s && HON.actor(s); return s && { ph: s.phase, me: w !== null && !s.players[w].bot, over: s.phase === 'over' }; });
      if (st.over) { over = true; break; } if (!st.me) { await p.waitForTimeout(15); continue; }
      i++;
      if (!seen[st.ph]) { seen[st.ph] = 1; await p.waitForTimeout(200); await p.screenshot({ path: `${out}/${name}-${st.ph}.png` }); }
      const sel = { roll: 'roll', buy: 'buy', card: 'card', end: 'end', debt: 'payDebt', auction: 'pass', trade: 'reject' }[st.ph];
      const ok = await p.evaluate(a => { const q = document.querySelector(`#panel [data-a="${a}"]:not(:disabled)`) || document.querySelector('#panel [data-a="decline"],#panel [data-a="bankrupt"]'); if (q) q.click(); return !!q; }, sel); await p.waitForTimeout(ok ? 15 : 30);
    }
    await p.waitForTimeout(300); await p.screenshot({ path: `${out}/${name}-over.png` });
    console.log(name, 'finished', over, 'moves', i, seen, 'width', await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]), 'errors', errs);
    if (errs.length || !over) process.exitCode = 1;
  }));
  await b.close();
})();
