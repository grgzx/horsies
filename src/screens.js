import { COATS, drawHorsePreview } from './horseRender.js';
import { TRACK_DEFS } from './tracks/index.js';
import { KEYMAPS } from './input.js';
import { DIFFICULTY } from './ai.js';
import { drawRibbon, RIBBON_KINDS, ribbonPoints } from './ribbons.js';
import { rr, text, SLOT_COL } from './hud.js';
import { fmtTime } from './util.js';
import { W, H } from './camera.js';
import { t, LANG_NAMES, getLang } from './i18n.js';

export const MENU_ROWS = ['players', 'level', 'mode', 'track', 'laps', 'lang', 'keys', 'go'];

export const trackName = (d) => t('trackName.' + d.id);
export const trackSeason = (d) => t('season.' + d.id);
const coatName = (i) => t('coat.' + i);
const who = (h) => (h.slot >= 0 ? t('player', { n: h.slot + 1 }) : t('bot'));

export function rowLabel(id, s) {
  switch (id) {
    case 'players': return [t('menu.players'), t('menu.playersVal', { n: s.players, b: 5 - s.players })];
    case 'level': return [t('menu.level'), t('level.' + s.level)];
    case 'mode': return [t('menu.mode'), t(s.mode === 'single' ? 'mode.single' : 'mode.cup')];
    case 'track': return [t('menu.track'), s.mode === 'single' ? `${TRACK_DEFS[s.track].icon} ${trackSeason(TRACK_DEFS[s.track])}: ${trackName(TRACK_DEFS[s.track])}` : t('track.all')];
    case 'laps': return [t('menu.laps'), `${s.laps}`];
    case 'lang': return [t('menu.lang'), LANG_NAMES[getLang()]];
    case 'keys': return [t('menu.keys'), ''];
    default: return [t('menu.go'), ''];
  }
}

const SKY = {
  Wiosna: ['#9fdcff', '#e6f7ff', '#86d65c', '#74c94c'],
  Lato: ['#7fd0ff', '#fff2c4', '#e9cf4e', '#dcc040'],
  Jesień: ['#ffd9a0', '#fff1d6', '#a9c24a', '#9ab43e'],
  Zima: ['#bcd8f2', '#f4f9ff', '#f4f8ff', '#e1ebf9'],
};

export function drawBackdrop(ctx, g) {
  const idx = g.settings.mode === 'cup' ? Math.floor(g.time / 5) % 4 : g.settings.track;
  const season = TRACK_DEFS[idx].season;
  const [a, b, c, d] = SKY[season];
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, a);
  grad.addColorStop(0.55, b);
  grad.addColorStop(0.55, c);
  grad.addColorStop(1, d);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // chmury
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 5; i++) {
    const x = ((g.time * 14 + i * 330) % (W + 300)) - 150;
    const y = 70 + (i % 3) * 55;
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, 7);
    ctx.arc(x + 28, y - 10, 32, 0, 7);
    ctx.arc(x + 62, y, 24, 0, 7);
    ctx.fill();
  }
  // wzgórza
  ctx.fillStyle = season === 'Zima' ? '#dbe8f7' : season === 'Jesień' ? '#c79a4c' : season === 'Lato' ? '#9ec244' : '#6fc552';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.55);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, H * 0.55 - 40 - Math.sin(x * 0.006 + 1) * 34 - Math.sin(x * 0.015) * 14);
  ctx.lineTo(W, H * 0.56);
  ctx.lineTo(0, H * 0.56);
  ctx.fill();
  ctx.strokeStyle = 'rgba(58,36,18,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

export function drawGallopers(ctx, g, y = H - 80) {
  for (let i = 0; i < 5; i++) {
    const x = ((g.time * 120 + i * 270) % (W + 240)) - 120;
    drawHorsePreview(ctx, i, x, y + (i % 2) * 18 - 30, 1.35, g.time * 2.4 + i * 0.3, 0);
  }
}

function button(g, ctx, x, y, w, h, label, value, active, fn, hint) {
  rr(ctx, x, y, w, h, 16, active ? '#fff3b8' : 'rgba(255,250,235,0.9)', active ? '#e08a00' : '#3a2412', active ? 5 : 3);
  if (value) {
    text(ctx, label, x + 24, y + h / 2, 24, '#3a2412', 'left', null);
    text(ctx, (active ? '◀ ' : '') + value + (active ? ' ▶' : ''), x + w - 24, y + h / 2, 24, '#c25a00', 'right', null);
  } else {
    text(ctx, label, x + w / 2, y + h / 2, 26, active ? '#c25a00' : '#3a2412', 'center', null);
  }
  g.hit.push({ x, y, w, h, fn });
  void hint;
}

