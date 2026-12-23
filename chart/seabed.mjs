// The shape of the sea floor: turns one number a day into a smooth depth field
// and cuts depth contours out of it.

// Repeatable pseudo-random numbers, so the same survey always draws the same chart.
export function rng(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Smooth value noise in [-1, 1].
function noise(seed) {
    const r = rng(seed), table = Array.from({ length: 4096 }, () => r() * 2 - 1);
    const at = (x, y) => table[((x * 73 + y * 151) % 4096 + 4096) % 4096];
    const ease = t => t * t * (3 - 2 * t);
    return (x, y) => {
        const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j);
        const top = at(i, j) * (1 - u) + at(i + 1, j) * u;
        const low = at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u;
        return top * (1 - v) + low * v;
    };
}

// Depths are averaged and contoured on a log scale: 2 against 5 matters as
// much as 100 against 250.
export const toField = depth => Math.log1p(depth);

// points: [{ x, y, v }], one per day. box: the chart area. cell: day spacing.
export function survey(points, box, cell, step = 4) {
    const pad = 3 * step;
    const x0 = box.x - pad, y0 = box.y - pad;
    const nx = Math.ceil((box.w + 2 * pad) / step) + 1, ny = Math.ceil((box.h + 2 * pad) / step) + 1;
    const sx = cell.w * 0.52, sy = cell.h * 0.52, reach = 3.2;
    const nA = noise(11), nB = noise(23), nC = noise(37), nD = noise(41);

    const at = (x, y) => {
        // Bend the plane a little before sampling it. Between two soundings the
        // coast is a guess anyway, and this makes it guess like a coast.
        const px = x + 6 * nA(x / 34, y / 34) + 2.4 * nC(x / 11, y / 11);
        const py = y + 6 * nB(x / 34, y / 34) + 2.4 * nD(x / 11, y / 11);
        let sum = 0, weight = 0;
        for (const p of points) {
            const dx = (px - p.x) / sx, dy = (py - p.y) / sy;
            if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
            const w = Math.exp(-0.5 * (dx * dx + dy * dy));
            sum += w * toField(p.v);
            weight += w;
        }
        return weight ? sum / weight : 0;
    };
    const values = new Float64Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) values[j * nx + i] = at(x0 + i * step, y0 + j * step);
    return { values, nx, ny, x0, y0, step, at };
}

// Marching squares. Returns closed rings around everything at least `level`
// deep, walked so that the deep side is always on the same hand.
const T = 0, R = 1, B = 2, L = 3;
const WALKS = {
    1: [[L, B]], 2: [[B, R]], 3: [[L, R]], 4: [[R, T]], 6: [[B, T]], 7: [[L, T]], 8: [[T, L]],
    9: [[T, B]], 11: [[T, R]], 12: [[R, L]], 13: [[R, B]], 14: [[B, L]],
};
export function rings(field, level, smallest = 14) {
    const { values, nx, ny, x0, y0, step } = field;
    // The rim counts as dry, so every ring closes; the rim itself is clipped off.
    const v = (i, j) => (i <= 0 || j <= 0 || i >= nx - 1 || j >= ny - 1 ? -1e-6 : values[j * nx + i]) - level;
    const next = new Map(), where = new Map();
    const key = (i, j, side) => side === T ? `${i},${j},h` : side === B ? `${i},${j + 1},h` : side === L ? `${i},${j},v` : `${i + 1},${j},v`;
    const point = (i, j, side) => {
        const [ax, ay, bx, by] = side === T ? [i, j, i + 1, j] : side === B ? [i, j + 1, i + 1, j + 1] : side === L ? [i, j, i, j + 1] : [i + 1, j, i + 1, j + 1];
        const a = v(ax, ay), b = v(bx, by), t = a / (a - b);
        return [x0 + (ax + (bx - ax) * t) * step, y0 + (ay + (by - ay) * t) * step];
    };
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const tl = v(i, j), tr = v(i + 1, j), br = v(i + 1, j + 1), bl = v(i, j + 1);
        const k = (tl >= 0 ? 8 : 0) | (tr >= 0 ? 4 : 0) | (br >= 0 ? 2 : 0) | (bl >= 0 ? 1 : 0);
        if (k === 0 || k === 15) continue;
        const joined = tl + tr + br + bl >= 0;
        const walks = k === 5 ? (joined ? [[L, T], [R, B]] : [[L, B], [R, T]])
            : k === 10 ? (joined ? [[T, R], [B, L]] : [[T, L], [B, R]]) : WALKS[k];
        for (const [from, to] of walks) {
            const a = key(i, j, from), b = key(i, j, to);
            next.set(a, b);
            if (!where.has(a)) where.set(a, point(i, j, from));
            if (!where.has(b)) where.set(b, point(i, j, to));
        }
    }
    const out = [];
    while (next.size) {
        const [start] = next.keys(), ring = [];
        for (let k = start; next.has(k);) {
            ring.push(where.get(k));
            const n = next.get(k);
            next.delete(k);
            k = n;
        }
        if (ring.length > 3 && Math.abs(area(ring)) >= smallest) out.push(ring);
    }
    return out;
}
const area = ring => ring.reduce((a, [x, y], i) => {
    const [u, w] = ring[(i + 1) % ring.length];
    return a + (x * w - u * y) / 2;
}, 0);

