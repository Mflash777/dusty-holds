// The rules of the game, with no graphics, so tests and the pacing bot can run them.
import { KINDS, DESK, ROOM, STAIRS, roomAt, groundY, nextDoor, keepOut } from './gym.js';
import { walk, standOff, around } from './body.js';
import { JOBS, jobAfterUpdate } from './jobs.js';
import { ACHIEVEMENTS } from './achievements.js';
import { PRIZES } from './climb.js';
import { UPGRADES, UPGRADE, costOf, lockedBy, nextReach, statsFor, upgradeLevels, keptBy, RESALE, TROPHY_CASH } from './economy.js';

export const SAVE_VERSION = 6;
export const COMBO_TIME = 3;
// How much of a room has to be clean before the next one can be opened.
export const ENOUGH = 0.75;
// From the Boulder Hall on, every quarter of a room you clean pays a bonus and teaches you its holds, so
// you and your helpers scrub faster in there. The speed is worked out from the clean holds.
export const MARKS = [0.25, 0.5, 0.75];
const MARKS_FROM = 3; // the first three rooms go quickly enough without
export const KNOW_HOW = 0.1;
const MARK_BONUS = 0.06;
// In `got`: this room owes you nothing more. The first three rooms count one higher, because for a day they
// were written down as 4 without paying anything.
const DONE = MARKS.length + 1, doneAt = (area) => DONE + (area.step < MARKS_FROM ? 1 : 0);
export const STRETCH = 0.12; // a little give, so a hold right at the edge of your reach still counts
export const GOLD_BONUS = 25, SILVER_BONUS = 8;
const GEAR_BONUS = 40, FINISH_BONUS = 0.2;
const ROUTE_BONUS = 0.5, FLASH_BONUS = 1.5; // a flash is a whole route cleaned in one combo
const TOTALS = ['money', 'bag', 'bagValue', 'time', 'earned', 'best', 'golds', 'silvers', 'sales', 'scrubbed', 'routes', 'flashes', 'topGrade', 'helped', 'season', 'jobs', 'paid', 'owed', 'gear', 'trophies', 'key', 'free', 'intro'];

// The rooms every save had before saves listed their own.
const NINE_ROOMS = [['front', 800], ['kids', 550], ['training', 1141], ['mid', 1700], ['loft', 950], ['night', 1050], ['great', 2900], ['pit', 1609], ['cave', 1300]];

// What each room's chalk paid before saves wrote their own rates down.
const OLD_RATES = { front: 1, kids: 2.6, training: 6, mid: 15, loft: 30, night: 55, garden: 75, great: 100, pit: 170, cave: 260, tower: 2000 };

export class Game {
  constructor(gym, emit = () => {}) {
    this.gym = gym;
    this.emit = emit;
    this.restart();
  }
  // Back to the very first minute.
  restart() {
    this.tut = 0;
    Object.assign(this, { time: 0, earned: 0, best: 0, golds: 0, silvers: 0, sales: 0, scrubbed: 0, routes: 0, flashes: 0, topGrade: 0, helped: 0, season: 1, jobs: 0, paid: 0, owed: [], gear: [], trophies: [], intro: 0 });
    this.fresh();
  }

  // Everything that starts over each season.
  fresh() {
    const { gym } = this;
    this.levels = Object.fromEntries(UPGRADES.map((u) => [u.id, 0]));
    this.spent = {}; // what each level of each upgrade really cost you
    this.climbs = []; // problems topped in the climbing room
    this.prizes = []; // the ones that have paid you. Kept apart, so a climb topped before prizes existed still pays
    this.income = {}; // what each room's holds have paid you
    this.got = {}; // how many of each room's bonuses you have had. Saves from before this was kept have none
    this.backPay = 0; // paid out when this save was opened, because an update raised a room's rate
    this.unlocked = gym.areas.map((a) => a.index === 0);
    this.left = Float32Array.from(gym.holds, (h) => this.hardness(h)); // chalk still on each hold
    this.areaLeft = gym.areas.map((a) => a.count);
    this.routeLeft = gym.routes.map((q) => q.holds.length);
    this.remaining = gym.holds.length;
    this.runs = new Map(); // route -> [combo it was started in, holds cleaned in that combo]
    Object.assign(this, { money: 0, bag: 0, bagValue: 0, combo: 0, comboClock: 0, comboId: 0, trophyClock: 0, helpers: [], claimed: new Set(), key: 0, free: 0 });
    this.stats = this.statsWith();
  }

