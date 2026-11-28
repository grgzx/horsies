import { clamp, wrapDelta } from './util.js';
import { G, JUMP_V, JUMP_CD } from './config.js';

export const DIFFICULTY = {
  easy: { label: 'Łatwy', reaction: 0.25, miss: 0.16, jitter: 0.1, speed: 0.93, look: 22, avoid: 0.6, rampUse: 0.0, rampMiss: 0.5, rubber: 0.05 },
  normal: { label: 'Normalny', reaction: 0.12, miss: 0.06, jitter: 0.05, speed: 0.97, look: 27, avoid: 0.85, rampUse: 0.5, rampMiss: 0.3, rubber: 0.05 },
  hard: { label: 'Trudny', reaction: 0.04, miss: 0.03, jitter: 0.02, speed: 1.0, look: 30, avoid: 1, rampUse: 0.92, rampMiss: 0.03, rubber: 0.03 },
};

// charakter: pref = ulubiony pas, chaos = losowe zmiany pasa, early = skok wcześniej (s), missK = mnożnik pomyłek, ramp = skłonność do ramp
const PERSONALITIES = [
  { pref: 1.5, chaos: 0, early: 0.01, missK: 0.8, ramp: 0.8 },
  { pref: 2.5, chaos: 0, early: 0, missK: 1, ramp: 1 },
  { pref: 3, chaos: 0.12, early: -0.02, missK: 1.5, ramp: 1.2 },
  { pref: 2, chaos: 0.02, early: 0.02, missK: 0.6, ramp: 0.6 },
];

const TALL = 1000;

export class Bot {
  constructor(level, index, rnd) {
    this.level = level;
    this.cfg = DIFFICULTY[level];
    this.p = PERSONALITIES[index % PERSONALITIES.length];
    this.rnd = rnd;
    this.plan = new Map();
    this.ramps = new Map();
    this.target = null;
    this.timer = 0;
    this.chaosT = 0;
  }

  decide(h, world, dt) {
    const out = { lane: 0, jump: false };
    if (h.finished) return out;
    const { track } = world;
    const L = track.length;
    const cfg = this.cfg;
    const vx = Math.max(h.vx, 6);
    const lanes = h.lc < 1 && h.cl !== h.lane ? [h.cl, h.lane] : [h.lane];
    if (h.state === 'air') {
      out.jump = this.jumpPlan(h, track, L, vx, dt, lanes);
      return out;
    }
    if (h.state !== 'run') return out;

    // zjazd z rampy: na najeździe nie zmieniamy pasa
    let onRamp = null;
    for (const r of track.ramps) {
      if (r.kind === 'hump') continue;
      if (h.cl < r.lane0 || h.cl > r.lane1) continue;
      const d = wrapDelta(h.x, r.x, L);
      if (d >= -0.5 && d <= r.up + 0.5) onRamp = r;
    }

    // zablokowany przy wysokiej przeszkodzie: ucieczka na najbliższy wolny pas
    const esc = this.escape(h, track, L);
    if (esc) {
      this.target = null;
      this.timer = 0;
      if (h.lc >= 0.6 && h.laneQ.length < 1 && !(h.lc < 1 && h.cl === h.lane)) out.lane = esc;
      return out;
    }

    this.timer -= dt;
    if (this.timer <= 0 && !onRamp) {
      this.timer = cfg.reaction * (0.7 + 0.6 * this.rnd());
      this.target = this.pickLane(h, track, vx, world);
    }
    if (this.target != null && !onRamp && h.lc >= 0.6 && h.laneQ.length < 1 && h.landAge > 0.08) {
      if (this.target > h.lane) out.lane = 1;
      else if (this.target < h.lane) out.lane = -1;
      if (out.lane && h.lc < 1 && h.cl === h.lane) out.lane = 0;
    }

    // skok: niskie przeszkody (planer okien czasowych) i rampy
    out.jump = this.jumpPlan(h, track, L, vx, dt, lanes);

    if (!out.jump) {
      for (const r of track.ramps) {
        if (r.kind === 'hump') continue;
        if (!lanes.includes(h.cl) || h.cl < r.lane0 || h.cl > r.lane1) continue;
        const lipD = wrapDelta(r.x + r.up, h.x, L);
        if (lipD < 0 || lipD > vx * 0.5) continue;
        const ru = this.rampPlan(r);
        if (!ru.use || ru.miss) continue;
        if (lipD <= vx * (0.06 + ru.off) && h.jumpReady) { out.jump = true; break; }
      }
    }
    return out;
  }

