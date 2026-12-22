// People who do something, on top of the walkers in campus-spots.mjs. Tools/preview.mjs writes them
// to Life.json (`crowd`, `signal`, `boxes`, `ball`); the web page and Unity play the same data.
//   walk   to and fro along a line        cross  waits for the green light, then dashes into the campus
//   stay   one place, one pose            chase  runs after the ball
// People with `room` are inside a building (life.rooms, counted from 1) and only shown to someone nearby.
import {readPart} from './campus-data.mjs';
import {survey} from './campus-rooms.mjs';
import {SPOTS} from './campus-spots.mjs';

const KIND = {walk: 0, run: 1, phone: 2, sit: 3, idle: 5, lunch: 6, gym: 7, talk: 8, seat: 9}; // sets of 48 poses
// lines (x, z), how many people; `side` by side when true
const ROUTES = [
  [[[-232, 126], [-150, 126]], 2], [[[-156.5, 165], [-156.5, 228]], 2, true],                                         // 北地区
  [[[108.5, 128], [113, 68]], 2], [[[100, 58], [182, 54]], 2, true], [[[185, 141], [128, 127]], 2], [[[180, 130], [180, 64]], 1], // 図書館・Taki Plaza
  [[[28, 31.5], [86, 24]], 2, true], [[[128, 40], [119.5, -10]], 2],                                              // 芝生・東側
  [[[19, 12], [13, -34], [9, -52]], 2], [[[-5.5, -33.4], [-54, -30]], 2, true], [[[-78, 32], [-78, -18]], 1], [[[-18, 66], [-62, 66]], 2], // 西地区
  [[[4, -150], [70, -156], [136, -162]], 3], [[[6, -206.5], [72, -211]], 1], [[[133, -178], [129.5, -240], [128, -280]], 1], [[[-6, -200], [8, -263]], 1], // 南地区
];
// Inside: the area to look at, the height of the floor, and how many people sit, stand and talk (groups), look at
// something and walk. Only furnished rooms: empty ones stay empty. campus-rooms.mjs finds the seats and the free floor, so nobody has to be placed by hand.
const ROOMS = [
  {name: 'Taki Plaza 1F', x: [118, 168], z: [60, 115], y: 0, sit: 19, talk: 5, look: 4, walk: 10},
  {name: 'Taki Plaza B1F', x: [118, 168], z: [60, 115], y: -3.4, sit: 11, talk: 5, look: 5, walk: 10},
  {name: '本館の玄関', x: [74, 101], z: [-76, -50], y: .1, talk: 3, look: 3, walk: 5},
  {name: '本館 1F', x: [10, 151], z: [-158, -50], y: .1, talk: 5, look: 3, walk: 14, far: 30},
  {name: '本館 2F', x: [10, 151], z: [-158, -50], y: 4.6, talk: 2, walk: 7, far: 30},
  {name: '本館 B1F', x: [10, 151], z: [-158, -50], y: -4, talk: 2, walk: 7, far: 30},
  {name: '第一食堂', x: [10, 31], z: [-110, -66], y: -3.8, eat: 64, walk: 5},
  {name: '博物館', x: [147, 197], z: [145, 176], y: -4, talk: 1, look: 9, walk: 4},
];
const TRACK = [[-212, 28], [-211.6, 0], [-206, -35], [-203, -76]];
const SIGNAL = {period: 34, walk: [0, 11, 17, 27], car: [0, 13, 15, 17, 30, 32]}; // s, for both directions: people green from, to (the last 3 s blink); cars green, yellow, red from
const BENCHES = [[101.1, 48.6], [113.9, 46.3], [98.8, 35.8], [111.6, 33.5], [96.5, 23], [109.3, 20.7], [94.2, 10.2], [107, 7.9], [92, -2.6], [104.8, -4.9]]; // cherry trees with a bench on both sides
const LUNCH = [[6, 1, -.75], [6, 1, .25], [6, -1, .4], [7, 1, -.3], [7, 1, .7], [4, 1, 0], [4, -1, -.8], [4, -1, .2], [5, 1, .6], [8, 1, -.5], [2, 1, .1], [3, -1, .5]]; // tree, side, place on the bench
const COATS = ['b64f39', '347975', 'e6ae44', '375779', '88719c', '506348', 'd9d4c7', 'c9718a', '4a4e57', '7fa3c7'], TROUSERS = [['24394b', '304354'], ['4b4038', '5a4d43'], ['2b2d33', '383b42'], ['6b7280', '7b828f'], ['8a7a5c', '97876a']], HAIR = ['392f2c', '1f1b1a', '5b4030', '2c2626'];

