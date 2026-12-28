// Films the 30 second trailer from the real game in a hidden browser.
// Wide: node scripts/make-trailer.mjs      Tall, for Instagram: node scripts/make-trailer.mjs tall
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mp4 } from './mp4.mjs';

// Runs inside the page. Everything it films is the game's own canvas, with the words drawn on top.
async function film(W, H) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const log = (t) => fetch('/log', { method: 'POST', body: String(t) });
  while (!window.chalk?.view) await wait(200);
  const c = window.chalk, { game, gym, me } = c, tall = H > W;
  c.openFile((await c.players.add('Trailer')).id, 1);
  c.scene?.end(); await wait(500);
  // Graphics stay on high: left on automatic, the game rebuilds them partway through and the film freezes.
  const quality = document.getElementById('qual'); quality.value = 'high'; quality.onchange({ target: quality });

  const out = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = out.getContext('2d');
  const U = tall ? W / 760 : W / 1280; // one unit of lettering
  const lerp = (a, b, k) => a + (b - a) * k, smooth = (k) => k * k * (3 - 2 * k);
  const lens = () => { const cam = c.view.camera; if (tall && cam.fov !== 90) { cam.fov = 90; cam.updateProjectionMatrix(); } };
  const stand = (x, z, yaw, pitch) => { c.setMode('play'); Object.assign(me, { x, z, y: 0, yaw, pitch, vx: 0, vz: 0 }); c.step(1 / FPS); };
  const walk = (a, b) => (k) => { const s = smooth(k); stand(lerp(a[0], b[0], s), lerp(a[1], b[1], s), lerp(a[2], b[2], s), lerp(a[3], b[3], s)); };
  const face = (x, z, tx, tz) => Math.atan2(x - tx, z - tz);

  // A fresh gym with a crew in it, already at work on the walls.
  const crew = () => {
    game.restart(); game.tut = 0; game.unlocked.fill(true);  game.stats = game.statsWith();
    c.view.refreshChalk(); c.view.refreshAreas(); c.view.moveDoors(9);
  };
  const tool = (tier) => { game.levels.tool = tier; game.stats = game.statsWith(); };
  // You, up close at the wall, working through chalky holds with one of the tools.
  const brushed = [];
  const brush = (tier, panel, back) => {
    let list, next, yaw, pitch, before;
    const p = gym.areas[0].panels[panel], n = { x: Math.sin(p.yaw), z: Math.cos(p.yaw) };
    const eye = { x: p.x + n.x * back, z: p.z + n.z * back };
    const angle = (h) => [face(eye.x, eye.z, h.x, h.z), Math.atan2(h.y - 1.6, Math.hypot(h.x - eye.x, h.z - eye.z))];
    return {
      start: () => {
        tool(tier); game.levels.bristles = 5; game.stats = game.statsWith(); me.x = eye.x; me.z = eye.z; before = game.scrubbed;
        list = p.holds.filter((h) => game.left[h.id] > 0 && h.y > 0.7 && h.y < 2.3 && Math.abs(h.x - eye.x) < 1.4).sort((a, b) => a.x - b.x);
        next = list.shift(); [yaw, pitch] = angle(next); c.hold(true);
      },
      run: (k) => {
        if (next && game.left[next.id] <= 0) next = list.shift() ?? next;
        const [ty, tp] = angle(next); yaw = lerp(yaw, ty, 0.3); pitch = lerp(pitch, tp, 0.3);
        c.setMode('play'); c.hold(true); Object.assign(me, { x: eye.x, z: eye.z, y: 0, yaw, pitch, vx: 0, vz: 0 }); c.step(1 / FPS);
        brushed[tier] = game.scrubbed - before;
      },
    };
  };
  // A look at the whole crew at work.
  let watch;
  const crewShot = {
    start: () => { c.hold(false); game.levels.helpers = 5; game.levels.training = 3; game.stats = game.statsWith(); for (let i = 0; i < 120; i++) game.tick(0.1);
      const w = game.helpers.find((q) => q.target >= 0) ?? game.helpers[0], p = gym.panels[gym.holds[Math.max(0, w.target)].panel]; watch = { w, nx: Math.sin(p.yaw), nz: Math.cos(p.yaw), x: w.x, z: w.z }; },
    run: (k) => { const { w, nx, nz } = watch; watch.x = lerp(watch.x, w.x, 0.03); watch.z = lerp(watch.z, w.z, 0.03);
      const back = lerp(4.6, 3.6, k), x = watch.x + nx * back + nz * 2, z = watch.z + nz * back - nx * 2; stand(x, z, face(x, z, watch.x, watch.z) + 0.05, -0.06); },
  };

  // The climbing room draws its own camera, so this one moves it afterwards.
  const climb = (k) => {
    const s = smooth(k), cam = c.view.camera;
    c.setMode('play'); c.step(1 / FPS);
    cam.position.set(200 + lerp(-5, 4, s), lerp(2, 5.5, s), lerp(tall ? 9 : 7, tall ? 7 : 4, s));
    cam.lookAt(200 + lerp(-2, 3, s), lerp(3, 5, s), -9); cam.updateMatrixWorld();
  };

  const shots = [
    { secs: 3.5, scene: true, start: () => { c.play('intro', () => {}); for (let i = 0; i < 40; i++) c.scene?.step(0.05); }, run: () => {} },
    { secs: 2, text: '15,000 holds, all caked in chalk', start: () => c.scene?.end(), run: walk([0, 29, 0.35, 0.08], [-5, 24, 0.9, 0.08]) },
    { secs: 3, text: 'Start with a hand brush', card: ['YOUR TOOL', 'Hand brush', 'Free'], ...brush(0, 2, 1.25) },
    { secs: 3, text: 'Work your way up', card: ['UPGRADE UNLOCKED', 'Stick brush', '$40'], ...brush(1, 4, 1.5) },
    { secs: 3, text: 'Reach higher', card: ['UPGRADE UNLOCKED', 'Extendable brush', '$160'], ...brush(2, 1, 1.8) },
    { secs: 3, text: 'Then bring the big one', card: ['UPGRADE UNLOCKED', 'Vacuum', '$350,000'], ...brush(3, 6, 2.3) },
    { secs: 3, text: 'Hire a crew. Upgrade everything', list: ['Hire a helper', 'Helper training', 'Wider brush', 'Purer chalk', 'Bigger chalk bag'], ...crewShot },
    { secs: 2.5, text: 'Open every room', run: walk([-35, -40, 0.75, 0.2], [-39, -45, 0.85, 0.6]) },
    { secs: 3, text: 'Then climb it yourself', start: () => { c.hold(false); stand(-20, -12, 0, 0); c.climbing.key('KeyE', me); }, run: climb },
    { secs: 1, text: 'And find the key', start: () => c.climbing.reset(), run: walk([-27.5, -41, -Math.PI / 2, -0.12], [-25, -41, -Math.PI / 2, -0.2]) },
    { secs: 3, title: true, run: walk([0, 24, Math.PI - 0.3, 0.12], [0, 22, Math.PI + 0.3, 0.12]) },
  ];

  const font = (weight, size) => { g.font = `${weight} ${size * U}px Bahnschrift, "Segoe UI", sans-serif`; };
  const lines = (text, width) => text.split(' ').reduce((all, word) => { const next = all.length ? `${all[all.length - 1]} ${word}` : word; if (all.length && g.measureText(next).width <= width) all[all.length - 1] = next; else all.push(word); return all; }, []);
  const write = (text, y, size, colour = '#f7f8f6', weight = 800) => {
    font(weight, size); g.fillStyle = colour; const all = lines(text, W * 0.86);
    all.forEach((l, i) => g.fillText(l, W / 2, y + (i - (all.length - 1) / 2) * size * U * 1.12));
  };
  const box = (x, y, w, h, colour, r = 18) => { g.fillStyle = colour; g.beginPath(); g.roundRect(x, y, w, h, r * U); g.fill(); };

  const draw = (shot, at) => {
    g.shadowBlur = 0; g.drawImage(document.getElementById('c'), 0, 0, W, H);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (shot.card) {
      const [kind, name, price] = shot.card, slide = smooth(Math.min(1, at / 0.4)), w = 520 * U, x = (W - w) / 2, y = lerp(-200, tall ? 150 : 46, slide) * U;
      box(x, y, w, 132 * U, '#f7f8f6'); box(x, y + 126 * U, w, 9 * U, '#ff7414', 4);
      write(kind, y + 30 * U, 20, '#8a4a00'); write(name, y + 70 * U, 40, '#16223a'); write(price, y + 108 * U, 24, '#16b364');
    }
    if (shot.list) shot.list.forEach((name, i) => {
      if (at < 0.25 + i * 0.4) return;
      const w = 420 * U, y = ((tall ? 130 : 40) + i * 70) * U, x = tall ? (W - w) / 2 : 40 * U;
      box(x, y, w, 58 * U, '#f7f8f6'); g.fillStyle = '#16223a'; font(800, 27); g.textAlign = 'left'; g.fillText(name, x + 24 * U, y + 30 * U);
      g.fillStyle = '#16b364'; g.textAlign = 'right'; g.fillText('BOUGHT', x + w - 22 * U, y + 30 * U); g.textAlign = 'center';
    });
    g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 18 * U;
    if (shot.title) {
      g.fillStyle = 'rgba(9,12,18,.66)'; g.fillRect(0, 0, W, H);
      write(tall ? 'DUSTY' : 'DUSTY HOLDS', H / 2 - (tall ? 130 : 30) * U, tall ? 180 : 150);
      if (tall) write('HOLDS', H / 2 + 40 * U, 180);
      write('Scrub. Open. Climb.', H / 2 + (tall ? 190 : 80) * U, 40, '#ffc21a', 700);
      write('@mflash777 and @hd011', H - 70 * U, 28, '#c3cddd', 600);
    } else if (shot.scene) {
      const fade = +document.getElementById('fade').style.opacity || 0, line = document.getElementById('line');
      g.fillStyle = `rgba(5,7,12,${fade})`; g.fillRect(0, 0, W, H);
      g.fillStyle = '#05070c'; g.fillRect(0, 0, W, H * 0.09); g.fillRect(0, H * 0.91, W, H * 0.09);
      if (!line.hidden) write(line.textContent, H * 0.82, 38);
    } else write(shot.text, H * (tall ? 0.8 : 0.88), tall ? 58 : 54);
    // A quick dip between shots, so no cut jumps.
    const dip = Math.max(0, 1 - Math.min(at, shot.secs - at) / 0.15);
    g.shadowBlur = 0; g.fillStyle = `rgba(5,7,12,${dip})`; g.fillRect(0, 0, W, H);
  };

  // An upbeat track written for the trailer: drums, bass, chords and a tune, all made here.
  const music = () => {
    const a = new OfflineAudioContext(2, RATE * 30, RATE), t0 = 0, beat = 0.5, master = a.createGain();
    master.gain.value = 0.55; master.gain.setValueAtTime(0.55, t0 + 28); master.gain.linearRampToValueAtTime(0, t0 + 30); master.connect(a.destination);
    const noise = a.createBuffer(1, a.sampleRate / 4, a.sampleRate); noise.getChannelData(0).forEach((_, i, d) => { d[i] = Math.random() * 2 - 1; });
    const env = (at, vol, len) => { const v = a.createGain(); v.gain.setValueAtTime(vol, at); v.gain.exponentialRampToValueAtTime(0.001, at + len); v.connect(master); return v; };
    const note = (midi, at, len, vol, type) => { const o = a.createOscillator(); o.type = type; o.frequency.value = 440 * 2 ** ((midi - 69) / 12); o.connect(env(at, vol, len)); o.start(at); o.stop(at + len); };
    const kick = (at) => { const o = a.createOscillator(); o.frequency.setValueAtTime(140, at); o.frequency.exponentialRampToValueAtTime(45, at + 0.12); o.connect(env(at, 0.9, 0.3)); o.start(at); o.stop(at + 0.3); };
    const hiss = (at, vol, len, hz) => { const s = a.createBufferSource(), f = a.createBiquadFilter(); s.buffer = noise; f.type = 'highpass'; f.frequency.value = hz; s.connect(f); f.connect(env(at, vol, len)); s.start(at); s.stop(at + len); };
    const chords = [[48, 60, 64, 67], [43, 59, 62, 67], [45, 60, 64, 69], [41, 60, 65, 69]], tune = [76, 79, 81, 79, 76, 74, 72, 74];
    for (let n = 0; n < 60; n++) {
      const at = t0 + n * beat, [root, ...chord] = chords[Math.floor(n / 4) % 4], full = n >= 7 && n < 55;
      if (n % 4 === 0) for (const m of chord) note(m, at, 1.9, 0.07, 'triangle');
      note(root, at, 0.4, 0.22, 'triangle'); note(root + 12, at + beat / 2, 0.2, 0.1, 'triangle');
      if (!full) continue;
      kick(at); hiss(at + beat / 2, 0.12, 0.05, 8000); if (n % 2) hiss(at, 0.35, 0.16, 1800);
      note(tune[n % 8] + (Math.floor(n / 16) % 2 ? 2 - 2 : 0), at, 0.35, 0.11, 'square'); note(chord[n % 3] + 12, at + beat / 2, 0.22, 0.08, 'sine');
    }
    for (let at = 5.6; at < 17.4; at += 0.22) hiss(at, 0.09, 0.14, 3200); // bristles
    return a.startRendering();
  };

  // Visit every shot once first, so nothing is built or compiled while the tape is running.
  crew();
  for (const shot of shots) { shot.start?.(); for (const k of [0, 0.5, 1]) { shot.run(k); lens(); c.view.render(); await wait(250); } }
  c.climbing.reset(); c.hold(false); crew(); tool(0);
  const video = [], audio = []; let avcC, asc;
  const enc = new VideoEncoder({ output: (chunk, meta) => { const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); video.push({ data, key: chunk.type === 'key' }); if (meta?.decoderConfig?.description) avcC = new Uint8Array(meta.decoderConfig.description.slice(0)); }, error: (e) => log(e) });
  enc.configure({ codec: 'avc1.64002a', width: W, height: H, bitrate: 7e6, framerate: FPS, latencyMode: 'realtime', avc: { format: 'avc' } });
  shots[0].start();
  let i = 0, from = 0;
  for (let f = 0; f < 30 * FPS; f++) {
    let shot = shots[i];
    if (f / FPS - from >= shot.secs - 1e-6) { from += shot.secs; shot = shots[++i]; if (!shot) break; shot.start?.(); }
    const at = Math.max(0, f / FPS - from);
    if (shot.scene) c.step(1 / FPS);
    shot.run(at / shot.secs); lens(); c.view.render(); draw(shot, at);
    const frame = new VideoFrame(out, { timestamp: Math.round((f * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
    enc.encode(frame, { keyFrame: f % FPS === 0 }); frame.close();
    while (enc.encodeQueueSize > 4) await wait(5);
  }
  await enc.flush();
  const sound = await music();
  const aac = new AudioEncoder({ output: (chunk, meta) => { const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); audio.push({ data }); if (meta?.decoderConfig?.description) asc = new Uint8Array(meta.decoderConfig.description.slice(0)); }, error: (e) => log(e) });
  aac.configure({ codec: 'mp4a.40.2', sampleRate: RATE, numberOfChannels: 2, bitrate: 160000 });
  const both = new Float32Array(sound.length * 2); both.set(sound.getChannelData(0)); both.set(sound.getChannelData(1), sound.length);
  aac.encode(new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: sound.length, numberOfChannels: 2, timestamp: 0, data: both }));
  await aac.flush();
  await log(`${video.length} frames saved; holds brushed with each tool: ${brushed.join(', ')}`);
  await fetch('/save', { method: 'POST', body: mp4({ width: W, height: H, fps: FPS, video, avcC, audio, asc, rate: RATE }) });
}

