// The ship at the foot of the page. What used to be a row of badges is her
// cargo: one container each, and each its own link.
//
// A picture in a README can carry one link only, so she is built out of many:
// a strip for the bridge, then a row of pictures per tier of containers with a
// piece of the accommodation in front of it, then the hull and the sea. They
// are set edge to edge, and every joint falls on a deck line or a container
// frame, where a hair's gap does not show.
//
// She is also restowed to suit the screen: five tiers high on a phone, and
// longer and lower as there is room, down to three. A README has no style
// sheet to do that with, but a <source> may carry a width of its own. So the
// pictures run on in one line, their widths change with the screen, and the
// line breaks where a tier is full. Pieces a layout has no use for get no width.
import { readFileSync } from 'node:fs';
import { themed } from './markup.mjs';
import { DISPLAYS } from './palette.mjs';
import { Lettering, width } from './lettering.mjs';
import { rng } from './seabed.mjs';

const WIDE = 880, BOX = 160, HIGH = 100, HOUSE = 122;    // the page's width, and the sizes the pieces are drawn at
// house + bays x box + fore fill the width, and a second house must not fit
// after the last box: that is what sends the next tier to a new line.
// The widths of a README on GitHub go up with the screen, drop at 768 where the
// profile's side column appears, and stop at 846 px.
export const LAYOUTS = {
    narrow: { bays: 5, house: 104, box: 138, fore: 86, media: '(max-width: 479.98px)', hull: 236, sea: 100, top: 112, name: 50, small: 13 },
    middle: { bays: 6, house: 112, box: 112, fore: 96, media: '(min-width: 480px) and (max-width: 659.98px), (min-width: 768px) and (max-width: 945.98px)', hull: 214, sea: 92, top: 86, name: 44, small: 11 },
    wide: { bays: 8, house: 114, box: 83, fore: 102, media: '(min-width: 660px) and (max-width: 767.98px), (min-width: 946px)', hull: 196, sea: 84, top: 72, name: 38, small: 9 },
};
const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const LOGOS = read('logos.json');
export const CARGO = read('cargo.json').containers;
const f = v => String(Math.round(v * 10) / 10);

