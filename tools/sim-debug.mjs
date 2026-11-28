// Diagnostyka: node tools/sim-debug.mjs <tor-idx> <poziom> [typ-zdarzenia...]
import { Race } from '../src/race.js';
import { TRACK_DEFS } from '../src/tracks/index.js';
import { Track } from '../src/track.js';

const [ti, level, ...types] = process.argv.slice(2);
const def = TRACK_DEFS[+ti || 0];
const race = new Race({
  def, entries: [0, 1, 2, 3, 4].map((c) => ({ coatId: c, slot: -1 })), laps: 3, level: level || 'normal', TrackClass: Track,
  onEvent: (t, a, b) => {
    if (types.length && !types.includes(t)) return;
    if (!a || !a.coatId === undefined) return;
    const info = a.x !== undefined ? `h${a.coatId} x=${a.x.toFixed(1)} lane=${a.lane} lap=${a.lap} z=${a.z?.toFixed(2)} vx=${a.vx?.toFixed(1)}` : '';
    const ex = b && b.quality ? `${b.quality} vn=${b.vn.toFixed(1)}` : b && b.kind ? `${b.kind}@${b.x.toFixed(1)} l${b.lane0}-${b.lane1}` : '';
    console.log(`${race.raceTime.toFixed(1)} ${t} ${info} ${ex}`);
  },
});
let n = 0;
while (race.phase !== 'done' && n++ < 24000) race.step(1 / 60, null);
console.log('ramps', def.id, race.track.ramps.map((r) => `${r.kind}@${r.x} up${r.up} l${r.lane0}-${r.lane1}`).join(' | '));
