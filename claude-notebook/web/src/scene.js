// Full film in the "1948 engineering notebook" style.
// One continuous sheet with 7 page areas; a fountain pen writes everything; Theseus (Shannon's 1950 maze mouse) is the comic guide.
import { W, H, camera, glow, sparkle } from './draw.js';
import { clamp, lerp, ease, E, track, noise, fbm, TAU, bump } from './engine.js';
import * as N from './notebook.js';

export const O = { P0: [0, 0], P1: [0, 1180], P2: [0, 2360], P3: [2120, 2360], P4: [2120, 3540], P5: [2120, 4720], P6: [0, 4720] };
const FOCUS = { P0: [960, 540], P1: [960, 520], P2: [960, 640], P3: [960, 520], P4: [960, 530], P5: [960, 540], P6: [960, 520] };
const SECTIONS = [['P0', 's1', 's2'], ['P1', 'b1', 'b6'], ['P2', 's3', 's5'], ['P3', 'c4', 'c8'], ['P4', 'd3', 'd5'], ['P5', 'd6', 'e2'], ['P6', 'f1', 'f3']];

const IMG = {};
export function loadImages() {
  const load = (k, src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => { IMG[k] = im; res(); }; im.onerror = rej; im.src = src; });
  return Promise.all([load('s56', 'img/shannon_1956_bell.jpg'), load('s58', 'img/shannon_1958_mit.jpg')]);
}

// ================================================================ stroke items
const meas = document.createElement('canvas').getContext('2d');
const tw = (s, size, font = N.HAND) => { meas.font = `400 ${size}px ${font}`; return meas.measureText(s).width; };
const add = (o, p) => [o[0] + p[0], o[1] + p[1]];

function T(o, str, x, y, t0, t1, opt = {}) {
  const size = opt.size || 44, w = tw(str, size, opt.font);
  const X = o[0] + x, Y = o[1] + y;
  const x0 = opt.align === 'center' ? X - w / 2 : opt.align === 'right' ? X - w : X;
  return { kind: 'text', str, x: X, y: Y, t0, t1, o: opt, w, x0, tipAt: (k) => [x0 + w * clamp(k), Y - size * 0.3] };
}
function I(o, pts, t0, t1, opt = {}) {
  const P = pts.map((p) => add(o, p));
  return {
    kind: 'ink', pts: P, t0, t1, o: opt,
    tipAt: (k) => { const n = P.length - 1, u = clamp(k) * n, i = Math.min(n - 1, Math.floor(u)), f = u - i; return [lerp(P[i][0], P[i + 1][0], f), lerp(P[i][1], P[i + 1][1], f)]; },
  };
}
/** a line of handwritten maths: strings, {sub}, {sup}, {frac:[n,d]}, {s, color}, {gap} */
function row(o, parts, x, y, size, t0, t1, opt = {}) {
  const lay = [];
  let cx = 0;
  for (const p of parts) {
    if (typeof p === 'string' || p.s !== undefined) {
      const s = typeof p === 'string' ? p : p.s, w = tw(s, size);
      lay.push({ type: 't', s, x: cx, y: 0, size, w, color: p.color }); cx += w;
    } else if (p.sub !== undefined) {
      const sz = size * 0.55, w = tw(p.sub, sz);
      lay.push({ type: 't', s: p.sub, x: cx, y: size * 0.22, size: sz, w, color: p.color }); cx += w + size * 0.08;
    } else if (p.sup !== undefined) {
      const sz = size * 0.6, w = tw(p.sup, sz);
      lay.push({ type: 't', s: p.sup, x: cx + size * 0.02, y: -size * 0.48, size: sz, w, color: p.color }); cx += w + size * 0.06;
    } else if (p.frac) {
      const sz = size * 0.66, wn = tw(p.frac[0], sz), wd = tw(p.frac[1], sz), fw = Math.max(wn, wd) + size * 0.28;
      lay.push({ type: 't', s: p.frac[0], x: cx + (fw - wn) / 2, y: -size * 0.42, size: sz, w: wn });
      lay.push({ type: 'bar', x: cx + size * 0.05, y: -size * 0.3, w: fw - size * 0.1 });
      lay.push({ type: 't', s: p.frac[1], x: cx + (fw - wd) / 2, y: size * 0.4, size: sz, w: wd });
      cx += fw + size * 0.08;
    } else if (p.gap) cx += size * p.gap;
  }
  const total = cx, x0 = opt.align === 'right' ? x - total : opt.align === 'center' ? x - total / 2 : x;
  const sumW = lay.reduce((a, l) => a + l.w, 0);
  let acc = 0;
  const items = lay.map((l, i) => {
    const a = t0 + ((t1 - t0) * acc) / sumW; acc += l.w; const b = t0 + ((t1 - t0) * acc) / sumW;
    if (l.type === 't') return T(o, l.s, x0 + l.x, y + l.y, a, b, { size: l.size, color: l.color || opt.color || N.INK });
    return I(o, N.linePts(x0 + l.x, y + l.y, x0 + l.x + l.w, y + l.y + 1, 30 + i, 0.6), a, b, { width: Math.max(2.4, size * 0.045), color: opt.color || N.INK });
  });
  return { items, x0, x1: x0 + total };
}

// ================================================================ geometry per page (page-local coords)
// P2 coin page (from the approved style sample)
const COIN = { x: 560, y: 560, r: 150 };
const NODE = { x: 1110, y: 560 };
const UP = [[1290, 540], [1380, 520], [1420, 400], [1530, 385]];
const DN = [[1290, 585], [1380, 600], [1420, 725], [1530, 740]];
// P3 cards & question tree
const CARD = { y: 760, w: 112, h: 150, x: (i) => 435 + i * 150 };
const ROOT = [960, 230], L1 = [[660, 380], [1260, 380]], L2 = [[510, 520], [810, 520], [1110, 520], [1410, 520]];
const SUITS = ['★', '♥', '♠', '♦', '♣', '☀', '☾', '✿'];
const SUITC = [N.BLUE, N.RED, N.INK, N.RED, N.INK, '#b07a1a', N.BLUE, '#a8457a'];
const CHOSEN = 2;
// P5 entropy graph
const G = { ox: 1100, oy: 830, w: 620, h: 400 };
const Hp = (p) => (p <= 0 || p >= 1 ? 0 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p));
const gpt = (p) => [G.ox + p * G.w, G.oy - Hp(p) * G.h];