  // planer skoków: dla niskich przeszkód liczy okna wybicia (lot balistyczny z płaskiego terenu) i szuka łańcucha skoków:
  // kolejny skok albo dokładnie przy lądowaniu (bufor JUMP_BUF), albo po JUMP_CD; wybiera środek okna pierwszego skoku
  jumpPlan(h, track, L, vx, dt, lanes) {
    const air = h.state === 'air';
    const cfg = this.cfg;
    const CDM = vx * JUMP_CD;
    let R = [];
    for (const o of track.obstaclesNear(h.x + 12, 14)) {
      if (o.broken || !o.low) continue;
      if (!lanes.some((l) => l >= o.lane0 && l <= o.lane1)) continue;
      const dx = wrapDelta(o.x, h.x, L);
      if (dx < -3) { this.plan.delete(o.id); continue; }
      let pl = this.plan.get(o.id);
      if (!pl) {
        const skip = o.breakable ? this.rnd() < 0.5 : this.rnd() < cfg.miss * this.p.missK;
        pl = { skip, off: (this.rnd() * 2 - 1) * cfg.jitter + this.p.early };
        this.plan.set(o.id, pl);
        if (this.plan.size > 60) this.plan.clear();
      }
      if (pl.skip) continue;
      const half = o.w / 2 + 0.35;
      const a = dx - half;
      if (a < 0 || a > 24) continue;
      const hr = o.h - 0.05 + 0.03;
      R.push({ a, b: dx + half, hr, pl });
    }
    if (!R.length) return false;
    R.sort((p, q) => p.a - q.a);
    if (R.length > 4) R.length = 4;

    const x0 = h.x;
    const lane = h.cl;
    const fcache = new Map();
    // lot po rzeczywistym terenie z wybiciem w punkcie p (m przed koniem): { pe: miejsce lądowania, zAt(t) }
    const flight = (p) => {
      const key = Math.round(p * 50);
      let f = fcache.get(key);
      if (f) return f;
      const y0 = track.heightAt(x0 + p, lane);
      const vy = vx * track.slopeAt(x0 + p, lane) + JUMP_V;
      const zAt = (t) => y0 + vy * t - 0.5 * G * t * t - track.heightAt(x0 + p + vx * t, lane);
      let tl = 1.6, prev = 0;
      for (let t = 0.05; t < 1.6; t += 0.05) {
        if (zAt(t) <= 0) { tl = (prev + t) / 2; break; }
        prev = t;
      }
      f = { pe: p + vx * tl, zAt, tl };
      fcache.set(key, f);
      return f;
    };
    const check = (p, k) => {
      const f = flight(p);
      let j = k;
      for (; j < R.length && R[j].a < f.pe; j++) {
        const r = R[j];
        if (r.b > f.pe - 0.2) return -1;
        for (const q of [0, 0.25, 0.5, 0.75, 1]) {
          const t = (r.a + (r.b - r.a) * q - p) / vx;
          if (t < 0.05 || f.zAt(t) < r.hr) return -1;
        }
      }
      return j;
    };
    const chain = (k, pl, d) => {
      if (k >= R.length) return true;
      if (d >= 4) return false;
      const pmax = R[k].a - 0.05;
      for (let p = pl; p <= pmax + 1e-9; p = p === pl ? pl + CDM : p + 0.25) {
        const nk = check(p, k);
        if (nk >= 0 && chain(nk, flight(p).pe, d + 1)) return true;
      }
      return false;
    };
    const feasible = (t) => {
      const p = vx * t;
      const nk = check(p, 0);
      return nk > 0 && chain(nk, flight(p).pe, 1);
    };

    let tl = 0;
    let tmin;
    if (air) {
      tl = Math.max(0.001, (h.vy + Math.sqrt(Math.max(0, h.vy * h.vy + 2 * G * h.z))) / G);
      tmin = tl + JUMP_CD;
    } else {
      const tE = Math.max(h.jumpCd, h.noJumpT, 0);
      tmin = tE > 0 ? tE : -0.5;
    }
    const full = R;
    for (let m = full.length; m >= 1; m--) {
      R = full.slice(0, m);
      const tEnd = (R[0].a - 0.05) / vx;
      let lo = null, hi = null;
      for (let t = tmin; t <= tEnd + 1e-9; t += 0.02) {
        if (feasible(t)) {
          if (lo === null) lo = t;
          hi = t;
        } else if (lo !== null && (air || hi >= -0.01)) break;
        else if (lo !== null) { lo = null; hi = null; }
      }
      const off = full[0].pl.off;
      if (air) {
        if (lo !== null) return false;
        return tl <= 0.09 && feasible(tl);
      }
      if (lo === null) continue;
      if (!h.jumpReady) return false;
      return lo <= dt * 0.5 && (lo + hi) / 2 - off <= dt * 0.5;
    }
    return false;
  }