  newSeason() {
    if (this.remaining > 0) return false;
    this.season++; this.intro = 0; // the story starts over too
    this.fresh();
    this.emit('season', { season: this.season });
    return true;
  }

  // The office is the last room. It has no holds: it opens when everything else is clean.
  isOpen(id) { return id === 'office' ? this.remaining === 0 : !!this.unlocked[this.gym.areas.findIndex((a) => a.id === id)]; }
  takeKey() { if (this.remaining > 0 || this.key) return false; this.key = 1; this.emit('key'); return true; }
  escape() { if (!this.key || this.remaining > 0) return false; this.free = 1; this.checkTrophies(); return true; }

  // Jobs are done in order, one at a time, and pay out by themselves.
  job() { return JOBS[this.jobs] ?? null; }
  checkJob() {
    while (this.jobs < this.paid && !this.owed.includes(this.jobs)) this.jobs++; // paid before an update added a room
    const j = this.job();
    if (!j || j.now(this) < j.goal) return;
    this.jobs++;
    this.gain(j.pay);
    this.emit('job', { job: j });
  }

  statsWith(change = {}) { return statsFor({ ...this.levels, ...change }, this.season, this.trophies.length); }

  // Achievements can be earned in any order. Returns the new ones.
  checkTrophies(quiet = false) {
    const won = ACHIEVEMENTS.filter((a) => !this.trophies.includes(a.id) && a.now(this) >= a.goal);
    if (!won.length) return won;
    this.trophies.push(...won.map((a) => a.id));
    this.stats = this.statsWith();
    if (!quiet) for (const a of won) { const prize = this.trophyPrize(); this.gain(prize); this.emit('trophy', { trophy: a, prize }); }
    return won;
  }

  // Achievements come in any order, so their cash follows how far you are: a share of the next room's price.
  trophyPrize() { return Math.round((this.nextArea() ?? this.gym.path.at(-1)).cost * TROPHY_CASH); }

  routeBonus(route) { return route.worth * (ROUTE_BONUS + 0.05 * route.grade) * this.stats.pay; }

  hardness(h) { return KINDS[h.kind].chalk * 2 * this.gym.areas[h.area].tough * this.gym.panels[h.panel].ramp; }
  // How many quarters of a room are clean, and how much faster that makes scrubbing in it.
  marks(area) {
    if (area.step < MARKS_FROM) return 0;
    const clean = area.count - this.areaLeft[area.index];
    return MARKS.filter((m) => clean >= Math.ceil(area.count * m)).length;
  }
  // The quarter bonuses of a spotless room that you never got, because you cleaned it before they existed.
  missed(area) { return area.step < MARKS_FROM ? 0 : Math.max(0, MARKS.length - (this.got[area.id] ?? 0)) * area.worth * MARK_BONUS * this.stats.pay; }
  // You walked into a room. If it is spotless and was never celebrated, do that now, with the money you missed.
  enter(area) {
    if (this.areaLeft[area.index] > 0 || this.got[area.id] === doneAt(area)) return false;
    // The first three rooms have no quarter bonuses, but an old save gets the same share for them, so every room pays.
    const bonus = area.step < MARKS_FROM ? MARKS.length * area.worth * MARK_BONUS * this.stats.pay : this.missed(area);
    this.got[area.id] = doneAt(area);
    this.gain(bonus); this.took(area, bonus);
    this.emit('area-done', { area, bonus, late: true });
    return true;
  }
  knowHow(area) { return 1 + KNOW_HOW * this.marks(area); }
  comboBonus() { return Math.min(this.stats.comboMax, 1 + this.combo * 0.02); }
  canReach(h) { return h.need <= this.stats.reach + STRETCH; }