let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)], r2 = v => Math.round(v * 100) / 100;
const clothes = () => [pick(COATS), ...pick(TROUSERS), pick(HAIR), rnd() < .6 ? pick(['334557', '7a3b34', '3f5a46', '2b2d33']) : '']; // coat, thighs, shins, hair, bag
let dressed = 0; const dress = () => [COATS[dressed++ * 3 % COATS.length], ...clothes().slice(1)]; // neighbours in other colours
const sport = coat => [coat, '2b2d33', 'dfae89', pick(HAIR), ''];

// ---------------------------------------------------------------- new poses (18 body parts: x, y, z, pitch, yaw)
function pose({y = .797, z = 0, lean = .03, nod = lean, look = 0, arms, legs}) {
  const up = (p, a, d) => [p[0], p[1] + Math.cos(a) * d, p[2] + Math.sin(a) * d], down = (p, a, d) => [p[0], p[1] - Math.cos(a) * d, p[2] - Math.sin(a) * d];
  const hip = [0, y, z], out = [], put = (p, a, w = 0) => out.push(...[...p, a, w].map(v => Math.round(v * 1e4) / 1e4));
  const chest = up(hip, lean, .32), head = up(up(hip, lean, .6), nod, .16), h = up(head, nod, .014);
  const eye = s => [s * .067 * Math.cos(look) + .135 * Math.sin(look), h[1] - .135 * Math.sin(nod), h[2] + .135 * Math.cos(nod) * Math.cos(look) - s * .067 * Math.sin(look)];
  put(chest, lean); put(head, nod, look); put(up(head, nod, .14), nod, look); put([0, chest[1] + .18 * Math.sin(lean), chest[2] - .18 * Math.cos(lean)], lean);
  for (const [k, s] of [[0, -1], [1, 1]]) {
    put(eye(s), nod, look);
    const [t, b] = legs[k], top = [s * .106, y, z], knee = down(top, t, .345), foot = down(knee, b, .335); put(down(top, t, .174), t); put(down(knee, b, .168), b); put([foot[0], foot[1], foot[2] + .05], 0);
    const [a, e, inn = 0] = arms[k], sh = up([s * .276, y, z], lean, .53), el = down(sh, a, .3), fore = down(el, e, .129), hand = down(el, e, .258);
    put(down(sh, a, .147), a); put([fore[0] - s * inn * .5, fore[1], fore[2]], e, -s * inn * 2); put([hand[0] - s * inn, hand[1], hand[2]], e);
  }
  return {p: out};
}
const wave = t => Math.sin(t * 2 * Math.PI), ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, mix = (a, b, f) => a + (b - a) * f;
const POSES = [
  t => ({lean: .03 + .01 * wave(t), look: .5 * ease(wave(t) * 2) - .35 * ease(-wave(t) * 2), arms: [[-.05, -.2], [-.05, -.2]], legs: [[0, 0], [.02, .02]]}), // idle
  t => { const f = t < .75 ? ease(Math.min(t, .75 - t) * 5) : 0; // lunch on a bench: from the lap to the mouth
    return {y: .54, lean: mix(.12, .05, f), nod: mix(.3, .06, f), arms: [[-.45, -1.45, .16], [mix(-.5, -.95, f), mix(-1.5, -2.75, f), mix(.1, .2, f)]], legs: [[-1.22, -.06], [-1.2, .04]]}; },
  t => { const u = ease(1 - Math.abs(t * 4 % 2 - 1)); // stretching: arms up, then bend forward
    return t > .5 ? {lean: mix(.03, 1.15, u), z: -.12 * u, arms: [[-.1, -.1], [-.1, -.1]], legs: [[-.04, 0], [-.04, 0]]} : {lean: -.06 * u, arms: [[-3 * u, -3.05 * u], [-3 * u, -3.05 * u]], legs: [[0, 0], [0, 0]]}; },
  t => { const f = ease(wave(t) * 1.6), g = ease(wave(t + .4) * 1.6); // talking: one hand, then the other
    return {lean: .02 + .02 * wave(t), nod: .04 + .06 * wave(t * 3), look: .18 * wave(t + .2), arms: [[mix(-.08, -.35, g), mix(-.25, -1.75, g), .05], [mix(-.08, -.4, f), mix(-.25, -1.9, f), .05]], legs: [[-.03, .02], [.05, .06]]}; },
  t => { const u = ease(wave(t) * 2.5 - 1); // on a chair with a telephone; now and then a look around
    return {y: .54, lean: -.04, nod: mix(.34, .02, u), look: .5 * u, arms: [[-.42, -1.5, .17], [-.5, -1.62, .12]], legs: [[-1.24, -.1], [-1.22, .06]]}; },
];

