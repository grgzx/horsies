// Symulacja pełnych wyścigów samych botów: node tools/sim.mjs [poziom] [--stub]
import { Race } from '../src/race.js';

const args = process.argv.slice(2);
const useStub = args.includes('--stub');
const lvArg = args.find((a) => !a.startsWith('--'));
const levels = lvArg ? [lvArg] : ['easy', 'normal', 'hard'];

let defs, TrackClass;
if (useStub) {
  const m = await import('./stub-track.mjs');
  defs = m.TRACK_DEFS; TrackClass = m.Track;
} else {
  defs = (await import('../src/tracks/index.js')).TRACK_DEFS;
  TrackClass = (await import('../src/track.js')).Track;
}

let fail = 0;
const tot = {};
for (const def of defs) {
  for (const level of levels) {
    const entries = [0, 1, 2, 3, 4].map((c) => ({ coatId: c, slot: -1 }));
    const st = { trip: 0, bump: 0, smash: 0, jump: 0, superJump: 0, sit: 0, tumble: 0, clean: 0, respawn: 0, horseBump: 0, clear: 0 };
    const race = new Race({
      def, entries, laps: 3, level, TrackClass,
      onEvent: (t, a, b) => {
        if (t === 'hardLanding') st[b.quality]++;
        else if (t === 'cleanLanding') st.clean++;
        else if (t in st) st[t]++;
      },
    });
    const dt = 1 / 60;
    let steps = 0;
    while (race.phase !== 'done' && steps < 60 * 400) { race.step(dt, null); steps++; }
    const fin = race.finishOrder.length;
    const ok = fin === 5 && race.phase === 'done' && st.respawn === 0;
    if (!ok) fail++;
    for (const k in st) tot[level + ':' + k] = (tot[level + ':' + k] || 0) + st[k];
    const times = race.finishOrder.map((h) => h.finishTime.toFixed(0)).join(' ');
    console.log(`${String(def.id).padEnd(8)} ${level.padEnd(6)} ${ok ? 'OK  ' : 'FAIL'} meta=${fin}/5 t=${(steps * dt).toFixed(0)}s [${times}] potkn=${st.trip} uder=${st.bump} sit=${st.sit} tumble=${st.tumble} utkn=${st.respawn} skoki=${st.jump} super=${st.superJump} czyste=${st.clean} rozbite=${st.smash}`);
  }
}
for (const lv of levels) {
  console.log(`SUMA ${lv}: potkn=${tot[lv + ':trip']} uder=${tot[lv + ':bump']} sit=${tot[lv + ':sit']} tumble=${tot[lv + ':tumble']} utkn=${tot[lv + ':respawn']} skoki=${tot[lv + ':jump']}`);
}
process.exit(fail ? 1 : 0);
