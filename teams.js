// The group game, "שם רחוב": 24 street signs, two teams, one captain each. A captain says one word and a number,
// the team opens signs. The board number decides the whole board, so a second phone that is given the number
// shows the captains the same key, with no server. Uses MEETS.streets for names and short clues, and el/show/home of game.js.
'use strict';
const SIDES = { n: 'צפון', s: 'דרום', x: 'סתם רחוב', t: 'הרכבת הקלה' };
const SAVE = 'tlv-streets-teams';

function deal(code) {
  let a = code * 2654435761 >>> 0;
  const rnd = () => {  // mulberry32
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const mix = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const first = rnd() < .5 ? 'n' : 's', other = first === 'n' ? 's' : 'n';
  const signs = mix([...MEETS.streets]).slice(0, 24);
  const sides = mix([...first.repeat(9), ...other.repeat(8), ...'xxxxxxt']);
  return { first, cards: signs.map(([, name, clue], i) => ({ name, clue, side: sides[i] })) };
}
const saved = {
  get() { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } },
  set(g) { try { g ? localStorage.setItem(SAVE, JSON.stringify(g)) : localStorage.removeItem(SAVE); } catch { /* private mode */ } },
};
const button = (cls, text, onclick) => { const b = el('button', cls, text); b.onclick = onclick; return b; };

function teams() {
  const old = saved.get();
  const code = el('input', 'code');
  Object.assign(code, { inputMode: 'numeric', maxLength: 4, autocomplete: 'off', placeholder: '0000' });
  code.setAttribute('aria-label', 'מספר הלוח');
  const wrong = el('p', 'verdict bad');
  wrong.setAttribute('aria-live', 'polite');
  const join = el('form', 'join', code, el('button', 'go', 'למפת הקפטנים'));
  join.onsubmit = e => {
    e.preventDefault();
    if (/^[1-9]\d{3}$/.test(code.value.trim())) key(+code.value, [], teams);
    else wrong.textContent = 'מספר לוח הוא 4 ספרות. הוא כתוב למעלה, מעל השלטים.';
  };
  const fresh = () => table({ code: 1000 + Math.floor(Math.random() * 9000), open: [] });
  show(el('div', 'rules', el('h1', '', 'שם רחוב'),
    el('p', '', 'שתי קבוצות, צפון ודרום, ו-24 שלטים. מי שמוצאת ראשונה את כל הרחובות שלה מנצחת.'),
    el('div', 'next', ...(old ? [button('go', 'להמשיך במשחק', () => table(old)), button('link', 'משחק חדש', fresh)] : [button('go', 'משחק חדש', fresh)])),
    el('ul', '',
      el('li', '', 'כל קבוצה בוחרת קפטן. רק הקפטנים רואים איזה רחוב שייך למי.'),
      el('li', '', 'בכל תור הקפטן אומר מילה אחת ומספר. למשל "משוררים, 3": שלושה מהרחובות שלנו קשורים למשוררים. אסור להשתמש במילה שכתובה על שלט.'),
      el('li', '', 'הקבוצה חושפת שלטים, אחד אחרי השני, לכל היותר אחד יותר מהמספר. טעות מעבירה את התור.'),
      el('li', '', 'מי שנופל על עבודות הרכבת הקלה מפסיד מיד.')),
    el('h2', '', 'טלפון שני לקפטנים'),
    el('p', '', 'מקלידים כאן את מספר הלוח שמופיע במסך המשחק. אין טלפון שני? במסך המשחק יש כפתור לקפטנים.'),
    join, wrong, button('link', 'חזרה למסך הראשי', home)));
}

// the signs themselves; pick(i) is called with the sign that was touched
function signs(cards, pick) {
  const box = el('div', 'board');
  const list = cards.map((c, i) => {
    const b = button('sign', c.name, () => { list.forEach(x => x.classList.toggle('picked', x === b)); pick(i); });
    box.append(b);
    return b;
  });
  return { box, list };
}
function paint(b, c) {
  b.classList.add('side-' + c.side);
  b.replaceChildren(c.name, el('small', '', SIDES[c.side]));
}
const about = c => el('p', '', el('b', '', c.name + ': '), c.clue);

