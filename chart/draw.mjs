// Draws the chart from chart/survey.json: paper for GitHub's light theme, an
// ECDIS at night for the dark one, each lying down (desktop) and standing up
// (phone). Then brings the numbers in README.md up to date.
//
//   node chart/draw.mjs [--survey file.json] [--out folder] [--no-readme]
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { passage, rings, rng, simplify, survey as sound, toField, toPath } from './seabed.mjs';
import { Lettering, width, wrap } from './lettering.mjs';
import { lights } from './lights.mjs';
import { DISPLAYS } from './palette.mjs';
import { drawPlan } from './plans.mjs';
import { shipFiles } from './ship.mjs';
import { updateReadme } from './readme.mjs';

const LINES = 26, DAYS = 14;            // 26 lines of 14 soundings: 52 whole weeks
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const FORMATS = {
    wide: {
        W: 880, H: 600, box: { x: 22, y: 22, w: 836, h: 540 }, size: 1,
        titles: [[178, 33], [196, 36], [220, 38], [260, 40]], rose: 56,
    },
    tall: {
        W: 400, H: 908, box: { x: 22, y: 20, w: 356, h: 836 }, size: 1.14, upright: true,
        titles: [[250, 42], [224, 38], [204, 36], [280, 42], [310, 42]], rose: 0,
    },
};

