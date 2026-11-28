import { G, BASE_SPEED, JUMP_V, JUMP_CD, JUMP_BUF, LANE_T, LANE_T_ICE, LANE_BUF, LAND_CLEAN, LAND_OK, LAND_SIT } from './config.js';
import { clamp, lerp, wrap, wrapDelta } from './util.js';

export const SIT_T = 0.8;
export const TUMBLE_T = 1.1;
export const RECOVER_T = 0.6;
const BIG_JUMP_Z = 2.0;
const FLARE_T = 0.25;

const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

function setState(h, state, dur = 0) {
  h.state = state; h.stateT = 0; h.stateDur = dur;
}

function dec(h, k, dt) { if (h[k] > 0) h[k] = Math.max(0, h[k] - dt); }

export function stepHorse(h, dt, ctrl, world) {
  const { track } = world;
  const L = track.length;
  h.t += dt;
  h.stateT += dt;
  h.landAge += dt;
  for (const k of ['jumpBuf', 'jumpCd', 'noJumpT', 'tripT', 'landT', 'boostT', 'cleanT', 'hitT', 'smashT', 'bumpCd', 'horseBumpCd', 'ghostT', 'landIceT', 'stumble']) dec(h, k, dt);
  if (h.ignore.size) for (const [o, t] of h.ignore) { if (t - dt <= 0) h.ignore.delete(o); else h.ignore.set(o, t - dt); }

  const canInput = h.state === 'run' || h.state === 'air';
  if (canInput) {
    if (ctrl.jump) h.jumpBuf = JUMP_BUF;
    if (ctrl.lane) {
      if (h.laneQ.length >= 2) h.laneQ.shift();
      h.laneQ.push({ d: ctrl.lane > 0 ? 1 : -1, t: LANE_BUF });
    }
  }
  if (h.state === 'run') {
    for (const q of h.laneQ) q.t -= dt;
    while (h.laneQ.length && h.laneQ[0].t <= 0) h.laneQ.shift();
  } else if (h.state !== 'air') h.laneQ.length = 0;

  if (h.state === 'air') airStep(h, dt, world);
  else groundStep(h, dt, world);

  h.x = wrap(h.s, L);
  h.z = Math.max(0, h.y - track.heightAt(h.x, h.cl));
  h.speed = h.vx;
  h.airborne = h.state === 'air';
  h.jumpReady = h.state === 'run' && h.jumpCd <= 0 && h.noJumpT <= 0;
  if (h.state !== 'sit') h.animPhase += dt * h.vx * (h.state === 'air' ? 0.12 : 0.27);
}

function speedTarget(h, track, slope) {
  if (h.finished) return BASE_SPEED * 0.55;
  let f = h.speedBias * (1 - clamp(slope / 0.45, -1, 1) * 0.1);
  if (h.surface === 'mud') f *= 0.65;
  else if (h.surface === 'water') f *= 0.75;
  if (h.tripT > 0) f *= 0.5;
  if (h.hitT > 0) f *= 0.7;
  if (h.smashT > 0) f *= 0.85;
  if (h.landT > 0) f *= 0.9;
  if (h.boostT > 0) f *= 1.2;
  if (h.cleanT > 0) f *= 1.15;
  return BASE_SPEED * f;
}

function startLaneChange(h, track, d) {
  const nl = clamp(h.lane + d, 0, 4);
  if (nl === h.lane) return false;
  h.laneFrom = h.lane;
  h.lane = nl;
  h.lc = 0;
  h.lcT = h.surface === 'ice' ? LANE_T_ICE : LANE_T;
  return true;
}

function updateLane(h, dt, world) {
  if (h.lc < 1) {
    h.lc = Math.min(1, h.lc + dt / h.lcT);
    h.laneF = lerp(h.laneFrom, h.lane, smooth(h.lc));
    h.cl = h.lc < 0.5 ? h.laneFrom : h.lane;
    if (h.lc >= 1) { h.laneF = h.lane; h.cl = h.lane; h.laneFrom = h.lane; }
  }
  if (h.lc >= 1 && h.laneQ.length && h.landAge >= 0.05 && h.landIceT <= 0) {
    const q = h.laneQ.shift();
    if (startLaneChange(h, world.track, q.d)) world.emit('laneChange', h, { dir: q.d });
  }
}

function lipAhead(h, track, maxD) {
  const L = track.length;
  for (const r of track.ramps) {
    if (h.cl < r.lane0 || h.cl > r.lane1) continue;
    const dist = wrapDelta(r.x + r.up, h.x, L);
    if (dist >= 0 && dist <= maxD) return dist;
  }
  return -1;
}

