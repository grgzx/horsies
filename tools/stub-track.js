// Atrapa klasy Track (CONTRACT §2) do testów renderera, dopóki nie ma src/track.js.
import { mulberry32, wrap, wrapDelta, clamp } from '../src/util.js';

const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export const STUB_DEFS = [
  {
    id: 'spring', season: 'Wiosna', icon: '🌸', name: 'Łąka Kwiatów', difficulty: 1, seed: 11, length: 270,
    colors: { grass: '#86d65c', grass2: '#74c94c', grassDot: '#9ae070', road: '#d8b57c', roadDot: '#c4a068', edge: '#b88f55', fence: '#fff6e4', fenceDark: '#c9b79a', water: '#6ec6f0', waterDark: '#3a9bd0', sky: '#bfe9ff' },
    trees: ['oak', 'blossom', 'oak', 'birch', 'blossom'],
    treeColors: { oak: ['#4aa83c', '#62c24c', '#8fe06a'], blossom: ['#f09ac0', '#f7b8d4', '#ffe0ec'], birch: ['#5cb84a', '#78d05c', '#a6e87e'] },
    decor: ['flowers', 'flowers', 'bush', 'tufts', 'rockSmall', 'barn', 'pond'], particles: 'petals',
    kinds: ['rail', 'log', 'rock', 'barrel', 'rail', 'stump'], zoneTypes: ['water', 'boost'],
  },
  {
    id: 'summer', season: 'Lato', icon: '☀️', name: 'Złote Pola', difficulty: 2, seed: 23, length: 300,
    colors: { grass: '#e9cf4e', grass2: '#dcc040', grassDot: '#f6e176', road: '#e8c690', roadDot: '#d4ad74', edge: '#b98c4d', fence: '#fff0cc', fenceDark: '#c4a468', water: '#58c2ea', waterDark: '#2c93c6', sky: '#cdeeff' },
    trees: ['oak', 'oak', 'oakDark', 'oak', 'oakDark'],
    treeColors: { oak: ['#3f9a35', '#55b445', '#86d466'], oakDark: ['#2f7f2c', '#43984a', '#6cc462'] },
    decor: ['sunflowers', 'sunflowers', 'haystack', 'haystack', 'tufts', 'windmill', 'bush', 'pond', 'wheat'], particles: 'butterflies',
    kinds: ['bale', 'rail', 'rock', 'barrel', 'log', 'bale'], zoneTypes: ['water', 'boost'],
  },
  {
    id: 'autumn', season: 'Jesień', icon: '🍂', name: 'Rudy Las', difficulty: 3, seed: 37, length: 320,
    colors: { grass: '#a9c24a', grass2: '#9ab43e', grassDot: '#c4d870', road: '#b98a58', roadDot: '#a47848', edge: '#7a5430', fence: '#e6cfa6', fenceDark: '#a98a58', water: '#6cb4cf', waterDark: '#3f87a8', sky: '#ffe3b8' },
    trees: ['maple', 'maple', 'oakYellow', 'oakRed', 'oakYellow', 'maple'],
    treeColors: { maple: ['#e0661c', '#f08a2a', '#ffb24a'], oakYellow: ['#d9a521', '#efc23a', '#ffe070'], oakRed: ['#b32d22', '#d4472f', '#f2755a'] },
    decor: ['leafPile', 'leafPile', 'pumpkinDecor', 'mushrooms', 'bush', 'tufts', 'rockSmall', 'logPile'], particles: 'leaves',
    kinds: ['pumpkin', 'log', 'rock', 'stump', 'barrel', 'rail'], zoneTypes: ['mud', 'water', 'boost'],
  },
  {
    id: 'winter', season: 'Zima', icon: '❄️', name: 'Śnieżna Dolina', difficulty: 4, seed: 51, length: 340,
    colors: { grass: '#f4f8ff', grass2: '#e6eefb', grassDot: '#ffffff', road: '#d3e3f5', roadDot: '#bfd3ea', edge: '#8fa9cc', fence: '#a67c52', fenceDark: '#6e4e2e', water: '#a9dcf5', waterDark: '#6fb4dc', sky: '#e3f2ff' },
    trees: ['fir', 'fir', 'firLight', 'bare', 'fir', 'firLight'],
    treeColors: { fir: ['#1f6b4a', '#2c8a5c', '#4fae7c'], firLight: ['#2b7d58', '#3a9a6c', '#63c08e'], bare: ['#6b4a2e', '#8a6340', '#a98258'] },
    decor: ['snowPile', 'snowPile', 'snowmanDecor', 'rockSmall', 'bush', 'cabin', 'pond', 'tufts'], particles: 'snow',
    kinds: ['snowman', 'rail', 'rock', 'barrel', 'log', 'stump'], zoneTypes: ['ice', 'boost'],
  },
];

const KIND = {
  rail: [0.5, true], log: [0.55, true], bale: [0.6, true], pumpkin: [0.5, true],
  rock: [1.6, false], barrel: [1.5, false], stump: [1.5, false], snowman: [1.7, false], trunk: [4, false],
};

