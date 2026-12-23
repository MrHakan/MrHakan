// The plans: a card for each project with one, drawn like the large-scale
// harbour plans printed beside a chart. Land on the left carries the title;
// what the project is about is charted in the water off it.
import { DISPLAYS } from './palette.mjs';
import { STAR } from './draw.mjs';
import { Lettering, width, wrap } from './lettering.mjs';
import { rings, rng, survey as sound, toField, toPath } from './seabed.mjs';

const W = 400, H = 170, M = 8;          // M: neatline to edge
const CX = 296, CY = 85;                // the middle of the water
const f = v => String(Math.round(v * 10) / 10);
const rad = a => a * Math.PI / 180;
const at = (cx, cy, r, bearing) => [cx + r * Math.sin(rad(bearing)), cy - r * Math.cos(rad(bearing))];
const P = ([x, y]) => `${f(x)} ${f(y)}`;
const arc = (cx, cy, r, from, to) => `M${P(at(cx, cy, r, from))}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${P(at(cx, cy, r, to))}`;
const disc = (x, y, r) => `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0z`;
const seedOf = s => [...s].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);

// A smooth line through points.
function curve(p, closed = false) {
    const n = p.length, get = i => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
    let d = `M${P(p[0])}`;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
        const [a, b, c, e] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
        d += `C${P([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6])} ${P([c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6])} ${P(c)}`;
    }
    return d + (closed ? 'z' : '');
}

