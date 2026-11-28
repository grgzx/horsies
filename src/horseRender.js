// Rysowanie koni w profilu (nos w +x, ~90 jedn. długości, (0,0) = środek korpusu, kopyta przy y = GROUND).
import { shade, clamp, lerp } from './util.js';
import { screenX, screenY, laneScale } from './view.js';

export const COATS = [
  {
    id: 0, label: 'Brązowy w łaty', base: '#8b4a22', hi: '#a9643a', lo: '#6a3516',
    mane: '#2f1a0d', tail: '#3a2414', muzzle: '#b98a62', blaze: true,
    patches: [
      [-11, -8, 9, 5, 0.2], [6, -1, 7, 6, -0.3], [-21, 3, 7, 5, 0.4],
      [17, -9, 5, 4, 0.5], [-3, 9, 6, 3.5, 0.1], [-25, -9, 4, 3, 0.3],
    ],
  },
  {
    id: 1, label: 'Czarny', base: '#1f1f26', hi: '#4b4d5e', lo: '#0f0f14',
    mane: '#0a0a0e', tail: '#0e0e12', muzzle: '#555566', shine: true,
  },
  {
    id: 2, label: 'Brązowy', base: '#a5602c', hi: '#c4803f', lo: '#7d4519',
    mane: '#3d2210', tail: '#4a2a14', muzzle: '#d6a574',
  },
  {
    id: 3, label: 'Szary w łaty', base: '#9a9faa', hi: '#b9bec8', lo: '#767b88',
    mane: '#dfe2e9', tail: '#5d6270', muzzle: '#cfd3dc',
    patches: [
      [-6, 5, 8, 5.5, -0.3], [8, -8, 7, 4.5, 0.4], [-19, -6, 6, 4.5, 0.1],
      [15, 6, 4.5, 3.5, 0], [-12, -9, 4, 3, 0.6], [-24, 6, 4, 3, 0],
    ],
  },
  {
    id: 4, label: 'Biały', base: '#f6f3ec', hi: '#ffffff', lo: '#d9d3c4',
    mane: '#e9e2d0', tail: '#d9a9a0', muzzle: '#f3d8cd',
  },
];

export const HOOF = '#111114';
const OUT = '#2a1a10';
const MARK_COL = ['#e5392f', '#2f7be8', '#2eb85c'];
const BOT_COL = '#8a8f99';
const GROUND = 40;
const UP = 15.5, LOW = 15;
const TAU = Math.PI * 2;

// --- statyczne ścieżki (Path2D) ---
const BODY = new Path2D(
  'M-27,-8 C-24,-14 -12,-13 -2,-12 C6,-12 12,-14 18,-14 C26,-12 29,-2 25,6 ' +
  'C22,12 12,13 2,12 C-6,11 -14,10 -20,8 C-27,6 -30,-2 -27,-8 Z'
);
// szyja we współrzędnych korpusu; obrót wokół NECK_X/NECK_Y
const NECK = new Path2D('M3,-13 C12,-17 24,-30 33,-37 L40,-30 C38,-20 33,-9 28,-2 L22,8 L6,6 Z');
const NECK_EDGE = new Path2D('M3,-13 C12,-17 24,-30 33,-37 L40,-30 C38,-20 33,-9 28,-2');
const NECK_X = 14, NECK_Y = -6;
const POLL_X = 35, POLL_Y = -33;
const HEAD = new Path2D(
  'M-3,-5 C6,-7 16,-5 22,-3 C25,-3 27,0 26,2 C26,4 24,7 22,7 L16,7 C10,6 8,6 3,10 ' +
  'C-1,12 -4,8 -4,3 Z'
);
const EAR = new Path2D('M-2,-4 C-6,-8 -8,-12 -9,-16 C-3,-14 2,-10 4,-6 Z');
const CREST = [[4, -13.5], [11, -19], [18, -26], [26, -32.5], [33, -37]];