// ---------------------------------------------------------------- height of the ground: the highest surface below `top`
function heights({layout, data}, asked) {
  const cells = new Map(); for (const q of asked) { q.y = -1e9; const k = Math.floor(q.x / 4) * 4096 + Math.floor(q.z / 4); cells.has(k) ? cells.get(k).push(q) : cells.set(k, [q]); }
  for (const p of layout.parts) {
    if (p.walk === false || p.mat < 0 || p.group === 'Landscape/Underlay') continue;
    const {pos: v, idx} = readPart(p, data);
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = v[b] - v[a], uz = v[b + 2] - v[a + 2], wx = v[c] - v[a], wz = v[c + 2] - v[a + 2], d = ux * wz - uz * wx; if (d > -1e-7) continue; // faces up
      const x0 = Math.min(v[a], v[b], v[c]), x1 = Math.max(v[a], v[b], v[c]), z0 = Math.min(v[a + 2], v[b + 2], v[c + 2]), z1 = Math.max(v[a + 2], v[b + 2], v[c + 2]);
      for (let i = Math.floor(x0 / 4); i <= Math.floor(x1 / 4); i++) for (let j = Math.floor(z0 / 4); j <= Math.floor(z1 / 4); j++) for (const q of cells.get(i * 4096 + j) ?? []) {
        const px = q.x - v[a], pz = q.z - v[a + 2], f = (px * wz - pz * wx) / d, g = (ux * pz - uz * px) / d; if (f < -1e-5 || g < -1e-5 || f + g > 1.00001) continue;
        const y = v[a + 1] + f * (v[b + 1] - v[a + 1]) + g * (v[c + 1] - v[a + 1]); if (y < q.top && y > q.y) q.y = y;
      }
    }
  }
  for (const q of asked) if (q.level !== undefined && !(Math.abs(q.y - q.level) < .35)) q.y = q.level; // a gap in the floor of a room
  for (const q of asked) if (q.y < -100) { // a hairline gap between two surfaces
    const near = asked.find(o => o.y > -100 && Math.hypot(o.x - q.x, o.z - q.z) < 1.5); if (!near) throw Error(`no ground at ${r2(q.x)}, ${r2(q.z)}`); q.y = near.y;
  }
}

