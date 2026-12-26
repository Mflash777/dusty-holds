import * as THREE from 'three';
import { buildGym, canSell, DROPS, HALL, DESK, ENTRANCE, KEY, EYE, GEAR, KINDS, PARTITIONS, ROOM, ROOMS, DOOR, DOORS, roomAt, groundY, hitWall, hitCorner, keepOut, relief } from './gym.js';
import { TRACKS, owned, nextTrack } from './tracks.js';
import { walk } from './body.js';
import { UPGRADES, TOOLS, TROPHY_PAY, MAX_GRADE, gradeFor, gearFor, lockedBy, keptBy } from './economy.js';
import { ACHIEVEMENTS } from './achievements.js';
import { icon } from './icons.js';
import { Game, COMBO_TIME, STRETCH, GOLD_BONUS, SILVER_BONUS } from './game.js';
import { View, ROOM_COLOR, the } from './view.js';
import { Sound } from './sound.js';
import { Scene } from './story.js';
import { Players, OLD_SAVE, SLOTS, describe, pack, unpack, canLock } from './players.js';
import { setUpDesktop } from './desktop.js';
import { Cloud, connect } from './cloud.js';
import { Account } from './account.js';

const $ = (id) => document.getElementById(id);
const PREFS = 'chalk-gym-settings';
const mem = new Map(); // stands in when the browser will not store anything, as in some private windows
const store = {
  get: (k) => { if (mem.has(k)) return mem.get(k); try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); mem.delete(k); return true; } catch { mem.set(k, v); return false; } },
  del: (k) => { mem.delete(k); try { localStorage.removeItem(k); } catch { /* nothing stored */ } },
};
// Preview panes open a temporary copy of the page, and whatever it stores goes when the tab does.
let online = !!globalThis.DUSTY_ONLINE; // true while saves live in an account, not in this browser
const account = globalThis.DUSTY_SERVER ? new Account(globalThis.DUSTY_SERVER, store) : null; // the itch.io copy: accounts on our own server
const lasting = online || (() => { if (!/^(file|https?):$/.test(location.protocol)) return false; try { localStorage.setItem('chalk-gym-test', '1'); localStorage.removeItem('chalk-gym-test'); return true; } catch { return false; } })();
const prefs = { volume: 0.7, music: 0.5, sens: 1, quality: 'high', auto: true, off: [], track: null };
try { Object.assign(prefs, JSON.parse(store.get(PREFS) ?? '{}')); } catch { /* damaged settings: use defaults */ }