// Douglas-Peucker on an open line.
export function simplify(line, tolerance) {
    if (line.length < 3) return line;
    const [ax, ay] = line[0], [bx, by] = line.at(-1), len = Math.hypot(bx - ax, by - ay);
    let far = 0, index = 0;
    for (let i = 1; i < line.length - 1; i++) {
        const [x, y] = line[i];
        const d = len ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / len : Math.hypot(x - ax, y - ay);
        if (d > far) { far = d; index = i; }
    }
    if (far <= tolerance) return [line[0], line.at(-1)];
    return [...simplify(line.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(line.slice(index), tolerance)];
}

const n1 = v => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, '$1.');
const pair = (x, y) => { const b = n1(y); return n1(x) + (b[0] === '-' ? '' : ' ') + b; };

// Rings as one path, rounded off through the midpoints of their sides.
export function toPath(list, tolerance = 0.45) {
    let d = '';
    for (const ring of list) {
        const half = ring.length >> 1;
        const p = [...simplify(ring.slice(0, half + 1), tolerance).slice(0, -1), ...simplify([...ring.slice(half), ring[0]], tolerance).slice(0, -1)];
        if (p.length < 3) continue;
        const mid = i => { const a = p[i % p.length], b = p[(i + 1) % p.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
        let [cx, cy] = mid(0).map(v => Math.round(v * 10) / 10);
        d += `M${pair(cx, cy)}`;
        for (let i = 1; i <= p.length; i++) {
            const [qx, qy] = p[i % p.length], [mx, my] = mid(i);
            const ax = Math.round((qx - cx) * 10) / 10, ay = Math.round((qy - cy) * 10) / 10;
            const bx = Math.round((mx - cx) * 10) / 10, by = Math.round((my - cy) * 10) / 10;
            d += `q${pair(ax, ay)} ${pair(bx, by)}`;
            cx += bx; cy += by;
        }
        d += 'z';
    }
    return d;
}

// Passage planning: the way from a to b that keeps to deep water and gives the
// lights a berth. Dijkstra over the field, where shoal water costs more than
// the long way round.
export function passage(field, a, b, lights = [], berth = 16) {
    const { values, nx, ny, x0, y0, step } = field;
    const node = ([x, y]) => Math.round((y - y0) / step) * nx + Math.round((x - x0) / step);
    const from = node(a), to = node(b);
    const price = Float64Array.from(values, v => 1 / (0.12 + Math.max(0, v)) ** 2);
    for (const l of lights) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const d = Math.hypot(x0 + i * step - l.x, y0 + j * step - l.y);
        if (d < berth) price[j * nx + i] += 3 * (1 - d / berth);
    }
    const best = new Float64Array(nx * ny).fill(Infinity), prev = new Int32Array(nx * ny).fill(-1);
    const heap = [[0, from]];
    best[from] = 0;
    const swap = (i, j) => { [heap[i], heap[j]] = [heap[j], heap[i]]; };
    while (heap.length) {
        const [d, i] = heap[0], last = heap.pop();
        if (heap.length) {
            heap[0] = last;
            for (let k = 0; ;) {
                let m = k;
                for (const c of [2 * k + 1, 2 * k + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c;
                if (m === k) break;
                swap(k, m); k = m;
            }
        }
        if (d > best[i]) continue;
        if (i === to) break;
        const x = i % nx, y = (i - x) / nx;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const u = x + dx, w = y + dy;
            if ((!dx && !dy) || u < 4 || w < 4 || u > nx - 5 || w > ny - 5) continue;
            const j = w * nx + u, c = d + price[j] * Math.hypot(dx, dy);
            if (c < best[j]) {
                best[j] = c; prev[j] = i;
                heap.push([c, j]);
                for (let k = heap.length - 1; k && heap[k][0] < heap[(k - 1) >> 1][0]; k = (k - 1) >> 1) swap(k, (k - 1) >> 1);
            }
        }
    }
    const way = [];
    for (let i = to; i >= 0; i = prev[i]) way.push(i);
    way.reverse();
    const at = i => [x0 + (i % nx) * step, y0 + Math.floor(i / nx) * step];
    // Straighten the grid's staircase into legs: from each turn, steer for the
    // farthest point that costs hardly more in a straight line.
    const straight = (a, b) => {
        const ax = a % nx, ay = (a - ax) / nx, bx = b % nx, by = (b - bx) / nx, d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d * 2);
        let sum = 0;
        for (let k = 0; k <= n; k++) sum += price[Math.round(ay + (by - ay) * k / n) * nx + Math.round(ax + (bx - ax) * k / n)];
        return sum / (n + 1) * d;
    };
    const legs = [at(way[0])];
    for (let i = 0; i < way.length - 1;) {
        let j = i + 1;
        for (let k = way.length - 1; k > i + 1; k--) if (straight(way[i], way[k]) <= 1.12 * (best[way[k]] - best[way[i]])) { j = k; break; }
        legs.push(at(way[j]));
        i = j;
    }
    return legs;
}
