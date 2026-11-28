// Walidacja torów: node tools/check-tracks.mjs  (exit 1 przy błędzie)
import { TRACK_DEFS } from '../src/tracks/index.js';
import { Track } from '../src/track.js';
import { G, JUMP_V, BASE_SPEED, LAND_CLEAN, LAND_SIT, LANES } from '../src/config.js';
import { wrap, wrapDelta } from '../src/util.js';

let fails = 0;
const err = (id, msg) => { fails++; console.log(`  BŁĄD [${id}] ${msg}`); };

// lot balistyczny z krawędzi rampy: zwraca { dx, vn, x }
function flight(t, r, lane, jump) {
  const vx = BASE_SPEED;
  const x0 = r.lip;
  const y0 = t.heightAt(x0 - 1e-4, lane);
  let vy = vx * t.slopeAt(x0 - 1e-4, lane) + (jump ? JUMP_V : 0);
  for (let tt = 0.002; tt < 4; tt += 0.002) {
    const x = x0 + vx * tt;
    const y = y0 + vy * tt - 0.5 * G * tt * tt;
    const vyy = vy - G * tt;
    if (vyy < 0 && y <= t.heightAt(x, lane)) {
      const sl = t.slopeAt(x, lane);
      const vn = (sl * vx - vyy) / Math.sqrt(1 + sl * sl);
      return { dx: x - x0, vn, x, t: tt, apex: Math.max(...[0]) };
    }
  }
  return null;
}

