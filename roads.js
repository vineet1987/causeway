// The player's own roads: checking, packing into a share code, and saving.
// Saved to the page's shared database when there is one, and always mirrored in this browser.
const LIB = (() => {
  const KEY = 'causeway.roads', MAX = 600, MIN = 12, items = new Map(), chain = new Map(), timers = new Map();
  let db = null, ready = false;
  const num = (v, a, b, d) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d);
  const pack = rows => { const out = []; rows.forEach(r => { const l = out[out.length - 1]; l && l[1] === r ? l[0]++ : out.push([1, r]); }); return out.map(x => x.join(' ')).join('|'); };
  // Saved roads and pasted codes come from outside, so everything is checked before use
  function make(d, id) {
    if (typeof d?.tiles !== 'string' || !/^(\d{1,3} [-.12nNsbfxi]{7})(\|\d{1,3} [-.12nNsbfxi]{7})*$/.test(d.tiles)) return null;
    const rows = d.tiles.split('|').reduce((n, p) => n + parseInt(p), 0) <= MAX ? unpack(d.tiles) : [];
    if (rows.length < MIN) return null;
    return fit({ id, rows, name: (String(d.name || '').trim() || 'Untitled road').slice(0, 28), w: Math.round(num(d.w, 0, 3, 0)), g: Math.round(num(d.g, 12, 26, 19)), tight: num(d.tight, .4, .7, .5), par: num(d.par, 0, 9999, 0), ok: !!d.ok, script: /^[a-r]{1,9999}$/.test(d.script) ? d.script : '', made: num(d.made, 0, 1e15, 0) });
  }
  const doc = r => ({ name: r.name, w: r.w, g: r.g, tight: r.tight, tiles: pack(r.rows), par: r.par || 0, ok: !!r.ok, script: r.script || '', made: r.made || 0 });
  const mirror = () => { try { localStorage.setItem(KEY, JSON.stringify([...items].map(([id, x]) => ({ id, dirty: x.dirty, d: doc(x.road) })))); return true; } catch { return false; } };
  try { JSON.parse(localStorage.getItem(KEY) || '[]').forEach(x => { const r = make(x.d, x.id); if (r) items.set(x.id, { road: r, dirty: !!x.dirty }); }); } catch {}

  // one write at a time per road, always sending the latest state
  function send(id) {
    if (!db || !ready) return;
    const next = (chain.get(id) || Promise.resolve()).then(async () => {
      const it = items.get(id);
      try {
        if (!it) return await db.doc('roads/' + id).delete();
        if (!it.dirty) return;
        it.dirty = false; await db.doc('roads/' + id).set(doc(it.road)); mirror(); api.onsave('Saved');
      } catch { if (it) { it.dirty = true; mirror(); api.onsave('Saved in this browser only'); } }
    });
    chain.set(id, next);
  }
  const api = {
    MAX, MIN, onchange() {}, onsave() {}, pack,
    all: () => [...items.values()].map(x => x.road).sort((a, b) => b.made - a.made),
    create(d) { const r = make({ ...d, made: Date.now() }, 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)); if (r) api.save(r); return r; },
    save(r) {
      items.set(r.id, { road: r, dirty: true }); const kept = mirror();
      api.onsave(db && ready ? 'Saving' : kept ? 'Saved in this browser' : 'Not saved: this browser blocks storage. Copy the road code to keep it');
      clearTimeout(timers.get(r.id)); timers.set(r.id, setTimeout(() => send(r.id), 800));
    },
    remove(id) { clearTimeout(timers.get(id)); items.delete(id); mirror(); send(id); },
    code: r => ['CW1', encodeURIComponent(r.name), r.w, r.g, r.tight, pack(r.rows)].join(';'),
    parse(str) { const p = str.trim().split(';'); if (p[0] !== 'CW1' || p.length !== 6) return null; let name = ''; try { name = decodeURIComponent(p[1]); } catch {} return { name, w: p[2], g: p[3], tight: p[4], tiles: p[5] }; },
    async connect() {
      try { db = await window.claude?.use?.('db') || null; } catch { db = null; }
      if (!db) return;
      db.collection('roads').onSnapshot(snap => {
        if (snap.metadata.fromCache) return;
        const there = new Set();
        snap.docs.forEach(s => { there.add(s.id); const it = items.get(s.id), r = make(s.data(), s.id); if (r && !it?.dirty && !snap.metadata.hasPendingWrites) items.set(s.id, { road: r, dirty: false }); });
        [...items].forEach(([id, x]) => { if (!there.has(id) && !x.dirty) items.delete(id); });
        const first = !ready; ready = true; mirror(); api.onchange();
        if (first) items.forEach((x, id) => { if (x.dirty) send(id); });
      }, () => { db = null; ready = false; });
    }
  };
  return api;
})();