const cash = (n) => {
  if (n < 1000) return '$' + (n < 10 && n % 1 ? n.toFixed(1) : Math.floor(n));
  const i = Math.min(5, Math.floor(Math.log10(n) / 3)), v = Math.floor((n / 1000 ** i) * 100) / 100;
  return '$' + (v < 10 ? v.toFixed(2) : v < 100 ? (Math.floor(v * 10) / 10).toFixed(1) : Math.floor(v)) + ['', 'K', 'M', 'B', 'T', 'Q'][i];
};
const clock = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ` : '') + `${Math.floor((s % 3600) / 60)} min`;

const gym = buildGym(), game = new Game(gym), sound = new Sound();
const players = new Players(store);
let view, file = null, warned = false; // file: the player and slot being played, { id, slot }
function save() {
  if (!file) return;
  if (!players.mine(file.id, file.slot)) { // opened again somewhere else: that window has the newer progress
    file = null; setMode('start'); say('This file was opened in another window or on another computer, so this one stopped saving. Play in that one, or open the file again here.'); return;
  }
  if (!players.keep(file.id, file.slot, game.save()) && !warned) { warned = true; toast(online ? 'Not saving online right now' : 'Your browser is not saving', 'Download your save file from the pause menu', 'var(--red)', 'lock'); }
}

const me = { x: 0, z: 24.5, y: 0, vy: 0, vx: 0, vz: 0, yaw: Math.PI, pitch: 0, bob: 0, cam: 0 };
game.you = me; // helpers step aside for you
const keys = new Set();
let mode = 'start', mouse = false, auto = false, // auto: scrub without holding the button
  swing = 0, aim = null, full = false, nextStep = 0;

for (const e of document.querySelectorAll('[data-i]')) e.innerHTML = icon(e.dataset.i);
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const blob = (name, color) => { const e = make('div', 'hold'); e.style.setProperty('--c', color); e.innerHTML = icon(name); return e; };
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

function toast(title, text, color = 'var(--blue)', pic = 'sparkle') {
  const d = make('div', 'plate'), t = make('div'); t.append(make('b', '', title), make('span', '', text)); d.append(blob(pic, color), t); $('toasts').append(d);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
  setTimeout(() => d.remove(), 5000);
}
function pop(h, text, metal) {
  if ($('hud').querySelectorAll('.pop').length > 14 && !metal) return;
  const v = new THREE.Vector3(h.x, h.y, h.z).project(view.camera); if (v.z > 1) return;
  const d = document.createElement('div'); d.className = 'pop' + (metal ? ' ' + metal : ''); d.textContent = text;
  d.style.left = (v.x + 1) * 50 + '%'; d.style.top = (1 - v.y) * 50 + '%'; $('hud').append(d); setTimeout(() => d.remove(), 800);
}

let helperToast = -1e9, bannerOff = 0;
// The big one: a whole route is clean.
function banner({ route, bonus, flash }) {
  const b = $('banner'), t = make('div'), pay = make('div', 'pay', '+' + cash(bonus));
  t.append(make('b', '', flash ? 'Route flashed!' : 'Route clean!'), make('span', '', flash ? `${route.name}, one combo, bonus x1.5` : route.name));
  const g = make('div', 'grade', 'V' + route.grade); g.style.background = hex(route.color);
  b.replaceChildren(g, t, pay); b.hidden = false; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  clearTimeout(bannerOff); bannerOff = setTimeout(() => { b.hidden = true; }, 3200);
}

let dirtyAreas = true;
game.emit = (type, d) => {
  if (type === 'trophy') { sound.trophy(); toast(d.trophy.name, `Achievement: ${d.trophy.text}. Paid ${cash(d.prize)}, and all pay +${TROPHY_PAY * 100}%`, `var(--${d.trophy.color})`, d.trophy.icon); }
  if (type === 'clean') {
    const h = d.hold; view.setChalk(h.id); dirtyAreas = true;
    if (d.byHelper) { view.dust(h, 2); return; }
    view.popHold(h); view.dust(h, 6, 1.1); view.sparkle(h, h.color, 9); sound.pop(game.combo, h.r); pop(h, '+' + cash(d.value), h.gold ? 'gold' : h.silver ? 'silver' : '');
    if (h.gold) { sound.gold(); view.sparkle(h, 0xffd451, 40); toast('Golden hold!', `Worth ${GOLD_BONUS} times the usual: ${cash(d.value)}`, 'var(--yellow)', 'star'); }
    if (h.silver) { sound.silver(); view.sparkle(h, 0xe6eef5, 26); toast('Silver hold', `Worth ${SILVER_BONUS} times the usual: ${cash(d.value)}`, 'var(--silver)', 'silver'); }
  }
  if (type === 'gear') { sound.gold(); toast(GEAR[d.hold.gear], `Found behind the chalk. ${game.gear.length} of ${gym.gearCount} lost items. Reward: ${cash(d.bonus)}`, 'var(--purple)', 'gift'); }
  if (type === 'area-done') { sound.big(); toast(`${d.area.name} is spotless`, `Finishing bonus: ${cash(d.bonus)}`, 'var(--green)', 'sparkle'); }
  if (type === 'route') {
    if (d.byHelper) { if (performance.now() - helperToast > 9000) { helperToast = performance.now(); toast(`Helpers finished ${d.route.name}`, `V${d.route.grade} route bonus: ${cash(d.bonus)}`, hex(d.route.color), 'route'); } }
    else { sound.route(d.flash); for (const id of d.route.holds) { view.sparkle(gym.holds[id], d.route.color, 6); view.popHold(gym.holds[id]); } banner(d); }
  }
  if (type === 'job') { sound.buy(); toast('Job done', `${d.job.text}. Paid ${cash(d.job.pay)}`, 'var(--orange)', d.job.icon); }
  if (type === 'sell') { sound.sell(); if (!game.stats.autoSell) toast(`Sold for ${cash(d.value)}`, 'Press Q to spend it', 'var(--green)', 'pay'); }
  if (type === 'unlock') { sound.big(); view.refreshAreas(); toast(`${d.area.name} is open`, `${d.area.count.toLocaleString()} more holds to clean`, ROOM_COLOR[d.area.id], 'door'); }
  if (type === 'unlock') { const t = TRACKS.find((q) => q.room === d.area.id); if (t) { sound.music?.play(t.id); toast(`New track: ${t.name}`, t.about, ROOM_COLOR[t.room], 'music'); } }
  if (type === 'win') { sound.big(); toast('That was the last hold', 'Something just clicked open at the back of The Tower', 'var(--yellow)', 'key'); }
  if (type === 'key') { sound.gold(); toast('You have the key', 'Now get back to the front doors', 'var(--yellow)', 'key'); }
  if (type === 'season') { view.refreshChalk(); view.refreshAreas(); }
  if (type !== 'clean') save();
};

// ---- music ----
const openRooms = () => gym.areas.filter((a) => game.unlocked[a.index]).map((a) => a.id);
sound.nextTrack = (now) => (now === null && prefs.track && owned(openRooms()).some((t) => t.id === prefs.track) ? prefs.track : nextTrack(now, openRooms(), prefs.off));
sound.onTrack = (id) => { prefs.track = id; keep(); if (mode === 'music') drawMusic(); };
function drawMusic() {
  const have = owned(openRooms());
  $('mcount').textContent = `${have.length} of ${TRACKS.length} tracks`;
  $('mlist').replaceChildren(...TRACKS.map((t) => {
    const mine = have.includes(t), on = sound.music?.id === t.id, d = make('div', `trophy track ${on ? 'got' : ''} ${mine ? 'mine' : ''}`), text = make('div'), color = t.room ? ROOM_COLOR[t.room] : `var(--${t.color})`;
    text.append(make('b', '', t.name), make('span', '', mine ? t.about : `Open ${the(ROOM[t.room].name).replace('The ', 'the ')} to get it`));
    d.append(blob(mine ? t.icon : 'lock', color), text);
    if (mine) {
      const play = make('button', 'plain', on ? 'Playing' : 'Play'), label = make('label', 'mix'), tick = make('input'); tick.type = 'checkbox'; tick.checked = !prefs.off.includes(t.id);
      play.dataset.track = t.id; play.onclick = () => { sound.start(); sound.music.play(t.id); drawMusic(); document.querySelector(`[data-track="${t.id}"]`)?.focus(); };
      tick.onchange = () => { prefs.off = tick.checked ? prefs.off.filter((k) => k !== t.id) : [...prefs.off, t.id]; keep(); };
      label.append(tick, 'In the mix'); const right = make('div', 'controls'); right.append(play, label); d.append(right);
    }
    return d;
  }));
}

// ---- screens ----
function lock() {
  const c = $('c');
  try { const p = c.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* play without it: the mouse still turns you */ }
}
function setMode(m) {
  mode = m; keys.clear(); mouse = false; sound.scrub(false, 0, 0);
  for (const s of ['start', 'shop', 'trophies', 'music', 'pause', 'win']) $(s).hidden = s !== m;
  $('hud').hidden = m === 'start' || m === 'scene' || m === 'credits'; $('credits').hidden = m !== 'credits'; if (m === 'credits') { rolled = 0; roll(0); $('skipcredits').focus(); } $('scene').hidden = m !== 'scene'; if (m === 'start') drawStart();
  if (m === 'play') { sound.start(); document.activeElement?.blur(); lock(); } else if (m === 'scene') { sound.start(); document.activeElement?.blur(); if (!document.pointerLockElement) lock(); } else if (document.pointerLockElement) document.exitPointerLock();
  if (m === 'shop') { mapClock = 0; drawShop(); $('closeshop').focus(); }
  if (m === 'music') { drawMusic(); $('closemusic').focus(); }
  if (m === 'trophies') { drawTrophies(); $('closetrophies').focus(); }
  if (m === 'pause') { const p = players.list().find((q) => q.id === file?.id); $('whose').textContent = p ? `${p.name}, file ${file.slot}${lasting ? '' : '. Not kept when this tab closes: download it first'}` : ''; drawStats($('stats')); $('season2').hidden = !game.free; }
  if (m === 'win') drawStats($('winstats'));
  if (m !== 'start') { save(); if (m === 'pause' || m === 'win') dispatchEvent(new Event('dusty-save')); }
}
// ---- credits: they roll up once, then the end screen ----
const ROLL = 20; let rolled = 0; // seconds from first line in to last line out
function roll(dt) {
  rolled += dt; const list = $('creditlist'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  list.style.transform = `translate(-50%, ${still ? (innerHeight - list.offsetHeight) / 2 : innerHeight - (innerHeight + list.offsetHeight) * (rolled / ROLL)}px)`;
  if (rolled >= ROLL) setMode('win');
}
$('skipcredits').onclick = () => setMode('win');
// ---- story ----
let scene = null;
function play(name, then) {
  scene = new Scene(name, { view, sound, game, stills: matchMedia('(prefers-reduced-motion: reduce)').matches, done: () => { scene = null; then(); },
    say: (text, dark) => { if ($('line').textContent !== text) $('line').textContent = text; $('line').hidden = !text; $('fade').style.opacity = dark; } });
  setMode('scene');
}
const intro = () => play('intro', () => { game.intro = 1; toHall(); setMode('play'); });
function toHall() { Object.assign(me, { x: ENTRANCE.x - 0.9, z: 29, y: 0, cam: 0, vx: 0, vy: 0, vz: 0, yaw: 1.35, pitch: 0.05 }); }
$('skipscene').onclick = () => scene?.end();
const near = (x, z, d) => Math.hypot(me.x - x, me.z - z) < d;
const atKey = () => game.remaining === 0 && !game.key && near(KEY.x, KEY.z, 2.6), atExit = () => near(ENTRANCE.x, HALL.z, 2.4);
function drawTrophies() {
  const have = ACHIEVEMENTS.filter((a) => game.trophies.includes(a.id)).length;
  $('tcount').textContent = `${have} of ${ACHIEVEMENTS.length}`; $('tpay').textContent = `All pay +${Math.round(have * TROPHY_PAY * 100)}%. The next one also pays ${cash(game.trophyPrize())}`;
  $('tlist').replaceChildren(...ACHIEVEMENTS.map((a) => {
    const got = game.trophies.includes(a.id), now = Math.min(a.goal, a.now(game)), d = make('div', got ? 'trophy got' : 'trophy'), t = make('div');
    t.append(make('b', '', a.name), make('span', '', a.text));
    if (!got && a.goal > 1) { const bar = make('div', 'bar'), i = make('i'); i.style.width = (now / a.goal) * 100 + '%'; bar.append(i); t.append(bar, make('small', '', a.icon === 'pay' ? `${cash(now)} of ${cash(a.goal)}` : a.text.startsWith('Finish a V') ? (now ? `Best so far: V${now}` : 'None yet') : `${Math.floor(now).toLocaleString()} of ${a.goal.toLocaleString()}`)); }
    if (got) t.append(make('small', '', 'Done'));
    d.append(blob(a.icon, `var(--${a.color})`), t); return d;
  }));
}
function drawStats(t) {
  const rows = [['hold', 'red', game.scrubbed.toLocaleString(), 'holds cleaned'], ['route', 'blue', game.routes.toLocaleString(), 'routes cleaned'], ['pay', 'green', cash(game.earned), 'earned'], ['rhythm', 'orange', game.best, 'best combo'],
    ['star', 'yellow', `${game.golds} and ${game.silvers}`, 'gold and silver'], ['gift', 'purple', `${game.gear.length} of ${gym.gearCount}`, 'lost items'], ['door', 'teal', `${game.unlocked.filter(Boolean).length} of ${gym.areas.length}`, 'rooms open'], ['sparkle', 'pink', clock(game.time), `season ${game.season}`]];
  t.replaceChildren(...rows.map(([i, c, v, l]) => { const d = make('div'); d.append(blob(i, `var(--${c})`), make('b', '', v), make('span', '', l)); return d; }));
}

// ---- the upgrade wall ----
const x2 = (n) => 'x' + (n < 10 ? n.toFixed(2) : n < 1000 ? n.toFixed(0) : cash(n).slice(1));
const SHOW = { // colour, and the number each upgrade changes
  bristles: ['red', (q) => x2(q.power)], size: ['blue', (q) => (q.radius * 200).toFixed(0) + ' cm'], pay: ['green', (q) => x2(q.pay)], bag: ['orange', (q) => q.bag.toFixed(0) + ' chalk'],
  shoes: ['purple', (q) => q.speed.toFixed(1) + ' m/s'], pole: ['teal', (q) => 'V' + q.grade], hose: ['teal', (q) => 'V' + q.grade], rhythm: ['yellow', (q) => x2(q.comboMax)], helpers: ['pink', (q) => String(q.helpers)],
  training: ['blue', (q) => x2(q.helperPower * 4)], chute: ['green', (q) => (q.autoSell ? 'On' : 'Off')],
};
const priceText = (p) => (p === Infinity ? 'Maxed' : p === 0 ? 'Free' : cash(p));
let shopKey = '';
function drawShop() {
  $('cash').innerHTML = icon('pay'); $('cash').append(cash(game.money));
  const prices = UPGRADES.map((u) => game.price(u.id)), a = game.nextArea(), wait1 = a ? game.short(a) : 0, ap = a ? game.areaPrice(a) : Infinity;
  // Rebuild only when something changed, so clicks and keyboard focus are not lost.
  const key = JSON.stringify([game.levels, prices.map((p) => p <= game.money), prices, a?.id, wait1, ap <= game.money, ap, game.season, game.trophies.length, UPGRADES.map((u) => game.resale(u.id)), selling]);
  if (key !== shopKey) {
    shopKey = key;
    const focus = document.activeElement?.dataset?.id;
    $('list').replaceChildren(...UPGRADES.filter((u) => u.id !== 'tool' && u.id !== (game.levels.tool < 3 ? 'hose' : 'pole')).map((u) => {
      const l = game.levels[u.id], p = game.price(u.id), can = p <= game.money, lock = lockedBy(u.id, game.levels), max = p === Infinity && !lock, [color, show] = SHOW[u.id];
      const b = make('button', `up ${can ? 'can' : ''} ${max ? 'max' : ''}`); b.dataset.id = u.id; b.title = u.blurb; b.setAttribute('aria-disabled', !can);
      const now = show(game.stats), then = max || lock ? '' : show(game.statsWith({ [u.id]: l + 1 }));
      const pips = make('div', 'pips'); for (let i = 0; i < u.max; i++) pips.append(make('i', i < l ? 'on' : ''));
      b.append(blob(u.id, `var(--${color})`), make('b', '', u.name), make('span', 'fx', lock || (max ? now : `${now} to ${then}`)), pips, make('span', 'price', lock ? 'Locked' : priceText(p)));
      b.setAttribute('aria-label', `${u.name}. ${u.blurb}. Level ${l} of ${u.max}. ${lock || priceText(p)}`);
      b.onclick = () => purchase(() => game.buy(u.id));
      const cell = make('div', 'cell'), s = sellButton(u.id, u.name); cell.append(b); if (s) cell.append(s);
      return cell;
    }));
    const t = game.levels.tool, tool = TOOLS[t + 1], tp = game.price('tool'), wait = lockedBy('tool', game.levels);
    $('track').replaceChildren(...TOOLS.map((q, i) => { const e = blob('tool' + i, ''); e.style.removeProperty('--c'); e.classList.toggle('on', i <= t); e.classList.toggle('now', i === t); e.title = q.name; return e; }));
    offer($('nexttool'), tool ? null : ['tool3', 'var(--teal)'], tool ? tool.name : TOOLS[t].name, tool ? wait || `Reaches V${tool.grade} tops, scrubs ${(tool.power / TOOLS[t].power).toFixed(1)}x faster` : 'The best tool there is', tp, () => game.buy('tool'));
    $('selltool').replaceChildren(...[sellButton('tool', TOOLS[t].name)].filter(Boolean));
    offer($('next'), a ? ['door', ROOM_COLOR[a.id]] : ['sparkle', 'var(--green)'], a ? `Open ${the(a.name)}` : 'Every room is open', a ? (wait1 ? `Clean ${wait1.toLocaleString()} more in ${the(game.before(a).name)} first` : `${a.count.toLocaleString()} holds, V${a.grades[0]} to V${a.grades[1]}`) : 'Now clean them all', ap, () => game.unlockNext(), !!wait1);
    if (focus) document.querySelector(`#shop [data-id="${focus}"]`)?.focus();
  }
  drawMap();
}
function offer(b, pic, title, text, price, buy, shut = false) {
  const can = price <= game.money && !shut, t = make('span'); t.append(make('b', '', title), make('span', '', text));
  b.className = can ? 'can' : ''; b.dataset.id = b.id; b.setAttribute('aria-disabled', !can);
  b.replaceChildren(...(pic ? [blob(...pic)] : []), t, ...(price === Infinity ? [] : [make('span', 'price', priceText(price))]));
  b.onclick = () => purchase(buy);
}
// Selling asks once more, on the same button, because you lose a fifth of what you paid.
let selling = '', sellClock = 0;
function sellButton(id, name) {
  if (!game.levels[id]) return null;
  const kept = keptBy(id, game.levels), sure = selling === id, value = cash(game.resale(id)), b = make('button', `sell ${sure ? 'sure' : ''}`, kept || (sure ? `Sure? Get ${value}` : `Sell for ${value}`));
  b.dataset.id = 'sell-' + id; b.disabled = !!kept; b.setAttribute('aria-label', kept ? `${name}: ${kept}` : `${sure ? 'Confirm: sell' : 'Sell'} one level of ${name} for ${value}`);
  b.onclick = () => {
    clearTimeout(sellClock);
    if (selling === id) { selling = ''; if (game.sellBack(id)) sound.sell(); } else { selling = id; sellClock = setTimeout(() => { selling = ''; if (mode === 'shop') drawShop(); }, 4000); }
    drawShop();
  };
  return b;
}
function purchase(buy) { selling = ''; if (buy()) { sound.buy(); drawShop(); } else sound.no(); }

