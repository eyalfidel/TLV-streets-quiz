(() => {
const D = globalThis.HON_DATA, H = globalThis.HON, A = globalThis.HON_ART, B = D.board, $ = i => document.getElementById(i), app = $('app'), dlg = $('dlg');
const COL = ['#d6336c', '#1450a8', '#2b8a3e', '#c2410c', '#6741d9', '#0b7285', '#7a4a12', '#343a40'], KEY = 'eyal-hon-game', PKEY = 'eyal-hon-players';
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), nis = n => `${n.toLocaleString('he-IL')} ש"ח`;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, wait = ms => new Promise(r => setTimeout(r, ms));
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const color = i => B[i].type === 'street' ? D.groups[B[i].group].color : '#1450a8';
const chip = (p, c = 'dot') => `<span class="${c}" style="--o:${COL[p.token]}">${A.token(D.tokens[p.token][0])}</span>`;
let s = null, shown = [], busy = false, run = 0;
const F = (t, i = H.actor(s)) => H.say(t, s.players[i].form);

/* ---- setup ---- */
const BOTS = [['רוני', 'f'], ['נועם', 'm'], ['שירה', 'f'], ['עומר', 'm'], ['טליה', 'f'], ['איתן', 'm'], ['יעל', 'f']];
const good = l => Array.isArray(l) && l.length >= 2 && l.length <= 8 && l.every(p => p && D.tokens[p.token]);
let list = store.get(PKEY); if (!good(list)) list = [{ name: '', token: 0, form: 'm', bot: false }, { name: 'רוני', token: 6, form: 'f', bot: true }, { name: 'נועם', token: 1, form: 'm', bot: true }];
let opts = { rounds: 0, auction: true };
function setup() {
  s = null; run++; const saved = store.get(KEY), ok = saved && saved.v === 1 && saved.phase !== 'over';
  app.innerHTML = `<main class="setup"><section class="hero">${A.skyline}<div><h1>איל הון</h1><p>מי ישתלט על תל אביב?</p></div></section><form class="form">
  ${ok ? '<div class="row" style="margin-bottom:22px"><button type="button" class="b go" id="resume">המשך המשחק השמור</button></div>' : ''}
  <h2>מי משחק?</h2><p class="hint">לחיצה על הכלי מחליפה אותו. לשון זכר או נקבה: כך המשחק יפנה לכל אחד.</p><div id="pls"></div><div class="row" style="margin-top:14px"><button type="button" class="b no" id="addH">הוספת שחקן</button><button type="button" class="b no" id="addB">הוספת מחשב</button></div>
  <div class="opts"><label>אורך המשחק<select id="rounds"><option value="0">עד שנשאר שחקן אחד</option><option value="15">קצר, 15 סיבובים</option><option value="30">בינוני, 30 סיבובים</option></select></label>
  <label class="ck"><input type="checkbox" id="auc">מכירה פומבית כשמוותרים על נכס</label></div><div class="row"><button class="b go">מתחילים</button></div></form></main>`;
  $('rounds').value = opts.rounds; $('auc').checked = opts.auction;
  const free = () => D.tokens.findIndex((_, i) => !list.some(p => p.token === i));
  const draw = () => {
    $('pls').innerHTML = list.map((p, i) => `<div class="pl"><button type="button" class="tk" style="background:${COL[p.token]}" data-t="${i}" aria-label="החלפת כלי, עכשיו ${D.tokens[p.token][1]}">${A.token(D.tokens[p.token][0])}</button>
    <input id="n${i}" data-n="${i}" maxlength="14" value="${esc(p.name)}" placeholder="שם" aria-label="שם שחקן ${i + 1}">${list.length > 2 ? `<button type="button" class="x" data-x="${i}" aria-label="הסרת שחקן ${i + 1}">×</button>` : '<span></span>'}
    <div class="two"><select data-f="${i}" id="f${i}" aria-label="איך לפנות"><option value="m">לשון זכר</option><option value="f">לשון נקבה</option></select><select data-b="${i}" id="b${i}" aria-label="סוג שחקן"><option value="">משחק כאן</option><option value="1">מחשב</option></select></div></div>`).join('');
    list.forEach((p, i) => { $('f' + i).value = p.form; $('b' + i).value = p.bot ? '1' : ''; }); $('addH').disabled = $('addB').disabled = list.length > 7; store.set(PKEY, list);
  };
  const f = app.querySelector('form');
  f.onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.t) { const p = list[d.t]; let k = p.token; do k = (k + 1) % 8; while (k !== p.token && list.some(q => q.token === k)); p.token = k; draw(); f.querySelector(`[data-t="${d.t}"]`).focus(); }
    if (d.x) { list.splice(+d.x, 1); draw(); }
    if (b.id === 'addH') { list.push({ name: '', token: free(), form: 'm', bot: false }); draw(); $('n' + (list.length - 1)).focus(); }
    if (b.id === 'addB') { const n = BOTS.find(x => !list.some(p => p.name === x[0])) || BOTS[0]; list.push({ name: n[0], token: free(), form: n[1], bot: true }); draw(); }
    if (b.id === 'resume') { s = store.get(KEY); play(); } };
  f.oninput = e => { const d = e.target.dataset; if (d.n) list[d.n].name = e.target.value; if (d.f) list[d.f].form = e.target.value; if (d.b) list[d.b].bot = !!e.target.value; store.set(PKEY, list); };
  f.onsubmit = e => { e.preventDefault(); opts = { rounds: +$('rounds').value, auction: $('auc').checked };
    s = H.create({ ...opts, seed: crypto.getRandomValues(new Int32Array(1))[0], players: list.map((p, i) => ({ ...p, name: p.name.trim() || `שחקן ${i + 1}` })) }); play(); };
  draw();
}

