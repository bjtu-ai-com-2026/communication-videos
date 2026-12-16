// Core math / easing / randomness helpers
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, x) => clamp((x - a) / (b - a));
export const mix = (a, b, t) => {
  const o = {};
  for (const k in a) o[k] = typeof a[k] === 'number' && typeof b[k] === 'number' ? a[k] + (b[k] - a[k]) * t : t < 0.5 ? a[k] : b[k];
  for (const k in b) if (!(k in o)) o[k] = b[k];
  return o;
};

export const E = {
  lin: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - Math.pow(1 - t, 3),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  sine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  quintOut: (t) => 1 - Math.pow(1 - t, 5),
  quintInOut: (t) => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2),
  expoOut: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  backOut: (t) => { if (t <= 0) return 0; if (t >= 1) return 1; const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  backOutS: (t) => { if (t <= 0) return 0; if (t >= 1) return 1; const c1 = 3.2, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  backIn: (t) => { const c1 = 1.70158, c3 = c1 + 1; return c3 * t * t * t - c1 * t * t; },
  elastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
  bounce: (t) => {
    const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
};

/** eased progress between t0 and t1 */
export const ease = (t0, t1, t, fn = E.inOut) => fn(inv(t0, t1, t));
/** damped spring step response (0 -> 1 with overshoot) */
export const spring = (t, freq = 2.2, damp = 6) => (t <= 0 ? 0 : 1 - Math.exp(-damp * t) * Math.cos(freq * TAU * t));
/** in-then-out bump: 0 -> 1 -> 0 between a..b */
export const bump = (a, b, t, fade = 0.2) => Math.min(ease(a, a + fade, t), 1 - ease(b - fade, b, t));

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** smooth 1D value noise in [-1, 1] */
export function noise(x, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash(i + seed * 57.3), hash(i + 1 + seed * 57.3), u) * 2 - 1;
}
export const fbm = (x, seed = 0) => noise(x, seed) * 0.6 + noise(x * 2.13, seed + 3) * 0.3 + noise(x * 4.7, seed + 7) * 0.1;

/** keyframe track: [[t, value], ...] with optional per-segment easing [t, v, easeFn] */
export function track(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t < keys[i][0]) {
      const [t0, v0] = keys[i - 1];
      const [t1, v1, fn] = keys[i];
      const k = (fn || E.inOut)((t - t0) / (t1 - t0));
      return typeof v0 === 'number' ? v0 + (v1 - v0) * k : mix(v0, v1, k);
    }
  }
  return keys[keys.length - 1][1];
}

/** two-bone IK. returns {a1, a2} absolute angles of upper & lower segment */
export function ik2(sx, sy, tx, ty, l1, l2, bendSign = 1) {
  let dx = tx - sx, dy = ty - sy;
  let d = Math.hypot(dx, dy);
  const maxD = l1 + l2 - 0.01;
  if (d > maxD) { dx *= maxD / d; dy *= maxD / d; d = maxD; }
  d = Math.max(d, Math.abs(l1 - l2) + 0.01);
  const base = Math.atan2(dy, dx);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const a1 = base - bendSign * Math.acos(cosA);
  const ex = sx + Math.cos(a1) * l1, ey = sy + Math.sin(a1) * l1;
  const a2 = Math.atan2(sy + dy - ey, sx + dx - ex);
  return { a1, a2, ex, ey };
}
