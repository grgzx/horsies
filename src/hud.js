import { fmtTime, wrap } from './util.js';
import { COATS } from './horseRender.js';
import { t } from './i18n.js';

export const SLOT_COL = ['#e5392f', '#2f7be8', '#2eb85c'];
export const FONT = '"Trebuchet MS", "Comic Sans MS", system-ui, sans-serif';

export function rr(ctx, x, y, w, h, r, fill, stroke, lw = 3) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}

export function text(ctx, str, x, y, size, color = '#fff', align = 'center', stroke = '#3a2412', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (stroke) {
    ctx.lineWidth = Math.max(3, size / 6);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke;
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

const PROFILE_N = 140;
const profCache = new WeakMap();

function trackProfile(track) {
  let p = profCache.get(track);
  if (p) return p;
  const L = track.length;
  const hs = [];
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i <= PROFILE_N; i++) {
    const v = track.baseHeightAt((i / PROFILE_N) * L);
    hs.push(v);
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  p = { hs, lo, hi };
  profCache.set(track, p);
  return p;
}

// Poziomy pasek jednego okrążenia: profil terenu, meta w x=0, rampy, kropki koni wg h.x
export function drawMinimapStrip(ctx, race, x, y, w, h) {
  const t = race.track;
  const L = t.length;
  rr(ctx, x, y, w, h, Math.min(14, h / 2.5), 'rgba(255,248,230,0.92)', '#3a2412', 3);
  const padX = 14;
  const ix = x + padX;
  const iw = w - padX * 2;
  const base = y + h - 6;
  const dotR = h >= 50 ? 6 : 4.6;
  const maxH = Math.max(6, h - 12 - dotR * 2 - 2);
  const { hs, lo, hi } = trackProfile(t);
  const range = Math.max(4, hi - lo);
  const k = Math.min(maxH / range, maxH / 4);
  const py = (v) => base - (v - lo) * k;
  const px = (xm) => ix + (wrap(xm, L) / L) * iw;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(14, h / 2.5));
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(ix, y + h);
  for (let i = 0; i <= PROFILE_N; i++) ctx.lineTo(ix + (i / PROFILE_N) * iw, py(hs[i]));
  ctx.lineTo(ix + iw, y + h);
  ctx.closePath();
  ctx.fillStyle = (t.colors && t.colors.grass2) || '#8cc860';
  ctx.fill();
  ctx.beginPath();
  for (let i = 0; i <= PROFILE_N; i++) {
    const sx = ix + (i / PROFILE_N) * iw;
    i ? ctx.lineTo(sx, py(hs[i])) : ctx.moveTo(sx, py(hs[i]));
  }
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#3a2412';
  ctx.stroke();

  // rampy: najazd w kolorze ostrzegawczym, krawędź jako znacznik
  for (const r of t.ramps || []) {
    const n = Math.max(2, Math.ceil((r.up / L) * PROFILE_N));
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const xm = r.x + (r.up * i) / n;
      const sx = ix + (Math.min(xm, L) / L) * iw;
      const sy = py(t.baseHeightAt(wrap(xm, L)));
      i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy);
    }
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = r.kind === 'big' ? '#ff6a00' : '#ffc400';
    ctx.stroke();
    const lx = px(r.x + r.up);
    const ly = py(t.baseHeightAt(wrap(r.x + r.up, L)));
    ctx.beginPath();
    ctx.moveTo(lx, ly - 2);
    ctx.lineTo(lx - 3.5, ly - 9);
    ctx.lineTo(lx + 3.5, ly - 9);
    ctx.closePath();
    ctx.fillStyle = r.kind === 'big' ? '#ff6a00' : '#ffc400';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#3a2412';
    ctx.stroke();
  }

  // meta w x=0 (lewy brzeg) i x=L (prawy brzeg): szachownica
  for (const fx of [ix, ix + iw]) {
    const fh = h - 10;
    const cell = Math.max(3, fh / 6);
    const fy = y + 5;
    for (let j = 0; j * cell < fh; j++) {
      for (let c = 0; c < 2; c++) {
        ctx.fillStyle = (j + c) % 2 ? '#fff' : '#111';
        ctx.fillRect(fx - cell + c * cell, fy + j * cell, cell, Math.min(cell, fh - j * cell));
      }
    }
  }

  // konie: boty pod spodem, gracze na wierzchu z obwódką koloru slotu
  const horses = [...race.horses].sort((a, b) => (a.slot >= 0 ? 1 : 0) - (b.slot >= 0 ? 1 : 0));
  for (const hh of horses) {
    const sx = px(hh.x);
    const sy = py(t.baseHeightAt(wrap(hh.x, L))) - dotR - 1 - (hh.lane != null ? hh.lane * 0.4 : 0);
    const player = hh.slot >= 0;
    ctx.fillStyle = COATS[hh.coatId].base;
    ctx.strokeStyle = player ? SLOT_COL[hh.slot] : '#ffffff';
    ctx.lineWidth = player ? 3.2 : 2;
    ctx.beginPath();
    ctx.arc(sx, sy, player ? dotR : dotR - 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// tryb 'column' (tabela pozycji) lub 'row' (jeden rząd 5 kółek dla panelu 3P)
export function drawStandings(ctx, race, x, y, w, h, mode = 'column') {
  rr(ctx, x, y, w, h, Math.min(14, h / 2.5), 'rgba(255,248,230,0.92)', '#3a2412', 3);
  const order = race.order || race.horses;
  const lapOf = (hh) => (hh.finished ? t('race.finish') : t('race.lapShort', { n: Math.min(race.laps, hh.lap + 1), m: race.laps }));
  if (mode === 'row') {
    const cw = (w - 12) / 5;
    const r = Math.min(h * 0.3, 14);
    order.forEach((hh, i) => {
      const cx = x + 6 + i * cw;
      const cy = y + h / 2;
      const player = hh.slot >= 0;
      text(ctx, `${i + 1}`, cx + 10, cy, Math.min(20, h * 0.4), '#c25a00', 'center', null);
      ctx.fillStyle = COATS[hh.coatId].base;
      ctx.strokeStyle = player ? SLOT_COL[hh.slot] : '#777';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(cx + 34, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      text(ctx, player ? `P${hh.slot + 1}` : t('bot'), cx + 34 + r + 6, cy - 7, 14, player ? SLOT_COL[hh.slot] : '#555', 'left', null);
      text(ctx, lapOf(hh), cx + 34 + r + 6, cy + 8, 11, '#6b4a2a', 'left', null, 'normal');
      if (i < 4) {
        ctx.fillStyle = 'rgba(58,36,18,0.25)';
        ctx.fillRect(cx + cw - 1, y + 8, 1.5, h - 16);
      }
    });
    return;
  }
  const rowH = Math.min(36, (h - 16) / 5);
  order.forEach((hh, i) => {
    const ry = y + 10 + i * rowH;
    text(ctx, `${i + 1}.`, x + 20, ry + rowH / 2, 18, '#3a2412', 'center', null);
    ctx.fillStyle = COATS[hh.coatId].base;
    ctx.strokeStyle = hh.slot >= 0 ? SLOT_COL[hh.slot] : '#777';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + 48, ry + rowH / 2, rowH * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    text(ctx, hh.slot >= 0 ? `P${hh.slot + 1}` : t('bot'), x + 72, ry + rowH / 2, 16, hh.slot >= 0 ? SLOT_COL[hh.slot] : '#555', 'left', null);
    text(ctx, lapOf(hh), x + w - 14, ry + rowH / 2, 14, '#6b4a2a', 'right', null, 'normal');
  });
}

// HUD na widoku gracza: ramka, okrążenie, pozycja, czasy, gotowość skoku, wskaźnik pasa
export function drawPlayerHud(ctx, race, h, vx, vy, vw, vh, compact, jumpRight = false) {
  const col = SLOT_COL[h.slot];
  ctx.save();
  ctx.beginPath();
  ctx.rect(vx, vy, vw, vh);
  ctx.clip();
  ctx.lineWidth = 6;
  ctx.strokeStyle = col;
  ctx.strokeRect(vx + 3, vy + 3, vw - 6, vh - 6);

  const m = 12;
  const lapTxt = t('race.lap', { n: Math.min(race.laps, h.lap + 1), m: race.laps });
  const rank = h.rank || 1;
  let panelBottom;
  if (compact) {
    const pw = 132, ph = 52;
    rr(ctx, vx + m, vy + m, pw, ph, 12, 'rgba(255,248,230,0.92)', '#3a2412', 3);
    text(ctx, lapTxt, vx + m + pw / 2, vy + m + 13, 12.5, '#3a2412', 'center', null);
    text(ctx, `${rank}`, vx + m + pw / 2 - 12, vy + m + 36, 28, col, 'center', '#fff');
    text(ctx, '/5', vx + m + pw / 2 + 6, vy + m + 40, 15, '#6b4a2a', 'left', null);
    panelBottom = vy + m + ph;
  } else {
    const pw = 170, ph = 92;
    rr(ctx, vx + m, vy + m, pw, ph, 14, 'rgba(255,248,230,0.92)', '#3a2412', 3);
    text(ctx, lapTxt, vx + m + pw / 2, vy + m + 18, 17, '#3a2412', 'center', null);
    text(ctx, `${rank}`, vx + m + pw / 2 - 18, vy + m + 58, 50, col, 'center', '#fff');
    text(ctx, '/5', vx + m + pw / 2 + 6, vy + m + 68, 24, '#6b4a2a', 'left', null);
    panelBottom = vy + m + ph;
  }

  // czas okrążenia i najlepszy
  const tw = compact ? 120 : 170;
  const th = compact ? 44 : 60;
  rr(ctx, vx + vw - tw - m, vy + m, tw, th, 14, 'rgba(255,248,230,0.92)', '#3a2412', 3);
  const cur = race.raceTime != null ? race.raceTime - h.lapStart : 0;
  const tx = vx + vw - tw / 2 - m;
  text(ctx, fmtTime(h.finished ? h.finishTime : Math.max(0, cur)), tx, vy + m + (compact ? 15 : 21), compact ? 18 : 25, '#3a2412', 'center', null);
  const best = h.lapTimes && h.lapTimes.length ? Math.min(...h.lapTimes) : null;
  text(ctx, t('race.best', { t: fmtTime(best) }), tx, vy + m + (compact ? 34 : 46), compact ? 12 : 15, '#6b4a2a', 'center', null, 'normal');

  // wskaźnik pasa: 5 kropek, pas 0 (najdalszy) u góry
  const sp = compact ? 12 : 17;
  const lr = compact ? 3.8 : 5.4;
  const lw = compact ? 22 : 30;
  const lh = sp * 4 + lr * 2 + (compact ? 10 : 14);
  const ly0 = panelBottom + (compact ? 6 : 10);
  rr(ctx, vx + m, ly0, lw, lh, lw / 2, 'rgba(255,248,230,0.85)', '#3a2412', 2.5);
  for (let i = 0; i < 5; i++) {
    const cx = vx + m + lw / 2;
    const cy = ly0 + lh / 2 + (i - 2) * sp;
    const act = i === h.lane;
    ctx.beginPath();
    ctx.arc(cx, cy, act ? lr + 1.2 : lr, 0, Math.PI * 2);
    ctx.fillStyle = act ? col : 'rgba(120,100,80,0.35)';
    ctx.fill();
    if (act) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    }
  }

  // gotowość skoku (przy pełnym widoku zostawiamy miejsce na pasek mini-mapy na dole)
  const ready = !!h.jumpReady;
  const jr = compact ? 19 : 28;
  const jx = jumpRight ? vx + vw - m - jr - 4 : vx + m + jr + 2;
  const jy = vy + vh - (compact ? 12 + jr : 66 + jr);
  ctx.beginPath();
  ctx.arc(jx, jy, jr, 0, Math.PI * 2);
  ctx.fillStyle = ready ? '#ffd84a' : 'rgba(180,170,150,0.9)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#3a2412';
  ctx.stroke();
  text(ctx, t('jump'), jx, jy, compact ? 11 : 14, ready ? '#3a2412' : '#6b6050', 'center', null);
  ctx.restore();
}

export function drawBanner(ctx, msg, cx, cy, size = 54, col = '#ffd84a') {
  text(ctx, msg, cx, cy, size, col, 'center', '#3a2412');
}
