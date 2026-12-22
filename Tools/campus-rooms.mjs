// Finds out where people can be inside a building: the free floor of one storey, the seats on it, and
// ways between two places that keep clear of walls and furniture. Used by campus-people.mjs.
import {readPart} from './campus-data.mjs';
const S = .25, V = .2, FINE = .1; // size of a floor cell, height of a layer, cell of the seat search (m)

let cache;
function solids({layout, data}) {
  return cache ??= layout.parts.filter(p => p.mat >= 0 && !/Underlay|Trees/.test(p.group)).map(p => {
    const {pos, idx} = readPart(p, data), box = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
    for (let i = 0; i < pos.length; i++) { const k = i % 3 * 2; if (pos[i] < box[k]) box[k] = pos[i]; if (pos[i] > box[k + 1]) box[k + 1] = pos[i]; }
    return {pos, idx, box};
  });
}

// The height within 0.4 m of `y` that has the largest flat area.
function level(parts, x0, x1, z0, z1, y) {
  const area = new Float64Array(44);
  for (const {pos: v, idx, box: b} of parts) if (b[1] > x0 && b[0] < x1 && b[5] > z0 && b[4] < z1 && b[3] > y - .4 && b[2] < y + .4) for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, e = idx[t + 1] * 3, c = idx[t + 2] * 3, x = (v[a] + v[e] + v[c]) / 3, z = (v[a + 2] + v[e + 2] + v[c + 2]) / 3, h = v[a + 1] - y;
    if (Math.abs(h) < .4 && x > x0 && x < x1 && z > z0 && z < z1 && Math.abs(v[e + 1] - v[a + 1]) < .02 && Math.abs(v[c + 1] - v[a + 1]) < .02) area[Math.round((h + .4) / .02)] += Math.max(0, (v[e + 2] - v[a + 2]) * (v[c] - v[a]) - (v[e] - v[a]) * (v[c + 2] - v[a + 2])) / 2;
  }
  return y - .4 + area.indexOf(Math.max(...area)) * .02;
}
// room: {x: [from, to], z: [from, to], y: height of the floor, roughly}
export function survey(campus, {x: [x0, x1], z: [z0, z1], y: guess}) {
  const y = level(solids(campus), x0, x1, z0, z1, guess);
  const nx = Math.ceil((x1 - x0) / S), nz = Math.ceil((z1 - z0) / S), y0 = y - .3, ny = 80, vox = new Uint8Array(nx * nz * ny); // 1 something, 2 something flat
  const fx = Math.ceil((x1 - x0) / FINE), fz = Math.ceil((z1 - z0) / FINE), pads = [], rest = new Uint8Array(fx * fz), lean = new Float32Array(fx * fz); // rest: 1 table, 4 wall; lean: area to lean on
  for (const {pos: v, idx, box: b} of solids(campus)) {
    if (b[1] < x0 || b[0] > x1 || b[5] < z0 || b[4] > z1 || b[3] < y0 || b[2] > y0 + ny * V) continue;
    for (let t = 0; t < idx.length; t += 3) {
      const A = idx[t] * 3, B = idx[t + 1] * 3, C = idx[t + 2] * 3;
      if (Math.max(v[A], v[B], v[C]) < x0 || Math.min(v[A], v[B], v[C]) > x1 || Math.max(v[A + 2], v[B + 2], v[C + 2]) < z0 || Math.min(v[A + 2], v[B + 2], v[C + 2]) > z1 || Math.max(v[A + 1], v[B + 1], v[C + 1]) < y0) continue;
      const e = [0, 1, 2].map(k => v[B + k] - v[A + k]), f = [0, 1, 2].map(k => v[C + k] - v[A + k]);
      const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n); if (!l) continue;
      const flat = Math.abs(n[1]) / l > .8, low = Math.min(v[A + 1], v[B + 1], v[C + 1]) < y + 1, size = Math.max(Math.hypot(...e), Math.hypot(...f), Math.hypot(e[0] - f[0], e[1] - f[1], e[2] - f[2]));
      const top = v[A + 1] - y; if (top > .33 && top < .54 && n[1] / l > .99 && size < 5) pads.push([A, B, C].map(k => [v[k], v[k + 1], v[k + 2]]));
      const m = Math.max(1, Math.min(1500, Math.ceil(size / (low && size < 4 ? FINE * .7 : S * .7))));
      for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) {
        const px = v[A] + (e[0] * i + f[0] * j) / m - x0, py = v[A + 1] + (e[1] * i + f[1] * j) / m, pz = v[A + 2] + (e[2] * i + f[2] * j) / m - z0;
        const a = Math.floor(px / S), w = Math.floor(pz / S), h = Math.floor((py - y0) / V); if (a < 0 || w < 0 || h < 0 || a >= nx || w >= nz || h >= ny) continue;
        vox[(h * nz + w) * nx + a] |= flat ? 2 : 1;
        const k = Math.floor(pz / FINE) * fx + Math.floor(px / FINE), up = py - y;
        if (flat && up > .62 && up < 1.05) rest[k] |= 1; else if (!flat && up > .56 && up < 1) lean[k] += l / (m + 1) / (m + 2); else if (!flat && up > 1.15 && up < 1.7) rest[k] |= 4;
      }
    }
  }
  const at = (h, w, a) => vox[(h * nz + w) * nx + a], open = new Uint8Array(nx * nz);
  for (let w = 0; w < nz; w++) for (let a = 0; a < nx; a++) {
    let floor = false; for (let h = 0; h <= 3; h++) floor ||= (at(h, w, a) & 2) > 0; if (!floor) continue;
    let free = true, roof = false; for (let h = 3; h <= 11; h++) free &&= !at(h, w, a) || h === 3 && at(h, w, a) === 2; for (let h = 12; h < ny; h++) roof ||= at(h, w, a) > 0;
    if (free && roof) open[w * nx + a] = 1;
  }
  // distance to the next obstacle, in cells
  const gap = new Uint8Array(nx * nz);
  const measure = () => { for (let i = 0; i < open.length; i++) gap[i] = open[i] ? 9 : 0; for (let r = 1; r < 9; r++) for (let w = 0; w < nz; w++) for (let a = 0; a < nx; a++) { const i = w * nx + a; if (gap[i] < r) continue; let g = 9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) g = Math.min(g, w + q < 0 || a + p < 0 || w + q >= nz || a + p >= nx ? 0 : gap[(w + q) * nx + a + p] + 1); if (g < gap[i]) gap[i] = g; } };
  measure();
  // the largest area that is connected
  const part = new Int32Array(nx * nz).fill(-1); let best = [-1, 0], parts = 0;
  for (let s = 0; s < open.length; s++) if (gap[s] >= 2 && part[s] < 0) {
    const list = [s]; part[s] = parts; for (let k = 0; k < list.length; k++) { const i = list[k], a = i % nx; for (const j of [a > 0 ? i - 1 : -1, a < nx - 1 ? i + 1 : -1, i - nx, i + nx]) if (j >= 0 && j < open.length && gap[j] >= 2 && part[j] < 0) { part[j] = parts; list.push(j); } }
    if (list.length > best[1]) best = [parts, list.length]; parts++;
  }
  const place = i => [x0 + (i % nx + .5) * S, z0 + (Math.floor(i / nx) + .5) * S], index = (x, z) => { const a = Math.floor((x - x0) / S), w = Math.floor((z - z0) / S); return a < 0 || w < 0 || a >= nx || w >= nz ? -1 : w * nx + a; };
  const usable = (i, g = 2) => i >= 0 && gap[i] >= g && part[i] === best[0];

  // seats: patches of the size of a chair or a sofa with something to lean on behind them
  const seats = [], owner = new Map(), root = pads.map((_, i) => i), find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  pads.forEach((t, i) => { for (const q of t) { const key = q.map(c => Math.round(c * 50)).join(); if (owner.has(key)) root[find(i)] = find(owner.get(key)); else owner.set(key, i); } });
  const tops = new Map(); pads.forEach((t, i) => { const k = find(i); tops.has(k) ? tops.get(k).push(...t) : tops.set(k, [...t]); });
  const pieces = [...tops.values()].map(points => {
    // the smallest rectangle around it, one side along one of the edges
    let best = null;
    for (let i = 0; i < Math.min(points.length, 60); i++) {
      const p = points[i], q = points[i % 3 === 2 ? i - 2 : i + 1], l = Math.hypot(q[0] - p[0], q[2] - p[2]); if (l < .1) continue;
      const u = [(q[0] - p[0]) / l, (q[2] - p[2]) / l]; let l0 = 1e9, l1 = -1e9, d0 = 1e9, d1 = -1e9;
      for (const o of points) { const a = o[0] * u[0] + o[2] * u[1], b = o[2] * u[0] - o[0] * u[1]; l0 = Math.min(l0, a); l1 = Math.max(l1, a); d0 = Math.min(d0, b); d1 = Math.max(d1, b); }
      if (!best || (l1 - l0) * (d1 - d0) < best.size - 1e-3) { const a = (l0 + l1) / 2, b = (d0 + d1) / 2, turn = d1 - d0 > l1 - l0; best = {size: (l1 - l0) * (d1 - d0), x: a * u[0] - b * u[1], z: a * u[1] + b * u[0], along: turn ? [-u[1], u[0]] : u, long: Math.max(l1 - l0, d1 - d0), deep: Math.min(l1 - l0, d1 - d0)}; }
    }
    return best && {...best, up: points[0][1] - y};
  }).filter(o => o && o.deep > .3 && o.deep < 1.1 && o.long < 5);
  for (const {x: cx, z: cz, along, long, deep, up} of pieces) {
    if (pieces.some(o => o.up > up + .02 && Math.abs((cx - o.x) * o.along[0] + (cz - o.z) * o.along[1]) < o.long / 2 && Math.abs((cz - o.z) * o.along[0] - (cx - o.x) * o.along[1]) < o.deep / 2)) continue; // below a cushion
    const mx = (cx - x0) / FINE, mz = (cz - z0) / FINE, middle = Math.floor(mz) * fx + Math.floor(mx); if (rest[middle] & 1) continue; // a shelf under a table
    let bx = 0, bz = 0, back = 0, wall = 0, leans = 0;
    const reach = Math.ceil(long / FINE); for (let b = Math.floor(mz) - reach; b <= mz + reach; b++) for (let a = Math.floor(mx) - reach; a <= mx + reach; a++) {
      const i = b * fx + a, p = (a + .5 - mx) * FINE, q = (b + .5 - mz) * FINE; if (a < 0 || b < 0 || a >= fx || b >= fz || Math.abs(p * along[0] + q * along[1]) > long / 2 + .12 || Math.abs(q * along[0] - p * along[1]) > deep / 2 + .12) continue;
      if (rest[i] & 4) wall++; bx += (a + .5 - mx) * lean[i]; bz += (b + .5 - mz) * lean[i]; back += lean[i]; if (lean[i]) leans++;
    }
    if (back < .02 || wall > leans * .4) continue;
    let look = [-bx / back, -bz / back]; const l = Math.hypot(...look); if (l < .5) continue;
    // it faces away from what one leans on, at right angles to one of its sides
    const sofa = long > 1.1, p = look[0] * along[0] + look[1] * along[1], q = look[1] * along[0] - look[0] * along[1];
    look = !sofa && Math.abs(p) > Math.abs(q) ? along.map(c => c * Math.sign(p)) : [-along[1] * Math.sign(q), along[0] * Math.sign(q)];
    const count = sofa ? Math.floor(long / .65) : 1;
    for (let k = 0; k < count; k++) {
      const off = sofa ? ((k + .5) / count - .5) * long : 0, x = cx + along[0] * off, z = cz + along[1] * off;
      let near = false; for (let r = -4; r <= 4 && !near; r++) for (let p = -4; p <= 4; p++) { const i = index(x + p * S, z + r * S); if (i >= 0 && gap[i]) { near = true; break; } }
      if (near) seats.push({x, z, up, yaw: Math.atan2(look[0], look[1]), sofa});
    }
  }

  // the way from one cell to another: shortest, but rather in the middle than along a wall
  function way(from, to) {
    const cost = new Float32Array(nx * nz).fill(Infinity), back = new Int32Array(nx * nz).fill(-1), queue = Array.from({length: 4096}, () => []); cost[from] = 0; queue[0].push(from);
    for (let q = 0; q < queue.length; q++) for (let k = 0; k < queue[q].length; k++) {
      const i = queue[q][k]; if (Math.floor(cost[i] * 2) < q) continue; if (i === to) { q = queue.length; break; }
      for (const [p, r] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = i % nx + p, w = Math.floor(i / nx) + r, j = w * nx + a; if (a < 0 || w < 0 || a >= nx || w >= nz || !usable(j)) continue;
        const c = cost[i] + Math.hypot(p, r) * (gap[j] < 3 ? 2.2 : gap[j] < 4 ? 1.4 : 1); if (c < cost[j]) { cost[j] = c; back[j] = i; queue[Math.min(4095, Math.floor(c * 2))].push(j); }
      }
    }
    if (back[to] < 0) return null;
    const cells = []; for (let i = to; i >= 0; i = back[i]) cells.push(i); cells.reverse();
    const clear = (i, j) => { const [a, b] = [place(i), place(j)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / .1), g = Math.min(3, gap[i], gap[j]); for (let k = 1; k < n; k++) if (!usable(index(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n), g)) return false; return true; };
    const out = [cells[0]]; for (let k = 0; k < cells.length - 1;) { let n = Math.min(cells.length - 1, k + 60); while (n > k + 1 && !clear(cells[k], cells[n])) n--; out.push(cells[n]); k = n; }
    return out.map(place);
  }
  const block = (x, z, r = .35) => { for (let w = -2; w <= 2; w++) for (let a = -2; a <= 2; a++) { const i = index(x + a * S, z + w * S); if (i >= 0 && Math.hypot(a * S, w * S) <= r + .01) open[i] = 0; } };
  // towards the nearest thing that stands around (a wall, a showcase)
  const nearest = i => { const a = i % nx, w = Math.floor(i / nx); let best = [1e9, 0, 0]; for (let q = -8; q <= 8; q++) for (let p = -8; p <= 8; p++) { const d = Math.hypot(p, q), j = (w + q) * nx + a + p; if (d && d < best[0] && w + q >= 0 && a + p >= 0 && w + q < nz && a + p < nx && !open[j]) best = [d, p, q]; } return Math.atan2(best[1], best[2]); };
  const cells = g => { const out = []; for (let i = 0; i < open.length; i++) if (usable(i, g)) out.push(i); return out; };
  return {y, area: best[1] * S * S, seats, cells, place, index, usable, nearest, way, block, measure, nx, nz, gap};
}
