import { Input, KEYMAPS } from './input.js';
import { Race } from './race.js';
import { TRACK_DEFS } from './tracks/index.js';
import { WorldRenderer } from './world.js';
import { Particles } from './particles.js';
import { Sfx } from './audio.js';
import { Camera, layoutViews, drawView, drawExtra, drawViewFrames, W, H } from './camera.js';
import { loadRibbons, saveRibbons, addRibbon, ribbonForPlace, ribbonPoints } from './ribbons.js';
import { DIFFICULTY, Bot } from './ai.js';
import { mulberry32 } from './util.js';
import { MAX_LAPS } from './config.js';
import { MENU_ROWS, drawTitle, drawKeyTest, drawSelect, drawPause, drawResults, drawCupEnd, drawTapToStart } from './screens.js';
import { t, LANGS, getLang, setLang, applyLang } from './i18n.js';

const SETTINGS_KEY = 'koniki.settings.v1';
const LEVELS = Object.keys(DIFFICULTY);
const LAP_OPTS = [2, 3, 5];
const FIXED_DT = 1 / 60;
const PARAMS = new URLSearchParams(location.search);

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input();
    this.sfx = new Sfx();
    this.ribbons = loadRibbons();
    this.settings = { players: 1, level: 'normal', mode: 'single', track: 0, laps: 3, quality: 1 };
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}); } catch (e) { /* brak */ }
    this.touchDevice = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    if (!LAP_OPTS.includes(this.settings.laps)) this.settings.laps = 3;
    if (!LEVELS.includes(this.settings.level)) this.settings.level = 'normal';
    if (this.touchDevice) this.settings.players = 1;
    this.demoBots = new Map();
    this.state = 'tap';
    this.time = 0;
    this.menuIdx = 0;
    this.hit = [];
    this.msgs = [{ t: 0 }, { t: 0 }, { t: 0 }];
    this.cup = null;
    this.paused = false;
    this.resultsT = 0;
    this.scale = 1;
    this.offX = 0;
    this.offY = 0;
    this.setupPointer();
    this.setupTouchControls();
    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.last = performance.now();
    this.acc = 0;
    this.ff = Math.max(1, Math.min(30, Number(PARAMS.get('ff')) || 1));
    if (PARAMS.get('autostart') === '1') this.autostart();
    else if (PARAMS.get('screen') === 'menu') this.state = 'menu';
    requestAnimationFrame((t) => this.frame(t));
  }

  save() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch (e) { /* brak */ }
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = window.innerWidth, ch = window.innerHeight;
    const s = Math.min(cw / W, ch / H);
    this.canvas.style.width = `${W * s}px`;
    this.canvas.style.height = `${H * s}px`;
    this.canvas.width = Math.round(W * s * dpr);
    this.canvas.height = Math.round(H * s * dpr);
    this.pxScale = (W * s * dpr) / W;
    this.cssScale = s;
  }

  toGame(ev) {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * H };
  }

  setupPointer() {
    const handler = (ev) => {
      this.sfx.unlock();
      if (this.state === 'tap') { this.state = 'menu'; return; }
      const p = this.toGame(ev);
      for (let i = this.hit.length - 1; i >= 0; i--) {
        const b = this.hit[i];
        if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.fn(p); return; }
      }
    };
    this.canvas.addEventListener('pointerdown', (ev) => {
      if (ev.target !== this.canvas) return;
      handler(ev);
    });
    window.addEventListener('keydown', () => {
      this.sfx.unlock();
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  setupTouchControls() {
    const wrap = document.getElementById('touch');
    if (!wrap) return;
    const bind = (id, name) => {
      const el = document.getElementById(id);
      const set = (v) => (e) => { e.preventDefault(); this.input.setTouch(name, v); el.classList.toggle('on', v); };
      el.addEventListener('pointerdown', set(true));
      for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, set(false));
    };
    bind('t-left', 'left');
    bind('t-right', 'right');
    bind('t-jump', 'jump');
    this.touchWrap = wrap;
  }

  // ---- ustawienia menu ----
  menuClick(id) {
    this.menuIdx = MENU_ROWS.indexOf(id);
    this.menuChange(id, 1);
  }

  menuChange(id, dir) {
    const s = this.settings;
    this.sfx.play('menu');
    switch (id) {
      case 'players': s.players = ((s.players - 1 + dir + 3) % 3) + 1; break;
      case 'level': s.level = LEVELS[(LEVELS.indexOf(s.level) + dir + 3) % 3]; break;
      case 'mode': s.mode = s.mode === 'single' ? 'cup' : 'single'; break;
      case 'track': s.track = (s.track + dir + 4) % 4; break;
      case 'laps': s.laps = LAP_OPTS[(LAP_OPTS.indexOf(s.laps) + dir + 3) % 3]; break;
      case 'lang': { const i = LANGS.indexOf(getLang()); setLang(LANGS[(i + dir + LANGS.length) % LANGS.length]); break; }
      case 'keys': this.state = 'keys'; break;
      case 'go': this.startSelect(); break;
      default: break;
    }
    this.save();
  }

  menuRows() {
    return MENU_ROWS.filter((r) => r !== 'track' || this.settings.mode === 'single');
  }

  startSelect() {
    const n = this.settings.players;
    this.select = { slots: Array.from({ length: n }, (_, i) => ({ cursor: i, done: false, coat: -1 })) };
    this.state = 'select';
    this.sfx.play('select');
  }

  selectClick(coat) {
    const s = this.select.slots[0];
    if (this.select.slots.some((o, i) => i !== 0 && o.done && o.coat === coat)) return;
    s.cursor = coat;
    s.done = true;
    s.coat = coat;
    this.sfx.play('select');
    this.checkSelectDone();
  }

  checkSelectDone() {
    if (this.select.slots.every((s) => s.done)) this.beginSession();
  }

  updateSelect() {
    const inp = this.input;
    if (inp.back()) { this.state = 'menu'; return; }
    this.select.slots.forEach((s, p) => {
      const k = KEYMAPS[p];
      const touch = this.touchDevice && p === 0;
      if (s.done) {
        if (inp.jumpPressed(p, touch) || inp.wasPressed(k.left) || inp.wasPressed(k.right)) { s.done = false; s.coat = -1; }
        return;
      }
      let dir = 0;
      if (inp.wasPressed(k.left)) dir = -1;
      if (inp.wasPressed(k.right)) dir = 1;
      if (dir) {
        s.cursor = (s.cursor + dir + 5) % 5;
        this.sfx.play('menu');
      }
      if (inp.jumpPressed(p, touch)) {
        const taken = this.select.slots.some((o, i) => i !== p && o.done && o.coat === s.cursor);
        if (!taken) {
          s.done = true; s.coat = s.cursor;
          this.sfx.play('select');
          this.checkSelectDone();
        }
      }
    });
  }

  // tylko do testów: ?autostart=1&players=1|2|3&track=0..3&laps=1&demo=1&mode=cup&ff=N&skip=SEKUNDY
  autostart() {
    const n = Math.max(1, Math.min(3, Number(PARAMS.get('players')) || 1));
    const s = this.settings;
    s.players = n;
    s.track = Math.max(0, Math.min(3, Number(PARAMS.get('track')) || 0));
    if (PARAMS.get('laps')) s.laps = Math.max(1, Math.min(MAX_LAPS, Number(PARAMS.get('laps')) || 3));
    if (PARAMS.get('level') && LEVELS.includes(PARAMS.get('level'))) s.level = PARAMS.get('level');
    s.mode = PARAMS.get('mode') === 'cup' ? 'cup' : 'single';
    this.demo = PARAMS.get('demo') === '1';
    this.select = { slots: Array.from({ length: n }, (_, i) => ({ cursor: i, done: true, coat: i })) };
    this.beginSession();
    const skip = Math.min(600, Number(PARAMS.get('skip')) || 0);
    for (let i = 0; i < skip * 60 && this.state === 'race'; i++) this.update(FIXED_DT);
  }

  // ---- sesja ----
  beginSession() {
    const players = this.select.slots.map((s, i) => ({ slot: i, coat: s.coat }));
    this.players = players;
    if (this.settings.mode === 'cup') {
      this.cup = { index: 0, order: null, players: players.map((p) => ({ ...p, pts: 0, r: { gold: 0, silver: 0, bronze: 0, green: 0 } })) };
      this.startRace(0);
    } else {
      this.cup = null;
      this.lastOrder = null;
      this.startRace(this.settings.track);
    }
  }

  buildEntries() {
    const rnd = mulberry32((Date.now() & 0xffff) + 1);
    const chosen = new Set(this.players.map((p) => p.coat));
    const free = [0, 1, 2, 3, 4].filter((c) => !chosen.has(c));
    for (let i = free.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [free[i], free[j]] = [free[j], free[i]];
    }
    let entries = this.players.map((p) => ({ coatId: p.coat, slot: p.slot }));
    entries = entries.concat(free.map((c) => ({ coatId: c, slot: -1 })));
    if (this.lastOrder) {
      const rank = new Map(this.lastOrder.map((c, i) => [c, i]));
      entries.sort((a, b) => rank.get(a.coatId) - rank.get(b.coatId));
    } else {
      for (let i = entries.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [entries[i], entries[j]] = [entries[j], entries[i]];
      }
    }
    return entries;
  }

  startRace(trackIdx) {
    const def = TRACK_DEFS[this.cup ? this.cup.index : trackIdx];
    this.currentTrack = TRACK_DEFS.indexOf(def);
    const entries = this.buildEntries();
    this.entries = entries;
    this.race = new Race({
      def, entries, laps: this.settings.laps, level: this.settings.level,
      onEvent: (t, a, b) => this.onRaceEvent(t, a, b),
    });
    this.renderer = new WorldRenderer(this.race.track, this.settings.quality);
    this.particles = new Particles(def.particles, this.settings.quality);
    this.layout = layoutViews(this.players.length);
    this.cams = this.layout.views.map((v) => new Camera(this.race.track, v));
    this.demoBots.clear();
    this.humanDone = 0;
    this.msgs = [{ t: 0 }, { t: 0 }, { t: 0 }];
    this.paused = false;
    this.lastCount = 4;
    this.state = 'race';
    this.touchShow(true);
  }

  playerHorses() {
    return this.race.horses.filter((h) => h.slot >= 0).sort((a, b) => a.slot - b.slot);
  }

  demoBot(h) {
    let b = this.demoBots.get(h.slot);
    if (!b) {
      b = new Bot('hard', h.slot + 1, mulberry32(77 + h.slot));
      this.demoBots.set(h.slot, b);
    }
    return b;
  }

  restartRace() {
    this.startRace(this.currentTrack);
  }

  touchShow(v) {
    if (this.touchWrap) this.touchWrap.style.display = v && this.touchDevice ? 'flex' : 'none';
  }

  msg(slot, text, col) {
    if (slot >= 0) this.msgs[slot] = { text, col, t: 1.4 };
  }

  burst(h, n, opts, x = h.x, y = h.y) {
    if (this.particles) this.particles.burst(x, y, h.lane, n, opts);
  }

  onRaceEvent(type, h, extra) {
    const sfx = this.sfx;
    const player = h && h.slot >= 0;
    switch (type) {
      case 'jump': if (player) sfx.play('jump'); break;
      case 'superJump':
        if (player) { sfx.play('whoosh'); this.msg(h.slot, t('msg.superJump'), '#7dff6a'); }
        this.burst(h, 8, { speed: 3, life: 0.5, r: 4, col: 'rgba(255,240,160,0.9)', shape: 'star' });
        break;
      case 'land': {
        const q = extra && extra.quality;
        if (player) sfx.play('land');
        this.burst(h, q === 'clean' ? 5 : 8, { speed: 2.5, life: 0.5, r: 4, col: 'rgba(230,220,200,0.8)', grow: 6 });
        break;
      }
      case 'cleanLanding':
        if (player) { sfx.play('clean'); this.msg(h.slot, t('msg.clean'), '#7dff6a'); }
        this.burst(h, 8, { speed: 3, life: 0.6, r: 5, col: '#fff3a0', shape: 'star' });
        break;
      case 'hardLanding':
        if (player) { sfx.play('thud'); this.msg(h.slot, t('msg.oops'), '#ff9a5c'); }
        this.burst(h, 14, { speed: 3.5, life: 0.7, r: 5, col: 'rgba(210,190,160,0.9)', grow: 7 });
        break;
      case 'trip':
        if (player) { sfx.play('trip'); this.msg(h.slot, t('msg.oops'), '#ff9a5c'); }
        break;
      case 'bump': if (player) sfx.play('bump'); break;
      case 'horseBump': if (h.slot >= 0 || (extra && extra.slot >= 0)) sfx.play('bump'); break;
      case 'smash':
        if (player) sfx.play('smash');
        if (extra && this.race) {
          const col = extra.kind === 'snowman' ? '#ffffff' : '#f48b1b';
          const y = this.race.track.heightAt(extra.x, h.lane) + (extra.h || 0.5) * 0.5;
          this.burst(h, 14, { speed: 4, life: 0.7, r: 5, col, shape: 'star' }, extra.x, y);
        }
        break;
      case 'clear':
        if (player) this.msg(h.slot, t('msg.cleared'), '#7dff6a');
        this.burst(h, 4, { speed: 2, life: 0.6, r: 4, col: '#fff3a0', shape: 'star' });
        break;
      case 'boost':
        if (player) { sfx.play('boost'); this.msg(h.slot, t('msg.boost'), '#ffd84a'); }
        break;
      case 'laneChange': if (player) sfx.play('lane'); break;
      case 'respawn': if (player) this.msg(h.slot, t('msg.respawn'), '#ffffff'); break;
      case 'lap':
        if (player) {
          sfx.play('lap');
          if (h.lap === this.race.laps - 1) this.msg(h.slot, t('msg.lastLap'), '#ffd84a');
        }
        break;
      case 'finish': if (player) sfx.play('finish'); break;
      case 'go': sfx.play('go'); break;
      case 'raceEnd': this.onRaceEnd(); break;
      default: break;
    }
  }

  // ---- wstążki ----
  onRaceEnd() {
    const race = this.race;
    const awards = [];
    race.order.forEach((h, i) => {
      const k = ribbonForPlace(i + 1);
      if (k && h.finished) awards.push({ horse: h, kind: k });
    });
    const fl = race.fastest.horse ? race.fastest : null;
    if (fl) awards.push({ horse: fl.horse, kind: 'green' });
    for (const a of awards) {
      if (a.horse.slot < 0) continue;
      addRibbon(this.ribbons, a.horse.coatId, a.kind);
      if (this.cup) {
        const p = this.cup.players.find((q) => q.slot === a.horse.slot);
        p.r[a.kind]++;
        p.pts = ribbonPoints(p.r);
      }
    }
    saveRibbons(this.ribbons);
    this.lastOrder = race.order.map((h) => h.coatId);
    this.results = { order: race.order, ribbons: awards, fastest: fl };
    this.resultsT = 0;
    this.endDelay = 2.2;
    this.touchShow(false);
  }

  afterResults() {
    if (this.state !== 'results') return;
    this.sfx.play('menu');
    if (this.cup) {
      if (this.cup.index < 3) {
        this.cup.index++;
        this.startRace(this.cup.index);
      } else {
        this.state = 'cupEnd';
      }
    } else {
      this.startRace(this.currentTrack);
    }
  }

  toMenu() {
    this.paused = false;
    this.cup = null;
    this.state = 'menu';
    this.touchShow(false);
  }

  resume() { this.paused = false; }

  // ---- pętla ----
  frame(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.acc += dt;
    this.time += dt;
    let steps = 0;
    const maxSteps = 5 * this.ff;
    while (this.acc >= FIXED_DT && steps < maxSteps) {
      for (let k = 0; k < this.ff; k++) {
        this.update(FIXED_DT);
        this.input.endFrame();
      }
      this.acc -= FIXED_DT;
      steps++;
    }
    try {
      this.render();
    } catch (e) {
      this.showError(e);
    }
    requestAnimationFrame((t) => this.frame(t));
  }

  showError(e) {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#300';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.fillStyle = '#fff';
    ctx.font = '18px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const lines = [t('error'), String(e && e.stack || e)].join('\n').split('\n').slice(0, 14);
    lines.forEach((l, i) => ctx.fillText(l.slice(0, 120), 20, 20 + i * 24));
    if (this.input.wasPressed('Escape')) { this.state = 'menu'; this.race = null; }
    console.error(e);
  }

  update(dt) {
    const inp = this.input;
    if (inp.wasPressed('KeyM') && this.state !== 'tap') this.sfx.toggle();
    if (this.state === 'tap') {
      if (inp.pressed.size) this.state = 'menu';
      return;
    }
    if (this.state === 'menu') {
      const rows = this.menuRows();
      const cur = MENU_ROWS[this.menuIdx];
      let ri = rows.indexOf(cur);
      if (ri < 0) ri = 0;
      const { dx, dy } = inp.menuDir();
      if (dy) {
        ri = (ri + dy + rows.length) % rows.length;
        this.menuIdx = MENU_ROWS.indexOf(rows[ri]);
        this.sfx.play('menu');
      }
      if (dx) this.menuChange(rows[ri], dx);
      if (inp.confirm()) {
        if (rows[ri] === 'go' || rows[ri] === 'keys') this.menuChange(rows[ri], 1);
        else this.menuChange(rows[ri], 1);
      }
    } else if (this.state === 'keys') {
      if (inp.back() || inp.confirm()) this.state = 'menu';
    } else if (this.state === 'select') {
      this.updateSelect();
    } else if (this.state === 'race') {
      this.updateRace(dt);
    } else if (this.state === 'results') {
      this.resultsT += dt;
      if (this.resultsT > 0.8 && inp.confirm()) this.afterResults();
      else if (this.resultsT > 0.8 && inp.back()) this.toMenu();
    } else if (this.state === 'cupEnd') {
      if (inp.confirm() || inp.back()) this.toMenu();
    }
  }

  updateRace(dt) {
    const inp = this.input;
    const race = this.race;
    if (inp.wasPressed('Escape') || inp.wasPressed('KeyP')) {
      if (race.phase === 'done') return;
      this.paused = !this.paused;
      return;
    }
    if (this.paused) {
      if (inp.confirm()) this.resume();
      if (inp.wasPressed('KeyR')) this.restartRace();
      else if (inp.wasPressed('KeyQ')) this.toMenu();
      return;
    }
    const touch = this.touchDevice;
    const getCtrl = (h, world, d) => {
      if (h.slot >= 0) {
        if (this.demo) return this.demoBot(h).decide(h, world, d);
        return {
          lane: inp.laneStep(h.slot, touch),
          jump: inp.jumpPressed(h.slot, touch),
        };
      }
      return h.bot.decide(h, world, d);
    };
    race.step(dt, getCtrl);
    for (const h of race.horses) {
      if (race.phase === 'race' && !h.finished) {
        if (h.slot >= 0) this.sfx.gallop(h, dt);
        h.dustT = (h.dustT || 0) - dt;
        if (h.dustT <= 0 && h.speed > 2 && h.state === 'run') {
          h.dustT = 0.1;
          this.particles.footfall(h, h.surface, race.def.season, race.track);
        }
        if (h.surface === 'water' && h.speed > 2 && h.state === 'run') {
          h.splashT = (h.splashT || 0) - dt;
          if (h.splashT <= 0) {
            h.splashT = 0.16;
            this.burst(h, 3, { speed: 2.2, life: 0.45, r: 3, col: 'rgba(200,240,255,0.95)', grow: 0 });
            if (h.slot >= 0) this.sfx.play('splash');
          }
        }
      }
    }
    this.particles.update(dt);
    for (const m of this.msgs) if (m.t > 0) m.t -= dt;
    const players = this.playerHorses();
    players.forEach((h, i) => this.cams[i].follow(h, dt));
    // odliczanie
    if (race.phase === 'countdown') {
      const n = Math.ceil(race.countdown - 0.4);
      if (n !== this.lastCount && n >= 1 && n <= 3) { this.lastCount = n; this.sfx.play('beep'); }
    }
    // koniec: gdy wszyscy gracze skończyli, boty dobiegają, albo wyścig zakończony
    if (race.phase !== 'done' && players.length && players.every((h) => h.finished) && race.firstFinishAt != null) {
      this.humanDone = (this.humanDone || 0) + dt;
      if (this.humanDone > 3.5) race.finishRace();
    } else if (race.phase !== 'done') this.humanDone = 0;
    if (race.phase === 'done') {
      this.endDelay -= dt;
      if (this.endDelay <= 0) {
        this.state = 'results';
        this.humanDone = 0;
        this.sfx.play('ribbon');
      }
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.setTransform(this.pxScale, 0, 0, this.pxScale, 0, 0);
    this.hit = [];
    const st = this.state;
    if (st === 'tap') drawTapToStart(ctx, this);
    else if (st === 'menu') drawTitle(ctx, this);
    else if (st === 'keys') drawKeyTest(ctx, this);
    else if (st === 'select') drawSelect(ctx, this);
    else if (st === 'results') drawResults(ctx, this);
    else if (st === 'cupEnd') drawCupEnd(ctx, this);
    else if (st === 'race') {
      const players = this.playerHorses();
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      this.layout.views.forEach((v, i) => drawView(ctx, this, v, players[i], this.cams[i]));
      drawExtra(ctx, this, this.layout.extra);
      drawViewFrames(ctx, this.layout.views);
      if (this.paused) drawPause(ctx, this);
    }
  }
}

applyLang();
const canvas = document.getElementById('game');
window.game = new Game(canvas);