export function draw(data, display, format) {
    const C = DISPLAYS[display], F = FORMATS[format], { box, size: S, upright } = F, night = display === 'night';
    const type = new Lettering();
    const days = data.days.slice(-LINES * DAYS);
    const cell = upright ? { w: box.w / DAYS, h: box.h / LINES } : { w: box.w / LINES, h: box.h / DAYS };
    const spot = i => {
        const line = Math.floor(i / DAYS), along = i % DAYS;
        return upright ? [box.x + (along + 0.5) * cell.w, box.y + (line + 0.5) * cell.h]
            : [box.x + (line + 0.5) * cell.w, box.y + (along + 0.5) * cell.h];
    };
    const points = days.map(([date, v], i) => { const [x, y] = spot(i); return { i, date, v, x, y }; });
    const byDate = new Map(points.map(p => [p.date, p]));
    const mean = points.reduce((a, p) => a + p.v, 0) / points.length;
    const field = sound(points, box, cell);
    const COAST = toField(0.45);
    const out = [];

    // ---- sea floor
    // Contours are cut a hair shoal of their depth. A run of days at exactly 5
    // would otherwise lie on the 5 contour and break it up with rounding.
    const level = depth => toField(depth) - 1e-3;
    const region = (at, fill) => `<path fill="${fill}" fill-rule="evenodd" d="${toPath(rings(field, at))}"/>`;
    const line = (at, stroke, w) => `<path d="${toPath(rings(field, at))}" stroke="${stroke}" stroke-width="${w}"/>`;
    out.push(`<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="${C.land}"/>`);
    out.push(region(COAST, C.dry), ...[1, 5, 20, 50].map((d, i) => region(level(d), C.tints[i])));
    out.push('<g fill="none">',
        ...[5, 10, 20, 50, 100, 200].map(d => line(level(d), C.contour, 0.6)),
        line(level(mean), C.safety, 1.3),
        line(COAST, C.coast, 1.1), '</g>');

    // ---- what has to find room: title, rose, lights, the names of the deeps
    const taken = [];                    // rectangles nothing may be printed over
    // Mean depth under a rectangle, from running totals over the field.
    const { values, nx, ny, x0, y0, step } = field, total = new Float64Array((nx + 1) * (ny + 1));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        total[(j + 1) * (nx + 1) + i + 1] = Math.max(0, values[j * nx + i] - COAST) + total[j * (nx + 1) + i + 1] + total[(j + 1) * (nx + 1) + i] - total[j * (nx + 1) + i];
    }
    const depthIn = r => {
        const i0 = Math.round((Math.max(r.x, box.x) - x0) / step), i1 = Math.round((Math.min(r.x + r.w, box.x + box.w) - x0) / step);
        const j0 = Math.round((Math.max(r.y, box.y) - y0) / step), j1 = Math.round((Math.min(r.y + r.h, box.y + box.h) - y0) / step);
        if (i1 <= i0 || j1 <= j0) return 0;
        const at = (i, j) => total[j * (nx + 1) + i];
        return (at(i1, j1) - at(i0, j1) - at(i1, j0) + at(i0, j0)) / ((i1 - i0) * (j1 - j0));
    };
    const grow = (r, by) => ({ x: r.x - by, y: r.y - by, w: r.w + 2 * by, h: r.h + 2 * by });
    // The driest place for a w x h block, preferring one with dry land all round it.
    const driest = (w, h, extra = () => 0) => {
        let best = null;
        for (let y = box.y + 8; y + h <= box.y + box.h - 8; y += 4) for (let x = box.x + 8; x + w <= box.x + box.w - 8; x += 4) {
            const r = { x, y, w, h };
            const cost = 20 * depthIn(r) + 2 * depthIn(grow(r, 8)) + depthIn(grow(r, 20)) + depthIn(grow(r, 36)) / 2 + extra(r);
            if (!best || cost < best.cost) best = { ...r, cost };
        }
        return best;
    };

    const known = lights(data).flatMap(s => s.lights);
    const lit = known.filter(l => byDate.has(l.created));
    const beyond = known.filter(l => l.created < points[0].date);
    // Lights lit on the same day stand side by side.
    const sameDay = new Map();
    for (const l of lit) sameDay.set(l.created, [...(sameDay.get(l.created) || []), l]);
    for (const group of sameDay.values()) group.forEach((l, i) => {
        const p = byDate.get(l.created);
        l.x = p.x + (i - (group.length - 1) / 2) * 11;
        l.y = p.y - 3 * S;
    });

    const near = r => lit.filter(l => overlap(grow(r, 10), { x: l.x - 5, y: l.y - 5, w: 10, h: 10 })).length * 4;
    // The title takes whichever shape sits best on the land there is this week.
    let title, t;
    for (const [w, big] of F.titles) {
        const shape = titleBlock(new Lettering(), C, F, points, w, big), at = driest(shape.w, shape.h, r => near(r) + (r.y - box.y) / box.h / 5);
        if (!t || at.cost < t.cost - 0.02) { title = [w, big]; t = at; }
    }
    // With no land left to print it on, it gets a plate of its own, clear of the border.
    const afloat = depthIn(t) > 0.12;
    if (afloat) {
        t.x = Math.min(Math.max(t.x, box.x + 24), box.x + box.w - t.w - 24);
        t.y = Math.min(Math.max(t.y, box.y + 24), box.y + box.h - t.h - 24);
    }
    taken.push(grow(t, afloat ? 14 : 4));

    let rose = null;
    if (F.rose) {
        const d = F.rose * 2 + 8, above = t.y - box.y, below = box.y + box.h - t.y - t.h;
        const level = above > below ? box.y + above / 2 : t.y + t.h + below / 2;
        const r = driest(d, d, q => near(q) + (overlap(grow(q, 6), t) ? 1e3 : 0) + depthIn(q) + Math.abs(q.y + d / 2 - level) / box.h / 5);
        rose = { cx: r.x + d / 2, cy: r.y + d / 2, ...r };
        taken.push(grow(r, -2));
    }

    // ---- the track: from the end of the longest quiet spell to today, in the best water
    const start = departure(points, mean);
    const legs = simplify(passage(field, [start.x, start.y], [points.at(-1).x, points.at(-1).y], lit, 18 * S), 5);

    // ---- names
    const nameStyle = { face: 'sans', size: 10 * S }, charStyle = { face: 'slope', size: 8.6 * S };
    const labels = lit.map(l => {
        const w = Math.max(width(l.name, nameStyle), width(l.text, charStyle)), h = 19.5 * S;
        const spots = [];
        for (const far of [0, 12, 26]) {
            for (const k of [-3, -2, -1, 0, 1, 2, 3]) {
                const y = l.y - h / 2 + k * 6 * S, off = far + Math.abs(k) * 5;
                spots.push({ x: l.x + 8 + far, y, side: 1, off, far }, { x: l.x - 8 - far - w, y, side: -1, off, far });
            }
            spots.push({ x: l.x - w / 2, y: l.y - h - 6 - far, side: 0, off: far + 9, far }, { x: l.x - w / 2, y: l.y + 7 + far, side: 0, off: far + 9, far });
        }
        // A name set off its light gets a leader, which may not cross another
        // name or another light: the reader would pin it on the wrong one.
        const lead = s => {
            if (!s.far) return null;
            const up = s.y < l.y, from = s.side ? [l.x + 5 * s.side, l.y] : [l.x, l.y + (up ? -6 : 6)];
            const to = s.side ? [s.side === 1 ? s.x - 2 : s.x + w + 2, s.y + 8 * S] : [l.x, up ? s.y + h + 1 : s.y - 1];
            return { from, to, x: Math.min(from[0], to[0]), y: Math.min(from[1], to[1]), w: Math.abs(from[0] - to[0]) + 0.1, h: Math.abs(from[1] - to[1]) + 0.1 };
        };
        return { light: l, w, h, spots: spots.map(s => ({ ...s, w, h, lead: lead(s) })) };
    });
    const deepStyle = { face: 'italic', size: 15 * S, track: 90 };
    const deeps = findDeeps(points);
    for (const p of deeps) {
        const text = `${MONTHS[+p.date.slice(5, 7) - 1]} Deep`, w = width(text, deepStyle), h = 14 * S, spots = [];
        for (let dy = -90; dy <= 90; dy += 9) for (let dx = -90; dx <= 90; dx += 15) {
            if (Math.abs(dy) < 16 || Math.hypot(dx, dy * 1.4) > 100) continue;
            const s = { x: p.x - w / 2 + dx, y: p.y - h / 2 + dy, w, h };
            const water = depthIn(s);
            spots.push({ ...s, off: Math.hypot(dx, dy) / 4 + Math.max(0, 3.4 - water) * 30 });
        }
        labels.push({ deep: p, text, w, h, spots });
    }
    const stars = lit.map(l => ({ of: l, x: l.x - 6, y: l.y - 6, w: 12, h: 12 }));
    // Kept clear if possible: the two record soundings, and where the track ends.
    const peaks = [...deeps, points.at(-1)].map(p => ({ x: p.x - 9, y: p.y - 6, w: 18, h: 12 }));
    const trackDots = [];
    for (let i = 1; i < legs.length; i++) {
        const [ax, ay] = legs[i - 1], [bx, by] = legs[i], n = Math.ceil(Math.hypot(bx - ax, by - ay) / 6);
        for (let k = 0; k < n; k++) trackDots.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]);
    }
    settle(labels, { box: grow(box, -3), walls: taken, stars, peaks, trackDots });
    const placed = labels.filter(l => l.at);
    for (const l of placed) taken.push(l.at);

    // ---- soundings
    const small = { face: 'sans', size: 9 * S }, shallow = [], deep = [];
    let rocks = '', drying = '';
    const clear = r => !taken.some(o => overlap(r, o)) && !stars.some(o => overlap(r, o));
    for (const p of points) {
        const crowded = lit.some(l => l.created === p.date);
        const y = p.y + (crowded ? 10 * S : 0), text = String(p.v), w = width(text, small);
        if (!clear({ x: p.x - w / 2 - 1, y: y - 4 * S, w: w + 2, h: 8 * S })) continue;
        // A day at zero is only ground if its neighbours are too. One alone in
        // the water is a rock awash at the level of chart datum.
        if (!p.v) {
            if (field.at(p.x, p.y) > COAST) rocks += `M${p.x.toFixed(1)} ${(y - 4).toFixed(1)}v8m-4-4h8M${(p.x - 2.3).toFixed(1)} ${(y - 2.3).toFixed(1)}h.01m4.6 0h.01m0 4.6h.01m-4.6 0h.01`;
            continue;
        }
        (p.v < mean ? shallow : deep).push({ text, x: p.x, y });
        // Heights that dry are underlined.
        if (field.at(p.x, p.y) < level(1)) drying += `M${(p.x - w / 2).toFixed(1)} ${(y + 5 * S).toFixed(1)}h${w.toFixed(1)}`;
    }
    out.push(
        `<path d="${rocks}" stroke="${C.shoal}" stroke-width=".8" stroke-linecap="round" fill="none"/>`,
        type.numbers(shallow, { ...small, attrs: ` fill="${C.shoal}"` }),
        type.numbers(deep, { ...small, attrs: ` fill="${C.deep}"` }),
        `<path d="${drying}" stroke="${C.shoal}" stroke-width=".7" fill="none"/>`,
    );
    if (rose) out.push(compassRose(type, C, rose, F.rose));
    out.push(trackLine(C, legs, night));

    // ---- lights and their names
    const halo = ` stroke="${C.halo}" stroke-opacity="${night ? 0.75 : 0.8}" stroke-linejoin="round" paint-order="stroke"`;
    const flares = [];
    for (const l of lit) {
        const label = placed.find(p => p.light === l);
        const turn = flareTurn(l, label, box, [...placed.map(p => p.at), ...stars.filter(o => o.of !== l), ...flares]);
        flares.push(flareBox(l, turn));
        const delay = l.period ? ` style="animation-delay:-${(seed(l.repo) * l.period).toFixed(2)}s"` : '';
        out.push(`<g transform="translate(${l.x.toFixed(1)} ${l.y.toFixed(1)})"><path${l.period ? ` class="fl${l.period}"${delay}` : ''} transform="rotate(${turn})" fill="${C.flare(l)}" d="M3 0C8-1 12-3.6 16-3.4a3.4 3.4 0 0 1 0 6.8C12 3.6 8 1 3 0z"/><path fill="${C.ink}" stroke="${C.halo}" stroke-width=".7" paint-order="stroke" d="${STAR}"/><circle r=".9" fill="${C.halo}"/></g>`);
        if (!label) continue;
        const { x, y, side } = label.at, anchor = side === 1 ? 0 : side === -1 ? 1 : 0.5, tx = x + label.w * anchor;
        if (label.at.lead) out.push(`<path d="M${label.at.lead.from.map(v => v.toFixed(1)).join(' ')}L${label.at.lead.to.map(v => v.toFixed(1)).join(' ')}" stroke="${C.soft}" stroke-width=".7"/>`);
        out.push(type.line(l.name, { ...nameStyle, x: tx, y: y + 9 * S, anchor, attrs: ` fill="${C.ink}" stroke-width="170"${halo}` }));
        out.push(type.line(l.text, { ...charStyle, x: tx, y: y + 18 * S, anchor, attrs: ` fill="${C.soft}" stroke-width="190"${halo}` }));
    }
    for (const l of placed) if (l.deep) out.push(type.line(l.text, { ...deepStyle, x: l.at.x, y: l.at.y + 11 * S, attrs: ` fill="${night ? C.soft : C.safety}"` }));

    // ---- title and border
    if (afloat) out.push(`<rect x="${t.x - 10}" y="${t.y - 10}" width="${t.w + 20}" height="${t.h + 20}" fill="${C.plate}" stroke="${C.ink}" stroke-width="1"/>`);
    out.push(`<g transform="translate(${t.x} ${t.y})">${titleBlock(type, C, F, points, ...title).svg}</g>`);
    const frame = border(type, C, F, points, spot, data, beyond);

    const deepest = points.reduce((a, p) => (p.v > a.v ? p : a)), rest = night ? 0.3 : 0.5;
    return {
        stats: { labels: labels.length, placed: placed.length, dropped: labels.filter(l => !l.at).map(l => l.light?.name ?? l.text), soundings: shallow.length + deep.length, afloat, names: placed.map(l => l.at) },
        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${F.W} ${F.H}" width="${F.W}" height="${F.H}" role="img" aria-labelledby="t d">
<title id="t">A nautical chart of MrHakan's year on GitHub</title>
<desc id="d">Every sounding is one day's contributions, from ${long(points[0].date)} to ${long(points.at(-1).date)}; the deepest is ${deepest.v}, on ${long(deepest.date)}. Land is where there were none. Lights mark projects on the day they began.</desc>
<!-- Drawn by chart/draw.mjs from chart/survey.json. Edit those, not this. -->
<style>
.fl3{animation:a 3s infinite}.fl5{animation:b 5s infinite}.fl10{animation:c 10s infinite}
@keyframes a{0%,20%{opacity:1}30%,94%{opacity:${rest}}}
@keyframes b{0%,12%{opacity:1}18%,96%{opacity:${rest}}}
@keyframes c{0%,6%{opacity:1}9%,98%{opacity:${rest}}}
.plot{animation:p 9s cubic-bezier(.4,0,.5,1)}
@keyframes p{from{stroke-dashoffset:1}}
.fix{animation:f 9s}
@keyframes f{0%,96%{opacity:0}}
.still{display:none}
@media (prefers-reduced-motion:reduce){.fl3,.fl5,.fl10,.plot,.fix{animation:none}.sail{display:none}.still{display:inline}}
</style>
<defs>${type.defs()}<clipPath id="box"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"/></clipPath></defs>
<g clip-path="url(#box)">
${out.join('\n')}
</g>
${frame}
</svg>
`,
    };
}

// ---------- pieces ----------
export const STAR = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 1.9 : 4.8;
    return `${i ? 'L' : 'M'}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
}).join('') + 'z';
const seed = s => rng([...s].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7))();
// The flare points into the emptiest quarter, away from the name if it can.
const flareBox = (l, turn) => {
    const x = Math.cos(turn * Math.PI / 180), y = Math.sin(turn * Math.PI / 180);
    return { x: l.x + 11 * x - 6, y: l.y + 11 * y - 6, w: 12, h: 12 };
};
function flareTurn(l, label, box, busy) {
    const side = label?.at.side ?? -1;
    const order = side === 1 ? [-135, 135, -45, 45, -90, 90] : [-45, 45, -135, 135, -90, 90];
    const cost = turn => {
        const f = flareBox(l, turn), inside = f.x > box.x && f.x + f.w < box.x + box.w && f.y > box.y && f.y + f.h < box.y + box.h;
        return busy.reduce((a, o) => a + shared(f, o), inside ? 0 : 200) + order.indexOf(turn) * 4;
    };
    return order.reduce((a, b) => (cost(b) < cost(a) ? b : a));
}
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const shared = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
export const long = d => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;

