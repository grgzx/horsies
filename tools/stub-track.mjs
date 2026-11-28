// Atrapa toru zgodna z API Track (CONTRACT §2) — do testów fizyki/botów, dopóki nie ma src/track.js.
import { wrap, wrapDelta } from '../src/util.js';

const bump = (x, c, A, hw) => (Math.abs(x - c) < hw ? A * 0.5 * (1 + Math.cos((Math.PI * (x - c)) / hw)) : 0);

export class Track {
  constructor(def) {
    this.def = def;
    this.id = def.id;
    this.season = def.season || 'Wiosna';
    this.name = def.name || def.id;
    this.difficulty = def.difficulty || 1;
    this.seed = def.seed || 1;
    this.length = def.length || 300;
    this.startX = -6;
    this.finishX = 0;
    this.humps = def.humps || [];
    this.ramps = def.ramps || [];
    this.zones = def.zones || [];
    this.obstacles = (def.obstacles || []).map((o, i) => ({ id: i, broken: false, seed: i, ...o }));
    this.signs = [];
  }

  reset() { for (const o of this.obstacles) o.broken = false; }

  baseHeightAt(x) {
    x = wrap(x, this.length);
    let h = 0;
    for (const b of this.humps) h += bump(x, b.c, b.A, b.hw);
    return h;
  }

  // wkład rampy/lądowiska (null gdy brak)
  rampAt(x, lane) {
    for (const r of this.ramps) {
      if (lane < r.lane0 || lane > r.lane1) continue;
      const d = x - r.x;
      if (d < 0 || d > r.up + r.landLen) continue;
      if (d <= r.up) return { h: r.hgt * (d / r.up), m: r.hgt / r.up };
      const t = (d - r.up) / r.landLen;
      return { h: r.landH * (1 - t), m: -r.landH / r.landLen };
    }
    return null;
  }

  heightAt(x, lane) {
    x = wrap(x, this.length);
    const r = this.rampAt(x, lane);
    return this.baseHeightAt(x) + (r ? r.h : 0);
  }

  slopeAt(x, lane) {
    x = wrap(x, this.length);
    const e = 0.05;
    const b = (this.baseHeightAt(x + e) - this.baseHeightAt(x - e)) / (2 * e);
    const r = this.rampAt(x, lane);
    return b + (r ? r.m : 0);
  }

  angleAt(x, lane) { return Math.atan(this.slopeAt(x, lane)); }

  surfaceAt(x, lane) {
    x = wrap(x, this.length);
    for (const z of this.zones) {
      if (lane >= z.lane0 && lane <= z.lane1 && x >= z.x0 && x <= z.x1) return z.type;
    }
    return 'ground';
  }

  obstaclesNear(x, range) {
    const L = this.length;
    return this.obstacles.filter((o) => Math.abs(wrapDelta(o.x, x, L)) <= range);
  }
}

const rail = (x, l0, l1) => ({ kind: 'rail', x, w: 0.3, lane0: l0, lane1: l1, h: 0.5, low: true, breakable: false });
const log = (x, l0, l1) => ({ kind: 'log', x, w: 0.6, lane0: l0, lane1: l1, h: 0.55, low: true, breakable: false });
const pump = (x, l) => ({ kind: 'pumpkin', x, w: 0.5, lane0: l, lane1: l, h: 0.5, low: true, breakable: true });
const rock = (x, l0, l1) => ({ kind: 'rock', x, w: 0.8, lane0: l0, lane1: l1, h: 1.6, low: false, breakable: false });
const barrel = (x, l) => ({ kind: 'barrel', x, w: 0.7, lane0: l, lane1: l, h: 1.5, low: false, breakable: false });
const snow = (x, l) => ({ kind: 'snowman', x, w: 0.7, lane0: l, lane1: l, h: 1.7, low: false, breakable: true });
const trunk = (x, l) => ({ kind: 'trunk', x, w: 0.8, lane0: l, lane1: l, h: 4, low: false, breakable: false, tree: true });

export const TRACK_DEFS = [
  {
    id: 'stub', name: 'Atrapa', seed: 7, length: 300,
    humps: [{ c: 60, A: 2, hw: 15 }, { c: 215, A: 1.5, hw: 12 }, { c: 258, A: 1.2, hw: 3 }],
    ramps: [
      { id: 'r1', kind: 'big', x: 100, up: 3.4, hgt: 1.8, landLen: 16, landH: 1.2, lane0: 1, lane1: 2 },
      { id: 'r2', kind: 'small', x: 180, up: 2.2, hgt: 0.8, landLen: 12, landH: 0.5, lane0: 3, lane1: 4 },
    ],
    zones: [
      { type: 'mud', x0: 135, x1: 152, lane0: 0, lane1: 2 },
      { type: 'water', x0: 195, x1: 207, lane0: 3, lane1: 4 },
      { type: 'ice', x0: 228, x1: 242, lane0: 1, lane1: 2 },
      { type: 'boost', x0: 270, x1: 275, lane0: 2, lane1: 2 },
    ],
    obstacles: [
      rail(30, 0, 4), rock(45, 2, 2), log(48, 0, 1), barrel(78, 3), pump(84, 3), trunk(90, 0),
      rail(125, 0, 3), snow(160, 1), rock(163, 3, 4), log(166, 0, 2),
      barrel(225, 4), rail(250, 1, 3), rock(285, 0, 1), pump(290, 2), log(294, 3, 4), rock(40, 0, 0),
    ],
  },
];