function table(game) {
  const { first, cards } = deal(game.code), flip = { n: 's', s: 'n' };
  const top = el('div', 'score'), panel = el('div', 'panel');
  panel.setAttribute('aria-live', 'polite');
  // the turn and the winner follow from the order in which signs were opened; -1 is "end of turn"
  const state = () => {
    const left = { n: 0, s: 0 };
    cards.forEach(c => c.side in left && left[c.side]++);
    let turn = first, win = null;
    for (const i of game.open) {
      const side = i < 0 ? null : cards[i].side;
      if (side in left) left[side]--;
      if (side === 't') win = flip[turn];
      else if (side in left && !left[side]) win = side;
      if (side !== turn) turn = flip[turn];
    }
    return { left, turn, win };
  };
  const { box, list } = signs(cards, i => game.open.includes(i) || state().win ? tell(about(cards[i])) :
    tell(about(cards[i]), button('go', 'לחשוף', () => move(i))));
  const tell = (...kids) => panel.replaceChildren(...kids);
  function move(i) {
    const before = state().turn;
    game.open.push(i);
    saved.set(game);
    draw();
    const { turn, win } = state(), c = cards[i];
    if (win) return finish();
    if (i < 0) return tell(el('p', '', `התור עובר ל${SIDES[turn]}.`));
    tell(about(c), el('p', 'verdict', c.side === before ? 'נכון! אפשר להמשיך.' : `${SIDES[c.side]}. התור עובר ל${SIDES[turn]}.`));
  }
  function finish() {
    const { win } = state();
    saved.set(null);
    const fell = game.open.some(i => i >= 0 && cards[i].side === 't');
    cards.forEach((c, i) => { paint(list[i], c); list[i].classList.toggle('faint', !game.open.includes(i)); });
    tell(el('p', 'verdict', fell ? `נפלתם לעבודות הרכבת הקלה. ${SIDES[win]} מנצחת!` : `${SIDES[win]} מנצחת!`), button('go', 'משחק חדש', teams));
  }
  function draw() {
    const { left, turn, win } = state();
    const side = s => el('span', `team side-${s}` + (s === turn && !win ? ' now' : ''), `${SIDES[s]} ${left[s]}`);
    top.replaceChildren(side('n'), el('span', 'no', 'לוח ', el('b', '', String(game.code))), side('s'));
    game.open.forEach(i => i >= 0 && paint(list[i], cards[i]));
    list.forEach(b => b.classList.remove('picked'));
    tools.hidden = !!win;
  }
  const tools = el('div', 'tools', button('link', 'סיום תור', () => move(-1)),
    button('link', 'לקפטנים', () => cover(() => key(game.code, game.open, () => cover(() => table(game), 'מחזירים את הטלפון לשולחן', 'ללוח')), 'רק הקפטנים מסתכלים', 'להראות את המפה')),
    button('link', 'יציאה', teams));
  saved.set(game);
  draw();
  show(top, box, panel, tools);
  tell(el('p', '', `${SIDES[state().turn]} בתור. נוגעים בשלט כדי לראות על שם מי הוא, ואז אפשר לחשוף.`));
  if (state().win) finish();
}
const cover = (then, text, label) => show(el('div', 'home', el('h2', '', text), button('go', label, then)));

function key(code, open, back) {
  const { first, cards } = deal(code), panel = el('div', 'panel', el('p', '', 'נגיעה בשלט מראה על שם מי הוא.'));
  const { box, list } = signs(cards, i => panel.replaceChildren(about(cards[i])));
  cards.forEach((c, i) => { paint(list[i], c); list[i].classList.toggle('faint', open.includes(i)); });
  show(el('div', 'score', el('span', '', 'מפת הקפטנים'), el('span', 'no', 'לוח ', el('b', '', String(code))), el('span', `team side-${first}`, `${SIDES[first]} פותחת`)),
    box, panel, el('div', 'tools', button('link', 'חזרה', back)));
}
