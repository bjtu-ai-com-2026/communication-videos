// Drawing helpers, palette, post-processing
import { rng, clamp, TAU } from './engine.js';

export const W = 1920, H = 1080;

export const C = {
  ink: '#2b1d17',
  inkSoft: 'rgba(43,29,23,0.55)',
  cream: '#f6ecd9',
  paper: '#f3e3c3',
  mustard: '#e9ad3c',
  coral: '#e2583e',
  teal: '#2f6b68',
  tealDeep: '#1d4544',
  wood: '#8c5a39',
  woodDark: '#5e3a24',
  woodLight: '#b9814f',
  board: '#264536',
  boardDeep: '#1b3328',
  chalk: '#f4f1e6',
  chalkYellow: '#f6d77a',
  chalkPink: '#f3a39a',
  chalkBlue: '#9fd3e6',
  skin: '#f2c6a2',
  skinShade: '#d9a07c',
  skinDeep: '#c4846a',
  blush: 'rgba(232,120,100,0.28)',
};

export const FONT = {
  sans: '"NotoSansSC", "Microsoft YaHei", sans-serif',
  serif: '"NotoSerifSC", "SimSun", serif',
  kai: '"Kai", "KaiTi", "NotoSerifSC", serif',
};

export function rrect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** fill current path + ink outline */
export function fillInk(ctx, fill, lw = 4, ink = C.ink) {
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw > 0) { ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.lineJoin = 'round'; ctx.stroke(); }
}

/** thick limb along polyline pts with ink outline (cartoon "rubber hose" with taper option) */
export function limb(ctx, pts, width, color, lw = 4, ink = C.ink) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = width + lw * 2;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

/** tapered segment (quad) between two points with round ends, filled & outlined */
export function taper(ctx, x1, y1, w1, x2, y2, w2, fill, lw = 4) {
  const a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a), ny = Math.cos(a);
  ctx.beginPath();
  ctx.moveTo(x1 + nx * w1 / 2, y1 + ny * w1 / 2);
  ctx.lineTo(x2 + nx * w2 / 2, y2 + ny * w2 / 2);
  ctx.arc(x2, y2, w2 / 2, a + Math.PI / 2, a - Math.PI / 2, true);
  ctx.lineTo(x1 - nx * w1 / 2, y1 - ny * w1 / 2);
  ctx.arc(x1, y1, w1 / 2, a - Math.PI / 2, a + Math.PI / 2, true);
  ctx.closePath();
  fillInk(ctx, fill, lw);
}

export function softShadow(ctx, x, y, rx, ry, alpha = 0.28) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, `rgba(30,15,10,${alpha})`);
  g.addColorStop(1, 'rgba(30,15,10,0)');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.translate(-x, -y);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** additive glow */
export function glow(ctx, x, y, r, color, alpha = 0.5) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color.replace('A', String(alpha)));
  g.addColorStop(1, color.replace('A', '0'));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

export function text(ctx, str, x, y, { size = 40, font = FONT.sans, weight = 700, color = C.ink, align = 'center', base = 'middle', alpha = 1, spacing = 0 } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  if (spacing) ctx.letterSpacing = spacing + 'px';
  ctx.fillText(str, x, y);
  ctx.restore();
}

// ---------- textures ----------
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

const grainFrames = [];
export function initTextures() {
  for (let f = 0; f < 6; f++) {
    const c = makeCanvas(512, 512), g = c.getContext('2d');
    const img = g.createImageData(512, 512), r = rng(99 + f * 13);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = (r() * 255) | 0;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    grainFrames.push(c);
  }
}

export function makePattern(ctx, w, h, drawFn) {
  const c = makeCanvas(w, h);
  drawFn(c.getContext('2d'), w, h);
  return ctx.createPattern(c, 'repeat');
}

/** final grade: warm tint, vignette, film grain */
export function post(ctx, t, { vignette = 0.55, grain = 0.06, warmth = 0.06 } = {}) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (warmth > 0) {
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = `rgba(255,170,90,${warmth * 2})`;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.35, W / 2, H / 2, H * 1.05);
  g.addColorStop(0, 'rgba(20,8,4,0)');
  g.addColorStop(1, `rgba(20,8,4,${vignette})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (grain > 0 && grainFrames.length) {
    const fr = grainFrames[Math.floor(t * 12) % grainFrames.length];
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = grain;
    const ox = Math.floor((Math.floor(t * 12) * 97) % 512), oy = Math.floor((Math.floor(t * 12) * 61) % 512);
    ctx.translate(-ox, -oy);
    ctx.fillStyle = ctx.createPattern(fr, 'repeat');
    ctx.fillRect(0, 0, W + 512, H + 512);
  }
  ctx.restore();
}

/** star burst / sparkle */
export function sparkle(ctx, x, y, r, color = '#fff6d0', rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 === 0 ? r : r * 0.22;
    const a = (i / 8) * TAU;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

export function polygon(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

export { makeCanvas, clamp };

/** camera: world point (cx, cy) at screen centre, zoom z */
export function camera(ctx, cx, cy, z = 1, rot = 0) {
  ctx.translate(W / 2, H / 2);
  ctx.rotate(rot);
  ctx.scale(z, z);
  ctx.translate(-cx, -cy);
}