export function drawPlan(light, display) {
    const C = DISPLAYS[display], night = display === 'night', type = new Lettering();
    const stroke = (d, color, w = 1, more = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"${more}/>`;
    const fill = (d, color, more = '') => `<path d="${d}" fill="${color}"${more}/>`;
    const text = (t, x, y, { size = 9, face = 'sans', color = C.ink, anchor = 0.5, track = 0, halo = false } = {}) =>
        type.line(t, { face, size, x, y, anchor, track, attrs: ` fill="${color}"${halo ? ` stroke="${C.halo}" stroke-width="${Math.round(2200 / size)}" stroke-opacity=".8" stroke-linejoin="round" paint-order="stroke"` : ''}` });
    const kit = { C, night, stroke, fill, text, rnd: rng(seedOf(light.repo)) };

    const art = ART[light.repo](kit);
    const body = (art.ground ?? shore(kit)) + art.svg;

    // ---- title, text and light, on the land
    const left = M + 9, room = 160, out = [];
    let size = 21;
    while (width(light.name, { face: 'roman', size }) > room) size -= 0.5;
    out.push(text(light.name, left, 38, { size, face: 'roman', anchor: 0 }));
    const style = { face: 'sans', size: 11.4 };
    wrap(light.plan, room, style).forEach((l, i) => out.push(text(l, left, 58 + i * 14.4, { ...style, anchor: 0, color: night ? C.shoal : C.ink })));
    const main = Object.keys(light.languages)[0], beat = light.period ? ` class="fl"` : '';
    out.push(`<g transform="translate(${left + 5} ${H - M - 13})"><path${beat} transform="rotate(-45)" fill="${C.flare(light)}" d="M3 0C8-1 12-3.6 16-3.4a3.4 3.4 0 0 1 0 6.8C12 3.6 8 1 3 0z"/><path fill="${C.ink}" d="${STAR}"/></g>`);
    out.push(text(light.text, left + 23, H - M - 9, { face: 'slope', size: 10.6, anchor: 0 }));
    if (main) out.push(text(main, left + 23 + width(light.text, { face: 'slope', size: 10.6 }) + 9, H - M - 9, { size: 10.6, anchor: 0, color: C.soft }));

    // ---- frame, graduated like the big one
    let bars = '';
    const nx = 24, ny = 10, w = (W - 2 * M) / nx, h = (H - 2 * M) / ny, b = 2.6;
    for (let i = 0; i < nx; i += 2) for (const y of [M - b, H - M]) bars += `M${f(M + i * w)} ${f(y)}h${f(w)}v${b}h-${f(w)}z`;
    for (let i = 0; i < ny; i += 2) for (const x of [M - b, W - M]) bars += `M${f(x)} ${f(M + i * h)}h${b}v${f(h)}h-${b}z`;
    const frame = fill(bars, C.ink) + `<g fill="none" stroke="${C.ink}"><rect x="${M}" y="${M}" width="${W - 2 * M}" height="${H - 2 * M}" stroke-width=".8"/><rect x="${f(M - b)}" y="${f(M - b)}" width="${f(W - 2 * M + 2 * b)}" height="${f(H - 2 * M + 2 * b)}" stroke-width=".5"/><rect x="1" y="1" width="${W - 2}" height="${H - 2}" stroke-width="1.4"/></g>`;

    const on = { 3: 20, 5: 12, 10: 6 }[light.period];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t">
<title id="t">${light.name}: ${light.plan.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title>
<!-- Drawn by chart/plans.mjs. Edit that or chart/lights.json, not this. -->
<style>.fl{animation:f ${light.period || 3}s infinite}@keyframes f{0%,${on || 20}%{opacity:1}${(on || 20) + 7}%,95%{opacity:${night ? 0.3 : 0.5}}}@media (prefers-reduced-motion:reduce){.fl{animation:none}.moves{display:none}}</style>
<defs>${type.defs()}<clipPath id="box"><rect x="${M}" y="${M}" width="${W - 2 * M}" height="${H - 2 * M}"/></clipPath>${art.defs || ''}</defs>
<rect width="${W}" height="${H}" fill="${C.plate}"/>
<g clip-path="url(#box)">${body}${out.join('')}</g>
${frame}
</svg>
`;
}

// The usual coast: land to about x 190, drying ground, then deepening water.
function shore({ C, stroke, fill, rnd }) {
    const knots = Array.from({ length: 9 }, () => rnd() * 2 - 1), loose = Array.from({ length: 4 }, () => Array.from({ length: 9 }, () => rnd()));
    const side = (d, k) => knots.map((v, i) => [190 + v * 6 + d + (k == null ? 0 : loose[k][i] * d * 0.55), (i - 0.5) * H / 7.5]);
    const area = p => curve([...p]) + `L-9 ${H + 20}L-9-20z`;
    const lines = [38, 25, 14, 5].map((d, k) => side(d, k)), coast = side(0);
    return `<rect width="${W}" height="${H}" fill="${C.tints[3]}"/>` + fill(area(lines[0]), C.tints[2]) + fill(area(lines[1]), C.tints[1]) + fill(area(lines[2]), C.tints[0]) + fill(area(lines[3]), C.dry) + fill(area(coast), C.land)
        + lines.slice(0, 3).map(l => stroke(curve(l), C.contour, 0.6)).join('') + stroke(curve(coast), C.coast, 1.1);
}

const heading = (x, y, turn, svg) => `<g transform="translate(${f(x)} ${f(y)})rotate(${f(turn)})">${svg}</g>`;

// Just the picture of a plan, without its frame, title or lettering.
export function picture(name, display) {
    const C = DISPLAYS[display], none = () => '';
    const stroke = (d, color, w = 1, more = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w * 1.7)}"${more}/>`;
    const fill = (d, color, more = '') => `<path d="${d}" fill="${color}"${more}/>`;
    const kit = { C, night: display === 'night', stroke, fill, text: none, rnd: rng(seedOf(name)) };
    const art = ART[name](kit);
    return { defs: art.defs || '', svg: (art.ground ?? shore(kit)) + art.svg };
}

const ART = {
    // The strait itself, north up: Europe carries the title, Asia is on the right.
    bridge3d({ C, night, stroke, fill, text }) {
        const k = 612, place = ([lon, lat]) => [304 + (lon - 29.055) * k * 0.7536, 88 - (lat - 41.112) * k];
        const europe = [[28.6, 41.34], [28.9, 41.29], [29.03, 41.252], [29.11, 41.235], [29.109, 41.214], [29.076, 41.195], [29.073, 41.181], [29.057, 41.167], [29.041, 41.16], [29.048, 41.147], [29.056, 41.138], [29.07, 41.12], [29.057, 41.113], [29.056, 41.103], [29.056, 41.085], [29.044, 41.077], [29.043, 41.067], [29.034, 41.058], [29.026, 41.047], [29.007, 41.041], [28.993, 41.034], [28.977, 41.024], [28.958, 41.034], [28.946, 41.044], [28.95, 41.032], [28.972, 41.017], [28.986, 41.016], [28.984, 41.005], [28.955, 41.001], [28.92, 40.988], [28.87, 40.972], [28.8, 40.965]].map(place);
        const asia = [[29.4, 41.2], [29.25, 41.222], [29.153, 41.219], [29.127, 41.204], [29.088, 41.174], [29.093, 41.155], [29.096, 41.135], [29.091, 41.117], [29.082, 41.107], [29.066, 41.1], [29.067, 41.082], [29.059, 41.074], [29.058, 41.066], [29.051, 41.052], [29.041, 41.043], [29.03, 41.036], [29.014, 41.027], [29.008, 41.019], [29.01, 41.009], [29.017, 40.996], [29.021, 40.985], [29.03, 40.968], [29.4, 40.93]].map(place);
        const lane = [[29.16, 41.275], [29.128, 41.232], [29.095, 41.198], [29.077, 41.175], [29.073, 41.155], [29.076, 41.135], [29.08, 41.12], [29.066, 41.107], [29.0615, 41.092], [29.053, 41.076], [29.049, 41.062], [29.036, 41.05], [29.018, 41.037], [29, 41.022], [28.996, 41.005], [28.985, 40.96]].map(place);
        const ship = place([29.0735, 41.158]), eu = curve(europe) + 'L-20 400L-20-60z', as = curve(asia) + 'L460 400L460-60z';
        const bridge = (a, b) => stroke(`M${P(place(a))}L${P(place(b))}`, C.ink, 1.6);
        const shoal = (w, c) => stroke(eu, c, w, ' stroke-linejoin="round"') + stroke(as, c, w, ' stroke-linejoin="round"');
        return {
            ground: `<rect width="${W}" height="${H}" fill="${C.tints[3]}"/>` + shoal(26, C.tints[2]) + shoal(15, C.tints[1]) + shoal(6, C.tints[0]) + fill(eu, C.land) + fill(as, C.land) + stroke(eu, C.coast, 1) + stroke(as, C.coast, 1),
            svg: bridge([29.103, 41.2045], [29.123, 41.2015]) + bridge([29.0545, 41.0915], [29.0675, 41.0905]) + bridge([29.0265, 41.0475], [29.041, 41.0425])
                + stroke(curve(lane), C.note, 1, ' stroke-dasharray="4 2.4"')
                + `<g fill="none" stroke="${night ? C.green : C.track}" stroke-width=".7" opacity=".8">${[20, 40, 60].map(r => `<circle cx="${f(ship[0])}" cy="${f(ship[1])}" r="${r}"/>`).join('')}</g>`
                + heading(...ship, -3, `<path d="M0-40V0" stroke="${C.ink}" stroke-width="1"/><circle r="4.6" fill="${C.plate}" stroke="${C.ink}" stroke-width="1.2"/><circle r="1.9" fill="none" stroke="${C.ink}" stroke-width="1"/>`)
                + text('Asia', 367, 84, { face: 'roman', size: 12, color: C.soft, track: 120 }) + text('Black Sea', 364, 19.5, { face: 'italic', size: 9, color: C.safety }) + text('Marmara', 300, 156, { face: 'italic', size: 9.5, color: C.safety, halo: true }),
        };
    },

    // Arcs of visibility, to the half degree: 112.5 a side, 225 ahead, 135 astern.
    colreg3d({ C, stroke, fill, text }) {
        const y = CY + 2, limit = [112.5, -112.5, 0].map(a => `M${CX} ${y}L${P(at(CX, y, a ? 68 : 50, a))}`).join('');
        const hull = 'M0-19C5-13 6-7 6-1V14Q6 17 0 17Q-6 17-6 14V-1C-6-7-5-13 0-19z';
        return {
            svg: stroke(limit, C.soft, 0.7, ' stroke-dasharray="3 2"')
                + stroke(arc(CX, y, 48, 0, 112.5), C.green, 5) + stroke(arc(CX, y, 48, -112.5, 0), C.red, 5)
                + stroke(arc(CX, y, 60, -112.5, 112.5), C.yellow, 3) + stroke(arc(CX, y, 54, 112.5, 247.5), C.yellow, 5)
                + heading(CX, y, 0, fill(hull, C.plate, ` stroke="${C.ink}" stroke-width="1.2"`) + `<path d="M-6 8H6M0-13V4" stroke="${C.ink}" stroke-width=".8"/>`)
                + text('G', CX + 28, y + 3, { size: 12, color: C.green }) + text('R', CX - 28, y + 3, { size: 12, color: C.red }) + text('W', CX, y + 40, { size: 12 })
                + text('225°', ...at(CX, y - 3, 66, 34), { size: 8.5, color: C.soft, anchor: 0 }) + text('112.5°', CX + 65, y + 27, { size: 8.5, color: C.soft, anchor: 0 }) + text('135°', CX + 48, y + 55, { size: 8.5, color: C.soft, anchor: 0 }),
        };
    },

    // A tanker's midship section heeled over: weight down through G, buoyancy
    // up through B, and the lever between them.
    stability3d({ C, stroke, fill, text }) {
        const heel = 16, o = [CX, 88], up = d => [o[0] + d * Math.sin(rad(heel)), o[1] - d * Math.cos(rad(heel))];
        const m = up(46), g = up(6), b = [m[0], 106], z = [m[0], g[1]], sea = 84;
        const hull = 'M-52-32H52V22Q52 32 42 32H-42Q-52 32-52 22z', inner = 'M-45-32V25H45V-32M-18-32V25M18-32V25';
        const arrow = (x, y1, y2, c) => { const s = Math.sign(y2 - y1); return stroke(`M${f(x)} ${f(y1)}V${f(y2)}m-3 ${-4 * s}l3 ${4 * s}l3 ${-4 * s}`, c, 1.4); };
        const dot = ([x, y], t, dx, dy = 3) => fill(disc(x, y, 2.2), C.ink) + text(t, x + dx, y + dy, { size: 11, halo: true });
        return {
            svg: `<rect x="196" y="${sea}" width="204" height="100" fill="${C.tints[1]}"/>` + stroke(`M196 ${sea}H400`, C.safety, 1.2)
                + heading(...o, heel, fill(hull, C.plate) + `<clipPath id="tanks"><path d="M-45-14H45V25H-45z"/></clipPath><g clip-path="url(#tanks)"><rect x="-70" y="-8" width="140" height="60" fill="${C.land}" transform="rotate(${-heel})"/></g>` + stroke(inner, C.soft, 0.8) + stroke(hull, C.ink, 1.6) + stroke('M0 40V-62', C.soft, 0.7, ' stroke-dasharray="7 2 1.5 2"'))
                + arrow(m[0], b[1], 28, C.safety) + arrow(g[0], g[1], 138, C.red) + stroke(`M${P(g)}H${f(z[0])}`, C.note, 2)
                + dot(m, 'M', 10) + dot(g, 'G', -9) + dot(b, 'B', 9, 6) + dot(z, 'Z', 9),
        };
    },

    // A storm card for the northern hemisphere: winds anticlockwise and in,
    // the dangerous half to the right of the track.
    'tropical-storm-simulation'({ C, stroke, fill, text }) {
        const y = CY + 3;
        let winds = '';
        for (const [r, n] of [[24, 8], [42, 12], [60, 16]]) for (let i = 0; i < n; i++) {
            const a = i * 360 / n + (r === 42 ? 15 : 0), [px, py] = at(CX, y, r, a), t = a - 90 - 28;
            winds += `<path transform="translate(${f(px)} ${f(py)})rotate(${f(t)})" d="M0 6V-6M-2.4-2.6L0-6L2.4-2.6"/>`;
        }
        return {
            svg: fill(`M${CX} ${y - 69}A69 69 0 0 1 ${CX} ${y + 69}z`, C.note, ' opacity=".13"')
                + `<g fill="none" stroke="${C.contour}" stroke-width=".8">${[15, 33, 51, 69].map(r => `<circle cx="${CX}" cy="${y}" r="${r}"/>`).join('')}</g>`
                + `<g fill="none" stroke="${C.ink}" stroke-width="1.1">${winds}</g>`
                + stroke(`M${CX} 170V12m-4 6l4-6l4 6`, C.note, 1.3, ' stroke-dasharray="6 3"')
                + fill(disc(CX, y, 5), C.plate, ` stroke="${C.note}" stroke-width="1.8"`) + stroke(`M${CX + 5} ${y}q3-8-4-12M${CX - 5} ${y}q-3 8 4 12`, C.note, 1.8)
                + text('dangerous', 386, 157, { face: 'italic', size: 10, color: C.note, anchor: 1, halo: true }) + text('navigable', 212, 157, { face: 'italic', size: 10, color: C.soft, anchor: 0, halo: true }),
        };
    },

    // A low with its fronts, a ridge to the south-east.
    'weather-map-game'({ C, stroke, fill, text }) {
        const L = [282, 62], isobars = [14, 27, 41, 56, 72, 90].map((r, i) => stroke(curve(Array.from({ length: 12 }, (_, k) => at(L[0] + i * 2.4, L[1] + i * 1.8, r * (1 + 0.1 * Math.sin(k * 1.1 + i * 0.4) + (k === 7 || k === 8 ? 0.12 : 0)), k * 30)), true), C.safety, i === 3 ? 1.3 : 0.7)).join('');
        const high = [11, 24].map(r => stroke(curve(Array.from({ length: 10 }, (_, k) => at(374, 140, r * (1 + 0.1 * Math.cos(k * 1.7)), k * 36)), true), C.safety, 0.7)).join('');
        // Marks sit on the side the front is moving towards.
        const front = (a, c1, c2, b, n, color, mark) => {
            const pt = t => [0, 1].map(k => (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * c1[k] + 3 * (1 - t) * t * t * c2[k] + t ** 3 * b[k]);
            let s = stroke(`M${P(a)}C${P(c1)} ${P(c2)} ${P(b)}`, color, 2.2);
            for (let i = 0; i < n; i++) {
                const t = (i + 0.7) / n, [x, y] = pt(t), [u, v] = pt(t + 0.01);
                s += `<path transform="translate(${f(x)} ${f(y)})rotate(${f(Math.atan2(v - y, u - x) * 180 / Math.PI)})" d="${mark}" fill="${color}"/>`;
            }
            return s;
        };
        return {
            svg: isobars + `<path d="${disc(374, 140, 36)}" fill="${C.plate}" opacity=".85"/>` + high
                + front(L, [286, 92], [270, 124], [232, 156], 5, C.blue, 'M-5 0L0-7.5L5 0z') + front(L, [312, 66], [340, 84], [356, 112], 4, C.red, 'M-5 0A5 5 0 0 1 5 0z')
                + fill(disc(L[0], L[1], 9.5), C.plate) + text('L', L[0], L[1] + 6, { size: 17, color: C.red }) + text('H', 374, 146, { size: 17, color: C.blue })
                + text('992', L[0] + 1, L[1] + 18, { size: 8, halo: true }) + text('1024', 374, 156, { size: 8, halo: true }) + text('1008', 348, 34, { size: 8, color: C.soft, halo: true }),
        };
    },

    // A fire and safety plan: two decks, everything in date but one.
    lsaffe({ C, stroke, fill, text }) {
        const deck = y => `M214 ${y - 21}H344Q374 ${y - 19} 386 ${y}Q374 ${y + 19} 344 ${y + 21}H214Q206 ${y} 214 ${y - 21}z`;
        const buoy = (x, y) => `<g transform="translate(${x} ${y})"><circle r="4.6" fill="none" stroke="${C.red}" stroke-width="2.8"/><path d="M0-6V-3M0 3V6M-6 0H-3M3 0H6" stroke="${C.plate}" stroke-width="1.8"/></g>`;
        const bottle = (x, y) => `<path transform="translate(${x} ${y})" d="M-2.6-3.5h5.2V6h-5.2zM-1.2-6h2.4v2h-2.4zM1.2-5.6h3v1.2h-3z" fill="${C.red}"/>`;
        const boat = (x, y) => `<path transform="translate(${x} ${y})" d="M-12 0Q-10-4.5 0-4.5T12 0Q10 4.5 0 4.5T-12 0zM-7 0H7" fill="${C.plate}" stroke="${C.green}" stroke-width="1.6"/>`;
        const a = 52, b = 116;
        return {
            svg: [a, b].map(y => fill(deck(y), C.plate, ` stroke="${C.ink}" stroke-width="1.3"`)).join('')
                + stroke(`M222 ${a - 14}h34v28h-34zM239 ${a - 14}v28M256 ${a - 5}h9M272 ${a - 13}h22v26h-22zM300 ${a - 13}h22v26h-22zM328 ${a - 13}h20v26h-20zM222 ${b - 14}h46v28h-46zM222 ${b}h46M245 ${b - 14}v28M282 ${b - 6}h60v12h-60z`, C.soft, 0.8)
                + boat(238, a - 21) + boat(238, a + 21) + buoy(272, b - 21) + buoy(272, b + 21) + buoy(358, a - 12) + bottle(230, b - 7) + bottle(257, b + 7) + bottle(311, a) + bottle(362, b + 1)
                + `<circle class="fl" cx="362" cy="${b + 1}" r="10" fill="none" stroke="${C.note}" stroke-width="1.8"/>` + text('overdue', 362, b + 32, { size: 10, face: 'slope', color: C.note, halo: true })
                + text('Main deck', 214, a + 37, { size: 8.5, color: C.soft, anchor: 0, halo: true }) + text('Second deck', 214, b + 38, { size: 8.5, color: C.soft, anchor: 0, halo: true }),
        };
    },

    // An island with a past: hills, three towns, and a border that has moved.
    WorldForge({ C, stroke, fill, text }) {
        const box = { x: 205, y: 0, w: 195, h: H }, cell = { w: 20, h: 20 }, points = [], hills = [[272, 66, 34, 70], [318, 98, 34, 50], [345, 58, 20, 24], [290, 122, 18, 16]];
        for (let y = -10; y <= H + 10; y += 20) for (let x = 195; x <= 410; x += 20) points.push({ x, y, v: hills.reduce((a, [hx, hy, r, v]) => a + v * Math.exp(-((x - hx) ** 2 + (y - hy) ** 2) / (r * r)), 0) });
        const field = sound(points, box, cell, 4), ring = v => toPath(rings(field, toField(v)));
        const town = (x, y, big) => fill(disc(x, y, big ? 3 : 2.2), C.plate, ` stroke="${C.ink}" stroke-width="1.2"`) + (big ? fill(disc(x, y, 1.1), C.ink) : '');
        return {
            svg: fill(ring(1.2), C.tints[2]) + stroke(ring(1.2), C.contour, 0.6) + fill(ring(2.4), C.tints[1]) + fill(ring(4), C.tints[0]) + fill(ring(5.6), C.dry) + fill(ring(7), C.land) + stroke(ring(7), C.coast, 1.1)
                + [14, 22, 32, 44, 58].map(v => stroke(ring(v), C.soft, 0.55)).join('')
                + stroke(curve([[284, 74], [294, 84], [292, 98], [300, 110], [312, 120], [316, 133]]), C.safety, 1.3)
                + stroke('M306 38L312 62L303 82L326 88L352 84', C.note, 1.2, ' stroke-dasharray="6 2 1.5 2"') + stroke('M262 104L282 92L303 82', C.note, 0.8, ' stroke-dasharray="2 2.5" opacity=".6"')
                + town(254, 84, true) + town(330, 112, true) + town(338, 62) + town(290, 128)
                + stroke('M269 66l3.5-6l3.5 6z', C.ink, 1) + stroke('M254 84L290 128L330 112L338 62', C.track, 0.8, ' stroke-dasharray="1.5 2"')
                + text('year 1000', 386, 154, { face: 'italic', size: 11, color: C.safety, anchor: 1 }),
        };
    },

    // Why there are two tides a day: everyday science, seen from a ship.
    'science-around-us'({ C, stroke, fill, text }) {
        const x = 280, y = 88, [mx, my] = at(x, y, 80, 62), tilt = Math.atan2(my - y, mx - x) * 180 / Math.PI;
        return {
            svg: stroke(arc(x, y, 80, -10, 150), C.soft, 0.8, ' stroke-dasharray="3 3"')
                + heading(x, y, tilt, `<ellipse rx="46" ry="31" fill="${C.tints[0]}" stroke="${C.safety}" stroke-width="1"/><path d="M-60 0H-49M49 0H60M-56-3l-4 3l4 3M56-3l4 3l-4 3" stroke="${C.note}" stroke-width="1.2" fill="none"/>`)
                + fill(disc(x, y, 27), C.land, ` stroke="${C.coast}" stroke-width="1.1"`) + stroke(`M${x - 27} ${y}h54M${x} ${y - 27}v54M${x - 23.5} ${y - 13}h47M${x - 23.5} ${y + 13}h47`, C.soft, 0.45) + `<ellipse cx="${x}" cy="${y}" rx="13" ry="27" fill="none" stroke="${C.soft}" stroke-width=".45"/>`
                + fill(disc(mx, my, 8), C.plate, ` stroke="${C.ink}" stroke-width="1.2"`) + fill(`M${f(mx)} ${f(my - 8)}a8 8 0 0 1 0 16q-5-8 0-16z`, C.ink)
                + text('Moon', mx, my - 13, { face: 'italic', size: 10, halo: true }) + text('high water', 340, 118, { size: 9, color: C.note, halo: true }) + text('low water', 300, 141, { size: 9, color: C.soft, halo: true }),
        };
    },

    // A real board: every number counts the mines round it.
    'infinite-minesweeper'({ C, stroke, fill, text }) {
        const s = 15.4, nx = 13, ny = 11, r = rng(77), mine = Array.from({ length: ny }, () => Array.from({ length: nx }, () => r() < 0.15));
        const near = (i, j) => { let n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && mine[j + b]?.[i + a]) n++; return n; };
        const open = new Set(), queue = [];
        let best = 0;
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (!mine[j][i] && !near(i, j)) {
            const seen = new Set([`${i},${j}`]), q = [[i, j]];
            while (q.length) { const [a, b] = q.pop(); if (near(a, b)) continue; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const k = `${a + u},${b + v}`; if (a + u >= 0 && b + v >= 0 && a + u < nx && b + v < ny && !seen.has(k)) { seen.add(k); q.push([a + u, b + v]); } } }
            if (seen.size > best) { best = seen.size; queue.splice(0, queue.length, ...seen); }
        }
        queue.forEach(k => open.add(k));
        const x0 = 198, y0 = 1, colors = [null, C.blue, C.green, C.red, C.note, C.red];
        let svg = '';
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
            const x = x0 + i * s, y = y0 + j * s, isOpen = open.has(`${i},${j}`), n = near(i, j);
            const edge = !isOpen && [-1, 0, 1].some(b => [-1, 0, 1].some(a => open.has(`${i + a},${j + b}`)));
            svg += `<rect x="${f(x)}" y="${f(y)}" width="${s}" height="${s}" fill="${isOpen ? C.plate : C.tints[edge ? 0 : 1]}" stroke="${C.contour}" stroke-width=".7"/>`;
            if (isOpen && n) svg += text(String(n), x + s / 2, y + s / 2 + 4, { size: 11.5, color: colors[Math.min(n, 5)] });
            if (edge && mine[j][i]) svg += stroke(`M${f(x + 6)} ${f(y + 12.5)}V${f(y + 3)}M${f(x + 3.5)} ${f(y + 12.5)}h5`, C.ink, 1) + fill(`M${f(x + 6)} ${f(y + 2.6)}l6 2.9l-6 2.9z`, C.red);
        }
        return { ground: `<rect width="${W}" height="${H}" fill="${C.land}"/>`, svg: svg + stroke(`M${x0} 0V${H}`, C.coast, 1.1) };
    },

    // The same coast in blocks, with a player and a chest picked out.
    'Minecraft-Client'({ C, stroke, fill, text }) {
        const s = 10, tone = v => (v < 0 ? C.land : v < 0.14 ? C.dry : v < 0.42 ? C.tints[0] : v < 0.72 ? C.tints[1] : v < 1 ? C.tints[2] : C.tints[3]);
        const depth = (x, y) => (x - 190) / 95 + 0.2 * Math.sin(y / 17) + 0.16 * Math.sin(x / 13 + y / 23) - 2.5 * Math.exp(-(((x - 322) / 40) ** 2 + ((y - 94) / 32) ** 2)) - 0.5 * Math.exp(-(((x - 360) / 16) ** 2 + ((y - 30) / 14) ** 2));
        const v = (i, j) => (i < 18 ? -1 : depth(i * s + 5, j * s + 5));
        let blocks = '', coast = '';
        for (let j = 0; j < 17; j++) for (let i = 0, from = 0; i < 40; i++) {
            const a = v(i, j);
            if (i === 39 || tone(v(i + 1, j)) !== tone(a)) {
                blocks += `<path d="M${from * s} ${j * s}h${(i + 1 - from) * s + 0.3}v${s + 0.3}H${from * s}z" fill="${tone(a)}"/>`;
                from = i + 1;
            }
            if ((a < 0) !== (v(i + 1, j) < 0)) coast += `M${(i + 1) * s} ${j * s}v${s}`;
            if ((a < 0) !== (v(i, j + 1) < 0)) coast += `M${i * s} ${(j + 1) * s}h${s}`;
        }
        const esp = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" fill-opacity=".16" stroke="${c}" stroke-width="1.3"/>`;
        return {
            ground: `<rect width="${W}" height="${H}" fill="${C.tints[1]}"/>` + blocks + stroke(coast, C.coast, 1.3, ' stroke-linecap="square"'),
            svg: fill('M308 82h8v8h-8zM306 91h12v10h-12zM308 101h8v9h-8z', C.ink) + esp(302, 78, 20, 36, C.note) + text('player', 312, 73, { size: 9, halo: true })
                + fill('M334 100h12v10h-12z', C.soft) + stroke('M334 104h12M340 103v3', C.land, 1.2) + esp(330, 96, 20, 18, C.yellow) + text('chest', 354, 108, { size: 9, anchor: 0, halo: true })
                + ['StorageESP', 'Freecam', 'Speed'].map((t, i) => text(t, 387, 153 + (i - 2) * 11, { size: 9, color: C.note, anchor: 1, halo: true })).join(''),
        };
    },

    // The city plan: two bases, three lanes, the prize in the middle.
    'deadlock-modkit'({ C, stroke, fill, text, rnd }) {
        const island = curve([[262, 14], [300, 9], [340, 16], [368, 44], [376, 84], [366, 128], [336, 156], [296, 161], [256, 154], [230, 126], [222, 84], [232, 42]], true);
        let blocks = '';
        for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) if (rnd() > 0.1) blocks += `M${f(214 + i * 19 + rnd() * 3)} ${f(10 + j * 17 + rnd() * 2)}h${f(11 + rnd() * 3)}v${f(9 + rnd() * 3)}h-${f(11 + rnd() * 3)}z`;
        const lanes = [`M298 24C250 34 244 60 244 85S250 136 298 146`, `M298 24V146`, `M298 24C346 34 354 60 354 85S346 136 298 146`], tints = [C.yellow, C.blue, C.green];
        const post = (x, y) => `<path d="M${x - 3.4} ${y}l3.4-3.4l3.4 3.4l-3.4 3.4z" fill="${C.plate}" stroke="${C.ink}" stroke-width="1"/>`;
        return {
            defs: `<clipPath id="isle"><path d="${island}"/></clipPath>`,
            svg: stroke(island, C.tints[1], 14) + stroke(island, C.tints[0], 6) + fill(island, C.land) + `<g clip-path="url(#isle)">${fill(blocks, C.coast, ' opacity=".28"')}</g>` + stroke(island, C.coast, 1.1)
                + lanes.map((d, i) => stroke(d, C.land, 8) + stroke(d, tints[i], 3)).join('')
                + [[246, 62], [246, 108], [298, 56], [298, 114], [352, 62], [352, 108]].map(p => post(...p)).join('')
                + fill(disc(298, 85, 10), C.plate, ` stroke="${C.note}" stroke-width="1.6"`) + fill('M298 78l2 5h5l-4 3.2l1.6 5l-4.6-3l-4.6 3l1.6-5l-4-3.2h5z', C.note)
                + [[298, 24, C.yellow], [298, 146, C.blue]].map(([x, y, c]) => `<rect x="${x - 9}" y="${y - 7}" width="18" height="14" fill="${c}" stroke="${C.ink}" stroke-width="1.2"/>`).join(''),
        };
    },

    // Follow the dashes.
    'fortnite-pirate-shop-autoclaim'({ C, stroke, fill, text }) {
        const isle = curve([[318, 34], [346, 28], [370, 44], [374, 70], [356, 88], [330, 86], [310, 72], [306, 50]], true), small = curve([[250, 118], [268, 112], [282, 122], [274, 136], [254, 136]], true);
        const palm = (x, y) => stroke(`M${x} ${y}q2-7 0-13m0 0q-6-3-9 1m9-1q6-3 9 1m-9-1q-3-5-8-4m8 4q3-5 8-4`, C.ink, 1.2);
        return {
            svg: [isle, small].map(d => stroke(d, C.tints[2], 26) + stroke(d, C.tints[1], 16) + stroke(d, C.dry, 7) + fill(d, C.land) + stroke(d, C.coast, 1.1)).join('')
                + stroke(curve([[200, 40], [226, 52], [238, 84], [226, 112], [244, 146], [292, 150], [312, 124], [300, 100], [318, 82], [336, 62]]), C.red, 1.8, ' stroke-dasharray="6 4"')
                + stroke('M331 53l13 13m0-13l-13 13', C.red, 3.4, ' stroke-linecap="round"') + palm(360, 62) + palm(266, 130)
                + stroke('M236 24h22M241 20v8M247 18v12M253 20v8', C.ink, 1.1) + text('free', 353, 46, { face: 'italic', size: 12, halo: true })
                + stroke('M352 128l-14-3q1 8 8 9h16q7-2 8-9zM352 126V106q12 6 12 14h-12M350 126v-16q-8 6-9 12h9', C.ink, 1.1) + fill('M352 106h-7v4.5h7z', C.ink),
        };
    },

    // The treemap as a chart's source diagram, with a glass over one corner.
    FolderLens({ C, stroke, text }) {
        const cells = [[206, 16, 78, 74, 0, 'Videos'], [206, 90, 46, 64, 1, 'Games'], [252, 90, 32, 36, 2, ''], [252, 126, 32, 28, 3, ''], [284, 16, 58, 46, 1, 'Pictures'], [342, 16, 44, 46, 2, 'Music'], [284, 62, 40, 52, 2, 'Apps'], [324, 62, 34, 30, 0, ''], [358, 62, 28, 30, 3, ''], [324, 92, 26, 22, 3, ''], [350, 92, 36, 22, 1, ''], [284, 114, 34, 40, 0, ''], [318, 114, 38, 22, 2, ''], [318, 136, 38, 18, 3, ''], [356, 114, 30, 40, 1, '']];
        const tones = [C.tints[0], C.tints[1], C.land, C.dry];
        const map = cells.map(([x, y, w, h, t]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${tones[t]}" stroke="${C.ink}" stroke-width=".8"/>`).join('');
        const lx = 341, ly = 104, r = 31;
        return {
            ground: `<rect width="${W}" height="${H}" fill="${C.land}"/><rect x="192" y="0" width="210" height="${H}" fill="${C.plate}"/>` + stroke(`M192 0V${H}`, C.coast, 1.1),
            defs: `<clipPath id="lens"><circle cx="${lx}" cy="${ly}" r="${r}"/></clipPath>`,
            svg: map + cells.filter(c => c[5]).map(([x, y, , , , t]) => text(t, x + 5, y + 12, { size: 9.5, anchor: 0 })).join('')
                + stroke(`M${lx + 23} ${ly + 23}L${lx + 42} ${ly + 42}`, C.ink, 7, ' stroke-linecap="round"')
                + `<g clip-path="url(#lens)"><g transform="translate(${lx} ${ly})scale(1.9)translate(${-lx} ${-ly})">${map}</g></g>` + `<circle cx="${lx}" cy="${ly}" r="${r}" fill="none" stroke="${C.ink}" stroke-width="3"/>` + stroke(arc(lx, ly, r - 6, -70, -20), C.plate, 2.4, ' stroke-linecap="round" opacity=".9"'),
        };
    },

    // Four ports and the ferries between them.
    FTPortal({ C, stroke, fill, text, rnd }) {
        const ports = [[238, 42, 'Windows'], [356, 38, 'Android'], [360, 118, 'iOS'], [240, 124, 'Browser']], hub = [299, 81];
        const island = ([x, y]) => curve(Array.from({ length: 9 }, (_, k) => at(x, y, 21 + rnd() * 4, k * 40)), true);
        const isles = ports.map(island), icon = [
            'M-10-7H10V5H-10zM-13 8H13', 'M-5-10H5V10H-5zM-2 7H2', 'M-5-10H5V10H-5zM-2-7.5H2', 'M-11-8H11V8H-11zM-11-3.5H11M-8.5-5.8h.01M-6-5.8h.01'];
        const way = p => { const dx = hub[0] - p[0], dy = hub[1] - p[1]; return `M${P(p)}Q${P([p[0] + dx / 2 - dy * 0.18, p[1] + dy / 2 + dx * 0.18])} ${P(hub)}`; };
        const ferry = `<path d="M-7 0L-5-3H4L8 0L4 3H-5z" fill="${C.ink}"/>`;
        return {
            svg: isles.map(d => stroke(d, C.tints[1], 14)).join('') + isles.map(d => stroke(d, C.dry, 5) + fill(d, C.land) + stroke(d, C.coast, 1)).join('')
                + `<g stroke="${C.plate}" stroke-width="0">${ports.map(p => stroke(way(p), C.note, 1.3, ' stroke-dasharray="5 3"')).join('')}</g>` + isles.map((d, i) => `<g>${fill(d, C.land)}${stroke(d, C.coast, 1)}<g transform="translate(${ports[i][0]} ${ports[i][1] - 2})" fill="${C.plate}" stroke="${C.ink}" stroke-width="1.3" stroke-linecap="round"><path d="${icon[i]}"/></g></g>`).join('')
                + fill(disc(...hub, 7), C.plate, ` stroke="${C.note}" stroke-width="1.6"`) + fill(disc(...hub, 2.4), C.note)
                + `<g class="moves">${[0, 2].map(i => `<g>${ferry}<animateMotion dur="9s" begin="${i ? '-4.5s' : '0s'}" repeatCount="indefinite" rotate="auto" keyPoints="${i ? '1;0;0' : '0;1;1'}" keyTimes="0;.94;1" calcMode="linear" path="${way(ports[i])}"/></g>`).join('')}</g>`
                + ports.map(([x, y, t], i) => text(t, x, y + (i < 2 ? 36 : 36), { size: 9.5, halo: true })).join(''),
        };
    },

    // A barrier across the channel. Whole, it is stopped; in pieces, it is through.
    'gdpi-tray'({ C, stroke, fill, text }) {
        let piles = '';
        for (let y = 14; y < 164; y += 9) if (Math.abs(y - 68) > 15) piles += disc(300, y, 2.6);
        const can = (x, y) => fill(`M${x - 4} ${y - 9}h8v9h-8z`, C.red, ` stroke="${C.ink}" stroke-width=".8"`) + stroke(`M${x - 7} ${y}h14`, C.ink, 1), cone = (x, y) => fill(`M${x} ${y - 10}l5 10h-10z`, C.green, ` stroke="${C.ink}" stroke-width=".8"`) + stroke(`M${x - 7} ${y}h14`, C.ink, 1);
        const box = (x, y, w, c) => `<rect x="${x}" y="${y - 4.5}" width="${w}" height="9" fill="${c}"/>`;
        return {
            svg: `<rect x="286" y="8" width="28" height="154" fill="${C.note}" opacity=".12"/>` + fill(piles, C.ink)
                + stroke('M214 68H386m-6-4l6 4l-6 4', C.blue, 1, ' opacity=".7"') + [226, 250, 268, 294, 318, 330, 354].map((x, i) => box(x, 68, [16, 8, 14, 10, 6, 14, 12][i], C.blue)).join('')
                + can(286, 50) + can(314, 50) + cone(286, 96) + cone(314, 96)
                + stroke('M214 126H290', C.soft, 1) + box(232, 126, 50, C.soft) + stroke('M288 119l12 14m0-14l-12 14', C.red, 2.6)
                + text('in pieces', 350, 86, { size: 9.5, color: C.blue }) + text('whole', 257, 144, { size: 9.5, color: C.soft }),
        };
    },

    // A marina: every icon has its berth, and a whole pontoon can be moved.
    desknest({ C, stroke, fill }) {
        const tones = [C.blue, C.note, C.green, C.yellow, C.red], pen = (x, y, nx, ny, tabs, k) => {
            const w = nx * 20 + 8, h = ny * 20 + 16;
            let s = '';
            for (let i = 0; i < tabs; i++) s += `<path d="M${x + 4 + i * 22} ${y}v-6q0-3 3-3h13q3 0 3 3v6z" fill="${i ? C.tints[1] : C.land}" stroke="${C.ink}" stroke-width="1"/>`;
            s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${C.land}" stroke="${C.ink}" stroke-width="1.3"/>`;
            for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) s += `<rect x="${x + 8 + i * 20}" y="${y + 7 + j * 20}" width="12" height="12" rx="2.5" fill="${tones[(i * 2 + j + k) % 5]}"/>` + stroke(`M${x + 9 + i * 20} ${y + 22 + j * 20}h10`, C.soft, 1.2);
            return s;
        };
        return {
            svg: pen(222, 30, 3, 2, 2, 0) + pen(314, 24, 3, 1, 1, 3) + `<rect x="314" y="82" width="68" height="56" rx="3" fill="none" stroke="${C.note}" stroke-width="1.2" stroke-dasharray="4 3"/>`
                + stroke('M296 124Q306 112 316 111m-6-4l7 4l-5 5', C.note, 1.4) + pen(238, 112, 2, 1, 1, 2),
        };
    },

    // A hull over a rising bottom: draught, squat, and what is left under her.
    'ukc-planner'({ C, stroke, fill, text }) {
        const sea = 58, keel = 108, bed = [[190, 146], [216, 143], [246, 147], [272, 138], [300, 134], [326, 139], [352, 131], [380, 136], [410, 128]];
        const hull = (d, more) => `<path d="M216 ${34 + d}H348L372 ${30 + d}Q370 ${72 + d} 356 ${86 + d}Q368 ${88 + d} 368 ${95 + d}Q366 ${keel + d} 350 ${keel + d}H232Q222 ${106 + d} 220 ${92 + d}z"${more}/>`;
        const span = (x, a, b, c) => stroke(`M${x} ${a}V${b}M${x - 3} ${a + 5}l3-5l3 5M${x - 3} ${b - 5}l3 5l3-5`, c, 1.4);
        return {
            svg: `<rect x="196" y="${sea}" width="204" height="110" fill="${C.tints[1]}"/>` + hull(6, ` fill="none" stroke="${C.soft}" stroke-width=".9" stroke-dasharray="4 3"`) + hull(0, ` fill="${C.plate}" stroke="${C.ink}" stroke-width="1.5"`)
                + stroke(`M222 34V16H246V34M228 16V10M226 22H242M262 34v-6h20v6M290 34v-6h20v6M318 34v-6h20v6`, C.ink, 1.2) + stroke(`M196 ${sea}H400`, C.safety, 1.3)
                + fill(curve(bed) + 'V180H190z', C.land) + stroke(curve(bed), C.coast, 1.2)
                + span(260, sea, keel, C.safety) + span(300, keel, 134, C.note)
                + text('draught', 266, 87, { size: 10, anchor: 0, color: C.safety }) + text('UKC', 307, 127, { size: 12, anchor: 0, color: C.note, halo: true }) + text('squat', 243, 125, { size: 9.5, face: 'slope', color: C.soft, halo: true }),
        };
    },

    // Floes, a lead through them, and the ice egg that says what they are.
    polaris({ C, stroke, fill, text, rnd }) {
        const s = 25, corner = new Map();
        const at2 = (i, j) => { const k = `${i},${j}`; if (!corner.has(k)) corner.set(k, [196 + i * s + (rnd() - 0.5) * 13, 2 + j * s + (rnd() - 0.5) * 13]); return corner.get(k); };
        const lead = [[196, 146], [226, 134], [250, 108], [282, 98], [306, 72], [334, 58], [352, 30], [384, 6]];
        const far = (x, y) => Math.min(...lead.slice(1).map(([bx, by], i) => { const [ax, ay] = lead[i], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))); return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)); }));
        let floes = '';
        for (let j = 0; j < 7; j++) for (let i = 0; i < 8; i++) {
            const q = [at2(i, j), at2(i + 1, j), at2(i + 1, j + 1), at2(i, j + 1)], cx = q.reduce((a, p) => a + p[0], 0) / 4, cy = q.reduce((a, p) => a + p[1], 0) / 4;
            if (far(cx, cy) < 17) continue;
            floes += `M${q.map(([x, y]) => P([cx + (x - cx) * 0.87, cy + (y - cy) * 0.87])).join('L')}z`;
        }
        const egg = [342, 116];
        return {
            ground: `<rect width="${W}" height="${H}" fill="${C.land}"/><rect x="190" width="220" height="${H}" fill="${C.tints[0]}"/>` + stroke(`M190 0V${H}`, C.coast, 1.1),
            svg: fill(floes, C.plate, ` stroke="${C.contour}" stroke-width=".9" stroke-linejoin="round"`) + stroke(curve(lead), C.note, 1.5, ' stroke-dasharray="5 3"')
                + heading(296, 84, 42, fill('M0-13C4-8 5-4 5 1V11H-5V1C-5-4-4-8 0-13z', C.ink))
                + `<ellipse cx="${egg[0]}" cy="${egg[1]}" rx="27" ry="37" fill="${C.plate}" stroke="${C.ink}" stroke-width="1.5"/>` + stroke(`M${egg[0] - 23} ${egg[1] - 18}h46M${egg[0] - 27} ${egg[1]}h54M${egg[0] - 23} ${egg[1] + 18}h46`, C.ink, 0.8)
                + [['8', 0, -22], ['5', -10, -5], ['3', 10, -5], ['6', -10, 13], ['4', 10, 13], ['5', -9, 30], ['4', 9, 30]].map(([t, x, y]) => text(t, egg[0] + x, egg[1] + y, { size: 12 })).join(''),
        };
    },

    // Flue gas, scrubbed and cooled, through the deck seal and down into the tanks.
    'inert-gas-simulator'({ C, stroke, fill, text }) {
        const tanks = [0, 1, 2, 3, 4].map(i => 214 + i * 34), line = 84;
        return {
            svg: fill('M206 104H386L380 150Q378 154 372 154H218Q210 154 209 146z', C.plate, ` stroke="${C.ink}" stroke-width="1.5"`)
                + tanks.map(x => `<rect x="${x}" y="110" width="30" height="38" fill="${C.tints[0]}" stroke="${C.soft}" stroke-width=".8"/><rect x="${x}" y="132" width="30" height="16" fill="${C.coast}" opacity=".55"/>`).join('')
                + stroke(`M306 52H330V${line}M229 ${line}H365${tanks.map(x => `M${x + 15} ${line}V118`).join('')}`, C.note, 2) + tanks.map(x => fill(`M${x + 10} 92l10 7v-7l-10 7z`, C.ink)).join('')
                + `<rect x="214" y="22" width="26" height="40" rx="4" fill="${C.tints[1]}" stroke="${C.ink}" stroke-width="1.4"/>` + stroke('M217 34H237M217 42H237M217 50H237', C.safety, 0.9, ' stroke-dasharray="2 2"') + stroke('M198 54H214M240 30H254', C.red, 2)
                + `<circle cx="265" cy="34" r="11" fill="${C.plate}" stroke="${C.ink}" stroke-width="1.4"/>` + fill('M259 28l13 6l-13 6z', C.ink) + stroke('M276 34H284V52H288', C.note, 2)
                + `<rect x="288" y="40" width="20" height="26" fill="${C.tints[0]}" stroke="${C.ink}" stroke-width="1.4"/>` + stroke('M288 54q5-3 10 0t10 0', C.safety, 1.1)
                + text('scrubber', 227, 74, { size: 8.5, color: C.soft, halo: true }) + text('deck seal', 298, 35, { size: 8.5, color: C.soft, halo: true }) + text('O2 4%', 372, 76, { size: 11, color: C.note, anchor: 1, halo: true }),
        };
    },

    // Two alongside, three at anchor, one on her way in.
    'port-congestion-sim'({ C, stroke, fill, text }) {
        const ship = (x, y, turn, c, k = 1) => heading(x, y, turn, `<g transform="scale(${k})">${fill('M0-19C4-14 6-9 6-4V15Q6 18 3 18H-3Q-6 18-6 15V-4C-6-9-4-14 0-19z', c, ` stroke="${C.ink}" stroke-width="1.2"`)}${stroke('M-4 9H4M-4 4H4M-4-1H4M-4-6H4', C.ink, 0.8)}</g>`);
        const anchor = (x, y) => stroke(`M${x} ${y - 5}V${y + 6}M${x - 3.4} ${y - 2}h6.8M${x - 6} ${y + 1}q1 6 6 6t6-6`, C.note, 1.5) + `<circle cx="${x}" cy="${y - 7}" r="2" fill="none" stroke="${C.note}" stroke-width="1.3"/>`;
        const roads = [[338, 42], [362, 92], [322, 134]];
        return {
            svg: [46, 118].map(y => `<path d="M180 ${y - 7}H262V${y + 7}H180z" fill="${C.land}" stroke="${C.ink}" stroke-width="1.3"/>` + stroke(`M206 ${y}H258`, C.soft, 0.8, ' stroke-dasharray="2 2"')).join('')
                + ship(236, 31, 90, C.blue) + ship(236, 133, 90, C.green) + text('1', 272, 50, { size: 11, color: C.note }) + text('2', 272, 122, { size: 11, color: C.note })
                + roads.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="23" fill="none" stroke="${C.note}" stroke-width="1.1" stroke-dasharray="4 3"/>` + ship(x - 7, y, 24, [C.yellow, C.red, C.plate][i], 0.8) + anchor(x + 10, y)).join('')
                + stroke('M314 52Q284 64 262 82m2-7l-3 8l8-1', C.track, 1.4, ' stroke-dasharray="5 3"'),
        };
    },

    // The slop chest: everything on the shelf, everything on the list.
    'bonded-store'({ C, stroke, fill, text }) {
        const bottle = (x, y, c) => fill(`M${x - 2.5} ${y - 34}h5v9q5 3 5 9V${y}h-15v-16q0-6 5-9z`, c, ` stroke="${C.ink}" stroke-width="1.1"`) + fill(`M${x - 7} ${y - 13}h14v8h-14z`, C.plate);
        const pack = (x, y, c) => `<path d="M${x} ${y}v-22h15v22z" fill="${c}" stroke="${C.ink}" stroke-width="1.1"/>` + stroke(`M${x} ${y - 15}h15`, C.ink, 0.9);
        const tin = (x, y, c) => `<path d="M${x} ${y}v-18h13v18z" fill="${c}" stroke="${C.ink}" stroke-width="1.1"/>` + stroke(`M${x} ${y - 14}h13M${x} ${y - 4}h13`, C.ink, 0.7);
        const phone = [350, 86];
        return {
            svg: `<rect x="208" y="22" width="108" height="128" fill="${C.plate}" stroke="${C.ink}" stroke-width="1.7"/>` + fill('M208 82h108v5h-108zM208 145h108v5h-108z', C.ink)
                + bottle(222, 82, C.green) + bottle(241, 82, C.yellow) + pack(255, 82, C.red) + pack(272, 82, C.blue) + tin(294, 82, C.dry)
                + tin(215, 145, C.red) + tin(231, 145, C.red) + tin(223, 127, C.blue) + pack(252, 145, C.yellow) + pack(269, 145, C.yellow) + bottle(299, 145, C.blue)
                + `<rect x="${phone[0] - 21}" y="${phone[1] - 40}" width="44" height="82" rx="6" fill="${C.plate}" stroke="${C.ink}" stroke-width="2"/>` + stroke([0, 1, 2, 3, 4].map(i => `M${phone[0] - 13} ${phone[1] - 24 + i * 12}h16`).join(''), C.soft, 1.6) + stroke([0, 1, 2, 3, 4].map(i => `M${phone[0] + 9} ${phone[1] - 24 + i * 12}h7`).join(''), C.note, 1.6) + stroke(`M${phone[0] - 13} ${phone[1] + 33}h29`, C.ink, 1.2),
        };
    },

    // Collect every point, then reach the gate.
    Cubby({ C, stroke, fill }) {
        const ledge = (x, y, w, h = 200) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${C.land}"/>` + stroke(`M${x} ${y + h}V${y}h${w}v${h}`, C.coast, 1.4) + fill(`M${x} ${y}h${w}v5h-${w}z`, C.dry);
        const point = (x, y) => `<circle cx="${x}" cy="${y}" r="4.4" fill="${C.yellow}" stroke="${C.ink}" stroke-width="1.1"/>`;
        return {
            ground: `<rect width="${W}" height="${H}" fill="${C.land}"/><rect x="190" width="220" height="${H}" fill="${C.tints[2]}"/>` + stroke(`M190 0V${H}`, C.coast, 1.1),
            svg: ledge(190, 130, 52) + ledge(262, 104, 34) + ledge(300, 66, 30, 10) + ledge(346, 86, 60) + fill([242, 252, 296, 306, 316, 326, 336].map(x => `M${x} 162l5-12l5 12z`).join(''), C.red)
                + stroke('M226 116Q246 58 276 92Q292 34 314 52Q336 40 352 72', C.track, 1.3, ' stroke-dasharray="3 3"')
                + `<rect x="214" y="112" width="18" height="18" rx="2" fill="${C.blue}" stroke="${C.ink}" stroke-width="1.6"/>` + fill('M219 118h3v4h-3zM225 118h3v4h-3z', C.plate)
                + point(247, 80) + point(279, 80) + point(315, 38) + point(340, 48)
                + `<path d="M362 86V60q0-10 10-10t10 10V86z" fill="${C.plate}" stroke="${C.note}" stroke-width="2.4"/>`,
        };
    },

    // A sound trace with the part worth keeping marked off.
    clipmp3({ C, stroke, fill, rnd }) {
        let out = '', kept = '';
        for (let i = 0; i < 45; i++) {
            const x = 206 + i * 4.1, a = 5 + 38 * Math.abs(Math.sin(i / 5.2)) * (0.45 + 0.55 * rnd()) * (0.6 + 0.4 * Math.sin(i / 14)), d = `M${f(x)} ${f(100 - a)}V${f(100 + a)}`;
            if (i > 11 && i < 33) kept += d; else out += d;
        }
        return {
            svg: `<rect x="253" y="46" width="88" height="108" fill="${C.note}" opacity=".12"/>` + stroke(out, C.contour, 2.4, ' stroke-linecap="round"') + stroke(kept, C.blue, 2.4, ' stroke-linecap="round"')
                + stroke('M253 40V158M341 40V158', C.note, 1.6) + fill('M247 34h12v7l-6 5l-6-5zM335 34h12v7l-6 5l-6-5z', C.note)
                + `<g fill="none" stroke="${C.ink}" stroke-width="2.6" stroke-linecap="round"><path d="M284 26l-4 4a6 6 0 0 1-9-9l6-6a6 6 0 0 1 9 0M281 23a6 6 0 0 0 9 0l6-6a6 6 0 0 0-9-9l-4 4" transform="translate(-66 8)"/><path d="M236 27H302m-6-5l6 5l-6 5" stroke-width="1.6"/></g>`
                + fill('M318 32a5 4 0 1 1-1-3V14l14-3v18a5 4 0 1 1-1-3V17l-12 2.6z', C.ink),
        };
    },

    // For the ship only: the card for age of troll is the match on the page.
    ageoftroll({ C, stroke, fill }) {
        const fort = (x, c) => fill(`M${x} 128V68h9v9h9v-9h10v9h9v-9h9v60z`, c, ` stroke="${C.ink}" stroke-width="1.8"`) + fill(`M${x + 16} 128v-16q7-9 14 0v16z`, C.ink) + stroke(`M${x + 23} 68V44`, C.ink, 1.6) + fill(`M${x + 23} 44l15 6l-15 6z`, c);
        const troll = (x, r) => `<circle cx="${x}" cy="${128 - r}" r="${r}" fill="${C.yellow}" stroke="${C.ink}" stroke-width="1.6"/>` + fill(disc(x - r / 3, 128 - r * 1.2, r / 7) + disc(x + r / 3, 128 - r * 1.2, r / 7), C.ink) + stroke(`M${f(x - r / 2)} ${f(128 - r * 0.7)}q${f(r / 2)} ${f(r / 2)} ${f(r)} 0`, C.ink, 1.6);
        return {
            ground: `<rect width="${W}" height="${H}" fill="${C.tints[2]}"/><rect y="128" width="${W}" height="60" fill="${C.dry}"/>` + stroke('M0 128H400', C.coast, 1.6),
            svg: fort(208, C.blue) + fort(338, C.red) + troll(272, 15) + troll(300, 9) + troll(322, 11),
        };
    },
};