const GRAD = [];
const FAR = [];
function bodyGrad(ctx, coat) {
  let g = GRAD[coat.id];
  if (!g) {
    g = ctx.createLinearGradient(0, -14, 0, 13);
    g.addColorStop(0, coat.hi);
    g.addColorStop(0.3, coat.base);
    g.addColorStop(0.75, coat.base);
    g.addColorStop(1, coat.lo);
    GRAD[coat.id] = g;
  }
  return g;
}
function farCol(coat) {
  return FAR[coat.id] || (FAR[coat.id] = shade(coat.lo, -0.25));
}

// --- poza: V = [oy, pitch, nk, hd, a1×4, a2×4... ] ---
// indeksy nóg: 0 tylna dalsza, 1 przednia dalsza, 2 tylna bliższa, 3 przednia bliższa
const V = new Float64Array(13);
const V2 = new Float64Array(13);
const O_OY = 0, O_PITCH = 1, O_NK = 2, O_HD = 3, O_LEG = 4, O_DROOP = 12;
const SIT_OY = 12.3, SIT_PITCH = 0.95;
const LEG_OFF = [0, 0.5, 0.27, 0.77];

function setLeg(v, i, a1, a2) {
  v[O_LEG + i * 2] = a1;
  v[O_LEG + i * 2 + 1] = a2;
}

function runLeg(v, i, u, s) {
  u -= Math.floor(u);
  const F = 0.38 + 0.3 * s, B = 0.34 + 0.25 * s, ST = 0.42;
  let a, f;
  if (u < ST) {
    a = F - (F + B) * (u / ST);
    f = 0.08;
  } else {
    const t = (u - ST) / (1 - ST);
    a = -B + (F + B) * (t * t * (3 - 2 * t));
    f = Math.sin(Math.PI * t) * (1.0 + 0.6 * s);
  }
  if (i & 1) setLeg(v, i, a, a - f);
  else {
    const u1 = a * 0.8 - 0.3;
    setLeg(v, i, u1, u1 + 0.5 - f);
  }
}

// najniższy punkt kopyt (po pochyleniu) przy O_OY = 0
function lowestHoof(v) {
  const c = Math.cos(v[O_PITCH]), sn = -Math.sin(v[O_PITCH]);
  let m = -1e9;
  for (let i = 0; i < 4; i++) {
    const hx = i & 1 ? HIP_F : HIP_R;
    const a1 = v[O_LEG + i * 2], a2 = v[O_LEG + i * 2 + 1];
    const kx = hx + Math.sin(a1) * UP, ky = HIP_Y + Math.cos(a1) * UP;
    const ax = kx + Math.sin(a2) * LOW, ay = ky + Math.cos(a2) * LOW;
    const fx = ax + Math.sin(a2) * 4, fy = ay + Math.cos(a2) * 4;
    const y = Math.max(ax * sn + ay * c, fx * sn + fy * c) + 4.2;
    if (y > m) m = y;
  }
  return m;
}

function poseRun(v, phase, s) {
  const w = phase * TAU;
  v[O_OY] = 1.5 + Math.sin(phase * 2 * TAU + 0.8) * 1.6 * s;
  v[O_PITCH] = Math.sin(w + 0.4) * 0.05 * s;
  v[O_NK] = 0.02 + 0.12 * s + Math.sin(w - 0.6) * 0.07 * s;
  v[O_HD] = 0.95 - 0.1 * s + Math.sin(w - 1.2) * 0.07 * s;
  v[O_DROOP] = 0;
  for (let i = 0; i < 4; i++) runLeg(v, i, phase + LEG_OFF[i], s);
  v[O_OY] = GROUND - lowestHoof(v) - 1.6 * s * (0.5 + 0.5 * Math.sin(phase * 2 * TAU + 0.8));
}

function poseSit(v, phase) {
  v[O_OY] = SIT_OY;
  v[O_PITCH] = SIT_PITCH;
  v[O_NK] = -0.45;
  v[O_HD] = 0.75 + Math.sin(phase * TAU) * 0.03;
  v[O_DROOP] = 1;
  setLeg(v, 0, 0.5, 0.6);
  setLeg(v, 1, -0.9, -0.92);
  setLeg(v, 2, 0.55, 0.6);
  setLeg(v, 3, -0.95, -0.95);
}

