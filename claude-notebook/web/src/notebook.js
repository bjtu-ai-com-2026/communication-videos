// "1948 engineering notebook" visual language:
// cream graph paper, fountain-pen ink drawn stroke by stroke, watercolour washes, handwritten notes.
import { W, H, makeCanvas } from './draw.js';
import { clamp, lerp, rng, TAU, noise, E } from './engine.js';

export const INK = '#24263a';
export const BLUE = '#1f4f86';
export const RED = '#b5392b';
export const PAPER = '#f2e9d4';
export const WASH = { gold: 'rgba(222,168,62,A)', red: 'rgba(196,72,52,A)', blue: 'rgba(70,120,170,A)', green: 'rgba(96,140,96,A)', grey: 'rgba(90,90,100,A)' };
export const HAND = '"Kai", "KaiTi", serif';
export const SERIF = '"NotoSerifSC", serif';

// ---------------------------------------------------------------- paper
let paperCache = null;
export function paper(ctx, { margin = true } = {}) {
  if (!paperCache) {
    const c = makeCanvas(W + 400, H + 400), g = c.getContext('2d'), r = rng(4);
    const PW = c.width, PH = c.height;
    g.fillStyle = PAPER; g.fillRect(0, 0, PW, PH);
    // large-scale tone variation
    for (let i = 0; i < 40; i++) {
      const x = r() * PW, y = r() * PH, rad = 200 + r() * 500;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const warm = r() < 0.5;
      gr.addColorStop(0, warm ? 'rgba(214,180,120,0.10)' : 'rgba(255,252,240,0.12)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // fibres
    g.lineWidth = 1;
    for (let i = 0; i < 2500; i++) {
      const x = r() * PW, y = r() * PH, a = r() * TAU, l = 4 + r() * 14;
      g.strokeStyle = r() < 0.5 ? 'rgba(120,90,50,0.07)' : 'rgba(255,255,255,0.10)';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    // engineering grid: fine every 24px, bold every 120px
    for (let x = 0; x < PW; x += 24) {
      g.strokeStyle = x % 120 === 0 ? 'rgba(70,130,150,0.26)' : 'rgba(70,130,150,0.11)';
      g.lineWidth = x % 120 === 0 ? 1.4 : 1;
      g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, PH); g.stroke();
    }
    for (let y = 0; y < PH; y += 24) {
      g.strokeStyle = y % 120 === 0 ? 'rgba(70,130,150,0.26)' : 'rgba(70,130,150,0.11)';
      g.lineWidth = y % 120 === 0 ? 1.4 : 1;
      g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(PW, y + 0.5); g.stroke();
    }
    // coffee ring (subtle)
    g.strokeStyle = 'rgba(140,96,50,0.10)'; g.lineWidth = 9;
    g.beginPath(); g.arc(PW - 420, 330, 110, 0.3, TAU - 0.5); g.stroke();
    g.lineWidth = 3; g.strokeStyle = 'rgba(140,96,50,0.08)';
    g.beginPath(); g.arc(PW - 424, 334, 104, 0, TAU); g.stroke();
    // speckles
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(90,60,30,${0.05 + r() * 0.12})`; g.beginPath(); g.arc(r() * PW, r() * PH, r() * 1.4, 0, TAU); g.fill(); }
    paperCache = c;
  }
  ctx.drawImage(paperCache, -200, -200);
  if (margin) {
    ctx.strokeStyle = 'rgba(190,70,60,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(150, -200); ctx.lineTo(150, H + 200); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(156, -200); ctx.lineTo(156, H + 200); ctx.stroke();
  }
}

// ---------------------------------------------------------------- geometry with a human hand
/** resample polyline and add a small, seeded tremor so lines look drawn, not plotted */
export function handify(pts, seed = 1, amp = 1.2, step = 6) {
  const out = [];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / step));
    for (let j = 0; j < n; j++) {
      const f = j / n, s = out.length * 0.09;
      out.push([lerp(x0, x1, f) + noise(s, seed) * amp, lerp(y0, y1, f) + noise(s, seed + 9) * amp]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
export const linePts = (x0, y0, x1, y1, seed = 1, amp = 1.2) => handify([[x0, y0], [x1, y1]], seed, amp);
export function ellipsePts(cx, cy, rx, ry, seed = 1, { a0 = -Math.PI / 2 - 0.15, turns = 1.06, amp = 1.2, rot = 0 } = {}) {
  const pts = [], N = Math.max(24, Math.ceil(((rx + ry) * turns * Math.PI) / 5));
  for (let i = 0; i <= N; i++) {
    const a = a0 + (i / N) * TAU * turns, wob = 1 + noise(i * 0.15, seed) * 0.012;
    const x = Math.cos(a) * rx * wob, y = Math.sin(a) * ry * wob;
    pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return handify(pts, seed, amp, 8);
}
export function bezierPts(p0, p1, p2, p3, seed = 1, amp = 1.0, N = 40) {
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, u = 1 - t;
    pts.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]);
  }
  return handify(pts, seed, amp, 6);
}
export function rectPts(x, y, w, h, seed = 1, amp = 1.2) {
  const o = 4; // slight overshoot at corners like a real pen
  return handify([[x - o, y], [x + w + o, y], [x + w, y - o], [x + w, y + h + o], [x + w + o, y + h], [x - o, y + h], [x, y + h + o], [x, y - o]], seed, amp);
}

/** fountain-pen stroke revealed progressively (k 0..1). Width breathes with "pressure". returns pen tip or null */
export function ink(ctx, pts, k, { color = INK, width = 3.2, seed = 1, taper = true } = {}) {
  if (k <= 0 || pts.length < 2) return null;
  const n = pts.length - 1;
  const upto = clamp(k) * n;
  const last = Math.floor(upto);
  ctx.save();
  ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 0; i < last && i < n; i++) {
    const f = i / n;
    let w = width * (0.82 + 0.3 * noise(i * 0.07, seed + 3));
    if (taper) w *= Math.min(1, 0.35 + f * 6, 0.35 + (1 - f) * 6);
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); ctx.stroke();
  }
  let tip = pts[Math.min(last, n)];
  if (last < n) {
    const fr = upto - last, a = pts[last], b = pts[last + 1];
    tip = [lerp(a[0], b[0], fr), lerp(a[1], b[1], fr)];
    ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(tip[0], tip[1]); ctx.stroke();
    // wet ink bead at the nib
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(tip[0], tip[1], width * 0.75, 0, TAU); ctx.fill();
  }
  ctx.restore();
  return k < 1 ? tip : null;
}

/** watercolour wash inside a closed shape: soft irregular edge, darker rim, multiply blend */
export function wash(ctx, pathFn, color, k = 1, seed = 1) {
  if (k <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const a = 0.55 * clamp(k);
  for (let pass = 0; pass < 3; pass++) {
    ctx.save();
    ctx.translate(noise(pass, seed) * 3, noise(pass, seed + 5) * 3);
    pathFn(ctx);
    ctx.fillStyle = color.replace('A', String(a * (pass === 0 ? 0.6 : 0.25)));
    ctx.fill();
    ctx.restore();
  }
  // darker pooled rim
  pathFn(ctx);
  ctx.lineWidth = 5; ctx.strokeStyle = color.replace('A', String(a * 0.35)); ctx.stroke();
  ctx.restore();
}

/** pen hatching clipped to a shape */
export function hatch(ctx, pathFn, k = 1, { angle = -0.8, gap = 9, color = 'rgba(36,38,58,0.45)', width = 1.4, seed = 2 } = {}) {
  if (k <= 0) return;
  ctx.save();
  pathFn(ctx); ctx.clip();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
  const c = Math.cos(angle), s = Math.sin(angle);
  const N = Math.floor(((W + H) * 2) / gap);
  const shown = Math.floor(N * clamp(k));
  for (let i = 0; i < shown; i++) {
    const o = -W - H + i * gap + noise(i * 0.3, seed) * 2;
    ctx.beginPath(); ctx.moveTo(o * -s - c * 3000, o * c - s * 3000); ctx.lineTo(o * -s + c * 3000, o * c + s * 3000); ctx.stroke();
  }
  ctx.restore();
}

/** handwritten note revealed character by character; each glyph gets a tiny human tilt/offset */
export function handText(ctx, str, x, y, k, { size = 44, color = BLUE, align = 'left', font = HAND, weight = 400, rotate = 0 } = {}) {
  if (k <= 0) return null;
  const chars = [...str];
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textBaseline = 'alphabetic';
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0);
  let cx = align === 'center' ? -total / 2 : align === 'right' ? -total : 0;
  ctx.translate(x, y); ctx.rotate(rotate);
  const shown = clamp(k) * chars.length;
  let tip = null;
  chars.forEach((ch, i) => {
    const a = clamp(shown - i);
    if (a > 0) {
      ctx.save();
      ctx.translate(cx + widths[i] / 2, noise(i * 1.7, 3) * size * 0.04);
      ctx.rotate(noise(i * 2.3, 7) * 0.05);
      ctx.globalAlpha = a;
      ctx.fillStyle = color; ctx.textAlign = 'center';
      ctx.fillText(ch, 0, 0);
      ctx.restore();
      if (a < 1) tip = [x + cx + widths[i] * a, y - size * 0.3];
    }
    cx += widths[i];
  });
  ctx.restore();
  return tip;
}

/** fountain pen drawn at the tip (shown only while writing) */
export function drawPen(ctx, tip, t, alpha = 1) {
  if (!tip || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(tip[0], tip[1]);
  ctx.rotate(-0.95 + noise(t * 3, 4) * 0.04);
  // shadow
  ctx.save(); ctx.translate(14, 18); ctx.fillStyle = 'rgba(40,30,20,0.18)'; ctx.beginPath(); ctx.roundRect(-4, -330, 30, 300, 12); ctx.fill(); ctx.restore();
  // nib
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-9, -34); ctx.lineTo(9, -34); ctx.closePath();
  const ng = ctx.createLinearGradient(-9, 0, 9, 0); ng.addColorStop(0, '#b8892f'); ng.addColorStop(0.5, '#f3d488'); ng.addColorStop(1, '#a87a26');
  ctx.fillStyle = ng; ctx.fill(); ctx.strokeStyle = '#3a2a14'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, -22); ctx.stroke();
  // grip + barrel
  ctx.fillStyle = '#1b1c22'; ctx.beginPath(); ctx.roundRect(-11, -78, 22, 46, 5); ctx.fill();
  const bg = ctx.createLinearGradient(-15, 0, 15, 0); bg.addColorStop(0, '#2a1912'); bg.addColorStop(0.35, '#7a3e22'); bg.addColorStop(0.55, '#a45a33'); bg.addColorStop(1, '#2a1912');
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(-15, -330, 30, 256, 14); ctx.fill();
  ctx.fillStyle = '#d6b060'; ctx.fillRect(-15, -96, 30, 6);
  ctx.restore();
}

/** sepia photo print with deckled white border, Ken-Burns drift, gentle film flicker */
export function photoPrint(ctx, img, x, y, w, h, t, { rot = 0, zoom = 1.06, focus = [0.5, 0.35], k = 1, caption = '' } = {}) {
  if (!img || k <= 0) return;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.globalAlpha = clamp(k);
  const bw = 26;
  // drop shadow
  ctx.fillStyle = 'rgba(40,25,10,0.28)'; ctx.filter = 'blur(14px)';
  ctx.fillRect(-w / 2 - bw + 18, -h / 2 - bw + 24, w + bw * 2, h + bw * 2 + (caption ? 70 : 0));
  ctx.filter = 'none';
  ctx.fillStyle = '#f7f1e3'; ctx.fillRect(-w / 2 - bw, -h / 2 - bw, w + bw * 2, h + bw * 2 + (caption ? 70 : 0));
  ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.clip();
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const s = Math.max(w / iw, h / ih) * zoom;
  const dx = -iw * s * focus[0] + (focus[0] - 0.5) * 0 , dy = -ih * s * focus[1];
  ctx.filter = 'sepia(0.55) contrast(1.05) brightness(1.02)';
  ctx.drawImage(img, dx + w * (focus[0] - 0.5) * 0 + 0, dy + h * (focus[1] - 0.5) + 0, iw * s, ih * s);
  ctx.filter = 'none';
  // flicker + vignette inside the print
  ctx.fillStyle = `rgba(60,40,15,${0.04 + 0.03 * noise(t * 18, 2)})`; ctx.fillRect(-w / 2, -h / 2, w, h);
  const vg = ctx.createRadialGradient(0, 0, Math.min(w, h) * 0.35, 0, 0, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(50,30,10,0)'); vg.addColorStop(1, 'rgba(50,30,10,0.35)');
  ctx.fillStyle = vg; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.restore();
  if (caption) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = clamp(k);
    ctx.font = `400 34px ${HAND}`; ctx.fillStyle = INK; ctx.textAlign = 'center';
    ctx.fillText(caption, 0, h / 2 + 52);
    ctx.restore();
  }
}

/** a strip of masking tape */
export function tape(ctx, x, y, w, rot, seed = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath();
  const h = 38;
  ctx.moveTo(-w / 2, -h / 2);
  for (let i = 0; i <= 6; i++) ctx.lineTo(-w / 2 + (w * i) / 6, -h / 2 + (i % 2 ? 2 : -1));
  for (let i = 0; i <= 4; i++) ctx.lineTo(w / 2 + (i % 2 ? 3 : -2), -h / 2 + (h * i) / 4);
  for (let i = 6; i >= 0; i--) ctx.lineTo(-w / 2 + (w * i) / 6, h / 2 + (i % 2 ? -1 : 2));
  for (let i = 4; i >= 0; i--) ctx.lineTo(-w / 2 + (i % 2 ? -3 : 2), -h / 2 + (h * i) / 4);
  ctx.closePath();
  ctx.fillStyle = 'rgba(236,222,180,0.78)'; ctx.fill();
  ctx.strokeStyle = 'rgba(160,140,90,0.25)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

export { E };