export function populate(campus, life) {
  const crowd = [], asked = [], at = (x, z, top = 2.5) => { const q = {x, z, top}; asked.push(q); return q; };
  // a line with a point every metre or so, `side` metres to its right
  const line = (points, side = 0) => {
    const out = [];
    points.forEach(([x, z], i) => { const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); points[i] = [x, z, x + side * (b[1] - a[1]) / l, z - side * (b[0] - a[0]) / l]; });
    for (let i = 1; i < points.length; i++) { const [, , x, z] = points[i - 1], [, , u, w] = points[i], n = Math.ceil(Math.hypot(u - x, w - z)); for (let k = i > 1 ? 1 : 0; k <= n; k++) out.push(at(x + (u - x) * k / n, z + (w - z) * k / n)); }
    return out;
  };
  const copy = p => p.map(q => [...q]);
  for (const [points, count, pair] of ROUTES) {
    const phase = rnd() * 2, speed = r2(1.1 + rnd() * .3);
    for (let k = 0; k < count; k++) crowd.push({act: 'walk', kind: rnd() < .3 ? KIND.phone : KIND.walk, path: line(copy(points), pair ? k * .9 - .45 : k * .7 - .35), speed: pair ? speed : r2(1.1 + rnd() * .3), phase: r2(pair ? phase : phase + k * .9), look: clothes()});
  }
  for (let k = 0; k < 4; k++) crowd.push({act: 'walk', kind: KIND.run, path: line(copy(TRACK), k * .9 - 1), speed: r2(3 + k * .25), phase: r2(k * .45), look: sport(['d9d4c7', 'c8102e', '7fa3c7', 'e6ae44'][k])});

  // main gate: two groups take turns, one for every green light. They pass between the red blocks and go to the museum.
  for (let k = 0; k < 14; k++) {
    const n = k % 7, wait = [182.2 + n % 4 * 1.15 + (n > 3 ? .5 : 0), 190.2 + (n > 3 ? 1.15 : 0) + rnd() * .25], gap = n % 2 ? 186.2 : 184.1, s = (n % 3 - 1) * .5;
    const a = line([[167 + n * .3, 191 + n * .35], wait]), b = line([wait, [gap - .4, 179], [gap, 175], [186.2 + s * .4, 171.5], [187.9 + s * .5, 165], [189.6 + s, 156], [187 + s, 147.5], [170, 142.6 + s], [167.5, 149]]);
    crowd.push({act: 'cross', kind: KIND.run, path: [...a, ...b.slice(1)], stop: a.length - 1, wait: r2(3 + n * 1.7 % 9), delay: r2(.35 + (n > 3 ? .7 : 0) + rnd() * .5), dash: 46, speed: r2(3.7 + rnd() * .9), period: SIGNAL.period * 2, shift: k < 7 ? 0 : SIGNAL.period, look: clothes()});
  }
  const stay = (x, z, kind, yaw, more) => crowd.push({act: 'stay', kind, spot: at(x, z), x, z, yaw: r2(yaw), rate: .16, phase: 0, look: sport(pick(COATS)), ...more});
  const d = [.1697, .9855];
  for (const [t, s, off] of LUNCH) { // on the benches, with their backs to the tree
    const x = BENCHES[t][0] + s * d[0] * 2.46 + off * d[1], z = BENCHES[t][1] + s * d[1] * 2.46 - off * d[0];
    stay(x, z, KIND.lunch, Math.atan2(s * d[0], s * d[1]) + (rnd() - .5) * .3, {spot: at(x + s * d[0] * .75, z + s * d[1] * .75), fair: true, rate: r2(.16 + rnd() * .08), phase: r2(rnd()), look: clothes(),
      hold: [{part: 17, at: [0, -.03, .07], size: [.09, .08, .09], color: pick(['f7f4ea', 'e8b04a', 'd98c5f'])}, {part: -1, at: [-.02, .7, .3], size: [.24, .07, .17], color: pick(['2b2d33', '8c2f2b', 'c9b458', '3f6f8c'])}]});
  }
  // sports ground: a ball that wanders over the pitch with players after it, two keepers, and people warming up
  const ball = {x: -138.6, z: -13.6, w: 15, d: 25, rate: .11, size: .24, spot: at(-138.6, -13.6)};
  const after = [[.12, 0, 0], [.7, 1.6, .8], [1, -1.7, -.4], [1.6, 3, -2], [2, -3.4, 1.6], [2.7, 5.5, 4], [3.1, -6, -4.5], [3.8, .6, 7]]; // seconds behind the ball, offset
  after.forEach(([lag, x, z], k) => crowd.push({act: 'chase', kind: KIND.run, lag, x, z, look: k % 2 ? ['f2f2ee', '1f2a44', 'dfae89', pick(HAIR), ''] : ['c8102e', 'f2f2ee', 'dfae89', pick(HAIR), '']}));
  stay(-139.2, -58.5, KIND.idle, 0, {look: sport('e6ae44')}); stay(-139, 31.5, KIND.idle, Math.PI, {look: sport('7fb069')});
  for (let k = 0; k < 6; k++) stay(-186 + k % 3 * 2.4, 8 + Math.floor(k / 3) * 2.6, KIND.gym, 0);
  stay(-183.6, 14.6, KIND.gym, Math.PI); stay(-103.5, -22, KIND.sit, -1.4, {fair: true}); stay(-103.2, -20.6, KIND.sit, -1.8, {fair: true});

  // inside the buildings
  life.rooms = [];
  for (const o of ROOMS) {
    const s = survey(campus, o), room = life.rooms.push({name: o.name, x: (o.x[0] + o.x[1]) / 2, y: r2(s.y), z: (o.z[0] + o.z[1]) / 2, w: o.x[1] - o.x[0], d: o.z[1] - o.z[0], far: o.far ?? 45}), from = crowd.length;
    const here = (x, z) => Object.assign(at(x, z, s.y + .3), {level: s.y}), inside = {room}, free = [...s.seats], use = i => { const [x, z] = s.place(i); s.block(x, z); return [x, z]; };
    // nobody stands close to a camera spot or in the middle of its view
    const views = Object.values(SPOTS).filter(([p]) => Math.abs(p[1] - 1.7 - s.y) < 2), clear = i => { const [x, z] = s.place(i); return views.every(([p, q]) => { const l = Math.hypot(q[0] - p[0], q[2] - p[2]), a = ((x - p[0]) * (q[0] - p[0]) + (z - p[2]) * (q[2] - p[2])) / l, b = Math.abs((x - p[0]) * (q[2] - p[2]) - (z - p[2]) * (q[0] - p[0])) / l; return Math.hypot(a, b) > 4 && !(a > 0 && a < 9 && b < 1.2 + a * .15); }); };
    // friends sit together: a seat, and then the ones next to it
    for (let left = (o.sit ?? 0) + (o.eat ?? 0); left > 0 && free.length;) {
      const first = pick(free), group = free.sort((a, b) => Math.hypot(a.x - first.x, a.z - first.z) - Math.hypot(b.x - first.x, b.z - first.z)).splice(0, Math.min(left, 1 + Math.floor(rnd() * (o.eat ? 4 : 2.4))));
      for (const q of group) {
        left--; const back = q.sofa ? .1 : .02, tray = pick(['c98d4e', '8c4a35', 'd9d4c7']);
        stay(q.x - Math.sin(q.yaw) * back, q.z - Math.cos(q.yaw) * back, o.eat ? KIND.lunch : KIND.seat, q.yaw + (rnd() - .5) * .12, {...inside, look: dress().with(4, ''), spot: {y: s.y + q.up - .45}, rate: r2((o.eat ? .16 : .06) + rnd() * .06), phase: r2(rnd()),
          hold: o.eat ? [{part: -1, at: [0, r2(1.2 - q.up), .44], size: [.38, .02, .27], color: tray}, {part: -1, at: [.07, r2(1.24 - q.up), .45], size: [.13, .06, .13], color: 'f4f1e8'}, {part: 17, at: [0, -.02, .08], size: [.02, .02, .16], color: '6b4a2f'}]
            : [{part: 17, at: [-.06, .03, .06], size: [.08, .13, .02], color: '1c1f26'}]});
      }
    }
    s.measure();
    for (let k = 0; k < (o.talk ?? 0); k++) {
      let spots = s.cells(6).filter(clear); if (!spots.length) spots = s.cells(4).filter(clear); if (!spots.length) break;
      const [x, z] = use(pick(spots)), n = rnd() < .4 ? 3 : 2, turn = rnd() * 6.28, r = n === 3 ? .62 : .5;
      for (let j = 0; j < n; j++) { const a = turn + j / n * 2 * Math.PI, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; stay(px, pz, KIND.talk, a + Math.PI, {...inside, look: dress(), spot: here(px, pz), rate: r2(.13 + rnd() * .08), phase: r2(rnd())}); s.block(px, pz); }
      s.measure();
    }
    for (let k = 0; k < (o.look ?? 0); k++) {
      const spots = s.cells(3).filter(i => (s.gap[i] === 3 || s.gap[i] === 4) && clear(i)); if (!spots.length) break;
      const i = pick(spots), yaw = s.nearest(i), [x, z] = use(i); stay(x, z, KIND.idle, yaw, {...inside, look: dress(), spot: here(x, z), rate: r2(.08 + rnd() * .06), phase: r2(rnd())}); s.measure();
    }
    for (let k = 0, tries = 0; k < (o.walk ?? 0) && tries < 60; tries++) {
      const ends = s.cells(3).filter(clear), a = pick(ends), b = pick(ends), [p, q] = [s.place(a), s.place(b)]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 9) continue;
      const points = s.way(a, b); if (!points) continue;
      const path = []; points.forEach(([x, z], i) => { if (!i) return path.push(here(x, z)); const [u, w] = points[i - 1], n = Math.ceil(Math.hypot(x - u, z - w)); for (let j = 1; j <= n; j++) path.push(here(u + (x - u) * j / n, w + (z - w) * j / n)); });
      if (path.length > 90) continue;
      crowd.push({act: 'walk', kind: rnd() < .25 ? KIND.phone : KIND.walk, path, speed: r2(.95 + rnd() * .35), phase: r2(rnd() * 2), ...inside, look: dress()}); k++;
    }
    console.log(' ', o.name, crowd.length - from, 'people,', s.seats.length, 'seats');
  }

  // traffic lights: the lamps of the scene, plus one that faces the people who wait
  const lamps = [], lamp = (axis, who, color, p, size) => lamps.push({axis, who, color, at: p, size}), flat = (k, a, t) => { const s = [a, a, a]; s[k] = t; return s; };
  for (const [axis, x, z, k] of [[0, 185.6, 192.1, 2], [0, 204, 179.3, 2], [1, 200.9, 196.6, 0], [0, 189.9, 175.9, 0]]) { lamp(axis, 'walk', 'g', [x, 2.03, z], flat(k, .25, .1)); lamp(axis, 'walk', 'r', [x, 2.36, z], flat(k, .25, .1)); }
  for (const [axis, k, ...p] of [[0, 2, [185.9, 189], [186.3, 189.1], [186.7, 189.2]], [1, 0, [197.9, 197.3], [197.9, 196.9], [197.9, 196.5]], [0, 2, [204.1, 182.3], [203.7, 182.3], [203.3, 182.2]], [1, 0, [193, 175.9], [192.9, 176.3], [192.9, 176.7]]]) p.forEach(([x, z], i) => lamp(axis, 'car', 'gyr'[i], [x, 4.4, z], flat(k, .27, .12)));
  const post = at(181.4, 177.5);

  heights(campus, asked);
  const odd = [];
  for (const e of crowd) {
    if (e.path) {
      const p = e.path, L = [0]; for (let i = 1; i < p.length; i++) { L.push(L[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z)); if (Math.abs(p[i].y - p[i - 1].y) > .45) odd.push(`${e.act} step of ${r2(p[i].y - p[i - 1].y)} m at ${r2(p[i].x)}, ${r2(p[i].z)}`); }
      if (e.act === 'cross') { const need = L[e.stop] / 1.3 + e.wait + e.delay + e.dash / e.speed + (L.at(-1) - L[e.stop] - e.dash) / 1.3; if (need > e.period) odd.push(`cross needs ${r2(need)} s of ${e.period}`); e.stop = r2(L[e.stop]); }
      e.path = p.flatMap(q => [r2(q.x), r2(q.y), r2(q.z)]);
    }
    if (e.spot) { e.at = [r2(e.x), r2(e.spot.y), r2(e.z)]; delete e.spot; delete e.x; delete e.z; }
    e.look = e.look.join();
  }
  ball.y = r2(ball.spot.y); delete ball.spot;
  const [x, y, z] = [post.x, post.y, post.z];
  lamp(0, 'walk', 'r', [x, r2(y + 2.5), z + .13], [.22, .22, .05]); lamp(0, 'walk', 'g', [x, r2(y + 2.18), z + .13], [.22, .22, .05]);
  life.poses.length = 5 * 48; for (const f of POSES) for (let i = 0; i < 48; i++) life.poses.push(pose(f(i / 48)));
  Object.assign(life, {crowd, ball, signal: {...SIGNAL, lamps}, boxes: [{at: [x, r2(y + 1.3), z - .1], size: [.11, 2.6, .11], color: '3c4143'}, {at: [x, r2(y + 2.34), z], size: [.34, .7, .22], color: '23282a'}]});
  return {people: life.walks.length + crowd.length, odd};
}