// The two deepest days that are at least six weeks apart.
function findDeeps(points) {
    const order = [...points].sort((a, b) => b.v - a.v || a.i - b.i);
    const first = order[0], second = order.find(p => Math.abs(p.i - first.i) >= 42 && p.v >= first.v / 4);
    return [first, second].filter(p => p && p.v >= 20);
}

// Where the last passage began: the first fair day after the longest quiet spell.
function departure(points, mean) {
    let run = 0, longest = 0, after = 0;
    points.forEach((p, i) => {
        run = p.v ? 0 : run + 1;
        if (run > longest) { longest = run; after = i + 1; }
    });
    if (longest < 7 || after > points.length - 40) after = 0;
    return points.slice(after).find(p => p.v >= Math.max(1, mean / 3)) || points[0];
}

// Finds every name a place by simulated annealing, then takes off those that
// still sit on top of something.
function settle(labels, { box, walls, stars, peaks, trackDots }) {
    const r = rng(1852);
    const outside = s => s.x < box.x || s.y < box.y || s.x + s.w > box.x + box.w || s.y + s.h > box.y + box.h;
    for (const l of labels) {
        l.spots = l.spots.map(s => ({
            ...s,
            cost: s.off * (s.off >= 20 ? 1.6 : 1) + (outside(s) ? 5000 : 0)
                + walls.reduce((a, w) => a + shared(s, w), 0) * 4
                + stars.reduce((a, w) => a + shared(s, w) * 6 + shared(s, { x: w.x - 7, y: w.y - 13, w: w.w + 14, h: 13 }) * 0.25, 0)
                + (s.lead && stars.some(o => o.of !== l.light && overlap(s.lead, o)) ? 400 : 0)
                + peaks.reduce((a, w) => a + shared(s, w), 0) * 3
                + trackDots.filter(([x, y]) => x > s.x - 2 && x < s.x + s.w + 2 && y > s.y - 2 && y < s.y + s.h + 2).length * 5,
        }));
        l.pick = l.spots.reduce((a, s, i) => (s.cost < l.spots[a].cost ? i : a), 0);
    }
    const clash = (l, s) => {
        let cost = 0;
        for (const o of labels) {
            if (o === l) continue;
            const q = o.spots[o.pick];
            cost += shared({ x: s.x - 3, y: s.y - 1, w: s.w + 6, h: s.h + 2 }, q) * 5;
            if ((s.lead && overlap(s.lead, q)) || (q.lead && overlap(q.lead, s))) cost += 200;
        }
        return cost;
    };
    const total = () => labels.reduce((a, l) => a + l.spots[l.pick].cost + clash(l, l.spots[l.pick]) / 2, 0);
    let now = total(), best = now, picks = labels.map(l => l.pick);
    for (let heat = 80; heat > 0.3 && labels.length; heat *= 0.9999) {
        const l = labels[Math.floor(r() * labels.length)];
        const next = Math.floor(r() * l.spots.length), a = l.spots[l.pick], b = l.spots[next];
        const rise = b.cost + clash(l, b) - a.cost - clash(l, a);
        if (rise < 0 || r() < Math.exp(-rise / heat)) {
            l.pick = next;
            now += rise;
            if (now < best - 1e-6) { best = now; picks = labels.map(o => o.pick); }
        }
    }
    labels.forEach((l, i) => { l.pick = picks[i]; });
    const kept = [];
    for (const l of labels) {
        const s = l.spots[l.pick], tight = { x: s.x + 1, y: s.y + 1, w: s.w - 2, h: s.h - 2 };
        if (outside(s) || [...walls, ...stars.filter(o => shared(s, o) > 12), ...kept].some(o => overlap(tight, o))) continue;
        l.at = s;
        kept.push(s);
    }
}

