// Original drawings: playing pieces, square icons, skyline.
(() => {
const svg = (b, v = '0 0 32 32') => `<svg viewBox="${v}" aria-hidden="true">${b}</svg>`;
const L = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"', F = 'fill="currentColor"';
const token = {
  bike: `<g ${L}><circle cx="8" cy="21" r="5.5"/><circle cx="24" cy="21" r="5.5"/><path d="M8 21l5-9h8l3 9M13 12l4 9 4-9M8 21h9M11 12h4M21 12l-1-4h4"/></g>`,
  scooter: `<g ${L}><circle cx="7" cy="26" r="2.6"/><circle cx="25" cy="26" r="2.6"/><path d="M10 25h9l3-4M24.500 23L20 5h-5"/></g>`,
  rickshaw: `<g ${L}><circle cx="10" cy="24" r="5"/><circle cx="26" cy="25" r="3.600"/><path d="M15 23l11 2-3-12h5"/></g><path ${F} d="M2 13C3 5 12 2 19 8l-3 2v8H4z"/>`,
  moto: `<g ${L}><circle cx="7" cy="23" r="4.800"/><circle cx="25" cy="23" r="4.800"/><path d="M25 23L20 9h-4"/></g><path ${F} d="M3 14h9l3 2 6-4 3 6-5 6h-8l-2-6z"/>`,
  car: `<path ${F} fill-rule="evenodd" d="M2 21v-5l4-2 4-7h11l4 7 5 2v5zM11 9l-2.500 5H15V9zm6 0v5h5.500L20 9z"/><circle ${F} cx="9" cy="23" r="3.500"/><circle ${F} cx="23" cy="23" r="3.500"/>`,
  stroller: `<path ${F} d="M10 14h18a9 9 0 0 1-9 8h-3a7 7 0 0 1-6-8zM18 12V3a10 10 0 0 1 10 9z"/><g ${L}><path d="M4 7h4l3 8M15 22l-2 3M22 22l2 3"/><circle cx="12" cy="27" r="1.800"/><circle cx="25" cy="27" r="1.800"/></g>`,
  dog: `<path ${F} d="M3 8l4 5h12l2-7 3-2 1 3 5 2v4h-5l-1 5v10h-4v-8h-8v8H8V18l-3-2z"/>`,
  surf: `<path ${F} d="M25 2c4 8-2 21-15 28C3 23 11 6 25 2z"/><path d="M22 7L10 26" stroke="#fff" stroke-width="2" opacity=".75"/>`,
};
const icon = {
  start: `<path ${F} d="M12 3h8l7 26H5z"/><path d="M16 6v4M16 14v4M16 22v5" stroke="#fff" stroke-width="2"/>`,
  train: `<path ${F} fill-rule="evenodd" d="M9 3h14a4 4 0 0 1 4 4v13a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zm0 4v7h14V7zm1 10v3h3v-3zm9 0v3h3v-3z"/><path ${L} d="M10 25l-3 4M22 25l3 4"/>`,
  show: `<path ${F} fill-rule="evenodd" d="M4 5c8 3 16 3 24 0v11c0 7-6 12-12 13C10 28 4 23 4 16zm5 7v3h5v-3zm9 0v3h5v-3zm-8 7c3 5 9 5 12 0z"/>`,
  h: `<path ${F} fill-rule="evenodd" d="M6 3h15v26H6zm10 12v3h3v-3z"/><path ${L} d="M23 16h7M27 12l4 4-4 4"/>`,
  k: `<path ${F} fill-rule="evenodd" d="M3 5h26v17H15l-7 7v-7H3zm5 5v2h16v-2zm0 5v2h11v-2z"/>`,
  tax: `<path ${F} fill-rule="evenodd" d="M6 3h20v26l-3-2-4 2-3-2-3 2-4-2-3 2zm4 6v2h12V9zm0 5v2h12v-2zm0 5v2h7v-2z"/>`,
  jail: `<path ${L} d="M16 29V25M16 25a9 9 0 1 1 9-9 6 6 0 1 1-12 0 3 3 0 0 1 6 0"/>`,
  parking: `<path ${F} fill-rule="evenodd" d="M4 3h24v26H4zm7 5v16h4v-5h3a5.500 5.500 0 0 0 0-11zm4 3.500h2.500a2 2 0 0 1 0 4H15z"/>`,
  tojail: `<path ${L} d="M4 26h8v-7h7v-7h9M22 6l6 6-6 6"/>`,
};
const house = (x, y, w, h, c) => `<path fill="${c}" d="M${x} ${y}h${w}v${h}h-${w}z"/><path fill="#14263f" opacity=".12" d="M${x + w * .7} ${y}h${w * .3}v${h}h-${w * .3}z"/>` +
  Array.from({ length: Math.floor(h / 26) }, (_, i) => `<path fill="#0b6f86" d="M${x + 8} ${y + 9 + i * 26}h${w * .5}v8h-${w * .5}z"/><path fill="#fff" d="M${x - 5} ${y + 18 + i * 26}h${w * .62}q6 0 6 7h-${w * .62 + 6}z"/>`).join('');
const palm = (x, y) => `<path d="M${x} ${y}q5-30 0-58" stroke="#7a4d2b" stroke-width="6" fill="none"/><path fill="#1f8a4c" d="M${x} ${y - 58}q-22-14-34 6 18-8 34-6zM${x} ${y - 58}q22-14 34 6-18-8-34-6zM${x} ${y - 58}q-10-24-28-20 16 4 28 20zM${x} ${y - 58}q10-24 28-20-16 4-28 20z"/>`;
const skyline = `<svg viewBox="0 0 600 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="#bfe8ee" d="M0 0h600v600H0z"/><circle cx="120" cy="330" r="58" fill="#ffc53d"/>
<path fill="#8fd0dc" d="M0 400h600v200H0z"/><path fill="#5fb6c9" d="M0 396h600v26H0z"/>
<path fill="#8db4c4" d="M330 280h44v170h-44zM505 300h40v150h-40zM230 330h36v120h-36zM556 340h44v110h-44z"/>
<path fill="#5f8ea3" d="M395 215q24-10 48 0v240h-48z"/><path fill="#7ba6b8" d="M395 215q14-7 24-7v247h-24z"/><path fill="#6d9cb0" d="M452 240l36-14v230h-36z"/><path fill="#557f94" d="M356 258h34v196h-34z"/><path d="M395 235h48M395 255h48M395 275h48M395 295h48M395 315h48M395 335h48M356 280h34M356 300h34M356 320h34M356 340h34M452 260h36M452 280h36M452 300h36M452 320h36" stroke="#cfe6ec" stroke-width="3" opacity=".7"/>
${house(200, 385, 86, 100, '#fff8ec')}${house(296, 408, 74, 80, '#ffe1bd')}${house(480, 392, 92, 96, '#fff8ec')}${house(384, 402, 84, 84, '#ffffff')}
<path fill="#f3d9a4" d="M0 470q130-26 300 6t300-4v128H0z"/><path fill="#1ba3b8" d="M0 440q90 6 150 50T190 600H0z"/><path fill="none" stroke="#fff" stroke-width="7" opacity=".85" d="M0 446q88 6 146 50t42 104"/>
${palm(236, 520)}${palm(520, 540)}<path fill="#ff6b4a" d="M330 545a34 34 0 0 1 68 0z"/><path fill="#fff" d="M352 545a12 34 0 0 1 24 0z"/><path d="M364 511v62" stroke="#14263f" stroke-width="4"/></svg>`;
globalThis.HON_ART = { token: k => svg(token[k]), icon: k => svg(icon[k]), skyline };
})();
