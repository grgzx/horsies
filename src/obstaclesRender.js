// Przeszkody, rampy i znaki w widoku z boku. Wszystkie wymiary liczone od ziemi w górę: u = px na metr.
import { project, screenX, screenY } from './view.js';
import { wrapDelta, shade } from './util.js';

const OL = '#3a2412';

function outline(ctx, w = 3, col = OL) {
  ctx.lineWidth = w;
  ctx.strokeStyle = col;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

function shadow(ctx, sx, gy, rx, a = 0.22) {
  ctx.fillStyle = `rgba(30,20,40,${a})`;
  ctx.beginPath();
  ctx.ellipse(sx + rx * 0.15, gy, rx, Math.max(2, rx * 0.12), 0, 0, Math.PI * 2);
  ctx.fill();
}

const lw = (u) => Math.max(1.6, u * 0.075);

const SHAPES = {
  rail(ctx, o, sx, gy, u, t, st) {
    const h = o.h * u;
    const hw = Math.max(o.w, 1.3) * u * 0.5;
    shadow(ctx, sx, gy, hw * 1.2);
    for (const px of [sx - hw + u * 0.1, sx + hw - u * 0.1]) {
      outline(ctx, lw(u) * 0.8);
      ctx.fillStyle = '#8b5a2b';
      ctx.beginPath();
      ctx.roundRect(px - u * 0.07, gy - h * 1.05, u * 0.14, h * 1.05, 2);
      ctx.fill();
      ctx.stroke();
    }
    const bars = [[0.6, 0.9], [0.22, 0.52]];
    for (const [b0, b1] of bars) {
      const y0 = gy - h * b1;
      const bh = h * (b1 - b0);
      outline(ctx, lw(u) * 0.9);
      ctx.beginPath();
      ctx.roundRect(sx - hw, y0, hw * 2, bh, bh * 0.35);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#e53935';
      const sw = u * 0.28;
      for (let x = sx - hw; x < sx + hw; x += sw * 2) ctx.fillRect(x, y0, sw, bh);
      ctx.restore();
      ctx.beginPath();
      ctx.roundRect(sx - hw, y0, hw * 2, bh, bh * 0.35);
      ctx.stroke();
    }
  },
  log(ctx, o, sx, gy, u) {
    const h = o.h * u;
    const hw = Math.max(o.w, 1.3) * u * 0.5;
    shadow(ctx, sx, gy, hw * 1.1);
    outline(ctx, lw(u));
    ctx.fillStyle = '#9a6a3a';
    ctx.beginPath();
    ctx.roundRect(sx - hw, gy - h, hw * 2, h, h * 0.45);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b98550';
    ctx.beginPath();
    ctx.roundRect(sx - hw + 4, gy - h + 3, hw * 2 - 8, h * 0.32, h * 0.16);
    ctx.fill();
    ctx.strokeStyle = '#6e4724';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      const x = sx - hw + hw * 0.4 + i * (hw * 1.5 / 3);
      ctx.beginPath();
      ctx.moveTo(x, gy - h * 0.5 + (i % 2) * h * 0.2);
      ctx.lineTo(x + u * 0.18, gy - h * 0.3 + (i % 2) * h * 0.2);
      ctx.stroke();
    }
    outline(ctx, lw(u) * 0.8);
    ctx.fillStyle = '#e1b27a';
    ctx.beginPath();
    ctx.ellipse(sx + hw, gy - h / 2, h * 0.2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#b07d44';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(sx + hw, gy - h / 2, h * 0.09, h * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
  },
  bale(ctx, o, sx, gy, u) {
    const r = o.h * u * 0.5;
    shadow(ctx, sx, gy, r * 1.3);
    outline(ctx, lw(u));
    ctx.fillStyle = '#e8c04c';
    ctx.beginPath();
    ctx.arc(sx, gy - r, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f6dc7e';
    ctx.beginPath();
    ctx.arc(sx - r * 0.12, gy - r * 1.12, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b08a24';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(sx, gy - r, r * (0.3 + i * 0.22), 0.4 + i, 2.2 + i);
      ctx.stroke();
    }
    ctx.strokeStyle = '#b3532e';
    ctx.lineWidth = Math.max(2, u * 0.07);
    ctx.beginPath();
    ctx.moveTo(sx - r * 0.9, gy - r);
    ctx.lineTo(sx + r * 0.9, gy - r);
    ctx.stroke();
  },
  rock(ctx, o, sx, gy, u) {
    const h = o.h * u;
    const w = h * 0.62;
    shadow(ctx, sx, gy, w * 1.3);
    const rn = (i) => 0.9 + 0.12 * Math.abs(Math.sin(o.seed * 99 + i * 2.3));
    outline(ctx, lw(u) * 1.1, '#2f2f3a');
    ctx.fillStyle = '#9aa0ab';
    ctx.beginPath();
    ctx.moveTo(sx - w * 1.05, gy);
    ctx.lineTo(sx - w * 1.1 * rn(1), gy - h * 0.45);
    ctx.lineTo(sx - w * 0.55 * rn(2), gy - h * 0.88 * rn(3));
    ctx.lineTo(sx + w * 0.1, gy - h * rn(4));
    ctx.lineTo(sx + w * 0.7 * rn(5), gy - h * 0.8 * rn(6));
    ctx.lineTo(sx + w * 1.1 * rn(7), gy - h * 0.35);
    ctx.lineTo(sx + w * 1.05, gy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c2c8d2';
    ctx.beginPath();
    ctx.moveTo(sx - w * 0.9, gy - h * 0.45);
    ctx.lineTo(sx - w * 0.5, gy - h * 0.82);
    ctx.lineTo(sx + w * 0.05, gy - h * 0.92);
    ctx.lineTo(sx - w * 0.1, gy - h * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(60,64,80,0.32)';
    ctx.beginPath();
    ctx.moveTo(sx + w * 0.3, gy - h * 0.2);
    ctx.lineTo(sx + w * 1.0, gy - h * 0.34);
    ctx.lineTo(sx + w * 1.02, gy - 2);
    ctx.lineTo(sx + w * 0.2, gy - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6eb85a';
    ctx.beginPath();
    ctx.ellipse(sx - w * 0.6, gy - h * 0.08, w * 0.3, h * 0.07, 0.1, 0, Math.PI * 2);
    ctx.fill();
  },
  barrel(ctx, o, sx, gy, u) {
    const h = o.h * u;
    const w = h * 0.3;
    shadow(ctx, sx, gy, w * 1.5);
    outline(ctx, lw(u));
    ctx.fillStyle = '#a8662f';
    ctx.beginPath();
    ctx.moveTo(sx - w * 0.82, gy);
    ctx.bezierCurveTo(sx - w * 1.25, gy - h * 0.3, sx - w * 1.25, gy - h * 0.7, sx - w * 0.82, gy - h);
    ctx.lineTo(sx + w * 0.82, gy - h);
    ctx.bezierCurveTo(sx + w * 1.25, gy - h * 0.7, sx + w * 1.25, gy - h * 0.3, sx + w * 0.82, gy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c98847';
    ctx.beginPath();
    ctx.moveTo(sx - w * 0.5, gy - h * 0.04);
    ctx.bezierCurveTo(sx - w * 0.95, gy - h * 0.3, sx - w * 0.95, gy - h * 0.7, sx - w * 0.5, gy - h * 0.96);
    ctx.lineTo(sx + w * 0.1, gy - h * 0.96);
    ctx.bezierCurveTo(sx + w * 0.4, gy - h * 0.7, sx + w * 0.4, gy - h * 0.3, sx + w * 0.1, gy - h * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7a4520';
    ctx.lineWidth = 1.5;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(sx + i * w * 0.5, gy - h * 0.03);
      ctx.lineTo(sx + i * w * 0.5, gy - h * 0.97);
      ctx.stroke();
    }
    ctx.strokeStyle = '#4a4f5c';
    ctx.lineWidth = Math.max(2.4, u * 0.09);
    for (const f of [0.22, 0.78]) {
      const k = 1 + 0.2 * Math.sin(f * Math.PI);
      ctx.beginPath();
      ctx.moveTo(sx - w * 1.05 * k, gy - h * f);
      ctx.lineTo(sx + w * 1.05 * k, gy - h * f);
      ctx.stroke();
    }
    ctx.fillStyle = '#e0a766';
    ctx.beginPath();
    ctx.ellipse(sx - w * 0.5, gy - h * 0.6, w * 0.1, h * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  },
  stump(ctx, o, sx, gy, u) {
    const h = o.h * u;
    const w = h * 0.34;
    shadow(ctx, sx, gy, w * 1.7);
    outline(ctx, lw(u));
    ctx.fillStyle = '#7b4e26';
    ctx.beginPath();
    ctx.moveTo(sx - w * 1.35, gy);
    ctx.quadraticCurveTo(sx - w * 0.75, gy - h * 0.12, sx - w * 0.85, gy - h * 0.92);
    ctx.lineTo(sx + w * 0.85, gy - h * 0.92);
    ctx.quadraticCurveTo(sx + w * 0.75, gy - h * 0.12, sx + w * 1.35, gy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(30,15,5,0.4)';
    ctx.lineWidth = 1.6;
    for (const f of [-0.45, 0, 0.5]) {
      ctx.beginPath();
      ctx.moveTo(sx + f * w, gy - h * 0.2);
      ctx.lineTo(sx + f * w * 0.85, gy - h * 0.85);
      ctx.stroke();
    }
    outline(ctx, lw(u));
    ctx.fillStyle = '#dcae72';
    ctx.beginPath();
    ctx.ellipse(sx, gy - h * 0.92, w * 0.85, h * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#a97b43';
    ctx.lineWidth = 1.3;
    for (const k of [0.35, 0.65]) {
      ctx.beginPath();
      ctx.ellipse(sx, gy - h * 0.92, w * 0.85 * k, h * 0.1 * k, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  },
  pumpkin(ctx, o, sx, gy, u) {
    const h = o.h * u;
    const w = h * 0.7;
    if (o.broken) {
      outline(ctx, 2, '#8a3f08');
      ctx.fillStyle = '#f08a1f';
      for (let i = 0; i < 5; i++) {
        const px = sx + (i - 2) * w * 0.36;
        const sz = h * (0.16 + 0.05 * ((i * 7 + 3) % 3));
        ctx.beginPath();
        ctx.ellipse(px, gy - sz * 0.6, sz, sz * 0.6, (i - 2) * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd38a';
      ctx.beginPath();
      ctx.ellipse(sx, gy - 2, w * 0.45, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    shadow(ctx, sx, gy, w * 1.05);
    outline(ctx, lw(u), '#8a3f08');
    ctx.fillStyle = '#f48b1b';
    for (const k of [-0.58, 0.58, 0]) {
      ctx.beginPath();
      ctx.ellipse(sx + k * w * 0.62, gy - h * 0.46, w * 0.42, h * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#ffb24a';
    ctx.beginPath();
    ctx.ellipse(sx - w * 0.12, gy - h * 0.6, w * 0.1, h * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    outline(ctx, 2, '#2c4a14');
    ctx.fillStyle = '#4f7d2a';
    ctx.beginPath();
    ctx.roundRect(sx - 3, gy - h * 1.12, 6, h * 0.22, 2);
    ctx.fill();
    ctx.stroke();
  },
  snowman(ctx, o, sx, gy, u) {
    const h = o.h * u;
    if (o.broken) {
      outline(ctx, 2, '#7f9bc4');
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 4; i++) {
        const r = h * (0.12 + (i % 2) * 0.05);
        ctx.beginPath();
        ctx.arc(sx + (i - 1.5) * h * 0.22, gy - r, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#ff8a2a';
      ctx.beginPath();
      ctx.moveTo(sx + h * 0.4, gy - 4); ctx.lineTo(sx + h * 0.6, gy - 2); ctx.lineTo(sx + h * 0.4, gy);
      ctx.fill();
      ctx.fillStyle = '#4a3320';
      ctx.fillRect(sx - h * 0.5, gy - 3, h * 0.25, 3);
      return;
    }
    const r1 = h * 0.33, r2 = h * 0.24, r3 = h * 0.2;
    shadow(ctx, sx, gy, r1 * 1.35);
    outline(ctx, lw(u), '#5d7fb0');
    ctx.fillStyle = '#f5faff';
    const y1 = gy - r1, y2 = gy - r1 * 2 + r2 * 0.25 - r2, y3 = y2 - r2 - r3 * 0.6;
    for (const [y, r] of [[y1, r1], [y2, r2], [y3, r3]]) {
      ctx.beginPath();
      ctx.arc(sx, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#d6e6fa';
    ctx.beginPath();
    ctx.arc(sx + r1 * 0.35, y1 + r1 * 0.15, r1 * 0.62, -0.9, 1.5);
    ctx.fill();
    ctx.fillStyle = '#2b2f3a';
    ctx.beginPath();
    ctx.arc(sx - r3 * 0.35, y3 - r3 * 0.15, Math.max(1.4, r3 * 0.1), 0, Math.PI * 2);
    ctx.arc(sx + r3 * 0.4, y3 - r3 * 0.15, Math.max(1.4, r3 * 0.1), 0, Math.PI * 2);
    ctx.arc(sx, y2, Math.max(1.4, r2 * 0.09), 0, Math.PI * 2);
    ctx.arc(sx, y2 + r2 * 0.45, Math.max(1.4, r2 * 0.09), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff8a2a';
    ctx.beginPath();
    ctx.moveTo(sx + r3 * 0.2, y3 + r3 * 0.05);
    ctx.lineTo(sx + r3 * 1.3, y3 + r3 * 0.25);
    ctx.lineTo(sx + r3 * 0.2, y3 + r3 * 0.4);
    ctx.fill();
    outline(ctx, 2, '#7a1818');
    ctx.fillStyle = '#d93a3a';
    ctx.beginPath();
    ctx.roundRect(sx - r3 * 0.95, y3 + r3 * 0.7, r3 * 1.9, r3 * 0.35, 3);
    ctx.fill();
    ctx.stroke();
    outline(ctx, 2.4, '#2b2f3a');
    ctx.fillStyle = '#2b2f3a';
    ctx.fillRect(sx - r3 * 0.7, y3 - r3 * 1.1, r3 * 1.4, r3 * 0.45);
    ctx.fillRect(sx - r3 * 0.4, y3 - r3 * 1.7, r3 * 0.8, r3 * 0.7);
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sx - r2 * 0.9, y2);
    ctx.lineTo(sx - r2 * 1.9, y2 - r2 * 0.7);
    ctx.moveTo(sx + r2 * 0.9, y2);
    ctx.lineTo(sx + r2 * 1.9, y2 - r2 * 0.6);
    ctx.stroke();
  },
  trunk(ctx, o, sx, gy, u, t, st) {
    const h = o.h * u;
    const w = Math.max(0.55, o.w * 0.6) * u;
    shadow(ctx, sx, gy, w * 1.3);
    const birch = st && st.treeKind === 'birch';
    outline(ctx, lw(u) * 1.1);
    ctx.fillStyle = birch ? '#f2efe6' : '#6b4423';
    ctx.beginPath();
    ctx.moveTo(sx - w * 0.78, gy);
    ctx.quadraticCurveTo(sx - w * 0.5, gy - h * 0.14, sx - w * 0.5, gy - h * 0.4);
    ctx.lineTo(sx - w * 0.44, gy - h);
    ctx.lineTo(sx + w * 0.44, gy - h);
    ctx.lineTo(sx + w * 0.5, gy - h * 0.4);
    ctx.quadraticCurveTo(sx + w * 0.5, gy - h * 0.14, sx + w * 0.78, gy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (birch) {
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 9; i++) {
        const yy = gy - h * (0.06 + i * 0.1);
        ctx.beginPath();
        ctx.moveTo(sx + (i % 2 ? -w * 0.5 : w * 0.5), yy);
        ctx.lineTo(sx + (i % 2 ? -w * 0.05 : w * 0.05), yy + 1);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.moveTo(sx + w * 0.1, gy - 2);
      ctx.quadraticCurveTo(sx + w * 0.25, gy - h * 0.2, sx + w * 0.22, gy - h * 0.99);
      ctx.lineTo(sx + w * 0.44, gy - h * 0.99);
      ctx.lineTo(sx + w * 0.5, gy - h * 0.4);
      ctx.quadraticCurveTo(sx + w * 0.5, gy - h * 0.14, sx + w * 0.7, gy - 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,25,15,0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        const yy = gy - h * (0.1 + i * 0.12);
        const xx = sx - w * 0.28 + (i % 3) * w * 0.22;
        ctx.beginPath();
        ctx.moveTo(xx, yy);
        ctx.lineTo(xx + 1, yy - h * 0.06);
        ctx.stroke();
      }
    }
    if (st && st.snow) {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(sx, gy - h, w * 0.52, w * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  },
};

// o: przeszkoda; sx — środek na ekranie; groundY — ekranowa wysokość terenu pod przeszkodą; u — px/m; st — opcjonalnie { treeKind, snow }
export function drawObstacle(ctx, o, sx, groundY, u, time, st) {
  const f = SHAPES[o.kind];
  if (f) f(ctx, o, sx, groundY, u, time, st);
}

// --- ZNAKI ---------------------------------------------------------------
// kind: 'obstacle' (trójkąt z „!”) | 'ramp' (trójkąt z rampą + chorągiewki)
export function drawSign(ctx, sx, groundY, u, kind, time = 0) {
  const ph = Math.max(2, u * 0.07);
  const pole = u * 1.55;
  shadow(ctx, sx, groundY, u * 0.35, 0.18);
  outline(ctx, ph + 2);
  ctx.beginPath();
  ctx.moveTo(sx, groundY);
  ctx.lineTo(sx, groundY - pole);
  ctx.stroke();
  ctx.strokeStyle = '#c9ccd4';
  ctx.lineWidth = ph;
  ctx.beginPath();
  ctx.moveTo(sx, groundY);
  ctx.lineTo(sx, groundY - pole);
  ctx.stroke();
  const tw = u * 0.42;
  const ty = groundY - pole - u * 0.18;
  outline(ctx, Math.max(2.4, u * 0.08));
  ctx.fillStyle = '#ffcc1a';
  ctx.beginPath();
  ctx.moveTo(sx, ty - tw * 1.45);
  ctx.lineTo(sx + tw, ty);
  ctx.lineTo(sx - tw, ty);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = OL;
  if (kind === 'ramp') {
    ctx.beginPath();
    ctx.moveTo(sx - tw * 0.6, ty - tw * 0.14);
    ctx.lineTo(sx + tw * 0.6, ty - tw * 0.14);
    ctx.lineTo(sx + tw * 0.6, ty - tw * 0.68);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(sx - tw * 0.09, ty - tw * 1.02, tw * 0.18, tw * 0.58);
    ctx.beginPath();
    ctx.arc(sx, ty - tw * 0.22, tw * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  if (kind === 'ramp') {
    // chorągiewka żółto-czarna na wietrze
    const fy = groundY - pole;
    const wv = Math.sin(time * 5) * u * 0.04;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i % 2 ? '#222' : '#ffcc1a';
      ctx.beginPath();
      ctx.moveTo(sx + u * 0.06 + i * u * 0.2, fy - u * 0.02 + (i ? wv : 0));
      ctx.lineTo(sx + u * 0.26 + i * u * 0.2, fy + u * 0.1 + wv);
      ctx.lineTo(sx + u * 0.06 + i * u * 0.2, fy + u * 0.22 + (i ? wv : 0));
      ctx.closePath();
      ctx.fill();
    }
  }
}

// --- RAMPY ---------------------------------------------------------------
// Czy dana rampa jest „drewniana” (hump = naturalny garb terenu, rysowany tylko przez teren)
export const isWoodRamp = (r) => r.kind !== 'hump';

const WOOD = ['#c58a4a', '#b87a3c'];

// Rysuje drewnianą konstrukcję rampy w danym pasie: od x do lip, uskok i (dla ditch) wodę w rowie
export function drawRamp(ctx, ramp, cam, track, lane, time = 0, pal = null) {
  if (lane < ramp.lane0 || lane > ramp.lane1) return;
  const L = track.length;
  const ex = (cam.zoom * 40);
  const dx0 = wrapDelta(ramp.x, cam.x, L);
  const lipD = dx0 + ramp.up;
  const vis = cam.w / (40 * cam.zoom);
  if (lipD < -vis * 0.35 - 20 || dx0 > vis * 0.75 + 10) return;
  if (!isWoodRamp(ramp)) return;
  const pr = project(cam, L, ramp.x, 0, lane);
  const sc = pr.scale;
  const u = 40 * sc;
  const n = Math.max(6, Math.ceil(ramp.up / 0.5));
  const xs = [], ys = [], bs = [];
  for (let i = 0; i <= n; i++) {
    const x = ramp.x + (ramp.up * i) / n;
    xs.push(screenX(cam, L, x));
    ys.push(screenY(cam, track.heightAt(x, lane), lane));
    bs.push(screenY(cam, track.baseHeightAt(x), lane));
  }
  const th = Math.max(5, u * 0.22);
  // ciało
  ctx.beginPath();
  ctx.moveTo(xs[0], bs[0]);
  for (let i = 0; i <= n; i++) ctx.lineTo(xs[i], ys[i]);
  for (let i = n; i >= 0; i--) ctx.lineTo(xs[i], bs[i]);
  ctx.closePath();
  ctx.fillStyle = '#8c5a2b';
  ctx.fill();
  // deska nawierzchni (pas wzdłuż powierzchni)
  ctx.beginPath();
  ctx.moveTo(xs[0], ys[0]);
  for (let i = 1; i <= n; i++) ctx.lineTo(xs[i], ys[i]);
  for (let i = n; i >= 0; i--) ctx.lineTo(xs[i], ys[i] + th);
  ctx.closePath();
  ctx.fillStyle = WOOD[0];
  ctx.fill();
  // deski w poprzek
  ctx.strokeStyle = 'rgba(70,40,15,0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 1; i < n; i += 1) {
    ctx.moveTo(xs[i], ys[i]);
    ctx.lineTo(xs[i], ys[i] + th);
  }
  ctx.stroke();
  // słupki podpór
  ctx.strokeStyle = 'rgba(50,28,10,0.7)';
  ctx.lineWidth = Math.max(2, u * 0.08);
  ctx.beginPath();
  for (let i = 2; i < n; i += 3) {
    ctx.moveTo(xs[i], ys[i] + th);
    ctx.lineTo(xs[i], bs[i]);
  }
  ctx.stroke();
  // belka ukośna
  ctx.beginPath();
  ctx.moveTo(xs[0], bs[0]);
  ctx.lineTo(xs[n], ys[n] + th);
  ctx.stroke();
  // kontur
  outline(ctx, Math.max(2.4, u * 0.09));
  ctx.beginPath();
  ctx.moveTo(xs[0], bs[0]);
  for (let i = 0; i <= n; i++) ctx.lineTo(xs[i], ys[i]);
  ctx.lineTo(xs[n], bs[n]);
  ctx.stroke();
  // żółto-czarny pasek na krawędzi (lip)
  const sw = Math.max(5, u * 0.2);
  const cnt = 5;
  const x1 = xs[n], y1 = ys[n];
  const x0 = xs[Math.max(0, n - 2)], y0 = ys[Math.max(0, n - 2)];
  const ang = Math.atan2(y1 - y0, x1 - x0);
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.rect(-u * 1.0, -2, u * 1.0, sw + 2);
  ctx.clip();
  for (let i = 0; i < cnt * 2; i++) {
    ctx.fillStyle = i % 2 ? '#222' : '#ffcc1a';
    ctx.beginPath();
    const a = -u * 1.0 + i * (u * 0.2);
    ctx.moveTo(a, -2);
    ctx.lineTo(a + u * 0.2, -2);
    ctx.lineTo(a + u * 0.2 - sw * 0.6, sw);
    ctx.lineTo(a - sw * 0.6, sw);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // pionowa ściana uskoku (drewno) od krawędzi w dół do lądowiska
  const landY = screenY(cam, track.heightAt(ramp.x + ramp.up + 0.02, lane), lane);
  if (landY > y1) {
    ctx.fillStyle = '#7a4a22';
    ctx.fillRect(x1, y1, 3, landY - y1);
  }
  // rów z wodą
  if (ramp.kind === 'ditch') drawDitchWater(ctx, ramp, cam, track, lane, time, pal);
}

function drawDitchWater(ctx, ramp, cam, track, lane, time, pal) {
  const L = track.length;
  const lip = ramp.x + ramp.up;
  const step = 0.3;
  let on = false;
  let start = 0;
  const water = pal ? pal.water : '#6ec6f0';
  const dark = pal ? pal.waterDark : '#3a9bd0';
  const N = Math.ceil(ramp.landLen / step);
  for (let i = 0; i <= N + 1; i++) {
    const x = lip + 0.02 + i * step;
    const t = Math.min(1, (x - lip) / ramp.landLen);
    const refH = track.baseHeightAt(x) + ramp.landH * (1 - t);
    const dip = i > N ? 0 : refH - track.heightAt(x, lane);
    if (dip > 0.04 && !on) { on = true; start = i; }
    if ((dip <= 0.04 || i > N) && on) {
      on = false;
      const iEnd = i - 1;
      // wypełnij wodą od linii odniesienia po dno rowu (poziom wody = refH − 0.15)
      ctx.beginPath();
      let first = true;
      for (let k = start; k <= iEnd; k++) {
        const xx = lip + 0.02 + k * step;
        const tt = Math.min(1, (xx - lip) / ramp.landLen);
        const wy = screenY(cam, track.baseHeightAt(xx) + ramp.landH * (1 - tt) - 0.12, lane);
        const sx = screenX(cam, L, xx);
        if (first) { ctx.moveTo(sx, wy); first = false; } else ctx.lineTo(sx, wy);
      }
      for (let k = iEnd; k >= start; k--) {
        const xx = lip + 0.02 + k * step;
        ctx.lineTo(screenX(cam, L, xx), screenY(cam, track.heightAt(xx, lane), lane));
      }
      ctx.closePath();
      ctx.fillStyle = water;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = start; k <= iEnd; k += 2) {
        const xx = lip + 0.02 + k * step;
        const tt = Math.min(1, (xx - lip) / ramp.landLen);
        const wy = screenY(cam, track.baseHeightAt(xx) + ramp.landH * (1 - tt) - 0.12, lane) + 2.5;
        const sx = screenX(cam, L, xx) + Math.sin(time * 3 + k) * 3;
        ctx.moveTo(sx - 5, wy);
        ctx.lineTo(sx + 5, wy);
      }
      ctx.stroke();
      void dark;
    }
  }
}

export const _shade = shade;
