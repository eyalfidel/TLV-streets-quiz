// STREETS (data/streets.js, made by tools/build.py):
// n name, k "רחוב"/"שדרות"/..., t clue, r rest of the definition, y years, g topic, w "m"/"f", m [map, square],
// f family: names of one form (years, kings, acronyms...), whose wrong answers come from the same family,
// e 1 for the well-known streets of the easy level (tools/easy.txt)
// In t, words that give the answer away are wrapped in [[ ]]; they show as a gap until answered.
// MEETS (data/meets.js, made by tools/meets.py): streets [guide name, name on the sign, short clue], pairs of streets that meet.
'use strict';
const ROUND = 10;
const LEVELS = [
  { name: 'רמה קלה', about: 'רחובות ושמות מוכרים', best: 'tlv-streets-best-easy', pool: STREETS.filter(s => s.e), seen: new Set() },
  { name: 'כל הרחובות', about: 'גם מי שכמעט אף אחד לא מכיר', best: 'tlv-streets-best', pool: STREETS, seen: new Set() },
  { name: 'מפגשים', about: 'שתי הגדרות, צומת אחד', best: 'tlv-streets-best-meets', pool: MEETS.pairs, seen: new Set(), meets: true },
];
const meets = MEETS.streets.map(() => new Set());  // for each street, the streets it meets
MEETS.pairs.forEach(([a, b]) => { meets[a].add(b); meets[b].add(a); });
const born = s => {  // rough birth year, from "1884–1956" or "המאה ה-3 לפנה"ס"
  const y = /\d{3,4}/.exec(s.y || (s.w && /\(\d{4}-/.exec(s.t))), c = /ה-(\d+)/.exec(s.y);
  return y ? +y[0] : c ? (/לפנה/.test(s.y) ? -c[1] * 100 : c[1] * 100 - 50) : NaN;
};
const app = document.getElementById('app');
let level = LEVELS[0], round;

function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function el(tag, cls, ...kids) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids);
  return e;
}
const best = {
  get(l = level) { try { return +localStorage.getItem(l.best) || 0; } catch { return 0; } },
  set(v) { try { localStorage.setItem(level.best, v); } catch { /* private mode */ } },
};

// Two streets clash if one could be a fair answer to the other's definition.
const words = s => s.n.split(/[\s\-–]+/).filter(w => w.length > 2);
function clash(a, b) {
  return a.n === b.n || a.t === b.t || words(a).some(w => words(b).includes(w)) ||
    words(b).some(w => a.t.includes(w));
}
function options(q) {
  const out = [q];
  if (q.f) {
    const kin = level.pool.filter(s => s.f === q.f), all = STREETS.filter(s => s.f === q.f);
    const from = kin.length > 3 ? kin : all;
    if (from.length > 3) return shuffle([q, ...shuffle(from.filter(s => s !== q)).slice(0, 3)]);
  }
  // w: "m"/"f" for people, missing otherwise. A small group is widened, so the same answers don't repeat.
  const alike = level.pool.filter(s => s.w === q.w), group = alike.filter(s => s.g === q.g);
  const year = born(q), far = s => Math.abs(born(s) - year);
  // People are compared with others of their time: the 25 closest by birth.
  const near = a => isNaN(year) ? a : a.filter(s => far(s) >= 0).sort((x, y) => far(x) - far(y)).slice(0, 25);
  for (const pool of [near(group.length < 12 ? alike : group), near(alike), alike, level.pool, STREETS]) {
    for (const s of shuffle(pool)) {
      if (out.length === 4) break;
      if (!out.includes(s) && !out.some(o => clash(o, s))) out.push(s);
    }
  }
  return shuffle(out);
}
function clue(s, open) {
  return s.t.split(/\[\[(.*?)\]\]/).map((part, i) => {
    if (i % 2 === 0) return part;
    if (open) return el('mark', '', part);
    const gap = el('span', 'gap');
    gap.setAttribute('role', 'img');
    gap.setAttribute('aria-label', 'שם מוסתר');
    return gap;
  });
}
// Four real corners. Best is a city block, a-b-c-d: every street is on two of the signs, so both clues are
// needed and nothing on the signs points at the answer. Without a block: corners that share a street.
function corners([a, b]) {
  const id = p => Math.min(...p) + '-' + Math.max(...p);
  const blocks = [];
  for (const c of meets[b]) for (const d of meets[a]) if (c !== a && d !== b && c !== d && meets[c].has(d)) blocks.push([[b, c], [c, d], [d, a]]);
  const wrong = blocks.length ? blocks[Math.floor(Math.random() * blocks.length)] : [];
  const used = new Set([id([a, b]), ...wrong.map(id)]);
  const add = list => { const p = shuffle(list).find(p => !used.has(id(p))); if (p) { used.add(id(p)); wrong.push(p); } return p; };
  const from = s => [...meets[s]].map(t => [s, t]);
  if (!wrong.length) { add(from(a)); add(from(b)); }
  while (wrong.length < 3) add(wrong.flatMap(p => p.flatMap(from))) || add(MEETS.pairs);
  return shuffle([[a, b], ...wrong]);
}
const flip = p => Math.random() < .5 ? p : [p[1], p[0]];