// Above the water she looks the same on either theme. GitHub overrules a
// picture's choice of theme and screen together when a reader has fixed their
// theme, so only one of the two is ever asked of a piece.
const PAINT = { boot: '#a5402c', house: '#dfe4e8', deck: '#b4bcc2', glass: '#33495b', lit: '#ffd98a', ink: '#14181c', lamp: '#ffe9a8', funnel: '#21618f' };
const HULL = { paper: { hull: '#22384c', boot: '#a5402c' }, night: { hull: '#1f3345', boot: '#7e3325' } };
const page = (w, h, title, body, { defs = '', style = '' } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${title}">
<!-- Drawn by chart/ship.mjs. Edit that, not this. -->
${style ? `<style>${style}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>\n` : ''}<defs>${defs}</defs>
${body}
</svg>
`;

// Where each tier starts in the run of containers. Top tier first; when they
// do not come out even it is the top one that is short, loaded from aft.
export function tierStarts(count, bays) {
    const starts = [0];
    for (let i = count % bays || bays; i < count; i += bays) starts.push(i);
    return starts;
}

const counts = survey => ({
    downloads: survey.repos.reduce((a, r) => a + r.downloads, 0),
    followers: survey.profile?.followers,
    views: survey.profile?.views,
});

const light = hex => [0.2126, 0.7152, 0.0722].reduce((a, w, i) => { const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255; return a + w * (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0);

export function container(c, survey) {
    const paint = PAINT, type = new Lettering(), h = HIGH, w = BOX, { color } = c;
    const ink = 1.05 / (light(color) + 0.05) >= 2.9 ? '#ffffff' : '#15181c';
    const count = c.count && counts(survey)[c.count], says = c.says || (count != null ? count.toLocaleString('en-US') : '');
    let ribs = '', body = `<rect x=".8" y=".5" width="${w - 1.6}" height="${h - 1}" fill="${color}"/>`;
    for (let x = 8; x < w - 6; x += 5) ribs += `M${x} 6V${h - 6}`;
    body += `<path d="${ribs}" stroke="#000" stroke-opacity=".1" stroke-width="2"/>`;
    const mark = (cx, cy, size) => {
        const logo = LOGOS[c.logo];
        // Languages whose mark is only their name spelled out get a letter tile.
        if (logo.tile) return `<rect x="${f(cx - size / 2)}" y="${f(cy - size / 2)}" width="${size}" height="${size}" rx="${f(size / 8)}" fill="${ink}"/>` + type.line(logo.tile, { face: 'sans', size: size * (logo.tile.length > 1 ? 0.62 : 0.86), x: cx, y: cy + size * (logo.tile.length > 1 ? 0.22 : 0.31), anchor: 0.5, attrs: ` fill="${color}" stroke="${color}" stroke-width="30"` });
        size *= logo.scale || 1;
        const k = size / 24;
        return `<g transform="translate(${f(cx - size / 2)} ${f(cy - size / 2)}) scale(${k.toFixed(3)})"${logo.d ? ` fill="${ink}"` : ` fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"`}><path d="${logo.d || logo.line}"/></g>`;
    };
    // The biggest size at which the text fits, up to max.
    const put = (text, x, y, max, room, anchor, faint) => {
        let size = max;
        while (size > 6 && width(text, { face: 'sans', size, track: 8 }) > room) size -= 0.5;
        return type.line(text, { face: 'sans', size, x, y: y + size * 0.35, anchor, track: 8, attrs: ` fill="${ink}"${faint ? ' fill-opacity=".85"' : ''}` });
    };
    if (says) body += put(c.name, w / 2, 29, 24, 142, 0.5, true) + put(says, w / 2, 63, 38, 143, 0.5);
    else body += mark(w / 2, 34, 38) + put(c.name, w / 2, 75, 29, 143, 0.5);
    // Top and bottom rails, end posts, corner castings.
    body += `<path d="M.8 2.5H${w - 0.8}M.8 ${h - 2.5}H${w - 0.8}" stroke="#000" stroke-opacity=".38" stroke-width="4"/><path d="M2.8 .5V${h - 0.5}M${w - 2.8} .5V${h - 0.5}" stroke="#000" stroke-opacity=".28" stroke-width="4"/>`
        + `<path d="${[[0.8, 0.5], [w - 7.8, 0.5], [0.8, h - 5.5], [w - 7.8, h - 5.5]].map(([x, y]) => `M${x} ${y}h7v5h-7z`).join('')}" fill="${paint.ink}"/><path d="${[[4.3, 3], [w - 4.3, 3], [4.3, h - 3], [w - 4.3, h - 3]].map(([x, y]) => `M${x - 1.5} ${y}h3`).join('')}" stroke="${paint.deck}" stroke-width="1.8" stroke-linecap="round"/>`;
    return page(w, h, says ? `${c.name}: ${says}` : c.name, body, { defs: type.defs() });
}

// The accommodation is drawn 122 wide whatever width it gets on the page.
const across = L => HOUSE / L.house;

// One tier's worth of the ship abaft the containers: casing and accommodation.
export function aft(tier, tiers, L) {
    const p = PAINT, h = L.box * HIGH / BOX * across(L), decks = 2, d = h / decks, last = tier === tiers - 1;
    let body = tier === 0 ? '' : `<rect x="8" y="0" width="34" height="${h}" fill="${p.deck}" stroke="none"/><path d="M8 0V${h}" stroke="${p.ink}" stroke-width="1.4"/>`;
    // The funnel stands on the casing and takes up the top tier.
    if (tier === 0) body += `<path d="M10 0H40L42 ${h}H8z" fill="${p.funnel}" stroke="${p.ink}" stroke-width="1.4"/><path d="M9.4 ${h * 0.3}H40.6V${h * 0.62}H9z" fill="#fff"/><path transform="translate(25 ${h * 0.46}) scale(${h / 40})" d="M0-5L1.4-1.7L5-1.5L2.2.8L3.1 4.2L0 2.3L-3.1 4.2L-2.2.8L-5-1.5L-1.4-1.7z" fill="${p.boot}"/>`;
    else for (let i = 0; i < decks; i++) body += `<path d="M14 ${f(i * d + d * 0.3)}h22M14 ${f(i * d + d * 0.45)}h22M14 ${f(i * d + d * 0.6)}h22" stroke="${p.ink}" stroke-opacity=".45" stroke-width="1.4"/>`;
    body += `<rect x="42" y="0" width="74" height="${h}" fill="${p.house}"/><path d="M42 0V${h}M116 0V${h}" stroke="${p.ink}" stroke-width="1.4"/>`;
    const r = rng(tier * 7 + 3);
    for (let i = 0; i < decks; i++) {
        const y = i * d, wh = d * 0.32;
        for (let k = 0; k < 5; k++) if (!(last && i === 1 && k === 2)) {
            const lit = r() < 0.45;
            body += `<rect x="${49 + k * 13}" y="${f(y + d * 0.32)}" width="8" height="${f(wh)}" rx="1" fill="${lit ? p.lit : p.glass}"/>`;
        }
        // Each deck's edge, with its rail; the bottom one hides the joint.
        body += `<path d="M42 ${f(y + d - 1)}H120" stroke="${p.ink}" stroke-width="2"/><path d="M116 ${f(y + d - 8)}H121V${f(y + d)}" fill="none" stroke="${p.ink}" stroke-width=".9"/>`;
    }
    body += `<path d="M8 ${h - 1}H42" stroke="${p.ink}" stroke-width="2"/>`;
    if (last) body += `<rect x="74" y="${f(h - d + d * 0.24)}" width="11" height="${f(d * 0.76)}" fill="${p.boot}" stroke="${p.ink}" stroke-width="1"/>`;
    // A free-fall lifeboat on its slip over the stern.
    if (tier === tiers - 2) body += `<g transform="translate(12 ${f(h * 0.62)}) rotate(-24)"><path d="M-9-7H11q9 2 11 8q-3 6-11 6H-9q-4-7 0-14z" fill="#e8772e" stroke="${p.ink}" stroke-width="1.3"/><path d="M-3-7v-4h9v4" fill="#e8772e" stroke="${p.ink}" stroke-width="1.2"/></g>`;
    return page(HOUSE, h, 'Accommodation', body);
}

// Wheelhouse, mast and funnel smoke.
export function top(L) {
    const p = PAINT, h = L.top * across(L), y = h - 27, mast = Math.max(12, h - 66);
    let panes = '';
    for (let k = 0; k < 7; k++) panes += `<path d="M${46 + k * 10.4} ${y + 7}h8.4l-1 11h-7.4z" fill="${p.lit}"/>`;
    const puff = (i, x, r) => `<circle class="puff" style="animation-delay:-${i * 1.5}s" cx="${x}" cy="${h - 8}" r="${r}" fill="${p.deck}"/>`;
    return page(WIDE * across(L), h, 'Bridge', `<g opacity=".7">${[0, 1, 2, 3].map(i => puff(i, 26, 5)).join('')}</g><path d="M14 ${h}V${h - 9}M22 ${h}V${h - 13}M31 ${h}V${h - 9}" stroke="${p.ink}" stroke-width="4"/><path d="M12 ${h - 0.5}H40" stroke="${p.ink}" stroke-width="2"/>`
        + `<path d="M80 ${y}V${mast}M72 ${mast + 14}H88M75 ${mast + 6}H85" stroke="${p.ink}" stroke-width="2"/><path d="M80 ${y}V${mast}M72 ${mast + 14}H88M75 ${mast + 6}H85" stroke="${p.house}" stroke-width="1"/>`
        + `<rect class="scan" x="70" y="${mast + 10}" width="20" height="3.4" rx="1" fill="${p.house}" stroke="${p.ink}" stroke-width=".9"/>`
        // The ensign at the gaff, to the proportions the flag law gives. She is
        // heading right, so it streams left and shows its reverse: hoist, crescent
        // and star run from right to left.
        + `<g transform="translate(78 ${mast + 1}) scale(20)"><path d="M0 0C-.25-.07-.5.07-.75 0S-1.25-.07-1.5 0V1C-1.25.93-1 1.07-.75 1S-.25.93 0 1z" fill="#e30a17" stroke="${p.ink}" stroke-width=".035"/><circle cx="-.5" cy=".5" r=".25" fill="#fff"/><circle cx="-.5625" cy=".5" r=".2" fill="#e30a17"/><path transform="translate(-.82 .5) rotate(90) scale(.025)" d="M0-5L1.12-1.55L4.76-1.55L1.82.59L2.94 4.05L0 1.91L-2.94 4.05L-1.82.59L-4.76-1.55L-1.12-1.55z" fill="#fff"/></g>`
        + `<path d="M36 ${h}V${y + 3}H42V${y}H118V${y + 3}H121V${h}z" fill="${p.house}" stroke="${p.ink}" stroke-width="1.4"/>${panes}<path d="M36 ${h - 1}H121" stroke="${p.ink}" stroke-width="2"/>`
        + `<circle cx="80" cy="${mast}" r="8" fill="${p.lamp}" opacity=".3"/>` + `<circle cx="80" cy="${mast}" r="2.8" fill="${p.lamp}" stroke="${p.ink}" stroke-width=".7"/>`
        // Bow to the right, so this is her starboard side: green.
        + `<circle cx="117" cy="${y + 7}" r="7" fill="#3ddc84" opacity=".3"/>` + `<circle cx="117" cy="${y + 7}" r="2.6" fill="#2fb56d" stroke="${p.ink}" stroke-width=".7"/>`,
    { style: `.puff{animation:u 6s linear infinite}@keyframes u{from{transform:translate(0,0) scale(1);opacity:.8}to{transform:translate(-15px,-${h - 26}px) scale(2);opacity:0}}.puff,.scan{transform-box:fill-box;transform-origin:center}.scan{animation:s 2.6s ease-in-out infinite}@keyframes s{50%{transform:scaleX(.18)}}` });
}

// The foremast, beside the lowest tier. Its light is lower than the one aft.
export function fore(L) {
    const p = PAINT, h = L.box * HIGH / BOX, x = L.fore * 0.52, y = 12;
    return page(L.fore, h, 'Foremast', `<path d="M${x} ${h}V${y}M${x} ${y + 8}L${x + 32} ${h}M${x} ${y + 8}L${x - 32} ${h}" stroke="${p.ink}" stroke-width="1" fill="none"/><path d="M${x} ${h}V${y}M${x - 8} ${y + 16}H${x + 8}" stroke="${p.ink}" stroke-width="3.4"/><path d="M${x} ${h}V${y}M${x - 8} ${y + 16}H${x + 8}" stroke="${p.house}" stroke-width="1.8"/>`
        + `<circle cx="${x}" cy="${y}" r="8" fill="${p.lamp}" opacity=".3"/>` + `<circle cx="${x}" cy="${y}" r="2.8" fill="${p.lamp}" stroke="${p.ink}" stroke-width=".7"/>`);
}

// Hull, sea, and under her the year again: one point a week, seen from the side.
export function hull(survey, display, L) {
    const p = { ...PAINT, ...HULL[display] }, C = DISPLAYS[display], { hull: h, sea, small, house } = L, type = new Lettering(), keel = sea + 38, aftEnd = house + L.bays * L.box;
    const side = `M8 0H${aftEnd + 6}V-1H${WIDE - 8}Q${WIDE - 22} ${sea * 0.55} ${WIDE - 44} ${sea + 6}Q${WIDE - 26} ${sea + 10} ${WIDE - 26} ${keel - 11}Q${WIDE - 30} ${keel} ${WIDE - 56} ${keel}H64Q44 ${keel - 2} 40 ${sea + 8}Q14 ${sea - 6} 10 ${sea * 0.6}z`;
    const waves = (y, a, len, k) => {
        let d = `M${-len} ${y}`;
        for (let x = -len; x < WIDE + len; x += len) d += `c${f(len * 0.18)} 0 ${f(len * 0.32)} ${-a} ${f(len / 2)} ${-a}s${f(len * 0.32)} ${a} ${f(len / 2)} ${a}`;
        return [`${d}V${h}H${-len}z`, d, k];
    };
    const layer = ([area, line], color, cls, o) => `<g class="${cls}"><path d="${area}" fill="${color}" opacity="${o}"/><path d="${line}" fill="none" stroke="${C.contour}" stroke-width="1.1"/></g>`;
    const days = survey.days.slice(-364).map(d => d[1]), weeks = Array.from({ length: 52 }, (_, i) => days.slice(i * 7, i * 7 + 7).reduce((a, b) => a + b, 0));
    const deep = Math.log1p(Math.max(...weeks, 1)), shoal = keel + 8, room = h - shoal - 5;
    const bed = [[-20, 0], ...weeks.map((v, i) => [(i + 0.5) * WIDE / 52, v]), [WIDE + 20, weeks.at(-1)]].map(([x, v]) => [x, shoal + room * Math.log1p(v) / deep]);
    let floor = `M${f(bed[0][0])} ${f(bed[0][1])}`;
    for (let i = 1; i < bed.length; i++) { const [ax, ay] = bed[i - 1], [bx, by] = bed[i], m = (ax + bx) / 2; floor += `C${f(m)} ${f(ay)} ${f(m)} ${f(by)} ${f(bx)} ${f(by)}`; }
    const marks = (x, dir) => [0, 1, 2, 3, 4].map(i => `M${x} ${sea - 8 - i * 9}h${dir * (i % 2 ? 4 : 7)}`).join('');
    const lx = 268, ly = sea - 24;
    let joints = '';
    for (let i = 0; i <= L.bays; i++) joints += `M${house + i * L.box} 0V9`;
    const body = `<g clip-path="url(#sheet)">${layer(waves(sea - 5, 5, 176), C.tints[2], 'w1', 1)}`
        + `<path d="${side}" fill="${p.hull}" stroke="${p.ink}" stroke-width="1.6"/><g clip-path="url(#side)"><rect x="0" y="${sea - 5}" width="${WIDE}" height="90" fill="${p.boot}"/><path d="M0 ${sea - 5}H${WIDE}" stroke="#fff" stroke-opacity=".8" stroke-width="1.6"/></g>`
        // Hatch covers and lashing bridges, then the forecastle bulwark.
        + `<rect x="${house - 4}" y="0" width="${L.bays * L.box + 8}" height="9" fill="${p.deck}" stroke="${p.ink}" stroke-width="1.2"/><path d="${joints}" stroke="${p.ink}" stroke-width="2.4"/><path d="M8 9H${aftEnd + 6}" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>`
        + `<path d="M${aftEnd + 6} 9V0H${WIDE - 8}" fill="none" stroke="${p.ink}" stroke-width="2"/><path d="M${aftEnd + 14} 7H${WIDE - 14}" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>`
        + type.line('MRHAKAN', { face: 'roman', size: L.name, x: 490, y: sea - L.name * 0.54, anchor: 0.5, track: 260, attrs: ' fill="#fff"' })
        + type.line('MRHAKAN', { face: 'sans', size: small, x: 30, y: 17 + small * 1.1, track: 60, attrs: ' fill="#fff"' }) + type.line('İSTANBUL', { face: 'sans', size: small, x: 30, y: 17 + small * 2.35, track: 60, attrs: ' fill="#fff"' })
        // Load line: disc, then the marks forward of it.
        + `<g fill="none" stroke="#fff" stroke-width="1.5"><circle cx="${lx}" cy="${ly}" r="6"/><path d="M${lx - 10} ${ly}H${lx + 10}M${lx + 22} ${ly - 11}V${ly + 9}M${lx + 22} ${ly}h8M${lx + 22} ${ly + 4.5}h8M${lx + 22} ${ly + 9}h8M${lx + 22} ${ly - 4.5}h-8M${lx + 22} ${ly - 11}h-8"/><path d="${marks(110, 1)}${marks(WIDE - 62, -1)}" stroke-width="1.2"/></g>`
        // Anchor in its hawse.
        + `<g fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" transform="translate(${WIDE - 46} ${sea * 0.34})"><path d="M0-6V9M-4.5-2h9M-7 4q1 6 7 6t7-6"/></g>`
        + `<path d="M${WIDE - 52} ${sea + 2}q18-16 40-8q-12 2-18 12z" class="foam" fill="${C.plate}" stroke="${C.contour}" stroke-width=".9"/>`
        + layer(waves(sea, 5, 110), C.tints[0], 'w2', 0.5)
        + `<path d="${floor}V${h + 10}H-20z" fill="${C.land}"/><path d="${floor}" fill="none" stroke="${C.coast}" stroke-width="1.4"/></g>`;
    return page(WIDE, h, 'Hull', body, {
        defs: `${type.defs()}<clipPath id="side"><path d="${side}"/></clipPath><clipPath id="sheet"><rect width="${WIDE}" height="${h}"/></clipPath>`,
        style: '.w1{animation:m 9s linear infinite}@keyframes m{to{transform:translateX(-176px)}}.w2{animation:n 4s linear infinite}@keyframes n{to{transform:translateX(-110px)}}.foam{animation:o 2s ease-in-out infinite;transform-box:fill-box;transform-origin:left bottom}@keyframes o{50%{transform:scale(1.12,.8)}}',
    });
}