function poseAir(v, phase, s, tuck) {
  const sw = Math.sin(phase * TAU) * 0.05;
  v[O_OY] = -1.5;
  v[O_PITCH] = 0;
  v[O_NK] = 0.1 - 0.15 * (1 - tuck);
  v[O_HD] = 0.9;
  v[O_DROOP] = 0.2;
  const fa = lerp(0.95, 0.3, tuck) + sw, fb = lerp(0.85, -1.0, tuck) + sw;
  const ha = lerp(-0.9, 0.5, tuck) - sw, hb = lerp(-0.7, -0.9, tuck) - sw;
  setLeg(v, 0, ha + 0.15, hb + 0.1);
  setLeg(v, 1, fa - 0.2, fb - 0.2);
  setLeg(v, 2, ha, hb);
  setLeg(v, 3, fa, fb);
}

function poseTumble(v, t) {
  const w = t * TAU * 2;
  v[O_OY] = -Math.sin(Math.PI * t) * 10;
  v[O_PITCH] = 0;
  v[O_NK] = -0.2;
  v[O_HD] = 0.6;
  v[O_DROOP] = 0.3;
  const k = Math.sin(Math.PI * t);
  setLeg(v, 0, -1.0 - 0.3 * k * Math.sin(w), -1.2);
  setLeg(v, 1, 1.4 + 0.3 * k * Math.sin(w + 1), 1.0);
  setLeg(v, 2, -1.3 + 0.3 * k * Math.sin(w + 2), -1.0);
  setLeg(v, 3, 1.1 + 0.3 * k * Math.sin(w + 3), 0.9);
}


// --- rysowanie części ---
const HIP_Y = 5, HIP_R = -19, HIP_F = 17;

function drawLeg(ctx, hx, a1, a2, col, far) {
  const kx = hx + Math.sin(a1) * UP, ky = HIP_Y + Math.cos(a1) * UP;
  const ax = kx + Math.sin(a2) * LOW, ay = ky + Math.cos(a2) * LOW;
  const hf = (hx > 0 ? 0.7 : 0.6);
  const fx = ax + Math.sin(a2 + hf * 0.15) * 4, fy = ay + Math.cos(a2 + hf * 0.15) * 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = hx > 0 ? 10 : 11.5;
  ctx.beginPath();
  ctx.moveTo(hx, HIP_Y);
  ctx.lineTo(kx, ky);
  ctx.stroke();
  ctx.lineWidth = 7.6;
  ctx.beginPath();
  ctx.moveTo(kx, ky);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.strokeStyle = col;
  ctx.lineWidth = hx > 0 ? 6.6 : 8;
  ctx.beginPath();
  ctx.moveTo(hx, HIP_Y);
  ctx.lineTo(kx, ky);
  ctx.stroke();
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(kx, ky);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  // kopyto
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 8.4;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(fx, fy);
  ctx.stroke();
  ctx.strokeStyle = far ? '#0a0a0d' : HOOF;
  ctx.lineWidth = 5.8;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(fx, fy);
  ctx.stroke();
  if (!far) {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ax - 1, ay + 0.5);
    ctx.lineTo(fx - 1, fy);
    ctx.stroke();
  }
}

function drawTail(ctx, coat, phase, s, droop) {
  const w = Math.sin(phase * TAU * 1 + 1.2);
  const w2 = Math.sin(phase * TAU * 2 + 2.4);
  const stream = 1 - droop * 0.8;
  const tx = -26 - (22 + 8 * s) * stream - 5 * droop;
  const ty = lerp(-8 + w * 3 * s, 22 + w * 1.5, droop) - 2 * s;
  const mx = -26 - 12 * stream, my = -9 + 3 * s - w2 * 2 * s;
  ctx.beginPath();
  ctx.moveTo(-25, -11);
  ctx.bezierCurveTo(mx - 2, my - 5, tx + 8, ty - 9 + w2 * 2, tx, ty);
  ctx.bezierCurveTo(tx + 6, ty + 7, mx + 4, my + 10, -26, -1);
  ctx.closePath();
  ctx.fillStyle = coat.tail || coat.mane;
  ctx.fill();
  ctx.strokeStyle = coat.id === 1 ? 'rgba(200,210,255,0.3)' : 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-26, -8);
  ctx.quadraticCurveTo(mx, my, tx + 3, ty);
  ctx.moveTo(-26, -5);
  ctx.quadraticCurveTo(mx + 2, my + 5, tx + 5, ty + 3);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUT;
  ctx.beginPath();
  ctx.moveTo(-25, -11);
  ctx.bezierCurveTo(mx - 2, my - 5, tx + 8, ty - 9 + w2 * 2, tx, ty);
  ctx.bezierCurveTo(tx + 6, ty + 7, mx + 4, my + 10, -26, -1);
  ctx.stroke();
}