let ITEMS = null, ITL = null, MARK = {};
function build(tl) {
  const at = (id, f) => tl.at(id, f), s = (id) => tl.s(id), e = (id) => tl.e(id);
  const it = [];
  const push = (...xs) => xs.forEach((x) => (Array.isArray(x) ? it.push(...x) : it.push(x)));
  const heading = (o, str, id) => push(T(o, str, 260, 150, s(id) - 0.4, s(id) + 0.5, { size: 56, color: N.BLUE }));

  // ---------------- P0 title
  let o = O.P0;
  push(T(o, 'C. E. Shannon · Bell Labs, 1956', 560, 925, at('s1', 0.05), at('s1', 0.45), { size: 34, color: N.BLUE, align: 'center' }));
  push(T(o, '一条消息', 900, 470, at('s2', 0.0), at('s2', 0.4), { size: 110 }));
  push(T(o, '有多', 900 + 4 * 110, 470, at('s2', 0.4), at('s2', 0.62), { size: 110 }));
  push(T(o, '重', 900 + 6 * 110, 470, at('s2', 0.62), at('s2', 0.78), { size: 110, color: N.RED }));
  push(T(o, '？', 900 + 7 * 110, 470, at('s2', 0.78), at('s2', 0.86), { size: 110 }));
  push(I(o, N.bezierPts([900, 512], [1150, 528], [1500, 500], [1780, 520], 11, 1.4), at('s2', 0.88), e('s2') + 0.35, { color: N.RED, width: 4.5 }));

  // ---------------- P1 two telegrams
  o = O.P1;
  heading(o, '猜个谜：两封电报', 'b1');
  // surprise meter (gauge) drawn while he sets up the riddle
  const GC = [1500, 470], GR = 190;
  const arc = (r, a0, a1, seed) => { const p = []; for (let i = 0; i <= 40; i++) { const a = lerp(a0, a1, i / 40); p.push([GC[0] + Math.cos(a) * r, GC[1] + Math.sin(a) * r]); } return N.handify(p, seed, 0.9); };
  push(I(o, arc(GR, Math.PI, TAU, 3), at('b1', 0.45), at('b1', 0.62), { width: 3.6 }));
  push(I(o, N.linePts(GC[0] - GR - 10, GC[1], GC[0] + GR + 10, GC[1], 4), at('b1', 0.62), at('b1', 0.68), { width: 3.6 }));
  push(I(o, arc(GR - 30, Math.PI * 1.72, TAU - 0.02, 5), at('b1', 0.68), at('b1', 0.74), { width: 6, color: N.RED }));
  for (let i = 0; i <= 10; i++) {
    const a = lerp(Math.PI, TAU, i / 10), r0 = i % 5 === 0 ? GR - 46 : GR - 30;
    push(I(o, N.linePts(GC[0] + Math.cos(a) * r0, GC[1] + Math.sin(a) * r0, GC[0] + Math.cos(a) * (GR - 12), GC[1] + Math.sin(a) * (GR - 12), 40 + i, 0.5), at('b1', 0.74 + i * 0.012), at('b1', 0.75 + i * 0.012), { width: 2.4 }));
  }
  push(T(o, '惊讶计', GC[0], GC[1] + 56, at('b1', 0.88), at('b1', 0.98), { size: 40, align: 'center', color: N.BLUE }));
  // sun sketch (drawn after telegram #1 is typed)
  const sunC = [940, 330];
  push(I(o, N.bezierPts([770, 412], [880, 380], [1000, 420], [1115, 396], 7), e('b2') + 0.05, at('b3', 0.05), { width: 3 }));
  push(I(o, N.ellipsePts(sunC[0], sunC[1], 48, 48, 9), at('b3', 0.05), at('b3', 0.13), { width: 3 }));
  for (let r = 0; r < 8; r++) { const a = -Math.PI + (r / 7) * Math.PI; push(I(o, N.linePts(sunC[0] + Math.cos(a) * 62, sunC[1] + Math.sin(a) * 62, sunC[0] + Math.cos(a) * 88, sunC[1] + Math.sin(a) * 88, 60 + r, 0.5), at('b3', 0.13 + r * 0.012), at('b3', 0.14 + r * 0.012), { width: 2.6 })); }
  // desert sketch (after telegram #2)
  const dT0 = at('b4', 0.86), dT1 = s('b5') + 0.1;
  const dk = (i, n) => [lerp(dT0, dT1, i / n), lerp(dT0, dT1, (i + 1) / n)];
  push(I(o, N.bezierPts([770, 700], [860, 640], [960, 690], [1115, 668], 12), ...dk(0, 6), { width: 3 }));
  push(I(o, N.bezierPts([850, 745], [930, 712], [1020, 744], [1115, 728], 13), ...dk(1, 6), { width: 3 }));
  push(I(o, N.bezierPts([1042, 690], [1048, 650], [1056, 620], [1060, 592], 14), ...dk(2, 6), { width: 3.4 }));
  push(I(o, N.bezierPts([1060, 592], [1030, 570], [1005, 578], [992, 600], 15), ...dk(3, 6), { width: 2.6 }));
  push(I(o, N.bezierPts([1060, 592], [1090, 568], [1116, 578], [1126, 600], 16), ...dk(4, 6), { width: 2.6 }));
  push(I(o, N.bezierPts([1060, 592], [1048, 560], [1066, 548], [1082, 552], 17), ...dk(5, 6), { width: 2.6 }));
  // takeaway
  push(T(o, '越意外 → 信息越多', 1500, 820, at('b6', 0.25), at('b6', 0.78), { size: 58, align: 'center', color: N.INK }));
  push(I(o, N.bezierPts([1250, 846], [1400, 858], [1600, 838], [1752, 850], 19, 1.2), at('b6', 0.8), e('b6') + 0.3, { color: N.RED, width: 4.5 }));
  MARK.gauge = { o, c: GC, r: GR, ready: at('b1', 0.74) };

  // ---------------- P2 coin (approved sample)
  o = O.P2;
  push(T(o, '实验一：抛硬币', 260, 260, s('s3') - 0.45, at('s3', 0.1), { size: 60, color: N.BLUE }));
  push(I(o, N.ellipsePts(COIN.x, COIN.y, COIN.r, COIN.r, 3), at('s3', 0.05), at('s3', 0.22), { group: 'coin', width: 4 }));
  push(I(o, N.ellipsePts(COIN.x, COIN.y, COIN.r * 0.78, COIN.r * 0.78, 5, { amp: 0.8 }), at('s3', 0.22), at('s3', 0.32), { group: 'coin', width: 2.4 }));
  push(T(o, '正', COIN.x, COIN.y + 40, at('s3', 0.32), at('s3', 0.38), { size: 120, align: 'center', group: 'coin', glyph: true }));
  push(T(o, '是正面吗？', NODE.x, NODE.y + 18, at('s4', 0.0), at('s4', 0.26), { size: 58, align: 'center' }));
  push(I(o, N.rectPts(NODE.x - 190, NODE.y - 52, 380, 100, 7), at('s4', 0.26), at('s4', 0.36), { width: 3 }));
  push(I(o, N.bezierPts(...UP, 13), at('s4', 0.36), at('s4', 0.45), { width: 3 }));
  push(I(o, N.bezierPts(...DN, 17), at('s4', 0.45), at('s4', 0.54), { width: 3 }));
  push(T(o, '是', 1370, 450, at('s4', 0.54), at('s4', 0.57), { size: 46, color: N.BLUE }));
  push(T(o, '否', 1370, 700, at('s4', 0.57), at('s4', 0.6), { size: 46, color: N.BLUE }));
  push(I(o, N.ellipsePts(1600, 385, 62, 62, 21), at('s4', 0.6), at('s4', 0.68), { width: 3 }));
  push(T(o, '正', 1600, 406, at('s4', 0.68), at('s4', 0.71), { size: 64, align: 'center' }));
  push(I(o, N.ellipsePts(1600, 740, 62, 62, 23), at('s4', 0.71), at('s4', 0.79), { width: 3 }));
  push(T(o, '反', 1600, 761, at('s4', 0.79), at('s4', 0.82), { size: 64, align: 'center' }));
  push(T(o, '一问', 760, 930, at('s5', 0.05), at('s5', 0.25), { size: 84 }));
  push(T(o, '=', 960, 930, at('s5', 0.3), at('s5', 0.36), { size: 84 }));
  push(T(o, '1 比特', 1060, 930, at('s5', 0.4), at('s5', 0.7), { size: 96, color: N.RED }));
  push(I(o, N.ellipsePts(1190, 900, 190, 82, 31, { turns: 1.1 }), at('s5', 0.72), at('s5', 0.92), { color: N.RED, width: 4 }));
  push(T(o, '(bit)', 1420, 930, at('s5', 0.92), e('s5') + 0.3, { size: 40, color: N.BLUE }));

  // ---------------- P3 eight cards
  o = O.P3;
  heading(o, '实验二：八张牌', 'c4');
  for (let i = 0; i < 8; i++) {
    const a = at('c4', 0.2 + i * 0.065), b = a + (at('c4', 0.25) - at('c4', 0.2));
    const cx = CARD.x(i);
    push(I(o, N.rectPts(cx - CARD.w / 2, CARD.y - CARD.h / 2, CARD.w, CARD.h, 70 + i, 0.9), a, b - 0.08, { width: 3, card: i }));
    push(T(o, SUITS[i], cx, CARD.y + 22, b - 0.08, b, { size: 64, align: 'center', color: SUITC[i], card: i }));
  }
  push(T(o, '最少几问？', 1480, 220, at('c5', 0.1), at('c5', 0.55), { size: 64, color: N.RED }));
  // the question tree (drawn fast, like a confident sketch)
  const tr0 = at('c5', 0.58), tr1 = s('c6') + 0.2, trees = [];
  trees.push(['c', ROOT]);
  L1.forEach((n) => trees.push(['l', ROOT, n]));
  L1.forEach((n) => trees.push(['c', n]));
  L1.forEach((n, i) => [L2[i * 2], L2[i * 2 + 1]].forEach((m) => trees.push(['l', n, m])));
  L2.forEach((n) => trees.push(['c', n]));
  L2.forEach((n, i) => [CARD.x(i * 2), CARD.x(i * 2 + 1)].forEach((cx) => trees.push(['l', n, [cx, CARD.y - CARD.h / 2 - 6]])));
  trees.forEach((tk, i) => {
    const a = lerp(tr0, tr1, i / trees.length), b = lerp(tr0, tr1, (i + 1) / trees.length);
    if (tk[0] === 'c') push(I(o, N.ellipsePts(tk[1][0], tk[1][1], 18, 18, 90 + i, { amp: 0.5 }), a, b, { width: 2.6 }));
    else { const [p, q] = [tk[1], tk[2]]; const d = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / d, uy = (q[1] - p[1]) / d; push(I(o, N.linePts(p[0] + ux * 20, p[1] + uy * 20, q[0] - ux * (tk[2][1] > 600 ? 0 : 20), q[1] - uy * (tk[2][1] > 600 ? 0 : 20), 120 + i, 0.8), a, b, { width: 2.4 })); }
  });
  // Q1 at root
  const q1 = row(o, ['① 在左边四张里？ ', { s: '是', color: N.RED }], ROOT[0] - 40, ROOT[1] + 12, 44, at('c6', 0.05), at('c6', 0.38), { align: 'right' });
  push(q1.items);
  // crosses on the right half
  for (let i = 4; i < 8; i++) {
    const cx = CARD.x(i), a = at('c6', 0.6 + (i - 4) * 0.08);
    push(I(o, N.linePts(cx - 44, CARD.y - 60, cx + 44, CARD.y + 60, 140 + i), a, a + 0.18, { color: N.RED, width: 4 }));
    push(I(o, N.linePts(cx + 44, CARD.y - 60, cx - 44, CARD.y + 60, 150 + i), a + 0.2, a + 0.38, { color: N.RED, width: 4 }));
  }
  const q2 = row(o, ['② 在左边两张里？ ', { s: '否', color: N.RED }], L1[0][0] - 36, L1[0][1] + 12, 44, at('c7', 0.02), at('c7', 0.28), { align: 'right' });
  push(q2.items);
  for (const i of [0, 1]) {
    const cx = CARD.x(i), a = at('c7', 0.34 + i * 0.06);
    push(I(o, N.linePts(cx - 44, CARD.y - 60, cx + 44, CARD.y + 60, 160 + i), a, a + 0.12, { color: N.RED, width: 4 }));
    push(I(o, N.linePts(cx + 44, CARD.y - 60, cx - 44, CARD.y + 60, 170 + i), a + 0.13, a + 0.25, { color: N.RED, width: 4 }));
  }
  const q3 = row(o, ['③ 是左边这张？ ', { s: '是', color: N.RED }], L2[1][0] + 95, L2[1][1] + 12, 44, at('c7', 0.56), at('c7', 0.8), {});
  push(q3.items);
  { const cx = CARD.x(3), a = at('c7', 0.86); push(I(o, N.linePts(cx - 44, CARD.y - 60, cx + 44, CARD.y + 60, 181), a, a + 0.14, { color: N.RED, width: 4 }), I(o, N.linePts(cx + 44, CARD.y - 60, cx - 44, CARD.y + 60, 182), a + 0.15, a + 0.29, { color: N.RED, width: 4 })); }
  push(row(o, ['8 = 2', { sup: '3', color: N.RED }], 1500, 360, 100, at('c8', 0.4), at('c8', 0.72), {}).items);
  push(T(o, '三问 → 3 比特', 1500, 455, at('c8', 0.76), e('c8') + 0.4, { size: 46, color: N.BLUE }));
  MARK.redPath = [
    { a: at('c6', 0.4), from: ROOT, to: L1[0] },
    { a: at('c7', 0.3), from: L1[0], to: L2[1] },
    { a: at('c7', 0.82), from: L2[1], to: [CARD.x(CHOSEN), CARD.y - CARD.h / 2 - 6] },
  ];
  MARK.found = at('c7', 0.9);

  // ---------------- P4 the rule: log2(1/p)
  o = O.P4;
  heading(o, '规律', 'd3');
  push(row(o, ['2 种可能，p = ', { frac: ['1', '2'] }, ' → 问 1 次'], 260, 290, 54, at('d3', 0.0), at('d3', 0.22)).items);
  push(row(o, ['8 种可能，p = ', { frac: ['1', '8'] }, ' → 问 3 次'], 260, 420, 54, at('d3', 0.22), at('d3', 0.44)).items);
  const f1 = row(o, ['问题数 = log', { sub: '2' }, { gap: 0.12 }, { frac: ['1', 'p'] }], 280, 620, 84, at('d3', 0.55), at('d3', 0.95), { color: N.INK });
  push(f1.items);
  push(I(o, N.rectPts(f1.x0 - 30, 540, f1.x1 - f1.x0 + 60, 140, 201), at('d4', 0.02), at('d4', 0.3), { color: N.RED, width: 4 }));
  push(I(o, N.handify([[(f1.x0 + f1.x1) / 2, 690], [(f1.x0 + f1.x1) / 2 + 8, 760]], 202, 0.6), at('d4', 0.32), at('d4', 0.4), { color: N.RED, width: 4 }));
  push(I(o, N.handify([[(f1.x0 + f1.x1) / 2 - 14, 742], [(f1.x0 + f1.x1) / 2 + 8, 762], [(f1.x0 + f1.x1) / 2 + 26, 740]], 203, 0.4), at('d4', 0.4), at('d4', 0.45), { color: N.RED, width: 4 }));
  push(T(o, '自信息 · 惊讶值', (f1.x0 + f1.x1) / 2 + 8, 830, at('d4', 0.48), at('d4', 0.85), { size: 56, align: 'center', color: N.RED }));
  // right column: the sun telegram revisited
  const sc = [1520, 290];
  push(I(o, N.ellipsePts(sc[0], sc[1], 46, 46, 211), at('d5', 0.0), at('d5', 0.08), { width: 3 }));
  for (let r = 0; r < 10; r++) { const a = (r / 10) * TAU; push(I(o, N.linePts(sc[0] + Math.cos(a) * 60, sc[1] + Math.sin(a) * 60, sc[0] + Math.cos(a) * 84, sc[1] + Math.sin(a) * 84, 220 + r, 0.4), at('d5', 0.08 + r * 0.008), at('d5', 0.088 + r * 0.008), { width: 2.6 })); }
  push(T(o, 'p = 1', 1640, 310, at('d5', 0.24), at('d5', 0.36), { size: 60 }));
  push(row(o, ['log', { sub: '2' }, ' 1 = 0'], 1400, 470, 60, at('d5', 0.44), at('d5', 0.66)).items);
  push(T(o, '→ 0 比特', 1400, 600, at('d5', 0.78), at('d5', 0.92), { size: 64, color: N.RED }));
  push(I(o, N.handify([[1680, 580], [1700, 604], [1744, 548]], 230, 0.5), at('d5', 0.93), e('d5') + 0.2, { color: N.RED, width: 5 }));

  // ---------------- P5 entropy
  o = O.P5;
  heading(o, '熵', 'd6');
  const hf = row(o, ['H = ', { s: 'Σ', color: N.INK }, ' p · log', { sub: '2' }, { gap: 0.12 }, { frac: ['1', 'p'] }], 260, 330, 92, at('d6', 0.1), at('d6', 0.85));
  push(hf.items);
  MARK.hf = hf;
  push(I(o, N.rectPts(hf.x0 - 30, 240, hf.x1 - hf.x0 + 60, 150, 301), at('d7', 0.0), at('d7', 0.22), { color: '#b07a1a', width: 4 }));
  push(T(o, '熵：平均每条消息的信息量', 260, 480, at('d7', 0.28), at('d7', 0.85), { size: 50, color: N.BLUE }));
  // graph
  push(I(o, N.handify([[G.ox, G.oy - G.h - 40], [G.ox, G.oy], [G.ox + G.w + 50, G.oy]], 310, 0.6), at('e1', 0.0), at('e1', 0.1), { width: 3.4 }));
  push(T(o, 'H', G.ox - 54, G.oy - G.h - 20, at('e1', 0.1), at('e1', 0.13), { size: 46 }));
  push(T(o, 'p', G.ox + G.w + 66, G.oy + 14, at('e1', 0.13), at('e1', 0.15), { size: 46 }));
  push(T(o, '0', G.ox - 30, G.oy + 46, at('e1', 0.15), at('e1', 0.16), { size: 36, color: N.BLUE }));
  push(T(o, '½', G.ox + G.w / 2 - 10, G.oy + 46, at('e1', 0.16), at('e1', 0.17), { size: 36, color: N.BLUE }));
  push(T(o, '1', G.ox + G.w - 8, G.oy + 46, at('e1', 0.17), at('e1', 0.18), { size: 36, color: N.BLUE }));
  push(T(o, '1', G.ox - 40, G.oy - G.h + 14, at('e1', 0.18), at('e1', 0.19), { size: 36, color: N.BLUE }));
  const curve = []; for (let i = 0; i <= 80; i++) curve.push(gpt(i / 80));
  push(I(o, N.handify(curve, 320, 0.7), at('e1', 0.2), at('e1', 0.36), { color: N.RED, width: 4.5 }));
  // the rigged coin (two heads)
  for (const dx of [-70, 70]) {
    push(I(o, N.ellipsePts(520 + dx, 740, 58, 58, 330 + dx), at('e1', 0.0) + (dx > 0 ? 0.35 : 0), at('e1', 0.06) + (dx > 0 ? 0.35 : 0), { width: 3 }));
  }
  push(T(o, '正', 450, 762, at('e1', 0.12), at('e1', 0.14), { size: 60, align: 'center' }));
  push(T(o, '正', 590, 762, at('e1', 0.14), at('e1', 0.16), { size: 60, align: 'center', color: N.RED }));
  push(T(o, '两面都是「正」', 520, 860, at('e1', 0.4), at('e1', 0.52), { size: 40, align: 'center', color: N.BLUE }));
  push(T(o, '熵 = 0', G.ox + G.w - 90, G.oy - 110, at('e1', 0.8), at('e1', 0.9), { size: 48, color: N.RED, align: 'right' }));
  push(T(o, '1 比特', G.ox + G.w / 2 + 110, G.oy - G.h - 6, at('e2', 0.62), at('e2', 0.78), { size: 52, color: N.RED }));
  MARK.ride = [at('e1', 0.42), at('e1', 0.52), at('e1', 0.78), s('e2') + 0.1, at('e2', 0.55)];

  // ---------------- P6 ending
  o = O.P6;
  push(T(o, '信息 ≠ 字数', 260, 300, at('f1', 0.08), at('f1', 0.32), { size: 84, color: '#6b6258' }));
  push(I(o, N.linePts(250, 276, 260 + tw('信息 ≠ 字数', 84) + 10, 268, 401, 1.4), at('f1', 0.36), at('f1', 0.44), { color: N.RED, width: 5 }));
  push(T(o, '信息 = 消除的不确定性', 260, 450, at('f1', 0.5), at('f1', 0.88), { size: 84 }));
  push(T(o, '它让我惊讶了几个比特？', 260, 610, at('f2', 0.45), at('f2', 0.95), { size: 56, color: N.BLUE }));
  MARK.f1u = [at('f1', 0.88), e('f1') + 0.4];
  return it;
}