  // What the brush does at (u, v) on a wall: the holds it cleans, and the hold that is too high for
  // it, if that is what you are pointing at. The ring, the hint and the scrubbing all use this.
  under(panel, u, v) {
    const ids = [], size = this.stats.radius; let blocked = null, near = Infinity, pointed = null;
    for (const h of panel.holds) {
      if (this.left[h.id] <= 0) continue;
      const d = Math.hypot(h.u - u, h.v - v); if (d >= size + h.r * 0.6) continue;
      if (this.canReach(h)) ids.push(h.id); else blocked ??= h;
      if (d < h.r && d < near) { near = d; pointed = h; }
    }
    if (pointed ? this.canReach(pointed) : ids.length) blocked = null; else if (pointed) blocked = pointed;
    return { ids: blocked ? [] : ids, blocked };
  }

  bagFull() { return !this.stats.autoSell && this.bag >= this.stats.bag; }

  // Scrub these holds for dt seconds. Returns 'full' when the bag has no room.
  brush(ids, dt, power = this.stats.power, byHelper = false) {
    if (!byHelper && this.bagFull()) return 'full';
    for (const id of ids) {
      const h = this.gym.holds[id];
      if (this.left[id] <= 0 || !this.unlocked[h.area]) continue;
      if (!byHelper && this.combo) this.comboClock = COMBO_TIME; // scrubbing a tough hold keeps the combo alive
      this.left[id] = Math.max(0, this.left[id] - power * this.knowHow(this.gym.areas[h.area]) * dt);
      if (this.left[id] === 0) this.cleaned(h, byHelper);
    }
    return 'ok';
  }

  cleaned(h, byHelper) {
    const area = this.gym.areas[h.area], chalk = KINDS[h.kind].chalk;
    if (!byHelper) { this.combo++; this.comboClock = COMBO_TIME; this.best = Math.max(this.best, this.combo); }
    let value = chalk * area.pay * this.gym.panels[h.panel].ramp * this.stats.pay * (byHelper ? 1 : this.comboBonus());
    this.scrubbed++;
    if (byHelper) this.helped++;
    else if (h.route >= 0) { const run = this.runs.get(h.route); if (run?.[0] === this.comboId) run[1]++; else this.runs.set(h.route, [this.comboId, 1]); }
    if (h.gold) { value *= GOLD_BONUS; this.golds++; }
    if (h.silver) { value *= SILVER_BONUS; this.silvers++; }
    if (h.gear >= 0 && !this.gear.includes(h.gear)) {
      this.gear.push(h.gear);
      const bonus = GEAR_BONUS * area.pay * this.stats.pay;
      this.gain(bonus); this.took(area, bonus);
      this.emit('gear', { hold: h, bonus });
    }
    this.took(area, value);
    if (byHelper || this.stats.autoSell) this.gain(value);
    else { this.bag += chalk; this.bagValue += value; }
    this.remaining--;
    const marks = this.marks(area);
    this.areaLeft[h.area]--;
    this.emit('clean', { hold: h, value, byHelper });
    if (h.route >= 0 && --this.routeLeft[h.route] === 0) {
      const route = this.gym.routes[h.route], run = this.runs.get(h.route), flash = !byHelper && run[1] === route.holds.length;
      const bonus = this.routeBonus(route) * (flash ? FLASH_BONUS : 1);
      this.routes++;
      if (flash) this.flashes++;
      this.topGrade = Math.max(this.topGrade, route.grade);
      this.gain(bonus); this.took(area, bonus);
      this.emit('route', { route, bonus, flash, hold: h, byHelper });
    }
    if (this.marks(area) > marks) {
      const bonus = area.worth * MARK_BONUS * this.stats.pay;
      this.got[area.id] = (this.got[area.id] ?? 0) + 1;
      this.gain(bonus); this.took(area, bonus);
      this.emit('mark', { area, mark: marks + 1, bonus });
    }
    if (this.areaLeft[h.area] === 0) {
      const bonus = area.worth * FINISH_BONUS * this.stats.pay + this.missed(area);
      this.got[area.id] = doneAt(area);
      this.gain(bonus); this.took(area, bonus);
      this.emit('area-done', { area, bonus });
    }
    if (this.remaining === 0) { this.sell(); this.emit('win'); }
  }

