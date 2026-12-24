// Runs in a worker. Searches for any sequence of inputs that finishes a road, by playing the real simulation.
importScripts('sim.js');
const ACTS = []; for (const thrust of [1, 0, -1]) for (const steer of [0, -1, 1]) for (const jump of [false, true]) ACTS.push({ thrust, steer, jump });
const HOLD = 12; // physics steps per decision
let far = 0;
function search(road, limit, mustRefill) {
  const seen = new Set(), bins = []; let top = 0, n = 0;
  const push = o => { const k = Math.floor(o.s.z); (bins[k] ??= []).push(o); top = Math.max(top, k); };
  push({ s: newRun(road), p: null, a: 0 });
  while (n < limit) {
    while (top >= 0 && !bins[top]?.length) top--;
    if (top < 0) return { exhausted: true };
    const o = bins[top].pop(), out = [];
    if (++n % 1500 === 0) postMessage({ row: Math.floor(far / TL) });
    for (let i = 0; i < ACTS.length; i++) {
      const s = { ...o.s }; for (let k = 0; k < HOLD; k++) step(s, road, ACTS[i]);
      if (s.status === 'done') { let str = String.fromCharCode(97 + i); for (let q = o; q.p; q = q.p) str = String.fromCharCode(97 + q.a) + str; return { t: s.t, script: str }; }
      if (s.status !== 'fly' || s.y < -0.16) continue;
      if (mustRefill && s.fuel < 0.8 && road.rows[Math.max(0, Math.floor(s.z / TL) - 2)].includes('fffff')) continue;
      far = Math.max(far, s.z);
      const key = [Math.round(s.z * 2), Math.round(s.x * 5), Math.round(s.y * 4), Math.round(s.vy), Math.round(s.v / 0.8)].join();
      if (seen.has(key)) continue; seen.add(key); out.push({ s, p: o, a: i });
    }
    while (out.length) push(out.pop());
  }
  return {};
}
onmessage = e => { far = 0; let r = search(e.data, 60000, true); if (!r.script) r = search(e.data, 40000, false); postMessage({ done: true, row: Math.floor(far / TL), ...r }); };
