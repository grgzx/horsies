import { drawHorse } from './horseRender.js';
import { drawPlayerHud, drawStandings, drawMinimapStrip, drawBanner, SLOT_COL } from './hud.js';
import { clamp, wrap, wrapDelta } from './util.js';
import { PPM } from './config.js';
import { KEYMAPS } from './input.js';
import { rr, text } from './hud.js';
import { t } from './i18n.js';

export const W = 1280;
export const H = 720;
const CAM_KY = 6;

// kotwica pionowa zależna od wysokości widoku: wszystkie 5 pasów + cały koń na pasie 4 mieszczą się w widoku
function anchorY(h) {
  return h > 600 ? 0.55 : h > 300 ? 0.52 : 0.5;
}

export function layoutViews(n) {
  if (n <= 1) {
    return {
      views: [{ x: 0, y: 0, w: W, h: H, zoom: 1.0 }],
      extra: { type: 'strip', x: 60, y: H - 34, w: W - 120, h: 24 },
    };
  }
  if (n === 2) {
    return {
      views: [{ x: 0, y: 0, w: W, h: 340, zoom: 0.75 }, { x: 0, y: 380, w: W, h: 340, zoom: 0.75 }],
      extra: { type: 'strip', x: 0, y: 340, w: W, h: 40 },
    };
  }
  return {
    views: [
      { x: 0, y: 0, w: W, h: 220, zoom: 0.5 },
      { x: 0, y: 220, w: W, h: 220, zoom: 0.5 },
      { x: 0, y: 440, w: W, h: 220, zoom: 0.5 },
    ],
    extra: { type: 'panel', x: 0, y: 660, w: W, h: 60 },
  };
}

// Kamera jest jednocześnie obiektem `cam` z CONTRACT §1 (x, y, zoom, w, h, ax, ay).
export class Camera {
  constructor(track = null, view = null) {
    this.track = track;
    this.x = 0;
    this.y = 0;
    this.baseZoom = view ? view.zoom : 1;
    this.zoom = this.baseZoom;
    this.w = view ? view.w : W;
    this.h = view ? view.h : H;
    this.ax = 0.3;
    this.ay = anchorY(this.h);
    this.init = false;
  }

  setView(view, track) {
    this.w = view.w;
    this.h = view.h;
    this.ay = anchorY(view.h);
    if (track && !this.track) this.track = track;
    if (view.zoom !== this.baseZoom) {
      if (!this.init) this.zoom = view.zoom;
      this.baseZoom = view.zoom;
    }
  }

  follow(h, dt) {
    const tr = this.track;
    const L = tr ? tr.length : 0;
    const base = tr ? tr.baseHeightAt(h.x) : h.y;
    // kompensacja opóźnienia wygładzania na zboczach (inaczej koń ucieka z widoku pod górę / z góry)
    const sl = tr ? (tr.baseHeightAt(h.x + 0.5) - tr.baseHeightAt(h.x - 0.5)) : 0;
    const ty = base + Math.max(0, h.y - base) * 0.5 + sl * (h.speed || 0) / CAM_KY;
    const z = Math.max(0, h.y - base);
    const tz = this.baseZoom * (1 - 0.1 * clamp(z / 2, 0, 1));
    const tx = L ? wrap(h.x + (h.speed || 0) * 0.1, L) : h.x;
    if (!this.init) {
      this.x = tx; this.y = ty; this.zoom = tz; this.init = true;
      return this;
    }
    const kx = 1 - Math.exp(-12 * dt);
    this.x = L ? wrap(this.x + wrapDelta(tx, this.x, L) * kx, L) : this.x + (tx - this.x) * kx;
    this.y += (ty - this.y) * (1 - Math.exp(-CAM_KY * dt));
    this.zoom += (tz - this.zoom) * (1 - Math.exp(-3 * dt));
    return this;
  }
}

const buckets = [[], [], [], [], []];
const LABELS = ['P1', 'P2', 'P3'];

function drawWorld(ctx, game, cam) {
  const { race, renderer, particles } = game;
  const track = race.track;
  const L = track.length;
  const t = game.time;
  renderer.drawBack(ctx, cam, t);
  for (const b of buckets) b.length = 0;
  const early = race.phase === 'countdown' || (race.raceTime || 0) < 3;
  const reach = cam.w / (PPM * cam.zoom) + 6;
  for (const h of race.horses) {
    if (Math.abs(wrapDelta(h.x, cam.x, L)) > reach) continue;
    buckets[clamp(Math.round(h.laneF ?? h.lane), 0, 4)].push(h);
  }
  for (let lane = 0; lane < 5; lane++) {
    renderer.drawLane(ctx, cam, lane, t);
    const b = buckets[lane];
    if (b.length > 1) b.sort((p, q) => (p.laneF ?? p.lane) - (q.laneF ?? q.lane));
    for (const h of b) {
      const label = h.slot >= 0 ? LABELS[h.slot] : early ? 'BOT' : null;
      drawHorse(ctx, h, cam, track, { label });
    }
    particles.draw(ctx, cam, L, lane);
  }
  renderer.drawFront(ctx, cam, t);
}

