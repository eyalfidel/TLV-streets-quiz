// STREETS (data/streets.js, made by tools/build.py):
// n name, k "רחוב"/"שדרות"/..., t clue, r rest of the definition, y years, g topic, w "m"/"f", m [map, square]
// In t, words that give the answer away are wrapped in [[ ]]; they show as a gap until answered.
'use strict';
const ROUND = 10, BEST = 'tlv-streets-best';
const born = s => {  // rough birth year, from "1884–1956" or "המאה ה-3 לפנה"ס"
  const y = /\d{3,4}/.exec(s.y || (s.w && /\(\d{4}-/.exec(s.t))), c = /ה-(\d+)/.exec(s.y);
  return y ? +y[0] : c ? (/לפנה/.test(s.y) ? -c[1] * 100 : c[1] * 100 - 50) : NaN;
};
const app = document.getElementById('app');
let seen = new Set(), round;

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
  get() { try { return +localStorage.getItem(BEST) || 0; } catch { return 0; } },
  set(v) { try { localStorage.setItem(BEST, v); } catch { /* private mode */ } },
};

// Two streets clash if one could be a fair answer to the other's definition.
const words = s => s.n.split(/[\s\-–]+/).filter(w => w.length > 2);
function clash(a, b) {
  return a.n === b.n || a.t === b.t || words(a).some(w => words(b).includes(w)) ||
    words(b).some(w => a.t.includes(w));
}
function options(q) {
  const out = [q];
  // w: "m"/"f" for people, missing otherwise. A small group is widened, so the same answers don't repeat.
  const alike = STREETS.filter(s => s.w === q.w), group = alike.filter(s => s.g === q.g);
  const year = born(q), far = s => Math.abs(born(s) - year);
  // People are compared with others of their time: the 25 closest by birth.
  const near = a => isNaN(year) ? a : a.filter(s => far(s) >= 0).sort((x, y) => far(x) - far(y)).slice(0, 25);
  for (const pool of [near(group.length < 12 ? alike : group), near(alike), alike, STREETS]) {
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
function show(...kids) { app.replaceChildren(...kids); scrollTo(0, 0); }

function home() {
  const go = el('button', 'go', 'מתחילים');
  go.onclick = start;
  const box = el('div', 'home', el('h1', 'sign', 'על שם מי?'),
    el('p', '', 'הגדרה אחת ממדריך הרחובות של תל אביב-יפו, ארבעה שלטים. איזה רחוב זה?'), go);
  if (best.get()) box.append(el('p', 'best', `השיא שלך: ${best.get()} מתוך ${ROUND}`));
  show(box);
}
function start() {
  let pool = STREETS.filter(s => !seen.has(s));
  if (pool.length < ROUND) { seen = new Set(); pool = STREETS; }
  round = { qs: shuffle(pool).slice(0, ROUND), res: [] };
  round.qs.forEach(s => seen.add(s));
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
  const n = round.res.length, q = round.qs[n];
  const score = el('span', '', `${round.res.filter(Boolean).length} נכונות`);
  const bar = el('div', 'bar', el('span', '', `שאלה ${n + 1} מתוך ${round.qs.length}`), score);
  const text = el('p', 'clue', ...clue(q, false));
  text.tabIndex = -1;
  const years = el('p', 'years', q.y || '');
  const after = el('div', 'after'), rest = el('p', 'rest');
  after.setAttribute('aria-live', 'polite');
  let progress = track();
  const opts = el('div', 'opts');
  const btns = options(q).map(s => {
    const b = el('button', 'sign', el('small', '', s.k), s.n);
    b.onclick = () => answer(s, b);
    opts.append(b);
    return { s, b };
  });
  function answer(s) {
    const ok = s === q;
    round.res.push(ok);
    btns.forEach(o => {
      o.b.disabled = true;
      o.b.classList.add(o.s === q ? 'right' : o.s === s ? 'wrong' : 'dim');
    });
    text.replaceChildren(...clue(q, true));
    score.textContent = `${round.res.filter(Boolean).length} נכונות`;
    const p = track(true); progress.replaceWith(p); progress = p;
    const last = round.res.length === round.qs.length;
    const next = el('button', 'go', last ? 'לתוצאה' : 'השאלה הבאה');
    next.onclick = last ? end : ask;
    after.append(el('p', 'verdict ' + (ok ? 'ok' : 'bad'), ok ? 'נכון' : `לא. זה ${q.k} ${q.n}`), next);
    rest.textContent = q.r || '';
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
  const h = el('h2', '', `${score} מתוך ${round.qs.length}`);
  h.tabIndex = -1;
  const missed = round.qs.filter((_, i) => !round.res[i]);
  const box = el('div', 'end', h, el('p', '', record ? 'שיא חדש.' : `השיא שלך: ${best.get()}.`), again);
  if (missed.length) box.append(el('ul', 'miss',
    ...missed.map(s => el('li', '', el('b', '', `${s.k} ${s.n}`), ...clue(s, true), s.r ? ' ' + s.r : ''))));
  show(box);
  h.focus({ preventScroll: true });
}
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const b = app.querySelectorAll('.opts .sign:enabled')[+e.key - 1];
  if (b) b.click();
});
home();