  gain(v) { this.money += v; this.earned += v; }

  // You topped a climb. Returns what it paid: its prize the first time, then nothing.
  topClimb(id) {
    if (!this.climbs.includes(id)) this.climbs.push(id);
    if (this.prizes.includes(id)) return 0;
    this.prizes.push(id); this.gain(PRIZES[id]);
    return PRIZES[id];
  }
  took(area, v) { this.income[area.id] = (this.income[area.id] ?? 0) + v; }

  // Saves from before `income` was kept: work it out from the clean holds and routes, at today's rates.
  guessIncome() {
    const helped = this.scrubbed ? Math.min(1, this.helped / this.scrubbed) : 0, combo = helped + ((1 - helped) * (1 + this.stats.comboMax)) / 2, sum = {};
    const add = (area, v) => { sum[area.id] = (sum[area.id] ?? 0) + v * this.stats.pay; };
    for (const h of this.gym.holds) if (this.left[h.id] <= 0) { const a = this.gym.areas[h.area]; add(a, KINDS[h.kind].chalk * a.pay * this.gym.panels[h.panel].ramp * combo * (h.gold ? GOLD_BONUS : h.silver ? SILVER_BONUS : 1)); }
    this.gym.routes.forEach((q, i) => { if (!this.routeLeft[i]) add(this.gym.areas[q.area], this.routeBonus(q) / this.stats.pay); });
    for (const a of this.gym.areas) if (!this.areaLeft[a.index]) add(a, a.worth * FINISH_BONUS);
    return sum;
  }
  // When an update raises what a room pays, chalk you already sold from it is topped up to the new rate.
  payBack(rates, income) {
    this.income = income ?? this.guessIncome();
    for (const a of this.gym.areas) {
      const up = a.pay / (rates[a.id] ?? a.pay), got = this.income[a.id] ?? 0;
      if (!got || up === 1) continue;
      const before = income ? got : got / up;
      this.income[a.id] = before * up;
      if (up > 1) this.backPay += Math.round(before * (up - 1));
    }
    this.gain(this.backPay);
  }

  sell() {
    const v = this.bagValue;
    this.gain(v);
    this.bag = this.bagValue = 0;
    if (v > 0) { this.sales++; this.emit('sell', { value: v }); }
    return v;
  }

  // Holds are finite, so you could spend everything and have nothing left to clean.
  // Then the next thing you need, a longer reach or the next area, costs whatever you have left.
  rescue() {
    if (this.bagValue > 0 || this.remaining === 0) return null;
    let tooHigh = false;
    for (const h of this.gym.holds) {
      if (this.left[h.id] <= 0 || !this.unlocked[h.area]) continue;
      if (this.canReach(h)) return null;
      tooHigh = true;
    }
    if (tooHigh) return nextReach(this.levels);
    const a = this.nextArea();
    return a ? a.id : null;
  }

  price(id) {
    const u = UPGRADE[id], level = this.levels[id];
    if (level >= u.max || lockedBy(id, this.levels)) return Infinity;
    const p = costOf(u, level);
    return id === nextReach(this.levels) && this.money < p && this.rescue() === id ? this.money : p;
  }

  buy(id) {
    const p = this.price(id);
    if (!(p <= this.money)) return false;
    this.money -= p;
    (this.spent[id] ??= [])[this.levels[id]] = p;
    this.levels[id]++;
    this.stats = this.statsWith();
    if (this.stats.autoSell) this.sell();
    this.emit('buy', { id });
    return true;
  }

  // Selling takes off the newest level and pays back 80% of what it cost you.
  resale(id) { const l = this.levels[id] - 1; return l < 0 ? 0 : Math.floor((this.spent[id]?.[l] ?? costOf(UPGRADE[id], l)) * RESALE); }
  sellBack(id) {
    if (keptBy(id, this.levels)) return false;
    const value = this.resale(id);
    this.levels[id]--; this.spent[id]?.splice(this.levels[id]);
    this.money += value; // not earned: it was yours already
    this.stats = this.statsWith();
    while (this.helpers.length > this.stats.helpers) this.release(this.helpers.pop());
    this.emit('resale', { id, value });
    return true;
  }