for (const def of TRACK_DEFS) {
  const t = new Track(def);
  const L = t.length;
  const id = def.id;
  console.log(`\n== ${id} (${t.name}) L=${L} m, trudność ${t.difficulty}`);

  // profil
  let maxSlope = 0;
  let maxAt = 0;
  let minH = 1e9;
  let maxH = -1e9;
  for (let x = 0; x < L; x += 0.1) {
    const s = Math.abs(t._baseSlope(x));
    if (s > maxSlope) { maxSlope = s; maxAt = x; }
    const h = t.baseHeightAt(x);
    minH = Math.min(minH, h); maxH = Math.max(maxH, h);
  }
  const deg = (Math.atan(maxSlope) * 180) / Math.PI;
  const seamH = Math.abs(t.baseHeightAt(L - 1e-6) - t.baseHeightAt(0));
  const seamS = Math.abs(t._baseSlope(L - 0.05) - t._baseSlope(0.05));
  console.log(`  teren: max nachylenie ${deg.toFixed(1)}° (x=${maxAt.toFixed(0)}), h ${minH.toFixed(1)}..${maxH.toFixed(1)} m, szew Δh=${seamH.toExponential(1)} Δslope=${seamS.toFixed(3)}`);
  if (deg > 26) err(id, `nachylenie ${deg.toFixed(1)}° > 26°`);
  if (seamH > 1e-3) err(id, 'nieciągłość wysokości na szwie');
  if (seamS > 0.05) err(id, 'skok nachylenia na szwie');
  for (let x = -12; x <= 12; x += 0.5) {
    if (Math.abs(t.baseHeightAt(x)) > 1e-6) { err(id, `nie płasko w x=${x}`); break; }
  }
  if (L < def.length - 1 || L > def.length + 1) err(id, 'długość');

  // przeszkody
  const tall = t.obstacles.filter((o) => !o.low);
  const sets = [...new Set(t.obstacles.map((o) => o.set))];
  console.log(`  przeszkody: ${t.obstacles.length} (wysokie ${tall.length}, pnie ${t.obstacles.filter((o) => o.tree).length}), zestawów ${sets.length}, ramp ${t.ramps.length}, stref ${t.zones.length}, znaków ${t.signs.length}`);
  if (sets.length < 12 || sets.length > 30) err(id, `zestawów ${sets.length} poza 12–30`);
  if (t.ramps.length < 2 || t.ramps.length > 5) err(id, 'liczba ramp');
  if (!t.obstacles.some((o) => o.tree)) err(id, 'brak pni drzew');
  // reguła wolnego pasa
  let freeBad = 0;
  for (let x = 0; x < L; x += 0.25) {
    let blocked = 0;
    for (let l = 0; l < LANES; l++) {
      if (t.obstacles.some((o) => !o.low && l >= o.lane0 && l <= o.lane1 && Math.abs(wrapDelta(x, o.x, L)) <= o.w / 2 + 0.3)) blocked++;
    }
    if (blocked >= LANES) { freeBad++; }
  }
  console.log(`  reguła wolnego pasa: ${freeBad === 0 ? 'OK' : 'NARUSZONA ' + freeBad}`);
  if (freeBad) err(id, 'wszystkie pasy zablokowane wysokimi');
  // odstępy między wysokimi zestawami
  const tallSets = sets.map((s) => ({ s, os: t.obstacles.filter((o) => o.set === s && !o.low) })).filter((q) => q.os.length);
  let minGap = 1e9;
  for (let i = 0; i < tallSets.length; i++) {
    const a = tallSets[i];
    const b = tallSets[(i + 1) % tallSets.length];
    if (a === b) continue;
    let d = wrapDelta(b.os[0].x, a.os[0].x, L);
    if (d < 0) d += L;
    const wa = Math.max(...a.os.map((o) => o.w));
    const wb = Math.max(...b.os.map((o) => o.w));
    const freeA = []; const freeB = [];
    for (let l = 0; l < LANES; l++) {
      if (!a.os.some((o) => l >= o.lane0 && l <= o.lane1)) freeA.push(l);
      if (!b.os.some((o) => l >= o.lane0 && l <= o.lane1)) freeB.push(l);
    }
    let dl = 9;
    for (const p of freeA) for (const q of freeB) dl = Math.min(dl, Math.abs(p - q));
    const gap = d - wa / 2 - wb / 2;
    const need = 10 + 3 * dl;
    minGap = Math.min(minGap, gap - need);
    if (gap < need - 0.01) err(id, `odstęp wysokich ${gap.toFixed(1)} < ${need} (x=${a.os[0].x.toFixed(0)}→${b.os[0].x.toFixed(0)})`);
  }
  {
    const xs = sets.map((q) => t.obstacles.find((o) => o.set === q).x).sort((a, b) => a - b);
    let mg = 99;
    for (let i = 1; i < xs.length; i++) mg = Math.min(mg, xs[i] - xs[i - 1]);
    console.log(`  min odstęp zestawów: ${mg.toFixed(1)} m`);
    if (mg < 10) err(id, `zestawy za blisko (${mg.toFixed(1)} m < 10 m)`);
  }
  console.log(`  odstępy wysokich: min zapas ${minGap.toFixed(1)} m`);
  // przeszkody wokół mety
  for (const o of t.obstacles) {
    if (Math.abs(wrapDelta(o.x, 0, L)) < 15) err(id, 'przeszkoda blisko mety');
  }

  // strefy
  for (const z of t.zones) {
    if (z.x0 < 0 || z.x1 > L || z.x1 <= z.x0) err(id, `strefa ${z.type} poza zakresem`);
    if (z.x0 <= 0 && z.x1 >= 0) err(id, 'strefa przechodzi przez x=0');
  }

  // rampy
  for (const r of t.ramps) {
    const lanes = [];
    for (let l = r.lane0; l <= r.lane1; l++) lanes.push(l);
    if (r.lane1 - r.lane0 + 1 >= LANES) { if (r.kind !== 'hump') err(id, `rampa ${r.kind} na wszystkich pasach`); }
    if (r.kind === 'hump') {
      // garb: skok bez/ze skoku z grzbietu
      const lane = 2;
      const a = flight(t, { lip: r.lip }, lane, true);
      const b = flight(t, { lip: r.lip }, lane, false);
      console.log(`  rampa ${r.id} hump x=${r.x} hgt=${r.hgt}: grzbiet slope=${t.slopeAt(r.lip, lane).toFixed(2)}; skok ${a ? `dx=${a.dx.toFixed(1)} vn=${a.vn.toFixed(1)}` : 'brak'}; bez ${b ? `dx=${b.dx.toFixed(1)} vn=${b.vn.toFixed(1)}` : 'brak'}`);
      if (!a || a.vn > LAND_CLEAN) err(id, `hump: skok z grzbietu nie daje czystego lądowania (vn=${a ? a.vn.toFixed(1) : '-'} > ${LAND_CLEAN})`);
      if (b && b.vn > LAND_CLEAN) err(id, 'hump: lądowanie bez skoku nie jest czyste');
      for (const d of [-3, -2, -1, 1, 2]) {
        const q = flight(t, { lip: r.lip + d }, lane, true);
        if (!q || q.vn > LAND_CLEAN) err(id, `hump: skok ${d} m od grzbietu daje vn=${q ? q.vn.toFixed(1) : '-'} > ${LAND_CLEAN}`);
      }
      continue;
    }
    const lane = lanes[0];
    const a = flight(t, r, lane, true);
    const b = flight(t, r, lane, false);
    const landEnd = r.lip + r.gap + r.landLen;
    const info = `  rampa ${r.id} ${r.kind} x=${r.x} up=${r.up} hgt=${r.hgt} gap=${r.gap} landLen=${r.landLen} landH=${r.landH} pasy ${r.lane0}-${r.lane1}`;
    console.log(info);
    if (!a || !b) { err(id, `rampa ${r.id}: brak lądowania`); continue; }
    console.log(`     skok na krawędzi: dx=${a.dx.toFixed(1)} t=${a.t.toFixed(2)} vn=${a.vn.toFixed(1)} (≤${LAND_CLEAN})   bez skoku: dx=${b.dx.toFixed(1)} vn=${b.vn.toFixed(1)} (≤${LAND_SIT})`);
    if (a.vn > LAND_CLEAN) err(id, `rampa ${r.id}: czyste lądowanie niemożliwe vn=${a.vn.toFixed(1)}`);
    if (b.vn > LAND_SIT) err(id, `rampa ${r.id}: lądowanie bez skoku vn=${b.vn.toFixed(1)} > ${LAND_SIT}`);
    if (r.kind === 'big') {
      if (a.t < 1.3 || a.t > 1.6) err(id, `rampa ${r.id}: czas lotu ze skokiem ${a.t.toFixed(2)} poza 1,3–1,6 s`);
      if (a.dx < 11.5) err(id, `rampa ${r.id}: lot ze skokiem tylko ${a.dx.toFixed(1)} m (< 11,5)`);
    }
    if (a.x > landEnd - 1 || a.dx < r.gap + 3) err(id, `rampa ${r.id}: skok ląduje poza lądowiskiem (${a.dx.toFixed(1)})`);
    if (b.x > landEnd + 2) err(id, `rampa ${r.id}: lot bez skoku poza lądowiskiem`);
    // lądowisko wolne od przeszkód i stref (na pasach rampy), 15–20 m
    const lnd = r.landLen;
    if (lnd < 15 || lnd > 20) err(id, `rampa ${r.id}: długość lądowiska ${lnd}`);
    for (const o of t.obstacles) {
      if (o.lane1 < r.lane0 || o.lane0 > r.lane1) continue;
      const d = wrapDelta(o.x, r.lip, L);
      if (d > -(r.up + 3) && d < r.gap + r.landLen + 2) err(id, `rampa ${r.id}: przeszkoda ${o.kind} x=${o.x.toFixed(0)} na rampie/lądowisku`);
    }
    for (const z of t.zones) {
      if (z.ditch) continue;
      if (z.lane1 < r.lane0 || z.lane0 > r.lane1) continue;
      const d0 = wrapDelta(z.x0, r.lip, L);
      const d1 = wrapDelta(z.x1, r.lip, L);
      if (d1 > -r.up && d0 < r.gap + r.landLen + 2) err(id, `rampa ${r.id}: strefa ${z.type} na rampie/lądowisku`);
    }
    // jest pas bez rampy i bez przeszkody wysokiej
    const free = [];
    for (let l = 0; l < LANES; l++) if (l < r.lane0 || l > r.lane1) free.push(l);
    if (!free.length) err(id, `rampa ${r.id}: brak pasa bez rampy`);
    // znak ostrzegawczy
    const sg = t.signs.find((s) => s.kind === 'ramp' && Math.abs(wrapDelta(r.x, s.x, L) - 16) < 6);
    if (!sg) err(id, `rampa ${r.id}: brak znaku`);
    // ramp/rampa nie nachodzą
    for (const q of t.ramps) {
      if (q === r) continue;
      const d = wrapDelta(q.x, r.x, L);
      if (d > -40 && d < (r.winEnd ?? r.lip + 30) - r.x + 10) err(id, `rampy ${r.id} i ${q.id} za blisko`);
    }
  }

  // znaki
  for (const s of t.signs) {
    if (s.x < 0 || s.x >= L) err(id, 'znak poza zakresem');
  }
  const rampStarts = t.ramps.map((r) => r.x);
  console.log(`  rampy: ${t.ramps.map((r) => r.kind).join(', ')}; znaki ramp: ${t.signs.filter((s) => s.kind === 'ramp').length}`);
  void rampStarts;

  // API
  if (t.surfaceAt(5, 2) !== 'ground') err(id, 'surfaceAt na starcie');
  if (Math.abs(t.heightAt(L + 3, 1) - t.heightAt(3, 1)) > 1e-9) err(id, 'wrap heightAt');
  const near = t.obstaclesNear(L - 1, 30);
  void near;
  t.reset();
}

console.log(fails ? `\nNIEPOWODZENIE: ${fails} błędów` : '\nWszystko OK');
process.exit(fails ? 1 : 0);
