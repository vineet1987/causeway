{
  const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const touch = matchMedia('(pointer:coarse)').matches;
  const store = { get() { try { return JSON.parse(localStorage.getItem('causeway.best')) || {}; } catch { return {}; } }, set(b) { try { localStorage.setItem('causeway.best', JSON.stringify(b)); } catch {} } };
  let best = store.get(), mode = 'menu', cur = 0, road = ROADS[0], run = newRun(road), acc = 0, last = 0, shake = 0, demoN = 0, endT = 0, flight = {}, script = '', look = 0;
  const keys = { left: 0, right: 0, up: 0, down: 0, jump: 0 };

  // --- scene
  const gl = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: true });
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 1, .1, 150);
  let sceneId = 'night'; try { if (localStorage.getItem('causeway.scene') === 'day') sceneId = 'day'; } catch {}
  THEMES = SCENES[sceneId];
  let pickId = 'rocket'; try { const p = localStorage.getItem('causeway.shuttle'); if (Object.hasOwn(VEHICLES, p)) pickId = p; } catch {}
  let ride = VEHICLES[pickId], ship = ride.build(); const shadow = new THREE.Mesh(new THREE.CircleGeometry(.34, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: .6, depthWrite: false }));
  // a pool of light under the shuttle, which also shows where it will land
  const pool = flare(1, '#ffffff', true), stars = buildTwinkle(); scene.add(ship, shadow, pool, stars);
  // each engine gets a halo
  const dress = s => { s.userData.halos = s.userData.flames.map(f => { const h = flare(.34, f.material.color, false); h.position.copy(f.position); h.position.z += .1; h.material.depthTest = false; s.add(h); return h; }); return s; };
  dress(ship);
  let roadMeshes = [], roof = 1;
  const dust = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ ...ADD, vertexColors: true, fog: false }));
  const DUST = Array.from({ length: 150 }, () => [(Math.random() - .5) * 46, Math.random() * 14 - 6, Math.random() * 90]).filter(p => Math.abs(p[0]) > 5);
  dust.geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(DUST.length * 6), 3)); dust.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(DUST.length * 6), 3)); dust.frustumCulled = false; scene.add(dust);
  // the selected rows, marked in the 3D view while editing
  const glow = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(7.1, 1.9, 1).translate(0, .95, -.5)), new THREE.LineBasicMaterial({ color: '#ffffff' })); glow.visible = false; scene.add(glow);
  let sel = [0, 0];
  const bits = Array.from({ length: 26 }, (_, i) => { const m = new THREE.Mesh(new THREE.TetrahedronGeometry(.07 + .1 * Math.random()), new THREE.MeshBasicMaterial({ color: ['#ffffff', '#e2453b', '#ffb13d', '#39434a'][i % 4] })); m.visible = false; m.v = new THREE.Vector3(); scene.add(m); return m; });

  // --- day or night. A choice for the player, not part of a road
  function setScene(id) {
    sceneId = id; THEMES = SCENES[id]; try { localStorage.setItem('causeway.scene', id); } catch {}
    lit(); if (mode === 'menu') { cards(); mine(); } paint();
  }
  const lit = () => { for (const k in SCENES) $('scene-' + k).setAttribute('aria-pressed', k === sceneId); };
  for (const k in SCENES) $('scene-' + k).onclick = () => setScene(k);
  lit();

  // --- choosing a shuttle
  function choose(id) {
    const seen = ship.visible; scene.remove(ship); ship.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    pickId = id; ride = VEHICLES[id]; ship = dress(ride.build()); ship.visible = seen; scene.add(ship); if (ac) eng.type = eng2.type = ride.hum[0];
    try { localStorage.setItem('causeway.shuttle', id); } catch {}
    for (const k in VEHICLES) $('ride-' + k).setAttribute('aria-pressed', k === id);
  }
  // each button's picture is the real model, rendered once
  function garage() {
    $('rides').innerHTML = Object.entries(VEHICLES).map(([k, v]) => `<button id="ride-${k}" aria-pressed="${k === pickId}"><canvas width="240" height="150"></canvas>${v.name.replace('Autor', 'Auto&shy;r')}</button>`).join('');
    const sc = new THREE.Scene(), c = new THREE.PerspectiveCamera(21, 1.6, .1, 20); c.position.set(-2.1, 1.35, -2.6); c.lookAt(0, .27, 0); gl.setPixelRatio(1); gl.setSize(240, 150, false);
    for (const k in VEHICLES) {
      const m = VEHICLES[k].build(); m.userData.flames.forEach(f => f.scale.set(1, .3, 1)); sc.add(m); gl.render(sc, c); $('ride-' + k).firstChild.getContext('2d').drawImage(gl.domElement, 0, 0, 240, 150);
      sc.remove(m); m.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); $('ride-' + k).onclick = () => choose(k);
    }
    resize();
  }

  function resize() {
    const W = $('stage').clientWidth, H = $('stage').clientHeight; if (!W || !H) return;
    gl.setPixelRatio(Math.min(2, devicePixelRatio || 1)); gl.setSize(W, H, false); stars.material.uniforms.dpr.value = Math.min(2, devicePixelRatio || 1);
    const wide = W > 640, off = mode === 'menu' && wide ? Math.min(440, W) : 0, a = (W - off) / H;
    cam.aspect = W / H;
    // keep all seven lanes in view on narrow screens
    cam.fov = Math.min(88, Math.max(52, 2 * Math.atan(Math.tan(33 * Math.PI / 180) / a) * 180 / Math.PI));
    $('stage').classList.toggle('slim', W < 640); if (off) cam.setViewOffset(W, H, -off / 2, 0, W, H); else cam.clearViewOffset();
    cam.updateProjectionMatrix(); paintSky($('sky'), road.w); stars.material.uniforms.asp.value = W / H; if ($('sky').holes) stars.material.uniforms.holes.value = $('sky').holes; mapBase();
  }
  const base = document.createElement('canvas');
  function mapBase() { const m = $('map'); drawMap(m, road, THEMES[road.w]); base.width = m.width; base.height = m.height; base.getContext('2d').drawImage(m, 0, 0); }

  function rebuild() {
    roadMeshes.forEach(m => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); });
    roadMeshes = buildRoad(road); scene.add(...roadMeshes); roof = 1;
  }
  // r is an index into ROADS or a road object of the player's own
  function load(r) {
    cur = typeof r === 'number' ? r : -1; road = cur < 0 ? r : ROADS[r]; run = newRun(road); acc = 0; demoN = 0; shake = 0;
    $('rname').textContent = road.name; bits.forEach(b => (b.visible = false)); ship.visible = true;
    paint();
  }
  // everything that depends on the world's colours; safe to call in mid flight
  function paint() {
    const T = THEMES[road.w];
    rebuild(); pool.material.color.set(T.edge);
    const dc = dust.geometry.attributes.color, pal = ['#ffffff', T.edge, T.bedge, T.neb[2]].map(c => shade(c, T.day ? .45 : .8)); DUST.forEach((_, i) => { const c = pal[i % 4]; dc.setXYZ(i * 2, c.r, c.g, c.b); dc.setXYZ(i * 2 + 1, 0, 0, 0); }); dc.needsUpdate = true;
    scene.fog = new THREE.Fog(mix(T.hor, T.low, .15), 45, 120);
    for (const k of ['con', 'con2', 'acc']) document.documentElement.style.setProperty('--' + k, T[k]);
    stars.visible = !T.day; glow.material.color.set(T.day ? '#14181a' : '#ffffff'); shadow.material.opacity = T.day ? .38 : .6;
    resize();
  }
  const me = () => (cur < 0 ? road : cur), bestKey = () => (cur < 0 ? road.id : cur);

  // --- sound, all synthesised. Small speakers lose everything below about 200 Hz, so each sound carries energy above it
  const LEVEL = .9; let ac = null, eng, eng2, engF, engG, out, hiss, muted = false, nextNote = 0, noteN = 0;
  function audio() {
    if (ac && ac.state === 'closed') ac = null;
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)(); ac.onstatechange = soundLabel;
      const squash = ac.createDynamicsCompressor(); squash.threshold.value = -16; squash.ratio.value = 5; squash.connect(ac.destination);
      out = ac.createGain(); out.gain.value = muted ? 0 : LEVEL; out.connect(squash);
      engF = ac.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 700; engF.Q.value = 3; engG = ac.createGain(); engG.gain.value = 0; engF.connect(engG).connect(out);
      eng = ac.createOscillator(); eng2 = ac.createOscillator(); eng2.detune.value = 9; for (const o of [eng, eng2]) { o.type = ride.hum[0]; o.connect(engF); o.start(); }
      const n = ac.sampleRate >> 1, d = (hiss = ac.createBuffer(1, n, ac.sampleRate)).getChannelData(0); for (let k = 0; k < n; k++) d[k] = Math.random() * 2 - 1;
      if (ac.state !== 'running') ac.resume().catch(() => {});
    } catch { ac = null; }
    soundLabel();
  }
  // browsers start audio only after a tap or key press, and may pause it later, so every press checks
  for (const ev of ['pointerdown', 'pointerup', 'keydown', 'touchend']) addEventListener(ev, () => { if (!ac || ac.state !== 'running') audio(); }, true);
  function soundLabel() { $('snd').textContent = muted ? 'Sound off' : ac && ac.state !== 'running' ? 'Tap for sound' : 'Sound on'; }
  function tone(f0, f1, d, type = 'square', v = .12, at = 0) {
    if (!ac) return; const t = Math.max(ac.currentTime, at || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .02);
  }
  function puff(d, v, freq, type = 'highpass', at = 0) {
    if (!ac) return; const t = Math.max(ac.currentTime, at || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss; s.loop = true; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + d);
  }
  function boom() { puff(.9, .9, 1400, 'lowpass'); tone(420, 60, .6, 'sawtooth', .35); }
  const RIFF = [[0, 0, 7, 0, 10, 0, 7, 5], [0, 0, 1, 0, 7, 0, 8, 7], [0, 4, 7, 11, 7, 4, 2, 4], [0, 0, 6, 0, 0, 7, 6, 3]], ROOT = [110, 98, 130.8, 87.3], LEAD = [[0, 7, 10, 12, 15, 12, 10, 7], [0, 1, 7, 8, 12, 8, 7, 1], [0, 4, 7, 11, 14, 11, 7, 4], [0, 3, 6, 7, 12, 7, 6, 3]];
  function music() {
    if (!ac || ac.state !== 'running') return; const live = mode === 'play' || mode === 'watch', now = ac.currentTime, hz = (70 + run.v * 6.5) * ride.hum[1];
    engG.gain.setTargetAtTime(live ? (.045 + run.v / 420) * ride.hum[2] : 0, now, .08); eng.frequency.setTargetAtTime(hz, now, .05); eng2.frequency.setTargetAtTime(hz * 1.5, now, .05); engF.frequency.setTargetAtTime(500 + run.v * 60, now, .08);
    if (!live) { nextNote = 0; return; }
    if (nextNote < now) nextNote = now + .05;
    while (nextNote < now + .14) {
      const i = noteN % 8, w = road.w, bar = [0, 0, 5, 3][(noteN >> 4) % 4], f = ROOT[w] * 2 ** ((RIFF[w][i] + bar) / 12), l = ROOT[w] * 4 * 2 ** ((LEAD[w][(noteN * 3) % 8] + bar) / 12);
      tone(f, f, .17, 'sawtooth', .16, nextNote); tone(f / 2, f / 2, .17, 'triangle', .2, nextNote);
      if (noteN % 64 > 15) { tone(l, l, .2, 'triangle', .16, nextNote); tone(l, l, .12, 'square', .035, nextNote + .225); }   // the tune comes in after two bars, with an echo
      if (i % 4 === 0) tone(190, 45, .13, 'sine', .5, nextNote); if (i === 4) puff(.12, .2, 1800, 'highpass', nextNote); if (i % 2) puff(.04, .09, 7000, 'highpass', nextNote);
      noteN++; nextNote += .15;
    }
  }

  // --- screens
  const fmt = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0');
  function menu() {
    mode = 'menu'; script = DEMO; flight = {}; clearKeys(); $('menu').hidden = false; $('msg').hidden = $('tip').hidden = $('pause').hidden = true; $('padL').hidden = $('padR').hidden = true; load(0);
    cards(); mine();
  }
  function cards() {
    $('worlds').innerHTML = WORLDS.map((n, w) => { const T = THEMES[w]; return `<div class="world"><h2>${n}</h2><div>` + ROADS.map((r, i) => r.w !== w ? '' : `<button class="road" id="road-${i}" style="--c:${T.con};--t:#fff"><b>${r.name}</b><canvas></canvas><small>${best[i] ? fmt(best[i]) + (best[i] <= r.par ? ' ★' : '') : 'Beat ' + fmt(r.par)}</small></button>`).join('') + '</div></div>'; }).join('');
    ROADS.forEach((r, i) => { const b = $('road-' + i); drawMap(b.querySelector('canvas'), r, THEMES[r.w]); b.onclick = () => start(i); });
  }
  // the player's own roads; names are other people's text, so textContent only
  function mine() {
    const list = LIB.all(); $('mine').hidden = !list.length;
    $('minelist').replaceChildren(...list.map(r => {
      const T = THEMES[r.w], d = document.createElement('div'), b = document.createElement('button'), n = document.createElement('b'), c = document.createElement('canvas'), s = document.createElement('small'), e = document.createElement('button'), t = best[r.id];
      d.className = 'own'; b.className = 'road'; b.style.cssText = `--c:${T.con};--t:#fff`; n.textContent = r.name; e.className = 'edit'; e.textContent = 'Edit'; e.setAttribute('aria-label', 'Edit ' + r.name);
      s.textContent = t ? fmt(t) + (r.par && t <= r.par ? ' ★' : '') : r.par ? 'Beat ' + fmt(r.par) : r.ok ? 'Cleared' : 'Unchecked';
      b.onclick = () => start(r); e.onclick = () => EDITOR.open(r); b.append(n, c, s); d.append(b, e); requestAnimationFrame(() => drawMap(c, r, T)); return d;
    }));
  }
  LIB.onchange = () => { if (mode === 'menu') mine(); };
  $('how').innerHTML = (touch ? [['Thrust sets your speed, and it holds'], ['Brake to line up a jump']] : [['<kbd>← →</kbd> steer'], ['<kbd>↑ ↓</kbd> speed, it holds'], ['<kbd>Space</kbd> jump'], ['<kbd>R</kbd> restart, <kbd>Esc</kbd> pause'], ['<kbd>N</kbd> day or night']]).map(x => `<li>${x}</li>`).join('') + Object.values(TILE).map(([c, n]) => `<li><i style="background:${c}"></i>${n}</li>`).join('') + '<li>Slow down to line up with a tunnel</li>';
  // opt.test: launched from the editor. opt.row: start part way along. opt.script: replay recorded inputs
  function start(r, opt = {}) {
    audio(); document.activeElement?.blur(); flight = opt; script = opt.script || ''; demoN = 0; mode = script ? 'watch' : 'play'; clearKeys();
    document.body.classList.remove('editing'); $('menu').hidden = $('msg').hidden = true; $('pause').hidden = false; $('padL').hidden = $('padR').hidden = !touch || !!script; load(r);
    if (opt.row > 1) {
      const row = road.rows[opt.row], lane = [3, 2, 4, 1, 5, 0, 6].find(l => row[l] !== '-' && row[l] !== 'x') ?? 3;
      run.z = opt.row * TL + .2; run.x = lane + .5; run.y = isTunnel(row[lane]) ? 0 : Math.max(0, topOf(row[lane])); run.v = 12; camX = (run.x - 3.5) * .72;
    }
    tip(script ? 'Replaying the checked run' : touch ? 'Tap Thrust to get moving' : 'Hold ↑ to get moving');
  }
  function tip(s) { $('tip').textContent = s; $('tip').hidden = !s; }
  function panel(h, p, btns) {
    $('msg').hidden = false; $('tip').hidden = true; $('msg').querySelector('h2').textContent = h; $('msg').querySelector('p').textContent = p;
    const r = $('msg').querySelector('.row'); r.replaceChildren(...btns.map(([t, f], i) => { const b = document.createElement('button'); b.className = 'btn' + (i ? '' : ' go'); b.textContent = t; b.onclick = f; return b; }));
  }
  const WHY = { crashed: ['Hull breach', 'You hit something solid.'], fell: ['Lost to the void', 'You ran out of road.'], burned: ['Burned up', 'Red tiles have to be jumped or dodged.'], fuel: ['Tanks dry', 'Out of fuel. The blue pads refill you.'], air: ['Out of air', 'Too slow. Keep the speed up between blue pads.'] };
  function end() {
    endT = performance.now(); clearKeys(); $('pause').hidden = true; $('padL').hidden = $('padR').hidden = true; const again = ['Try again', () => start(me(), flight)], out = flight.test ? ['Back to editor', () => EDITOR.back()] : ['All roads', menu];
    if (flight.test && run.status !== 'done') EDITOR.mark(Math.floor(run.z / TL));
    if (run.status === 'done') {
      mode = 'won'; [0, 4, 7, 12, 16].forEach((n, i) => tone(262 * 2 ** (n / 12), 262 * 2 ** (n / 12), .35, 'square', .2, ac ? ac.currentTime + i * .1 : 0));
      if (flight.test) { if (!flight.row) EDITOR.cleared(); panel(fmt(run.t), flight.row ? 'Reached the finish from row ' + flight.row + '.' : 'Start to finish. This road can be done.', [out, ['Fly it again', again[1]]]); return; }
      const key = bestKey(), old = best[key], t = +run.t.toFixed(2), star = t <= road.par; if (!old || t < old) { best[key] = t; store.set(best); }
      const say = !road.par ? '' : star ? 'Star earned, under ' + fmt(road.par) + '.' : 'Beat ' + fmt(road.par) + ' for the star.';
      panel(fmt(t), (!old ? 'Road complete. ' : t < old ? 'New best, was ' + fmt(old) + '. ' : 'Best is ' + fmt(old) + '. ') + say, cur >= 0 && cur < ROADS.length - 1 ? [['Next road', () => start(cur + 1)], ['Fly it again', again[1]], out] : [['Fly it again', again[1]], out]);
    } else {
      mode = 'dead'; const [h, p] = WHY[run.status], pc = Math.floor(100 * run.z / (road.rows.length * TL));
      if (run.status !== 'fuel' && run.status !== 'air') { boom(); if (run.status !== 'fell') explode(); } else tone(520, 110, .8, 'sawtooth', .3);
      panel(h, `${p} ${pc}% of the way.` + (touch ? '' : ' Space to retry.'), [again, out]);
    }
  }
  function explode() {
    ship.visible = shadow.visible = false; shake = calm ? 0 : .5;
    bits.forEach(b => { b.visible = true; b.position.set(run.x - 3.5, run.y + .2, -run.z); b.v.set((Math.random() - .5) * 7, Math.random() * 6 + 1, -run.v * .35 * Math.random() + (Math.random() - .3) * 5); });
  }
  function pause() { if (mode === 'watch') return flight.test ? EDITOR.back() : menu(); if (mode === 'play') { mode = 'pause'; clearKeys(); panel('Paused', road.name, [['Resume', resume], ['Restart', () => start(me(), flight)], flight.test ? ['Back to editor', () => EDITOR.back()] : ['All roads', menu]]); } else if (mode === 'pause') resume(); }
  function resume() { mode = 'play'; $('msg').hidden = true; document.activeElement?.blur(); audio(); }

  // --- input
  const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'jump' };
  const clearKeys = () => { for (const k in keys) keys[k] = 0; };
  addEventListener('keydown', e => {
    if (mode === 'edit' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (mode === 'dead' || mode === 'won') { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && document.activeElement?.tagName !== 'BUTTON' && performance.now() - endT > 350) { e.preventDefault(); $('msg').querySelector('.go').click(); } if (e.code === 'Escape') flight.test ? EDITOR.back() : menu(); if (e.code === 'KeyR') start(me(), flight); return; }
    if (e.code === 'KeyN') return setScene(sceneId === 'day' ? 'night' : 'day');
    if (e.code === 'Escape' || e.code === 'KeyP') { if (mode !== 'menu') pause(); return; }
    if (mode === 'menu' || mode === 'pause') return;
    if (e.code === 'KeyR') return start(me(), flight);
    const k = MAP[e.code]; if (k) { e.preventDefault(); if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur(); keys[k] = 1; }
  });
  addEventListener('keyup', e => { const k = MAP[e.code]; if (k) keys[k] = 0; });
  addEventListener('blur', () => { if (mode === 'play') pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });
  document.querySelectorAll('.pad button').forEach(b => { const k = b.dataset.k; b.onpointerdown = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} keys[k] = 1; }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => (keys[k] = 0); b.oncontextmenu = e => e.preventDefault(); });
  // turning it on plays two notes, so you can tell straight away whether it reaches your speakers
  $('snd').onclick = () => { const stuck = $('snd').textContent === 'Tap for sound'; if (!stuck) muted = !muted; audio(); if (out) out.gain.value = muted ? 0 : LEVEL; soundLabel(); if (!muted) { tone(660, 660, .15, 'triangle', .3); tone(990, 990, .25, 'triangle', .3, ac ? ac.currentTime + .13 : 0); } $('snd').blur(); };
  $('pause').onclick = pause;

  // --- loop
  for (const id of ['fuel', 'oxy']) $(id).innerHTML = '<i></i>'.repeat(8);
  const tank = (id, v) => { const n = Math.ceil(v * 8 - .001); [...$(id).children].forEach((e, i) => e.classList.toggle('on', i < n)); $(id).classList.toggle('low', v < .3); };
  function input() {
    if (mode === 'menu' || mode === 'watch') { const a = (script.charCodeAt(Math.floor(demoN++ / 12)) || 97) - 97; return { thrust: [1, 0, -1][Math.floor(a / 6)], steer: [0, -1, 1][Math.floor(a % 6 / 2)], jump: a % 2 === 1 }; }
    return { steer: keys.right - keys.left, thrust: keys.up - keys.down, jump: !!keys.jump };
  }
  const SFX = { jump: () => tone(330, 880, .18, 'square', .2), land: () => { tone(260, 90, .1, 'triangle', .45); puff(.07, .2, 900, 'lowpass'); }, scrape: () => puff(.06, .16, 2500), fill: () => { tone(660, 990, .12, 'triangle', .35); tone(990, 1480, .2, 'triangle', .35, ac ? ac.currentTime + .1 : 0); } };
  let camX = 0, camY = 0, roll = 0, squash = 0;
  function tick(dt) {
    if (mode === 'edit') { // glide the camera to the row being edited
      const to = look * TL - 1; run.z += (to - run.z) * (calm ? 1 : Math.min(1, dt * 10)); run.x = 3.5; run.y = 0;
    }
    if (mode === 'play' || mode === 'menu' || mode === 'watch') {
      acc += dt; const was = run.tile;
      while (acc >= DT && run.status === 'fly') { acc -= DT; step(run, road, input()); if (run.ev === 'land') squash = 1; if (mode !== 'menu' && run.ev && SFX[run.ev]) SFX[run.ev](); }
      if (mode === 'play') {
        if (run.tile === 's' && was !== 's') { tone(260, 1300, .4, 'sawtooth', .2); puff(.45, .22, 1500); }
        if (run.status !== 'fly') end();
        else if (run.v > 4 && run.z < 40) tip(cur === 0 && run.z > 14 ? (touch ? 'Jump the gap' : 'Space to jump the gap') : '');
        else if (run.z >= 40) { const low = run.fuel < .25 ? 'Fuel low' : run.o2 < .25 ? 'Air low' : ''; if ($('tip').textContent !== low || $('tip').hidden !== !low) tip(low); }
      } else if (run.status !== 'fly') mode === 'watch' ? (flight.test ? EDITOR.back() : menu()) : load(0);
    }
    const x = run.x - 3.5, z = run.z + (run.status === 'fly' && mode !== 'pause' && mode !== 'edit' ? run.v * acc : 0), k = Math.min(1, dt * 9);
    if (mode === 'dead' && run.status === 'fell') run.y -= dt * 9;
    ship.position.set(x, run.y + .06 + (run.ground && !calm ? Math.sin(performance.now() / 160) * .012 : 0), -z);
    roll += (-run.vx * .09 * ride.lean - roll) * k; squash *= Math.max(0, 1 - dt * 8);
    ship.rotation.set(run.ground ? 0 : Math.max(-.5, Math.min(.3, run.vy * .035)), -run.vx * .03, roll); ship.scale.set(.95 + squash * .1, .95 - squash * .3, .95).multiplyScalar(ride.size || 1);
    ship.userData.flames.forEach(f => { const l = run.fuel > 0 ? .15 + run.v / 30 + (keys.up && mode === 'play' ? .25 : 0) : .01; f.scale.set(1, l * (calm ? 1 : .85 + Math.random() * .3), 1); });
    ship.userData.halos.forEach(h => h.scale.setScalar(run.fuel > 0 ? .5 + run.v / 30 : .01));
    if (!calm) CLOCK.value = (CLOCK.value + dt) % 1000; stars.material.uniforms.sway.value = camX * .02;
    ship.userData.spin?.forEach(([m, r]) => { m.rotation.x -= run.status === 'fly' && mode !== 'pause' ? Math.min(run.v / r * .3, 14) * dt : 0; });
    const sup = supportAt(road, run.x, run.y, run.z); shadow.visible = ship.visible && sup > -1 && run.y >= sup - .1;
    if (shadow.visible) { const h = run.y - sup; shadow.position.set(x, sup + .03, -z); shadow.scale.set(Math.max(.4, 1 - h * .2), 1, Math.max(.4, 1.2 - h * .2)); }
    pool.visible = shadow.visible && !THEMES[road.w].day; if (pool.visible) { const h = run.y - sup, s = 1.05 - Math.min(.55, h * .25); pool.position.set(x, sup + .035, -z); pool.scale.set(s, 1, s * 1.25); }
    const inside = run.y < .5 && [0, 1.5, 3].some(d => isTunnel(tileAt(road, run.x, run.z - d))), tm = roadMeshes[1].material;
    roof += ((inside ? .3 : 1) - roof) * Math.min(1, dt * 14); tm.transparent = roof < .97; tm.depthWrite = roof > .97; tm.opacity = tm.transparent ? roof : 1;
    bits.forEach(b => { if (b.visible) { b.v.y -= 9 * dt; b.position.addScaledVector(b.v, dt); b.rotation.x += dt * 7; b.rotation.y += dt * 5; } });
    camX += (x * .72 - camX) * k; camY += (Math.max(0, run.y) * .55 - camY) * Math.min(1, dt * 6); shake = Math.max(0, shake - dt);
    const q = shake * .35;
    cam.position.set(camX + (Math.random() - .5) * q, 2.55 + camY + (Math.random() - .5) * q, -z + 4.3 + run.v * .02); cam.lookAt(camX * .9, .55 + camY * .8, -z - 6);
    $('sky').style.transform = `scale(1.06) translateX(${-camX * .5}%)`;
    const p = dust.geometry.attributes.position; dust.visible = !calm;
    DUST.forEach(([dx, dy, dz], i) => { const zz = ((dz + z * .9) % 90) - 80; p.setXYZ(i * 2, dx, dy, -z + zz); p.setXYZ(i * 2 + 1, dx, dy, -z + zz - .25 - run.v * .11); }); p.needsUpdate = true;
    glow.visible = mode === 'edit'; if (glow.visible) { ship.visible = shadow.visible = pool.visible = false; glow.position.set(0, .03, -(sel[0] * TL)); glow.scale.set(1, 1, (sel[1] - sel[0] + 1) * TL); }
    gl.render(scene, cam);
    // cockpit
    $('arc').setAttribute('stroke-dasharray', Math.min(100, run.v / VBOOST * 100) + ' 200'); $('kph').textContent = Math.round(run.v * 20); tank('fuel', run.fuel); tank('oxy', run.o2);
    $('clock').textContent = mode === 'menu' ? 'Demo flight' : fmt(run.t);
    const m = $('map'), g = m.getContext('2d'); g.clearRect(0, 0, m.width, m.height); g.drawImage(base, 0, 0); const px = run.z / (road.rows.length * TL) * m.width, s = m.height; g.fillStyle = THEMES[road.w].con2; g.globalAlpha = .62; g.fillRect(0, 0, px, s); g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(px - 2, 0, 4, s);
    music();
  }
  function frame(t) { const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; tick(dt); requestAnimationFrame(frame); }

  // --- what the editor needs from the game
  function edit(r, a, b) { mode = 'edit'; flight = {}; clearKeys(); document.body.classList.add('editing'); $('menu').hidden = $('msg').hidden = $('tip').hidden = $('pause').hidden = $('padL').hidden = $('padR').hidden = true; load(r); aim(a, a, b); run.z = look * TL - 1; }
  function aim(row, a, b) { look = row; sel = [a, b]; }
  function forget(id) { if (id in best) { delete best[id]; store.set(best); } }
  function boot() {
    const h = window.claude?.hot;
    h?.snapshot?.(() => ({ road: cur < 0 ? road.id : cur, mode: mode === 'edit' || flight.test ? 'edit' : mode === 'menu' ? 'menu' : 'fly' }));
    const go = d => {
      menu(); garage(); const r = typeof d?.road === 'number' ? ROADS[d.road] && d.road : LIB.all().find(x => x.id === d?.road);
      if (r !== undefined && d.mode === 'edit' && r.id) EDITOR.open(r); else if (r !== undefined && (d.mode === 'fly' || d.flying)) { start(r); pause(); }
      new ResizeObserver(resize).observe($('stage')); requestAnimationFrame(frame);
    };
    h?.ready ? h.ready(go) : go(h?.data);
  }
  window.game = { tick, start, menu, edit, aim, rebuild, forget, boot, fmt, keys, get run() { return run; }, get mode() { return mode; } };
}