  nextArea() { return this.gym.path.find((a) => !this.unlocked[a.index]) ?? null; }
  // How many holds are still to clean in the room before this one, and which room that is.
  before(a) { return this.gym.path[a.step - 1]; }
  short(a) { const b = this.before(a); return b ? Math.max(0, Math.ceil(b.count * ENOUGH) - (b.count - this.areaLeft[b.index])) : 0; }
  // With nothing left to clean and too little money, the next room takes whatever you have.
  areaPrice(a) { return this.money < a.cost && this.rescue() === a.id ? this.money : a.cost; }

  unlockNext() {
    const a = this.nextArea();
    if (!a || this.short(a) > 0) return false;
    const p = this.areaPrice(a);
    if (p > this.money) return false;
    this.money -= p;
    this.unlocked[a.index] = true;
    this.emit('unlock', { area: a });
    return true;
  }

  tick(dt) {
    this.time += dt;
    this.checkJob();
    if (this.combo && (this.comboClock -= dt) <= 0) { this.combo = 0; this.comboId++; }
    if ((this.trophyClock -= dt) <= 0) { this.trophyClock = 0.5; this.checkTrophies(); }
    while (this.helpers.length < this.stats.helpers) {
      this.helpers.push({ x: DESK.x + (this.helpers.length % 5) - 2, z: DESK.z - 2, y: 0, vx: 0, vz: 0, vy: 0, stuck: 0, ghost: 0, target: -1, busy: 0, working: false });
    }
    for (const w of this.helpers) this.tickHelper(w, dt);
    // Nobody stands inside anybody else, you included.
    this.helpers.forEach((w, i) => { for (const o of [this.you, ...this.helpers.slice(0, i)]) { if (!o || w.ghost > 0 || Math.abs(o.y - w.y) > 1) continue; const dx = w.x - o.x, dz = w.z - o.z, d = Math.hypot(dx, dz) || 0.01; if (d < 0.5) { const push = Math.min(0.5 - d, dt * 2); w.x += ((dx || 0.01) / d) * push; w.z += (dz / d) * push; } } });
  }