// ================================================================ drawing helpers
function drawItem(ctx, it, k) {
  if (it.kind === 'ink') return N.ink(ctx, it.pts, k, { color: it.o.color || N.INK, width: it.o.width || 3.2, seed: it.pts.length });
  return N.handText(ctx, it.str, it.x, it.y, k, { size: it.o.size || 44, color: it.o.color || N.INK, align: it.o.align || 'left', font: it.o.font || N.HAND });
}

function penState(t) {
  let cur = null, prev = null, next = null;
  for (const it of ITEMS) {
    if (t >= it.t0 && t <= it.t1) cur = it;
    if (it.t1 <= t && (!prev || it.t1 > prev.t1)) prev = it;
    if (it.t0 > t && (!next || it.t0 < next.t0)) next = it;
  }
  if (cur) return { tip: cur.tipAt((t - cur.t0) / (cur.t1 - cur.t0)), a: 1 };
  if (prev && next && next.t0 - prev.t1 < 0.9) {
    const p = prev.tipAt(1), q = next.tipAt(0);
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 1500) {
      const f = E.inOut((t - prev.t1) / (next.t0 - prev.t1));
      return { tip: [lerp(p[0], q[0], f), lerp(p[1], q[1], f) - Math.sin(f * Math.PI) * 40], a: 1 };
    }
  }
  const away = (p, d) => [p[0] + d * 160, p[1] + d * 220];
  if (prev && t - prev.t1 < 0.5) { const d = E.in((t - prev.t1) / 0.5); return { tip: away(prev.tipAt(1), d), a: 1 - d }; }
  if (next && next.t0 - t < 0.5) { const d = E.out((next.t0 - t) / 0.5); return { tip: away(next.tipAt(0), d), a: 1 - d }; }
  return { tip: null, a: 0 };
}