// What a question shows, for the two kinds of question: text(open), years, options [{right, face}], answer, rest
function streetCard(q) {
  return {
    text: open => clue(q, open), years: q.y, answer: `זה ${q.k} ${q.n}`, rest: [q.r || ''],
    options: options(q).map(s => ({ right: s === q, face: [el('small', '', s.k), s.n] })),
    missed: () => [el('b', '', `${q.k} ${q.n}`), ...clue(q, true), q.r ? ' ' + q.r : ''],
  };
}
function meetCard(pair) {
  const [a, b] = flip(pair).map(i => MEETS.streets[i]);
  const lines = open => [a, b].flatMap((s, i) => [i ? el('span', 'corner', 'פינת') : '',
    el('span', 'half', ...(open ? [el('mark', '', s[1]), ': '] : []), s[2])]);
  const more = s => { const g = STREETS.find(x => x.n === s[0]); return el('span', 'half', el('b', '', s[1]), ' ', ...clue(g, true)); };
  return {
    text: lines, years: '', answer: `זו פינת ${a[1]} ו${/^ו/.test(b[1]) ? '-' : ''}${b[1]}`, rest: [more(a), more(b)],
    options: corners(pair).map(p => {
      const [x, y] = flip(p).map(i => MEETS.streets[i][1]);
      return { right: p[0] === pair[0] && p[1] === pair[1], face: [el('span', '', x), el('small', '', 'פינת'), el('span', '', y)] };
    }),
    missed: () => [el('b', '', `${a[1]} פינת ${b[1]}`), a[2] + '. ' + b[2] + '.'],
  };
}

function show(...kids) { app.replaceChildren(...kids); scrollTo(0, 0); }

function home() {
  const levels = el('div', 'levels', ...LEVELS.map(l => {
    const b = el('button', 'go', l.name), top = best.get(l);
    b.onclick = () => { level = l; start(); };
    return el('div', '', b, el('p', '', l.about), top ? el('p', 'best', `השיא שלך: ${top} מתוך ${ROUND}`) : '');
  }));
  const group = el('button', 'go', 'שם רחוב');
  group.onclick = teams;
  levels.append(el('div', '', group, el('p', '', 'משחק לשתי קבוצות: רמז של מילה אחת, 24 שלטים')));
  const box = el('div', 'home', el('h1', 'sign', 'על שם מי?'),
    el('p', '', 'הגדרה אחת ממדריך הרחובות של תל אביב-יפו, ארבעה שלטים. איזה רחוב זה?'), levels);
  show(box);
}
function start() {
  let pool = level.pool.filter(s => !level.seen.has(s));
  if (pool.length < ROUND) { level.seen.clear(); pool = level.pool; }
  round = { qs: shuffle(pool).slice(0, ROUND), res: [] };
  round.qs.forEach(s => level.seen.add(s));
  round.cards = round.qs.map(level.meets ? meetCard : streetCard);
  ask();
}
function track(answered) {
  const t = el('div', 'track');
  t.setAttribute('aria-hidden', 'true');
  round.qs.forEach((_, i) => t.append(el('i',
    i < round.res.length ? (round.res[i] ? 'ok' : 'bad') : i === round.res.length && !answered ? 'now' : '')));
  return t;
}
function ask() {
  const n = round.res.length, q = round.cards[n];
  const score = el('span', '', `${round.res.filter(Boolean).length} נכונות`);
  const bar = el('div', 'bar', el('span', '', `${level.name}, שאלה ${n + 1} מתוך ${round.qs.length}`), score);
  const text = el('p', 'clue', ...q.text(false));
  text.tabIndex = -1;
  const years = el('p', 'years', q.years || '');
  const after = el('div', 'after'), rest = el('p', 'rest');
  after.setAttribute('aria-live', 'polite');
  let progress = track();
  const opts = el('div', 'opts');
  const btns = q.options.map(s => {
    const b = el('button', 'sign', ...s.face);
    b.onclick = () => answer(s);
    opts.append(b);
    return { s, b };
  });
  function answer(s) {
    const ok = s.right;
    round.res.push(ok);
    btns.forEach(o => {
      o.b.disabled = true;
      o.b.classList.add(o.s.right ? 'right' : o.s === s ? 'wrong' : 'dim');
    });
    text.replaceChildren(...q.text(true));
    score.textContent = `${round.res.filter(Boolean).length} נכונות`;
    const p = track(true); progress.replaceWith(p); progress = p;
    const last = round.res.length === round.qs.length;
    const next = el('button', 'go', last ? 'לתוצאה' : 'השאלה הבאה');
    next.onclick = last ? end : ask;
    after.append(el('p', 'verdict ' + (ok ? 'ok' : 'bad'), ok ? 'נכון' : `לא. ${q.answer}`), next);
    rest.replaceChildren(...q.rest);
    next.focus({ preventScroll: true });
    after.scrollIntoView({ block: 'nearest' });
  }
  show(bar, progress, text, years, opts, after, rest);
  text.focus({ preventScroll: true });
}
function end() {
  const score = round.res.filter(Boolean).length, record = score > best.get();
  if (record) best.set(score);
  const again = el('button', 'go', 'סיבוב נוסף');
  again.onclick = start;
  const menu = el('button', 'link', 'להחלפת רמה');
  menu.onclick = home;
  const h = el('h2', '', `${score} מתוך ${round.qs.length}`);
  h.tabIndex = -1;
  const missed = round.cards.filter((_, i) => !round.res[i]);
  const box = el('div', 'end', h, el('p', '', record ? 'שיא חדש.' : `השיא שלך: ${best.get()}.`), el('div', 'next', again, menu));
  if (missed.length) box.append(el('ul', 'miss',
    ...missed.map(q => el('li', '', ...q.missed()))));
  show(box);
  h.focus({ preventScroll: true });
}
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const b = app.querySelectorAll('.opts .sign:enabled')[+e.key - 1];
  if (b) b.click();
});
home();