function drawBody(ctx, coat) {
  ctx.fillStyle = bodyGrad(ctx, coat);
  ctx.fill(BODY);
  ctx.save();
  ctx.clip(BODY);
  if (coat.patches) {
    ctx.fillStyle = coat.id === 3 ? '#f7f8fa' : '#fffaf0';
    for (let i = 0; i < coat.patches.length; i++) {
      const p = coat.patches[i];
      ctx.beginPath();
      ctx.ellipse(p[0], p[1], p[2], p[3], p[4], 0, TAU);
      ctx.ellipse(p[0] + p[2] * 0.55, p[1] - p[3] * 0.35, p[2] * 0.55, p[3] * 0.7, p[4] + 0.5, 0, TAU);
      ctx.fill();
    }
  }
  ctx.strokeStyle = coat.id === 1 ? 'rgba(170,180,225,0.3)' : 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-9, 12);
  ctx.quadraticCurveTo(-13, 3, -10, -9);
  ctx.stroke();
  ctx.fillStyle = coat.shine ? 'rgba(170,180,225,0.4)' : 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(-2, -8.5, 20, 2.2, 0.02, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.ellipse(-2, 13, 24, 4, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUT;
  ctx.stroke(BODY);
}

function drawMane(ctx, coat, phase, s) {
  const w = phase * TAU;
  ctx.beginPath();
  ctx.moveTo(CREST[0][0] - 2, CREST[0][1] + 1);
  for (let i = 0; i < 4; i++) {
    const a = CREST[i], b = CREST[i + 1];
    const wv = Math.sin(w - i * 0.9) * (1.2 + 3 * s);
    ctx.lineTo((a[0] + b[0]) / 2 - 5 - 3.5 * s + wv * 0.5, (a[1] + b[1]) / 2 - 3.5 + wv * 0.5);
    ctx.lineTo(b[0] - 1 + wv * 0.2, b[1] - 1);
  }
  ctx.lineTo(37, -33);
  for (let i = 4; i > 0; i--) {
    ctx.lineTo(CREST[i][0] - 5, CREST[i][1] + 5);
  }
  ctx.closePath();
  ctx.fillStyle = coat.mane;
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = OUT;
  ctx.stroke();
}

function drawHead(ctx, coat, phase, s) {
  const hair = Math.sin(phase * TAU - 1.3) * 2 * s;
  // ucho dalsze
  ctx.save();
  ctx.rotate(-0.25);
  ctx.fillStyle = coat.lo;
  ctx.fill(EAR);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUT;
  ctx.stroke(EAR);
  ctx.restore();
  ctx.fillStyle = coat.base;
  ctx.fill(HEAD);
  ctx.save();
  ctx.clip(HEAD);
  ctx.fillStyle = coat.hi;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.ellipse(10, -3, 10, 1.8, 0.1, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (coat.blaze) {
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.moveTo(4, -5);
    ctx.lineTo(25, -3.5);
    ctx.lineTo(25, 0.6);
    ctx.lineTo(10, 0.8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = coat.muzzle;
  ctx.beginPath();
  ctx.ellipse(22.5, 3, 6.5, 5.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.ellipse(1, 8, 6, 4, -0.4, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = OUT;
  ctx.stroke(HEAD);
  // nozdrze, pysk, oko
  ctx.fillStyle = '#17110c';
  ctx.beginPath();
  ctx.ellipse(23.8, 0.4, 1.7, 1.2, 0.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(25, 5.2);
  ctx.quadraticCurveTo(21, 6.4, 17.5, 5.4);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.ellipse(9.5, -0.6, 3.4, 2.9, 0, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#17110c';
  ctx.beginPath();
  ctx.arc(10.2, -0.4, 2.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(10.9, -1.2, 0.7, 0, TAU);
  ctx.fill();
  // grzywka
  ctx.beginPath();
  ctx.moveTo(-5, -6);
  ctx.lineTo(6, -5);
  ctx.lineTo(4 + hair * 0.3, 2);
  ctx.lineTo(0, -1);
  ctx.lineTo(-4 + hair * 0.4, 3.5);
  ctx.closePath();
  ctx.fillStyle = coat.mane;
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = OUT;
  ctx.stroke();
  // ucho bliższe
  ctx.fillStyle = coat.base;
  ctx.fill(EAR);
  ctx.lineWidth = 2.2;
  ctx.stroke(EAR);
  ctx.fillStyle = coat.id === 4 ? '#f1c5bb' : coat.lo;
  ctx.beginPath();
  ctx.moveTo(-1.5, -5.5);
  ctx.quadraticCurveTo(-5, -9, -6.2, -12.5);
  ctx.quadraticCurveTo(-2, -10, 0.5, -6.5);
  ctx.closePath();
  ctx.fill();
}

function drawNeck(ctx, coat, nk, hd, phase, s) {
  ctx.save();
  ctx.translate(NECK_X, NECK_Y);
  ctx.rotate(nk);
  ctx.translate(-NECK_X, -NECK_Y);
  ctx.fillStyle = coat.base;
  ctx.fill(NECK);
  ctx.save();
  ctx.clip(NECK);
  ctx.fillStyle = coat.hi;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.ellipse(24, -18, 12, 3, -0.9, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (coat.patches) {
    ctx.fillStyle = coat.id === 3 ? '#f7f8fa' : '#fffaf0';
    ctx.beginPath();
    ctx.ellipse(21, -14, 6, 4.5, -0.6, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.ellipse(30, 2, 5, 11, 0.3, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUT;
  ctx.stroke(NECK_EDGE);
  drawMane(ctx, coat, phase, s);
  ctx.translate(POLL_X, POLL_Y);
  ctx.rotate(hd);
  ctx.scale(1.22, 1.22);
  drawHead(ctx, coat, phase, s);
  ctx.restore();
}

function ss(t) { return t * t * (3 - 2 * t); }

// Rysuje konia w układzie lokalnym: nos w +x, ok. 90 jedn. długości, (0,0) = środek korpusu (kopyta ≈ y = 40).
export function drawHorseShape(ctx, coat, o) {
  const phase = o.phase || 0;
  const s = clamp(o.speed == null ? 1 : o.speed, 0, 1);
  const pose = o.pose || 'run';
  const pt = clamp(o.poseT || 0, 0, 1);
  const v = V;
  let rot = 0;
  if (pose === 'sit') poseSit(v, phase);
  else if (pose === 'air') poseAir(v, phase, s, clamp(o.tuck || 0, 0, 1));
  else if (pose === 'tumble') {
    poseTumble(v, pt);
    rot = ss(pt) * TAU * 0.5 + pt * TAU * 0.5;
  } else if (pose === 'recover') {
    poseSit(v, phase);
    poseRun(V2, phase, s * 0.5);
    const e = ss(pt);
    for (let i = 0; i < 13; i++) v[i] = lerp(v[i], V2[i], e);
  } else poseRun(v, phase, s);
  const tailSway = o.tailSway || 0;

  ctx.save();
  ctx.translate(0, v[O_OY]);
  if (rot) ctx.rotate(rot);
  ctx.rotate(-v[O_PITCH]);
  ctx.lineJoin = 'round';

  const far = farCol(coat);
  drawLeg(ctx, HIP_R + 2, v[O_LEG], v[O_LEG + 1], far, true);
  drawLeg(ctx, HIP_F + 1, v[O_LEG + 2], v[O_LEG + 3], far, true);
  drawTail(ctx, coat, phase, s, v[O_DROOP] + tailSway * 0.2);
  drawLeg(ctx, HIP_R, v[O_LEG + 4], v[O_LEG + 5], coat.lo, false);
  drawLeg(ctx, HIP_F, v[O_LEG + 6], v[O_LEG + 7], coat.lo, false);
  drawBody(ctx, coat);
  drawNeck(ctx, coat, v[O_NK], v[O_HD], phase, s);
  ctx.restore();
}

const SH = { phase: 0, speed: 0, pose: 'run', poseT: 0, tuck: 0, tailSway: 0 };

export function drawHorse(ctx, h, cam, track, opts = {}) {
  const L = track.length;
  const lane = h.laneF == null ? h.lane : h.laneF;
  const coat = COATS[h.coatId];
  const hx = screenX(cam, L, h.x);
  const hy = screenY(cam, h.y, lane);
  const sc = laneScale(lane) * cam.zoom;
  if (hx < -140 * sc || hx > cam.w + 140 * sc) return;
  const ln = Math.round(lane);
  const gh = track.heightAt(h.x, ln);
  const z = h.z != null ? h.z : Math.max(0, h.y - gh);
  // na ziemi cień i obwódka dokładnie pod kopytami (h.y = wysokość kopyt)
  const gy = z < 0.04 ? hy : screenY(cam, gh, lane);
  const col = h.slot >= 0 ? MARK_COL[h.slot] || BOT_COL : BOT_COL;

  const slope = clamp(track.slopeAt(h.x, ln), -0.7, 0.7);
  const k = 1 / (1 + z * 0.55);
  ctx.save();
  ctx.translate(hx, gy);
  ctx.rotate(-Math.atan(slope));
  ctx.fillStyle = 'rgba(25,18,40,' + (0.3 * k).toFixed(3) + ')';
  ctx.beginPath();
  ctx.ellipse(0, 0, 38 * sc * k, 7 * sc * k, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(1.5, 3.2 * sc);
  ctx.globalAlpha = 0.55 + 0.35 * k;
  ctx.beginPath();
  ctx.ellipse(0, 0, 44 * sc * (0.8 + 0.2 * k), 8.5 * sc * (0.8 + 0.2 * k), 0, 0, TAU);
  ctx.stroke();
  ctx.restore();

  const st = h.state || 'run';
  SH.phase = h.animPhase || 0;
  SH.speed = clamp((h.speed || 0) / 9, 0, 1);
  SH.pose = st;
  SH.poseT = h.stateDur > 0 ? clamp((h.stateT || 0) / h.stateDur, 0, 1) : 0;
  SH.tuck = st === 'air' ? clamp((z - 0.12) / 0.9, 0, 1) * 0.85 : 0;
  SH.tailSway = 0;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(-(h.angle || 0));
  ctx.scale(sc, sc);
  if (h.stumble > 0) {
    ctx.translate(Math.sin(h.stumble * 47) * 1.2, 0);
    ctx.rotate(Math.sin(h.stumble * 31) * 0.07);
  }
  ctx.translate(0, -GROUND);
  drawHorseShape(ctx, coat, SH);
  ctx.restore();

  if (opts.label) {
    const f = clamp(sc, 0.8, 1.1);
    const txt = h.slot >= 0 ? 'P' + (h.slot + 1) : 'BOT';
    const w = (h.slot >= 0 ? 34 : 46) * f;
    ctx.save();
    ctx.translate(hx, hy - 96 * sc);
    ctx.font = 'bold ' + Math.round(14 * f) + 'px "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = col;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -11 * f, w, 20 * f, 8 * f);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillText(txt, 0, 4 * f);
    ctx.restore();
  }
}

const PV = { phase: 0, speed: 0.6, pose: 'run', poseT: 0, tuck: 0, tailSway: 0 };

// Koń w profilu zwrócony w prawo; (x, y) = środek korpusu, skala 1 = ok. 90 px długości
export function drawHorsePreview(ctx, coatId, x, y, scale, phase = 0, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  ctx.scale(scale, scale);
  PV.phase = phase;
  drawHorseShape(ctx, COATS[coatId], PV);
  ctx.restore();
}