/** Theseus — Shannon's 1950 maze-solving mouse: carved body, copper-wire whiskers, short cord tail, little wheels */
function theseus(ctx, x, y, ang, t, s = 1.4, { run = 0, sleep = 0, shock = 0, face = 1 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  if (face < 0) ctx.scale(-1, 1);
  ctx.rotate(face < 0 ? -ang : ang);
  ctx.scale(s, s);
  const hop = run * Math.abs(Math.sin(t * 22)) * 4;
  ctx.translate(0, -hop);
  ctx.fillStyle = 'rgba(40,30,20,0.14)'; ctx.beginPath(); ctx.ellipse(0, 24 + hop, 52, 8, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = N.INK; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-48, 8); ctx.bezierCurveTo(-74, 2 + Math.sin(t * 9) * 6, -88, 22, -106, 12 + Math.sin(t * 7) * 5); ctx.stroke();
  const body = (c) => { c.beginPath(); c.moveTo(54, 10); c.bezierCurveTo(44, -22, 0, -34, -34, -26); c.bezierCurveTo(-58, -20, -60, 18, -40, 20); c.lineTo(48, 20); c.quadraticCurveTo(60, 18, 54, 10); c.closePath(); };
  body(ctx); ctx.fillStyle = 'rgba(242,233,212,0.92)'; ctx.fill();
  N.wash(ctx, body, 'rgba(150,110,70,A)', 0.9, 4);
  N.hatch(ctx, (c) => { c.beginPath(); c.ellipse(-20, 6, 40, 14, 0, 0, TAU); }, 1, { gap: 6, width: 1.1 });
  ctx.strokeStyle = N.INK; ctx.lineWidth = 3.2; body(ctx); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(12, -26 - shock * 4, 11, 14 + shock * 3, -0.3, 0, TAU); ctx.fillStyle = '#efd9c4'; ctx.fill(); ctx.stroke();
  if (sleep > 0.5) { ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(29, -6); ctx.quadraticCurveTo(34, -2, 39, -6); ctx.stroke(); }
  else { const r = 3.6 + shock * 2.4; ctx.fillStyle = N.INK; ctx.beginPath(); ctx.arc(34, -6, r, 0, TAU); ctx.fill(); if (shock > 0.3) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(35.5, -7.5, 1.6, 0, TAU); ctx.fill(); } }
  ctx.fillStyle = N.RED; ctx.beginPath(); ctx.arc(56, 8, 4, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#b06a2c'; ctx.lineWidth = 2;
  const tw2 = Math.sin(t * 13) * 0.08 + shock * 0.3;
  for (const a of [-0.35, -0.12, 0.12]) { ctx.beginPath(); ctx.moveTo(52, 6); ctx.quadraticCurveTo(70, 6 + Math.sin(a + tw2) * 18, 86, 4 + Math.sin(a + tw2) * 30); ctx.stroke(); }
  ctx.strokeStyle = N.INK; ctx.lineWidth = 2.4;
  for (const wx of [-22, 30]) { ctx.beginPath(); ctx.arc(wx, 22, 6, 0, TAU); ctx.fillStyle = '#3b3530'; ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
function zzz(ctx, x, y, t, k = 1) {
  for (let i = 0; i < 3; i++) {
    const f = (t * 0.55 + i / 3) % 1;
    ctx.save(); ctx.globalAlpha = Math.sin(f * Math.PI) * k;
    ctx.font = `400 ${26 + f * 22}px ${N.HAND}`; ctx.fillStyle = N.BLUE;
    ctx.fillText('z', x + f * 40 + i * 4, y - f * 60);
    ctx.restore();
  }
}
const bez = (p, u) => { const v = 1 - u; return [v * v * v * p[0][0] + 3 * v * v * u * p[1][0] + 3 * v * u * u * p[2][0] + u * u * u * p[3][0], v * v * v * p[0][1] + 3 * v * v * u * p[1][1] + 3 * v * u * u * p[2][1] + u * u * u * p[3][1]]; };

function telegram(ctx, x, y, w, h, rot, lines, typed, k) {
  if (k <= 0) return;
  ctx.save();
  ctx.translate(x, y + (1 - E.out(k)) * 60); ctx.rotate(rot); ctx.globalAlpha = clamp(k * 2);
  ctx.fillStyle = 'rgba(40,25,10,0.18)'; ctx.fillRect(-w / 2 + 8, -h / 2 + 10, w, h);
  ctx.fillStyle = '#f5e7c4'; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = '#ead39c'; ctx.fillRect(-w / 2, -h / 2, w, h * 0.24);
  ctx.strokeStyle = 'rgba(120,80,40,0.4)'; ctx.lineWidth = 1.5; ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.font = `800 ${h * 0.1}px ${N.SERIF}`; ctx.fillStyle = '#7a4a22'; ctx.textAlign = 'center';
  ctx.letterSpacing = '6px'; ctx.fillText('电报 · TELEGRAM', 0, -h / 2 + h * 0.16); ctx.letterSpacing = '0px';
  ctx.strokeStyle = 'rgba(120,80,40,0.18)';
  for (let i = 0; i < 2; i++) { const yy = -h / 2 + h * (0.55 + i * 0.27); ctx.beginPath(); ctx.moveTo(-w / 2 + 20, yy + 8); ctx.lineTo(w / 2 - 20, yy + 8); ctx.stroke(); }
  const all = lines.join(''), n = Math.floor([...all].length * clamp(typed));
  let shown = n;
  ctx.font = `600 ${h * 0.17}px ${N.SERIF}`; ctx.fillStyle = '#2b211b'; ctx.textAlign = 'left';
  lines.forEach((ln, i) => {
    const ch = [...ln], m = Math.max(0, Math.min(ch.length, shown)); shown -= ch.length;
    if (m > 0) ctx.fillText(ch.slice(0, m).join(''), -w / 2 + w * 0.08, -h / 2 + h * (0.55 + i * 0.27));
  });
  ctx.restore();
  if (k > 0.9) { N.tape(ctx, x - w / 2 + 30, y - h / 2 + 6, 110, -0.6); N.tape(ctx, x + w / 2 - 30, y - h / 2 + 6, 110, 0.55); }
}
function stamp(ctx, x, y, str, color, k, rot = -0.2) {
  if (k <= 0) return;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  const sc = 1 + (1 - E.out(clamp(k))) * 1.4; ctx.scale(sc, sc);
  ctx.globalAlpha = clamp(k * 3) * 0.85;
  ctx.globalCompositeOperation = 'multiply';
  ctx.strokeStyle = color; ctx.lineWidth = 5;
  ctx.font = `900 46px ${N.SERIF}`; const w = ctx.measureText(str).width + 50;
  ctx.beginPath(); ctx.roundRect(-w / 2, -38, w, 76, 10); ctx.stroke();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, 0, 2);
  ctx.restore();
}

// ================================================================ camera
function sections(tl) { return SECTIONS.map(([p, a, b]) => ({ p, s: tl.s(a), e: tl.e(b) })); }
function camAt(t, tl) {
  const sec = sections(tl);
  const fo = (p) => add(O[p], FOCUS[p]);
  let pos = fo(sec[0].p), dip = 0;
  for (let i = 0; i < sec.length; i++) {
    pos = fo(sec[i].p);
    const nx = sec[i + 1];
    if (!nx) break;
    const a = sec[i].e + 0.25, b = nx.s - 0.5;
    if (t < a) break;
    if (t < b) { const k = (t - a) / (b - a); const q = fo(nx.p); pos = [lerp(pos[0], q[0], E.quintInOut(k)), lerp(pos[1], q[1], E.quintInOut(k))]; dip = Math.sin(k * Math.PI); break; }
  }
  return { x: pos[0] + fbm(t * 0.22, 6) * 5, y: pos[1] + fbm(t * 0.25, 3) * 4, z: 1.0 - 0.07 * dip + 0.012 * Math.sin(t * 0.21) };
}

// ================================================================ main draw
export function drawSample(ctx, t, tl) {
  if (!ITEMS || ITL !== tl) { MARK = {}; ITEMS = build(tl); ITL = tl; }
  const at = (id, f) => tl.at(id, f), s = (id) => tl.s(id), e = (id) => tl.e(id);
  const cam = camAt(t, tl);
  ctx.save();
  camera(ctx, cam.x, cam.y, cam.z);
  const near = (p) => Math.abs(O[p][0] + 960 - cam.x) < 2300 && Math.abs(O[p][1] + 540 - cam.y) < 1500;
  for (const p of Object.keys(O)) if (near(p)) { ctx.save(); ctx.translate(...O[p]); N.paper(ctx, { margin: O[p][0] === 0 }); ctx.restore(); }

  if (near('P0')) pageTitle(ctx, t, tl);
  if (near('P1')) pageTelegrams(ctx, t, tl);
  const coinCtx = near('P2') ? pageCoinUnder(ctx, t, tl) : null;
  if (near('P3')) pageCardsUnder(ctx, t, tl);
  if (near('P5')) pageEntropyUnder(ctx, t, tl);
  if (near('P6')) pageEndUnder(ctx, t, tl);

  // strokes
  for (const it of ITEMS) {
    const k = clamp((t - it.t0) / (it.t1 - it.t0));
    if (k <= 0) continue;
    if (it.o.group === 'coin' && coinCtx && coinCtx.done) {
      ctx.save();
      ctx.translate(coinCtx.cx, coinCtx.cy - coinCtx.hop); ctx.scale(1, Math.max(0.04, Math.abs(coinCtx.sy)) + coinCtx.settle); ctx.translate(-coinCtx.cx, -coinCtx.cy);
      if (it.o.glyph) { if (Math.abs(coinCtx.sy) > 0.2) N.handText(ctx, coinCtx.sy >= 0 ? '正' : '反', it.x, it.y, 1, { size: 120, color: N.INK, align: 'center' }); }
      else drawItem(ctx, it, 1);
      ctx.restore();
    } else drawItem(ctx, it, k);
  }

  if (near('P1')) pageTelegramsOver(ctx, t, tl);
  if (near('P2')) pageCoinOver(ctx, t, tl);
  if (near('P3')) pageCardsOver(ctx, t, tl);
  if (near('P4')) pageRuleOver(ctx, t, tl);
  if (near('P5')) pageEntropyOver(ctx, t, tl);
  if (near('P6')) pageEndOver(ctx, t, tl);

  const pen = penState(t);
  N.drawPen(ctx, pen.tip, t, pen.a);
  ctx.restore();

  const fin = 1 - ease(0, 0.9, t);
  if (fin > 0) { ctx.fillStyle = `rgba(10,8,6,${fin})`; ctx.fillRect(0, 0, W, H); }
  endCard(ctx, t, tl);
}

// ---------------------------------------------------------------- P0
function pageTitle(ctx, t, tl) {
  const s1 = tl.s('s1'), s2e = tl.e('s2');
  const pk = ease(s1 - 1.2, s1 - 0.2, t, E.quintOut);
  if (pk > 0) {
    const py = lerp(720, 520, pk);
    N.photoPrint(ctx, IMG.s56, 560, py, 500, 640, t, { rot: -0.035, zoom: lerp(1.02, 1.12, clamp((t - s1) / 10)), focus: [0.5, 0.32], k: pk });
    if (pk > 0.6) { N.tape(ctx, 400, py - 330, 150, -0.5); N.tape(ctx, 730, py - 340, 140, 0.45); }
  }
  const balK = ease(tl.at('s2', 0.86), s2e + 0.5, t);
  if (balK > 0) drawBalanceSketch(ctx, 1500, 780, balK, t);
}
function drawBalanceSketch(ctx, x, y, k, t) {
  const tilt = 0.18 * Math.min(1, k * 1.5) + Math.sin(t * 1.6) * 0.02;
  ctx.save(); ctx.translate(x, y);
  const seg = (pts, a, b, w = 2.6) => N.ink(ctx, pts, clamp((k - a) / (b - a)), { width: w, seed: 3 });
  seg(N.linePts(0, 0, 0, -170, 1), 0, 0.2);
  seg(N.linePts(-60, 0, 60, 0, 2), 0.15, 0.3);
  ctx.save(); ctx.translate(0, -170); ctx.rotate(tilt);
  seg(N.linePts(-150, 0, 150, 0, 3), 0.3, 0.45);
  for (const sx of [-1, 1]) {
    ctx.save(); ctx.translate(sx * 140, 0); ctx.rotate(-tilt);
    seg(N.linePts(0, 0, -40, 80, 4), 0.45, 0.55, 1.8); seg(N.linePts(0, 0, 40, 80, 5), 0.45, 0.55, 1.8);
    seg(N.bezierPts([-55, 80], [-30, 100], [30, 100], [55, 80], 6), 0.55, 0.65, 2.4);
    ctx.restore();
  }
  ctx.save(); ctx.translate(-140, 0); ctx.rotate(-tilt);
  seg(N.rectPts(-34, 46, 68, 40, 7, 0.8), 0.65, 0.85, 2.2); seg(N.handify([[-34, 46], [0, 70], [34, 46]], 8, 0.6), 0.85, 0.95, 2.2);
  ctx.restore();
  ctx.save(); ctx.translate(140, 0); ctx.rotate(-tilt);
  N.handText(ctx, '?', -14, 76, clamp((k - 0.85) / 0.15), { size: 64, color: N.RED });
  ctx.restore(); ctx.restore(); ctx.restore();
}

// ---------------------------------------------------------------- P1
function gaugeValue(t, tl) {
  const snow = tl.s('b5') - 0.05;
  const sunPeek = bump(tl.at('b3', 0.2), tl.at('b3', 0.5), t, 0.2) * 0.03;
  if (t < snow) return 0.03 + sunPeek + fbm(t * 0.8, 3) * 0.008;
  const u = t - snow;
  return 0.03 + 0.86 * (1 - Math.exp(-u * 5) * Math.cos(u * 14));
}
function pageTelegrams(ctx, t, tl) {
  const o = O.P1, at = (id, f) => tl.at(id, f);
  ctx.save(); ctx.translate(...o);
  // telegram slips
  telegram(ctx, 480, 320, 520, 230, -0.03, ['明天，太阳', '从东边升起。'], ease(at('b2', 0.3), tl.e('b2') - 0.1, t, E.lin), ease(at('b1', 0.2), at('b1', 0.4), t));
  telegram(ctx, 480, 650, 520, 230, 0.025, ['明天，撒哈拉', '沙漠要下雪。'], ease(at('b4', 0.3), tl.e('b4') - 0.12, t, E.lin), ease(at('b1', 0.28), at('b1', 0.48), t));
  // sun wash
  const sw = ease(at('b3', 0.13), at('b3', 0.3), t);
  N.wash(ctx, (c) => { c.beginPath(); c.arc(940, 330, 46, 0, TAU); }, N.WASH.gold, sw, 3);
  // desert wash + snow
  const dw = ease(tl.s('b5') + 0.1, tl.s('b5') + 0.4, t);
  N.wash(ctx, (c) => { c.beginPath(); c.moveTo(770, 700); c.bezierCurveTo(860, 640, 960, 690, 1115, 668); c.lineTo(1115, 760); c.lineTo(770, 760); c.closePath(); }, N.WASH.gold, dw * 0.8, 6);
  const snowK = ease(tl.s('b5') - 0.1, tl.s('b5') + 0.6, t);
  if (snowK > 0) {
    ctx.save(); ctx.beginPath(); ctx.rect(760, 520, 380, 250); ctx.clip();
    ctx.strokeStyle = N.BLUE; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      if (i / 26 > snowK) continue;
      const sx = 770 + ((i * 137.5) % 360), v = 40 + (i % 5) * 12;
      const sy = 520 + ((t * v + i * 53) % 250), r = 5 + (i % 3) * 2, sway = Math.sin(t * 1.5 + i) * 8;
      for (let a = 0; a < 3; a++) { const an = (a / 3) * Math.PI + t * 0.5; ctx.beginPath(); ctx.moveTo(sx + sway - Math.cos(an) * r, sy - Math.sin(an) * r); ctx.lineTo(sx + sway + Math.cos(an) * r, sy + Math.sin(an) * r); ctx.stroke(); }
    }
    ctx.restore();
  }
  ctx.restore();
}
function pageTelegramsOver(ctx, t, tl) {
  const o = O.P1, at = (id, f) => tl.at(id, f), g = MARK.gauge;
  ctx.save(); ctx.translate(...o);
  // gauge needle
  if (t > g.ready) {
    const k = ease(g.ready, g.ready + 0.4, t);
    const v = gaugeValue(t, tl), a = lerp(Math.PI, TAU, clamp(v, 0, 1.05));
    ctx.save(); ctx.globalAlpha = k;
    ctx.strokeStyle = N.RED; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(g.c[0], g.c[1]); ctx.lineTo(g.c[0] + Math.cos(a) * (g.r - 40), g.c[1] + Math.sin(a) * (g.r - 40)); ctx.stroke();
    ctx.fillStyle = N.INK; ctx.beginPath(); ctx.arc(g.c[0], g.c[1], 11, 0, TAU); ctx.fill();
    ctx.restore();
    if (v > 0.7) { const gk = ease(tl.s('b5'), tl.s('b5') + 0.3, t) * (1 - ease(tl.e('b6'), tl.e('b6') + 0.5, t)); glow(ctx, g.c[0] + 120, g.c[1] - 130, 160, 'rgba(255,150,90,A)', 0.25 * gk); }
  }
  // stamps
  stamp(ctx, 640, 360, '意料之中', '#4f6f8f', ease(at('b3', 0.72), at('b3', 0.82), t), -0.18);
  stamp(ctx, 640, 690, '大吃一惊！', N.RED, ease(at('b5', 0.75), at('b5', 0.85), t), -0.16);
  // Theseus: under the gauge; yawns at the sun, jumps at the snow
  const mIn = ease(tl.s('b1') + 0.6, tl.s('b1') + 1.6, t, E.out);
  if (mIn > 0) {
    const snow = tl.s('b5') - 0.05;
    const sleeping = t > at('b3', 0.38) && t < tl.e('b3') + 0.3 ? 1 : 0;
    const jumpU = clamp((t - snow) / 0.55);
    const jump = t > snow && jumpU < 1 ? Math.sin(jumpU * Math.PI) * 90 : 0;
    const shock = t > snow ? 1 - ease(snow + 1.6, snow + 2.6, t) : 0;
    const x = lerp(2000, 1500, mIn), y = 715 - jump;
    theseus(ctx, x, y, 0, t, 1.4, { run: mIn < 1 ? 1 : 0, sleep: sleeping, shock, face: -1 });
    if (sleeping) zzz(ctx, x + 70, y - 40, t, ease(at('b3', 0.38), at('b3', 0.5), t));
    if (shock > 0) { ctx.save(); ctx.globalAlpha = shock; N.handText(ctx, '!', x + 90, y - 30, 1, { size: 90, color: N.RED }); ctx.restore(); }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- P2
function pageCoinUnder(ctx, t, tl) {
  const o = O.P2, reveal = tl.at('s4', 0.86), spin0 = tl.at('s3', 0.42);
  let spin = 0;
  if (t > spin0) { const k = clamp((t - spin0) / (reveal - spin0)); spin = k * k * (3 - 2 * k) * TAU * 6; }
  const sy = Math.cos(spin), hop = t > spin0 && t < reveal ? Math.sin(clamp((t - spin0) / (reveal - spin0)) * Math.PI) * 120 : 0;
  const settle = t > reveal ? Math.exp(-(t - reveal) * 5) * Math.sin((t - reveal) * 30) * 0.12 : 0;
  const cx = o[0] + COIN.x, cy = o[1] + COIN.y;
  if (t > tl.at('s3', 0.2)) {
    const wk = ease(tl.at('s3', 0.2), tl.at('s3', 0.5), t);
    ctx.save();
    ctx.fillStyle = `rgba(60,40,20,${0.12 * wk})`; ctx.beginPath(); ctx.ellipse(cx, cy + COIN.r + 26, COIN.r * (1 - hop / 600), 16, 0, 0, TAU); ctx.fill();
    ctx.translate(cx, cy - hop); ctx.scale(1, Math.max(0.04, Math.abs(sy)) + settle); ctx.translate(-cx, -cy);
    N.wash(ctx, (c) => { c.beginPath(); c.arc(cx, cy, COIN.r - 3, 0, TAU); }, N.WASH.gold, wk, 2);
    ctx.restore();
  }
  return { done: t > tl.at('s3', 0.38), cx, cy, hop, sy, settle };
}
function pageCoinOver(ctx, t, tl) {
  const o = O.P2, reveal = tl.at('s4', 0.86), spin0 = tl.at('s3', 0.42), s4 = tl.s('s4');
  ctx.save(); ctx.translate(...o);
  const qk = bump(spin0 + 0.1, reveal + 0.1, t, 0.3);
  if (qk > 0) {
    N.handText(ctx, '?', COIN.x + 230, COIN.y - 140 + Math.sin(t * 3) * 6, qk, { size: 120, color: N.RED });
    N.handText(ctx, '?', COIN.x - 290, COIN.y - 60 + Math.sin(t * 3 + 1) * 6, qk, { size: 84, color: N.RED, rotate: -0.2 });
  }
  const ak = ease(reveal, reveal + 0.45, t);
  if (ak > 0) {
    N.ink(ctx, N.bezierPts(...UP.map((p) => [p[0], p[1] - 2]), 41), ak, { color: N.RED, width: 5.5 });
    ctx.save(); ctx.globalAlpha = 0.55 * ak; ctx.fillStyle = N.PAPER; ctx.beginPath(); ctx.arc(1600, 740, 70, 0, TAU); ctx.fill(); ctx.restore();
    N.wash(ctx, (c) => { c.beginPath(); c.arc(1600, 385, 58, 0, TAU); }, N.WASH.gold, ak, 8);
    N.handText(ctx, '✓', 1690, 360, ak, { size: 64, color: N.RED });
  }
  const mIn = ease(s4 - 0.6, tl.at('s4', 0.2), t, E.out);
  if (mIn > 0) {
    const WAIT = [1480, 575], GOAL = [1600, 538];
    let mx, my, ang = 0, run = 0, face = -1;
    if (t < reveal) { mx = lerp(2100, WAIT[0], mIn); my = WAIT[1] + (mIn >= 1 ? Math.sin(t * 2) * 1.5 : 0); run = mIn < 1 ? 1 : 0; }
    else { const u = E.inOut(clamp((t - reveal - 0.15) / 0.6)); mx = lerp(WAIT[0], GOAL[0], u); my = lerp(WAIT[1], GOAL[1], u) - Math.sin(u * Math.PI) * 14; face = 1; ang = u < 1 ? -0.2 : 0; run = u < 1 && t > reveal + 0.15 ? 1 : 0; }
    theseus(ctx, mx, my, ang, t, 1.4, { run, face });
    const sp = bump(reveal + 0.9, reveal + 1.8, t, 0.25); if (sp > 0) sparkle(ctx, UP[3][0] + 40, UP[3][1] + 20, 18 * sp, '#f3c64a', t * 2);
  }
  const bk = ease(tl.at('s5', 0.7), tl.at('s5', 0.95), t);
  if (bk > 0) { N.wash(ctx, (c) => { c.beginPath(); c.ellipse(1190, 900, 180, 74, 0, 0, TAU); }, N.WASH.gold, bk, 12); glow(ctx, 1190, 900, 260, 'rgba(255,215,120,A)', 0.12 * bk); }
  ctx.restore();
}

// ---------------------------------------------------------------- P3
function pageCardsUnder(ctx, t, tl) {
  const o = O.P3;
  ctx.save(); ctx.translate(...o);
  // pale wash on each card once drawn; gold on the chosen card when found
  for (let i = 0; i < 8; i++) {
    const a = tl.at('c4', 0.2 + i * 0.065) + 0.15;
    const k = ease(a, a + 0.3, t);
    const cx = CARD.x(i);
    N.wash(ctx, (c) => { c.beginPath(); c.rect(cx - CARD.w / 2 + 3, CARD.y - CARD.h / 2 + 3, CARD.w - 6, CARD.h - 6); }, i === CHOSEN ? N.WASH.gold : 'rgba(255,250,236,A)', i === CHOSEN ? ease(MARK.found, MARK.found + 0.4, t) : k * 0.8, 50 + i);
  }
  ctx.restore();
}
function treePos(t) {
  // Theseus: enters at c5, waits beside the root, then runs the red path as each answer lands
  const path = [[ROOT[0] + 70, ROOT[1] - 34]];
  for (const r of MARK.redPath) path.push([r.to[0], r.to[1] - 34]);
  let p = path[0], ang = 0, run = 0, face = 1;
  for (let i = 0; i < MARK.redPath.length; i++) {
    const r = MARK.redPath[i], a = r.a + 0.15, b = a + 0.7;
    if (t < a) break;
    const from = i === 0 ? path[0] : path[i], to = path[i + 1];
    const u = E.inOut(clamp((t - a) / (b - a)));
    p = [lerp(from[0], to[0], u), lerp(from[1], to[1], u)];
    face = to[0] < from[0] ? -1 : 1;
    ang = u < 1 ? Math.atan2(to[1] - from[1], Math.abs(to[0] - from[0])) * 0.6 : 0;
    run = u > 0 && u < 1 ? 1 : 0;
  }
  return { p, ang, run, face };
}
function pageCardsOver(ctx, t, tl) {
  const o = O.P3;
  ctx.save(); ctx.translate(...o);
  for (const r of MARK.redPath) {
    const k = ease(r.a, r.a + 0.35, t);
    if (k > 0) N.ink(ctx, N.linePts(r.from[0], r.from[1], r.to[0], r.to[1], 500 + r.from[0], 0.8), k, { color: N.RED, width: 6 });
  }
  const fk = bump(MARK.found, MARK.found + 1.6, t, 0.3);
  if (fk > 0) { sparkle(ctx, CARD.x(CHOSEN) + 70, CARD.y - 70, 22 * fk, '#f3c64a', t * 2); sparkle(ctx, CARD.x(CHOSEN) - 66, CARD.y + 50, 14 * fk, '#f3c64a', -t * 2); }
  const mIn = ease(tl.s('c5') - 0.2, tl.s('c5') + 0.8, t, E.out);
  if (mIn > 0) {
    const tp = treePos(t);
    let x = tp.p[0], y = tp.p[1];
    if (mIn < 1) { x = lerp(1950, x, mIn); }
    theseus(ctx, x, y, tp.ang, t, 1.2, { run: mIn < 1 ? 1 : tp.run, face: mIn < 1 ? -1 : tp.face });
  }
  ctx.restore();
}

// ---------------------------------------------------------------- P4
function pageRuleOver(ctx, t, tl) {
  const o = O.P4;
  ctx.save(); ctx.translate(...o);
  const sw = ease(tl.at('d5', 0.08), tl.at('d5', 0.2), t);
  N.wash(ctx, (c) => { c.beginPath(); c.arc(1520, 290, 44, 0, TAU); }, N.WASH.gold, sw, 9);
  // Theseus falls asleep next to the "0 bit" sun: nothing new to learn
  const mIn = ease(tl.s('d5') + 0.2, tl.s('d5') + 1.2, t, E.out);
  if (mIn > 0) {
    const sleeping = t > tl.at('d5', 0.8) ? 1 : 0;
    const x = lerp(2000, 1640, mIn), y = 770;
    theseus(ctx, x, y, 0, t, 1.3, { run: mIn < 1 ? 1 : 0, sleep: sleeping, face: -1 });
    if (sleeping) zzz(ctx, x + 30, y - 60, t, ease(tl.at('d5', 0.8), tl.at('d5', 0.9), t));
  }
  ctx.restore();
}

// ---------------------------------------------------------------- P5
function pageEntropyUnder(ctx, t, tl) {
  const o = O.P5, hf = MARK.hf;
  ctx.save(); ctx.translate(...o);
  const k = ease(tl.s('d7'), tl.at('d7', 0.3), t);
  if (k > 0 && hf) N.wash(ctx, (c) => { c.beginPath(); c.rect(hf.x0 - 24, 248, hf.x1 - hf.x0 + 48, 134); }, N.WASH.gold, k * 0.7, 21);
  ctx.restore();
}
function pageEntropyOver(ctx, t, tl) {
  const o = O.P5, [appear, settle, toZero, back, peak] = MARK.ride;
  ctx.save(); ctx.translate(...o);
  const mk = ease(appear, settle, t, E.backOut);
  if (mk > 0) {
    // Theseus rides the curve like a little roller coaster
    const p = track([[settle, 0.5], [toZero - 0.9, 0.5], [toZero, 0.985, E.inOut], [back, 0.985], [peak, 0.5, E.inOut]], t);
    const q = Math.min(0.999, p + 0.01), P = gpt(p), Q = gpt(q);
    const ang = clamp(Math.atan2(Q[1] - P[1], Q[0] - P[0]), -0.55, 0.55);
    const nx = Math.sin(ang), ny = -Math.cos(ang);
    const moving = (t > toZero - 0.9 && t < toZero) || (t > back && t < peak);
    ctx.save(); ctx.globalAlpha = clamp(mk);
    const face = t > back && t < peak + 0.3 ? -1 : 1;
    theseus(ctx, P[0] + nx * 32 * 1.1, P[1] + ny * 32 * 1.1, face < 0 ? ang : ang, t, 1.1 * (0.6 + 0.4 * mk), { run: moving ? 1 : 0, face });
    ctx.restore();
    // readout
    ctx.save(); ctx.globalAlpha = clamp(mk);
    ctx.font = `400 40px ${N.HAND}`; ctx.fillStyle = N.BLUE; ctx.textAlign = 'left';
    ctx.fillText(`p = ${p > 0.98 ? '1' : p.toFixed(2)}`, 260, 575);
    ctx.fillStyle = N.RED; ctx.fillText(`H = ${Hp(p > 0.98 ? 1 : p).toFixed(2)} 比特`, 260, 628);
    ctx.restore();
    const pk = bump(peak, peak + 2.2, t, 0.3);
    if (pk > 0) { const [mx, my] = gpt(0.5); glow(ctx, mx, my, 200, 'rgba(255,215,120,A)', 0.3 * pk); sparkle(ctx, mx - 120, my - 30, 18 * pk, '#f3c64a', t * 2); sparkle(ctx, mx + 130, my + 10, 14 * pk, '#f3c64a', -t * 2); }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- P6
function pageEndUnder(ctx, t, tl) {
  const o = O.P6;
  ctx.save(); ctx.translate(...o);
  const pk = ease(tl.s('f1') - 1.4, tl.s('f1') - 0.6, t, E.quintOut);
  if (pk > 0) {
    const py = lerp(680, 480, pk);
    N.photoPrint(ctx, IMG.s58, 1440, py, 500, 616, t, { rot: 0.03, zoom: lerp(1.02, 1.1, clamp((t - tl.s('f1')) / 14)), focus: [0.5, 0.3], k: pk, caption: 'MIT, 1958' });
    if (pk > 0.6) { N.tape(ctx, 1290, py - 320, 140, -0.45); N.tape(ctx, 1600, py - 312, 140, 0.5); }
  }
  const [u0, u1] = MARK.f1u;
  const uk = ease(u0, u1, t);
  if (uk > 0) N.wash(ctx, (c) => { c.beginPath(); c.rect(250, 470, (tw('信息 = 消除的不确定性', 84) + 20) * uk, 22); }, N.WASH.gold, 1, 31);
  ctx.restore();
}
function pageEndOver(ctx, t, tl) {
  const o = O.P6, f3 = tl.s('f3');
  ctx.save(); ctx.translate(...o);
  // juggling finale: three ink balls in a cascade; Theseus watches, head following
  const jk = ease(f3 - 0.2, f3 + 0.6, t);
  if (jk > 0) {
    const cx = 640, base = 890, T = 0.34, cols = [N.WASH.red, N.WASH.gold, N.WASH.blue];
    const lt = t - f3;
    for (let i = 0; i < 3; i++) {
      const u = (((lt / T + (i * 4) / 3) % 4) + 4) % 4;
      let x, y;
      if (u < 1.6) { const f = u / 1.6; x = lerp(cx - 40, cx + 110, f); y = base - Math.sin(f * Math.PI) * 190; }
      else if (u < 2) { const f = (u - 1.6) / 0.4; x = lerp(cx + 110, cx + 40, f); y = base + Math.sin(f * Math.PI) * 14; }
      else if (u < 3.6) { const f = (u - 2) / 1.6; x = lerp(cx + 40, cx - 110, f); y = base - Math.sin(f * Math.PI) * 190; }
      else { const f = (u - 3.6) / 0.4; x = lerp(cx - 110, cx - 40, f); y = base + Math.sin(f * Math.PI) * 14; }
      ctx.save(); ctx.globalAlpha = jk;
      N.wash(ctx, (c) => { c.beginPath(); c.arc(x, y, 24, 0, TAU); }, cols[i], 1, 60 + i);
      ctx.strokeStyle = N.INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 24, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    const look = Math.sin(lt / T * Math.PI) * 0.15;
    theseus(ctx, 930, 900, look - 0.1, t, 1.3, { face: -1 });
  }
  ctx.restore();
}

function endCard(ctx, t, tl) {
  const t0 = tl.e('f3') + 1.6;
  const k = ease(t0, t0 + 1.0, t);
  if (k <= 0) return;
  ctx.save();
  ctx.fillStyle = `rgba(22,18,16,${k})`; ctx.fillRect(0, 0, W, H);
  const a = (d) => ease(t0 + 0.6 + d, t0 + 1.4 + d, t);
  ctx.textAlign = 'center';
  ctx.globalAlpha = a(0); ctx.font = `900 88px ${N.SERIF}`; ctx.fillStyle = '#f2e9d4'; ctx.fillText('一条消息有多重？', W / 2, 380);
  ctx.globalAlpha = a(0.2); ctx.font = `400 46px ${N.HAND}`; ctx.fillStyle = '#e0b45a'; ctx.fillText('香农教授的信息课 · 笔记本手绘版', W / 2, 460);
  ctx.globalAlpha = a(0.5); ctx.font = `400 28px ${N.HAND}`; ctx.fillStyle = '#bfb29a';
  ctx.fillText('照片：C. E. Shannon，贝尔实验室，约 1956（公有领域）；MIT，1958（公有领域，MIT Museum 藏）', W / 2, 640);
  ctx.fillText('Theseus 造型参考：MIT Museum 展品照片（Nickknack00，CC BY 4.0）', W / 2, 690);
  ctx.fillText('纯代码动画 · 配音由本地 Qwen3-TTS 合成', W / 2, 740);
  ctx.restore();
}

// ================================================================ cue export for the sound mix
export function cueData(tl) {
  if (!ITEMS || ITL !== tl) { MARK = {}; ITEMS = build(tl); ITL = tl; }
  const at = (id, f) => tl.at(id, f), s = (id) => tl.s(id), e = (id) => tl.e(id);
  const ev = [];
  const E2 = (t, type, gain = 0.5, extra = {}) => ev.push({ t, type, gain, ...extra });
  const sec = sections(tl);
  for (let i = 0; i + 1 < sec.length; i++) { const a = sec[i].e + 0.25, b = sec[i + 1].s - 0.5; E2(a, 'whoosh', 0.3, { dur: b - a }); E2(a + 0.1, 'paper', 0.35); }
  E2(s('s1') - 1.2, 'paper', 0.5); E2(s('s1') - 0.5, 'paper', 0.3);
  // P1
  E2(at('b1', 0.2), 'paper', 0.45); E2(at('b1', 0.28), 'paper', 0.4);
  const typing = (t0, t1, n) => { for (let i = 0; i < n; i++) E2(t0 + ((t1 - t0) * (i + 0.5)) / n, 'type', 0.45, { pitch: 0.9 + ((i * 7) % 5) * 0.05 }); E2(t1 + 0.05, 'typebell', 0.3); };
  typing(at('b2', 0.3), e('b2') - 0.1, 11); typing(at('b4', 0.3), e('b4') - 0.12, 12);
  E2(at('b3', 0.72), 'stamp', 0.6); E2(at('b5', 0.75), 'stamp', 0.7);
  E2(at('b3', 0.38), 'zwip', 0.2, { down: true });
  E2(s('b5') - 0.1, 'wind', 0.3, { dur: e('b6') - s('b5') });
  E2(s('b5') - 0.05, 'boing', 0.5); E2(s('b5'), 'pop', 0.4);
  // P2
  const reveal = at('s4', 0.86), spin0 = at('s3', 0.42);
  E2(spin0, 'coin', 0.45); E2(spin0 + 0.05, 'whirr', 0.3, { dur: reveal - spin0 });
  E2(reveal, 'clink', 0.55); E2(reveal + 0.2, 'clink', 0.25); E2(reveal + 0.1, 'spinout', 0.3, { dur: 0.5 });
  E2(s('s4') - 0.6, 'whirr', 0.12, { dur: 0.9 }); E2(reveal + 0.15, 'whirr', 0.15, { dur: 0.6 });
  E2(reveal + 0.95, 'ding', 0.35, { semi: 7 }); E2(at('s5', 0.72), 'sparkle', 0.4);
  // P3
  E2(s('c5') - 0.2, 'whirr', 0.12, { dur: 1.0 });
  MARK.redPath.forEach((r, i) => { E2(r.a - 0.05, i === 1 ? 'bonk' : 'ding', 0.4, { semi: i * 2 }); E2(r.a + 0.15, 'whirr', 0.15, { dur: 0.7 }); });
  E2(MARK.found, 'sparkle', 0.45); E2(at('c8', 0.72), 'pop', 0.4);
  // P4
  E2(at('d4', 0.02), 'swish', 0.3); E2(at('d5', 0.93), 'ding', 0.3, { semi: 4 }); E2(s('d5') + 0.2, 'whirr', 0.12, { dur: 1.0 }); E2(at('d5', 0.8), 'zwip', 0.18, { down: true });
  // P5
  E2(s('d7') + 0.05, 'sparkle', 0.4);
  const [ap, , toZero, back, peak] = MARK.ride;
  E2(ap, 'pop', 0.35); E2(toZero - 0.9, 'zwip', 0.3, { down: true }); E2(back, 'zwip', 0.3); E2(peak, 'sparkle', 0.45);
  // P6
  E2(s('f1') - 1.4, 'paper', 0.45); E2(at('f1', 0.36), 'swish', 0.35);
  const f3 = s('f3');
  for (let n = 0; f3 + n * 0.34 < e('f3') + 1.8; n++) E2(f3 + n * 0.34, 'pat', 0.28, { pitch: 1 + (n % 3) * 0.06 });
  const strokes = ITEMS.map((i) => ({ t0: i.t0, t1: i.t1, kind: i.kind }));
  return { strokes, events: ev.sort((a, b) => a.t - b.t), sections: sec, endCard: e('f3') + 1.6 };
}