function titleBlock(type, C, F, points, w, big) {
    const S = F.size, deepest = points.reduce((a, p) => (p.v > a.v ? p : a)), rows = [];
    let y = 0;
    const put = (text, style, gap) => {
        y += gap;
        rows.push(type.line(text, { ...style, x: w / 2, y, anchor: 0.5, attrs: ` fill="${style.fill || C.ink}"` }));
    };
    const rule = gap => { y += gap; rows.push(`<path d="M${w / 2 - 26} ${y}q26-1.5 52 0q-26 1.5-52 0z" fill="${C.ink}"/>`); };
    put('TÜRKİYE · İSTANBUL', { face: 'sans', size: 7.6 * S, track: 160 }, 7 * S);
    put('MRHAKAN', { face: 'roman', size: big, track: 20 }, big * 0.98);
    const tag = { face: 'italic', size: 12.2 * S };
    wrap('Games, tools, simulations, and whatever I feel like building next', w, tag).forEach((l, i) => put(l, tag, (i ? 14 : 18) * S));
    rule(12 * S);
    put('SOUNDINGS IN CONTRIBUTIONS', { face: 'sans', size: 7.9 * S, track: 90 }, 15 * S);
    put(`${long(points[0].date)} to ${long(points.at(-1).date)}`, { face: 'sans', size: 8.8 * S }, 12.5 * S);
    const note = { face: 'sans', size: 9 * S, fill: C.note };
    const text = [
        'One sounding a day. A day without any dries out, and a long spell of them makes land.' + (F.upright ? '' : ` The deepest, ${deepest.v}, is ${long(deepest.date).slice(0, -5)}.`),
        'Lights are projects, each on the day it began.',
    ];
    for (const part of text) wrap(part, w - 6, note).forEach((l, i) => put(l, note, (i ? 11.4 : 17) * S));
    return { w, h: Math.ceil(y + 3), svg: rows.join('') };
}

