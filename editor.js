// The road editor: a top-down strip to paint on, with the 3D view above it showing the same rows.
const EDITOR = (() => {
  const $ = id => document.getElementById(id), touch = matchMedia('(pointer:coarse)').matches;
  const TILES = [['.', 'Road'], ['-', 'Gap'], ['1', 'Low block'], ['2', 'Tall block'], ['n', 'Low tunnel'], ['N', 'Tall tunnel'], ['f', 'Refill'], ['s', 'Boost'], ['b', 'Drag'], ['x', 'Burns'], ['i', 'Slick']];
  const NAMES = { run: 'Straight', short: 'Short straight', mid: 'Narrow road', hop: 'Gap', leap: 'Wide gap', far: 'Widest gap', walls: 'Tall walls', hedge: 'Mixed hurdle', tubes: 'Three tunnels', tube: 'Centre tunnel', offtube: 'Side tunnels', arcade: 'Tunnel roofs', sidebeam: 'Zigzag beam', stairs: 'Climb', roofs: 'Rooftops', stones: 'Stepping stones', fire: 'Fire strip', boost: 'Boost jump', slam: 'Boost into wall', drag: 'Drag strip', ice: 'Slick stretch', icehop: 'Slick jump', fuel: 'Refill pad', fuelside: 'Side refill' };
  const CW = 24;
  let road = null, tile = '.', wide = false, sel = [1, 1], past = [], future = [], hover = null, crash = -1, range = false, anchor = -1, worker = null, stat = '', saved = '', painting = null, H = 22, queued = false;

  // --- drawing
  function cell(g, x, y, w, h, c, T, alt) {
    const r = (a, b, cw, ch, k) => { g.fillStyle = k; g.fillRect(x + a * w, y + b * h, cw * w, ch * h); };
    if (c === '-') { r(0, 0, 1, 1, T.con2); g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 1; g.strokeRect(x + .5, y + .5, w - 1, h - 1); return; }
    r(0, 0, 1, 1, TILE[c] ? TILE[c][0] : topOf(c) ? T.block : T.road[alt ? 1 : 0]);
    if (topOf(c)) { r(0, .84, 1, .16, 'rgba(0,0,0,.35)'); if (topOf(c) === TALL) { r(0, .68, 1, .16, 'rgba(0,0,0,.35)'); r(0, 0, 1, .16, 'rgba(255,255,255,.4)'); } }
    if (isTunnel(c)) r(0, .3, 1, .36, '#14181a');
    const m = c === 'i' ? '#2f7fae' : c === 'x' ? '#14181a' : '#fff';
    if (c === 'f') { r(.42, .2, .16, .6, m); r(.25, .41, .5, .18, m); }
    if (c === 'b') { r(.2, .2, .12, .6, m); r(.44, .2, .12, .6, m); r(.68, .2, .12, .6, m); }
    if (c === 'i') { r(.15, .3, .5, .1, m); r(.35, .6, .5, .1, m); }
    if (c === 's' || c === 'x') { g.strokeStyle = m; g.lineWidth = w * .13; g.beginPath(); const p = c === 's' ? [[.3, .2], [.65, .5], [.3, .8]] : [[.28, .22], [.72, .78]]; p.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * w, y + b * h)); if (c === 'x') { g.moveTo(x + .72 * w, y + .22 * h); g.lineTo(x + .28 * w, y + .78 * h); } g.stroke(); }
  }
  const fitCanvas = (cv, w, h) => { const d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = w + 'px'; cv.style.height = h + 'px'; } const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return g; };
  function draw() {
    if (!road || !document.body.classList.contains('editing')) return;
    const W = $('pan').clientWidth, T = THEMES[road.w], sx = $('pan').scrollLeft, n = road.rows.length; H = innerHeight < 700 ? 19 : 23;
    $('wide').style.width = n * CW + 40 + 'px';
    const g = fitCanvas($('grid'), W, H * LANES), q = fitCanvas($('ruler'), W, 26); g.fillStyle = q.fillStyle = T.con2; g.fillRect(0, 0, W, H * LANES); q.fillRect(0, 0, W, 26);
    const a = Math.floor(sx / CW), b = Math.min(n - 1, a + Math.ceil(W / CW));
    q.fillStyle = T.acc; q.fillRect(sel[0] * CW - sx, 0, (sel[1] - sel[0] + 1) * CW, 26); q.font = "700 14px 'Saira Condensed','Arial Narrow',sans-serif"; q.textBaseline = 'middle';
    for (let r = a; r <= b; r++) {
      const x = r * CW - sx; for (let l = 0; l < LANES; l++) cell(g, x, l * H, CW, H, road.rows[r][l], T, ((r >> 1) + l) % 2);
      const s = r === 1 ? 'Start' : r === n - 2 ? 'Finish' : r % 10 === 0 && r > 4 && r < n - 4 ? r : '', on = r >= sel[0] && r <= sel[1];
      const out = on && typeof s === 'string' && sel[1] < r + 2; q.fillStyle = on && !out ? '#1b0d08' : '#f7efdd'; q.fillText(s, out ? (sel[1] + 1) * CW - sx + 4 : x + 4, 14); if (r % 5 === 0 && !on) q.fillRect(x, 20, 1.5, 6);
      if (r === n - 2) { g.fillStyle = T.acc; g.fillRect(x - 1.5, 0, 3, H * LANES); }
      if (r === crash) { q.fillStyle = '#fff'; q.beginPath(); q.moveTo(x + CW / 2 - 7, 15); q.lineTo(x + CW / 2 + 7, 15); q.lineTo(x + CW / 2, 26); q.fill(); g.fillStyle = T.day ? '#14181a' : '#ffffff'; g.fillRect(x + CW / 2 - 1, 0, 2, H * LANES); }
    }
    g.strokeStyle = T.day ? '#14181a' : '#fff'; g.lineWidth = T.day ? 3 : 2; g.strokeRect(sel[0] * CW - sx, 1, (sel[1] - sel[0] + 1) * CW, H * LANES - 2);
    if (hover) { g.strokeStyle = T.day ? '#14181a' : '#ffffff'; g.lineWidth = 3; g.strokeRect(hover[0] * CW - sx, wide ? 1 : hover[1] * H, CW, wide ? H * LANES - 2 : H); }
  }
  function status(s) {
    if (s !== undefined) stat = s;
    const r = sel[0] === sel[1] ? 'Row ' + sel[0] : `Rows ${sel[0]} to ${sel[1]}`;
    $('stat').textContent = [stat || (road.par ? 'Checked: can be finished' : road.ok ? 'You have flown it start to finish' : touch ? 'Paint tiles, tap the numbers to pick a row' : 'Paint tiles, drag along the numbers to select rows'), r + ' of ' + road.rows.length, saved].filter(Boolean).join('  ·  ');
    $('undo').disabled = !past.length; $('redo').disabled = !future.length; $('watch').hidden = !road.script; $('test').textContent = sel[0] > 1 ? 'Test from row ' + sel[0] : 'Test from here';
  }

  // --- editing. History holds whole states; rows are shared strings, so that is cheap
  const state = () => ({ rows: road.rows, w: road.w, g: road.g, tight: road.tight, par: road.par, ok: road.ok, script: road.script, sel });
  function snap() { past.push(state()); if (past.length > 200) past.shift(); future = []; }
  function changed(proof) {
    if (!proof) { road.par = 0; road.ok = false; road.script = ''; stopCheck(); stat = ''; }
    crash = -1; fit(road); game.forget(road.id); LIB.save(road); refresh();
  }
  function refresh() { game.aim(Math.min(sel[1], road.rows.length - 1), sel[0], sel[1]); draw(); status(); if (!queued) { queued = true; setTimeout(() => { queued = false; if (game.mode === 'edit') game.rebuild(); }, 30); } }
  function restore(from, to) {
    if (!from.length) return; to.push(state()); const s = from.pop(), w = road.w; Object.assign(road, s); delete road.sel; sel = s.sel;
    changed(true); if (w !== road.w) game.edit(road, ...sel); settings(); show(sel[0]);
  }
  function pick(a, b = a) { const n = road.rows.length - 1; sel = [Math.max(0, Math.min(n, Math.min(a, b))), Math.max(0, Math.min(n, Math.max(a, b)))]; game.aim(Math.max(0, Math.min(n, b)), ...sel); draw(); status(); }
  function show(r) { const p = $('pan'), x = r * CW; if (x < p.scrollLeft + CW * 2 || x > p.scrollLeft + p.clientWidth - CW * 4) p.scrollLeft = x - p.clientWidth / 3; draw(); }
  function put(r, l, c) {
    const row = road.rows[r]; if (row === undefined || l < 0 || l >= LANES) return false;
    const next = wide ? c.repeat(LANES) : row.slice(0, l) + c + row.slice(l + 1); if (next === row) return false;
    road.rows = road.rows.slice(); road.rows[r] = next; return true;
  }
  function splice(at, del, rows, pickNew = true) {
    const n = road.rows.length - del + rows.length;
    if (n > LIB.MAX) return status('A road can have at most ' + LIB.MAX + ' rows'); if (n < LIB.MIN) return status('A road needs at least ' + LIB.MIN + ' rows');
    snap(); road.rows = [...road.rows.slice(0, at), ...rows, ...road.rows.slice(at + del)];
    sel = rows.length && pickNew ? [at, at + rows.length - 1] : [Math.min(at, road.rows.length - 1), Math.min(at, road.rows.length - 1)]; changed(); show(sel[0]);
  }
  const at = e => { const b = $('grid').getBoundingClientRect(); return [Math.floor((e.clientX - b.left + $('pan').scrollLeft) / CW), Math.floor((e.clientY - b.top) / H)]; };
  function paint(e) {
    const [r, l] = at(e), [r0, l0] = painting.last, k = Math.max(1, Math.abs(r - r0), Math.abs(l - l0)); let hit = false;
    for (let i = 0; i <= k; i++) { const a = Math.round(r0 + (r - r0) * i / k), b = Math.round(l0 + (l - l0) * i / k); hit = put(a, Math.max(0, Math.min(6, b)), painting.c) || hit; }
    painting.last = [r, l]; const row = Math.max(0, Math.min(road.rows.length - 1, r)); sel = [row, row]; hit ? changed() : pick(row);
  }
  const grid = $('grid'), ruler = $('ruler');
  grid.onpointerdown = e => { if (e.button === 1 || at(e)[0] >= road.rows.length) return; e.preventDefault(); $('pan').focus({ preventScroll: true }); try { grid.setPointerCapture(e.pointerId); } catch {} snap(); painting = { c: e.button === 2 ? '-' : tile, last: at(e), rows: road.rows }; paint(e); };
  grid.onpointermove = e => { hover = e.pointerType === 'touch' ? null : at(e); if (hover && hover[0] >= road.rows.length) hover = null; if (painting) paint(e); else draw(); };
  grid.onpointerup = grid.onpointercancel = () => { if (painting && painting.rows === road.rows) { past.pop(); status(); } painting = null; };
  grid.onpointerleave = () => { hover = null; draw(); }; grid.oncontextmenu = e => e.preventDefault();
  const rowAt = e => Math.floor((e.clientX - ruler.getBoundingClientRect().left + $('pan').scrollLeft) / CW);
  ruler.onpointerdown = e => { if (e.pointerType === 'touch') return; anchor = e.shiftKey || range ? sel[0] : rowAt(e); try { ruler.setPointerCapture(e.pointerId); } catch {} pick(anchor, rowAt(e)); };
  ruler.onpointermove = e => { if (anchor >= 0 && e.pointerType !== 'touch') pick(anchor, rowAt(e)); };
  ruler.onpointerup = ruler.onpointercancel = () => { anchor = -1; setRange(false); };
  ruler.onclick = e => { if (e.pointerType === 'touch') { range ? pick(sel[0], rowAt(e)) : pick(rowAt(e)); setRange(false); } };
  function setRange(v) { if (v !== range) { range = v; $('range').setAttribute('aria-pressed', v); } }
  $('pan').onscroll = draw;
  $('pan').addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); $('pan').scrollLeft += e.deltaY; } }, { passive: false });

  // --- checking with the solver
  function stopCheck() { if (!worker) return; worker.terminate(); worker = null; $('check').textContent = 'Check it can be done'; }
  function check() {
    if (worker) { stopCheck(); return status('Check stopped'); }
    if (road.rows[1][3] === '-' || topOf(road.rows[1][3])) { crash = 1; draw(); return status('Put plain road in the middle lane at Start, where the ship begins'); }
    const broke = () => { stopCheck(); status('The checker could not start here. Test from start instead'); };
    try { worker = new Worker('solver.js'); } catch { return broke(); }
    const r = road; $('check').textContent = 'Stop checking'; status('Looking for a way through');
    worker.onerror = broke;
    worker.onmessage = ({ data: d }) => {
      if (road !== r) return stopCheck();
      if (!d.done) return status(`Looking for a way through, reached row ${d.row}`);
      stopCheck();
      if (d.script) { road.par = +(d.t * 1.25).toFixed(1); road.ok = true; road.script = d.script; changed(true); status(`It can be finished. Star time set to ${game.fmt(road.par)}`); }
      else { crash = d.row; pick(d.row); show(d.row); status(d.exhausted ? `No way through. Nothing gets past row ${d.row}` : `No way through found. The furthest it got was row ${d.row}`); }
    };
    worker.postMessage({ rows: r.rows, g: r.g, range: r.range, air: r.air });
  }

  // --- controls
  $('tiles').innerHTML = TILES.map(([c, n], i) => `<button class="tile" id="t${i}" title="${n}${i < 10 ? ' (' + (i + 1) % 10 + ')' : ''}" aria-pressed="${!i}"><canvas width="68" height="48"></canvas>${n}</button>`).join('') + '<button class="tile" id="tw" aria-pressed="false"><canvas width="68" height="48"></canvas>Whole row</button>';
  function choose(c) { tile = c; TILES.forEach(([k], i) => $('t' + i).setAttribute('aria-pressed', k === c)); }
  TILES.forEach(([c], i) => { $('t' + i).onclick = () => choose(c); });
  $('tw').onclick = () => { wide = !wide; $('tw').setAttribute('aria-pressed', wide); };
  function icons() { TILES.forEach(([c], i) => cell($('t' + i).firstChild.getContext('2d'), 0, 0, 68, 48, c, THEMES[road.w], 0)); const g = $('tw').firstChild.getContext('2d'); for (let l = 0; l < 7; l++) { g.fillStyle = THEMES[road.w].road[l % 2]; g.fillRect(24, l * 7, 20, 6); } }
  Object.entries(SEG).forEach(([k, s]) => {
    const b = document.createElement('button'), c = document.createElement('canvas'), rows = unpack(s); b.className = 'piece'; b.textContent = NAMES[k] || k[0].toUpperCase() + k.slice(1); b.title = 'Insert after the selected row';
    c.width = rows.length * 6; c.height = 35; c.style.width = Math.max(50, rows.length * 2.4) + 'px'; const g = c.getContext('2d'); rows.forEach((row, r) => [...row].forEach((x, l) => { if (x !== '-') { g.fillStyle = TILE[x] ? TILE[x][0] : topOf(x) ? '#ffa04d' : '#3dffe0'; g.fillRect(r * 6, l * 5, 6, 5); } }));
    b.append(c); b.onclick = () => splice(sel[1] + 1, 0, rows); $('pieces').append(b);
  });
  $('eWorld').innerHTML = WORLDS.map((n, i) => `<option value="${i}">${n}</option>`).join('');
  function settings() {
    $('eWorld').value = road.w; $('eG').value = road.g; $('eT').value = road.tight; $('gv').textContent = road.g + (road.g < 17 ? ', floaty' : road.g > 21 ? ', heavy' : ', normal'); $('tv').textContent = road.tight < .5 ? 'plenty' : road.tight < .6 ? 'normal' : 'tight'; $('share').value = LIB.code(road); icons();
  }
  $('eWorld').onchange = e => { snap(); road.w = +e.target.value; changed(true); game.edit(road, ...sel); settings(); draw(); };
  for (const [id, k] of [['eG', 'g'], ['eT', 'tight']]) { let open = false; $(id).oninput = e => { if (!open) { snap(); open = true; } road[k] = +e.target.value; changed(); settings(); }; $(id).onchange = () => { open = false; }; }
  $('title').oninput = e => { road.name = e.target.value.trim() || 'Untitled road'; LIB.save(road); $('share').value = LIB.code(road); };
  $('eSet').onclick = () => { const o = $('set').hidden; $('set').hidden = !o; $('eSet').setAttribute('aria-expanded', o); settings(); };
  $('copy').onclick = async () => { settings(); try { await navigator.clipboard.writeText($('share').value); $('copy').textContent = 'Copied'; } catch { $('share').select(); $('copy').textContent = 'Press Ctrl+C'; } setTimeout(() => ($('copy').textContent = 'Copy'), 1800); };
  $('del').onclick = () => { if ($('del').dataset.sure) { LIB.remove(road.id); game.forget(road.id); close(); } else { $('del').dataset.sure = 1; $('del').textContent = 'Delete for good?'; setTimeout(calmDel, 4000); } };
  function calmDel() { delete $('del').dataset.sure; $('del').textContent = 'Delete road'; }
  $('undo').onclick = () => restore(past, future); $('redo').onclick = () => restore(future, past); $('eBack').onclick = close;
  $('range').onclick = () => { setRange(!range); if (range) status('Now pick the last row of the range'); };
  $('dup').onclick = () => splice(sel[1] + 1, 0, road.rows.slice(sel[0], sel[1] + 1));
  $('rem').onclick = () => splice(sel[0], sel[1] - sel[0] + 1, []);
  $('mir').onclick = () => splice(sel[0], sel[1] - sel[0] + 1, road.rows.slice(sel[0], sel[1] + 1).map(flip));
  $('check').onclick = check;
  const fly = opt => { stopCheck(); crash = -1; game.start(road, { test: true, ...opt }); };
  $('test0').onclick = () => fly({}); $('watch').onclick = () => fly({ script: road.script });
  $('test').onclick = () => { if (sel[0] < 2) return fly({}); if (!/[^-x]/.test(road.rows[sel[0]])) return status('Nothing to stand on in row ' + sel[0] + '. Pick a row with road'); if (sel[0] >= road.rows.length - 3) return status('That row is already at the finish'); fly({ row: sel[0] }); };
  addEventListener('keydown', e => {
    if (game.mode !== 'edit' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (mod && k === 'z') { e.preventDefault(); return e.shiftKey ? $('redo').click() : $('undo').click(); }
    if (mod && k === 'y') { e.preventDefault(); return $('redo').click(); }
    if (mod || e.altKey) return;
    if (/^\d$/.test(k)) return choose(TILES[(+k + 9) % 10][0]);
    if (k === 'arrowleft' || k === 'arrowright') { e.preventDefault(); const d = k === 'arrowleft' ? -1 : 1; e.shiftKey ? pick(sel[0], sel[1] + d) : pick(sel[d < 0 ? 0 : 1] + d); show(sel[1]); }
    if (k === 'delete' || k === 'backspace') { e.preventDefault(); $('rem').click(); }
    if (k === 't') $('test').click();
  });
  addEventListener('resize', draw); document.fonts?.ready.then(draw);

  function open(r) {
    road = r; past = []; future = []; crash = -1; sel = [1, 1]; stat = saved = ''; $('title').value = r.name; $('set').hidden = true; $('eSet').setAttribute('aria-expanded', false); calmDel();
    LIB.onsave = s => { saved = s; if (game.mode === 'edit') status(); };
    enter(); $('pan').scrollLeft = 0;
  }
  function enter() { game.edit(road, ...sel); settings(); draw(); status(); }
  function close() { stopCheck(); document.body.classList.remove('editing'); road = null; game.menu(); }

  // --- the menu's build controls
  const BLANK = '16 .......|3 -------|17 .......|1 1111...|14 .......|6 --...--';
  const build = d => { const r = LIB.create(d); if (r) open(r); return r; };
  $('new').onclick = () => build({ name: 'My road ' + (LIB.all().length + 1), w: 0, g: 19, tight: .5, tiles: BLANK });
  $('more').onclick = () => { const o = $('morebox').hidden; $('morebox').hidden = !o; $('more').setAttribute('aria-expanded', o); };
  $('base').innerHTML = ROADS.map((r, i) => `<option value="${i}">${r.name}, ${WORLDS[r.w]}</option>`).join('');
  $('remix').onclick = () => { const r = ROADS[+$('base').value]; build({ name: r.name + ' remix', w: r.w, g: r.g, tight: r.tight, tiles: LIB.pack(r.rows) }); };
  $('import').onclick = () => { const d = LIB.parse($('code').value), ok = d && build(d); $('codemsg').textContent = ok ? '' : 'That is not a complete road code. It should start with CW1; and be copied whole.'; if (ok) $('code').value = ''; };

  return { open, close, back: enter, mark(r) { crash = r; }, cleared() { road.ok = true; LIB.save(road); } };
})();
game.boot();
LIB.connect();
