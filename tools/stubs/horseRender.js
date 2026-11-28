// Atrapa: uproszczony koń w profilu (nos w prawo), tylko do podglądu ekranów UI
export const COATS = [
  { id: 0, label: 'Brązowy w łaty', base: '#8b4a22', mane: '#2f1a0d' },
  { id: 1, label: 'Czarny', base: '#1f1f26', mane: '#0a0a0e' },
  { id: 2, label: 'Brązowy', base: '#a5602c', mane: '#3d2210' },
  { id: 3, label: 'Szary w łaty', base: '#9a9faa', mane: '#dfe2e9' },
  { id: 4, label: 'Biały', base: '#f6f3ec', mane: '#e9e2d0' },
];
export const HOOF = '#111114';

export function drawHorsePreview(ctx, coatId, x, y, scale, phase = 0, angle = 0) {
  const c = COATS[coatId];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-angle);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#2a1a10';
  ctx.lineJoin = 'round';
  const bob = Math.sin(phase * 6.28) * 1.5;
  for (const [lx, ph] of [[-14, 0], [-8, 0.5], [10, 0.25], [16, 0.75]]) {
    const sw = Math.sin((phase + ph) * 6.28) * 6;
    ctx.fillStyle = c.base;
    ctx.beginPath();
    ctx.moveTo(lx - 3, 6 + bob);
    ctx.lineTo(lx + sw - 2, 28);
    ctx.lineTo(lx + sw + 3, 28);
    ctx.lineTo(lx + 3, 6 + bob);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = HOOF;
    ctx.fillRect(lx + sw - 3, 27, 7, 4);
  }
  ctx.fillStyle = c.base;
  ctx.beginPath(); ctx.ellipse(0, bob, 26, 11, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14, -6 + bob); ctx.lineTo(30, -24 + bob); ctx.lineTo(42, -18 + bob); ctx.lineTo(24, 4 + bob); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(40, -17 + bob, 11, 6, 0.5, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.mane;
  ctx.beginPath(); ctx.moveTo(14, -8 + bob); ctx.lineTo(28, -28 + bob); ctx.lineTo(32, -22 + bob); ctx.lineTo(20, -4 + bob); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-24, -4 + bob); ctx.quadraticCurveTo(-42, 4, -36, 22 + Math.sin(phase * 6.28) * 3); ctx.lineTo(-28, 6 + bob); ctx.fill(); ctx.stroke();
  ctx.restore();
}
export function drawHorse() {}
export function drawHorseShape() {}