// The game's own clock is stopped, so that only the filming moves time on: no frame can be dropped or rushed.
const tap = `<script>window.requestAnimationFrame = () => 0;</script>`;
const tall = process.argv[2] === 'tall', W = tall ? 1080 : 1920, H = tall ? 1920 : 1080;
const page = readFileSync('index.html', 'utf8').replace('<head>', () => '<head>' + tap) + `<script>const FPS = 30, RATE = 48000; ${mp4}; (${film})(${W}, ${H}).catch((e) => fetch('/fail', { method: 'POST', body: String(e.stack ?? e) }));</script>`;

const browser = [process.env.BROWSER, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
let child;
const end = (code) => { child?.kill(); server.close(); process.exit(code); };
const server = createServer(async (req, res) => {
  const chunks = []; for await (const d of req) chunks.push(d);
  const body = Buffer.concat(chunks);
  res.end(req.method === 'GET' && req.url === '/' ? page : '');
  if (req.url === '/log') console.log(body.toString());
  if (req.url === '/fail') { console.error(body.toString()); end(1); }
  if (req.url.startsWith('/save')) {
    mkdirSync('trailer', { recursive: true });
    const file = `trailer/dusty-holds-trailer${tall ? '-vertical' : ''}.mp4`;
    writeFileSync(file, body); console.log(`${file} ${(body.length / 1e6).toFixed(1)} MB`); end(0);
  }
});
server.listen(0, '127.0.0.1', () => {
  child = spawn(browser, ['--headless=new', '--use-angle=d3d11', '--enable-gpu', `--window-size=${W / 1.5 + 18},${H / 1.5 + 96}`, '--force-device-scale-factor=1', '--no-first-run',
    `--user-data-dir=${mkdtempSync(join(tmpdir(), 'trailer-'))}`, `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' });
});
setTimeout(() => { console.error('Gave up after nine minutes'); end(1); }, 540000);