let mapClock = 0;
function drawMap() {
  if (performance.now() - mapClock < 400) return;
  mapClock = performance.now();
  const next = game.nextArea()?.id;
  let out = '';
  gym.areas.forEach((a, i) => {
    const r = ROOM[a.id], w = r.x1 - r.x0, h = r.z1 - r.z0, open = game.unlocked[i], f = 1 - game.areaLeft[i] / a.count, c = ROOM_COLOR[a.id];
    out += `<rect x="${r.x0 + 0.6}" y="${r.z0 + 0.6}" width="${w - 1.2}" height="${h - 1.2}" rx="2" fill="${open ? c : '#33456a'}" fill-opacity="${open ? 0.38 : 1}"${next === a.id ? ` stroke="${c}" stroke-width="1.4" stroke-dasharray="3 2"` : ''}/>`;
    if (open) out += `<rect x="${r.x0 + 0.6}" y="${r.z1 - 0.6 - (h - 1.2) * f}" width="${w - 1.2}" height="${(h - 1.2) * f}" rx="${f > 0.1 ? 2 : 0}" fill="${c}"/>`;
    out += `<text x="${r.cx}" y="${r.cz - 3.4}" font-size="4.300" opacity="${open ? 1 : 0.75}">${a.name.replace('The ', '')}</text>`;
    out += `<text x="${r.cx}" y="${r.cz + 7.4}" font-size="3.300" opacity=".85">V${a.grades[0]} to V${a.grades[1]}</text>`;
    out += open ? `<text x="${r.cx}" y="${r.cz + 2.6}" font-size="5">${f === 1 ? 'Spotless' : Math.floor(f * 100) + '%'}</text>` : `<svg x="${r.cx - 3}" y="${r.cz - 2.2}" width="6" height="6" viewBox="0 0 32 32" fill="#c3cddd">${icon('lock').replace(/<\/?svg[^>]*>/g, '')}</svg>`;
  });
  for (const d of DOORS) { const v = d.axis === 'x', o = game.isOpen(d.b); out += `<rect x="${d.x - (v ? 0.9 : 2.5)}" y="${d.z - (v ? 2.5 : 0.9)}" width="${v ? 1.8 : 5}" height="${v ? 5 : 1.8}" fill="${o ? '#f7f8f6' : '#8fa0bd'}"/>`; }
  for (const d of DROPS) if (game.unlocked[gym.areas.findIndex((a) => a.id === d.room)]) out += `<circle cx="${d.x}" cy="${d.z}" r="1.3" fill="#16b364" stroke="#fff" stroke-width=".6"/>`;
  out += `<circle cx="${DESK.x}" cy="${DESK.z}" r="1.3" fill="#16b364" stroke="#fff" stroke-width=".6"/>`;
  out += `<circle cx="${me.x}" cy="${me.z}" r="1.900" fill="#fff" stroke="#16223a" stroke-width=".8"/>`;
  { const r = ROOM.office, open = game.isOpen('office'); out += `<rect x="${r.x0 + 0.6}" y="${r.z0 + 0.6}" width="${r.x1 - r.x0 - 1.2}" height="${r.z1 - r.z0 - 1.2}" rx="1.500" fill="${open ? ROOM_COLOR.office : '#33456a'}"/><text x="${r.cx}" y="${r.cz - 1}" font-size="2.4">Office</text><text x="${r.cx}" y="${r.cz + 3}" font-size="1.9">${game.key ? 'Key found' : open ? 'Key here' : 'Locked'}</text>`; }
  $('map').innerHTML = out;
}

