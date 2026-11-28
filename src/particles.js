// Cząstki w metrach (x wzdłuż toru, y w górę), per pas. Ambient (płatki/liście/śnieg/motyle) rysuje WorldRenderer.drawFront.
import { project } from './view.js';
import { wrapDelta, wrap, mulberry32 } from './util.js';
import { PPM } from './config.js';

export class Particles {
  constructor(kind, q = 1) {
    this.kind = kind;
    this.q = q;
    this.max = Math.round(600 * q);
    this.list = new Array(this.max);
    for (let i = 0; i < this.max; i++) this.list[i] = { on: false };
    this.next = 0;
  }

  alloc() {
    for (let k = 0; k < this.max; k++) {
      const p = this.list[(this.next + k) % this.max];
      if (!p.on) { this.next = (this.next + k + 1) % this.max; return p; }
    }
    const p = this.list[this.next];
    this.next = (this.next + 1) % this.max;
    return p;
  }

  // x, y w metrach (y bezwzględne), lane — pas całkowity; opts: {speed(m/s), life, r(px), col, grow(px/s), drag, grav(m/s²), shape, up(0..1 przewaga w górę), vx0}
  burst(x, y, lane, n, o = {}) {
    n = Math.max(1, Math.round(n * this.q));
    for (let i = 0; i < n; i++) {
      const p = this.alloc();
      const a = Math.random() * Math.PI;
      const sp = (o.speed ?? 2.2) * (0.4 + Math.random() * 0.8);
      const up = o.up ?? 0.7;
      p.on = true;
      p.x = x + (Math.random() - 0.5) * 0.3;
      p.y = y;
      p.lane = Math.round(lane);
      p.vx = Math.cos(a) * sp * (1 - up * 0.4) + (o.vx0 || 0);
      p.vy = Math.sin(a) * sp * (0.4 + up);
      p.life = (o.life ?? 0.6) * (0.6 + Math.random() * 0.6);
      p.age = 0;
      p.r = (o.r ?? 4) * (0.7 + Math.random() * 0.6);
      p.col = o.col || 'rgba(214,190,150,0.7)';
      p.drag = o.drag ?? 2.5;
      p.grow = o.grow || 0;
      p.grav = o.grav ?? 0;
      p.shape = o.shape || 'circle';
      p.rot = Math.random() * 6;
      p.vr = (Math.random() - 0.5) * 6;
    }
  }

  // kurz/woda/błoto/śnieg spod kopyt
  footfall(h, surface, season, track) {
    let col = 'rgba(214,190,150,0.7)';
    let o = { speed: 1.2, life: 0.5, r: 4.4, grow: 7, drag: 3, up: 0.9 };
    if (surface === 'water') {
      col = 'rgba(190,235,255,0.9)';
      o = { speed: 2.6, life: 0.55, r: 3.4, grow: -2, drag: 1.2, up: 1.2, grav: 12 };
    } else if (surface === 'mud') {
      col = 'rgba(96,64,34,0.88)';
      o = { speed: 2.4, life: 0.55, r: 3.8, grow: -1, drag: 1.5, up: 1.1, grav: 11 };
    } else if (surface === 'ice' || season === 'Zima') {
      col = 'rgba(255,255,255,0.88)';
    } else if (surface === 'boost') {
      col = 'rgba(255,208,74,0.85)';
      o.shape = 'star';
      o.r = 3.6;
    } else if (season === 'Jesień') {
      col = 'rgba(200,130,50,0.75)';
    } else if (season === 'Lato') {
      col = 'rgba(236,208,150,0.75)';
    } else if (season === 'Wiosna') {
      col = 'rgba(190,170,120,0.7)';
    }
    const gy = track ? track.heightAt(h.x, h.lane) : h.y;
    const ang = Math.cos(h.angle || 0);
    this.burst(h.x - 0.55 * ang, Math.min(h.y, gy + 0.1), h.lane, 1.2, { ...o, col });
  }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      const p = this.list[i];
      if (!p.on) continue;
      p.age += dt;
      if (p.age >= p.life) { p.on = false; continue; }
      p.vy -= p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy *= k;
      p.rot += p.vr * dt;
      p.r = Math.max(0.3, p.r + p.grow * dt);
    }
  }

  draw(ctx, cam, L, lane) {
    for (let i = 0; i < this.max; i++) {
      const p = this.list[i];
      if (!p.on || p.lane !== lane) continue;
      const d = wrapDelta(p.x, cam.x, L);
      const sp = project(cam, L, p.x, p.y, lane);
      if (sp.x < -20 || sp.x > cam.w + 20 || sp.y < -20 || sp.y > cam.h + 20) continue;
      void d;
      const a = 1 - p.age / p.life;
      ctx.globalAlpha = Math.max(0, Math.min(1, a * 1.3));
      ctx.fillStyle = p.col;
      const r = p.r * sp.scale;
      if (p.shape === 'star') {
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const rr = k % 2 ? r * 0.45 : r;
          const an = (k / 10) * Math.PI * 2;
          ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.shape === 'leaf') {
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.4, r * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, Math.max(0.4, r), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

// Opadające płatki / liście / śnieg / motyle jako warstwa nad widokiem (współrzędne ekranowe, bez alokacji).
export function drawAmbient(ctx, kind, cam, t, q = 1) {
  const n = Math.round((kind === 'snow' ? 70 : kind === 'butterflies' ? 6 : 24) * Math.max(0.4, q) * (cam.h < 300 ? 0.6 : 1));
  const w = cam.w, h = cam.h;
  const rnd = mulberry32(99);
  const z = Math.max(0.6, cam.zoom);
  for (let i = 0; i < n; i++) {
    const bx = rnd(), by = rnd(), sp = 0.4 + rnd() * 0.8, ph = rnd() * 6.28, sz = (0.7 + rnd() * 0.8) * z;
    if (kind === 'butterflies') {
      const x = ((bx + Math.sin(t * 0.3 * sp + ph) * 0.2 + 1) % 1) * w;
      const y = h * 0.3 + ((by + Math.cos(t * 0.27 * sp + ph) * 0.2 + 1) % 1) * h * 0.5;
      const flap = Math.abs(Math.sin(t * 12 + ph));
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = ['#ff8ac8', '#ffd84a', '#8ac8ff', '#fff'][i % 4];
      ctx.strokeStyle = 'rgba(40,20,40,0.7)';
      ctx.lineWidth = 1.2;
      for (const sg of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(sg * 4 * flap * z, 0, (4 * flap + 0.5) * z, 5.5 * z, sg * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      continue;
    }
    const fall = (t * (kind === 'snow' ? 34 : 40) * sp * z + by * 2000) % (h + 40);
    const y = fall - 20;
    // dryf w prawo względem kamery: wolny ruch wraz z cam.x tworzy wrażenie przestrzeni
    const x = (((bx * w + Math.sin(t * sp + ph) * 30 - cam.x * PPM * cam.zoom * 0.9 * (0.4 + sp * 0.4)) % w) + w) % w;
    if (kind === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(x, y, 2.2 * sz, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const cols = kind === 'petals' ? ['#ffb0cf', '#fff', '#ff8ab8'] : ['#e0661c', '#d4a21e', '#b32d22', '#f08a2a'];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 2 * sp + ph);
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.5 * sz, 3.2 * sz, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

export const _wrap = wrap;
