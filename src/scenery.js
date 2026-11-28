// Drzewa i dekoracje w widoku z boku. (x, y) = punkt na ziemi (środek podstawy), jednostki = px.
import { mulberry32 } from './util.js';

export const OUTL = 'rgba(40,25,15,0.85)';

function blob(ctx, x, y, r, fill, lw = 3) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = OUTL;
    ctx.stroke();
  }
}

function ell(ctx, x, y, rx, ry, fill, lw = 0, stroke = OUTL, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function groundShadow(ctx, x, y, rx, ry, a = 0.2) {
  ctx.fillStyle = `rgba(30,20,50,${a})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function trunk(ctx, x, y, w, h, col = '#6b4423', lw = 3) {
  ctx.fillStyle = col;
  ctx.strokeStyle = OUTL;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.62, y);
  ctx.quadraticCurveTo(x - w * 0.4, y - h * 0.3, x - w * 0.5, y - h);
  ctx.lineTo(x + w * 0.5, y - h);
  ctx.quadraticCurveTo(x + w * 0.4, y - h * 0.3, x + w * 0.62, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.1, y);
  ctx.quadraticCurveTo(x + w * 0.25, y - h * 0.4, x + w * 0.2, y - h);
  ctx.lineTo(x + w * 0.5, y - h);
  ctx.quadraticCurveTo(x + w * 0.4, y - h * 0.3, x + w * 0.62, y);
  ctx.fill();
}

// --- DRZEWA (profil) -------------------------------------------------------
// size = promień korony w px; całkowita wysokość ≈ size * 3.
export const TREE_DRAW = {
  round(ctx, x, y, size, cols, rnd, o = {}) {
    const [dark, mid, light] = cols;
    const th = size * 1.15;
    if (!o.crownOnly) {
      groundShadow(ctx, x + size * 0.2, y + 1, size * 0.95, size * 0.16);
      trunk(ctx, x, y, size * 0.34, th, o.bark || '#6b4423');
      ctx.strokeStyle = OUTL;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y - th * 0.7); ctx.lineTo(x - size * 0.4, y - th - size * 0.1);
      ctx.moveTo(x, y - th * 0.8); ctx.lineTo(x + size * 0.42, y - th - size * 0.15);
      ctx.stroke();
    }
    const cy = y - th - size * 0.55;
    const lobes = [];
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.5;
      lobes.push([x + Math.cos(a) * size * 0.62, cy + Math.sin(a) * size * 0.5, size * (0.46 + rnd() * 0.12)]);
    }
    lobes.push([x, cy, size * 0.7]);
    for (const [lx, ly, lr] of lobes) blob(ctx, lx, ly, lr, dark, 3.5);
    // ciemniejszy spód
    for (const [lx, ly, lr] of lobes) {
      ctx.beginPath();
      ctx.arc(lx - lr * 0.08, ly - lr * 0.16, lr * 0.84, 0, Math.PI * 2);
      ctx.fillStyle = mid;
      ctx.fill();
    }
    for (let i = 0; i < 6; i++) {
      const a = rnd() * Math.PI * 2;
      const rr = rnd() * size * 0.5;
      blob(ctx, x - size * 0.22 + Math.cos(a) * rr * 0.8, cy - size * 0.24 + Math.sin(a) * rr * 0.6, size * (0.13 + rnd() * 0.11), light, 0);
    }
    if (o.dots) {
      for (let i = 0; i < 20; i++) {
        const a = rnd() * Math.PI * 2;
        const rr = Math.sqrt(rnd()) * size * 0.95;
        blob(ctx, x + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8, 2.6 + rnd() * 2, o.dots, 0);
      }
    }
    return cy - size; // góra korony
  },
  fir(ctx, x, y, size, cols, rnd, o = {}) {
    const [dark, mid, light] = cols;
    if (!o.crownOnly) {
      groundShadow(ctx, x + size * 0.15, y + 1, size * 0.8, size * 0.14);
      trunk(ctx, x, y, size * 0.24, size * 0.6);
    }
    const tiers = 4;
    const H = size * 2.8;
    for (let i = 0; i < tiers; i++) {
      const t0 = i / tiers;
      const baseY = y - size * 0.35 - t0 * H * 0.68;
      const w = size * (1.0 - t0 * 0.58);
      const hh = H * 0.34;
      const col = i % 2 ? mid : dark;
      ctx.beginPath();
      ctx.moveTo(x - w, baseY);
      ctx.quadraticCurveTo(x - w * 0.45, baseY - hh * 0.35, x, baseY - hh);
      ctx.quadraticCurveTo(x + w * 0.45, baseY - hh * 0.35, x + w, baseY);
      ctx.quadraticCurveTo(x, baseY + hh * 0.12, x - w, baseY);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = OUTL;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.8, baseY - hh * 0.06);
      ctx.quadraticCurveTo(x - w * 0.4, baseY - hh * 0.38, x - w * 0.04, baseY - hh * 0.88);
      ctx.quadraticCurveTo(x - w * 0.3, baseY - hh * 0.3, x - w * 0.5, baseY - hh * 0.02);
      ctx.fill();
      if (o.snow) {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath();
        ctx.moveTo(x - w * 0.52, baseY - hh * 0.3);
        ctx.quadraticCurveTo(x - w * 0.2, baseY - hh * 0.62, x, baseY - hh);
        ctx.quadraticCurveTo(x + w * 0.22, baseY - hh * 0.62, x + w * 0.52, baseY - hh * 0.3);
        ctx.quadraticCurveTo(x + w * 0.3, baseY - hh * 0.4, x + w * 0.18, baseY - hh * 0.26);
        ctx.quadraticCurveTo(x, baseY - hh * 0.36, x - w * 0.2, baseY - hh * 0.24);
        ctx.quadraticCurveTo(x - w * 0.35, baseY - hh * 0.38, x - w * 0.52, baseY - hh * 0.3);
        ctx.fill();
      }
    }
    return y - H;
  },
  bare(ctx, x, y, size, cols, rnd, o = {}) {
    const [dark, mid] = cols;
    if (!o.crownOnly) {
      groundShadow(ctx, x + size * 0.2, y + 1, size * 0.8, size * 0.14);
      trunk(ctx, x, y, size * 0.3, size * 1.3, mid);
    }
    ctx.lineCap = 'round';
    const drawB = (x0, y0, a, len, w, depth) => {
      const x1 = x0 + Math.cos(a) * len;
      const y1 = y0 - Math.sin(a) * len;
      for (const [lw, col] of [[w + 3, OUTL], [w, dark]]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      if (o.snow) {
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = Math.max(2, w * 0.5);
        ctx.beginPath();
        ctx.moveTo(x0, y0 - w * 0.5);
        ctx.lineTo(x1, y1 - w * 0.5);
        ctx.stroke();
      }
      if (depth > 0) {
        drawB(x1, y1, a + 0.5 + rnd() * 0.3, len * 0.66, w * 0.68, depth - 1);
        drawB(x1, y1, a - 0.5 - rnd() * 0.3, len * 0.64, w * 0.68, depth - 1);
      }
    };
    const top = y - size * 1.2;
    drawB(x, top + size * 0.25, Math.PI / 2 + 0.9, size * 0.8, 5.5, 2);
    drawB(x, top + size * 0.1, Math.PI / 2 - 0.9, size * 0.8, 5.5, 2);
    drawB(x, top + size * 0.3, Math.PI / 2 + 0.05, size * 0.9, 6, 2);
    return top - size * 1.1;
  },
  birch(ctx, x, y, size, cols, rnd, o = {}) {
    const [dark, mid, light] = cols;
    const w = size * 0.26;
    const h = size * 1.7;
    if (!o.crownOnly) {
    groundShadow(ctx, x + size * 0.15, y + 1, size * 0.8, size * 0.14);
    ctx.fillStyle = '#f2efe6';
    ctx.strokeStyle = OUTL;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.6, y);
    ctx.lineTo(x - w * 0.5, y - h);
    ctx.lineTo(x + w * 0.5, y - h);
    ctx.lineTo(x + w * 0.6, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 7; i++) {
      const yy = y - 6 - (i / 7) * (h - 12) - rnd() * 5;
      const lw = w * (0.2 + rnd() * 0.3);
      const side = rnd() < 0.5 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(x + side * w * 0.5, yy);
      ctx.lineTo(x + side * w * 0.5 - side * lw * 1.6, yy + 1);
      ctx.stroke();
    }
    }
    const cy = y - h - size * 0.2;
    const lobes = [[-0.5, 0.25, 0.5], [0.5, 0.25, 0.5], [0, -0.45, 0.55], [0, 0.15, 0.62], [-0.3, -0.2, 0.45], [0.35, -0.15, 0.45]];
    for (const [a, b, r] of lobes) blob(ctx, x + a * size, cy + b * size, size * r * 0.8, dark, 3.2);
    for (const [a, b, r] of lobes) blob(ctx, x + a * size - 2, cy + b * size - 3, size * r * 0.64, mid, 0);
    for (let i = 0; i < 4; i++) blob(ctx, x - size * 0.25 + rnd() * size * 0.4, cy - size * 0.4 + rnd() * size * 0.5, size * 0.14, light, 0);
    return cy - size * 0.8;
  },
};

// wysokość całkowita drzewa jako wielokrotność size (do cache)
// przesunięcie „wirtualnej ziemi” względem spodu korony (w jednostkach size) dla crownOnly
export const CROWN_OFF = { round: 0.72, fir: 0.3, bare: 0.95, birch: 1.25 };
export const treeFamily = (k) => (k === 'fir' || k === 'firLight' ? 'fir' : k === 'bare' ? 'bare' : k === 'birch' ? 'birch' : 'round');
export const TREE_H = { round: 3.0, fir: 3.0, bare: 3.6, birch: 3.2 };

export function drawTree(ctx, kind, x, y, size, colors, seed, season, crownOnly = false) {
  const rnd = mulberry32(Math.floor(seed * 1e9));
  switch (kind) {
    case 'blossom':
      return TREE_DRAW.round(ctx, x, y, size, colors.blossom, rnd, { dots: '#fff5fa', bark: '#5a3a24', crownOnly });
    case 'fir':
    case 'firLight':
      return TREE_DRAW.fir(ctx, x, y, size, colors[kind], rnd, { snow: season === 'Zima', crownOnly });
    case 'bare':
      return TREE_DRAW.bare(ctx, x, y, size, colors.bare, rnd, { snow: season === 'Zima', crownOnly });
    case 'birch':
      return TREE_DRAW.birch(ctx, x, y, size, colors.birch, rnd, { crownOnly });
    default:
      return TREE_DRAW.round(ctx, x, y, size, colors[kind] || colors.oak, rnd, {
        dots: season === 'Lato' && kind === 'oak' && seed > 0.8 ? '#e84a3a' : null,
        crownOnly,
      });
  }
}

// sam pień drzewa (do przeszkody 'trunk'): od ziemi w górę na wysokość h px
export function drawTrunkOnly(ctx, x, y, w, h, kind, season) {
  if (kind === 'birch') {
    ctx.fillStyle = '#f2efe6';
    ctx.strokeStyle = OUTL;
    ctx.lineWidth = 3;
    ctx.fillRect(x - w / 2, y - h, w, h);
    ctx.strokeRect(x - w / 2, y - h, w, h);
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 9; i++) {
      const yy = y - 8 - i * (h / 9.5);
      ctx.beginPath();
      ctx.moveTo(x + (i % 2 ? -w * 0.5 : w * 0.5), yy);
      ctx.lineTo(x + (i % 2 ? -w * 0.1 : w * 0.1), yy + 1);
      ctx.stroke();
    }
    return;
  }
  trunk(ctx, x, y, w, h, '#6b4423');
  ctx.strokeStyle = 'rgba(40,25,15,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const yy = y - 10 - i * (h / 6.5);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.3 + (i % 2) * w * 0.25, yy);
    ctx.lineTo(x - w * 0.3 + (i % 2) * w * 0.25, yy - h / 12);
    ctx.stroke();
  }
  if (season === 'Zima') {
    ell(ctx, x, y - h, w * 0.5, w * 0.16, '#fff', 0);
  }
}

// --- DEKORACJE ---------------------------------------------------------------
// Każda: (ctx, x, y(ziemia), s(skala), rnd, pal, t)
function flower(ctx, x, y, h, petal) {
  ctx.strokeStyle = '#3f8a2e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.stroke();
  const r = 3.4;
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r, y - h + Math.sin(a) * r, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd84a';
  ctx.beginPath();
  ctx.arc(x, y - h, r * 0.7, 0, Math.PI * 2);
  ctx.fill();
}

export const DECOR = {
  flowers(ctx, x, y, s, rnd) {
    const cols = ['#ff6fa5', '#fff', '#ffd84a', '#b57cf0', '#ff8a5c'];
    for (let i = 0; i < 9; i++) flower(ctx, x + (rnd() - 0.5) * 70 * s, y + rnd() * 2, (8 + rnd() * 8) * s, cols[Math.floor(rnd() * cols.length)]);
  },
  sunflowers(ctx, x, y, s, rnd) {
    for (let i = 0; i < 4; i++) {
      const px = x + (i - 1.5) * 20 * s + (rnd() - 0.5) * 6;
      const h = (34 + rnd() * 18) * s;
      ctx.strokeStyle = '#3f7a24';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.lineTo(px, y - h);
      ctx.stroke();
      ell(ctx, px - 7, y - h * 0.4, 7, 3, '#4f9a30', 1.5, '#2c5a14', -0.5);
      ctx.fillStyle = '#f7b500';
      ctx.strokeStyle = '#7a4a05';
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(px + Math.cos(a) * 9, y - h + Math.sin(a) * 9, 5.4, 2.8, a, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      blob(ctx, px, y - h, 6.4, '#6b3d12', 2);
      blob(ctx, px - 1.5, y - h - 1.5, 2.2, '#8a5522', 0);
    }
  },
  wheat(ctx, x, y, s, rnd) {
    ctx.lineWidth = 2;
    for (let i = 0; i < 20; i++) {
      const px = x + (rnd() - 0.5) * 80 * s;
      const h = (16 + rnd() * 10) * s;
      ctx.strokeStyle = '#c4962a';
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.lineTo(px + 1, y - h);
      ctx.stroke();
      ell(ctx, px + 1, y - h - 4, 2.4, 6, '#f3c845', 0);
    }
  },
  bush(ctx, x, y, s, rnd, pal) {
    const g = (pal && pal.bush) || ['#3c8f3a', '#56b04a', '#86d46a'];
    groundShadow(ctx, x + 6, y, 36 * s, 5 * s);
    for (let i = 0; i < 4; i++) blob(ctx, x + (i - 1.5) * 14 * s, y - (10 + (i % 2) * 5) * s, (14 + rnd() * 3) * s, g[0], 3);
    for (let i = 0; i < 4; i++) blob(ctx, x + (i - 1.5) * 14 * s - 2, y - (13 + (i % 2) * 5) * s, 10 * s, g[1], 0);
    blob(ctx, x - 7 * s, y - 20 * s, 4.5 * s, g[2], 0);
    if (pal && pal.berry) for (let i = 0; i < 5; i++) blob(ctx, x + (rnd() - 0.5) * 50 * s, y - (6 + rnd() * 14) * s, 2.4, pal.berry, 0);
  },
  tufts(ctx, x, y, s, rnd, pal) {
    ctx.strokeStyle = (pal && pal.tuft) || '#4e9c3a';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const px = x + (rnd() - 0.5) * 44 * s;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(px, y);
        ctx.lineTo(px + k * 5, y - (9 + (k === 0 ? 4 : 0)) * s);
        ctx.stroke();
      }
    }
  },
  rockSmall(ctx, x, y, s, rnd) {
    for (let i = 0; i < 3; i++) {
      const r = (7 + rnd() * 8) * s;
      const px = x + (i - 1) * 20 * s + (rnd() - 0.5) * 6;
      groundShadow(ctx, px + 3, y, r * 1.1, r * 0.22);
      ctx.fillStyle = '#a1a7b2';
      ctx.strokeStyle = '#33343f';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(px - r * 1.1, y);
      ctx.quadraticCurveTo(px - r * 1.1, y - r * 1.1, px - r * 0.2, y - r * 1.1);
      ctx.quadraticCurveTo(px + r * 1.1, y - r * 1.0, px + r * 1.1, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ell(ctx, px - r * 0.3, y - r * 0.7, r * 0.4, r * 0.25, '#c9ced8');
    }
  },
  haystack(ctx, x, y, s, rnd) {
    groundShadow(ctx, x + 6, y, 44 * s, 6 * s);
    ctx.beginPath();
    ctx.moveTo(x - 36 * s, y);
    ctx.bezierCurveTo(x - 38 * s, y - 40 * s, x - 14 * s, y - 52 * s, x, y - 52 * s);
    ctx.bezierCurveTo(x + 14 * s, y - 52 * s, x + 38 * s, y - 40 * s, x + 36 * s, y);
    ctx.closePath();
    ctx.fillStyle = '#d8a93a';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = OUTL;
    ctx.stroke();
    ell(ctx, x - 8 * s, y - 28 * s, 16 * s, 18 * s, '#ecc450');
    ell(ctx, x - 12 * s, y - 36 * s, 7 * s, 8 * s, '#f7dd80');
    ctx.strokeStyle = '#a97f20';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(x - 28 * s + i * 9 * s, y - 2);
      ctx.lineTo(x - 22 * s + i * 7 * s, y - 24 * s);
      ctx.stroke();
    }
  },
  pond(ctx, x, y, s, rnd, pal) {
    // staw: płaska owalna tafla na ziemi
    ctx.fillStyle = pal.waterDark;
    ctx.strokeStyle = pal.edge;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 66 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ell(ctx, x - 2, y, 58 * s, 6.5 * s, pal.water);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x - 16 * s, y - 1, 14 * s, 2.4, 0, 3.3, 6.0);
    ctx.stroke();
    if (pal.iceSheen) {
      ell(ctx, x - 14 * s, y - 2, 26 * s, 2.5, 'rgba(255,255,255,0.5)');
    } else {
      for (let i = 0; i < 3; i++) ell(ctx, x + (22 - i * 20) * s, y + (i % 2) * 2, 6 * s, 2.4, '#4fa844', 1.4, '#2d6b2a');
      // trzciny
      ctx.strokeStyle = '#3a6a2a';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(x + 50 * s + i * 4, y);
        ctx.lineTo(x + 50 * s + i * 4 + (i - 1.5) * 2, y - 16 - i * 2);
        ctx.stroke();
        ell(ctx, x + 50 * s + i * 4 + (i - 1.5) * 2, y - 18 - i * 2, 2, 5, '#6b4423');
      }
    }
  },
  barn(ctx, x, y, s) {
    const w = 140 * s, h = 80 * s, rh = 44 * s;
    groundShadow(ctx, x + 10, y, w * 0.6, 6 * s);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#3b1d14';
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(x - w / 2, y - h, w, h);
    ctx.strokeRect(x - w / 2, y - h, w, h);
    ctx.strokeStyle = 'rgba(60,20,10,0.5)';
    ctx.lineWidth = 2;
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 12 * s, y - h + 2);
      ctx.lineTo(x + i * 12 * s, y - 2);
      ctx.stroke();
    }
    // dach
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#3b1d14';
    ctx.fillStyle = '#7a2a20';
    ctx.beginPath();
    ctx.moveTo(x - w / 2 - 8, y - h);
    ctx.lineTo(x - w * 0.28, y - h - rh);
    ctx.lineTo(x + w * 0.28, y - h - rh);
    ctx.lineTo(x + w / 2 + 8, y - h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e9c27c';
    ctx.lineWidth = 3;
    ctx.fillRect(x - 18 * s, y - 48 * s, 36 * s, 48 * s);
    ctx.strokeRect(x - 18 * s, y - 48 * s, 36 * s, 48 * s);
    ctx.beginPath();
    ctx.moveTo(x - 18 * s, y - 48 * s); ctx.lineTo(x + 18 * s, y);
    ctx.moveTo(x + 18 * s, y - 48 * s); ctx.lineTo(x - 18 * s, y);
    ctx.stroke();
    ctx.fillStyle = '#fff6e4';
    ctx.fillRect(x - 6 * s, y - h - rh * 0.75, 12 * s, 12 * s);
    ctx.strokeRect(x - 6 * s, y - h - rh * 0.75, 12 * s, 12 * s);
  },
  windmill(ctx, x, y, s, rnd, pal, t) {
    const h = 96 * s;
    groundShadow(ctx, x + 10, y, 36 * s, 5 * s);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#3b1d14';
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#f2e2c4';
    ctx.beginPath();
    ctx.moveTo(x - 26 * s, y);
    ctx.lineTo(x - 15 * s, y - h);
    ctx.lineTo(x + 15 * s, y - h);
    ctx.lineTo(x + 26 * s, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(80,60,40,0.15)';
    ctx.beginPath();
    ctx.moveTo(x + 6 * s, y); ctx.lineTo(x + 8 * s, y - h); ctx.lineTo(x + 15 * s, y - h); ctx.lineTo(x + 26 * s, y);
    ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(x - 20 * s, y - h);
    ctx.lineTo(x, y - h - 26 * s);
    ctx.lineTo(x + 20 * s, y - h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8a5a30';
    ctx.fillRect(x - 6 * s, y - 22 * s, 12 * s, 22 * s);
    ctx.strokeRect(x - 6 * s, y - 22 * s, 12 * s, 22 * s);
    ctx.save();
    ctx.translate(x, y - h + 6 * s);
    ctx.rotate((t || 0) * 0.5);
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#fff7e6';
      ctx.fillRect(3, -6 * s, 52 * s, 12 * s);
      ctx.strokeRect(3, -6 * s, 52 * s, 12 * s);
      ctx.beginPath();
      ctx.moveTo(8, 0); ctx.lineTo(52 * s, 0);
      ctx.stroke();
    }
    ctx.restore();
    blob(ctx, x, y - h + 6 * s, 5 * s, '#6b4423', 3);
  },
  cabin(ctx, x, y, s) {
    const w = 110 * s, h = 54 * s, rh = 36 * s;
    groundShadow(ctx, x + 8, y, w * 0.6, 5 * s);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#3b2412';
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#9a6a3a';
    ctx.fillRect(x - w / 2, y - h, w, h);
    ctx.strokeRect(x - w / 2, y - h, w, h);
    ctx.strokeStyle = 'rgba(60,36,18,0.55)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y - (h * i) / 4);
      ctx.lineTo(x + w / 2, y - (h * i) / 4);
      ctx.stroke();
    }
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#3b2412';
    ctx.fillStyle = '#7e4e26';
    ctx.beginPath();
    ctx.moveTo(x - w / 2 - 8, y - h);
    ctx.lineTo(x, y - h - rh);
    ctx.lineTo(x + w / 2 + 8, y - h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(x - w / 2 - 8, y - h);
    ctx.lineTo(x, y - h - rh);
    ctx.lineTo(x + w / 2 + 8, y - h);
    ctx.quadraticCurveTo(x + w * 0.25, y - h - rh * 0.55, x, y - h - rh * 0.7);
    ctx.quadraticCurveTo(x - w * 0.25, y - h - rh * 0.55, x - w / 2 - 8, y - h);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6b6f78';
    ctx.lineWidth = 3;
    ctx.fillRect(x + w * 0.2, y - h - rh * 0.9, 14 * s, 26 * s);
    ctx.strokeRect(x + w * 0.2, y - h - rh * 0.9, 14 * s, 26 * s);
    ctx.fillStyle = '#ffd36a';
    ctx.fillRect(x - w * 0.32, y - h * 0.8, 20 * s, 20 * s);
    ctx.strokeRect(x - w * 0.32, y - h * 0.8, 20 * s, 20 * s);
    ctx.fillStyle = '#5a3a1c';
    ctx.fillRect(x + w * 0.02, y - 32 * s, 20 * s, 32 * s);
    ctx.strokeRect(x + w * 0.02, y - 32 * s, 20 * s, 32 * s);
  },
  leafPile(ctx, x, y, s, rnd) {
    const cols = ['#d9531e', '#f08a2a', '#e4b62e', '#b8302a'];
    groundShadow(ctx, x + 4, y, 36 * s, 4 * s);
    ctx.fillStyle = '#e07a26';
    ctx.strokeStyle = 'rgba(80,30,10,0.7)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 36 * s, y);
    ctx.quadraticCurveTo(x - 24 * s, y - 24 * s, x, y - 24 * s);
    ctx.quadraticCurveTo(x + 24 * s, y - 24 * s, x + 36 * s, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 20; i++) {
      const px = x + (rnd() - 0.5) * 60 * s;
      const py = y - 2 - rnd() * (20 - Math.abs(px - x) * 0.45) * s;
      ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(px, py, 6, 3.6, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  },
  pumpkinDecor(ctx, x, y, s, rnd) {
    for (let i = 0; i < 3; i++) {
      const px = x + (i - 1) * 26 * s + (rnd() - 0.5) * 6;
      const r = (11 + rnd() * 4) * s;
      groundShadow(ctx, px + 3, y, r * 1.1, 3);
      ctx.fillStyle = '#f48b1b';
      ctx.strokeStyle = '#8a3f08';
      ctx.lineWidth = 2.4;
      for (const k of [-0.5, 0.5, 0]) {
        ctx.beginPath();
        ctx.ellipse(px + k * r * 0.8, y - r * 0.8, r * 0.55, r * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#4f7d2a';
      ctx.fillRect(px - 2, y - r * 1.8, 4, 6);
    }
  },
  mushrooms(ctx, x, y, s, rnd) {
    for (let i = 0; i < 4; i++) {
      const px = x + (i - 1.5) * 15 * s + (rnd() - 0.5) * 4;
      const h = (8 + rnd() * 6) * s;
      ctx.fillStyle = '#f4ead2';
      ctx.strokeStyle = '#4a2a14';
      ctx.lineWidth = 2;
      ctx.fillRect(px - 2.5, y - h, 5, h);
      ctx.strokeRect(px - 2.5, y - h, 5, h);
      const r = (7 + rnd() * 3) * s;
      ctx.beginPath();
      ctx.moveTo(px - r, y - h + 1);
      ctx.quadraticCurveTo(px - r, y - h - r * 1.2, px, y - h - r * 1.2);
      ctx.quadraticCurveTo(px + r, y - h - r * 1.2, px + r, y - h + 1);
      ctx.closePath();
      ctx.fillStyle = '#d33a2c';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(px - r * 0.35, y - h - r * 0.6, 1.8, 0, Math.PI * 2);
      ctx.arc(px + r * 0.3, y - h - r * 0.4, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  logPile(ctx, x, y, s) {
    groundShadow(ctx, x + 4, y, 36 * s, 4 * s);
    const rows = [[-20, 0], [0, 0], [20, 0], [-10, -1], [10, -1], [0, -2]];
    for (const [dx, row] of rows) {
      const px = x + dx * s;
      const py = y - 9 * s - -row * 15 * s;
      blob(ctx, px, py, 10 * s, '#9a6a3a', 2.6);
      blob(ctx, px, py, 7 * s, '#dcb07a', 0);
      ctx.strokeStyle = '#a97b43';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py, 3.6 * s, 0, Math.PI * 2);
      ctx.stroke();
    }
  },
  snowPile(ctx, x, y, s, rnd) {
    groundShadow(ctx, x + 4, y, 44 * s, 4 * s, 0.14);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#8fa9cc';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x - 44 * s, y);
    ctx.bezierCurveTo(x - 40 * s, y - 18 * s, x - 14 * s, y - 30 * s, x + 4 * s, y - 24 * s);
    ctx.bezierCurveTo(x + 22 * s, y - 28 * s, x + 42 * s, y - 14 * s, x + 44 * s, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d3e3f7';
    ctx.beginPath();
    ctx.moveTo(x + 8 * s, y - 2);
    ctx.quadraticCurveTo(x + 30 * s, y - 14 * s, x + 44 * s, y);
    ctx.fill();
  },
  snowmanDecor(ctx, x, y, s) {
    groundShadow(ctx, x + 4, y, 26 * s, 3.5 * s);
    blob(ctx, x, y - 16 * s, 17 * s, '#f6faff', 3);
    blob(ctx, x, y - 42 * s, 12 * s, '#f6faff', 3);
    ctx.fillStyle = '#2b2f3a';
    ctx.beginPath();
    ctx.arc(x - 4, y - 45 * s, 1.8, 0, Math.PI * 2);
    ctx.arc(x + 4, y - 45 * s, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff8a2a';
    ctx.beginPath();
    ctx.moveTo(x + 2, y - 42 * s); ctx.lineTo(x + 14 * s, y - 40 * s); ctx.lineTo(x + 2, y - 39 * s);
    ctx.fill();
    ctx.fillStyle = '#2f6fd8';
    ctx.fillRect(x - 11 * s, y - 32 * s, 22 * s, 5);
  },
};

// dekoracje „duże” (tło 0.3×) i „małe” (przy pasach)
export const DECOR_BIG = ['barn', 'windmill', 'cabin', 'pond'];
// dekoracje, które nie mają sensu na pierwszym planie 1.3×
export const DECOR_LOW = ['flowers', 'tufts', 'rockSmall', 'wheat', 'leafPile', 'mushrooms', 'snowPile', 'pumpkinDecor', 'logPile'];