export function drawTitle(ctx, g) {
  drawBackdrop(ctx, g);
  drawGallopers(ctx, g, H - 40);
  text(ctx, t('title'), W / 2, 78, 92, '#ffd84a', 'center', '#3a2412');
  text(ctx, t('subtitle'), W / 2, 138, 26, '#fff', 'center', '#3a2412');
  const rows = MENU_ROWS.filter((r) => r !== 'track' || g.settings.mode === 'single');
  const bw = 620;
  const bh = 46;
  const x = (W - bw) / 2;
  let y = 168;
  rows.forEach((id, i) => {
    const [l, v] = rowLabel(id, g.settings);
    button(g, ctx, x, y, bw, bh, l, v, g.menuIdx === MENU_ROWS.indexOf(id), () => g.menuClick(id));
    y += bh + 6;
  });
  text(ctx, t('menu.help'), W / 2, H - 112, 18, '#fff', 'center', '#3a2412');
  const best = g.ribbons.horses.reduce((n, r) => n + ribbonPoints(r), 0);
  if (best) text(ctx, t('menu.ribbons', { n: best }), W - 20, 24, 18, '#fff', 'right', '#3a2412');
}

export function drawKeyTest(ctx, g) {
  drawBackdrop(ctx, g);
  text(ctx, t('keytest.title'), W / 2, 70, 56, '#ffd84a', 'center', '#3a2412');
  text(ctx, t('keytest.info'), W / 2, 120, 20, '#fff', 'center', '#3a2412');
  KEYMAPS.forEach((k, i) => {
    const x = 120 + i * 360;
    rr(ctx, x - 20, 170, 340, 360, 20, 'rgba(255,250,235,0.92)', SLOT_COL[i], 5);
    text(ctx, t('player', { n: i + 1 }), x + 150, 205, 30, SLOT_COL[i], 'center', null);
    const keys = [['jump', t('keytest.jump'), 150, 255], ['left', t('keytest.left'), 60, 345], ['right', t('keytest.right'), 240, 345]];
    for (const [a, lab, kx, ky] of keys) {
      const on = g.input.isDown(k[a]);
      rr(ctx, x + kx - 55, ky, 110, 70, 14, on ? '#7dff6a' : '#e8dcc0', '#3a2412', 3);
      text(ctx, lab, x + kx, ky + 28, 20, '#3a2412', 'center', null);
      text(ctx, k[a].replace('Key', '').replace('Arrow', ''), x + kx, ky + 52, 16, '#6b4a2a', 'center', null, 'normal');
    }
  });
  text(ctx, t('keytest.back'), W / 2, H - 50, 24, '#fff', 'center', '#3a2412');
}