// Every picture she is made of, by file name.
export function shipFiles(survey, cargo = CARGO) {
    const files = new Map(cargo.map(c => [`${c.id}.svg`, container(c, survey)]));
    files.set('_sky.svg', page(100, 1, 'Sky', ''));
    for (const [name, L] of Object.entries(LAYOUTS)) {
        const tiers = tierStarts(cargo.length, L.bays).length;
        for (let i = 0; i < tiers; i++) files.set(`_aft${i}-${name}.svg`, aft(i, tiers, L));
        files.set(`_top-${name}.svg`, top(L));
        files.set(`_fore-${name}.svg`, fore(L));
        for (const display of Object.keys(DISPLAYS)) files.set(`_hull-${name}-${display}.svg`, hull(survey, display, L));
    }
    return files;
}

// And how they go together on the page. No blanks between the pictures: the
// page would set them as gaps.
export function shipMarkup(survey, cargo = CARGO) {
    const names = Object.keys(LAYOUTS), last = names.at(-1), starts = Object.fromEntries(names.map(n => [n, tierStarts(cargo.length, LAYOUTS[n].bays)]));
    const share = w => (w ? `${(w / WIDE * 99.5).toFixed(2)}%` : '0'), attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    // One piece: what to show and how wide, layout by layout.
    const piece = (alt, pick) => {
        const [file, w] = pick(last);
        return `<picture>${names.slice(0, -1).map(n => { const [src, width] = pick(n); return `<source media="${LAYOUTS[n].media}" srcset="chart/ship/${src}.svg" width="${share(width)}">`; }).join('')}<img align="top" src="chart/ship/${file}.svg" width="${share(w)}" alt="${attr(alt)}"></picture>`;
    };
    const label = c => (c.says ? `${c.name}: ${c.says}` : c.count && counts(survey)[c.count] != null ? `${c.name}: ${counts(survey)[c.count].toLocaleString('en-US')}` : c.name);
    let out = piece('', n => [`_top-${n}`, WIDE]);
    cargo.forEach((c, i) => {
        if (names.some(n => starts[n].includes(i))) out += piece('', n => (starts[n].includes(i) ? [`_aft${starts[n].indexOf(i)}-${n}`, LAYOUTS[n].house] : ['_sky', 0]));
        const box = piece(label(c), n => [c.id, LAYOUTS[n].box]);
        out += c.href ? `<a href="${attr(c.href)}">${box}</a>` : box;
        // Sky enough beside a short top tier to push the next one down.
        const spare = n => (starts[n][1] === i + 1 || (starts[n].length === 1 && i === cargo.length - 1) ? (LAYOUTS[n].bays - (i + 1)) * LAYOUTS[n].box : 0);
        if (names.some(n => spare(n) > 0)) out += piece('', n => ['_sky', Math.max(0, spare(n))]);
    });
    out += piece('', n => [`_fore-${n}`, LAYOUTS[n].fore]);
    return `<p>${out}<a href="https://mrhakan.github.io/">${themed('The MrHakan, a container ship under way', (display, n) => `chart/ship/_hull-${n}-${display}.svg`, '99.5%', LAYOUTS)}</a></p>`;
}