function compassRose(type, C, { cx, cy }, r) {
    let ticks = '', out = '';
    for (let a = 0; a < 360; a += 2) {
        const t = a * Math.PI / 180, long = a % 10 === 0 ? 6 : a % 5 === 0 ? 4 : 2.6;
        ticks += `M${(cx + r * Math.sin(t)).toFixed(1)} ${(cy - r * Math.cos(t)).toFixed(1)}L${(cx + (r - long) * Math.sin(t)).toFixed(1)} ${(cy - (r - long) * Math.cos(t)).toFixed(1)}`;
    }
    for (let a = 0; a < 360; a += 30) {
        const text = String(a), style = { face: 'sans', size: 7 };
        out += `<g transform="rotate(${a} ${cx.toFixed(1)} ${cy.toFixed(1)})">${type.line(text, { ...style, x: cx, y: cy - r + 13.5, anchor: 0.5 })}</g>`;
    }
    const p = r - 18;
    return `<g fill="${C.note}" opacity=".85"><path d="${ticks}" stroke="${C.note}" stroke-width=".55" fill="none"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.note}" stroke-width=".7"/>${out}` +
        `<path d="M${cx} ${cy - p}V${cy + p}M${cx - p * 0.62} ${cy}h${p * 1.24}" stroke="${C.note}" stroke-width=".7" fill="none"/><path d="M${cx} ${cy - p}l3.6 13h-7.2z"/><circle cx="${cx}" cy="${cy}" r="2" fill="none" stroke="${C.note}" stroke-width=".7"/></g>`;
}

