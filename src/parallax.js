// Warstwy paralaksy: niebo, chmury, wzgórza (0.1×), las/budynki w oddali (0.3×), drzewa/krzewy (0.6×), pierwszy plan (1.3×).
// Każda warstwa jest kafelkowana z okresem P = L·f·PPM px (przy zoomie 1), więc przy cam.x = L wzór dokładnie się zamyka.
import { PPM } from './config.js';
import { mulberry32, mixHex, shade, wrapDelta } from './util.js';
import { drawTree, DECOR, DECOR_BIG, OUTL } from './scenery.js';

export const SKY = {
  Wiosna: ['#9fdcff', '#e6f7ff'],
  Lato: ['#7fd0ff', '#fff2c4'],
  Jesień: ['#ffd9a0', '#fff1d6'],
  Zima: ['#bcd8f2', '#f4f9ff'],
};
const HILL = { Wiosna: '#6fc552', Lato: '#9ec244', Jesień: '#c79a4c', Zima: '#dbe8f7' };
const CHUNK = 2048;

function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

// Kafelkowana warstwa z chunków. paint(ctx, u0, u1, P) rysuje zawartość w px warstwy dla zakresu [u0, u1] (okres P).
// Sprite ma wysokość H px; linia „ziemi” warstwy jest na dole sprite'a (y = H).
export class TiledLayer {
  constructor({ L, f, H, fv, off, sc, paint }) {
    const P0 = L * f * PPM;
    this.nC = Math.max(1, Math.ceil(P0 / CHUNK));
    this.cw = Math.round(P0 / this.nC);
    this.P = this.nC * this.cw;
    this.L = L;
    this.H = H;
    this.fv = fv;
    this.off = off;
    this.sc = sc;
    this.chunks = [];
    for (let c = 0; c < this.nC; c++) {
      const cv = mkCanvas(this.cw * sc, H * sc);
      const ctx = cv.getContext('2d');
      ctx.scale(sc, sc);
      ctx.translate(-c * this.cw, 0);
      paint(ctx, c * this.cw - 120, (c + 1) * this.cw + 120, this.P);
      this.chunks.push(cv);
    }
  }

  // extraU — dodatkowe przesunięcie (px warstwy), np. dryf chmur
  draw(ctx, cam, extraU = 0, alpha = 1) {
    const z = cam.zoom;
    const ax = cam.ax ?? 0.3, ay = cam.ay ?? 0.62;
    const u0 = (cam.x * this.P) / this.L + extraU - (cam.w * ax) / z;
    const u1 = u0 + cam.w / z;
    const baseY = cam.h * ay + cam.y * PPM * z * this.fv + this.off * z;
    const top = baseY - this.H * z;
    if (top > cam.h || baseY < 0) return;
    if (alpha !== 1) ctx.globalAlpha = alpha;
    const cw = this.cw, P = this.P;
    let k = Math.floor(u0 / cw);
    for (let guard = 0; guard < 40; guard++, k++) {
      const cu = k * cw;
      if (cu >= u1) break;
      const idx = ((k % this.nC) + this.nC) % this.nC;
      ctx.drawImage(this.chunks[idx], (cu - u0) * z, top, cw * z + 0.6, this.H * z);
    }
    if (alpha !== 1) ctx.globalAlpha = 1;
    void P;
  }
}

// okresowy szum 1D o okresie P (suma harmonicznych o całkowitej liczbie okresów)
function periodic(P, rnd, n = 5, maxK = 14) {
  const hs = [];
  for (let i = 0; i < n; i++) hs.push({ k: 1 + Math.floor(rnd() * maxK), a: 1 / (1 + i * 0.7), p: rnd() * 6.28 });
  const tot = hs.reduce((s, h) => s + h.a, 0);
  return (u) => hs.reduce((s, h) => s + h.a * Math.sin((u / P) * Math.PI * 2 * h.k + h.p), 0) / tot;
}