const KEY_NAMES = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑' };
const keyName = (c) => KEY_NAMES[c] || c.replace('Key', '');

export function drawControlsHint(ctx, slot, view) {
  const k = KEYMAPS[slot];
  const compact = view.h < 300;
  const fs = compact ? 15 : 20;
  const w = compact ? 560 : 700;
  const h = compact ? 26 : 38;
  const x = view.w / 2 - w / 2;
  const y = view.h - h - (view.h > 600 ? 44 : compact ? 6 : 8);
  ctx.save();
  ctx.globalAlpha = 0.92;
  rr(ctx, x, y, w, h, h / 2, '#fff6df', SLOT_COL[slot], 3);
  ctx.globalAlpha = 1;
  const txt = t('hint.keys', { l: keyName(k.left), r: keyName(k.right), j: keyName(k.jump) });
  text(ctx, txt, view.w / 2, y + h / 2 + 1, fs, '#3a2412', 'center', null);
  ctx.restore();
}

export function drawView(ctx, game, view, horse, cam) {
  const race = game.race;
  cam.setView(view, race.track);
  ctx.save();
  ctx.translate(view.x, view.y);
  ctx.beginPath();
  ctx.rect(0, 0, view.w, view.h);
  ctx.clip();
  drawWorld(ctx, game, cam);

  const cx = view.w / 2;
  const big = view.h > 600 ? 1 : view.h > 300 ? 0.72 : 0.5;
  const cy = view.h * (view.h > 300 ? 0.34 : 0.4);
  if (race.phase === 'countdown') {
    const n = race.countdown - 0.4;
    const txt = n > 2 ? '3' : n > 1 ? '2' : n > 0 ? '1' : t('race.start');
    drawBanner(ctx, txt, cx, cy, 110 * big, n > 0 ? '#ffffff' : '#7dff6a');
  } else if (race.raceTime < 1.2) {
    drawBanner(ctx, t('race.start'), cx, cy, 110 * big, '#7dff6a');
  }
  if (horse) {
    drawPlayerHud(ctx, race, horse, 0, 0, view.w, view.h, view.h < 300);
    const m = game.msgs[horse.slot];
    if (m && m.t > 0) drawBanner(ctx, m.text, cx, cy + 75 * big, 52 * big, m.col || '#ffd84a');
    if (horse.finished) drawBanner(ctx, t('race.finished', { n: horse.place }), cx, cy, 56 * big, '#ffd84a');
    else if (horse.lap === 0 && horse.slot >= 0) drawControlsHint(ctx, horse.slot, view);
  }
  ctx.restore();
}

export function drawExtra(ctx, game, extra) {
  const race = game.race;
  if (extra.type === 'strip') {
    if (extra.h >= 40) {
      ctx.fillStyle = '#f6e7c4';
      ctx.fillRect(extra.x, extra.y, extra.w, extra.h);
      drawMinimapStrip(ctx, race, extra.x + 60, extra.y + 6, extra.w - 120, extra.h - 12);
    } else {
      drawMinimapStrip(ctx, race, extra.x, extra.y, extra.w, extra.h);
    }
  } else {
    ctx.fillStyle = '#f6e7c4';
    ctx.fillRect(extra.x, extra.y, extra.w, extra.h);
    drawMinimapStrip(ctx, race, extra.x + 12, extra.y + 8, extra.w * 0.5 - 24, extra.h - 16);
    drawStandings(ctx, race, extra.x + extra.w * 0.5 + 12, extra.y + 6, extra.w * 0.5 - 24, extra.h - 12, 'row');
  }
}

// views: tablica widoków z layoutViews albo liczba graczy
export function drawViewFrames(ctx, views) {
  if (typeof views === 'number') views = layoutViews(views).views;
  ctx.save();
  views.forEach((v, i) => {
    ctx.strokeStyle = SLOT_COL[i] || '#3a2412';
    ctx.lineWidth = 6;
    ctx.strokeRect(v.x + 3, v.y + 3, v.w - 6, v.h - 6);
  });
  if (views.length >= 2) {
    ctx.strokeStyle = '#3a2412';
    ctx.lineWidth = 4;
    for (let i = 1; i < views.length; i++) {
      ctx.beginPath();
      ctx.moveTo(0, views[i].y);
      ctx.lineTo(W, views[i].y);
      ctx.stroke();
    }
  }
  ctx.restore();
}
