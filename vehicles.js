// The shuttles you can pick. Looks and sound only: physics is the same for all, so roads and star times stay fair.
// Models face -z, sit on y = -0.05, and use flat colours with the light baked in per face.
const VEHICLES = (() => {
  const LIGHT = new THREE.Vector3(-.45, 1, .55).normalize();
  function kit() {
    const pos = [], col = [], A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();
    // away: a point inside the part, so that each face can be lit from its outer side
    function face(pts, color, away, glow) {
      A.set(...pts[1]).sub(N.set(...pts[0])); B.set(...pts[2]).sub(N); const n = new THREE.Vector3().crossVectors(A, B).normalize();
      if (n.dot(new THREE.Vector3(...pts[0]).sub(new THREE.Vector3(...away))) < 0) n.negate();
      const c = glow ? new THREE.Color(color) : shade(color, .6 + .55 * Math.max(0, n.dot(LIGHT)));
      for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) { pos.push(...p); col.push(c.r, c.g, c.b); }
    }
    const k = {
      // a side outline of [z, y, half width] points, stretched across the vehicle; tint(i) can recolour one strip
      loft(line, color, tint = () => color, x = 0) {
        const m = line.reduce((s, p) => [s[0], s[1] + p[1] / line.length, s[2] + p[0] / line.length], [x, 0, 0]);
        line.forEach((p, i) => { const q = line[(i + 1) % line.length]; face([[x - p[2], p[1], p[0]], [x + p[2], p[1], p[0]], [x + q[2], q[1], q[0]], [x - q[2], q[1], q[0]]], tint(i), m); });
        for (const s of [-1, 1]) face(line.map(p => [x + s * p[2], p[1], p[0]]), color, m);
      },
      box(x, y, z, w, h, d, color) { k.loft([[z - d / 2, y - h / 2, w / 2], [z - d / 2, y + h / 2, w / 2], [z + d / 2, y + h / 2, w / 2], [z + d / 2, y - h / 2, w / 2]], color, undefined, x); },
      beam(a, b, r, color) {
        const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p).normalize(), u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(r), v = new THREE.Vector3().crossVectors(d, u).normalize().multiplyScalar(r);
        const ring = o => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => o.clone().addScaledVector(u, i).addScaledVector(v, j).toArray()), P = ring(p), Q = ring(q), m = p.clone().add(q).multiplyScalar(.5).toArray();
        for (let i = 0; i < 4; i++) face([P[i], P[(i + 1) % 4], Q[(i + 1) % 4], Q[i]], color, m); face(P, color, m); face(Q, color, m);
      },
      ball(x, y, z, r, color, tint = () => color) {
        const P = (i, j) => { const a = j / 10 * Math.PI * 2, b = i / 7 * Math.PI; return [x + r * Math.sin(b) * Math.sin(a), y + r * Math.cos(b), z + r * Math.sin(b) * Math.cos(a)]; };
        for (let i = 0; i < 7; i++) for (let j = 0; j < 10; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; face(i ? q : [q[1], q[2], q[0]], tint(i, j), [x, y, z]); }
      },
      flat(pts, color) { face(pts, color, [0, 0, 0], true); },   // lights and glass: full colour, no shading
      mesh: () => mesh(pos, col)
    };
    return k;
  }
  function wheel(r, w, hub) {
    const k = kit(), n = 14, p = (i, q) => [q * Math.cos(i / n * Math.PI * 2), q * Math.sin(i / n * Math.PI * 2)];
    for (let i = 0; i < n; i++) {
      const [a, b] = p(i, r), [c, d] = p(i + 1, r), [e, f] = p(i, r * .62), [g, h] = p(i + 1, r * .62);
      k.flat([[-w, a, b], [w, a, b], [w, c, d], [-w, c, d]], i % 2 ? '#1a1e21' : '#33393d');
      for (const s of [-w, w]) { k.flat([[s, a, b], [s, c, d], [s, g, h], [s, e, f]], '#15181a'); k.flat([[s, e, f], [s, g, h], [s, 0, 0]], i % 2 ? hub : '#5b646a'); }
    }
    return k.mesh();
  }
  function assemble(k, wheels, jets) {
    const g = new THREE.Group(), flames = [], spin = []; g.add(k.mesh());
    wheels.forEach(([x, z, r, w, hub]) => { const m = wheel(r, w, hub); m.position.set(x, r - .05, z); spin.push([m, r]); g.add(m); });
    jets.forEach(([x, y, z, r, outer, inner]) => {
      const f = new THREE.Mesh(new THREE.ConeGeometry(r, 1, 10).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: outer, fog: false })), i = new THREE.Mesh(new THREE.ConeGeometry(r * .6, .6, 10).translate(0, .3, 0), new THREE.MeshBasicMaterial({ color: inner, fog: false }));
      f.rotation.x = Math.PI / 2; f.position.set(x, y, z); f.add(i); flames.push(f); g.add(f);
    });
    g.userData = { flames, spin }; return g;
  }

  function motorbike() {
    const k = kit(), paint = '#f07a1c', dark = '#262c30', suit = '#1c7f86', suit2 = '#155f66';
    k.loft([[.1, .1, .07], [.12, .27, .08], [-.2, .27, .08], [-.24, .1, .06]], '#59636a');                      // engine
    k.loft([[.08, .27, .07], [.02, .36, .09], [-.2, .38, .1], [-.3, .28, .08]], paint);                           // tank
    k.loft([[.5, .37, .05], [.48, .42, .06], [.1, .36, .08], [.05, .29, .07], [.3, .3, .07]], dark);              // seat
    k.loft([[.6, .36, .05], [.6, .43, .05], [.44, .43, .07], [.42, .33, .07]], paint);                            // tail
    k.loft([[-.32, .28, .09], [-.28, .46, .08], [-.4, .5, .06], [-.54, .36, .06], [-.48, .27, .07]], paint);      // fairing
    k.flat([[-.045, .37, .605], [.045, .37, .605], [.045, .42, .605], [-.045, .42, .605]], '#ff3b30');
    for (const s of [-1, 1]) {
      k.beam([s * .07, .14, .4], [s * .06, .2, 0], .022, '#8d979d');                                               // swing arm
      k.beam([s * .065, .14, -.44], [s * .055, .44, -.3], .018, '#c3cbd0');                                        // fork
      k.beam([s * .05, .46, -.28], [s * .23, .46, -.22], .016, dark);                                              // bars
      k.beam([s * .1, .4, .24], [s * .17, .3, -.06], .052, suit2); k.beam([s * .17, .3, -.06], [s * .13, .1, .14], .042, suit2); k.box(s * .13, .08, .11, .07, .06, .17, dark); // legs
      k.beam([s * .13, .61, .02], [s * .22, .52, -.08], .038, suit); k.beam([s * .22, .52, -.08], [s * .2, .47, -.22], .033, suit); k.ball(s * .2, .47, -.23, .04, dark); // arms
    }
    k.loft([[.32, .4, .1], [.3, .5, .11], [.08, .68, .14], [-.04, .64, .13], [.02, .5, .1], [.14, .38, .09]], suit);
    k.loft([[.325, .46, .015], [.3, .52, .02], [.09, .695, .02], [.08, .67, .02], [.28, .49, .02]], '#ffffff');    // stripe down the back
    k.ball(0, .755, -.07, .115, '#ffffff', (i, j) => (i > 1 && i < 4 && j > 2 && j < 7 ? '#1d2a33' : i === 1 ? paint : '#ffffff'));
    k.beam([.11, .13, .1], [.12, .2, .5], .035, '#aab4ba');
    return assemble(k, [[0, .4, .18, .055, '#c3cbd0'], [0, -.45, .18, .045, '#c3cbd0']], [[.12, .2, .53, .04, '#ffb13d', '#fffbe6']]);
  }

  function rickshaw() {
    const k = kit(), green = '#1c8f4d', yellow = '#ffc928', dark = '#23292c';
    k.loft([[.56, .07, .33], [.58, .34, .35], [-.02, .34, .35], [-.02, .07, .33]], green);                          // rear tub
    k.loft([[-.02, .07, .33], [-.02, .13, .34], [-.4, .13, .24], [-.42, .07, .22]], dark);                         // floor
    k.loft([[-.34, .08, .25], [-.3, .4, .27], [-.42, .41, .22], [-.6, .22, .12], [-.58, .1, .1]], green);          // nose
    k.box(0, .4, .34, .56, .16, .1, '#7a3b22'); k.box(0, .33, .2, .56, .06, .3, '#7a3b22');                        // bench
    k.loft([[.57, .35, .35], [.55, .62, .33], [.5, .62, .33], [.5, .35, .35]], yellow);                             // back panel
    k.flat([[-.19, .44, .578], [.19, .44, .578], [.185, .57, .566], [-.185, .57, .566]], '#2f4650');
    k.loft([[.57, .61, .345], [.5, .7, .32], [.1, .735, .31], [-.3, .72, .3], [-.44, .64, .28], [-.42, .61, .28]], yellow);  // canopy
    for (const s of [-1, 1]) {
      k.beam([s * .26, .4, -.31], [s * .275, .63, -.36], .014, dark); k.beam([s * .335, .33, .02], [s * .31, .63, .02], .014, dark);
      k.flat([[s * .2, .24, .585], [s * .3, .24, .585], [s * .3, .31, .586], [s * .2, .31, .586]], '#ff3b30'); k.flat([[s * .2, .19, .585], [s * .3, .19, .585], [s * .3, .225, .585], [s * .2, .225, .585]], '#ffb13d');
      k.beam([s * .04, .55, -.02], [s * .13, .43, -.27], .025, '#b98a5a');
      k.box(s * .355, .17, .4, .03, .1, .34, dark);                                                                   // mudguards
    }
    k.flat([[-.1, .12, .586], [.1, .12, .586], [.1, .19, .588], [-.1, .19, .588]], '#ffffff');
    k.box(0, .055, .58, .7, .04, .05, dark);
    k.loft([[.08, .3, .11], [.06, .54, .12], [-.05, .54, .11], [-.08, .3, .1]], '#c8ab7a'); k.ball(0, .61, 0, .065, '#8a5a3a', i => (i < 3 ? '#1a1614' : '#8a5a3a')); // driver
    k.beam([-.14, .43, -.28], [.14, .43, -.28], .013, dark); k.ball(0, .3, -.52, .05, '#fff3c4');
    return assemble(k, [[-.31, .4, .13, .04, '#dfe5e8'], [.31, .4, .13, .04, '#dfe5e8'], [0, -.52, .13, .04, '#dfe5e8']], [[-.2, .06, .6, .035, '#ffb13d', '#fffbe6']]);
  }

  function car() {
    const k = kit(), paint = '#d92f3c', glass = '#1d2c36';
    k.loft([[.76, .05, .33], [.79, .17, .355], [.76, .3, .345], [.5, .335, .35], [-.4, .3, .35], [-.7, .22, .32], [-.8, .13, .28], [-.76, .05, .28]], paint);
    k.loft([[.68, .3, .29], [.3, .475, .24], [.02, .505, .235], [-.16, .485, .24], [-.52, .285, .29]], glass);
    for (const s of [-1, 1]) { k.beam([s * .29, .31, .66], [s * .24, .475, .3], .016, paint); k.beam([s * .24, .475, .3], [s * .24, .485, -.16], .016, paint); k.beam([s * .24, .485, -.16], [s * .29, .29, -.51], .016, paint); k.beam([s * .335, .03, .5], [s * .335, .03, -.5], .02, '#23292c'); k.box(s * .38, .33, -.3, .07, .05, .06, paint); k.flat([[s * .14, .2, -.765], [s * .29, .215, -.715], [s * .3, .18, -.73], [s * .15, .165, -.785]], '#fff7df'); }
    k.flat([[-.32, .245, .782], [.32, .245, .782], [.325, .275, .775], [-.325, .275, .775]], '#ffd9d2');           // light bar
    k.flat([[-.11, .13, .79], [.11, .13, .79], [.11, .19, .793], [-.11, .19, .793]], '#ffffff'); k.box(0, .06, .77, .56, .05, .04, '#23292c');
    const blue = ['#4fc3ff', '#eafaff'];
    return assemble(k, [-1, 1].flatMap(s => [[s * .31, .48, .125, .05, '#dfe5e8'], [s * .31, -.5, .125, .05, '#dfe5e8']]), [[-.2, .07, .8, .035, ...blue], [.2, .07, .8, .035, ...blue]]);
  }

  // lean: how far it banks in a turn. hum: engine waveform, pitch and level
  return {
    rocket: { name: 'Rocket', build: buildShip, lean: 1, hum: ['sawtooth', 1, 1] },
    bike: { name: 'Motorbike', build: motorbike, size: .86, lean: 1.9, hum: ['sawtooth', 1.5, .8] },
    rickshaw: { name: 'Autorickshaw', build: rickshaw, lean: .6, hum: ['square', .6, .9] },
    car: { name: 'Electric car', build: car, lean: .4, hum: ['triangle', 2.4, .9] }
  };
})();