export class StubTrack {
  constructor(def) {
    Object.assign(this, def);
    const L = this.length;
    this.startX = -6;
    this.finishX = 0;
    const rnd = mulberry32(def.seed);
    this.obstacles = [];
    this.ramps = [];
    this.zones = [];
    this.signs = [];
    // rampy
    const rampAt = [[L * 0.2, 'small', 1, 3], [L * 0.45, 'big', 2, 3], [L * 0.7, 'ditch', 0, 2], [L * 0.88, 'hump', 0, 4]];
    rampAt.forEach(([x, kind, l0, l1], i) => {
      const big = kind === 'big';
      this.ramps.push({
        id: i, kind, x, up: big ? 6 : kind === 'hump' ? 9 : 4.5, hgt: big ? 1.8 : kind === 'hump' ? 0.5 : 0.8,
        landLen: 16, landH: big ? 1.2 : kind === 'ditch' ? 0 : 0.6, lane0: l0, lane1: l1,
      });
      this.signs.push({ x: x - 18, lane0: 0, lane1: 4, kind: 'ramp' });
    });
    // przeszkody
    let id = 0;
    for (let x = 28; x < L - 24; x += 11 + rnd() * 6) {
      if (this.ramps.some((r) => x > r.x - 8 && x < r.x + r.up + r.landLen + 4)) continue;
      const kind = def.kinds[Math.floor(rnd() * def.kinds.length)];
      const [h, low] = KIND[kind];
      const lane0 = Math.floor(rnd() * 5);
      const span = low ? Math.floor(rnd() * 3) : 0;
      this.obstacles.push({ id: id++, kind, x, w: kind === 'rail' ? 0.4 : 1.1, lane0, lane1: Math.min(4, lane0 + span), h, low, breakable: kind === 'pumpkin' || kind === 'snowman', broken: false, seed: rnd() });
      if (rnd() < 0.5) this.signs.push({ x: x - 17, lane0, lane1: Math.min(4, lane0 + span), kind: 'obstacle' });
    }
    for (const x of [L * 0.12, L * 0.33, L * 0.58, L * 0.8]) {
      const lane = rnd() < 0.5 ? 0 : 4;
      this.obstacles.push({ id: id++, kind: 'trunk', x, w: 1, lane0: lane, lane1: lane, h: 4, low: false, breakable: false, broken: false, seed: rnd(), tree: true });
    }
    // strefy
    const zt = def.zoneTypes;
    [[0.1, 8, 0, 4], [0.3, 14, 1, 4], [0.52, 12, 0, 3], [0.64, 6, 0, 4], [0.94, 6, 2, 3]].forEach(([f, len, l0, l1], i) => {
      const type = zt[i % zt.length];
      if (this.ramps.some((r) => f * L + len > r.x - 4 && f * L < r.x + r.up + r.landLen + 4)) return;
      this.zones.push({ type, x0: f * L, x1: f * L + len, lane0: l0, lane1: l1, stream: type === 'water' && len < 10 });
    });
    this.zones.push({ type: 'boost', x0: L * 0.38, x1: L * 0.38 + 5, lane0: 1, lane1: 3 });
  }

  baseHeightAt(x) {
    const L = this.length;
    const u = (wrap(x, L) / L) * Math.PI * 2;
    const raw = 2.2 * Math.sin(u * 2 + 0.5) + 1.3 * Math.sin(u * 3 + 1.7) + 0.5 * Math.sin(u * 5);
    const d = Math.abs(wrapDelta(x, 0, L));
    return raw * smooth(12, 34, d);
  }

  heightAt(x, lane) {
    x = wrap(x, this.length);
    let h = this.baseHeightAt(x);
    for (const r of this.ramps) {
      if (lane < r.lane0 || lane > r.lane1) continue;
      const d = wrapDelta(x, r.x, this.length);
      if (d >= 0 && d <= r.up) h += r.hgt * (d / r.up);
      else if (d > r.up && d <= r.up + r.landLen) {
        const t = (d - r.up) / r.landLen;
        h += r.landH * (1 - t);
        if (r.kind === 'ditch' && d < r.up + 7) h -= 0.9 * Math.sin(((d - r.up) / 7) * Math.PI);
      }
    }
    return h;
  }

  slopeAt(x, lane) {
    return (this.heightAt(x + 0.05, lane) - this.heightAt(x - 0.05, lane)) / 0.1;
  }

  surfaceAt(x, lane) {
    x = wrap(x, this.length);
    for (const z of this.zones) if (x >= z.x0 && x <= z.x1 && lane >= z.lane0 && lane <= z.lane1) return z.type;
    return 'ground';
  }

  obstaclesNear(x, range) {
    return this.obstacles.filter((o) => Math.abs(wrapDelta(o.x, x, this.length)) <= range);
  }

  reset() {
    for (const o of this.obstacles) o.broken = false;
  }
}