// On paper the track is pencilled in, with a fix at every turn. At night own
// ship runs it, two circles and a heading line, the way an ECDIS shows her.
function trackLine(C, legs, night) {
    const d = 'M' + legs.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
    const turns = legs.slice(1, -1).map(([x, y]) => `M${(x - 3).toFixed(1)} ${y.toFixed(1)}a3 3 0 1 0 6 0a3 3 0 1 0-6 0`).join('');
    if (!night) {
        return `<g fill="none" stroke="${C.track}" stroke-linejoin="round"><path class="plot" pathLength="1" stroke-dasharray="1 1" stroke-width="1.1" d="${d}"/><path stroke-width=".9" d="${turns}"/>` +
            `<g class="fix" stroke-width="1" transform="translate(${legs.at(-1).map(v => v.toFixed(1)).join(' ')})"><circle r="4.2"/><circle r=".8" fill="${C.track}"/></g></g>`;
    }
    const ship = '<circle r="5.4"/><circle r="2.7"/><path d="M0 0h30"/>';
    const [ax, ay] = legs.at(-2), [bx, by] = legs.at(-1), heading = Math.atan2(by - ay, bx - ax) * 180 / Math.PI;
    return `<g fill="none" stroke="${C.track}"><path stroke-width="1.1" stroke-dasharray="5 3" d="${d}"/><path stroke-width="1" d="${turns}"/></g>` +
        `<g fill="none" stroke="${C.ink}" stroke-width="1.2"><g class="sail">${ship}<animateMotion dur="75s" repeatCount="indefinite" rotate="auto" path="${d}"/></g>` +
        `<g class="still" transform="translate(${bx.toFixed(1)} ${by.toFixed(1)})rotate(${heading.toFixed(0)})">${ship}</g></g>`;
}

