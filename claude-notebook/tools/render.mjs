// Deterministic renderer: drives web/index.html through headless Edge (CDP),
// calls window.renderAt(t) for each frame and pipes JPEG frames into FFmpeg.
//
//   node tools/render.mjs stills 3.5 12 40        -> out/stills/t_3.50.png ...
//   node tools/render.mjs video [--fps 60] [--from 0 --to 20] [--scale 1]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = process.env.BROWSER_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 5391, CDP = 9339;
const WEBDIR = process.env.WEB_DIR ? path.resolve(process.env.WEB_DIR) : path.join(ROOT, 'web');
const OUTDIR = process.env.OUT_DIR ? path.resolve(process.env.OUT_DIR) : path.join(ROOT, 'out');
const args = process.argv.slice(2);
const mode = args[0] || 'stills';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };

class Cdp {
  constructor(ws) {
    this.ws = ws; this.id = 1; this.p = new Map();
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(String(ev.data));
      if (m.id && this.p.has(m.id)) { const { res, rej } = this.p.get(m.id); this.p.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); }
    });
  }
  static async open(url) { const ws = new WebSocket(url); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); return new Cdp(ws); }
  send(method, params = {}) { const id = this.id++; return new Promise((res, rej) => { this.p.set(id, { res, rej }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  }
}

async function main() {
  const server = await startServer(PORT);
  const profile = path.join(OUTDIR, '.edge-profile');
  fs.mkdirSync(profile, { recursive: true });
  const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${CDP}`, `--user-data-dir=${profile}`,
    '--window-size=1920,1080', '--hide-scrollbars', '--mute-audio', '--disable-gpu-vsync', '--force-device-scale-factor=1', 'about:blank'], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 80 && !target; i++) {
    await new Promise((r) => setTimeout(r, 250));
    try { target = (await (await fetch(`http://127.0.0.1:${CDP}/json`)).json()).find((t) => t.type === 'page'); } catch {}
  }
  if (!target) throw new Error('Edge CDP not reachable');
  const cdp = await Cdp.open(target.webSocketDebuggerUrl);
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?render=1&${opt("q", "")}` });
  for (let i = 0; i < 200; i++) {
    await new Promise((r) => setTimeout(r, 150));
    try { if (await cdp.eval('window.__READY__ === true')) break; } catch {}
  }
  const err = await cdp.eval('window.__ERROR__ || ""');
  if (err) throw new Error(err);
  const duration = await cdp.eval('window.DURATION');
  console.log('duration', duration.toFixed(2), 's');

  try {
    if (mode === 'cues') {
      const data = await cdp.eval('JSON.stringify(window.CUES())');
      fs.writeFileSync(path.join(WEBDIR, 'data', 'cues.json'), data);
      { const d = JSON.parse(data); console.log('wrote cues.json', (d.cues || d.events || []).length, 'events'); }
    } else if (mode === 'stills') {
      const dir = path.join(OUTDIR, 'stills');
      fs.mkdirSync(dir, { recursive: true });
      const times = args.slice(1).filter((a, i, arr) => !a.startsWith('--') && !(arr[i - 1] || '').startsWith('--')).map(Number);
      for (const t of times) {
        const b64 = await cdp.eval(`window.frameAt(${t}, 'image/png')`);
        const f = path.join(dir, `t_${t.toFixed(2)}.png`);
        fs.writeFileSync(f, Buffer.from(b64, 'base64'));
        console.log(f);
      }
    } else {
      const fps = Number(opt('fps', 60));
      const from = Number(opt('from', 0)), to = Math.min(Number(opt('to', duration)), duration);
      const audio = path.join(WEBDIR, 'data', 'master.wav');
      const out = opt('out', path.join(OUTDIR, from === 0 && to === duration ? 'shannon_surprise_lesson.mp4' : `preview_${from}-${to}.mp4`));
      const n = Math.round((to - from) * fps);
      const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
        '-ss', String(from), '-t', String(to - from), '-i', audio,
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p', '-tune', 'animation',
        '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', out], { stdio: ['pipe', 'inherit', 'inherit'] });
      const t0 = Date.now();
      for (let i = 0; i < n; i++) {
        const t = from + i / fps;
        const b64 = await cdp.eval(`window.frameAt(${t}, 'image/jpeg', 0.94)`);
        const buf = Buffer.from(b64, 'base64');
        if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
        if (i % 120 === 0) {
          const el = (Date.now() - t0) / 1000;
          console.log(`frame ${i}/${n}  t=${t.toFixed(2)}  ${(i / Math.max(el, 0.01)).toFixed(1)} fps  eta ${((n - i) / Math.max(i / el, 0.01) / 60).toFixed(1)} min`);
        }
      }
      ff.stdin.end();
      await new Promise((r) => ff.on('close', r));
      console.log('wrote', out, ((Date.now() - t0) / 1000).toFixed(0) + 's');
    }
  } finally {
    cdp.ws.close(); edge.kill(); server.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
