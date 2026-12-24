// Everything that turns a road, a ship or a sky into pixels.
// edge and bedge are the neon on roads and on blocks; neb is the nebula, outer to inner
const NIGHT = [
  { hor: '#0d2c40', low: '#050c1c', neb: ['#12406e', '#1fa99c', '#ff8a72'], road: ['#235f70', '#1b4d5e'], side: '#0f3341', edge: '#3dffe0', block: '#a04a2a', bedge: '#ffa04d', con: '#10313f', con2: '#081a28', acc: '#ff8a72' },
  { hor: '#3a1220', low: '#12050d', neb: ['#5e1236', '#d23a2a', '#ffb648'], road: ['#6b2b38', '#57212e'], side: '#33121c', edge: '#ff8a3d', block: '#1f6d70', bedge: '#4dfff0', con: '#47182a', con2: '#210a16', acc: '#ffb648' },
  { hor: '#14285a', low: '#050a20', neb: ['#1c3a94', '#4f8dff', '#c8f1ff'], road: ['#31549c', '#284686'], side: '#152a5c', edge: '#8fe8ff', block: '#8f2850', bedge: '#ff6fae', con: '#19336e', con2: '#0a1636', acc: '#ff7fb0' },
  { hor: '#1c1a10', low: '#040404', neb: ['#1b3a34', '#8a5a14', '#ffd27a'], road: ['#4c472a', '#3e3a22'], side: '#211e10', edge: '#ffd83d', block: '#565d68', bedge: '#ffffff', con: '#2c2a1c', con2: '#12110b', acc: '#ffd83d' }
];
// top to hor is the sky, low is what lies far below the clouds; map is [road, block] for the small maps
const DAY = [
  { day: 1, top: '#1583b8', hor: '#d3f3ea', low: '#1c8a9c', sun: [.27, .17, '#fff1c9'], cloud: ['#ffffff', '#9cc4d2'], neb: ['#fff', '#fff', '#ffffff'], road: ['#f8ecd2', '#ecd9b4'], side: '#c4553a', edge: '#ff5a36', block: '#e8694a', bedge: '#fff4dc', map: ['#f8ecd2', '#e8694a'], con: '#17454c', con2: '#0c2a30', acc: '#ff8a6a' },
  { day: 1, top: '#c4562c', hor: '#ffe3ae', low: '#9a3d24', sun: [.66, .2, '#fff0c0'], cloud: ['#ffeccb', '#d98a58'], neb: ['#fff', '#fff', '#ffe9c4'], road: ['#a5e2d6', '#86cfc2'], side: '#2a6d6a', edge: '#0d5c5e', block: '#b8402f', bedge: '#ffe9c4', map: ['#a5e2d6', '#f07a4a'], con: '#6a2820', con2: '#3c1512', acc: '#ffc468' },
  { day: 1, top: '#2f7fd6', hor: '#f0f9fc', low: '#5f9fcb', sun: [.36, .16, '#ffffff'], cloud: ['#ffffff', '#a9c7e0'], neb: ['#fff', '#fff', '#ffffff'], road: ['#3465b8', '#2a56a2'], side: '#16306a', edge: '#ffffff', block: '#e0405a', bedge: '#ffe0e5', map: ['#bcdcee', '#ff6f85'], con: '#1d3f7c', con2: '#12284f', acc: '#ff8493' },
  { day: 1, top: '#5b7fae', hor: '#ffe9a6', low: '#8f8a6a', sun: [.6, .24, '#fff6d6'], cloud: ['#fff5d8', '#b7a487'], neb: ['#fff', '#fff', '#fff3cf'], road: ['#59636d', '#4a535c'], side: '#2c3238', edge: '#ffd83d', block: '#f0c02e', bedge: '#ffffff', map: ['#c9d0d6', '#ffd83d'], con: '#3b444c', con2: '#20262b', acc: '#ffd83d' }
];
const SCENES = { night: NIGHT, day: DAY };
let THEMES = NIGHT;
const TILE = { s: ['#35c26b', 'Boost'], b: ['#8b5fbf', 'Drag'], f: ['#2f9be0', 'Refill'], x: ['#e01f1f', 'Burns'], i: ['#dff4ff', 'Slick, no steering'] };
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
const shade = (c, k) => (k > 1 ? mix(c, '#ffffff', k - 1) : new THREE.Color(c).multiplyScalar(k));

