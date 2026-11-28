// Tor-pętla widziany z boku: profil terenu, rampy, strefy, przeszkody (deterministyczne z def.seed).
import { LANES } from './config.js';
import { mulberry32, wrap, wrapDelta, clamp, lerp } from './util.js';

const TAU = Math.PI * 2;
export const FLAT_HALF = 12; // płasko w x ∈ [-12, 12]

export const OBSTACLE_KINDS = {
  rail: { h: 0.5, low: true, w: 0.5 },
  log: { h: 0.55, low: true, w: 1.4 },
  bale: { h: 0.6, low: true, w: 1.4 },
  pumpkin: { h: 0.5, low: true, w: 1.0, breakable: true },
  rock: { h: 1.6, low: false, w: 1.5 },
  barrel: { h: 1.5, low: false, w: 1.0 },
  stump: { h: 1.5, low: false, w: 1.3 },
  snowman: { h: 1.7, low: false, w: 1.2, breakable: true },
  trunk: { h: 4, low: false, w: 1.4, tree: true },
};

// parametry ramp wystrojone przez tools/check-tracks.mjs (lot 9 m/s, g = 18);
// desc = zbocze zjazdu za krawędzią: start a m za lip, nachylenie S, narastanie R m (hold 6 m, wyjście 4 m)
export const RAMP_DEFAULTS = {
  hump: { up: 5, sigma: 7, hgt: 1.0, gap: 0, depth: 0, landLen: 15, landH: 0 },
  small: { up: 2.8, hgt: 0.8, gap: 0, depth: 0, landLen: 15, landH: 0.8, desc: { a: 8, S: 0.46, R: 2 } },
  big: { up: 7, hgt: 2.95, gap: 0, depth: 0, landLen: 18.5, landH: 2.95, desc: { a: 10.3, S: 0.48, R: 1.3, C: 5 } },
  ditch: { up: 2.2, hgt: 0.8, gap: 6, depth: 0.6, landLen: 15, landH: 0.8, desc: { a: 8, S: 0.46, R: 2 } },
};
const PAIR_GAP = [13, 12, 11, 10.5];
const DESC_C = 6;
const DESC_R2 = 4;
const CLIMB_S = 0.25;
const CLIMB_R = 6;

const smooth = (t) => t * t * (3 - 2 * t);

export class Track {
  constructor(def) {
    this.def = def;
    for (const k of ['id', 'season', 'icon', 'name', 'difficulty', 'seed', 'colors', 'trees', 'treeColors', 'decor', 'particles']) {
      this[k] = def[k];
    }
    this.length = def.length;
    this.startX = -6;
    this.finishX = 0;
    this._hills = def.hills || [];
    this._bumps = (def.bumps || []).map((b) => b.slice());
    this._buildRamps(def);
    this._buildWarp();
    this._h0 = this._hillsAt(this._warpAt(0));
    this._buildZones(def);
    this.obstacles = [];
    this.signs = [];
    this._buildObstacles(def);
    this._buildSigns();
  }

  // --- teren bazowy ---
  // całka impulsu nachylenia (narastanie R, stałe C, wyjście R2) w punkcie rel od początku
  static _pulseH(rel, S, R, C, R2) {
    if (rel <= 0) return 0;
    if (rel < R) { const t = rel / R; return S * R * (t * t * t - (t * t * t * t) / 2); }
    if (rel < R + C) return S * (R / 2 + rel - R);
    const t = Math.min(1, (rel - R - C) / R2);
    const base = S * (R / 2 + C);
    if (rel >= R + C + R2) return base + S * R2 * 0.5;
    return base + S * R2 * (t - (t * t * t - (t * t * t * t) / 2));
  }