  tickHelper(w, dt) {
    if (w.target >= 0 && this.left[w.target] <= 0) this.release(w);
    if (w.target < 0) {
      if ((w.wait = (w.wait ?? 0) - dt) > 0) return;
      w.target = this.nearestDirty(w.x, w.z);
      if (w.target < 0) { w.wait = 1; w.working = false; w.vx = w.vz = 0; return; }
      this.claimed.add(w.target);
      w.busy = 0.6; // time to line up the brush, however strong it is
    }
    const h = this.gym.holds[w.target], p = this.gym.panels[h.panel];
    const out = Math.max(Math.max(0, Math.sin(p.tilt)) * 1.9 + 0.7, standOff(p, h.u) + 0.12);
    const tx = p.x + p.right[0] * h.u + Math.sin(p.yaw) * out, tz = p.z + p.right[2] * h.u + Math.cos(p.yaw) * out;
    // Walk to the near side of the next door, then straight through it.
    let gx = tx, gz = tz;
    const here = roomAt(w.x, w.z);
    const gate = (d, id) => { const s = id === d.b ? d.dir * (ROOM[d.b].y ? STAIRS + 0.6 : 1.2) : -d.dir * 1.2; return d.axis === 'x' ? [d.at + s, d.c] : [d.c, d.at + s]; };
    if (w.out && Math.hypot(w.out[0] - w.x, w.out[1] - w.z) < 0.4) w.out = null;
    if (w.out) [gx, gz] = w.out; // clear the doorway before turning
    else if (here.id !== p.room) {
      const d = nextDoor(here.id, p.room), near = gate(d, here.id), lane = d.b + here.id;
      w.lined = w.lane === lane && (w.lined || Math.hypot(near[0] - w.x, near[1] - w.z) < 0.3); w.lane = lane;
      if (w.lined) { w.out = gate(d, d.a === here.id ? d.b : d.a); w.lane = null; }
      [gx, gz] = w.out ?? near;
    } else if (here.y && Math.abs(w.x) < 30 + STAIRS + 0.5 && Math.abs(w.z - gate(nextDoor(here.id, 'front'), here.id)[1]) < 2.5) [gx, gz] = gate(nextDoor(here.id, 'front'), here.id);
    const dx = gx - w.x, dz = gz - w.z, d = Math.hypot(dx, dz), there = gx === tx && gz === tz, top = this.stats.speed * this.stats.helperSpeed;
    let wx = dx / (d || 1), wz = dz / (d || 1), pace = Math.min(top, d * 6);
    if (there && d < 0.12) pace = 0;
    const via = d > 0.6 && !w.out && !(w.ghost > 0) && around(w, gx, gz);
    if (via) { const e = Math.hypot(via[0] - w.x, via[1] - w.z) || 1; wx = (via[0] - w.x) / e; wz = (via[1] - w.z) / e; pace = top; }
    // Walk round islands, not through them.
    for (const isle of this.gym.islands) {
      if (w.ghost > 0 || isle.room !== here.id || Math.hypot(isle.x - w.x, isle.z - w.z) > 9) continue;
      const free = keepOut(isle, w.x + wx * 0.25, w.z + wz * 0.25, 0.42); if (!free || d < 0.5) continue;
      w.way ||= free.along[0] * dx + free.along[1] * dz < 0 ? -1 : 1; wx = free.along[0] * w.way; wz = free.along[1] * w.way; // keep going the same way round
    }
    // Bumped into something: sidestep it. Still stuck after a few seconds: squeeze straight past.
    if (w.side > 0) { w.side -= dt; [wx, wz] = [wx * 0.2 - wz * w.turn, wz * 0.2 + wx * w.turn]; }
    const ox = w.x, oz = w.z; w.ghost -= dt;
    walk(w, wx * pace, wz * pace, dt, this, !(w.ghost > 0));
    if (pace > 0.8 && Math.hypot(w.x - ox, w.z - oz) < pace * dt * 0.3) {
      w.stuck += dt; if (w.stuck > 0.25 && !(w.side > 0)) { w.turn = w.turn === 1 ? -1 : 1; w.side = 0.45; }
      if (w.stuck > 2.5) { w.ghost = 2.5; w.stuck = 0; }
    } else w.stuck = Math.max(0, w.stuck - dt * 0.25);
    // Moving but getting nowhere, such as back and forth between two obstacles, counts as stuck too.
    if (w.goal !== gx + gz * 1000 || d < w.closest - 0.3) { w.goal = gx + gz * 1000; w.closest = d; w.idle = 0; }
    else if (!(there && d < 0.6) && !(w.ghost > 0) && (w.idle += dt) > 7) { w.ghost = 2.5; w.idle = 0; w.closest = d; }
    w.working = there && d < 0.6;
    if (!w.working) { if (Math.hypot(w.vx, w.vz) > 0.3) w.heading = Math.atan2(w.vx, w.vz); return; }
    w.heading = Math.atan2(h.x - w.x, h.z - w.z);
    if ((w.busy -= dt) <= 0) this.brush([w.target], dt, this.stats.power * this.stats.helperPower, true);
  }

  release(w) { w.way = w.side = 0; this.claimed.delete(w.target); w.target = -1; }

  nearestDirty(x, z) {
    let best = -1, bd = Infinity;
    for (const h of this.gym.holds) {
      if (this.left[h.id] <= 0 || !this.unlocked[h.area] || this.claimed.has(h.id)) continue;
      const d = (h.x - x) ** 2 + (h.z - z) ** 2 + h.y * 0.3 + h.area * 1e6; // easiest open area first, then nearest
      if (d < bd) { bd = d; best = h.id; }
    }
    return best;
  }

  save() {
    let bits = '';
    for (let i = 0; i < this.left.length; i += 4) {
      let n = 0;
      for (let b = 0; b < 4; b++) if (i + b < this.left.length && this.left[i + b] <= 0) n |= 1 << b;
      bits += n.toString(16);
    }
    const totals = Object.fromEntries(TOTALS.map((k) => [k, this[k]]));
    return JSON.stringify({ v: SAVE_VERSION, bits, ...totals, levels: this.levels, spent: this.spent, income: this.income, got: this.got, tut: this.tut, climbs: this.climbs, prizes: this.prizes, rates: Object.fromEntries(this.gym.areas.map((a) => [a.id, a.pay])), unlocked: this.unlocked, layout: this.layout(), at: Date.now() });
  }