// Smooth value noise, for the nebulae
function noise(seed) {
  const G = new Float32Array(4096); let q = seed; for (let i = 0; i < 4096; i++) { q = (q * 16807) % 2147483647; G[i] = q / 2147483647; }
  const at = (x, y) => G[((x & 63) + (y & 63) * 64)];
  const one = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); const a = at(i, j), b = at(i, j + 1); return (a + (at(i + 1, j) - a) * u) * (1 - v) + (b + (at(i + 1, j + 1) - b) * u) * v; };
  return (x, y) => one(x, y) * .5 + one(x * 2.1 + 9, y * 2.1) * .26 + one(x * 4.3, y * 4.3 + 5) * .15 + one(x * 8.7 + 3, y * 8.7) * .09;
}
// Daytime: clear air, a sun, and (after the planets) clouds above and a cloud deck below
function daylight(g, T, W, H, n, glow) {
  const hy = H * .42, U = Math.min(W, H * 1.5), [sx, sy, sc] = T.sun, x = sx * W, y = sy * H, q = g.createLinearGradient(0, 0, 0, H), hex = c => '#' + c.getHexString();
  q.addColorStop(0, T.top); q.addColorStop(.2, hex(mix(T.top, T.hor, .38))); q.addColorStop(.42, T.hor); q.addColorStop(.52, hex(mix(T.hor, T.low, .45))); q.addColorStop(1, T.low); g.fillStyle = q; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'screen'; glow(x, y, U * .6, sc, .5); glow(x, y, U * .13, sc, .9); g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#fffdf4'; g.beginPath(); g.arc(x, y, U * .034, 0, 7); g.fill();
  if (T === DAY[3]) { const X = x + U * .15, Y = y + U * .045; g.globalCompositeOperation = 'screen'; glow(X, Y, U * .1, '#ffb45a', .8); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#ffe2ae'; g.beginPath(); g.arc(X, Y, U * .017, 0, 7); g.fill(); } // Umbra has two suns
}
function clouds(g, T, W, H, n) {
  const lw = 460, lh = Math.max(80, Math.round(lw * H / W)), asp = W / H, c = document.createElement('canvas'); c.width = lw; c.height = lh; const q = c.getContext('2d'), im = q.createImageData(lw, lh), rgb = k => { const o = new THREE.Color(k); return [o.r * 255, o.g * 255, o.b * 255]; }, L = rgb(T.cloud[0]), S = rgb(T.cloud[1]), Z = rgb(T.hor), step = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) {
    const v = j / lh, below = v > .42, dist = Math.abs(v - .42), s = 1 / (dist + .07), x = (i / lw - .5) * asp * s * (below ? 2.3 : 1.9) + 30, y = s * (below ? 1.05 : 1.15) + (below ? 11 : 37);   // flat layers in perspective
    const d = n(x, y), cover = below ? step(.4, .62, d) : step(.54, .74, d) * step(0, .09, dist), haze = Math.exp(-dist / (below ? .09 : .05));
    if (cover < .004 && !below) continue;
    const lit = Math.max(0, Math.min(1, .62 + (d - n(x - .16, y + .2)) * 3.4)), p = (j * lw + i) * 4;
    for (let h = 0; h < 3; h++) { const k = S[h] + (L[h] - S[h]) * lit; im.data[p + h] = k + (Z[h] - k) * haze; }
    im.data[p + 3] = 255 * Math.min(1, cover * (below ? .93 : .9) + (below ? haze * .6 : 0));
  }
  q.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, W, H);
}
// The sky, painted once per world, scene and size. By night it is deep space, painted once per world and size: nebula, star field, then one landmark
function paintSky(cv, w) {
  const T = THEMES[w], W = cv.clientWidth, H = cv.clientHeight, key = [w, W, H, T.day].join();
  if (!W || !H || cv.dataset.key === key) return;
  cv.dataset.key = key; cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), hy = H * .42, U = Math.min(W, H * 1.5), n = noise(11 + w * 7), hex = c => { const k = new THREE.Color(c); return [k.r * 255, k.g * 255, k.b * 255]; };
  let seed = 77 + w; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const asp = W / H, glow = (x, y, r, c, a = 1) => { const q = g.createRadialGradient(x, y, 0, x, y, r), [R, G, L] = hex(c).map(Math.round); q.addColorStop(0, `rgba(${R},${G},${L},${a})`); q.addColorStop(.35, `rgba(${R},${G},${L},${a * .28})`); q.addColorStop(1, `rgba(${R},${G},${L},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  if (T.day) daylight(g, T, W, H, n, glow); else {
  // the galactic band: centre line, tilt, thickness
  const [bx, by, tilt, thick] = [[.62, .3, -.42, .3], [.35, .34, .34, .34], [.5, .4, -.3, .26], [.55, .4, .2, .22]][w], ca = Math.cos(tilt), sa = Math.sin(tilt);
  const band = (u, v) => { const x = (u - bx) * asp, y = v - by; return [x * ca + y * sa, -x * sa + y * ca]; };
  const lw = 300, lh = Math.max(60, Math.round(lw / asp)), lo = document.createElement('canvas'); lo.width = lw; lo.height = lh;
  const lg = lo.getContext('2d'), im = lg.createImageData(lw, lh), [A, B, C] = T.neb.map(hex), D = hex(T.low), E = hex(T.hor);
  for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) {
    const [a, b] = band(i / lw, j / lh), wob = n(a * 1.6 + 3, b * 1.6 + 7) - .5, d = (b + wob * .34) / thick, core = Math.exp(-d * d), cloud = n(a * 3 + 20, b * 3 + 11), far = n(a * 1.3 + 40, b * 1.3);
    const lane = Math.max(0, 1 - Math.abs(b + wob * .5) / .055) * Math.min(1, cloud * 1.7);                    // dark dust down the middle
    const k = Math.max(0, core * (cloud * 1.9 - .35)) * (1 - lane * .75), o = Math.max(0, far * 1.7 - .72) * .75, hot = Math.max(0, k - .42) * 1.5 * Math.exp(-a * a * 1.3), p = (j * lw + i) * 4, hz = Math.exp(-(((j / lh - .42) / .2) ** 2)) * .8;
    for (let c = 0; c < 3; c++) im.data[p + c] = D[c] + (E[c] - D[c]) * hz + A[c] * (o + k * .55) + B[c] * k * .8 + C[c] * hot;
    im.data[p + 3] = 255;
  }
  lg.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(lo, 0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  const TINT = ['#ffffff', '#ffffff', '#cfe2ff', '#ffe6c4', '#ffd0b8', T.edge], count = Math.min(2600, W * H / 260);
  for (let i = 0; i < count; i++) {                                                                              // two thirds of the stars crowd the band
    let u = rnd(), v = rnd(); if (i % 3) { const a = (rnd() - .5) * asp * 1.5, b = (rnd() + rnd() + rnd() - 1.5) * thick * .8; u = bx + (a * ca - b * sa) / asp; v = by + a * sa + b * ca; }
    g.globalAlpha = .25 + rnd() * .7; g.fillStyle = TINT[Math.floor(rnd() * 6)]; const r = rnd() < .06 ? 1.7 : rnd() < .3 ? 1.2 : .8; g.fillRect(u * W, v * H, r, r);
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 16; i++) {                                                                                 // bright stars with a halo and spikes
    const x = rnd() * W, y = rnd() * H * (i < 11 ? .42 : 1), r = U * (.012 + rnd() * .022), c = TINT[i % 6]; glow(x, y, r, c, .75); glow(x, y, r * .3, '#ffffff', 1);
    for (const [dx, dy] of [[1, 0], [0, 1]]) { const L = r * 1.5, q = g.createLinearGradient(x - dx * L, y - dy * L, x + dx * L, y + dy * L); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.5, 'rgba(255,255,255,.85)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - dx * L - dy * .6, y - dy * L - dx * .6, dx * 2 * L + dy * 1.2, dy * 2 * L + dx * 1.2); }
  }
  g.globalCompositeOperation = 'source-over';
  }
  // a lit globe: banded colour, round shading, and a rim of atmosphere on the sunlit side
  const planet = (x, y, r, cols, rim, tl = -.2) => {
    if (!T.day) { g.globalCompositeOperation = 'lighter'; glow(x - r * .12, y - r * .1, r * 1.5, rim, .55); g.globalCompositeOperation = 'source-over'; }
    const s = Math.max(8, Math.round(r * 2)), c = document.createElement('canvas'); c.width = c.height = s; const q = c.getContext('2d'), d = q.createImageData(s, s), P = cols.map(hex), R = hex(rim);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const X = (i + .5) / s * 2 - 1, Y = (j + .5) / s * 2 - 1, m = X * X + Y * Y; if (m > 1) continue; const Z = Math.sqrt(1 - m), lat = Y * Math.cos(tl) - X * Math.sin(tl), lon = X * Math.cos(tl) + Y * Math.sin(tl);
      const f = (n(lon * 1.6 / (Z + .7) + 5, lat * 7) * .55 + (Math.sin(lat * 13) * .5 + .5) * .45) * (P.length - 1.01), k = Math.floor(f), lit = Math.max(.03, Math.min(1, (-X * .62 - Y * .5 + Z * .6) * 1.15)), at = (1 - Z) ** 2.4 * Math.max(0, lit) * 1.5, p = (j * s + i) * 4;
      for (let h = 0; h < 3; h++) d.data[p + h] = (P[k][h] + (P[k + 1][h] - P[k][h]) * (f - k)) * lit + R[h] * at;
      d.data[p + 3] = 255 * Math.min(1, (1 - Math.sqrt(m)) * r);
    }
    q.putImageData(d, 0, 0); if (T.day) { g.globalCompositeOperation = 'screen'; g.globalAlpha = .62; } g.drawImage(c, x - r, y - r, 2 * r, 2 * r); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  };
  // where the big bodies are, so that twinkling stars stay behind them: [x, y, radius] as shares of the height
  const big = [[.76, .58, .17], [.3, .52, .115], [.22, .46, .05], [.6, .52, .085]][w], small = [[.24, .36, .035], [.82, .34, .04], [0, 0, 0], [0, 0, 0]][w];
  cv.holes = [big, small].map(([a, b, r]) => new THREE.Vector3(a * asp, b * .42, r * U / H));
  const ring = (x, y, r, from, to) => { for (let i = 0; i < 9; i++) { g.strokeStyle = ['#ffd9a0', '#e79a5a', '#b9603c'][i % 3]; g.globalAlpha = [.75, .5, .85, .3, .7, .6, .2, .5, .35][i] * (T.day ? .55 : 1); g.lineWidth = r * .055; const k = 1.35 + i * .075; g.beginPath(); g.ellipse(x, y, r * k, r * k * .24, -.3, from, to); g.stroke(); } g.globalAlpha = 1; };
  if (w === 0) { planet(W * .76, hy * .58, U * .17, ['#1c4f7d', '#ffb08a', '#2aa79c', '#ffe3bd', '#e0705a'], '#5fffe6'); planet(W * .24, hy * .36, U * .035, ['#8c93a8', '#e3dfe8', '#6d7288'], '#cfe2ff'); }
  if (w === 1) { const x = W * .3, y = hy * .52, r = U * .115; ring(x, y, r, Math.PI, Math.PI * 2); planet(x, y, r, ['#7a1f2a', '#ff9d4d', '#c23a2a', '#ffd08a', '#a32a2c'], '#ffb648', -.3); ring(x, y, r, 0, Math.PI); planet(W * .82, hy * .34, U * .04, ['#1d5f66', '#7df0e0', '#1a4650'], '#4dfff0'); }
  if (w === 2 && T.day) { planet(W * .72, hy * .62, U * .2, ['#7fb0d8', '#ffffff', '#b9d8ee', '#ffffff'], '#ffffff'); planet(W * .2, hy * .4, U * .04, ['#ff8fb8', '#ffc2d4', '#e0708f'], '#ffd7e2'); }
  if (w === 3 && T.day) planet(W * .24, hy * .42, U * .1, ['#c9c2b0', '#fff6de', '#a8a292', '#efe6cf'], '#ffffff');
  if (w === 2 && !T.day) {                                                                                                  // a tilted spiral galaxy
    const x = W * .66, y = hy * .5, r = U * .25; g.save(); g.translate(x, y); g.rotate(-.38); g.scale(1, .42); g.globalCompositeOperation = 'lighter'; glow(0, 0, r * 1.1, '#3f6fe0', .5);
    for (let i = 0; i < 5200; i++) { const t = rnd() ** .7, arm = Math.floor(rnd() * 2) * Math.PI, a = arm + t * 7.4 + (rnd() + rnd() - 1) * (.5 - t * .15), q = r * (.06 + t * .95); g.globalAlpha = (1 - t * .75) * (.25 + rnd() * .6); g.fillStyle = t < .25 ? '#fff0d0' : rnd() < .1 ? '#ff8fc0' : rnd() < .5 ? '#a9ccff' : '#ffffff'; const z = rnd() < .05 ? 2.4 : 1.3; g.fillRect(Math.cos(a) * q, Math.sin(a) * q, z, z * 1.6); }
    g.globalAlpha = 1; glow(0, 0, r * .42, '#ffe9c0', .95); glow(0, 0, r * .16, '#ffffff', 1); g.restore(); g.globalCompositeOperation = 'source-over'; planet(W * .22, hy * .46, U * .05, ['#7a2450', '#ff8fb8', '#51204a', '#ffc2d4'], '#ff6fae');
  }
  if (w === 3 && !T.day) {                                                                                                  // a black hole and its bent disc of hot gas
    const x = W * .6, y = hy * .52, r = U * .085; g.globalCompositeOperation = 'lighter'; glow(x, y, r * 4.6, '#ff9a2e', .5);
    const disc = (a, b) => { for (let i = 0; i < 90; i++) { const k = 1.4 + i * .025; g.strokeStyle = '#' + (i < 30 ? mix('#fff3d0', '#ffc04d', i / 30) : mix('#ffc04d', '#c94a14', (i - 30) / 60)).getHexString(); g.globalAlpha = (1 - i / 90) ** 1.3 * .17; g.lineWidth = r * .1; g.beginPath(); g.ellipse(x, y, r * k, r * k * .17, -.12, a, b); g.stroke(); } g.globalAlpha = 1; };
    for (let i = 0; i < 40; i++) { g.strokeStyle = i < 10 ? '#fff6dc' : '#ffab3d'; g.globalAlpha = .26 * (1 - i / 40) ** 2; g.lineWidth = r * .07; g.beginPath(); g.arc(x, y, r * (1.08 + i * .014), 0, 7); g.stroke(); } g.globalAlpha = 1;
    disc(Math.PI, Math.PI * 2); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.beginPath(); g.arc(x, y, r * 1.06, 0, 7); g.fill(); g.globalCompositeOperation = 'lighter'; disc(0, Math.PI); g.globalCompositeOperation = 'source-over';
  }
  if (T.day) clouds(g, T, W, H, n);
}

// Neon. Light is drawn as strips that fade to black and are added on top, so it needs no blur pass.
// Alpha is left alone, because the 3D canvas is see-through and the sky is behind it.
const ADD = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const CLOCK = { value: 0 };
const neonMaterial = day => new THREE.ShaderMaterial({ ...(day ? { transparent: true, depthWrite: false, side: THREE.DoubleSide } : ADD), uniforms: { t: CLOCK, day: { value: day ? 1 : 0 } },
  vertexShader: 'attribute vec3 color; varying vec3 c; varying float z; varying float d; void main(){ c = color; z = position.z; vec4 p = modelViewMatrix * vec4(position, 1.); d = -p.z; gl_Position = projectionMatrix * p; }',
  // a pulse of light runs away down the road every couple of seconds
  fragmentShader: 'uniform float t, day; varying vec3 c; varying float z; varying float d; void main(){ float q = fract(-z * .016 - t * .55); float pulse = smoothstep(.86, .99, q) * (1. - smoothstep(.99, 1., q)); float far = smoothstep(135., 55., d); gl_FragColor = day > .5 ? vec4(mix(c, vec3(1.), pulse * .75), far) : vec4(c * (.85 + pulse * 1.5) * far, 1.); }' });
function buildNeon(road) {
  const T = THEMES[road.w], pos = [], col = [], R = road.rows, Z = new THREE.Color(0);
  const at = (r, c) => (r < 0 || r >= R.length || c < 0 || c >= LANES ? '-' : R[r][c]), high = c => (c === '-' ? -1 : topOf(c));
  const quad = (a, b, c, d, k1, k2) => { if (T.day && k2 === Z) return; for (const [p, k] of [[a, k1], [b, k1], [c, k2], [a, k1], [c, k2], [d, k2]]) { pos.push(...p); col.push(k.r, k.g, k.b); } };
  const plus = (a, o, s) => [a[0] + o[0] * s, a[1] + o[1] * s, a[2] + o[2] * s];
  // a bright line from a to b, with light spilling off it in each of the given directions
  const wide = T.day ? .055 : .035, line = (a, b, k, dirs, spill = .34) => dirs.forEach(o => { quad(a, b, plus(b, o, wide), plus(a, o, wide), k.core, k.core); quad(a, b, plus(b, o, spill), plus(a, o, spill), k.soft, Z); });
  const ink = c => ({ core: shade(c, 1), soft: shade(c, .5) }), E = ink(T.edge), B = ink(T.bedge), seam = shade(T.edge, .13);
  R.forEach((row, r) => [...row].forEach((c, l) => {
    if (c === '-') return;
    const x0 = l - 3.5, x1 = x0 + 1, z0 = -r * TL, z1 = z0 - TL, h = topOf(c), y = h + .025, k = h ? B : E, up = [0, 1, 0], dn = [0, -1, 0];
    const edge = (n, a, b, inn, out) => { if (high(n) < h) line(a, b, k, h ? [inn, dn] : [inn, out]); };
    edge(at(r, l - 1), [x0, y, z0], [x0, y, z1], [1, 0, 0], [-1, 0, 0]); edge(at(r, l + 1), [x1, y, z0], [x1, y, z1], [-1, 0, 0], [1, 0, 0]);
    edge(at(r - 1, l), [x0, y, z0 + .01], [x1, y, z0 + .01], [0, 0, -1], dn); edge(at(r + 1, l), [x0, y, z1], [x1, y, z1], [0, 0, 1], [0, 0, -1]);
    if (!T.day && !h && at(r, l + 1) !== '-' && !topOf(at(r, l + 1))) quad([x1 - .014, .022, z0], [x1 - .014, .022, z1], [x1 + .014, .022, z1], [x1 + .014, .022, z0], seam, seam);
    const pv = at(r - 1, l);
    if (h && high(pv) < h) for (const [n, x, s] of [[at(r, l - 1), x0, 1], [at(r, l + 1), x1, -1]]) if (high(n) < h) line([x, 0, z0 + .01], [x, h, z0 + .01], B, [[s, 0, 0]], .22);
    if (isTunnel(c) && !isTunnel(pv)) for (let i = 0; i < 12; i++) {                                           // tunnel mouths are outlined
      const P = (j, s) => { const a = Math.PI * j / 12; return [x0 + .5 - ARCH_W * s * Math.cos(a), ARCH_H * Math.sin(a) ** .8 * s, z0 + .015]; }; quad(P(i, 1), P(i + 1, 1), P(i + 1, .93), P(i, .93), E.core, E.core); quad(P(i, .95), P(i + 1, .95), P(i + 1, .62), P(i, .62), E.soft, Z);
    }
    if (TILE[c] && !T.day) { const q = shade(TILE[c][0], .3); quad([x0, .021, z0], [x1, .021, z0], [x1, .021, z1], [x0, .021, z1], q, q); }
  }));
  // light hoops to fly through, and the finish gate
  const hoop = (z, rad, k) => { for (let i = 0; i < 48; i++) { const P = (j, s) => { const a = j / 48 * Math.PI * 2; return [Math.cos(a) * (rad + s), Math.sin(a) * (rad + s) + .4, z]; }; quad(P(i, -wide), P(i + 1, -wide), P(i + 1, wide), P(i, wide), k.core, k.core); quad(P(i, 0), P(i + 1, 0), P(i + 1, .5), P(i, .5), k.soft, Z); quad(P(i, 0), P(i + 1, 0), P(i + 1, -.5), P(i, -.5), k.soft, Z); } };
  for (let r = 24; r < R.length - 8; r += 32) hoop(-r * TL, 6.6, r % 64 === 24 ? E : B);
  const gz = -(R.length * TL - 4) + .03, A = ink(T.acc); for (const s of [-1, 1]) line([s * 2, 0, gz], [s * 2, 3.4, gz], A, [[1, 0, 0], [-1, 0, 0]], .6); line([-2, 3.4, gz], [2, 3.4, gz], A, [[0, 1, 0], [0, -1, 0]], .6);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Mesh(g, neonMaterial(T.day));
}
// a soft round light, lying flat or facing the camera
function flare(r, color, flat) {
  const g = new THREE.CircleGeometry(r, 28), n = g.attributes.position.count, c = new Float32Array(n * 3).fill(0); c.fill(1, 0, 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (flat) g.rotateX(-Math.PI / 2);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...ADD, vertexColors: true, color, fog: false }));
}
// stars that twinkle, placed on the screen behind everything
function buildTwinkle() {
  const N = 170, p = new Float32Array(N * 3), q = new Float32Array(N * 3), c = new Float32Array(N * 3), g = new THREE.BufferGeometry();
  for (let i = 0; i < N; i++) { p.set([Math.random() * 2.3 - 1.15, 1 - Math.random() * (i % 3 ? 1.1 : 2), 0], i * 3); q.set([Math.random() * 6.3, .6 + Math.random() * 2.6, 2 + Math.random() ** 4 * 13], i * 3); new THREE.Color(['#ffffff', '#bcd8ff', '#ffe2b8', '#ffc3d6', '#c4fff4'][i % 5]).toArray(c, i * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('q', new THREE.BufferAttribute(q, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ ...ADD, uniforms: { t: CLOCK, sway: { value: 0 }, dpr: { value: 1 }, asp: { value: 1 }, holes: { value: [new THREE.Vector3(), new THREE.Vector3()] } },
    vertexShader: 'attribute vec3 q; attribute vec3 color; uniform float t, sway, dpr, asp; uniform vec3 holes[2]; varying vec3 c; void main(){ float a = .35 + .65 * pow(.5 + .5 * sin(t * q.y + q.x), 2.); c = color * a; gl_Position = vec4(position.x - sway * (.4 + q.z * .05), position.y, .99999, 1.); vec2 s = vec2((gl_Position.x * .5 + .5) * asp, .5 - gl_Position.y * .5); float hid = step(distance(s, holes[0].xy), holes[0].z * 1.12 + .02) + step(distance(s, holes[1].xy), holes[1].z * 1.12 + .02); gl_PointSize = hid > 0. ? 0. : q.z * dpr * (1.4 + a); if (hid > 0.) gl_Position.z = 2.; }',
    fragmentShader: 'varying vec3 c; void main(){ vec2 u = gl_PointCoord * 2. - 1.; float d = length(u); float core = exp(-d * d * 22.) * 1.2; float ray = max(0., 1. - d) * (exp(-abs(u.x) * 26.) + exp(-abs(u.y) * 26.)) * .55; gl_FragColor = vec4(c * (core + ray + exp(-d * d * 6.) * .2 * (1. - d)) * step(d, 1.), 1.); }' }));
  m.frustumCulled = false; return m;
}

// One vertex-coloured mesh for the whole road. Light is baked per face: top, front, side.
function buildRoad(road) {
  const T = THEMES[road.w], solidPos = [], solidCol = [], tunPos = [], tunCol = [], R = road.rows;
  let pos = solidPos, col = solidCol; // tunnel rows go in their own mesh so the roof can fade while you are inside
  const tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(k.r, k.g, k.b); };
  const quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
  const at = (r, c) => (r < 0 || r >= R.length || c < 0 || c >= LANES ? '-' : R[r][c]);
  const C = { road: T.road.map(c => shade(c, 1)), side: shade(T.side, 1), front: shade(T.side, 1.18), bt: shade(T.block, 1.22), bt2: shade(T.block, 1.1), bf: shade(T.block, 1), bs: shade(T.block, .72), inn: shade(T.block, .42), inn2: shade(T.block, .55) };
  const mark = shade('#ffffff', 1), dark = shade('#14181a', 1);
  R.forEach((row, r) => [...row].forEach((c, l) => {
    if (c === '-') return;
    pos = solidPos; col = solidCol;
    const x0 = l - 3.5, x1 = x0 + 1, z0 = -r * TL, z1 = z0 - TL, y = 0, b = -0.3, h = topOf(c), tun = isTunnel(c);
    const kind = TILE[c], base = kind ? shade(kind[0], (r + l) % 2 ? 1 : 1.08) : C.road[((r >> 1) + l) % 2];
    if (h === 0 || /[nN]/.test(row)) quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], base);
    if (at(r - 1, l) === '-') quad([x0, b, z0], [x1, b, z0], [x1, y, z0], [x0, y, z0], C.front);
    if (at(r, l - 1) === '-') quad([x0, b, z0], [x0, y, z0], [x0, y, z1], [x0, b, z1], C.side);
    if (at(r, l + 1) === '-') quad([x1, b, z0], [x1, y, z0], [x1, y, z1], [x1, b, z1], C.side);
    const e = 0.02, zc = z0 - TL / 2, xc = x0 + .5;
    if (c === 's') for (const o of [.45, -.25]) { quad([xc - .3, e, zc + o], [xc, e, zc + o - .4], [xc, e, zc + o - .15], [xc - .3, e, zc + o + .25], mark); quad([xc + .3, e, zc + o], [xc, e, zc + o - .4], [xc, e, zc + o - .15], [xc + .3, e, zc + o + .25], mark); }
    if (c === 'b') for (const o of [.5, 0, -.5]) quad([xc - .34, e, zc + o], [xc + .34, e, zc + o], [xc + .34, e, zc + o - .2], [xc - .34, e, zc + o - .2], mark);
    if (c === 'f') { quad([xc - .3, e, zc + .14], [xc + .3, e, zc + .14], [xc + .3, e, zc - .14], [xc - .3, e, zc - .14], mark); quad([xc - .09, e, zc + .6], [xc + .09, e, zc + .6], [xc + .09, e, zc - .6], [xc - .09, e, zc - .6], mark); }
    if (c === 'x') for (const s of [1, -1]) quad([xc - .32 * s, e, zc + .7], [xc - .14 * s, e, zc + .7], [xc + .32 * s, e, zc - .7], [xc + .14 * s, e, zc - .7], dark);
    if (c === 'i') for (const o of [-.25, .05, .3]) quad([xc + o, e, zc + .5 - o], [xc + o + .06, e, zc + .5 - o], [xc + o + .06, e, zc - .4 - o], [xc + o, e, zc - .4 - o], shade('#5fa8cf', 1));
    if (!h) return;
    if (/[nN]/.test(row)) { pos = tunPos; col = tunCol; }
    quad([x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1], (r + l) % 2 ? C.bt : C.bt2);
    if (topOf(at(r, l - 1)) < h || at(r, l - 1) === '-') quad([x0, 0, z0], [x0, h, z0], [x0, h, z1], [x0, 0, z1], C.bs);
    if (topOf(at(r, l + 1)) < h || at(r, l + 1) === '-') quad([x1, 0, z0], [x1, h, z0], [x1, h, z1], [x1, 0, z1], C.bs);
    const prev = at(r - 1, l);
    if (!tun) { if (topOf(prev) < h || isTunnel(prev)) quad([x0, 0, z0], [x1, 0, z0], [x1, h, z0], [x0, h, z0], C.bf); return; }
    const arch = Array.from({ length: 11 }, (_, i) => { const a = Math.PI * i / 10; return [xc - ARCH_W * Math.cos(a), ARCH_H * Math.sin(a) ** .8]; });
    for (let i = 0; i < 10; i++) {
      const [ax, ay] = arch[i], [bx, by] = arch[i + 1];
      quad([ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1], i % 2 ? C.inn : C.inn2);
      if (prev !== c) quad([ax, ay, z0], [bx, by, z0], [bx, h, z0], [ax, h, z0], C.bf);
    }
    if (prev !== c) { quad([x0, 0, z0], [xc - ARCH_W, 0, z0], [xc - ARCH_W, h, z0], [x0, h, z0], C.bf); quad([xc + ARCH_W, 0, z0], [x1, 0, z0], [x1, h, z0], [xc + ARCH_W, h, z0], C.bf); }
  }));
  // finish gate
  pos = solidPos; col = solidCol;
  const gz = -(R.length * TL - 4), A = shade(T.acc, 1), A2 = shade(T.acc, .7);
  for (const s of [-1, 1]) { quad([s * 1.6, -.3, gz], [s * 2, -.3, gz], [s * 2, 3.2, gz], [s * 1.6, 3.2, gz], A); quad([s * 1.6, -.3, gz], [s * 1.6, -.3, gz - .5], [s * 1.6, 3.2, gz - .5], [s * 1.6, 3.2, gz], A2); }
  quad([-2, 2.7, gz], [2, 2.7, gz], [2, 3.4, gz], [-2, 3.4, gz], A);
  for (let i = 0; i < 8; i++) quad([-2 + i * .5, i % 2 ? 2.7 : 3.05, gz + .02], [-1.5 + i * .5, i % 2 ? 2.7 : 3.05, gz + .02], [-1.5 + i * .5, i % 2 ? 3.05 : 3.4, gz + .02], [-2 + i * .5, i % 2 ? 3.05 : 3.4, gz + .02], mark);
  return [mesh(solidPos, solidCol), mesh(tunPos, tunCol), buildNeon(road)];
}
function mesh(pos, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}

function buildShip() {
  const pos = [], col = [];
  const t = (a, b, c, k) => { const q = new THREE.Color(k); for (const p of [a, b, c]) { pos.push(...p); col.push(q.r, q.g, q.b); } };
  const both = (a, b, c, l, d) => { t(a, b, c, l); const m = p => [-p[0], p[1], p[2]]; t(m(a), m(b), m(c), d); };
  const nose = [0, .1, -.7], roof = [0, .33, .05], tail = [0, .3, .42], hip = [-.24, .16, .42], root = [-.2, .12, -.18], tip = [-.52, .05, .5], back = [-.24, .04, .5], belly = [0, .02, .46];
  both(nose, root, roof, '#ffffff', '#c9d0d4'); both(root, hip, roof, '#e9edee', '#aeb7bd'); both(roof, hip, tail, '#f5f7f7', '#bcc4c9');
  both(root, tip, hip, '#e2453b', '#b52f2b'); both(root, back, tip, '#a32a28', '#8a2020'); both(nose, belly, root, '#77828a', '#5d676e'); both(root, belly, back, '#77828a', '#5d676e');
  both(tail, hip, belly, '#39434a', '#2c353b'); both(hip, back, belly, '#39434a', '#2c353b'); both(hip, tip, back, '#6d1a1a', '#5a1515');
  both([0, .225, -.35], [-.075, .23, -.12], [0, .345, .02], '#1f3f52', '#4f93b0');                              // canopy
  both([-.36, .1, .2], [-.42, .36, .52], [-.38, .08, .5], '#ffffff', '#c9d0d4');                                // fins
  const g = new THREE.Group(), body = mesh(pos, col); g.add(body);
  const flames = [];
  for (const s of [-1, 1]) {
    const n = new THREE.Mesh(new THREE.CylinderGeometry(.085, .1, .16, 12), new THREE.MeshBasicMaterial({ color: '#20282d' })); n.rotation.x = Math.PI / 2; n.position.set(s * .13, .13, .48); g.add(n);
    const f = new THREE.Mesh(new THREE.ConeGeometry(.075, 1, 10).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: '#ffb13d', fog: false })); f.rotation.x = Math.PI / 2; f.position.set(s * .13, .13, .55); g.add(f);
    const i = new THREE.Mesh(new THREE.ConeGeometry(.045, .6, 10).translate(0, .3, 0), new THREE.MeshBasicMaterial({ color: '#fffbe6', fog: false })); i.position.y = -.01; f.add(i); flames.push(f);
  }
  g.userData.flames = flames; g.scale.setScalar(.95);
  return g;
}

// Top-down strip of a road, start at the left
function drawMap(cv, road, T) {
  const d = Math.min(2, devicePixelRatio || 1), W = (cv.width = Math.max(1, cv.clientWidth * d)), H = (cv.height = Math.max(1, cv.clientHeight * d)), g = cv.getContext('2d');
  const w = W / road.rows.length, h = H / LANES, [flat, tall] = T.map || [T.edge, T.bedge];
  road.rows.forEach((row, r) => [...row].forEach((c, l) => { if (c === '-') return; g.fillStyle = TILE[c] ? TILE[c][0] : topOf(c) ? tall : flat; const x = Math.floor(r * w), y = Math.floor(l * h); g.fillRect(x, y, Math.ceil((r + 1) * w) - x, Math.ceil((l + 1) * h) - y); }));
}