export function drawSelect(ctx, g) {
  drawBackdrop(ctx, g);
  text(ctx, t('select.title'), W / 2, 52, 50, '#ffd84a', 'center', '#3a2412');
  const cw = 224, ch = 400, gap = 12;
  const x0 = (W - (cw * 5 + gap * 4)) / 2;
  const y0 = 100;
  const sel = g.select;
  for (let i = 0; i < 5; i++) {
    const x = x0 + i * (cw + gap);
    const taken = sel.slots.findIndex((s) => s.done && s.coat === i);
    rr(ctx, x, y0, cw, ch, 20, taken >= 0 ? 'rgba(210,205,195,0.9)' : 'rgba(255,250,235,0.95)', '#3a2412', 3);
    ctx.save();
    if (taken >= 0) ctx.globalAlpha = 0.55;
    drawHorsePreview(ctx, i, x + cw / 2, y0 + 170, 2.2, g.time * 1.4 + i, 0);
    ctx.restore();
    text(ctx, coatName(i), x + cw / 2, y0 + 322, 20, '#3a2412', 'center', null);
    const r = g.ribbons.horses[i];
    const parts = ['gold', 'silver', 'bronze', 'green'].filter((k) => r[k] > 0);
    parts.forEach((k, j) => {
      const rx = x + cw / 2 + (j - (parts.length - 1) / 2) * 46;
      drawRibbon(ctx, k, rx, y0 + 356, 0.36, 0);
      text(ctx, `${r[k]}`, rx + 14, y0 + 384, 14, '#3a2412', 'center', null);
    });
    g.hit.push({ x, y: y0, w: cw, h: ch, fn: () => g.selectClick(i) });
  }
  sel.slots.forEach((s, p) => {
    const col = SLOT_COL[p];
    const x = x0 + s.cursor * (cw + gap);
    rr(ctx, x - 4 - p * 4, y0 - 4 - p * 4, cw + 8 + p * 8, ch + 8 + p * 8, 24, null, col, s.done ? 8 : 5);
    const tx = x + 40 + p * 62;
    rr(ctx, tx - 28, y0 + 8, 56, 30, 12, col, '#fff', 3);
    text(ctx, `P${p + 1}${s.done ? ' ✔' : ''}`, tx, y0 + 24, 18, '#fff', 'center', null);
  });
  sel.slots.forEach((s, p) => {
    const k = KEYMAPS[p];
    const x = 60 + p * 400;
    rr(ctx, x, 520, 370, 108, 16, 'rgba(255,250,235,0.92)', SLOT_COL[p], 4);
    text(ctx, `${t('player', { n: p + 1 })}  (${k.label})`, x + 185, 546, 20, SLOT_COL[p], 'center', null);
    text(ctx, t(s.done ? 'select.done' : 'select.todo'), x + 185, 582, 17, '#3a2412', 'center', null, 'normal');
    text(ctx, coatName(s.done ? s.coat : s.cursor), x + 185, 608, 18, '#6b4a2a', 'center', null);
  });
  text(ctx, t('select.bots'), W / 2, H - 50, 22, '#fff', 'center', '#3a2412');
}