/* ---- board ---- */
const sideOf = i => Math.floor(i / 10), cell = i => { const k = i % 10; return [[11, 11 - k], [11 - k, 1], [1, 1 + k], [1 + k, 11]][sideOf(i)]; };
const mid = n => (n === 1 ? .8 : n === 11 ? 11.4 : n - .5 + .6 - 0) / 12.2 * 100, at = i => { const [r, c] = cell(i); return [mid(c), mid(r)]; };
const iconOf = q => q.type === 'card' ? q.deck : q.type;
function play() {
  run++; busy = false; shown = s.players.map(p => p.pos); store.set(KEY, s); if (dlg.open) dlg.close();
  app.innerHTML = `<main class="game"><div id="board">${B.map((q, i) => { const [r, c] = cell(i), corner = i % 10 === 0;
    return `<button class="sq s${sideOf(i)}${corner ? ' corner' : ''}" data-sq="${i}" style="grid-area:${r}/${c};${q.type === 'street' ? `--c:${color(i)}` : ''}">${q.type === 'street' ? '<span class="bar"></span>' : A.icon(iconOf(q))}<span class="n">${esc(q.name)}</span>${q.price ? `<span class="p">${q.price}</span>` : ''}</button>`; }).join('')}
  <div class="mid">${A.skyline}<div class="in"><h1>איל הון</h1><div class="dice" id="dice"></div></div></div>${s.players.map((p, i) => `<span class="pc" id="pc${i}" style="--o:${COL[p.token]}">${A.token(D.tokens[p.token][0])}</span>`).join('')}</div>
  <div class="side"><section class="panel" id="panel"></section><section class="panel"><div class="ps" id="ps"></div></section><section class="panel"><ol class="log" id="log"></ol></section><div class="foot"><button id="rules">חוקים</button><button id="quit">משחק חדש</button></div></div></main>`;
  $('board').onclick = e => { const b = e.target.closest('[data-sq]'); if (b) deed(+b.dataset.sq); };
  $('panel').onclick = e => { const b = e.target.closest('[data-a]'); if (b && !busy) command(b.dataset); };
  $('ps').onclick = e => { const b = e.target.closest('[data-p]'); if (b) assets(+b.dataset.p); };
  $('rules').onclick = rules; $('quit').onclick = () => { open(`<h2 id="dt">להתחיל משחק חדש?</h2><p class="msg">המשחק הנוכחי יישאר שמור עד שיתחיל אחר.</p><div class="row"><button class="b go" id="yes">למסך הפתיחה</button><button class="b no" data-close>להמשיך לשחק</button></div>`); $('yes').onclick = () => { dlg.close(); setup(); }; };
  scrollTo(0, 0); render(); step();
}
const pips = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function place() {
  const by = {}; shown.forEach((q, i) => { if (!s.players[i].out) (by[q] ||= []).push(i); });
  const wide = $('board').clientWidth >= 620;
  s.players.forEach((p, i) => { const e = $('pc' + i); e.hidden = p.out; e.classList.toggle('me', i === s.cur && s.phase !== 'over'); if (p.out) { e.style.display = 'none'; return; }
    const g = by[shown[i]], k = g.indexOf(i), [ax, ay] = at(shown[i]), sh = wide && shown[i] % 10 ? 3.2 : 0, sd = sideOf(shown[i]), x = ax + [0, -sh, 0, sh][sd], y = ay + [sh, 0, -sh, 0][sd], w = g.length > 1 ? 2.1 : 0, a = k / g.length * 6.283; e.style.left = x + Math.cos(a) * w + '%'; e.style.top = y + Math.sin(a) * w + '%'; });
}
function render() {
  $('dice').innerHTML = (s.dice || []).map(n => `<span class="die">${Array.from({ length: 9 }, (_, i) => `<i class="${pips[n].includes(i) ? 'on' : ''}"></i>`).join('')}</span>`).join('');
  document.querySelectorAll('[data-sq]').forEach((e, i) => { const o = s.own[i], n = s.apt[i] || 0, q = B[i]; e.classList.toggle('mort', !!s.mort[i]); e.classList.toggle('here', i === s.players[s.cur].pos);
    let m = e.querySelector('.own'); if (o === undefined) m?.remove(); else { if (!m) { m = document.createElement('span'); m.className = 'own'; e.append(m); } m.style.setProperty('--o', COL[s.players[o].token]); }
    const b = e.querySelector('.bar'); if (b) b.innerHTML = n === 5 ? '<i class="big"></i>' : '<i></i>'.repeat(n);
    e.setAttribute('aria-label', `${q.name}${o === undefined ? '' : ', שייך ל' + s.players[o].name}${n ? n === 5 ? ', בניין' : `, ${n} דירות` : ''}`); });
  $('ps').innerHTML = s.players.map((p, i) => `<button data-p="${i}" class="${i === H.actor(s) ? 'on' : ''}${p.out ? ' out' : ''}">${chip(p)}<span>${esc(p.name)}</span><b>${p.out ? 'בפתח תקווה' : nis(p.cash)}</b></button>`).join('');
  $('log').innerHTML = s.log.slice().reverse().map(l => `<li><b style="--o:${COL[s.players[l.p].token]}">${esc(s.players[l.p].name)}</b> ${esc(l.t)}</li>`).join('');
  place(); panel();
}
const sign = (i, extra = '') => `<div class="sign${B[i].type === 'street' ? ' c' : ''}" style="--c:${color(i)}"><h3>${esc(B[i].name)}</h3><p>${B[i].type === 'street' ? D.groups[B[i].group].name + '. ' : ''}${extra}</p></div>`;
const btn = (a, t, c = '', x = '') => `<button class="b ${c}" data-a="${a}" ${x}>${t}</button>`;
function panel() {
  const w = H.actor(s);
  if (w === null) { const r = s.players.map((p, i) => i).sort((a, b) => s.players[a].out - s.players[b].out || H.worth(s, b) - H.worth(s, a)), W = s.players[s.winner];
    $('panel').innerHTML = `<div class="who">${chip(W)}<h2>${esc(W.name)}, ${H.say('{איל ההון|אילת ההון}', W.form)} של תל אביב</h2></div><table style="width:100%;border-collapse:collapse;margin-bottom:12px">${r.map(i => `<tr><td>${esc(s.players[i].name)}</td><td>${s.players[i].out ? 'בפתח תקווה' : 'שווי ' + nis(H.worth(s, i))}</td></tr>`).join('')}</table><div class="row"><button class="b go" data-a="again">משחק נוסף</button></div>`; return; }
  const p = s.players[w], ph = s.phase, q = B[p.pos], bot = p.bot; let h = '';
  const manage = (H.lots(s, w).length ? btn('assets', 'הנכסים שלי', 'no') : '') + (Object.keys(s.own).length ? btn('trade', 'הצעת עסקה', 'no') : '');
  if (ph === 'roll') h = p.jail ? `<p class="msg">הלכת לאיבוד בסנטר, ניסיון ${p.jail} מתוך 3. דאבל מוציא החוצה.</p><div class="row">${btn('roll', 'זריקת קוביות', 'go')}${btn('payExit', `תשלום ${D.exit} ויציאה`, '', p.cash < D.exit ? 'disabled' : '')}${p.free.length ? btn('cardExit', 'שימוש בכרטיס יציאה') : ''}${manage}</div>`
    : `${s.dbl ? '<p class="msg">דאבל! עוד זריקה.</p>' : ''}<div class="row">${btn('roll', 'זריקת קוביות', 'go')}${manage}</div>`;
  if (ph === 'buy') h = sign(p.pos, `מחיר ${nis(q.price)}`) + `<div class="row">${btn('buy', `קנייה ב-${q.price}`, 'go', p.cash < q.price ? 'disabled' : '')}${btn('decline', s.opts.auction ? 'ויתור ומכירה פומבית' : 'ויתור', 'no')}</div>${p.cash < q.price ? '<p class="hint">אין מספיק מזומן לקנייה.</p>' : ''}`;
  if (ph === 'card') { const d = D.decks[s.card.deck]; h = `<div class="card ${s.card.deck}"><small>${d.lead}</small><p>${esc(F(d.cards[s.card.id][0]))}</p></div><div class="row">${btn('card', 'הבנתי', 'go')}</div>`; }
  if (ph === 'auction') { const a = s.auction, m = a.bid; h = sign(a.sq, a.lead === null ? 'מכירה פומבית, אין עדיין הצעה' : `ההצעה הגבוהה: ${nis(m)}, ${esc(s.players[a.lead].name)}`) + `<div class="row">${[10, 50, 100].map(x => btn('bid', nis(m + x), x === 10 ? 'go' : '', `data-v="${m + x}" ${p.cash < m + x ? 'disabled' : ''}`)).join('')}${btn('pass', 'פרישה', 'no')}</div>`; }
  if (ph === 'debt') { const d = s.debts[0]; h = `<p class="msg">חוב של <b>${nis(d.amount)}</b> ${d.to === null ? 'לקופה' : 'ל' + esc(s.players[d.to].name)}. ${p.cash < d.amount ? 'אפשר למכור דירות או למשכן נכסים.' : 'יש מספיק כסף לתשלום.'}</p><div class="row">${btn('payDebt', 'תשלום החוב', 'go', p.cash < d.amount ? 'disabled' : '')}${btn('assets', 'הנכסים שלי')}${p.cash < d.amount ? btn('bankrupt', 'פשיטת רגל', 'bad') : ''}</div>`; }
  if (ph === 'trade') { const t = s.trade; h = `<p class="msg"><b>${esc(s.players[t.from].name)}</b> ${H.say('{מציע|מציעה}', s.players[t.from].form)} עסקה:</p><table class="sheet" style="width:100%"><tr><td>${F('{תקבל|תקבלי}')}</td><td>${bundle(t.give)}</td></tr><tr><td>${F('{תיתן|תיתני}')}</td><td>${bundle(t.get)}</td></tr></table><div class="row">${btn('accept', 'מסכימים', 'go')}${btn('reject', 'לא תודה', 'no')}</div>`; }
  if (ph === 'end') { const e = q.type === 'parking' && s.park ? `<p class="msg">יצא ${s.park}: ${s.park > 4 ? `חניה מתחת לבית! ${D.parking.win} ש"ח.` : s.park > 2 ? 'עוד סיבוב בשכונה, בלי חניה.' : `חניון, ${D.parking.lose} ש"ח.`}</p>` : ''; h = `${e}<div class="row">${btn('end', 'סיום התור', 'go')}${manage}</div>`; }
  $('panel').innerHTML = `<div class="who">${chip(p)}<h2>${esc(p.name)}</h2><b>${nis(p.cash)}</b></div>${ph === 'roll' || ph === 'end' ? sign(p.pos, squareLine(p.pos, p)) : ''}${bot ? h.replace(/<div class="row">[\s\S]*$/, '') + '<p class="hint">המחשב משחק...</p>' : h}`;
}
function squareLine(i, p) {
  const q = B[i], o = s.own[i]; if (q.type === 'jail') return p && p.jail ? 'הלכת לאיבוד' : 'רק חותכים דרך הסנטר'; if (q.type === 'start') return `כל מעבר כאן: ${D.salary} ש"ח`;
  return o === undefined ? q.price ? 'עוד לא נקנה' : q.amount ? nis(q.amount) : q.type === 'card' ? D.decks[q.deck].lead : '' : `שייך ל${esc(s.players[o].name)}${s.mort[i] ? ', ממושכן' : ''}`;
}
const bundle = x => [...x.lots.map(i => esc(B[i].name) + (s.mort[i] ? ' (ממושכן)' : '')), x.cash ? nis(x.cash) : '', x.free ? `${x.free} כרטיסי יציאה` : ''].filter(Boolean).join('<br>') || 'כלום';

