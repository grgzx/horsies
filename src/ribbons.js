const KEY = 'koniki.ribbons.v1';
const KINDS = {
  gold: { main: '#ffc928', dark: '#d89100', tail: '#f0a800', label: 'Złota', pts: 3 },
  silver: { main: '#d9dee8', dark: '#9aa3b5', tail: '#bcc4d4', label: 'Srebrna', pts: 2 },
  bronze: { main: '#d98a4a', dark: '#a05a22', tail: '#c27034', label: 'Brązowa', pts: 1 },
  green: { main: '#4cc96a', dark: '#228c3e', tail: '#3aae58', label: 'Za najszybsze okrążenie', pts: 1 },
};
export const RIBBON_KINDS = KINDS;

export function ribbonForPlace(place) {
  return place === 1 ? 'gold' : place === 2 ? 'silver' : place === 3 ? 'bronze' : null;
}

export function drawRibbon(ctx, kind, x, y, size = 1, t = 0) {
  const k = KINDS[kind];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.rotate(Math.sin(t * 2) * 0.04);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#3a2412';
  for (const sg of [-1, 1]) {
    ctx.fillStyle = k.tail;
    ctx.beginPath();
    ctx.moveTo(sg * 4, 10);
    ctx.lineTo(sg * 24, 10);
    ctx.lineTo(sg * 30, 52);
    ctx.lineTo(sg * 18, 44);
    ctx.lineTo(sg * 8, 54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = k.dark;
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = i % 2 ? 26 : 31;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = k.main;
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(-6, -8, 10, 5, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = k.dark;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const r = i % 2 ? 4.6 : 11;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function loadRibbons() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && d.horses) return d;
  } catch (e) { /* brak zapisu */ }
  return { horses: [0, 1, 2, 3, 4].map(() => ({ gold: 0, silver: 0, bronze: 0, green: 0 })) };
}

export function saveRibbons(d) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* tryb prywatny */ }
}

export function addRibbon(d, coatId, kind) {
  d.horses[coatId][kind]++;
}

export function ribbonPoints(r) {
  return r.gold * 3 + r.silver * 2 + r.bronze + r.green;
}