export function drawPause(ctx, g) {
  ctx.fillStyle = 'rgba(30,20,10,0.55)';
  ctx.fillRect(0, 0, W, H);
  rr(ctx, W / 2 - 250, H / 2 - 170, 500, 340, 24, '#fff6df', '#3a2412', 5);
  text(ctx, t('pause.title'), W / 2, H / 2 - 120, 56, '#ffd84a', 'center', '#3a2412');
  const items = [
    [t('pause.resume'), () => g.resume()],
    [t('pause.restart'), () => g.restartRace()],
    [t('pause.quit'), () => g.toMenu()],
    [t(g.sfx.on ? 'pause.soundOn' : 'pause.soundOff'), () => g.sfx.toggle()],
  ];
  items.forEach(([l, fn], i) => {
    const y = H / 2 - 66 + i * 58;
    rr(ctx, W / 2 - 200, y, 400, 48, 14, '#fff', '#3a2412', 3);
    text(ctx, l, W / 2, y + 24, 22, '#3a2412', 'center', null);
    g.hit.push({ x: W / 2 - 200, y, w: 400, h: 48, fn });
  });
  const n = (g.players && g.players.length) || 1;
  const py = H / 2 + 184, ph = 44 + n * 34;
  rr(ctx, W / 2 - 250, py, 500, ph, 20, '#fff6df', '#3a2412', 4);
  text(ctx, t('pause.controls'), W / 2, py + 22, 20, '#c25a00', 'center', null);
  const kn = (c) => ({ ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑' }[c] || c.replace('Key', ''));
  for (let i = 0; i < n; i++) {
    const k = KEYMAPS[i];
    text(ctx, t('player', { n: i + 1 }), W / 2 - 230, py + 56 + i * 34, 20, SLOT_COL[i], 'left', null);
    text(ctx, t('hint.keysPause', { l: kn(k.left), r: kn(k.right), j: kn(k.jump) }), W / 2 + 230, py + 56 + i * 34, 20, '#3a2412', 'right', null, 'normal');
  }
}

export function drawResults(ctx, g) {
  const res = g.results;
  drawBackdrop(ctx, g);
  const title = g.cup ? t('results.cupTitle', { icon: TRACK_DEFS[g.cup.index].icon, name: trackName(TRACK_DEFS[g.cup.index]), i: g.cup.index + 1 }) : t('results.title');
  text(ctx, title, W / 2, 46, 42, '#ffd84a', 'center', '#3a2412');
  const x = 140, w = W - 280, rh = 76;
  res.order.forEach((h, i) => {
    const y = 96 + i * (rh + 6);
    const player = h.slot >= 0;
    rr(ctx, x, y, w, rh, 18, i === 0 ? '#fff0b0' : 'rgba(255,250,235,0.94)', player ? SLOT_COL[h.slot] : '#3a2412', player ? 6 : 3);
    text(ctx, t('results.rank', { n: i + 1 }), x + 44, y + rh / 2, 44, '#c25a00', 'center', '#fff');
    drawHorsePreview(ctx, h.coatId, x + 150, y + rh / 2 - 2, 0.8, g.time * 3 + i, 0);
    text(ctx, coatName(h.coatId), x + 230, y + rh / 2 - 12, 22, '#3a2412', 'left', null);
    text(ctx, who(h), x + 230, y + rh / 2 + 16, 20, player ? SLOT_COL[h.slot] : '#777', 'left', null);
    text(ctx, h.finished ? fmtTime(h.finishTime) : t('results.dnf'), x + w - 250, y + rh / 2 - 10, 24, '#3a2412', 'right', null);
    const best = h.lapTimes.length ? Math.min(...h.lapTimes) : null;
    text(ctx, t('results.bestLap', { t: fmtTime(best) }), x + w - 250, y + rh / 2 + 18, 15, '#6b4a2a', 'right', null, 'normal');
    const kinds = res.ribbons.filter((r) => r.horse === h).map((r) => r.kind);
    kinds.forEach((k, j) => {
      const delay = 0.5 + i * 0.35 + j * 0.25;
      const age = g.resultsT - delay;
      if (age < 0) return;
      const pop = age < 0.3 ? 0.3 + (age / 0.3) * 0.9 : 1.2 - Math.min(0.2, (age - 0.3) * 0.4);
      drawRibbon(ctx, k, x + w - 150 + j * 70, y + 26, 0.5 * pop, g.time);
    });
  });
  const fl = res.fastest;
  if (fl) text(ctx, t('results.fastest', { t: fmtTime(fl.time), who: who(fl.horse) }), W / 2, H - 70, 22, '#fff', 'center', '#3a2412');
  const lab = g.cup ? (g.cup.index < 3 ? t('results.nextTrack') : t('results.summary')) : t('results.again');
  text(ctx, lab, W / 2, H - 32, 26, '#ffd84a', 'center', '#3a2412');
  g.hit.push({ x: 0, y: H - 70, w: W, h: 70, fn: () => g.afterResults() });
}

export function drawCupEnd(ctx, g) {
  drawBackdrop(ctx, g);
  text(ctx, t('cup.title'), W / 2, 52, 46, '#ffd84a', 'center', '#3a2412');
  const players = g.cup.players;
  const best = Math.max(...players.map((p) => p.pts));
  const win = players.filter((p) => p.pts === best).sort((a, b) => b.r.gold - a.r.gold)[0];
  players.forEach((p, i) => {
    const y = 110 + i * 150;
    const x = 140, w = W - 280;
    rr(ctx, x, y, w, 136, 20, p === win ? '#fff0b0' : 'rgba(255,250,235,0.94)', SLOT_COL[p.slot], 6);
    drawHorsePreview(ctx, p.coat, x + 110, y + 62, 1.2, g.time * 3, 0);
    text(ctx, t('player', { n: p.slot + 1 }), x + 220, y + 40, 30, SLOT_COL[p.slot], 'left', null);
    text(ctx, t('cup.pts', { n: p.pts }), x + 220, y + 88, 36, '#3a2412', 'left', null);
    ['gold', 'silver', 'bronze', 'green'].forEach((k, j) => {
      const rx = x + 520 + j * 125;
      drawRibbon(ctx, k, rx, y + 52, 0.62, g.time);
      text(ctx, `× ${p.r[k]}`, rx, y + 114, 22, '#3a2412', 'center', null);
    });
    if (p === win && players.length > 1) text(ctx, t('cup.winner'), x + w - 26, y + 22, 20, '#c25a00', 'right', null);
  });
  text(ctx, t('cup.legend'), W / 2, H - 76, 20, '#fff', 'center', '#3a2412');
  text(ctx, t('cup.menu'), W / 2, H - 36, 28, '#ffd84a', 'center', '#3a2412');
  g.hit.push({ x: 0, y: H - 70, w: W, h: 70, fn: () => g.toMenu() });
}

export function drawTapToStart(ctx, g) {
  drawBackdrop(ctx, g);
  drawGallopers(ctx, g, H - 60);
  text(ctx, t('title'), W / 2, 220, 110, '#ffd84a', 'center', '#3a2412');
  text(ctx, t(g.touchDevice ? 'tapStart' : 'clickStart'), W / 2, 340, 34, '#fff', 'center', '#3a2412');
}

export const _r = RIBBON_KINDS;