// rysuje funkcję z zawinięciem: obiekt o środku u i szerokości w rysowany też przesunięty o ±P
function wrapped(u0, u1, P, u, w, fn) {
  for (let s = -1; s <= 1; s++) {
    const uu = u + s * P;
    if (uu + w < u0 || uu - w > u1) continue;
    fn(uu);
  }
}

function items(rnd, P, n, make) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(make(((i + 0.15 + rnd() * 0.7) / n) * P, i));
  return out;
}

function ridge(ctx, u0, u1, P, fn, y0, fill, stroke, bottom) {
  ctx.beginPath();
  ctx.moveTo(u0, bottom);
  for (let u = u0; u <= u1 + 8; u += 8) ctx.lineTo(u, y0 - fn(u));
  ctx.lineTo(u1 + 8, bottom);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = stroke;
    ctx.beginPath();
    for (let u = u0; u <= u1 + 8; u += 8) (u === u0 ? ctx.moveTo : ctx.lineTo).call(ctx, u, y0 - fn(u));
    ctx.stroke();
  }
}

export class Parallax {
  constructor(track, quality = 1) {
    this.track = track;
    this.L = track.length;
    this.season = track.season;
    this.pal = track.colors;
    this.sc = Math.max(0.5, Math.min(1, quality));
    this.skyCache = null;
    this.skyH = -1;
    this.build();
  }

