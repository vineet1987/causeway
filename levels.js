// Tiles: .  road     -  gap      1  low block   2  tall block
//        n  tunnel through a low block          N  tunnel through a tall block
//        s  boost    b  brake    f  refill       x  burning     i  slick (no steering)
// A segment is "count row | count row ...", nearest row first. "<name" mirrors it left to right.
const SEG = {
  run: '10 .......',
  short: '4 .......',
  mid: '10 --...--',
  hop: '6 .......|3 -------|8 .......',
  leap: '8 .......|5 -------|9 .......',
  far: '10 .......|6 -------|10 .......',
  steps: '5 .......|2 -------|5 ....---|2 -------|5 ---....|2 -------|6 .......',
  weave: '6 .......|1 1111...|8 .......|1 ...1111|8 .......|1 1111...|7 .......',
  walls: '6 .......|2 22222..|10 .......|2 ..22222|10 .......',
  hurdle: '7 .......|1 1111111|10 .......|1 1111111|9 .......',
  hedge: '6 .......|1 1121211|10 .......|1 2112112|9 .......',
  tubes: '8 .......|8 2N2N2N2|7 .......',
  tube: '9 .......|9 222N222|7 .......',
  offtube: '9 .......|8 2222N22|10 .......|8 N222222|7 .......',
  arcade: '7 .......|7 n1n1n1n|4 -------|8 .......',
  rails: '5 .......|10 .--.--.|5 .......',
  split: '4 .......|9 ..---..|4 .......',
  bridge: '6 .......|14 ---.---|5 .......',
  sidebeam: '6 .......|12 -.-----|8 -.....-|12 -----.-|5 .......',
  stairs: '7 .......|7 1111111|7 2222222|5 -------|10 .......',
  roofs: '7 .......|6 1111111|3 -------|6 1111111|3 -------|8 .......',
  towers: '7 .......|5 -11111-|4 -------|5 --222--|5 -------|9 .......',
  islands: '4 .......|3 -------|4 ...----|3 -------|4 --...--|3 -------|4 ----...|3 -------|7 .......',
  stones: '5 .......|3 -------|3 --...--|4 -------|3 --...--|4 -------|3 --...--|3 -------|7 .......',
  embers: '5 .......|1 ..xxx..|6 .......|1 xx...xx|6 .......|1 ..xxx..|6 .......',
  fire: '7 .......|3 xxxxxxx|9 .......',
  coals: '5 .......|8 x..x..x|8 .xx.xx.|5 .......',
  boost: '5 .......|3 .sssss.|3 .......|8 -------|12 .......',
  slam: '4 .......|3 ..sss..|6 .......|2 2221222|10 .......',
  drag: '5 .......|4 bbb.bbb|6 .......|3 -------|7 .......',
  ice: '6 .......|9 -iiiii-|7 .......',
  icehop: '7 .......|7 ..iii..|3 -------|6 ..iii..|7 .......',
  fuel: '4 .......|4 .fffff.|5 .......',
  fuelside: '4 .......|4 f1111..|8 .......',
  drift: '4 .......|5 ....---|5 -....--|5 --....-|5 ---....|5 .......',
  holes: '4 .......|2 .-.-.-.|3 .......|2 -.-.-.-|3 .......|2 .-.-.-.|5 .......',
  gate: '7 .......|1 222.222|11 .......|1 2.22222|12 .......|1 2222.22|7 .......',
  finish: '8 .......|6 --...--'
};
const WORLDS = ['Tidelight', 'Rustfall', 'Icerim', 'Umbra'];
// g: gravity (19 is normal), tight: how little air and fuel you get to spare
const ROADS = [
  { w: 0, name: 'First light',   g: 19, tight: .5,  s: 'run hop run split hop weave run steps short leap finish' },
  { w: 0, name: 'Low tide',      g: 19, tight: .5,  s: 'run weave hurdle mid hop tubes drift hop fuel hurdle steps finish' },
  { w: 0, name: 'Breakwater',    g: 19, tight: .55, s: 'run hurdle boost rails leap arcade fuel <drift walls stairs hop finish' },
  { w: 1, name: 'Oxide',         g: 23, tight: .55, s: 'run embers hop fire hedge <steps fuel tube coals leap finish' },
  { w: 1, name: 'Kiln road',     g: 23, tight: .55, s: 'run fire walls hop embers roofs fuelside fire islands boost run tubes finish' },
  { w: 1, name: 'Slagworks',     g: 25, tight: .6,  s: 'run gate <coals hop hedge drag fuel offtube fire <islands gate embers finish' },
  { w: 2, name: 'Thin ice',      g: 14, tight: .5,  s: 'run ice far drift hurdle fuel icehop leap towers weave finish' },
  { w: 2, name: 'Floe field',    g: 14, tight: .55, s: 'run stones ice <islands stairs fuel icehop walls far bridge roofs finish' },
  { w: 2, name: 'Whiteout',      g: 13, tight: .6,  s: 'run holes icehop offtube far roofs fuel <drift ice towers stones gate finish' },
  { w: 3, name: 'Eclipse',       g: 19, tight: .6,  s: 'run bridge steps gate leap sidebeam fuel arcade fire holes boost tubes finish' },
  { w: 3, name: 'Needle',        g: 21, tight: .62, s: 'run slam bridge islands <offtube fuelside coals stones <sidebeam roofs fuel hedge bridge finish' },
  { w: 3, name: 'Endspan', g: 19, tight: .65, s: 'run boost gate stones embers stairs fuel icehop <offtube fire <islands slam fuelside sidebeam holes arcade boost bridge finish' }
];
// "3 .......|2 -------" -> array of row strings
const unpack = str => str.split('|').flatMap(p => { const [k, row] = p.split(' '); return Array(+k).fill(row); });
const flip = row => [...row].reverse().join('');
// Tank and air are sized to the longest stretch between refills
function fit(r) {
  let last = 0, longest = 0;
  r.rows.forEach((x, i) => { if (x.includes('fffff')) { longest = Math.max(longest, i - last); last = i; } });
  longest = Math.max(longest, r.rows.length - last) * TL;
  r.range = longest * (2 - r.tight);
  r.air = longest / (VMAX * r.tight) + 4;
  return r;
}
for (const r of ROADS) {
  r.rows = r.s.split(' ').flatMap(n => { const rows = unpack(SEG[n.replace('<', '')]); return n[0] === '<' ? rows.map(flip) : rows; });
  fit(r);
}
// Clean-run times from the solver, padded by a quarter. Beating one earns the star.
[17.3, 23.6, 25.6, 21.4, 26.3, 31.5, 24.8, 29.1, 32.8, 29.3, 34.8, 47.4].forEach((t, i) => (ROADS[i].par = t * 1.25));
// Recorded inputs for the menu's demo flight on road 1: one letter per 12 physics steps
const DEMO = 'aaaaaaaaaaaaaaaaaaaaaaaaaabaaaaaaaaaaaaaaaaaaaaabaaaccccaaaaaaaaaabaaaaaaaaaaaabaaaaaaaaaaaaaaabaaaaaaaaaaaaaaaaaaaafaaaaaanmgmmeeabaaaaaaaaaaaaaaaaaabaaaaaaaaaaaaaaaaaaaaaaa';