/* ---- turns ---- */
function command(d) {
  if (d.a === 'assets') return assets(H.actor(s), true); if (d.a === 'trade') return trade(); if (d.a === 'again') return setup();
  doAct(d.a === 'bid' ? { type: 'bid', amount: +d.v } : { type: d.a });
}
async function doAct(a) {
  if (busy) return; const id = run, before = s.cur, roll = a.type === 'roll', n = s.log.length && s.log[s.log.length - 1];
  if (!H.act(s, a)) return; busy = true; store.set(KEY, s.phase === 'over' ? null : s);
  if (roll) { const dice = s.last || s.dice; $('panel').querySelectorAll('button').forEach(b => b.disabled = true); if (dice) { $('dice').innerHTML = dice.map(v => `<span class="die">${Array.from({ length: 9 }, (_, i) => `<i class="${pips[v].includes(i) ? 'on' : ''}"></i>`).join('')}</span>`).join(''); if (!still) { $('dice').classList.remove('roll'); void $('dice').offsetWidth; $('dice').classList.add('roll'); } } await wait(still ? 50 : 480); if (id !== run) return; }
  const p = s.players[before], to = p.pos;
  if (shown[before] !== to && !p.out) { const f = (to - shown[before] + 40) % 40; if (!still && !p.jail && f && (roll || a.type === 'card')) { const back = f > 36; let k = back ? 40 - f : f; const ms = k > 12 ? 60 : 130; while (k--) { shown[before] = (shown[before] + (back ? 39 : 1)) % 40; place(); await wait(ms); if (id !== run) return; } } shown[before] = to; }
  busy = false; render(); const l = s.log[s.log.length - 1]; if (l !== n) $('live').textContent = `${s.players[l.p].name} ${l.t}`;
  if (dlg.open && dlg.dataset.k === 'assets') assets(+dlg.dataset.p, true); step();
}
async function step() { // let the computer move
  const w = H.actor(s); if (w === null || !s.players[w].bot) return; const id = run;
  await wait(s.phase === 'card' ? 2600 : s.phase === 'end' ? 900 : 700); while (dlg.open && id === run) await wait(300); if (id === run && !busy) doAct(H.bot(s));
}