// ---- input ----
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (scene) { if (['Space', 'Enter', 'Escape'].includes(e.code)) { e.preventDefault(); scene.end(); } return; }
  if (mode === 'credits') { if (['Space', 'Enter', 'Escape'].includes(e.code)) { e.preventDefault(); setMode('win'); } return; }
  if (e.code === 'KeyQ' && (mode === 'play' || mode === 'shop')) { e.preventDefault(); setMode(mode === 'play' ? 'shop' : 'play'); return; }
  if (e.code === 'KeyM' && (mode === 'play' || mode === 'music')) { setMode(mode === 'play' ? 'music' : 'play'); return; }
  if (e.code === 'KeyT' && (mode === 'play' || mode === 'trophies')) { setMode(mode === 'play' ? 'trophies' : 'play'); return; }
  if (e.code === 'Escape' && mode !== 'start' && mode !== 'win') { setMode(mode === 'play' ? 'pause' : 'play'); return; }
  if (mode !== 'play') return;
  if (e.code === 'KeyE' && atKey()) { game.takeKey(); return; }
  if (e.code === 'KeyE' && atExit()) { if (game.escape()) play('ending', () => setMode('credits')); else { sound.rattle(); } return; }
  if (e.code === 'KeyF') { setAuto(!auto); return; }
  if (e.code === 'KeyE' && doorNear) { const a = game.nextArea(); if (a?.id !== doorNear || !game.unlockNext()) sound.no(); return; }
  keys.add(e.code);
  if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
$('c').addEventListener('mousedown', (e) => { if (mode === 'play' && e.button === 0) { mouse = true; if (!document.pointerLockElement) lock(); } });
addEventListener('mouseup', () => { mouse = false; });
addEventListener('mousemove', (e) => {
  if (mode !== 'play') return;
  const s = 0.0021 * prefs.sens, clampMove = (v) => Math.max(-300, Math.min(300, v)); // some browsers send wild jumps
  me.yaw -= clampMove(e.movementX) * s;
  me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch - clampMove(e.movementY) * s));
});
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && scene && document.hasFocus()) scene.end(); else if (!document.pointerLockElement && mode === 'play') setMode('pause'); });
addEventListener('blur', () => { keys.clear(); mouse = false; });
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { sound.sleep(document.hidden); if (document.hidden) save(); });
addEventListener('resize', () => view?.resize());
$('totrophies').onclick = $('totrophies2').onclick = () => setMode('trophies');
$('tomusic').onclick = () => setMode('music');
$('skip').onclick = () => { sound.start(); sound.music.play(nextTrack(sound.music.id, openRooms(), prefs.off)); drawMusic(); };
$('resume').onclick = $('closemusic').onclick = $('closetrophies').onclick = $('closeshop').onclick = $('admire').onclick = () => setMode('play');
$('season').onclick = $('season2').onclick = () => { if (game.newSeason()) intro(); else setMode('play'); };
$('rewatch').onclick = () => { const was = { ...me }; play('intro', () => { Object.assign(me, was); setMode('play'); }); };
$('download').onclick = () => { if (file) { save(); if (file) download(file.id, file.slot); } };
$('switch').onclick = () => { save(); dispatchEvent(new Event('dusty-save')); const id = file?.id ?? null; file = null; who = id; setMode('start'); };
const keep = () => store.set(PREFS, JSON.stringify(prefs));
$('vol').value = prefs.volume; $('sens').value = prefs.sens; $('qual').value = prefs.quality; sound.setVolume(prefs.volume); $('musicvol').value = prefs.music; sound.setMusic(prefs.music);
$('musicvol').oninput = (e) => { prefs.music = +e.target.value; sound.setMusic(prefs.music); keep(); };
$('vol').oninput = (e) => { prefs.volume = +e.target.value; sound.setVolume(prefs.volume); keep(); };
$('sens').oninput = (e) => { prefs.sens = +e.target.value; keep(); };
$('qual').onchange = (e) => { prefs.quality = e.target.value; prefs.auto = false; view.setQuality(prefs.quality); keep(); };