function doJump(h, world, allowSuper) {
  const { track } = world;
  if (allowSuper && lipAhead(h, track, h.vx * 0.1) >= 0) {
    h.superPend = 0.25;
    h.jumpBuf = 0;
    return false;
  }
  const slope = track.slopeAt(h.x, h.cl);
  h.vy = h.vx * slope + JUMP_V;
  h.jumpBuf = 0;
  takeOff(h, true);
  world.emit('jump', h);
  return true;
}

function takeOff(h, jumped = false) {
  h.jumped = jumped;
  setState(h, 'air');
  h.airT = 0; h.peakZ = 0; h.landIceT = 0;
}

function groundStep(h, dt, world) {
  const { track } = world;
  const L = track.length;
  const lane = h.cl;
  if (h.state === 'run') {
    updateLane(h, dt, world);
    if (h.superPend > 0) {
      h.superPend -= dt;
      if (h.superPend <= 0) h.superPend = 0;
    } else if (h.jumpBuf > 0 && h.jumpCd <= 0 && h.noJumpT <= 0) {
      const d = lipAhead(h, track, h.vx * 0.1);
      if (d >= 0) h.superLip = h.x + d;
      doJump(h, world, true);
    }
    if (h.state === 'air') return airStep(h, dt, world);
  }
  const lane2 = h.cl;
  const slope0 = track.slopeAt(h.x, lane2);
  h.surface = track.surfaceAt(h.x, lane2);
  if (h.surface === 'boost' && h.prevSurface !== 'boost' && h.state === 'run' && !h.finished) {
    h.boostT = 1.0;
    world.emit('boost', h);
  }
  h.prevSurface = h.surface;

  const bs = (track.baseHeightAt(h.x + 0.1) - track.baseHeightAt(h.x - 0.1)) / 0.2;
  const target = speedTarget(h, track, bs);
  if (h.state === 'sit' || h.state === 'tumble') {
    h.vx = h.vxStart * Math.max(0, 1 - h.stateT / 0.25);
    if (h.stateT >= h.stateDur) setState(h, 'recover', RECOVER_T);
  } else if (h.state === 'recover') {
    h.vx = target * smooth(h.stateT / RECOVER_T);
    if (h.stateT >= RECOVER_T) setState(h, 'run', 0);
  } else {
    const k = target > h.vx ? 4 : 12;
    h.vx += (target - h.vx) * Math.min(1, k * dt);
  }

  const dx = h.vx * dt;
  h.s += dx;
  const xn = wrap(h.s, L);
  const yT = track.heightAt(xn, lane2);
  const vy0 = h.vx * slope0;
  const yb = h.y + vy0 * dt - 0.5 * G * dt * dt;
  const forced = h.superPend > 0 && h.state === 'run' && wrapDelta(xn, h.superLip, L) >= 0;
  if (h.state === 'run' && (yT < yb - 0.012 || forced)) {
    h.y = Math.max(h.y, yT); h.vy = vy0 - G * dt;
    h.x = xn;
    if (h.superPend > 0) {
      h.vy += JUMP_V; h.superPend = 0;
      takeOff(h, true);
      world.emit('jump', h); world.emit('superJump', h);
    } else takeOff(h);
  } else {
    h.y = yT; h.vy = vy0;
    h.x = xn;
  }
  const ta = track.angleAt(xn, lane2);
  if (h.state === 'air') {
    // zbocze/uskok przed obliczeniem kąta w locie
  } else h.angle += (ta - h.angle) * Math.min(1, dt * 14);

  if (h.state === 'run' || h.state === 'air') collide(h, world);
}

function predictLanding(h, track) {
  for (let t = 0.05; t <= FLARE_T + 1e-6; t += 0.05) {
    const x = wrap(h.s + h.vx * t, track.length);
    const y = h.y + h.vy * t - 0.5 * G * t * t;
    if (y <= track.heightAt(x, h.cl)) return { t, x };
  }
  return null;
}

function airStep(h, dt, world, fromGround = false) {
  const { track } = world;
  const L = track.length;
  if (!fromGround) {
    h.vy -= G * dt;
    h.y += h.vy * dt;
    h.s += h.vx * dt;
  }
  h.airT += dt;
  const xn = wrap(h.s, L);
  h.x = xn;
  const yT = track.heightAt(xn, h.cl);
  h.surface = track.surfaceAt(xn, h.cl);
  h.prevSurface = h.surface;
  const z = h.y - yT;
  if (z > h.peakZ) h.peakZ = z;

  // kąt: wektor prędkości, tuż przed lądowaniem zbocze
  let tgt = Math.atan2(h.vy, h.vx);
  const pl = predictLanding(h, track);
  if (pl) {
    const w = smooth(1 - pl.t / FLARE_T);
    tgt = lerp(tgt, track.angleAt(pl.x, h.cl), w);
  }
  h.angle += (tgt - h.angle) * Math.min(1, dt * 12);

  if (!fromGround && h.y <= yT) { landing(h, world, yT); return; }
  collide(h, world);
  if (h.state === 'air' && h.y <= yT) landing(h, world, yT);
}