  // Every save says which rooms it was made for and how many holds each had. When an update changes the
  // gym, load() sees the difference and carries the progress over by itself.
  layout() { return this.gym.areas.map((a) => [a.id, a.count]); }

  // Older versions had other layouts. Keep money, upgrades and roughly how much of each part was clean.
  upgradeSave(s) {
    const old = Array.isArray(s.layout) ? s.layout : s.v === 1
      ? [['front', 250], ['front', 650], ['training', 792], ['mid', 800], ['cave', 1500], ['night', 1292], ['great', 4716]]
      : s.v >= 5 ? NINE_ROOMS
      : s.v === 4 ? [['front', 600], ['kids', 450], ['training', 1041], ['mid', 1200], ['loft', 850], ['night', 900], ['great', 2400], ['pit', 1459], ['cave', 1100]]
      : s.v === 3 ? [['front', 600], ['kids', 450], ['training', 1041], ['mid', 1200], ['loft', 850], ['night', 900], ['great', 2400], ['cave', 1100], ['pit', 1459]]
      : [['front', 250], ['kids', 450], ['front', 500], ['training', 792], ['loft', 800], ['mid', 800], ['cave', 1300], ['pit', 1300], ['night', 1292], ['great', 2516]];
    if (typeof s.bits !== 'string' || s.bits.length !== Math.ceil(old.reduce((n, o) => n + o[1], 0) / 4) || !s.levels || !Array.isArray(s.unlocked) || !Array.isArray(s.gear)) return null;
    const areas = this.gym.areas, clean = new Uint8Array(this.left.length), tally = {}, gear = new Set();
    let first = 0, furthest = 0;
    old.forEach(([id, count], i) => {
      const t = (tally[id] ??= [0, 0]), at = areas.findIndex((a) => a.id === id); // -1 if that room is gone
      for (let k = first; k < first + count; k++) t[0] += (parseInt(s.bits[k >> 2], 16) >> (k & 3)) & 1;
      t[1] += count; first += count;
      if (s.unlocked[i]) furthest = Math.max(furthest, areas[at]?.step ?? 0);
      for (const g of [0, 1]) if (at >= 0 && s.gear.includes(i * 2 + g)) gear.add(at * 2 + g);
    });
    // Rooms that did not change keep every single hold. Only a room that did is carried over by its share.
    const same = new Set(); let from = 0;
    if (Array.isArray(s.layout)) for (const [id, count] of old) {
      const a = areas.find((q) => q.id === id);
      if (a?.count === count) { same.add(id); for (let k = 0; k < count; k++) clean[a.first + k] = (parseInt(s.bits[(from + k) >> 2], 16) >> ((from + k) & 3)) & 1; }
      from += count;
    }
    for (const a of areas) if (tally[a.id] && !same.has(a.id)) clean.fill(1, a.first, a.first + Math.floor((tally[a.id][0] / tally[a.id][1]) * a.count));
    let bits = '';
    for (let i = 0; i < clean.length; i += 4) bits += (clean[i] | (clean[i + 1] << 1) | (clean[i + 2] << 2) | (clean[i + 3] << 3)).toString(16);
    // Rooms open in order, so everything up to the furthest one stays open. A room added since then starts shut.
    return { ...s, v: SAVE_VERSION, levels: s.v < 6 ? upgradeLevels(s.levels) : s.levels, sales: s.sales ?? 1, routes: s.routes ?? 0, flashes: s.flashes ?? 0, topGrade: s.topGrade ?? 0, helped: s.helped ?? 0, trophies: Array.isArray(s.trophies) ? s.trophies : [], bits, unlocked: areas.map((a) => a.step <= furthest && (s.v < 6 || !!tally[a.id])), gear: [...gear], ...(s.v < 6 ? { jobs: -1 } : jobAfterUpdate(s, old.map((o) => o[0]))) };
  }