// ---- start screen: pick a player, then a save file ----
let who = null, asking = null, note = '', cloud = online ? 'wait' : account ? 'login' : 'off'; // who: signed in as; asking: 'new', or the player whose password we need
const say = (text) => { note = text; if (mode === 'start') drawStart(); };
const button = (cls, text, go) => { const b = make('button', cls, text); b.type = 'button'; b.onclick = go; return b; };
// Ask twice before anything is lost for good.
const twice = (text, sure, go) => { const b = button('plain', text, () => { if (b.dataset.sure) return go(); b.dataset.sure = 1; b.textContent = sure; b.classList.add('danger'); setTimeout(() => { delete b.dataset.sure; b.textContent = text; b.classList.remove('danger'); }, 4000); }); return b; };
function face(p) { const e = make('div', 'hold', [...p.name][0].toUpperCase()); e.style.setProperty('--c', `var(--${p.color})`); return e; }
function field(label, type, more = {}) { const l = make('label', 'field', label), i = make('input'); Object.assign(i, { type, maxLength: 64, autocomplete: 'off', ...more }); l.append(i); return [l, i]; }
function drawStart() {
  $('fleeting').hidden = lasting || online || cloud === 'login'; $('account').hidden = !(account && cloud === 'off');
  const box = $('entry'), list = players.list(), me = list.find((p) => p.id === who), p = list.find((q) => q.id === asking);
  $('intro').hidden = list.length > 0 && !note; $('intro').textContent = note || gym.holds.length.toLocaleString() + ' climbing holds, all caked in chalk. You have a hand brush. Clean every route, open every room.'; $('intro').classList.toggle('note', !!note); note = '';
  if (!view) { box.replaceChildren(make('p', '', 'Loading the gym')); return; }
  if (cloud === 'login') return drawAccount(box);
  if (cloud === 'wait' || cloud === 'slow') { box.replaceChildren(make('p', '', cloud === 'slow' ? 'Still looking for your saves. Check your internet connection' : 'Finding your saves')); if (account && cloud === 'slow') box.append(button('plain', 'Play without an account', asGuest)); return; }
  if (cloud === 'lost') { $('intro').hidden = true; box.replaceChildren(make('p', 'note', 'Your online saves could not be opened. Make sure you are signed in to Claude, then reload this page. Nothing was lost.')); return; }
  if (me) return drawFiles(box, me);
  if (online && list.length && asking !== 'new') return drawLogin(box);
  if (asking === 'new' || p || !list.length) return drawForm(box, p, list.length > 0);
  const row = make('div', 'faces');
  for (const q of list) { const b = button('face', '', () => signIn(q)); b.append(face(q), make('b', '', q.name)); if (q.locked) { const l = make('small'); l.innerHTML = icon('lock'); l.append('Password'); b.append(l); } row.append(b); }
  const add = button('face', '', () => { asking = 'new'; drawStart(); }), plus = make('div', 'hold', '+'); plus.style.setProperty('--c', '#50617f'); add.append(plus, make('b', '', 'New player')); row.append(add);
  box.replaceChildren(make('h2', '', 'Who is brushing?'), row); row.firstChild.focus();
}
function signIn(p) { if (p.locked) asking = p.id; else { who = p.id; asking = null; players.last = p.id; } drawStart(); }
function drawForm(box, p, back) {
  const form = make('form'), err = make('p', 'error'), row = make('div', 'row'), go = make('button', 'go', p ? 'Sign in' : 'Create player'); err.setAttribute('role', 'alert');
  const [nl, name] = field('Name', 'text', { maxLength: 16 }), [pl, pass] = field(p ? 'Password' : 'Password (leave empty for none)', 'password', { autocomplete: p ? 'current-password' : 'new-password' });
  form.append(make('h2', '', p ? `Hi, ${p.name}` : 'New player'));
  if (!p) { if (players.oldSave()) form.append(make('p', 'note', 'Your progress so far moves into this player as file 1.')); form.append(nl); }
  if (p || canLock()) form.append(pl);
  if (!p && canLock()) form.append(make('p', 'fine', online ? 'You type this name and password on every computer you play on. The password cannot be reset, so do not lose it.' : 'A password keeps other people on this computer out of your files. It cannot be reset, so do not lose it.'));
  row.append(go); if (back) row.append(button('plain', 'Back', () => { asking = null; drawStart(); }));
  form.append(err, row);
  form.onsubmit = async (e) => {
    e.preventDefault(); if (go.disabled) return; go.disabled = true; err.textContent = '';
    try {
      const made = p ? null : await players.add(name.value, pass.value), problem = p ? !(await players.check(p.id, pass.value)) && 'Wrong password. Try again' : made.error;
      if (problem) { err.textContent = problem; go.disabled = false; (p ? pass : name).select(); return; }
      who = p ? p.id : made.id; asking = null; players.last = who; if (online) { prefs.name = players.list().find((q) => q.id === who).name; keep(); } drawStart();
    } catch (x) { console.error(x); err.textContent = 'That did not work. Try again without a password'; go.disabled = false; }
  };
  box.replaceChildren(form); (p ? pass : name).focus();
}
// The itch.io copy: an account on our server, or play as a guest with saves in this browser.
function asGuest() { account.stop?.(); online = false; cloud = 'off'; players.store = store; who = asking = null; drawStart(); }
$('account').onclick = () => { who = asking = null; cloud = 'login'; if (account.here) enterAccount(); else drawStart(); };
function guestSave() { // the newest progress made as a guest, to bring into a new account
  const p = new Players(store); let best = null;
  for (const q of p.list()) if (!q.locked) for (let n = 1; n <= SLOTS; n++) { const text = p.best(q.id, n), d = text && describe(text); if (d && d.at >= (best?.at ?? 0)) best = { text, at: d.at }; }
  return best?.text ?? null;
}
function drawAccount(box) {
  const fresh = asking === 'new', form = make('form'), err = make('p', 'error'), row = make('div', 'row'), go = make('button', 'go', fresh ? 'Create account' : 'Log in'); err.setAttribute('role', 'alert');
  const [nl, name] = field('Name', 'text', { maxLength: 16, value: fresh ? '' : prefs.name ?? '', autocomplete: 'username' }), [pl, pass] = field(fresh ? 'Password (at least 8 characters)' : 'Password', 'password', { autocomplete: fresh ? 'new-password' : 'current-password' });
  form.append(make('h2', '', fresh ? 'New account' : 'Log in'), nl, pl);
  if (fresh) form.append(make('p', 'fine', 'Log in with this on any computer to carry on. Do not use your real name, or a password you use somewhere else. It cannot be reset, so do not lose it.'));
  if (fresh && guestSave()) form.append(make('p', 'note', 'Your newest progress in this browser is copied into the account as file 1.'));
  row.append(go, button('plain', fresh ? 'I have an account' : 'New account', () => { asking = fresh ? null : 'new'; drawStart(); }), button('plain', 'Play without an account', asGuest)); form.append(err, row);
  form.onsubmit = async (e) => {
    e.preventDefault(); if (go.disabled) return; err.textContent = '';
    if (!name.value.trim() || pass.value.length < (fresh ? 8 : 1)) { err.textContent = !name.value.trim() ? 'Type a name first' : fresh ? 'Use at least 8 characters for the password' : 'Type your password'; (name.value.trim() ? pass : name).focus(); return; }
    go.disabled = true;
    try { await account[fresh ? 'signUp' : 'logIn'](name.value, pass.value); } catch (x) { err.textContent = x.message ?? 'That did not work. Try again'; go.disabled = false; pass.select(); return; }
    prefs.name = account.name; keep(); enterAccount(fresh ? guestSave() : null);
  };
  box.replaceChildren(form); (name.value ? pass : name).focus();
}
async function enterAccount(bring = null) {
  cloud = 'wait'; asking = null; drawStart(); const slow = setTimeout(() => { if (cloud === 'wait') { cloud = 'slow'; drawStart(); } }, 8000);
  try {
    const c = new Cloud(account.shelf, 30000); await c.listen(); if (cloud !== 'wait' && cloud !== 'slow') return; // went on as a guest meanwhile
    players.store = c; online = true;
    if (!players.list().length) { if (bring) c.set(OLD_SAVE, bring); await players.add(account.name); }
    who = players.list()[0].id; cloud = 'on'; drawStart();
  } catch (e) { cloud = 'login'; if (e.code === 401) account.forget(); say(e.code === 401 ? 'You were logged out. Log in again. Your saves are safe.' : 'Could not open your saves. Try again in a moment.'); }
  finally { clearTimeout(slow); }
}
async function leaveAccount(forGood) {
  const c = players.store; cloud = 'wait'; drawStart();
  try { if (forGood) { await account.remove(); c.closed = true; } else { await c.close?.(); await account.logOut(); } } catch (e) { cloud = 'on'; say(e.message ?? 'That did not work. Try again'); return; }
  online = false; players.store = store; who = asking = null; cloud = 'login'; say(forGood ? 'Your account and its saves are deleted.' : '');
}
// Online there is one way in, the same on every computer: name and password.
function drawLogin(box) {
  const form = make('form'), err = make('p', 'error'), row = make('div', 'row'), go = make('button', 'go', 'Log in'); err.setAttribute('role', 'alert');
  const [nl, name] = field('Name', 'text', { maxLength: 16, value: prefs.name ?? '', autocomplete: 'username' }), [pl, pass] = field('Password', 'password', { autocomplete: 'current-password' });
  row.append(go, button('plain', 'New player', () => { asking = 'new'; drawStart(); })); form.append(make('h2', '', 'Log in'), nl, pl, err, row);
  form.onsubmit = async (e) => {
    e.preventDefault(); if (go.disabled) return; go.disabled = true; err.textContent = '';
    const p = players.list().find((q) => q.name.toLowerCase() === name.value.trim().toLowerCase()); let ok = false;
    try { ok = !!p && (await players.check(p.id, pass.value)); } catch (x) { console.error(x); }
    if (!ok) { err.textContent = p ? 'Wrong password. Try again' : 'No player with that name'; go.disabled = false; (p ? pass : name).select(); return; }
    who = p.id; asking = null; prefs.name = p.name; keep(); drawStart();
  };
  box.replaceChildren(form); (name.value ? pass : name).focus();
}
function drawFiles(box, p) {
  const top = make('div', 'top'), list = make('div', 'files'); let first = null;
  top.append(face(p), make('h2', '', p.name), button('plain', online ? 'Log out' : 'Switch player', () => { if (online && account) return leaveAccount(); who = null; asking = null; drawStart(); }));
  for (let n = 1; n <= SLOTS; n++) {
    const text = players.best(p.id, n), d = text ? describe(text) : null, card = make('div', 'file'), t = make('div'), acts = make('div', 'acts');
    if (text) {
      const go = button('go', 'Play', () => openFile(p.id, n)); if (!first || (d?.at ?? 0) > first.at) first = { go, at: d?.at ?? 0 };
      t.append(make('b', '', d ? `File ${n}: ${d.share >= 1 ? 100 : Math.floor(d.share * 1000) / 10}% clean` : `File ${n}: damaged`), make('span', '', d ? `${d.rooms} ${d.rooms === 1 ? 'room' : 'rooms'} open, ${cash(d.money)}, ${clock(d.time)}${d.season > 1 ? `, season ${d.season}` : ''}` : 'Playing it starts over. A copy is kept'));
      if (d?.at) t.append(make('span', '', `Saved ${new Date(d.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`));
      if (d) { const bar = make('div', 'bar'), i = make('i'); i.style.width = d.share * 100 + '%'; bar.append(i); t.append(bar); }
      acts.append(go); if (d) acts.append(button('plain', 'Download', () => download(p.id, n)));
      acts.append(twice('Erase', 'Erase for good?', () => { players.erase(p.id, n); drawStart(); }));
    } else {
      const pick = make('input'); pick.type = 'file'; pick.accept = '.json,application/json'; pick.hidden = true; pick.onchange = () => pick.files[0] && upload(p.id, n, pick.files[0]);
      const go = button('go', 'New game', () => openFile(p.id, n)); first ??= { go, at: -1 };
      t.append(make('b', '', `File ${n}: empty`)); acts.append(go, button('plain', 'Load a save file', () => pick.click()), pick);
    }
    card.append(t, acts); list.append(card);
  }
  const foot = make('div', 'row'); foot.append(make('span', 'fine', online ? 'Files save online by themselves. Log in on any computer to carry on.' : 'Files save by themselves in this browser. Download one to back it up or move it to another computer.'), twice(online && account ? 'Delete my account' : 'Remove this player', online && account ? 'Delete it and all files?' : 'Remove player and all files?', () => { if (online && account) return leaveAccount(true); players.remove(p.id); who = null; drawStart(); }));
  box.replaceChildren(top, list, foot); first.go.focus();
}
function download(id, slot) {
  const p = players.list().find((q) => q.id === id), a = make('a'); let text; try { text = pack(p.name, players.best(id, slot)); } catch { say('That file is damaged, so it cannot be downloaded.'); return; }
  const called = `dusty-holds-${p.name.replace(/[^\p{L}\p{N}]+/gu, '-')}-file-${slot}.json`;
  if (online && !account) { window.claude.use('downloads').then((d) => { if (!d) throw 0; return d.save({ filename: called, data: text }); }).catch(() => say('The file was not downloaded.')); return; }
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = called; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
async function upload(id, slot, f) {
  const text = f.size < 1e6 ? unpack(await f.text()) : null;
  if (!text || !new Game(gym).load(text)) return say('That is not a Dusty Holds save file, or it is damaged. Nothing was changed.');
  if (players.best(id, slot)) return say('That slot was filled in the meantime. Nothing was changed.');
  players.keep(id, slot, text); drawStart();
}
function openFile(id, slot) {
  const { text, spare } = players.read(id, slot);
  game.restart();
  // If the newest save is damaged, fall back to the copy from last time. Never throw away one we could not read.
  let used = text && game.load(text) ? text : null;
  if (text && !used) { players.keep(id, slot, text, '-unreadable'); }
  if (!used && spare && game.load(spare)) used = spare;
  let old = false; if (used) { const s = JSON.parse(used); old = s.v !== JSON.parse(game.save()).v || game.updated || game.backPay > 0; }
  if (old) players.keep(id, slot, used, '-before-update');
  if (used) players.keep(id, slot, game.save(), '-backup');
  setAuto(false); file = { id, slot }; players.claim(id, slot); players.last = id;
  Object.assign(me, { x: 0, z: 24.5, y: 0, cam: 0, vx: 0, vy: 0, vz: 0, yaw: Math.PI, pitch: 0 }); $('toasts').replaceChildren(); shopKey = '';
  view.refreshChalk(); view.refreshAreas(); view.moveDoors(9);
  if (game.intro) setMode('play'); else intro();
  if (sound.music && !owned(openRooms()).some((t) => t.id === sound.music.id)) sound.music.play(nextTrack(null, openRooms(), prefs.off));
  if (text && !used) toast('Could not read that save', 'Starting over. The damaged copy was kept', 'var(--red)', 'lock');
  else if (game.backPay) toast(`You got ${cash(game.backPay)} in back pay`, 'Some rooms pay more now, so chalk you already sold there was topped up', 'var(--green)', 'pay');
  else if (old) toast('Progress carried over', 'The gym changed in an update. Your money, upgrades and rooms are all here', 'var(--green)', 'sparkle');
}

// ---- moving, aiming, scrubbing ----
function move(dt) {
  const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), r = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), l = Math.hypot(f, r) || 1;
  me.yaw += ((keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0)) * dt * 1.8;
  me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch + ((keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0)) * dt * 1.4));
  const s = Math.sin(me.yaw), c = Math.cos(me.yaw), sp = game.stats.speed / l;
  const grounded = walk(me, (-s * f + c * r) * sp, (-c * f - s * r) * sp, dt, game);
  me.cam += (me.y - me.cam) * (grounded ? 1 - Math.exp(-dt * 14) : 1);
  const v = Math.hypot(me.vx, me.vz);
  if (grounded) me.bob += v * dt * 1.5;
  if (v > 1 && me.bob > nextStep) { sound.step(); nextStep = me.bob + Math.PI; }
  view.camera.position.set(me.x, EYE + me.cam + Math.sin(me.bob * 2) * 0.022 * Math.min(1, v / 4), me.z);
  view.camera.rotation.set(me.pitch, me.yaw, 0, 'YXZ'); view.camera.updateMatrixWorld();
}
let doorNear = null; // the closed door you are standing at, if any
function setAuto(v) { auto = v; $('auto').classList.toggle('on', v); $('autotext').textContent = v ? 'Auto scrub on' : 'Auto scrub off'; }
function findDoor() {
  doorNear = null;
  for (const d of DOORS) if (!game.isOpen(d.b) && Math.hypot(me.x - d.x, me.z - d.z) < 4) doorNear = d.b;
}

