import { stepHorse } from './physics.js';

export class Horse {
  constructor({ coatId, slot = -1 }) {
    this.coatId = coatId;
    this.slot = slot;
    this.bot = null;
    this.auto = null;
    this.reset();
  }

  reset() {
    this.s = 0; this.x = 0; this.y = 0; this.z = 0;
    this.vx = 0; this.vy = 0; this.speed = 0; this.vx0 = 0;
    this.lane = 2; this.laneF = 2; this.laneFrom = 2; this.lc = 1; this.lcT = 0.22; this.cl = 2;
    this.laneQ = [];
    this.state = 'run'; this.stateT = 0; this.stateDur = 0; this.airborne = false;
    this.angle = 0; this.animPhase = Math.random();
    this.stumble = 0; this.surface = 'ground';
    this.lap = 0; this.lapStart = 0; this.lapTimes = [];
    this.finished = false; this.finishTime = null; this.place = 0; this.rank = 0;
    this.jumpReady = false; this.lastLanding = null;
    this.t = 0; this.jumpBuf = 0; this.jumpCd = 0; this.noJumpT = 0; this.landAge = 1;
    this.superPend = 0; this.superLip = 0; this.prevSurface = 'ground'; this.peakZ = 0;
    this.tripT = 0; this.smashT = 0; this.landT = 0; this.boostT = 0; this.cleanT = 0;
    this.bumpCd = 0; this.horseBumpCd = 0; this.landIceT = 0; this.hitT = 0; this.ghostT = 0;
    this.airT = 0; this.vxStart = 0; this.jumped = false;
    this.ignore = new Map(); this.clearing = new Map();
    this.speedBias = 1;
    this.startCrossed = false;
    this.stuckS = 0; this.stuckT = 0;
  }

  place_(track, s, lane) {
    this.s = s;
    this.x = ((s % track.length) + track.length) % track.length;
    this.lane = this.laneFrom = this.cl = lane;
    this.laneF = lane; this.lc = 1; this.laneQ.length = 0;
    this.y = track.heightAt(this.x, lane);
    this.z = 0; this.vx = 0; this.vy = 0; this.speed = 0;
    this.state = 'run'; this.stateT = 0; this.stateDur = 0;
    this.angle = track.angleAt(this.x, lane);
    this.surface = track.surfaceAt(this.x, lane);
    this.stuckS = s; this.stuckT = 0;
  }

  update(dt, ctrl, world) {
    stepHorse(this, dt, ctrl || {}, world);
  }
}