  // Returns false, changing nothing, if the save is damaged or from another version.
  load(text) {
    let s;
    try { s = JSON.parse(text); } catch { return false; }
    if (!s || typeof s !== 'object') return false;
    const blank = { sales: 1, season: 1, gear: [], trophies: [], owed: [] };
    for (const k of TOTALS) if (s[k] === undefined && !['money', 'time', 'jobs'].includes(k)) s[k] = blank[k] ?? 0; // counters added since it was saved
    const num = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
    if (s.v === SAVE_VERSION) s.layout ??= NINE_ROOMS;
    const moved = s.v === SAVE_VERSION && Array.isArray(s.layout) && JSON.stringify(s.layout) !== JSON.stringify(this.layout());
    if ([1, 2, 3, 4, 5].includes(s.v) || moved) s = this.upgradeSave(s);
    if (s?.levels) for (const u of UPGRADES) s.levels[u.id] ??= 0; // upgrades added since
    if (!s || s.v !== SAVE_VERSION || typeof s.bits !== 'string' || !/^[0-9a-f]*$/.test(s.bits) || s.bits.length !== Math.ceil(this.left.length / 4)) return false;
    if (![s.money, s.bag, s.bagValue, s.time, s.earned, s.best, s.golds, s.silvers, s.sales, s.scrubbed, s.routes, s.flashes, s.topGrade, s.helped, s.season, s.key, s.free, s.intro].every(num) || !(s.jobs >= -1)) return false;
    if (!Array.isArray(s.unlocked) || s.unlocked.length !== this.unlocked.length || !Array.isArray(s.gear) || !Array.isArray(s.trophies) || !Array.isArray(s.owed) || !num(s.paid) || !s.levels) return false;
    if (!UPGRADES.every((u) => Number.isInteger(s.levels[u.id]) && s.levels[u.id] >= 0 && s.levels[u.id] <= u.max)) return false;
    for (const k of TOTALS) this[k] = s[k];
    this.updated = moved; this.levels = Object.fromEntries(UPGRADES.map((u) => [u.id, s.levels[u.id]]));
    this.tut = Number.isInteger(s.tut) && s.tut > 0 ? s.tut : 0;
    this.climbs = Array.isArray(s.climbs) ? s.climbs.filter((c) => typeof c === 'string') : [];
    this.prizes = Array.isArray(s.prizes) ? [...new Set(s.prizes)].filter((c) => Object.hasOwn(PRIZES, c)) : [];
    // Saves from before selling back have no receipts: resale() then goes by the list price.
    this.spent = {}; for (const u of UPGRADES) if (Array.isArray(s.spent?.[u.id])) this.spent[u.id] = Array.from({ length: this.levels[u.id] }, (_, i) => { const list = costOf(u, i), v = s.spent[u.id][i]; return num(v) ? Math.min(v, list) : list; });
    if (this.levels.chute && !this.spent.chute) this.spent.chute = [40000]; // what it cost before it went up
    this.unlocked = s.unlocked.map((u, i) => i === 0 || !!u);
    for (const h of this.gym.holds) {
      if (!((parseInt(s.bits[h.id >> 2], 16) >> (h.id & 3)) & 1)) continue;
      this.left[h.id] = 0;
      this.remaining--;
      this.areaLeft[h.area]--;
      if (h.route >= 0) this.routeLeft[h.route]--;
    }
    this.got = {}; for (const a of this.gym.areas) { const n = s.got?.[a.id]; if (Number.isInteger(n) && n > 0) this.got[a.id] = Math.min(doneAt(a), n); }
    this.stats = this.statsWith(); this.backPay = 0;
    this.payBack(s.rates ?? OLD_RATES, s.income);
    if (this.jobs < 0) {
      // An older save: credit what is already done, without a flood of messages.
      for (const q of this.gym.routes) if (!this.routeLeft[q.id]) this.topGrade = Math.max(this.topGrade, q.grade);
      this.jobs = 0; while (this.job() && this.job().now(this) >= this.job().goal) this.jobs++;
      this.checkTrophies(true);
    }
    return true;
  }
}