  build() {
    const { L, sc, pal, season } = this;
    const seed = this.track.seed;
    const sky = SKY[season] || SKY.Wiosna;
    const hillCol = HILL[season] || '#6fc552';
    const winter = season === 'Zima';
    const PADH = 420;

    // --- chmury (f = 0.1 + dryf) ---
    this.clouds = new TiledLayer({
      L, f: 0.1, H: 150, fv: 0, off: 0, sc,
      paint: (ctx, u0, u1, P) => {
        const rnd = mulberry32(seed * 31 + 7);
        const cl = items(rnd, P, Math.max(3, Math.round(P / 420)), (u, i) => ({ u, y: 58 + rnd() * 50, s: 0.7 + rnd() * 0.7, k: i }));
        for (const c of cl) {
          wrapped(u0, u1, P, c.u, 160 * c.s, (uu) => {
            const s = c.s;
            const lobes = [[-48, 6, 24], [-18, -8, 32], [18, -12, 30], [50, 2, 24], [0, 8, 26]];
            ctx.fillStyle = 'rgba(120,140,190,0.28)';
            ctx.beginPath();
            ctx.ellipse(uu + 4 * s, c.y + 24 * s, 76 * s, 11 * s, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(206,218,240,0.95)';
            for (const [dx, dy, r] of lobes) { ctx.beginPath(); ctx.arc(uu + dx * s, c.y + (dy + 6) * s, r * s, 0, Math.PI * 2); ctx.fill(); }
            ctx.fillStyle = 'rgba(255,255,255,0.96)';
            for (const [dx, dy, r] of lobes) { ctx.beginPath(); ctx.arc(uu + dx * s, c.y + dy * s, r * s, 0, Math.PI * 2); ctx.fill(); }
          });
        }
      },
    });
    this.clouds.anchorTop = 0.04;

    // --- wzgórza (0.1×): dwie grzbiety ---
    const rndH = mulberry32(seed * 17 + 3);
    this.hills = new TiledLayer({
      L, f: 0.1, H: 150 + PADH, fv: 0.25, off: -52 + PADH, sc,
      paint: (ctx, u0, u1, P) => {
        const r1 = mulberry32(seed * 19 + 1);
        const f1 = periodic(P, r1, 4, 6);
        const f2 = periodic(P, r1, 5, 10);
        const far = mixHex(hillCol, sky[0], 0.55);
        const near = mixHex(hillCol, sky[1], 0.22);
        const gy = 150;
        if (winter) {
          // ośnieżone góry
          const fm = periodic(P, r1, 6, 9);
          ctx.beginPath();
          ctx.moveTo(u0, gy + PADH);
          for (let u = u0; u <= u1 + 6; u += 6) {
            const v = Math.abs(fm(u)) * 1.6 + f1(u) * 0.3;
            ctx.lineTo(u, gy - 40 - 90 * Math.min(1, v + 0.15));
          }
          ctx.lineTo(u1 + 6, gy + PADH);
          ctx.closePath();
          ctx.fillStyle = '#b8cde6';
          ctx.fill();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = 'rgba(70,90,130,0.6)';
          ctx.stroke();
        } else {
          ridge(ctx, u0, u1, P, (u) => 70 + f1(u) * 38, gy, far, 'rgba(58,70,40,0.35)', gy + PADH);
        }
        ridge(ctx, u0, u1, P, (u) => 28 + f2(u) * 24, gy, near, 'rgba(58,36,18,0.5)', gy + PADH);
        void rndH;
      },
    });

    // --- mid (0.3×): las, stodoły, wiatraki, chatki ---
    const groundMid = mixHex(pal.grass, '#5a7a8a', 0.35);
    this.mid = new TiledLayer({
      L, f: 0.3, H: 190 + PADH, fv: 0.5, off: -18 + PADH, sc,
      paint: (ctx, u0, u1, P) => {
        const gy = 190;
        const rnd = mulberry32(seed * 23 + 5);
        const wob = periodic(P, rnd, 3, 5);
        const ground = (u) => gy - 5 - wob(u) * 5;
        ridge(ctx, u0, u1, P, (u) => gy - ground(u) + 0, gy, groundMid, null, gy + PADH);
        const treeCols = this.track.treeColors;
        const kinds = this.track.trees;
        const nTrees = Math.round(P / 34);
        const list = items(rnd, P, nTrees, (u) => ({ u, size: 11 + rnd() * 9, kind: kinds[Math.floor(rnd() * kinds.length)], seed: rnd() }));
        const big = this.track.decor.filter((d) => DECOR_BIG.includes(d) && d !== 'pond');
        const bigItems = [];
        if (big.length) {
          const nB = Math.max(2, Math.round(P / 900));
          for (let i = 0; i < nB; i++) bigItems.push({ u: ((i + 0.3 + rnd() * 0.4) / nB) * P, kind: big[i % big.length], seed: rnd() });
        }
        list.sort((a, b) => a.size - b.size);
        // las — najpierw drzewa, potem budynki przed nimi w przerwach
        for (const t of list) {
          if (bigItems.some((b) => Math.abs(wrapDeltaP(t.u, b.u, P)) < 50)) continue;
          wrapped(u0, u1, P, t.u, 60, (uu) => drawTree(ctx, t.kind, uu, ground(uu), t.size, treeCols, t.seed, season));
        }
        for (const b of bigItems) {
          wrapped(u0, u1, P, b.u, 90, (uu) => {
            const r = mulberry32(Math.floor(b.seed * 1e9));
            DECOR[b.kind](ctx, uu, ground(uu) + 2, 0.62, r, pal, 0);
          });
        }
        // mgiełka
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = mixHex(sky[1], '#ffffff', 0.2) + '55';
        ctx.fillRect(u0, 0, u1 - u0, gy + PADH);
        ctx.globalCompositeOperation = 'source-over';
      },
    });

    // --- drzewa i krzewy (0.6×) ---
    const groundNear = mixHex(pal.grass, '#2a5a2a', 0.18);
    this.near = new TiledLayer({
      L, f: 0.6, H: 300 + PADH, fv: 0.8, off: -6 + PADH, sc,
      paint: (ctx, u0, u1, P) => {
        const gy = 300;
        const rnd = mulberry32(seed * 41 + 9);
        const wob = periodic(P, rnd, 4, 8);
        const ground = (u) => gy - 3 - wob(u) * 4;
        ridge(ctx, u0, u1, P, (u) => gy - ground(u), gy, groundNear, 'rgba(40,25,15,0.35)', gy + PADH);
        const treeCols = this.track.treeColors;
        const kinds = this.track.trees;
        const nT = Math.round(P / 120);
        const list = items(rnd, P, nT, (u) => ({ u, size: 24 + rnd() * 16, kind: kinds[Math.floor(rnd() * kinds.length)], seed: rnd(), bush: rnd() < 0.3 }));
        list.sort((a, b) => a.size - b.size);
        for (const t of list) {
          wrapped(u0, u1, P, t.u, 120, (uu) => {
            if (t.bush) DECOR.bush(ctx, uu, ground(uu) + 1, 0.9 + t.seed * 0.6, mulberry32(Math.floor(t.seed * 1e9)), bushPal(this.track));
            else drawTree(ctx, t.kind, uu, ground(uu) + 1, t.size, treeCols, t.seed, season);
          });
        }
        // krzewy i kępy między drzewami
        const nB = Math.round(P / 70);
        for (let i = 0; i < nB; i++) {
          const u = rnd() * P, k = rnd();
          wrapped(u0, u1, P, u, 60, (uu) => {
            if (k < 0.6) DECOR.bush(ctx, uu, ground(uu) + 1, 0.7 + k * 0.6, mulberry32(i * 77 + 1), bushPal(this.track));
            else DECOR.tufts(ctx, uu, ground(uu) + 1, 1, mulberry32(i * 31 + 2), pal);
          });
        }
      },
    });

    // --- pierwszy plan (1.3×) ---
    this.front = new TiledLayer({
      L, f: 1.3, H: 56, fv: 0, off: 0, sc,
      paint: (ctx, u0, u1, P) => {
        const rnd = mulberry32(seed * 53 + 11);
        const dec = this.track.decor;
        const list = [];
        const n = Math.round(P / 55);
        for (let i = 0; i < n; i++) list.push({ u: rnd() * P, k: rnd(), seed: rnd(), type: Math.floor(rnd() * 6) });
        // płotek niski
        const fenceU = [];
        for (let i = 0; i < 6; i++) fenceU.push([rnd() * P, 90 + rnd() * 160]);
        for (const [u, len] of fenceU) {
          wrapped(u0, u1, P, u + len / 2, len, (uu) => fence(ctx, uu - len / 2, 56, len, pal));
        }
        for (const t of list) {
          wrapped(u0, u1, P, t.u, 50, (uu) => {
            const r = mulberry32(Math.floor(t.seed * 1e9));
            const base = 58;
            if (t.type === 0 || t.type === 1) DECOR.tufts(ctx, uu, base, 1.1, r, pal);
            else if (t.type === 2 && !winterOnly(season)) DECOR.flowers(ctx, uu, base, 0.8, r);
            else if (t.type === 3) DECOR.rockSmall(ctx, uu, base, 0.55, r);
            else if (t.type === 4 && dec.includes('mushrooms')) DECOR.mushrooms(ctx, uu, base, 0.7, r);
            else if (t.type === 4 && winterOnly(season)) DECOR.snowPile(ctx, uu, base + 3, 0.7, r);
            else DECOR.tufts(ctx, uu, base, 1.4, r, pal);
          });
        }
      },
    });
  }

  skyGrad(ctx, cam) {
    if (this.skyH !== cam.h) {
      const sky = SKY[this.season] || SKY.Wiosna;
      const g = ctx.createLinearGradient(0, 0, 0, cam.h * (cam.ay ?? 0.62));
      g.addColorStop(0, sky[0]);
      g.addColorStop(1, sky[1]);
      this.skyCache = g;
      this.skyH = cam.h;
    }
    return this.skyCache;
  }

  draw(ctx, cam, time) {
    ctx.fillStyle = this.skyGrad(ctx, cam);
    ctx.fillRect(0, 0, cam.w, cam.h);
    // słońce
    const z = Math.max(0.5, cam.zoom);
    const sx = cam.w * 0.8, sy = cam.h * 0.17;
    const R = 34 * z;
    const winter = this.season === 'Zima';
    ctx.fillStyle = winter ? 'rgba(255,255,255,0.35)' : 'rgba(255,240,170,0.3)';
    ctx.beginPath(); ctx.arc(sx, sy, R * 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = winter ? 'rgba(255,255,255,0.5)' : 'rgba(255,240,170,0.5)';
    ctx.beginPath(); ctx.arc(sx, sy, R * 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = winter ? '#fffdf4' : '#ffe56a';
    ctx.strokeStyle = winter ? 'rgba(160,180,210,0.8)' : '#e8a800';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(sx, sy, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    this.clouds.drawTop(ctx, cam, time * 9);
    this.hills.draw(ctx, cam);
    this.mid.draw(ctx, cam);
    this.near.draw(ctx, cam);
  }

  drawFront(ctx, cam) {
    const z = cam.zoom;
    const L = this.front;
    const u0 = (cam.x * L.P) / L.L - (cam.w * (cam.ax ?? 0.3)) / z;
    const u1 = u0 + cam.w / z;
    const top = cam.h - L.H * z;
    ctx.globalAlpha = 0.9;
    const cw = L.cw;
    let k = Math.floor(u0 / cw);
    for (let g = 0; g < 40; g++, k++) {
      const cu = k * cw;
      if (cu >= u1) break;
      ctx.drawImage(L.chunks[((k % L.nC) + L.nC) % L.nC], (cu - u0) * z, top + 2 * z, cw * z + 0.6, L.H * z);
    }
    ctx.globalAlpha = 1;
  }
}

TiledLayer.prototype.drawTop = function (ctx, cam, extraU) {
  const z = cam.zoom;
  const ax = cam.ax ?? 0.3;
  const u0 = (cam.x * this.P) / this.L + extraU - (cam.w * ax) / z;
  const u1 = u0 + cam.w / z;
  const top = cam.h * this.anchorTop;
  const cw = this.cw;
  let k = Math.floor(u0 / cw);
  for (let g = 0; g < 40; g++, k++) {
    const cu = k * cw;
    if (cu >= u1) break;
    ctx.drawImage(this.chunks[((k % this.nC) + this.nC) % this.nC], (cu - u0) * z, top, cw * z + 0.6, this.H * z);
  }
};

const winterOnly = (s) => s === 'Zima';

function wrapDeltaP(a, b, P) {
  return wrapDelta(a, b, P);
}

function bushPal(track) {
  const s = track.season;
  if (s === 'Jesień') return { bush: ['#a8501a', '#d4752a', '#f2a64a'], berry: '#b32d22' };
  if (s === 'Zima') return { bush: ['#2c6a4c', '#3a8a62', '#e8f2ff'], berry: '#d93a3a' };
  if (s === 'Wiosna') return { bush: ['#3c9a3a', '#5cbc4c', '#9ae27a'], berry: '#ff8ac0' };
  return { bush: ['#3c8f3a', '#56b04a', '#86d46a'], berry: null };
}

function fence(ctx, x, baseY, len, pal) {
  const h = 26;
  const col = pal.fence || '#fff6e4';
  ctx.lineJoin = 'round';
  for (const [y, hh] of [[baseY - h + 4, 5], [baseY - h * 0.5, 5]]) {
    ctx.fillStyle = col;
    ctx.strokeStyle = '#2c1c10';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(x, y, len, hh, 2);
    ctx.fill();
    ctx.stroke();
  }
  for (let px = x + 4; px < x + len; px += 38) {
    ctx.fillStyle = pal.fenceDark || '#c9b79a';
    ctx.strokeStyle = '#2c1c10';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(px - 3.5, baseY - h - 2, 7, h + 2, 2);
    ctx.fill();
    ctx.stroke();
  }
}