const dir = new THREE.Vector3();
function findAim() {
  const o = view.camera.position; view.camera.getWorldDirection(dir);
  let best = null, bt = Infinity;
  const here = roomAt(o.x, o.z).id;
  for (const p of gym.panels) {
    if (p.room !== here) continue;
    const hit = hitWall(p, o, dir); if (!hit || hit.t >= bt) continue;
    bt = hit.t; best = { panel: p.index, area: p.area, ...hit, point: new THREE.Vector3().copy(o).addScaledVector(dir, hit.t) };
  }
  if (!best || gym.islands.some((q) => q.room === here && hitCorner(q, o, dir) < bt)) return null;
  // Height counts from the room's floor, so standing on stairs does not buy extra reach.
  const far = game.stats.reach + STRETCH, under = game.under(gym.panels[best.panel], best.u, best.v);
  best.ids = under.ids; best.need = under.blocked ? under.blocked.need : reachFor(best);
  best.state = best.t > 14 ? 'far' : best.t > far || best.need > far ? 'high' : !game.unlocked[best.area] ? 'locked' : 'ok';
  return best;
}
const reachFor = (a) => Math.hypot(0.9, a.point.y - gym.panels[a.panel].y - EYE); // from as close as you can stand

let puffClock = 0;
function scrub(dt) {
  full = game.bagFull();
  const on = (mouse || (auto && aim?.ids.length > 0)) && aim?.state === 'ok' && !full;
  if (on) {
    swing += dt;
    const ids = aim.ids;
    game.brush(ids, dt);
    for (const id of ids) view.setChalk(id);
    if (ids.length && (puffClock -= dt) < 0) { puffClock = 0.05; const h = gym.holds[ids[Math.floor(Math.random() * ids.length)]]; view.dust(h, 2); view.flakes(h, 2); }
  }
  // How clean is the hold nearest the middle of the brush? Drives the ring round the crosshair and the pitch.
  let near = null, nd = Infinity;
  if (on) for (const id of aim.ids) { const h = gym.holds[id], d = Math.hypot(h.u - aim.u, h.v - aim.v); if (d < nd) { nd = d; near = h; } }
  const done = near ? 1 - game.left[near.id] / game.hardness(near) : 0;
  $('scrubring').style.opacity = near ? 1 : 0; $('scrubarc').setAttribute('stroke-dashoffset', 100 * (1 - done));
  sound.scrub(on && !!near, game.levels.tool, swing, done);
  return on;
}

