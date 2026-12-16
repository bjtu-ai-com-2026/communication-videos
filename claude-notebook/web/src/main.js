import { W, H, FONT, initTextures, post, rrect } from './draw.js';
import { clamp, ease } from './engine.js';
import { drawSample, loadImages, cueData } from './scene.js';

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d', { alpha: false });
const params = new URLSearchParams(location.search);
const RENDER = params.has('render');
if (RENDER) document.body.classList.add('render');

class Timeline {
  constructor(d) {
    this.lines = d.lines; this.duration = d.duration;
    this.byId = Object.fromEntries(d.lines.map((l) => [l.id, l]));
    this.efps = d.energy?.fps || 60; this.energy = d.energy?.data || null;
  }
  s(id) { return this.byId[id].start; }
  e(id) { return this.byId[id].end; }
  at(id, f) { const l = this.byId[id]; return l.start + (l.end - l.start) * f; }
  lineAt(t) { return this.lines.find((l) => t >= l.start - 0.05 && t <= l.end + 0.3); }
  talk(t) {
    if (!this.energy) return 0;
    const f = t * this.efps, i = Math.floor(f), a = this.energy[i] || 0, b = this.energy[i + 1] || 0;
    return (a + (b - a) * (f - i)) / 255;
  }
}

const spokenLen = (s) => (s.match(/[一-鿿]/g) || []).length + (s.match(/[，。！？：；、—…]/g) || []).length * 0.6;
async function loadTimeline() {
  try { const r = await fetch('data/timeline.json', { cache: 'no-store' }); if (r.ok) return await r.json(); } catch {}
  const sc = await (await fetch('data/script.json')).json();
  let t = 1.6;
  const lines = sc.lines.map((l) => { const d = spokenLen(l.text) * 0.255; const o = { ...l, start: t, end: t + d }; t += d + l.gap; return o; });
  return { lines, duration: t, energy: null };
}

function drawSubtitle(ctx, tl, t) {
  const l = tl.lineAt(t);
  if (!l) return;
  const a = Math.min(ease(l.start - 0.05, l.start + 0.15, t), 1 - ease(l.end + 0.1, l.end + 0.3, t));
  if (a <= 0) return;
  const str = l.text.replace(/[“”]/g, (m) => (m === '“' ? '「' : '」'));
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = `600 40px ${FONT.sans}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(str).width;
  ctx.fillStyle = 'rgba(28,24,30,0.62)';
  rrect(ctx, W / 2 - w / 2 - 28, H - 104, w + 56, 64, 16); ctx.fill();
  ctx.fillStyle = '#fbf6ea';
  ctx.fillText(str, W / 2, H - 71);
  ctx.restore();
}

let TL;
export function renderAt(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawSample(ctx, t, TL);
  if (!params.has('nosub')) drawSubtitle(ctx, TL, t);
  post(ctx, t, { vignette: 0.32, grain: 0.035, warmth: 0.03 });
}

async function boot() {
  try {
    await Promise.all([
      document.fonts.load('600 40px NotoSansSC'), document.fonts.load('900 40px NotoSerifSC'), document.fonts.load('40px Kai'),
    ]);
    initTextures();
    await loadImages();
    TL = new Timeline(await loadTimeline());
    window.DURATION = TL.duration;
    window.TL = TL;
    window.renderAt = renderAt;
    window.CUES = () => ({ duration: TL.duration, lines: TL.lines, ...cueData(TL) });
    window.frameAt = (t, type = 'image/png', q = 0.92) => { renderAt(t); return canvas.toDataURL(type, q).split(',')[1]; };
    if (!RENDER) setupUI();
    renderAt(Number(params.get('t') || 0));
    window.__READY__ = true;
  } catch (e) {
    console.error(e);
    window.__ERROR__ = String((e && e.stack) || e);
  }
}

function setupUI() {
  const audio = document.getElementById('audio');
  audio.src = 'data/master.wav';
  const scrub = document.getElementById('scrub'), time = document.getElementById('time'), play = document.getElementById('play');
  scrub.max = TL.duration;
  let playing = false, t0 = 0, wall0 = 0;
  const tick = () => {
    if (!playing) return;
    const t = audio.duration && !audio.paused ? audio.currentTime : t0 + (performance.now() - wall0) / 1000;
    scrub.value = t; time.textContent = t.toFixed(2); renderAt(t);
    if (t < TL.duration) requestAnimationFrame(tick); else playing = false;
  };
  play.onclick = () => {
    playing = !playing; play.textContent = playing ? '❚❚ 暂停' : '▶ 播放';
    if (playing) { t0 = Number(scrub.value); wall0 = performance.now(); audio.currentTime = t0; audio.play().catch(() => {}); requestAnimationFrame(tick); }
    else audio.pause();
  };
  scrub.oninput = () => { const t = Number(scrub.value); time.textContent = t.toFixed(2); renderAt(t); if (playing) { audio.currentTime = t; t0 = t; wall0 = performance.now(); } };
  window.addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); play.onclick(); } });
}

boot();
