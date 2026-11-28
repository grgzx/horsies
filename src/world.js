// Rysowanie świata w widoku z boku: tło (paralaksa), pasy gruntu z przeszkodami/rampami/strefami, pierwszy plan.
import { PPM, LANE_DY, LANES } from './config.js';
import { visibleSpan, laneScale } from './view.js';
import { shade, mixHex, wrapDelta, mulberry32 } from './util.js';
import { drawTree, DECOR, DECOR_BIG, OUTL, treeFamily } from './scenery.js';
import { drawObstacle, drawRamp, drawSign } from './obstaclesRender.js';
import { Parallax } from './parallax.js';
import { drawAmbient } from './particles.js';
import { t } from './i18n.js';

const MAXP = 1400;
const hash = (i, k) => {
  let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(k + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
};
const LANE_SHADE = [-0.16, -0.1, -0.05, 0, 0.05];
const CROWN_OFF = { round: 1.15, fir: 0.35, bare: 1.2, birch: 1.7 };

export class WorldRenderer {
  constructor(track, quality = 1) {
    this.track = track;
    this.q = quality;
    this.L = track.length;
    this.pal = track.colors;
    this.season = track.season;
    this.N = Math.ceil(this.L / 0.4);
    this.step = this.L / this.N;
    this.par = new Parallax(track, quality);
    this.px = new Float32Array(MAXP);
    this.py = new Float32Array(MAXP);
    this.pidx = new Int32Array(MAXP);
    this.zx = new Float32Array(MAXP);
    this.zy = new Float32Array(MAXP);
    this.n = 0;
    this.lips = [0, 0, 0, 0, 0, 0, 0, 0];
    const pal = this.pal;
    this.lc = [];
    for (let l = 0; l < LANES; l++) {
      const s = LANE_SHADE[l];
      this.lc.push({
        road: shade(pal.road, s), dot: shade(pal.roadDot, s), grass: shade(pal.grass, s * 0.9),
        grass2: shade(pal.grass2, s * 0.9), line: shade(pal.edge, -0.15 + s * 0.5), tuft: shade(pal.grass2, -0.25),
      });
    }
    this.soil = shade(pal.edge, -0.36);
    this.soilDot = shade(pal.edge, -0.5);
    this.soilLight = shade(pal.edge, -0.12);
    this.meadow = shade(pal.grass, -0.2);
    this.meadowDot = shade(pal.grass, -0.34);
    this.laneRamps = [];
    this.laneObs = [];
    this.laneZones = [];
    this.laneSigns = [];
    for (let l = 0; l < LANES; l++) {
      this.laneRamps.push(track.ramps.filter((r) => l >= r.lane0 && l <= r.lane1));
      this.laneObs.push(track.obstacles.filter((o) => l >= o.lane0 && l <= o.lane1));
      this.laneZones.push(track.zones.filter((z) => l >= z.lane0 && l <= z.lane1));
      this.laneSigns.push((track.signs || []).filter((s) => l >= s.lane0 && l <= s.lane1));
    }
    this.trunks = track.obstacles.filter((o) => o.kind === 'trunk');
    this.crowns = new Map();
    this.buildBackDecor();
  }

  // dekoracje stojące za pasem 0 (deterministycznie z seed)
  buildBackDecor() {
    const t = this.track;
    const rnd = mulberry32(t.seed * 71 + 13);
    const kinds = t.decor;
    const limit = { barn: 2, windmill: 1, cabin: 2, pond: 2 };
    const used = {};
    this.backDecor = [];
    for (let x = 14; x < this.L - 14; x += 7 + rnd() * 12) {
      let kind = kinds[Math.floor(rnd() * kinds.length)];
      if (DECOR_BIG.includes(kind)) {
        used[kind] = (used[kind] || 0) + 1;
        if (used[kind] > (limit[kind] || 1)) kind = 'bush';
      }
      if (!DECOR[kind]) continue;
      const sc = kind === 'barn' ? 1.7 : kind === 'windmill' ? 1.8 : kind === 'cabin' ? 1.6 : kind === 'pond' ? 1.6 : kind === 'haystack' ? 1.2 : kind === 'bush' ? 1.5 : kind === 'sunflowers' ? 1.2 : 1.1;
      this.backDecor.push({ x, kind, sc, seed: Math.floor(rnd() * 1e9) });
      if (DECOR_BIG.includes(kind) && kind !== 'pond') x += 14;
    }
  }

  // próbkowanie linii terenu pasa (lane<0 = pas wirtualny za pasem 0, teren bazowy)
  sample(cam, lane) {
    const L = this.L, z = cam.zoom, tr = this.track;
    const { back, ahead } = visibleSpan(cam);
    const step = this.step;
    const xl = cam.x - back - 2 * step, xr = cam.x + ahead + 2 * step;
    const i0 = Math.floor(xl / step);
    let i1 = Math.floor(xr / step) + 1;
    if (i1 - i0 > MAXP - 12) i1 = i0 + MAXP - 12;
    const k = PPM * z;
    const ox = cam.w * (cam.ax ?? 0.3) - cam.x * k;
    const oy = cam.h * (cam.ay ?? 0.62) + cam.y * k + lane * LANE_DY * z;
    const base = lane < 0;
    let nl = 0;
    const lips = this.lips;
    if (!base) {
      for (const r of this.laneRamps[lane]) {
        const lip = cam.x + wrapDelta(r.x + r.up, cam.x, L);
        if (lip >= xl && lip <= xr && nl < 8) {
          let j = nl++;
          while (j > 0 && lips[j - 1] > lip) { lips[j] = lips[j - 1]; j--; }
          lips[j] = lip;
        }
      }
    }
    let n = 0, li = 0;
    const px = this.px, py = this.py, pidx = this.pidx;
    for (let i = i0; i <= i1; i++) {
      const x = i * step;
      while (li < nl && lips[li] <= x) {
        const a = lips[li] - 1e-3, b = lips[li] + 1e-3;
        px[n] = ox + a * k; py[n] = oy - tr.heightAt(a, lane) * k; pidx[n++] = -1;
        px[n] = ox + b * k; py[n] = oy - tr.heightAt(b, lane) * k; pidx[n++] = -1;
        li++;
      }
      px[n] = ox + x * k;
      py[n] = oy - (base ? tr.baseHeightAt(x) : tr.heightAt(x, lane)) * k;
      pidx[n++] = i;
    }
    this.n = n;
    return n;
  }

  // wypełnia pas od linii terenu (+dy0) o grubość th (px); th<0 = do dołu widoku
  bandPath(ctx, dy0, th, bottom) {
    const n = this.n, px = this.px, py = this.py;
    ctx.beginPath();
    ctx.moveTo(px[0], py[0] + dy0);
    for (let i = 1; i < n; i++) ctx.lineTo(px[i], py[i] + dy0);
    if (th < 0) {
      ctx.lineTo(px[n - 1], bottom);
      ctx.lineTo(px[0], bottom);
    } else {
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(px[i], py[i] + dy0 + th);
    }
    ctx.closePath();
  }

  linePath(ctx, dy) {
    const n = this.n, px = this.px, py = this.py;
    ctx.beginPath();
    ctx.moveTo(px[0], py[0] + dy);
    for (let i = 1; i < n; i++) ctx.lineTo(px[i], py[i] + dy);
  }

  // --- TŁO ---------------------------------------------------------------
  drawBack(ctx, cam, time) {
    this.par.draw(ctx, cam, time);
    const z = cam.zoom, L = this.L, pal = this.pal;
    // łąka za pasem 0
    const ml = -1.45;
    this.sample(cam, ml);
    this.bandPath(ctx, 0, -1, cam.h);
    ctx.fillStyle = this.meadow;
    ctx.fill();
    ctx.fillStyle = this.meadowDot;
    ctx.beginPath();
    const k = PPM * z;
    for (let j = 0; j < this.n; j++) {
      const i = this.pidx[j];
      if (i < 0) continue;
      const wi = ((i % this.N) + this.N) % this.N;
      if (hash(wi, 71) < 0.6) {
        const s = Math.max(1.6, 2.4 * z);
        ctx.rect(this.px[j] + hash(wi, 72) * 6, this.py[j] + (3 + hash(wi, 73) * 20) * z, s, s * 0.8);
      }
    }
    ctx.fill();
    this.linePath(ctx, 0);
    ctx.lineWidth = Math.max(2, 3 * z);
    ctx.strokeStyle = shade(pal.grass, -0.45);
    ctx.lineJoin = 'round';
    ctx.stroke();
    // dekoracje
    const { back, ahead } = visibleSpan(cam);
    const dl = -0.9;
    const ls = laneScale(dl);
    const oy = cam.h * (cam.ay ?? 0.62) + cam.y * k + dl * LANE_DY * z;
    for (const it of this.backDecor) {
      const dx = wrapDelta(it.x, cam.x, L);
      if (dx < -back - 6 || dx > ahead + 6) continue;
      const sx = cam.w * (cam.ax ?? 0.3) + dx * k;
      const gy = oy - this.track.baseHeightAt(it.x) * k;
      ctx.save();
      ctx.translate(sx, gy);
      const s = it.sc * z * ls;
      ctx.scale(s, s);
      DECOR[it.kind](ctx, 0, 0, 1, mulberry32(it.seed), pal, time);
      ctx.restore();
    }
    // płot tylny
    this.drawBackFence(ctx, cam);
  }

  drawBackFence(ctx, cam) {
    const z = cam.zoom, pal = this.pal;
    const fl = -0.55;
    this.sample(cam, fl);
    const n = this.n, px = this.px, py = this.py, pidx = this.pidx;
    const hm = 0.55 * PPM * z;
    // słupki
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2c1c10';
    ctx.lineWidth = Math.max(3, 6 * z);
    ctx.beginPath();
    for (let j = 0; j < n; j++) {
      const i = pidx[j];
      if (i < 0 || (((i % this.N) + this.N) % this.N) % 6) continue;
      ctx.moveTo(px[j], py[j] + 2 * z);
      ctx.lineTo(px[j], py[j] - hm * 1.25);
    }
    ctx.stroke();
    ctx.strokeStyle = pal.fenceDark;
    ctx.lineWidth = Math.max(1.6, 3.2 * z);
    ctx.stroke();
    for (const [f, w] of [[1.0, 1], [0.5, 1]]) {
      ctx.lineWidth = Math.max(3, 6 * z) * w;
      ctx.strokeStyle = '#2c1c10';
      this.linePath(ctx, -hm * f);
      ctx.stroke();
      ctx.lineWidth = Math.max(1.6, 3.2 * z) * w;
      ctx.strokeStyle = pal.fence;
      ctx.stroke();
    }
  }

  // --- PAS ---------------------------------------------------------------
  drawLane(ctx, cam, lane, time) {
    const z = cam.zoom, ls = laneScale(lane), pal = this.pal, lc = this.lc[lane];
    const tr = this.track, L = this.L;
    const k = PPM * z;
    const TB = (lane === LANES - 1 ? 32 : 27) * z;
    const sodT = Math.max(3, 6 * z * ls);
    this.sample(cam, lane);
    const n = this.n, px = this.px, py = this.py, pidx = this.pidx;
    // gleba do dołu
    this.bandPath(ctx, 0, -1, cam.h);
    ctx.fillStyle = this.soil;
    ctx.fill();
    // nawierzchnia toru
    this.bandPath(ctx, 0, TB, 0);
    ctx.fillStyle = lc.road;
    ctx.fill();
    // faktura nawierzchni (kropki / kreski)
    ctx.fillStyle = lc.dot;
    ctx.beginPath();
    for (let j = 0; j < n; j++) {
      const i = pidx[j];
      if (i < 0) continue;
      const wi = ((i % this.N) + this.N) % this.N;
      const r = hash(wi, lane);
      if (r < 0.75) {
        const w = (2 + hash(wi, 5) * 4) * z;
        ctx.rect(px[j] + hash(wi, 6) * 8 * z, py[j] + sodT + 2 + hash(wi, 7) * (TB - sodT - 6), w, Math.max(1.2, 1.6 * z));
      }
      if (r < 0.3) ctx.rect(px[j] + 3 * z, py[j] + sodT + 2 + hash(wi, 8) * (TB - sodT - 6), Math.max(1.5, 2 * z), Math.max(1.5, 2 * z));
    }
    ctx.fill();
    if (lane === LANES - 1) this.drawSoil(ctx, cam, TB);
    // zakończenie krawędzi pasa
    this.linePath(ctx, TB);
    ctx.lineWidth = Math.max(1.4, 2.2 * z);
    ctx.strokeStyle = lc.line;
    ctx.stroke();
    if (lane === LANES - 1) {
      ctx.lineWidth = Math.max(2.5, 4 * z);
      ctx.strokeStyle = shade(pal.edge, -0.4);
      ctx.stroke();
    }
    // darń
    this.bandPath(ctx, 0, sodT, 0);
    ctx.fillStyle = lc.grass;
    ctx.fill();
    this.linePath(ctx, sodT);
    ctx.lineWidth = Math.max(1.2, 1.6 * z);
    ctx.strokeStyle = lc.line;
    ctx.stroke();
    // kępki trawy nad linią
    ctx.strokeStyle = lc.tuft;
    ctx.lineWidth = Math.max(1.2, 1.8 * z);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let j = 0; j < n; j++) {
      const i = pidx[j];
      if (i < 0) continue;
      const wi = ((i % this.N) + this.N) % this.N;
      if (hash(wi, 31 + lane) < 0.38) {
        const h = (3 + hash(wi, 32) * 4) * z * ls;
        const x0 = px[j] + hash(wi, 33) * 5 * z;
        const y0 = py[j] + sodT * 0.6;
        ctx.moveTo(x0, y0); ctx.lineTo(x0 - 2 * z, y0 - h);
        ctx.moveTo(x0, y0); ctx.lineTo(x0 + 1.5 * z, y0 - h * 1.15);
      }
    }
    ctx.stroke();
    this.linePath(ctx, 0);
    ctx.lineWidth = Math.max(1.8, 2.8 * z);
    ctx.strokeStyle = shade(pal.edge, -0.45);
    ctx.lineJoin = 'round';
    ctx.stroke();

    this.drawZones(ctx, cam, lane, TB, time);
    this.drawFinishLine(ctx, cam, lane, TB);
    const rl = this.laneRamps[lane];
    for (let i = 0; i < rl.length; i++) drawRamp(ctx, rl[i], cam, tr, lane, time, pal);
    this.drawSigns(ctx, cam, lane, time);
    this.drawObstacles(ctx, cam, lane, time);
    if (lane === 0) this.drawGate(ctx, cam, time);
    if (lane === LANES - 1) this.drawGateFlags(ctx, cam, time);
  }

  // dolna część „ziemi” poniżej pasa 4: warstwy, kamyki
  drawSoil(ctx, cam, TB) {
    const n = this.n, px = this.px, py = this.py, pidx = this.pidx, z = cam.zoom;
    const bottom = cam.h;
    ctx.lineCap = 'round';
    ctx.strokeStyle = this.soilDot;
    ctx.lineWidth = Math.max(1.4, 2 * z);
    ctx.beginPath();
    for (let j = 0; j < n; j++) {
      const i = pidx[j];
      if (i < 0) continue;
      const wi = ((i % this.N) + this.N) % this.N;
      if (wi & 1) continue;
      const y = py[j] + TB + 8 * z + hash(wi, 41) * 40 * z;
      if (y > bottom) continue;
      ctx.moveTo(px[j], y);
      ctx.lineTo(px[j] + (4 + hash(wi, 42) * 9) * z, y + (hash(wi, 43) - 0.5) * 3);
    }
    ctx.stroke();
    ctx.fillStyle = this.soilLight;
    ctx.beginPath();
    for (let j = 0; j < n; j++) {
      const i = pidx[j];
      if (i < 0) continue;
      const wi = ((i % this.N) + this.N) % this.N;
      if (hash(wi, 44) < 0.35) {
        const y = py[j] + TB + 10 * z + hash(wi, 45) * 60 * z;
        if (y > bottom) continue;
        const r = (2.5 + hash(wi, 46) * 3.5) * z;
        ctx.moveTo(px[j] + r, y);
        ctx.ellipse(px[j], y, r, r * 0.75, 0, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  }

  // ścieżka wzdłuż terenu pasa dla zakresu x [xa, xb] (blisko kamery; xa,xb względem cam.x w m): górna linia + dolna z offsetem
  stripPath(ctx, cam, lane, da, db, dy0, dy1) {
    const z = cam.zoom, k = PPM * z, tr = this.track, L = this.L;
    const ox = cam.w * (cam.ax ?? 0.3);
    const oy = cam.h * (cam.ay ?? 0.62) - 0 + lane * LANE_DY * z;
    const n = Math.max(2, Math.ceil((db - da) / 0.4));
    const xs = this.zx, ys = this.zy;
    const m = Math.min(n, MAXP - 1);
    for (let i = 0; i <= m; i++) {
      const d = da + ((db - da) * i) / m;
      xs[i] = ox + d * k;
      ys[i] = oy + (cam.y - tr.heightAt(cam.x + d, lane)) * k;
    }
    ctx.beginPath();
    ctx.moveTo(xs[0], ys[0] + dy0);
    for (let i = 1; i <= m; i++) ctx.lineTo(xs[i], ys[i] + dy0);
    for (let i = m; i >= 0; i--) ctx.lineTo(xs[i], ys[i] + dy1);
    ctx.closePath();
    return m;
  }

  drawZones(ctx, cam, lane, TB, time) {
    const zs = this.laneZones[lane];
    if (!zs.length) return;
    const z = cam.zoom, L = this.L, pal = this.pal, k = PPM * z;
    const { back, ahead } = visibleSpan(cam);
    const sod = Math.max(3, 6 * z * laneScale(lane));
    for (const zn of zs) {
      const half = (zn.x1 - zn.x0) / 2;
      const dc = wrapDelta((zn.x0 + zn.x1) / 2, cam.x, L);
      if (dc + half < -back - 1 || dc - half > ahead + 1) continue;
      const a = dc - half, b = dc + half;
      ctx.save();
      this.stripPath(ctx, cam, lane, a, b, 0, TB);
      ctx.clip();
      const sx0 = cam.w * (cam.ax ?? 0.3) + a * k;
      const sx1 = cam.w * (cam.ax ?? 0.3) + b * k;
      const sy = cam.h * (cam.ay ?? 0.62) + lane * LANE_DY * z + (cam.y - this.track.baseHeightAt(cam.x + (a + b) / 2)) * k;
      const y0 = sy - 60 * z, y1 = sy + TB + 6 * z;
      void y0;
      if (zn.type === 'water') {
        const g = ctx.createLinearGradient(0, sy, 0, sy + TB);
        g.addColorStop(0, pal.water);
        g.addColorStop(1, pal.waterDark);
        ctx.fillStyle = g;
        ctx.fillRect(sx0 - 2, sy - 90 * z, sx1 - sx0 + 4, 90 * z + TB + 20 * z);
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = Math.max(1.4, 2.2 * z);
        ctx.beginPath();
        const sp = zn.stream ? 1.6 : 0.5;
        for (let x = Math.ceil(a * 1.2) / 1.2; x < b; x += 0.9) {
          const yy = this.waterY(cam, lane, x) + (4 + ((x * 7.3) % 1 + 1) % 1 * (TB / z - 8)) * z * 0.9;
          const sx = cam.w * (cam.ax ?? 0.3) + (x + Math.sin(time * 2 * sp + x * 3) * 0.12) * k;
          ctx.moveTo(sx - 5 * z, yy);
          ctx.quadraticCurveTo(sx, yy - 3 * z, sx + 5 * z, yy);
        }
        ctx.stroke();
        if (zn.stream) {
          ctx.strokeStyle = 'rgba(255,255,255,0.5)';
          ctx.beginPath();
          for (let x = Math.ceil(a); x < b; x += 1.7) {
            const sx = cam.w * (cam.ax ?? 0.3) + (x + ((time * 1.2) % 1.7)) * k;
            const yy = sy + TB * 0.55;
            ctx.moveTo(sx, yy);
            ctx.lineTo(sx + 9 * z, yy);
          }
          ctx.stroke();
        }
      } else if (zn.type === 'mud') {
        ctx.fillStyle = '#6e4a2a';
        ctx.fillRect(sx0 - 2, sy - 90 * z, sx1 - sx0 + 4, 90 * z + TB + 20 * z);
        ctx.fillStyle = '#85603a';
        const nb = Math.round((b - a) * 1.2);
        for (let i = 0; i < nb; i++) {
          const hx = Math.floor(zn.x0 * 3) + i;
          const x = sx0 + hash(hx, 91) * (sx1 - sx0);
          ctx.beginPath();
          ctx.ellipse(x, sy + sod + hash(hx, 92) * (TB - sod) * 0.8, (6 + hash(hx, 93) * 9) * z, (2.5 + hash(hx, 94) * 3) * z, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#4e3219';
        for (let i = 0; i < nb; i++) {
          const hx = Math.floor(zn.x0 * 3) + i;
          ctx.beginPath();
          ctx.arc(sx0 + hash(hx, 95) * (sx1 - sx0), sy + sod + hash(hx, 96) * (TB - sod), (1.4 + hash(hx, 97) * 2) * z, 0, Math.PI * 2);
          ctx.fill();
        }
        // bąbelki
        ctx.strokeStyle = 'rgba(40,25,10,0.7)';
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 3; i++) {
          const ph = (time * 0.7 + i * 0.37) % 1;
          const x = sx0 + hash(Math.floor(zn.x0) + i, 98) * (sx1 - sx0);
          ctx.beginPath();
          ctx.arc(x, sy + sod + 3 * z, (1.5 + ph * 3) * z, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (zn.type === 'ice') {
        const g = ctx.createLinearGradient(sx0, 0, sx1, 0);
        g.addColorStop(0, '#bfe6ff');
        g.addColorStop(1, '#9fd2f5');
        ctx.fillStyle = g;
        ctx.fillRect(sx0 - 2, sy - 90 * z, sx1 - sx0 + 4, 90 * z + TB + 20 * z);
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = Math.max(1.4, 2.4 * z);
        ctx.beginPath();
        const ni = Math.round((b - a) * 1.4);
        for (let i = 0; i < ni; i++) {
          const hx = Math.floor(zn.x0 * 3) + i;
          const x = sx0 + hash(hx, 81) * (sx1 - sx0);
          const y = sy + sod + 2 + hash(hx, 82) * (TB - sod - 4);
          ctx.moveTo(x, y);
          ctx.lineTo(x + (8 + hash(hx, 83) * 14) * z, y + (hash(hx, 84) - 0.5) * 5 * z);
        }
        ctx.stroke();
        // połysk przesuwający się
        const ph = ((time * 0.35) % 1) * (sx1 - sx0 + 80 * z) - 40 * z;
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.moveTo(sx0 + ph, sy - 80 * z);
        ctx.lineTo(sx0 + ph + 14 * z, sy - 80 * z);
        ctx.lineTo(sx0 + ph - 10 * z, sy + TB + 10 * z);
        ctx.lineTo(sx0 + ph - 24 * z, sy + TB + 10 * z);
        ctx.fill();
      } else if (zn.type === 'boost') {
        ctx.fillStyle = '#ffd04a';
        ctx.fillRect(sx0 - 2, sy - 90 * z, sx1 - sx0 + 4, 90 * z + TB + 20 * z);
        ctx.fillStyle = '#ffe58a';
        ctx.fillRect(sx0 - 2, sy - 90 * z, sx1 - sx0 + 4, 90 * z + sod + 3 * z);
      }
      ctx.restore();
      // obrys
      const col = zn.type === 'water' ? 'rgba(20,70,110,0.9)' : zn.type === 'mud' ? '#3c2610' : zn.type === 'ice' ? '#6ba0cf' : '#b8730a';
      this.stripPath(ctx, cam, lane, a, b, 0, TB);
      ctx.lineWidth = Math.max(1.6, 2.4 * z);
      ctx.strokeStyle = col;
      ctx.lineJoin = 'round';
      ctx.stroke();
      if (zn.type === 'boost') this.drawBoostIcons(ctx, cam, lane, zn, a, b, TB, time);
      if (zn.type === 'water' && zn.stream) this.drawBridge(ctx, cam, lane, a, b);
    }
  }

  waterY(cam, lane, d) {
    const z = cam.zoom, k = PPM * z;
    return cam.h * (cam.ay ?? 0.62) + lane * LANE_DY * z + (cam.y - this.track.heightAt(cam.x + d, lane)) * k;
  }

  drawBoostIcons(ctx, cam, lane, zn, a, b, TB, time) {
    const z = cam.zoom, ls = laneScale(lane), k = PPM * z;
    const cnt = Math.max(1, Math.floor((b - a) / 1.6));
    for (let i = 0; i < cnt; i++) {
      const d = a + ((b - a) * (i + 0.5)) / cnt;
      const sx = cam.w * (cam.ax ?? 0.3) + d * k;
      const sy = this.waterY(cam, lane, d);
      const bob = Math.sin(time * 6 + i) * 1.5 * z;
      if ((zn.x0 * 3 + i) % 2 < 1) {
        // marchewka
        ctx.save();
        ctx.translate(sx, sy + TB * 0.52 + bob);
        const s = z * ls * 0.9;
        ctx.rotate(-0.5);
        ctx.fillStyle = '#ff8a1c';
        ctx.strokeStyle = '#7a3a05';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-9 * s, -3.4 * s);
        ctx.lineTo(8 * s, 0);
        ctx.lineTo(-9 * s, 3.4 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#3fa83a';
        ctx.beginPath();
        ctx.ellipse(-12 * s, -2 * s, 4.5 * s, 2 * s, -0.5, 0, Math.PI * 2);
        ctx.ellipse(-12 * s, 2 * s, 4.5 * s, 2 * s, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // strzałki >>
        ctx.strokeStyle = '#d4560f';
        ctx.lineWidth = Math.max(2.4, 4 * z);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const yy = sy + TB * 0.52;
        const w = 6 * z;
        ctx.beginPath();
        ctx.moveTo(sx - w, yy - w); ctx.lineTo(sx + w * 0.4, yy); ctx.lineTo(sx - w, yy + w);
        ctx.stroke();
      }
    }
  }

  drawBridge(ctx, cam, lane, a, b) {
    if (lane !== 0) return;
    const z = cam.zoom, k = PPM * z;
    for (const d of [a, b]) {
      const sx = cam.w * (cam.ax ?? 0.3) + d * k;
      const sy = this.waterY(cam, lane, d);
      ctx.fillStyle = '#8b5a2b';
      ctx.strokeStyle = '#3a2412';
      ctx.lineWidth = Math.max(1.8, 2.5 * z);
      ctx.beginPath();
      ctx.roundRect(sx - 4 * z, sy - 26 * z, 8 * z, 30 * z, 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // linia mety/startu: szachownica na gruncie każdego pasa
  drawFinishLine(ctx, cam, lane, TB) {
    const L = this.L, z = cam.zoom, k = PPM * z;
    const dc = wrapDelta(0, cam.x, L);
    const { back, ahead } = visibleSpan(cam);
    if (dc < -back - 2 || dc > ahead + 2) return;
    const sod = Math.max(3, 6 * z * laneScale(lane));
    const half = 0.5;
    const rows = 3;
    const cols = 2;
    const ox = cam.w * (cam.ax ?? 0.3);
    for (let c = 0; c < cols; c++) {
      const d0 = dc - half + (c * 2 * half) / cols, d1 = d0 + (2 * half) / cols;
      for (let r = 0; r < rows; r++) {
        const y0 = sod + (r * (TB - sod)) / rows, y1 = sod + ((r + 1) * (TB - sod)) / rows;
        this.stripPath(ctx, cam, lane, d0, d1, y0, y1);
        ctx.fillStyle = (r + c) % 2 ? '#1c1c24' : '#ffffff';
        ctx.fill();
      }
    }
    void ox; void k;
  }

  drawSigns(ctx, cam, lane, time) {
    const ss = this.laneSigns[lane];
    if (!ss.length) return;
    const z = cam.zoom, L = this.L, k = PPM * z, u = k * laneScale(lane);
    const { back, ahead } = visibleSpan(cam);
    for (const s of ss) {
      if (s.lane0 !== lane) continue;
      const dx = wrapDelta(s.x, cam.x, L);
      if (dx < -back - 2 || dx > ahead + 2) continue;
      drawSign(ctx, cam.w * (cam.ax ?? 0.3) + dx * k, this.waterY(cam, lane, dx), u, s.kind, time);
    }
  }

  drawObstacles(ctx, cam, lane, time) {
    const os = this.laneObs[lane];
    const z = cam.zoom, L = this.L, k = PPM * z, u = k * laneScale(lane);
    const { back, ahead } = visibleSpan(cam);
    const tr = this.track;
    const winter = this.season === 'Zima';
    for (let i = 0; i < os.length; i++) {
      const o = os[i];
      const dx = wrapDelta(o.x, cam.x, L);
      const ext = Math.max(2, o.w);
      if (dx < -back - ext || dx > ahead + ext) continue;
      const sx = cam.w * (cam.ax ?? 0.3) + dx * k;
      const gy = this.waterY(cam, lane, dx);
      if (o.kind === 'trunk') {
        const kinds = tr.trees;
        const tk = kinds[Math.floor(o.seed * kinds.length) % kinds.length];
        drawObstacle(ctx, o, sx, gy, u, time, { treeKind: treeFamily(tk) === 'birch' ? 'birch' : 'oak', snow: winter });
      } else drawObstacle(ctx, o, sx, gy, u, time);
    }
  }

  // --- BRAMA META ---
  drawGate(ctx, cam, time) {
    const L = this.L, z = cam.zoom, k = PPM * z, ls = laneScale(0);
    const dc = wrapDelta(0, cam.x, L);
    const { back, ahead } = visibleSpan(cam);
    if (dc < -back - 6 || dc > ahead + 6) return;
    const u = k * ls;
    const sx = cam.w * (cam.ax ?? 0.3) + dc * k;
    const gy = this.waterY(cam, 0, dc);
    const H = 4.4 * u;
    const hw = 2.6 * u;
    ctx.lineJoin = 'round';
    // słupki
    for (const sg of [-1, 1]) {
      const px = sx + sg * hw;
      ctx.fillStyle = '#d9d2c2';
      ctx.strokeStyle = '#3a2412';
      ctx.lineWidth = Math.max(2.2, u * 0.1);
      ctx.beginPath();
      ctx.roundRect(px - u * 0.16, gy - H, u * 0.32, H, 3);
      ctx.fill();
      ctx.stroke();
      // flaga
      const wv = Math.sin(time * 5 + sg) * u * 0.08;
      ctx.fillStyle = sg < 0 ? '#e8453c' : '#2f6fd8';
      ctx.beginPath();
      ctx.moveTo(px + sg * u * 0.16, gy - H);
      ctx.lineTo(px + sg * (u * 1.0), gy - H + u * 0.18 + wv);
      ctx.lineTo(px + sg * u * 0.16, gy - H + u * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // belka z napisem
    const bh = u * 0.95, by = gy - H + u * 0.05;
    ctx.fillStyle = '#fff6e4';
    ctx.strokeStyle = '#3a2412';
    ctx.lineWidth = Math.max(2.4, u * 0.1);
    ctx.beginPath();
    ctx.roundRect(sx - hw - u * 0.2, by, hw * 2 + u * 0.4, bh, u * 0.14);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#1c1c24';
    const cs = bh / 3;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 24; c++) if ((r + c) % 2) ctx.fillRect(sx - hw - u * 0.2 + c * cs, by + r * cs, cs, cs);
    ctx.fillStyle = '#e8453c';
    ctx.fillRect(sx - u * 1.55, by + bh * 0.1, u * 3.1, bh * 0.8);
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(sx - hw - u * 0.2, by, hw * 2 + u * 0.4, bh, u * 0.14);
    ctx.stroke();
    ctx.font = `bold ${Math.round(bh * 0.62)}px system-ui, "Arial Black", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, bh * 0.14);
    ctx.strokeStyle = '#3a1a14';
    ctx.strokeText(t('race.finish'), sx, by + bh * 0.54);
    ctx.fillStyle = '#fff';
    ctx.fillText(t('race.finish'), sx, by + bh * 0.54);
  }

  drawGateFlags(ctx, cam, time) {
    const L = this.L, z = cam.zoom, k = PPM * z, u = k * laneScale(LANES - 1);
    const dc = wrapDelta(0, cam.x, L);
    const { back, ahead } = visibleSpan(cam);
    if (dc < -back - 4 || dc > ahead + 4) return;
    for (const sg of [-1, 1]) {
      const d = dc + sg * 2.6;
      const sx = cam.w * (cam.ax ?? 0.3) + d * k;
      const gy = this.waterY(cam, LANES - 1, d);
      ctx.strokeStyle = '#3a2412';
      ctx.lineWidth = Math.max(2, u * 0.07);
      ctx.beginPath();
      ctx.moveTo(sx, gy);
      ctx.lineTo(sx, gy - u * 1.9);
      ctx.stroke();
      const fy = gy - u * 1.9, fw = u * 0.7, fh = u * 0.45;
      const wv = Math.sin(time * 6 + sg) * u * 0.05;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sx, fy);
      ctx.lineTo(sx + sg * fw, fy + wv);
      ctx.lineTo(sx + sg * fw, fy + fh + wv);
      ctx.lineTo(sx, fy + fh);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = '#fff';
      ctx.fillRect(sx - fw, fy - 4, fw * 2, fh + 8 + Math.abs(wv));
      ctx.fillStyle = '#1c1c24';
      const cs = fh / 3;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if ((r + c) % 2) ctx.fillRect(sx + (sg > 0 ? c * cs : -(c + 1) * cs), fy + r * cs + (c * wv) / 2, cs, cs);
      ctx.restore();
      ctx.lineWidth = Math.max(1.8, u * 0.06);
      ctx.beginPath();
      ctx.moveTo(sx, fy);
      ctx.lineTo(sx + sg * fw, fy + wv);
      ctx.lineTo(sx + sg * fw, fy + fh + wv);
      ctx.lineTo(sx, fy + fh);
      ctx.closePath();
      ctx.stroke();
    }
  }

  // --- PIERWSZY PLAN ---
  crownSprite(o) {
    let c = this.crowns.get(o.id);
    if (c) return c;
    const S = 48;
    const kinds = this.track.trees;
    const kind = kinds[Math.floor(o.seed * kinds.length) % kinds.length];
    const fam = treeFamily(kind);
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(S * 3.6);
    cv.height = Math.ceil(S * 3.8);
    const cx = cv.getContext('2d');
    const Hc = S * 3.5;
    drawTree(cx, kind, cv.width / 2, Hc + CROWN_OFF[fam] * S, S, this.track.treeColors, o.seed, this.season, true);
    c = { cv, S, Hc };
    this.crowns.set(o.id, c);
    return c;
  }

  drawFront(ctx, cam, time) {
    const z = cam.zoom, L = this.L, k = PPM * z;
    // korony drzew z pni — wysoko nad pasem, półprzezroczyste
    const { back, ahead } = visibleSpan(cam);
    for (const o of this.trunks) {
      const dx = wrapDelta(o.x, cam.x, L);
      if (dx < -back - 5 || dx > ahead + 5) continue;
      const lane = o.lane0;
      const u = k * laneScale(lane);
      const sx = cam.w * (cam.ax ?? 0.3) + dx * k;
      const gy = this.waterY(cam, lane, dx) - o.h * u;
      const c = this.crownSprite(o);
      const sc = (1.55 * u) / c.S;
      ctx.globalAlpha = 0.62;
      ctx.drawImage(c.cv, sx - (c.cv.width / 2) * sc, gy - c.Hc * sc, c.cv.width * sc, c.cv.height * sc);
      ctx.globalAlpha = 1;
    }
    this.par.drawFront(ctx, cam);
    drawAmbient(ctx, this.track.particles, cam, time, this.q);
  }
}