let hudClock = 0, areaClock = 0, saveClock = 0;
function hud(dt) {
  if ((hudClock -= dt) > 0) return;
  hudClock = 0.08;
  const at = gym.areas.find((a) => a.id === roomAt(me.x, me.z).id) ?? gym.path.at(-1), s = game.stats;
  $('left').textContent = game.remaining.toLocaleString();
  $('where').textContent = game.remaining === 0 ? 'Every hold is clean' : `holds to go, ${game.areaLeft[at.index].toLocaleString()} in ${the(at.name).replace('The ', 'the ')}`;
  $('gymbar').style.width = (1 - game.remaining / gym.holds.length) * 100 + '%';
  $('money').textContent = cash(game.money); $('wallet').classList.toggle('full', full);
  $('fill').setAttribute('transform', `translate(0 ${s.autoSell ? 30 : 84 - 58 * Math.min(1, game.bag / s.bag)})`);
  $('bagtext').textContent = s.autoSell ? 'Chalk sells itself' : full ? 'Bag full! Go sell it' : game.bagValue ? `${cash(game.bagValue)} in the bag` : 'Bag is empty';
  // Once the gym is clean, the way out is the only job left.
  const j = game.remaining === 0 && !game.free ? { text: game.key ? 'Unlock the front doors and get out' : 'Get the key from the office behind The Tower', goal: 1, now: () => 0, pay: 0, icon: game.key ? 'door' : 'key' } : game.job(); $('job').hidden = !j;
  if (j) {
    const n = Math.min(j.goal, j.now(game));
    if ($('jobt').textContent !== j.text) { $('jobt').textContent = j.text; $('jobi').innerHTML = icon(j.icon); }
    $('jobb').style.width = (n / j.goal) * 100 + '%'; $('jobp').firstChild.textContent = `${n.toLocaleString()} of ${j.goal.toLocaleString()}`; $('jobp').lastChild.textContent = j.pay ? cash(j.pay) : '';
  }
  $('combo').style.opacity = game.combo > 2 ? 1 : 0;
  if (game.combo > 2) { $('combon').textContent = game.combo; $('combox').textContent = `x${game.comboBonus().toFixed(2)} money`; $('ring').setAttribute('stroke-dashoffset', 176 * (1 - game.comboClock / COMBO_TIME)); }
  if (kitTool !== game.levels.tool) { kitTool = game.levels.tool; $('kiti').innerHTML = icon('tool' + kitTool); }
  drawRoute();
  const next = game.nextArea(), canBuy = UPGRADES.some((u) => game.price(u.id) <= game.money);
  $('hint').textContent = atKey() ? 'Press E to take the key' : atExit() ? (game.key ? 'Press E to unlock the doors' : 'Locked until January. The spare key is in the office behind The Tower')
    : doorNear === 'office' ? `Locked. Opens when all ${gym.holds.length.toLocaleString()} holds are clean`
    : doorNear ? (next.id !== doorNear ? `Open ${the(next.name)} first` : game.short(next) ? `Clean ${game.short(next).toLocaleString()} more holds in ${the(game.before(next).name)} to open this` : game.areaPrice(next) <= game.money ? `Press E to open ${the(next.name)}${game.areaPrice(next) < next.cost ? ' for all the money you have' : ''}` : `${next.name} costs ${cash(game.areaPrice(next))}. Short? Press Q and sell an upgrade`)
    : full ? `Bag full. Sell at the ${roomAt(me.x, me.z).id === 'front' ? 'front desk' : 'green chalk drop in this room'}` : aim?.state === 'high' && mouse ? tooHigh()
    : canBuy && game.time < 900 && !game.bagValue ? 'You can afford an upgrade. Press Q' : game.scrubbed < 1 ? 'Hold click on a chalky hold, or press F to scrub by itself' : '';
}
function tooHigh() {
  const need = aim.need;
  return need > game.stats.reach + STRETCH ? `Out of reach. You need ${gearFor(Math.min(MAX_GRADE, gradeFor(need)))}` : 'Too far. Step closer';
}
let kitTool = -1, routeKey = '';
// The card for the route under your brush: grade, name and one dot per hold, bottom to top.
function drawRoute() {
  let best = null, bd = 0.6;
  if (aim && aim.t < 12) for (const h of gym.panels[aim.panel].holds) { const d = Math.hypot(h.u - aim.u, h.v - aim.v); if (d < bd && h.route >= 0) { bd = d; best = gym.routes[h.route]; } }
  $('route').hidden = !best;
  if (!best) { routeKey = ''; return; }
  const bits = best.holds.map((id) => (game.left[id] <= 0 ? 1 : 0)), short = game.stats.reach < Math.max(...best.holds.map((id) => gym.holds[id].need)), key = best.id + ':' + bits.join('') + short + game.stats.pay;
  if (key === routeKey) return;
  routeKey = key;
  $('rgrade').style.background = hex(best.color); $('rgrade').textContent = 'V' + best.grade; $('rname').textContent = bits.includes(0) ? best.name : `${best.name}, clean`;
  $('rinfo').textContent = !bits.includes(0) ? 'Bonus paid' : short ? `Needs ${gearFor(best.grade)}` : `Clean it all for ${cash(game.routeBonus(best))}`; $('rinfo').classList.toggle('short', short && bits.includes(0));
  $('rpips').style.setProperty('--rc', hex(best.color)); $('rpips').replaceChildren(...bits.map((b) => make('i', b ? 'on' : '')));
}