/* ---- dialogs ---- */
function open(h, k = '') { dlg.innerHTML = `<button class="x close" data-close aria-label="סגירה">×</button>${h}`; dlg.dataset.k = k; if (!dlg.open) dlg.showModal(); }
dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
function deed(i) {
  const q = B[i], o = s.own[i], g = D.groups[q.group]; let t = '';
  if (q.type === 'street') t = `<table><tr><td>מחיר</td><td>${nis(q.price)}</td></tr><tr><td>שכר דירה</td><td>${nis(q.rent[0])}</td></tr><tr><td>עם כל השכונה</td><td>${nis(q.rent[0] * 2)}</td></tr>${[1, 2, 3, 4].map(n => `<tr><td>${n === 1 ? 'עם דירה אחת' : `עם ${n} דירות`}</td><td>${nis(q.rent[n])}</td></tr>`).join('')}<tr><td>עם בניין</td><td>${nis(q.rent[5])}</td></tr><tr><td>מחיר כל דירה, וגם הבניין</td><td>${nis(g.build)}</td></tr><tr><td>משכנתא</td><td>${nis(q.price / 2)}</td></tr></table>`;
  else if (q.type === 'train') t = `<table><tr><td>מחיר</td><td>${nis(q.price)}</td></tr>${D.trainRent.map((r, n) => `<tr><td>${n ? `בעלות על ${n + 1} תחנות` : 'תחנה אחת'}</td><td>${nis(r)}</td></tr>`).join('')}</table>`;
  else if (q.type === 'show') t = `<p class="msg">מחיר ${nis(q.price)}. מי שמגיע לכאן משלם כרטיס: סכום הקוביות כפול ${D.showRent[0]}, או כפול ${D.showRent[1]} אם שני התיאטראות אצל אותו שחקן.</p>`;
  else t = `<p class="msg">${{ start: `כל מעבר בנתיבי איילון מזכה במשכורת של ${D.salary} ש"ח.`, tax: `תשלום לקופה: ${nis(q.amount || 0)}.`, card: `לוקחים קלף: "${q.deck ? D.decks[q.deck].lead : ''}"`, jail: 'מי שרק עובר, חותך דרך הסנטר וממשיך. מי שהלך לאיבוד צריך דאבל, כרטיס יציאה או 50 ש"ח.', parking: `זורקים קובייה אחת. 5 או 6: חניה מתחת לבית, מקבלים ${D.parking.win}. 3 או 4: ממשיכים להסתובב. 1 או 2: חניון, משלמים ${D.parking.lose}.`, tojail: 'עוברים ישר לסנטר, בלי משכורת.' }[q.type]}</p>`;
  open(`<h2 id="dt" style="display:none">${esc(q.name)}</h2><div style="clear:both">${sign(i, squareLine(i))}</div>${t}`);
}
function assets(p, act) {
  const P = s.players[p], mine = p === H.actor(s) && !P.bot, ls = H.lots(s, p); dlg.dataset.p = p; const top = dlg.scrollTop;
  open(`<h2 id="dt">הנכסים של ${esc(P.name)}</h2><p class="msg">מזומן ${nis(P.cash)}, שווי כולל ${nis(H.worth(s, p))}${P.free.length ? `, ${P.free.length} כרטיסי יציאה מהסנטר` : ''}</p>${ls.length ? '' : '<p class="msg">עוד אין נכסים.</p>'}${ls.map(i => { const n = s.apt[i] || 0, q = B[i], g = D.groups[q.group], b = (k, t) => mine && H.can[k](s, p, i) && (s.phase === 'roll' || s.phase === 'end' || (s.phase === 'debt' && (k === 'sell' || k === 'mortgage'))) ? `<button class="b no" data-m="${k}" data-i="${i}">${t}</button>` : '';
    return `<div class="lot" style="--c:${color(i)}"><i></i><div><b>${esc(q.name)}</b><small>${s.mort[i] ? 'ממושכן' : n === 5 ? 'בניין' : n ? n === 1 ? 'דירה אחת' : `${n} דירות` : g ? g.name + (H.full(s, p, i) ? ', השכונה שלמה' : '') : q.type === 'train' ? 'רכבת' : 'תיאטרון'}</small></div><div class="row">${g ? b('build', `${n === 4 ? 'בניין' : 'דירה'} ב-${g.build}`) + b('sell', `מכירת דירה, +${g.build / 2}`) : ''}${b('mortgage', `משכון, +${q.price / 2}`)}${b('redeem', `פדיון ב-${Math.ceil(q.price * .55)}`)}</div></div>`; }).join('')}`, 'assets');
  dlg.scrollTop = top; dlg.querySelectorAll('[data-m]').forEach(b => b.onclick = () => doAct({ type: b.dataset.m, sq: +b.dataset.i }));
}
function trade(to) {
  const me = H.actor(s), others = H.alive(s).filter(i => i !== me); to ??= others[0]; const M = s.players[me], T = s.players[to];
  const col = (p, k) => `<div><h3>${k === 'a' ? F('{אתה נותן|את נותנת}') : `${esc(s.players[p].name)} ${H.say('{נותן|נותנת}', s.players[p].form)}`}</h3><input type="number" inputmode="numeric" min="0" max="${s.players[p].cash}" step="10" id="${k}c" placeholder="סכום, עד ${s.players[p].cash}" aria-label="סכום">${s.players[p].free.length ? `<label><input type="checkbox" id="${k}f">כרטיס יציאה</label>` : ''}${H.lots(s, p).filter(i => H.can.trade(s, p, i)).map(i => `<label style="--c:${color(i)}"><input type="checkbox" data-${k}="${i}">${esc(B[i].name)}</label>`).join('')}</div>`;
  open(`<h2 id="dt">הצעת עסקה</h2><label>עם מי? <select id="to">${others.map(i => `<option value="${i}">${esc(s.players[i].name)}</option>`).join('')}</select></label><div class="deal sheet">${col(me, 'a')}${col(to, 'z')}</div><p class="hint" id="err" role="alert"></p><div class="row"><button class="b go" id="send">שליחת ההצעה</button></div>`, 'trade');
  $('to').value = to; $('to').onchange = e => trade(+e.target.value);
  const side = k => ({ cash: Math.floor(+$(k + 'c').value || 0), free: $(k + 'f')?.checked ? 1 : 0, lots: [...dlg.querySelectorAll(`[data-${k}]:checked`)].map(e => +e.dataset[k]) });
  $('send').onclick = () => { const a = { type: 'offer', to, give: side('a'), get: side('z') }; if (!H.act(JSON.parse(JSON.stringify(s)), a)) { $('err').textContent = 'אי אפשר לשלוח: ההצעה ריקה, או שהסכום גדול מהמזומן.'; return; } dlg.close(); doAct(a); };
}
function rules() {
  open(`<h2 id="dt">איך משחקים</h2><div class="msg"><p><b>המטרה:</b> להישאר עם כסף אחרי שכל השאר עברו לפתח תקווה.</p><p>זורקים קוביות ומתקדמים. נחתת על נכס פנוי? אפשר לקנות. נחתת על נכס של מישהו אחר? משלמים.</p><p><b>שכונה שלמה</b> מכפילה את שכר הדירה ומאפשרת לבנות. בונים באופן שווה בכל השכונה, עד ארבע דירות ואז בניין.</p><p><b>דאבל</b> נותן עוד זריקה. שלושה ברצף, והולכים לאיבוד בסנטר.</p><p><b>חיפוש חניה:</b> קובייה אחת מחליטה אם נמצאה חניה.</p><p><b>אין כסף?</b> אפשר למכור דירות בחצי מחיר או למשכן נכסים. פדיון עולה 10% יותר.</p><p>לחיצה על משבצת מציגה את פרטיה, ולחיצה על שחקן את נכסיו.</p></div>`);
}
globalThis.HON_UI = { get state() { return s; }, set(x) { s = x; play(); } };
setup();
})();
