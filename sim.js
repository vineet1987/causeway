// Pure, deterministic game simulation. No DOM, no rendering.
// Units: 1 lane = 1 wide, 1 row = TL long, y up, z forward.
const TL = 2, LANES = 7, LOW = 0.9, TALL = 1.8, VMAX = 22, VBOOST = 28, JUMP = 7.2, DT = 1 / 120;
const SHIP_H = 0.34, HALF = 0.2, NOSE = 0.45, ARCH_W = 0.42, ARCH_H = 0.72;

const TOPS = { '-': -Infinity, '1': LOW, '2': TALL, n: LOW, N: TALL };
const topOf = c => (c in TOPS ? TOPS[c] : 0);
const isTunnel = c => c === 'n' || c === 'N';

function tileAt(road, x, z) {
  const r = Math.floor(z / TL), c = Math.floor(x);
  return r < 0 || r >= road.rows.length || c < 0 || c >= LANES ? '-' : road.rows[r][c];
}
// Is a thin vertical slice of the ship at (x, z), feet at y, inside something solid?
function solid(road, x, y, z) {
  const c = tileAt(road, x, z);
  if (c === '-') return false;
  const top = topOf(c);
  if (y >= top - 0.02) return false;
  if (top === 0) return y < -0.15 && y > -0.6;           // the front edge of a slab
  if (isTunnel(c)) return !(Math.abs(x - Math.floor(x) - 0.5) <= ARCH_W && y + SHIP_H <= ARCH_H);
  return true;
}
const blocked = (road, x, y, z) => solid(road, x - HALF, y, z) || solid(road, x, y, z) || solid(road, x + HALF, y, z);

function supportAt(road, x, y, z) {
  let best = -Infinity;
  for (const px of [x - 0.16, x + 0.16]) {
    const c = tileAt(road, px, z);
    if (c === '-') continue;
    const top = topOf(c);
    best = Math.max(best, y >= top - 0.15 ? top : 0);
  }
  return best;
}

function newRun(road) {
  return { x: 3.5, y: 0, z: 3, vx: 0, vy: 0, v: 0, ground: true, air: 0, want: 0, fuel: 1, o2: 1, t: 0, status: 'fly', ev: '', tile: '.' };
}

// input: { steer: -1|0|1, thrust: -1|0|1, jump: bool }
function step(s, road, input) {
  s.ev = '';
  if (s.status !== 'fly') return s;
  s.t += DT;
  const on = s.ground ? tileAt(road, s.x, s.z) : '-';
  const floor = s.ground && s.y < 0.05 ? on : '-';
  s.tile = floor;

  // speed holds when you let go of the throttle
  const thr = s.fuel > 0 ? input.thrust : 0;
  if (thr > 0 && s.v < VMAX) s.v = Math.min(VMAX, s.v + (s.ground ? 9 : 4) * DT);
  if (thr < 0) s.v = Math.max(0, s.v - (s.ground ? 14 : 5) * DT);
  if (floor === 's') s.v = Math.min(VBOOST, s.v + 45 * DT);
  else if (s.v > VMAX && s.ground) s.v = Math.max(VMAX, s.v - 4 * DT);
  if (floor === 'b' && s.v > 6) s.v = Math.max(6, s.v - 30 * DT);
  if (floor === 'x') { s.status = 'burned'; return s; }
  if (floor === 'f') { if (s.fuel < 0.97 || s.o2 < 0.97) s.ev = 'fill'; s.fuel = s.o2 = 1; }
  if (s.fuel <= 0) s.v = Math.max(0, s.v - 5 * DT);

  // steering
  if (floor !== 'i') {
    const max = 1.4 + 4 * Math.min(1, s.v / VMAX);
    let target = input.steer * max;
    if (!input.steer && s.ground) target = Math.max(-1, Math.min(1, (Math.floor(s.x) + 0.5 - s.x) * 5)); // lane assist
    if (s.v < 0.5 && !input.steer) target = 0;
    s.vx += (target - s.vx) * Math.min(1, (s.ground ? 14 : 8) * DT);
  }
  const nx = s.x + s.vx * DT;
  if (blocked(road, nx, s.y, s.z + NOSE) || blocked(road, nx, s.y, s.z)) s.vx = 0; else s.x = nx;

  // forward
  const nz = s.z + s.v * DT;
  if (!blocked(road, s.x, s.y, nz + NOSE)) s.z = nz;
  else {
    let slip = 0;
    for (let d = 0.04; d <= 0.28 && !slip; d += 0.04) {
      if (!blocked(road, s.x + d, s.y, nz + NOSE)) slip = 1;
      else if (!blocked(road, s.x - d, s.y, nz + NOSE)) slip = -1;
    }
    const top = topOf(tileAt(road, s.x, nz + NOSE));
    if (top > 0 && s.y > top - 0.22) { s.y = top + 0.001; s.vy = Math.max(0, s.vy); s.z = nz; }
    else if (slip && s.y > -0.15) { s.x += slip * 4 * DT; s.ev = 'scrape'; }
    else if (s.v > 6 || s.y < -0.1) { s.status = 'crashed'; return s; }
    else { if (s.v > 1) s.ev = 'scrape'; s.v = 0; }
  }

  // vertical
  s.want = input.jump ? 0.1 : Math.max(0, s.want - DT);
  let sup = supportAt(road, s.x, s.y, s.z);
  if (s.ground) {
    if (sup < s.y - 0.02) { s.ground = false; s.air = 0; s.vy = 0; } else s.y = sup;
  } else s.air += DT;
  if (s.want > 0 && (s.ground || (s.air < 0.07 && s.vy <= 0))) {
    s.vy = JUMP; s.ground = false; s.air = 1; s.want = 0; s.ev = 'jump';
  }
  if (!s.ground) {
    s.vy -= road.g * DT;
    let ny = s.y + s.vy * DT;
    if (s.vy > 0 && blocked(road, s.x, ny, s.z)) { s.vy = 0; ny = s.y; }
    sup = supportAt(road, s.x, s.y, s.z);
    if (s.vy <= 0 && ny <= sup && s.y >= sup - 0.15) {
      if (s.vy < -2) s.ev = 'land';
      ny = sup; s.vy = 0; s.ground = true;
    }
    s.y = ny;
  }

  s.fuel = Math.max(0, s.fuel - s.v * DT / road.range);
  s.o2 = Math.max(0, s.o2 - DT / road.air);
  if (s.y < -6) s.status = 'fell';
  else if (s.o2 <= 0) s.status = 'air';
  else if (s.fuel <= 0 && s.v < 0.3) s.status = 'fuel';
  else if (s.z >= road.rows.length * TL - 4) s.status = 'done';
  return s;
}