const frames = [];
function autoQuality(dt) {
  if (!prefs.auto || prefs.quality === 'low' || document.hidden) return;
  frames.push(dt); if (frames.length < 150) return;
  const avg = frames.slice(30).reduce((a, b) => a + b, 0) / 120; frames.length = 0;
  if (avg < 1 / 28) return;
  prefs.quality = prefs.quality === 'high' ? 'medium' : 'low'; $('qual').value = prefs.quality; view.setQuality(prefs.quality); keep();
  toast('Graphics turned down', 'To keep the game smooth. You can change this in the pause menu.');
}

let last = 0, idle = 0, ready, readyFor; // ready: the room you could open now, if any
function step(dt) {
  if (mode === 'play') {
    move(dt); aim = findAim();
    const on = scrub(dt);
    game.tick(dt);
    if (!game.stats.autoSell && game.bagValue > 0 && canSell(me.x, me.z)) game.sell();
    findDoor(); view.mood(dt, me.x, me.z); view.drawTool(dt, aim, on, swing); hud(dt);
  } else if (mode === 'shop') { game.tick(dt); drawShop(); hud(dt); }
  else if (mode === 'credits') roll(dt);
  else if (mode === 'scene') { const c = view.camera.position; view.mood(dt, c.x, Math.min(35, c.z)); scene?.step(dt); }
  else if (mode === 'start') {
    idle += dt * 0.06; const c = view.camera; c.position.set(Math.sin(idle) * 19, 4.2, Math.cos(idle) * 9 + 14); c.lookAt(Math.sin(idle * 0.7) * 24, 3.4, -30); view.ring.visible = false;
  }
  view.daylight(scene ? scene.time : game.time); view.entrance.step(dt, game.key); view.moveDoors(dt); view.stepPops(dt); view.drawPeople(mode === 'play' || mode === 'shop' ? dt : 0, !scene && mode !== 'start'); view.stepParticles(dt);
  { const a = game.nextArea(), now = a && !game.short(a) ? a.id : null; if (now !== ready) { if (now && file && readyFor === file) toast(`${a.name} can be opened`, `You cleaned enough of ${the(game.before(a).name)}. It costs ${cash(a.cost)}`, ROOM_COLOR[now], 'door'); ready = now; readyFor = file; view.refreshAreas(); } readyFor = file; }
  if ((areaClock -= dt) < 0 && dirtyAreas) { areaClock = 1; dirtyAreas = false; for (const p of view.areaPaint) p(); }
  if ((saveClock += dt) > 5 && mode !== 'start') { saveClock = 0; save(); }
}
function frame(t) {
  requestAnimationFrame(frame);
  const raw = (t - last) / 1000, dt = Math.min(0.1, Math.max(0, raw)); last = t;
  step(dt); view.render();
  if (mode === 'play' && raw < 0.5) autoQuality(raw);
}

// Wait for the saves in your account. Never start without them: an empty start would look like lost progress.
async function goOnline() {
  drawStart(); const slow = setTimeout(() => { cloud = 'slow'; drawStart(); }, 10000);
  try {
    for (let i = 0; i < 100 && !window.claude?.use; i++) await new Promise((r) => setTimeout(r, 100));
    setUpDesktop(window.claude, $('install')).catch(console.warn);
    const c = await connect(window.claude); cloud = c ? 'on' : 'lost';
    if (c) {
      players.store = c; const send = () => { save(); c.pump(true); };
      document.addEventListener('visibilitychange', () => { if (document.hidden) send(); }); addEventListener('pagehide', send); addEventListener('dusty-save', () => c.pump(true));
      window.claude.hot?.snapshot?.(() => { send(); return {}; });
    }
  } catch (e) { console.error(e); cloud = 'lost'; }
  clearTimeout(slow); drawStart();
}
function boot() {
  try { view = new View($('c'), gym, game); } catch (err) {
    $('entry').replaceChildren(make('p', '', 'This browser cannot draw 3D')); console.error(err); return;
  }
  if (prefs.quality !== 'high') view.setQuality(prefs.quality);
  if (account) {
    const send = () => { save(); players.store.pump?.(true); }; // whatever is unsaved goes up when you look away or leave
    document.addEventListener('visibilitychange', () => { if (document.hidden) send(); }); addEventListener('pagehide', send); addEventListener('dusty-save', () => players.store.pump?.(true));
    if (account.here) enterAccount(); else drawStart();
  } else if (online) goOnline(); else { const last1 = players.last; if (last1) signIn(last1); else drawStart(); } // straight back to your files, or your password
  requestAnimationFrame((t) => { last = t; frame(t); });
}
setTimeout(boot, 30); // let the start screen paint first
if (['127.0.0.1', 'localhost'].includes(location.hostname)) window.chalk = { play, intro, get scene() { return scene; }, sound, players, openFile, game, gym, me, KINDS, step, setMode, get view() { return view; }, hold: (v) => { mouse = v; }, get aim() { return aim; }, get mode() { return mode; } }; // for testing