function vnSmall(h, vn) { return vn < LAND_CLEAN; }

function landing(h, world, yT) {
  const { track } = world;
  const slope = track.slopeAt(h.x, h.cl);
  const vn = Math.max(0, (slope * h.vx - h.vy) / Math.sqrt(1 + slope * slope));
  const quality = vn <= LAND_CLEAN ? 'clean' : vn <= LAND_OK ? 'ok' : vn <= LAND_SIT ? 'sit' : 'tumble';
  const big = h.peakZ >= BIG_JUMP_Z;
  const hop = !h.jumped && h.peakZ < 0.3 && vnSmall(h, vn);
  const longAir = h.airT > 0.12;
  h.y = yT; h.vy = 0; h.z = 0;
  h.landAge = 0;
  h.surface = track.surfaceAt(h.x, h.cl);
  h.prevSurface = h.surface;
  if (hop && quality !== 'sit' && quality !== 'tumble') {
    setState(h, 'run', 0);
    return;
  }
  h.lastLanding = { quality, vn, t: h.t };
  h.laneQ.length = Math.min(h.laneQ.length, 2);
  if (quality === 'sit' || quality === 'tumble') {
    h.vxStart = h.vx;
    h.laneQ.length = 0;
    h.jumpBuf = 0;
    setState(h, quality, quality === 'sit' ? SIT_T : TUMBLE_T);
    h.jumpCd = JUMP_CD;
    world.emit('land', h, { quality, vn });
    world.emit('hardLanding', h, { quality, vn });
    return;
  }
  setState(h, 'run', 0);
  if (quality === 'clean') {
    if (big) {
      h.cleanT = 1.0;
      world.emit('land', h, { quality, vn });
      world.emit('cleanLanding', h, { quality, vn });
    } else if (longAir) world.emit('land', h, { quality, vn });
  } else {
    h.landT = 0.3;
    if (longAir) world.emit('land', h, { quality, vn });
  }
  if (h.surface === 'ice') h.landIceT = 0.3;
  if (h.jumpBuf > 0 && h.noJumpT <= 0) doJump(h, world, false);
  else h.jumpCd = JUMP_CD;
}

function collide(h, world) {
  if (h.finished || h.ghostT > 0 || (h.state !== 'run' && h.state !== 'air')) return;
  const { track } = world;
  const L = track.length;
  const lane = h.cl;
  const z = Math.max(0, h.y - track.heightAt(h.x, lane));
  for (const o of track.obstaclesNear(h.x, 3)) {
    if (o.broken || lane < o.lane0 || lane > o.lane1) continue;
    const half = o.w / 2 + 0.35;
    const dx = wrapDelta(h.x, o.x, L);
    if (Math.abs(dx) > half) continue;
    if (h.ignore.has(o)) continue;
    if (z >= o.h - 0.05) { h.clearing.set(o, h.clearing.get(o) || z > 0.15); continue; }
    hit(h, o, world);
  }
  if (h.clearing.size) {
    for (const [o, air] of h.clearing) {
      const dx = wrapDelta(h.x, o.x, L);
      if (o.lane0 > lane || o.lane1 < lane || o.broken) { h.clearing.delete(o); continue; }
      if (dx > o.w / 2) {
        h.clearing.delete(o);
        if (air) world.emit('clear', h, o);
      } else if (dx < -(o.w / 2 + 1.5)) h.clearing.delete(o);
    }
  }
}

function hit(h, o, world) {
  h.clearing.delete(o);
  if (o.breakable) {
    o.broken = true;
    if (o.low) { h.smashT = 0.3; } else { h.smashT = 0.5; h.vx *= 0.8; }
    world.emit('smash', h, o);
    return;
  }
  if (o.low) {
    h.tripT = 0.8; h.stumble = 0.8;
    h.ignore.set(o, 1.0);
    world.emit('trip', h, o);
    return;
  }
  if (wrapDelta(h.x, o.x, world.track.length) >= 0) { h.ignore.set(o, 1.0); return; }
  const edge = o.x - (o.w / 2 + 0.35) - 0.02;
  if (h.bumpCd <= 0) {
    h.vx *= 0.7;
    h.hitT = 0.3; h.noJumpT = 0.3; h.stumble = 0.3; h.bumpCd = 0.4;
    h.s -= 0.5;
    world.emit('bump', h, o);
  }
  const L = world.track.length;
  const back = wrapDelta(h.s, edge, L);
  if (back > 0) h.s -= back;
  h.x = wrap(h.s, L);
}
