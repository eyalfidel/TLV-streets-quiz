// Plays many whole games between computer players and checks the books after every move.
require('../data.js'); require('../engine.js');
const assert = require('assert'), H = globalThis.HON, D = globalThis.HON_DATA;
assert.equal(D.board.length, 40); for (const k in D.decks) assert.equal(D.decks[k].cards.length, 16);
const mk = (n, seed, rounds) => H.create({ seed, rounds, players: Array.from({ length: n }, (_, i) => ({ name: 'ש' + i, token: i, form: i % 2 ? 'f' : 'm', bot: true })) });
const check = s => {
  s.players.forEach((p, i) => { assert(p.cash >= 0 && Number.isInteger(p.cash), 'cash ' + p.cash); if (p.out) assert.equal(H.lots(s, i).length, 0); });
  for (const i in s.apt) { assert(s.own[i] !== undefined && !s.mort[i] && H.full(s, s.own[i], i)); const a = H.members[i].map(j => s.apt[j] || 0); assert(Math.max(...a) - Math.min(...a) <= 1); }
  for (const k in s.decks) assert.equal(s.decks[k].length + s.players.reduce((t, p) => t + p.free.filter(d => d === k).length, 0) + (s.card && s.card.deck === k ? 1 : 0), 16);
};
const seen = {}; let turns = [], ended = 0, games = 0, seat = {};
for (let n = 2; n <= 8; n++) for (let g = 0; g < 150; g++) {
  let s = mk(n, n * 1000 + g, 0), k = 0; games++;
  while (s.phase !== 'over' && s.turn < 3000) {
    const a = H.bot(s); assert(H.act(s, a), 'illegal ' + JSON.stringify(a) + s.phase); seen[a.type] = (seen[a.type] || 0) + 1; check(s);
    if (++k % 50 === 0) s = JSON.parse(JSON.stringify(s)); assert(k < 200000);
  }
  if (s.phase === 'over') { ended++; turns.push(s.round); }
}
turns.sort((a, b) => a - b);
console.log({ games, ended, medianRounds: turns[turns.length >> 1], p90: turns[turns.length * .9 | 0], seen });
assert(ended / games > .9, 'games must end');
// short game stops on time
const q = mk(4, 5, 20); while (q.phase !== 'over') H.act(q, H.bot(q)); assert(q.round <= 21);
// exact rules
const s = mk(2, 1, 0), at = (pos, dice) => { s.cur = 0; s.phase = 'roll'; s.players[0].pos = pos; };
s.own = { 37: 1, 39: 1 }; assert.equal(H.rent(s, 39, 7), 100); s.apt = { 39: 5 }; assert.equal(H.rent(s, 39, 7), 1980);
s.apt = {}; s.own = { 5: 1, 15: 1, 12: 1 }; assert.equal(H.rent(s, 5, 7), 50); assert.equal(H.rent(s, 5, 7, 'near'), 100); assert.equal(H.rent(s, 12, 7), 28); assert.equal(H.rent(s, 12, 7, 'near'), 70);
assert.equal(H.act(s, { type: 'buy' }), false); assert.equal(H.act(s, { type: 'offer', to: 0, give: { cash: -5, free: 0, lots: [] }, get: { cash: 0, free: 0, lots: [] } }), false);
assert.equal(H.say('{קבל|קבלי} 5', 'f'), 'קבלי 5');
for (const k in D.decks) for (const c of D.decks[k].cards) for (const f of 'mf') assert(!/[{}|]/.test(H.say(c[0], f)));
console.log('ok');