function border(type, C, F, points, spot, data, beyond) {
    const { box, W, upright, size: S } = F, x1 = box.x + box.w, y1 = box.y + box.h, out = [], b = 3.5;
    const timeAt = i => (upright ? box.y + i / DAYS * box.h / LINES : box.x + i / DAYS * box.w / LINES);
    // Graduated like a chart's border: one bar a week along the year, one a day across it.
    let bars = '';
    for (let k = 0; k < LINES * 2; k += 2) {
        const a = timeAt(k * 7), len = timeAt(7) - timeAt(0);
        bars += upright ? `M${box.x - b} ${a.toFixed(2)}h${b}v${len.toFixed(2)}h-${b}zM${x1} ${a.toFixed(2)}h${b}v${len.toFixed(2)}h-${b}z`
            : `M${a.toFixed(2)} ${box.y - b}h${len.toFixed(2)}v${b}h-${len.toFixed(2)}zM${a.toFixed(2)} ${y1}h${len.toFixed(2)}v${b}h-${len.toFixed(2)}z`;
    }
    const day = (upright ? box.w : box.h) / DAYS;
    for (let k = 0; k < DAYS; k += 2) {
        const a = (upright ? box.x : box.y) + k * day;
        bars += upright ? `M${a.toFixed(2)} ${box.y - b}h${day.toFixed(2)}v${b}h-${day.toFixed(2)}zM${a.toFixed(2)} ${y1}h${day.toFixed(2)}v${b}h-${day.toFixed(2)}z`
            : `M${box.x - b} ${a.toFixed(2)}h${b}v${day.toFixed(2)}h-${b}zM${x1} ${a.toFixed(2)}h${b}v${day.toFixed(2)}h-${b}z`;
    }
    out.push(`<path d="${bars}" fill="${C.ink}"/>`);
    out.push(`<g fill="none" stroke="${C.ink}"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" stroke-width=".9"/><rect x="${box.x - b}" y="${box.y - b}" width="${box.w + 2 * b}" height="${box.h + 2 * b}" stroke-width=".6"/><rect x="2" y="2" width="${W - 4}" height="${y1 + box.y - 4}" stroke-width="1.6"/></g>`);

    const label = { face: 'sans', size: 8.2 * S, track: 60 };
    const upwards = (text, x, y) => `<g transform="rotate(-90 ${x.toFixed(1)} ${y.toFixed(1)})">${type.line(text, { ...label, x, y: y + 3 * S, anchor: 0.5, attrs: ` fill="${C.ink}"` })}</g>`;
    const mid = (box.x - b + 2) / 2;    // centre of the strip between the two frames
    // Months, each centred on the part of it that is on the chart.
    const spans = new Map();
    points.forEach(p => { const m = p.date.slice(0, 7), s = spans.get(m) || [p.i, p.i]; spans.set(m, [s[0], p.i]); });
    let ticks = '';
    for (const [m, [from, to]] of spans) {
        if (from) {
            const a = timeAt(from).toFixed(1);
            ticks += upright ? `M2 ${a}H${box.x - b}M${x1 + b} ${a}H${W - 2}` : `M${a} 2V${box.y - b}M${a} ${y1 + b}V${y1 + box.y - 2}`;
        }
        if (to - from < 9) continue;
        const at = (timeAt(from) + timeAt(to + 1)) / 2, name = MONTHS[+m.slice(5) - 1].slice(0, 3).toUpperCase();
        if (upright) out.push(upwards(name, mid, at), upwards(name, W - mid, at));
        else for (const y of [mid, y1 + b + (box.y - b - 2) / 2]) out.push(type.line(name, { ...label, x: at, y: y + 3 * S, anchor: 0.5, attrs: ` fill="${C.ink}"` }));
    }
    out.push(`<path d="${ticks}" stroke="${C.ink}" stroke-width=".6"/>`);
    for (let k = 0; k < DAYS; k++) {
        const [x, y] = spot(k), letter = 'SMTWTFS'[new Date(points[k].date).getUTCDay()];
        if (upright) for (const v of [mid, y1 + b + (box.y - b - 2) / 2]) out.push(type.line(letter, { ...label, x, y: v + 3 * S, anchor: 0.5, attrs: ` fill="${C.soft}"` }));
        else for (const u of [mid, W - mid]) out.push(type.line(letter, { ...label, x: u, y: y + 3 * S, anchor: 0.5, attrs: ` fill="${C.soft}"` }));
    }

    // Under the frame, where charts keep them: corrections, and what lies off this sheet.
    const foot = { face: 'sans', size: 8.8 * S }, y = y1 + box.y + 10 * S;
    const nm = data.corrections.slice(upright ? -9 : -12), parts = [];
    let year = '';
    for (const [y4, week] of nm) { if (y4 !== year) { parts.push(String(y4)); year = y4; } parts.push(String(week)); }
    out.push(type.line(`Notices to Mariners: ${parts.join(' – ')}`, { ...foot, x: 3, y, attrs: ` fill="${C.note}"` }));
    if (beyond.length) {
        // The oldest three by name; the rest as a number.
        const names = [...beyond].sort((a, b) => (a.created < b.created ? -1 : 1)).map(l => l.name);
        if (names.length > 4) names.splice(3, names.length, `${names.length - 3} others`);
        const all = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
        const text = `${all} ${names.length > 1 ? 'lie' : 'lies'} ${upright ? 'north' : 'west'} of this chart`;
        const ny = upright ? y + 12 * S : y;
        out.push(type.line(text, { ...foot, x: upright ? 3 : W - 3, y: ny, anchor: upright ? 0 : 1, attrs: ` fill="${C.soft}"` }));
    }
    return out.join('\n');
}