  escape(h, track, L) {
    const blocked = (l) => track.obstaclesNear(h.x, 4).some((o) => !o.broken && !o.low && l >= o.lane0 && l <= o.lane1 && wrapDelta(o.x, h.x, L) > -0.3 && wrapDelta(o.x, h.x, L) < 1.9 + o.w / 2);
    if (!blocked(h.cl) && !blocked(h.lane)) return 0;
    if (h.hitT <= 0 && h.vx > 5) return 0;
    for (let k = 1; k < 5; k++) {
      for (const dir of [-1, 1]) {
        const l = h.lane + dir * k;
        if (l < 0 || l > 4) continue;
        if (!blocked(l)) return dir;
      }
    }
    return 0;
  }

  rampPlan(r) {
    let ru = this.ramps.get(r.id);
    if (!ru) {
      const cfg = this.cfg;
      const useP = clamp(cfg.rampUse * this.p.ramp, 0, 0.97);
      ru = {
        use: this.rnd() < useP,
        miss: this.rnd() < cfg.rampMiss,
        off: (this.rnd() * 2 - 1) * cfg.jitter * 0.8,
      };
      this.ramps.set(r.id, ru);
      if (this.ramps.size > 20) this.ramps.clear();
    }
    return ru;
  }

  // planer DP: komórki dystansu × pasy, zmiana pasa o 1 w jednej komórce
  pickLane(h, track, vx, world) {
    const L = track.length;
    const cfg = this.cfg;
    const step = Math.max(vx, 6) * (h.surface === 'ice' ? 0.55 : 0.34);
    const n = Math.ceil(cfg.look * 1.7 / step);
    const x0 = h.x;
    const reach = n * step + 6;
    const obs = track.obstaclesNear(x0 + reach / 2, reach / 2 + 3).filter((o) => !o.broken);
    const ramps = track.ramps.filter((r) => r.kind !== 'hump' && wrapDelta(r.x + r.up, x0, L) > -2 && wrapDelta(r.x - 2, x0, L) < reach);
    const others = world ? world.horses.filter((o) => o !== h && !o.finished && o.state === 'run') : [];

    const occ = (l, a, b, pad = 0.6) => {
      let c = 0;
      for (const o of obs) {
        if (l < o.lane0 || l > o.lane1) continue;
        const d = wrapDelta(o.x, x0, L);
        const pd = o.low ? pad : pad + 1.0;
        if (d + o.w / 2 + pd < a || d - o.w / 2 - pd > b) continue;
        if (!o.low) c += o.breakable ? 6 : TALL;
        else c += o.breakable ? 0.4 : 1.4 * cfg.avoid;
      }
      for (const r of ramps) {
        if (l < r.lane0 || l > r.lane1) continue;
        const rs = wrapDelta(r.x, x0, L);
        const re = rs + r.up + r.gap + r.landLen;
        if (this.rampPlan(r).use) {
          if (a < rs + 1 && b > rs - 1) c -= 4;
        } else if (b > rs - 1 && a < re) c += 30;
      }
      return c;
    };
    const surf = (l, a, b) => {
      let c = 0;
      const m = (a + b) / 2;
      const sf = track.surfaceAt(x0 + m, l);
      if (sf === 'mud') c += 1.0 * cfg.avoid;
      else if (sf === 'water') c += 0.7 * cfg.avoid;
      else if (sf === 'ice') c += 0.25 * cfg.avoid;
      else if (sf === 'boost') c -= 1.0;
      return c;
    };
    const jumpLock = (l, a, b) => {
      for (const o of obs) {
        if (!o.low || o.breakable || l < o.lane0 || l > o.lane1) continue;
        const d = wrapDelta(o.x, x0, L);
        const r = Math.max(vx, 6) * 0.37;
        if (b > d - r && a < d + r) return true;
      }
      return false;
    };
    const rampLock = (i) => {
      const a = i * step, b = a + step;
      for (const r of ramps) {
        const rs = wrapDelta(r.x, x0, L);
        if (b > rs - 2 && a < rs + r.up) return r;
      }
      return null;
    };
    const INF = 1e9;
    const sh = Math.max(vx, 6) * 0.055;
    let cost = [INF, INF, INF, INF, INF];
    cost[h.lane] = 0;
    const first = new Array(5).fill(0);
    for (let i = 0; i < n; i++) {
      const a = i * step, b = a + step, mid = a + step / 2;
      const nc = [INF, INF, INF, INF, INF];
      const nf = new Array(5).fill(0);
      const lock = rampLock(i);
      for (let l = 0; l < 5; l++) {
        if (cost[l] >= INF) continue;
        let hc = 0;
        for (const o of others) {
          const dd = wrapDelta(o.x, x0, L) - a;
          if (i < 5 && dd > -1 && dd < step + 6 && (o.lane === l || o.cl === l) && o.vx < h.vx + 1) hc += 0.6 * cfg.avoid;
        }
        for (const dl of [0, -1, 1]) {
          const t = l + dl;
          if (t < 0 || t > 4) continue;
          let c;
          if (dl === 0) c = occ(l, a, b) + surf(l, a, b) + hc + 0.03 * Math.abs(l - this.p.pref);
          else {
            if (i === 0 && h.lc < 1) continue;
            if (jumpLock(l, a, b) || jumpLock(t, a, b)) continue;
            if (lock && ((l >= lock.lane0 && l <= lock.lane1) || (t >= lock.lane0 && t <= lock.lane1))) continue;
            c = occ(l, a, a + sh, 0.35) + occ(t, a + sh, b) + (surf(l, a, b) + surf(t, a, b)) / 2 + hc + 0.35 + 0.02 * i + 0.03 * Math.abs(t - this.p.pref);
          }
          const tot = cost[l] + c;
          if (tot < nc[t] - 1e-9) { nc[t] = tot; nf[t] = i === 0 ? dl : first[l]; }
        }
      }
      cost = nc;
      for (let l = 0; l < 5; l++) first[l] = nf[l];
    }
    let best = -1;
    for (let l = 0; l < 5; l++) if (cost[l] < INF && (best < 0 || cost[l] < cost[best] - 1e-9)) best = l;
    if (best < 0) return h.lane;
    let tl = h.lane + first[best];
    if (this.p.chaos > 0 && first[best] === 0 && cost[best] < TALL / 2) {
      this.chaosT -= cfg.reaction;
      if (this.chaosT <= 0 && this.rnd() < this.p.chaos) {
        this.chaosT = 1.5;
        const alt = clamp(h.lane + (this.rnd() < 0.5 ? -1 : 1), 0, 4);
        if (!obs.some((o) => !o.low && alt >= o.lane0 && alt <= o.lane1 && Math.abs(wrapDelta(o.x, x0, L)) < 25)) tl = alt;
      }
    }
    return tl;
  }
}
