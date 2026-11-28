import { Track } from './track.js';
import { Horse } from './horse.js';
import { Bot } from './ai.js';
import { mulberry32, wrapDelta } from './util.js';

const START_LANE = [2, 1, 3, 0, 4];

export class Race {
  // entries: [{coatId, slot}] w kolejności pól startowych
  constructor({ def, entries, laps = 3, level = 'normal', onEvent = () => {}, TrackClass = Track }) {
    this.track = new TrackClass(def);
    this.track.reset();
    this.def = def;
    this.laps = laps;
    this.level = level;
    this.onEvent = onEvent;
    const botRnd = mulberry32((def.seed || 1) * 7 + 1);
    let b = 0;
    this.horses = entries.map((e) => {
      const h = new Horse({ coatId: e.coatId, slot: e.slot });
      if (e.slot < 0) h.bot = new Bot(level, b++, botRnd);
      else h.auto = new Bot('normal', 0, botRnd);
      return h;
    });
    this.time = 0;
    this.raceTime = 0;
    this.phase = 'countdown';
    this.countdown = 3.4;
    this.finishOrder = [];
    this.firstFinishAt = null;
    this.fastest = { time: Infinity, horse: null };
    this.results = null;
    this.order = [...this.horses];
    this.world = {
      track: this.track,
      horses: this.horses,
      emit: (type, h, extra) => this.onEvent(type, h, extra),
    };
    this.layoutStart();
    this.updateStandings();
  }

  layoutStart() {
    this.horses.forEach((h, i) => {
      const lane = START_LANE[i % 5];
      h.place_(this.track, this.track.startX - Math.abs(lane - 2) * 1.2, lane);
    });
  }

  step(dt, getCtrl) {
    this.time += dt;
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      for (const h of this.horses) h.animPhase += dt * 0.6;
      if (this.countdown <= 0) {
        this.countdown = 0;
        this.phase = 'race';
        this.raceTime = 0;
        this.onEvent('go');
      }
      return;
    }
    if (this.phase === 'done') return;
    this.raceTime += dt;
    const L = this.track.length;
    for (const h of this.horses) {
      let ctrl;
      if (h.finished) ctrl = { ...(h.bot || h.auto).decide(h, this.world, dt) };
      else if (h.bot) ctrl = h.bot.decide(h, this.world, dt);
      else ctrl = getCtrl ? getCtrl(h, this.world, dt) : { lane: 0, jump: false };
      h.update(dt, ctrl || { lane: 0, jump: false }, this.world);
      if (!h.finished) this.checkLaps(h, L);
      this.checkStuck(h, dt);
    }
    this.horseCollisions();
    this.updateRubber();
    this.updateStandings();
    if (this.firstFinishAt != null) {
      const left = this.horses.filter((h) => !h.finished);
      if (!left.length || this.raceTime - this.firstFinishAt > 20) this.finishRace();
    }
  }

  checkLaps(h, L) {
    const lapNow = Math.floor(h.s / L);
    if (lapNow > h.lap && lapNow >= 1) {
      const t = this.raceTime - h.lapStart;
      h.lapTimes.push(t);
      h.lapStart = this.raceTime;
      if (t < this.fastest.time) this.fastest = { time: t, horse: h };
      h.lap = lapNow;
      if (h.lap >= this.laps) {
        h.finished = true;
        h.finishTime = this.raceTime;
        this.finishOrder.push(h);
        h.place = this.finishOrder.length;
        if (this.firstFinishAt == null) this.firstFinishAt = this.raceTime;
        this.onEvent('finish', h);
      } else {
        this.onEvent('lap', h);
      }
    }
  }

  checkStuck(h, dt) {
    if (h.finished) return;
    if (h.s - h.stuckS > 2) { h.stuckS = h.s; h.stuckT = 0; return; }
    h.stuckT += dt;
    if (h.stuckT > 8) {
      h.stuckT = 0;
      h.s += 4;
      h.stuckS = h.s;
      h.x = ((h.s % this.track.length) + this.track.length) % this.track.length;
      h.y = this.track.heightAt(h.x, h.lane) + 0.05;
      h.state = 'air'; h.stateT = 0; h.stateDur = 0; h.vy = 0; h.airT = 0; h.peakZ = 0;
      h.ghostT = 0.8;
      this.respawns = (this.respawns || 0) + 1;
      this.onEvent('respawn', h);
    }
  }

  horseCollisions() {
    const hs = this.horses;
    const L = this.track.length;
    for (let i = 0; i < hs.length; i++) {
      for (let j = i + 1; j < hs.length; j++) {
        const a = hs[i], b = hs[j];
        if (a.finished || b.finished) continue;
        if (a.cl !== b.cl && !(a.lane === b.lane || a.lane === b.cl || a.cl === b.lane)) continue;
        if (a.z > 0.5 || b.z > 0.5) continue;
        if (a.state !== 'run' || b.state !== 'run') continue;
        const d = wrapDelta(b.s, a.s, L);
        const dd = d;
        if (Math.abs(dd) >= 1) continue;
        // dublowany: różnica okrążeń
        if (Math.abs(a.s - b.s) >= L - 1 || Math.abs(a.s - b.s) > 40) continue;
        if (Math.abs(a.s - b.s) >= 1) continue;
        const back = dd > 0 ? a : b;
        const front = dd > 0 ? b : a;
        if (back.horseBumpCd > 0 || front.horseBumpCd > 0) continue;
        back.s -= 0.25; front.s += 0.25;
        back.vx *= 0.95; front.vx *= 0.97;
        back.horseBumpCd = front.horseBumpCd = 0.3;
        this.onEvent('horseBump', back, front);
      }
    }
  }

  updateRubber() {
    const hs = this.horses;
    let lead = -Infinity, sum = 0;
    for (const h of hs) { lead = Math.max(lead, h.s); sum += h.s; }
    const avg = sum / hs.length;
    for (const h of hs) {
      if (!h.bot) { h.speedBias = 1; continue; }
      const cfg = h.bot.cfg;
      let k = cfg.speed;
      const gap = avg - h.s;
      k *= 1 + clamp5(gap / 120) * cfg.rubber;
      h.speedBias = k;
    }
  }

  updateStandings() {
    const order = [...this.horses].sort((a, b) => {
      if (a.finished && b.finished) return a.place - b.place;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.s - a.s;
    });
    order.forEach((h, i) => (h.rank = i + 1));
    this.order = order;
  }

  finishRace() {
    if (this.phase === 'done') return;
    this.updateStandings();
    this.phase = 'done';
    this.results = this.order.map((h, i) => {
      h.place = i + 1;
      return h;
    });
    this.onEvent('raceEnd');
  }
}

function clamp5(v) { return v < -1 ? -1 : v > 1 ? 1 : v; }