// ---------- run ----------
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const opt = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : def; };
    const here = fileURLToPath(new URL('.', import.meta.url));
    const data = JSON.parse(readFileSync(opt('survey', join(here, 'survey.json')), 'utf8')), outDir = opt('out', here);
    mkdirSync(outDir, { recursive: true });
    for (const format of Object.keys(FORMATS)) for (const display of Object.keys(DISPLAYS)) {
        const { svg, stats } = draw(data, display, format);
        writeFileSync(join(outDir, `${display}-${format}.svg`), svg);
        console.log(`${display}-${format}.svg  ${(svg.length / 1024).toFixed(0)} KB  ${stats.placed}/${stats.labels} names  ${stats.soundings} soundings${stats.dropped.length ? '  no room for: ' + stats.dropped.join(', ') : ''}`);
    }
    // A folder of drawings holds what was drawn this time and nothing older.
    const fillFolder = (name, files) => {
        const folder = join(outDir, name);
        mkdirSync(folder, { recursive: true });
        for (const old of readdirSync(folder)) if (old.endsWith('.svg') && !files.has(old)) rmSync(join(folder, old));
        for (const [file, svg] of files) writeFileSync(join(folder, file), svg);
        console.log(`${name}/  ${files.size} drawings  ${([...files.values()].reduce((a, v) => a + v.length, 0) / 1024).toFixed(0)} KB`);
    };
    const sections = lights(data);
    fillFolder('plans', new Map(sections.flatMap(s => s.lights).filter(l => l.plan).flatMap(l => Object.keys(DISPLAYS).map(d => [`${l.repo.toLowerCase()}-${d}.svg`, drawPlan(l, d)]))));
    fillFolder('ship', shipFiles(sections, data));
    if (!process.argv.includes('--no-readme')) updateReadme(data, new URL('../README.md', import.meta.url));
}