  // odwzorowanie czasu: wzgórza „stoją” (nachylenie 0) w oknach płaskich (meta, rampy), okresowo
  _buildWarp() {
    const L = this.length;
    const dx = 0.05;
    const n = Math.round(L / dx);
    const e = 6;
    const wins = [[-FLAT_HALF, FLAT_HALF], [L - FLAT_HALF, L + FLAT_HALF], ...this._stall];
    const w = (x) => {
      let m = 0;
      for (const [a, b] of wins) {
        const d = x < a ? a - x : x > b ? x - b : 0;
        m = Math.max(m, 1 - smooth(clamp(d / e, 0, 1)));
      }
      return m;
    };
    const F = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) F[i + 1] = F[i] + (1 - 0.5 * (w(i * dx) + w((i + 1) * dx))) * dx;
    const c = L / F[n];
    for (let i = 0; i <= n; i++) F[i] *= c;
    this._warp = F;
    this._wdx = L / n;
  }

  _warpAt(x) {
    const f = x / this._wdx;
    const i = Math.min(this._warp.length - 2, Math.floor(f));
    return lerp(this._warp[i], this._warp[i + 1], f - i);
  }

  _hillsAt(u) {
    const L = this.length;
    let s = 0;
    for (const [k, a, ph] of this._hills) s += a * Math.sin((TAU * k * u) / L + ph);
    return s;
  }

  baseHeightAt(x) {
    const L = this.length;
    x = wrap(x, L);
    let s = this._hillsAt(this._warpAt(x)) - this._h0;
    for (const [bx, sg, a] of this._bumps) {
      const u = wrapDelta(x, bx, L) / sg;
      if (u > -6 && u < 6) s += a * Math.exp(-0.5 * u * u);
    }
    for (const q of this._pulses) s += Track._pulseH(x - q.x0, q.S, q.R, q.C, q.R2);
    return s;
  }

  _baseSlope(x) {
    const e = 0.03;
    return (this.baseHeightAt(x + e) - this.baseHeightAt(x - e)) / (2 * e);
  }

  // --- rampy ---
  _buildRamps(def) {
    this._pulses = [];
    this._stall = [];
    this.ramps = (def.ramps || []).map((r, i) => {
      const d = RAMP_DEFAULTS[r.kind];
      const o = { id: i, ...d, ...r };
      o.lip = o.x + o.up;
      return o;
    });
    for (const r of this.ramps) {
      if (r.kind === 'hump') {
        this._bumps.push([r.lip, r.sigma, r.hgt]);
        this._stall.push([r.lip - 10, r.lip + 10]);
        continue;
      }
      const d = r.desc;
      const x0 = r.lip + d.a;
      const C = d.C ?? DESC_C;
      const R2 = d.R2 ?? DESC_R2;
      this._pulses.push({ x0, S: -d.S, R: d.R, C, R2 });
      const drop = d.S * (d.R / 2 + C + R2 / 2);
      const c2 = drop / CLIMB_S - CLIMB_R;
      const x1 = x0 + d.R + C + R2 + 2;
      r.end = x1 + CLIMB_R * 2 + Math.max(0, c2) + 2;
      this._pulses.push({ x0: x1, S: CLIMB_S, R: CLIMB_R, C: Math.max(0, c2), R2: CLIMB_R });
      r.winEnd = x1;
      if (r.end > this.length - FLAT_HALF - 6) throw new Error(`rampa ${r.id} (${this.id}) wchodzi w strefę mety`);
      this._stall.push([r.x - 10, x1]);
    }
    this._physRamps = this.ramps.filter((r) => r.kind !== 'hump');
  }

  _rampDelta(x, lane) {
    // zwraca [wkład wysokości, wkład nachylenia]
    const L = this.length;
    for (const r of this._physRamps) {
      if (lane < r.lane0 || lane > r.lane1) continue;
      const rel = wrapDelta(x, r.x, L);
      if (rel < 0 || rel >= r.up + r.gap + r.landLen) continue;
      if (rel < r.up) return [(r.hgt * rel) / r.up, r.hgt / r.up];
      if (rel < r.up + r.gap) return [-r.depth, 0];
      if (r.landH <= 0) return [0, 0];
      const u = (rel - r.up - r.gap) / r.landLen;
      return [r.landH * (1 - u), -r.landH / r.landLen];
    }
    return null;
  }

  heightAt(x, lane = 2) {
    x = wrap(x, this.length);
    const b = this.baseHeightAt(x);
    const d = this._rampDelta(x, lane);
    return d ? b + d[0] : b;
  }

  slopeAt(x, lane = 2) {
    x = wrap(x, this.length);
    const d = this._rampDelta(x, lane);
    return this._baseSlope(x) + (d ? d[1] : 0);
  }

  angleAt(x, lane = 2) {
    return Math.atan(this.slopeAt(x, lane));
  }

  // --- strefy ---
  _buildZones(def) {
    this.zones = (def.zones || []).map((z) => ({ ...z }));
    for (const r of this.ramps) {
      if (r.kind === 'ditch') {
        this.zones.push({ type: 'water', x0: r.lip, x1: r.lip + r.gap, lane0: r.lane0, lane1: r.lane1, stream: true, ditch: true });
      }
    }
  }

  surfaceAt(x, lane = 2) {
    x = wrap(x, this.length);
    for (const z of this.zones) {
      if (lane >= z.lane0 && lane <= z.lane1 && x >= z.x0 && x <= z.x1) return z.type;
    }
    return 'ground';
  }

  // --- przeszkody ---
  obstaclesNear(x, range) {
    const L = this.length;
    const out = [];
    for (const o of this.obstacles) if (Math.abs(wrapDelta(o.x, x, L)) <= range) out.push(o);
    return out;
  }

  reset() {
    for (const o of this.obstacles) o.broken = false;
  }

  // okno ramp: [start, koniec] w x oraz pasy rampy
  rampWindow(r) {
    return [r.x - 4, r.lip + r.gap + r.landLen + 2];
  }

  _buildObstacles(def) {
    const g = def.gen;
    const L = this.length;
    const diff = this.difficulty;
    const wins = this.ramps.map((r) => ({ r, w: this.rampWindow(r) }));
    // zbocze zjazdu za krawędzią: na wszystkich pasach bez przeszkód (skok na opadającym terenie = twarde lądowanie)
    this._dead = this.ramps.filter((r) => r.kind !== 'hump').map((r) => [r.lip + 7, r.lip + 17]);
    const first = 26;
    const last = L - 16;
    const kindsLow = g.low;
    const kindsTall = g.tall;
    let best = null;
    for (const X of [9, 7, 6, 5, 4, 3, 2, 1, 0]) {
      const sets = this._genSets(g, kindsLow, kindsTall, wins, first, last, X, diff);
      best = sets;
      if (sets.length >= g.min) break;
    }
    let id = 0;
    for (const s of best.slice(0, 30)) {
      for (const p of s.parts) {
        const kd = OBSTACLE_KINDS[p.kind];
        this.obstacles.push({
          id: id++, kind: p.kind, x: s.x, w: kd.w, lane0: p.lane0, lane1: p.lane1, h: kd.h, low: kd.low,
          breakable: !!kd.breakable, broken: false, seed: (this.seed * 131 + id * 17) & 0xffff, ...(kd.tree ? { tree: true } : {}),
          set: s.idx,
        });
      }
    }
    this._sets = best.slice(0, 30);
  }

  _genSets(g, kindsLow, kindsTall, wins, first, last, X, diff) {
    const rnd = mulberry32(this.seed * 7919 + 13);
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const sets = [];
    let x = first;
    let prevTall = null; // { x1, free: [lanes] }
    let guard = 0;
    while (x < last && guard++ < 400) {
      // okno rampy: wewnątrz tylko niskie na pasach bez rampy
      const win = wins.find((q) => x + 1 > q.w[0] && x - 1 < q.w[1]);
      let part = null;
      let tall = false;
      let free = [0, 1, 2, 3, 4];
      let wdt = 1;
      if (win) {
        const ok = [];
        for (let l = 0; l < LANES; l++) if (l < win.r.lane0 || l > win.r.lane1) ok.push(l);
        if (!ok.length || x > win.w[1] - 2 || rnd() < 0.35) { x = win.w[1] + 1; continue; }
        const l0 = pick(ok);
        let l1 = l0;
        while (l1 + 1 < LANES && ok.includes(l1 + 1) && l1 - l0 < 1 && rnd() < 0.5) l1++;
        const kind = pick(kindsLow);
        part = [{ kind, lane0: l0, lane1: l1 }];
        wdt = OBSTACLE_KINDS[kind].w;
        // stop przed końcem okna, by nie wchodzić w lądowisko na pasach rampy
        if (x + wdt / 2 > win.w[1] - 1) { x = win.w[1] + 1; continue; }
      } else {
        const roll = rnd();
        const pTall = lerp(g.pTall[0], g.pTall[1], (diff - 1) / 3);
        if (roll < pTall) {
          tall = true;
          const t = rnd();
          const maxL = diff >= 3 ? 4 : diff >= 2 ? 3 : 2;
          if (t < 0.28) {
            const edge = rnd() < 0.6 ? (rnd() < 0.5 ? 0 : 4) : 1 + Math.floor(rnd() * 3);
            part = [{ kind: 'trunk', lane0: edge, lane1: edge }];
          } else {
            const n = 1 + Math.floor(rnd() * maxL);
            const l0 = Math.floor(rnd() * (LANES - n + 1));
            part = [{ kind: pick(kindsTall), lane0: l0, lane1: l0 + n - 1 }];
            if (n < 4 && rnd() < g.combo * (diff / 4)) {
              const rest = [];
              for (let l = 0; l < LANES; l++) if (l < l0 || l > l0 + n - 1) rest.push(l);
              part.push({ kind: pick(kindsLow), lane0: pick(rest), lane1: pick(rest) });
              // niska część tylko na jednym pasie z wolnych — reszta wolna
            }
          }
        } else {
          const n = rnd() < 0.5 ? 5 : 1 + Math.floor(rnd() * 3);
          const l0 = Math.floor(rnd() * (LANES - n + 1));
          part = [{ kind: pick(kindsLow), lane0: l0, lane1: l0 + n - 1 }];
        }
        wdt = Math.max(...part.map((p) => OBSTACLE_KINDS[p.kind].w));
        free = [];
        for (let l = 0; l < LANES; l++) {
          if (!part.some((p) => !OBSTACLE_KINDS[p.kind].low && l >= p.lane0 && l <= p.lane1)) free.push(l);
        }
      }
      // minimalny odstęp od poprzednich wysokich (10 m + 3 m na pas zmiany)
      let minX = x;
      if (tall && prevTall) {
        let d = 9;
        for (const a of prevTall.free) for (const b of free) d = Math.min(d, Math.abs(a - b));
        minX = Math.max(minX, prevTall.x1 + 10 + 3 * d + wdt / 2 + 0.5);
      }
      const prevAny = sets.length ? sets[sets.length - 1] : null;
      // min. odstęp środków: skok to ~6,3 m, więc potrzeba czasu na lądowanie, reakcję i kolejny skok
      if (prevAny) minX = Math.max(minX, prevAny.x + Math.max(PAIR_GAP[diff - 1] ?? 10.5, prevAny.wdt / 2 + wdt / 2 + 5.5));
      // unikaj wejścia w okno rampy przez wysokie
      const w2 = wins.find((q) => minX + wdt / 2 + 4 > q.w[0] && minX - wdt / 2 < q.w[1]);
      if (w2 && !win && tall) { x = w2.w[1] + 1; continue; }
      if (w2 && !win && !tall) {
        // niski rząd przed rampą nie może zajmować pasów rampy w oknie
        const bad = part.some((p) => p.lane1 >= w2.r.lane0 && p.lane0 <= w2.r.lane1) && minX + wdt / 2 > w2.w[0];
        if (bad) { x = w2.w[1] + 1; continue; }
      }
      const dz = this._dead.find((q) => minX + wdt / 2 > q[0] && minX - wdt / 2 < q[1]);
      if (dz) { x = dz[1] + 1; continue; }
      if (minX > last) break;
      const idx = sets.length;
      sets.push({ idx, x: minX, wdt, tall, parts: part, free });
      if (tall) prevTall = { x1: minX + wdt / 2, free };
      x = minX + rnd() * X * 0.5;
    }
    return sets;
  }

  _buildSigns() {
    const L = this.length;
    const signs = [];
    for (const s of this._sets) {
      if (!s.tall && !(s.parts[0].lane1 - s.parts[0].lane0 >= 2)) continue;
      const l0 = Math.min(...s.parts.map((p) => p.lane0));
      const l1 = Math.max(...s.parts.map((p) => p.lane1));
      const sx = s.x - s.wdt / 2 - 15.5 - ((s.idx * 37) % 4);
      if (sx < 0) continue;
      signs.push({ x: sx, lane0: l0, lane1: l1, kind: 'obstacle' });
    }
    for (const r of this.ramps) {
      signs.push({ x: wrap(r.x - 16 - ((r.id * 3) % 4), L), lane0: r.lane0, lane1: r.lane1, kind: 'ramp' });
    }
    signs.sort((a, b) => a.x - b.x);
    // rzadziej: usuń znaki obstacle zbyt blisko poprzedniego
    this.signs = signs.filter((s, i) => i === 0 || s.kind === 'ramp' || Math.abs(s.x - signs[i - 1].x) > 6 || signs[i - 1].kind === 'ramp' && false);
  }
}
