// ===================================================================
// repo-cards.mjs: the "Featured repositories" cards of the profile README.
//
// Every card is one self-contained SVG in assets/cards/: a picture of what the
// program looks like or is about, in the program's own colours, with the
// repo's name, what it does, its language, stars and forks on top. An SVG shown
// through a README <img> cannot load anything else, so each picture is drawn
// here; the Deadlock Modkit card inlines its hero render (assets/cards/src) as
// a data: URI.
//
//   node scripts/repo-cards.mjs [--out assets/cards] [--only deadlock-modkit,lsaffe] [--offline]
//
// Stars and forks come from the GitHub API (GITHUB_TOKEN is sent when set).
// With --offline, or when the API cannot be reached, the numbers already in
// the existing card are kept. Nothing else in the output changes from run to
// run, so the repo-cards workflow only commits when a number moved.
//
// Needs: Node 18+ (fetch). No packages.
// ===================================================================
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (name, def) => {
    const i = argv.indexOf('--' + name);
    return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : def;
};
const OUT = path.resolve(ROOT, opt('out', 'assets/cards'));
const SRC = path.join(ROOT, 'assets/cards/src');
const ONLY = opt('only', '') ? opt('only', '').split(',') : null;
const OFFLINE = argv.includes('--offline');
const OWNER = 'MrHakan';

const W = 400, H = 160;
const FONT = `-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif`;
const MONO = `ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace`;

// ---------- small helpers ----------
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const n1 = v => +(+v).toFixed(1);
const n2 = v => +(+v).toFixed(2);
// A fixed seed per card keeps the stars, windows and souls where they were.
function random(seed) {
    let s = seed >>> 0;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
// Mix a #rrggbb colour toward white (amount > 0) or black (amount < 0).
function shade(hex, amount) {
    const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const t = amount > 0 ? 255 : 0, k = Math.abs(amount);
    return '#' + c.map(v => Math.round(v + (t - v) * k).toString(16).padStart(2, '0')).join('');
}
const count = v => (v >= 1000 ? (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(v));

// GitHub's own octicons (MIT): star and repo-forked, 16 px.
const STAR = 'M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Zm0 2.445L6.615 5.5a.75.75 0 0 1-.564.41l-3.097.45 2.24 2.184a.75.75 0 0 1 .216.664l-.528 3.084 2.769-1.456a.75.75 0 0 1 .698 0l2.77 1.456-.53-3.084a.75.75 0 0 1 .216-.664l2.24-2.183-3.096-.45a.75.75 0 0 1-.564-.41L8 2.694Z';
const FORK = 'M5 5.372v.878c0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75v-.878a2.25 2.25 0 1 1 1.5 0v.878a2.25 2.25 0 0 1-2.25 2.25h-1.5v2.128a2.251 2.251 0 1 1-1.5 0V8.5h-1.5A2.25 2.25 0 0 1 3.5 6.25v-.878a2.25 2.25 0 1 1 1.5 0ZM5 3.25a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Zm6.75.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm-3 8.75a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z';

const LANG_COLOR = { Java: '#b07219', Python: '#3572A5', Go: '#00ADD8', Kotlin: '#A97BFF', PowerShell: '#012456', 'C#': '#178600', JavaScript: '#f1e05a', TypeScript: '#3178c6' };

// Language dot, stars and forks along one baseline. Widths are estimates for
// an 11.5 px system sans, on the generous side so nothing ever touches.
function statsRow(c, s, x, y, { text = '#9aa7b8', icon = text } = {}) {
    const dot = LANG_COLOR[c.lang] || '#8b949e';
    let out = `<g font-size="11.5" fill="${text}">`;
    out += `<circle cx="${x + 5}" cy="${y - 4}" r="5" fill="${dot}" stroke="#ffffff" stroke-opacity=".35" stroke-width=".8"/>`;
    out += `<text x="${x + 15}" y="${y}">${esc(c.lang)}</text>`;
    const sx = n1(x + 15 + c.lang.length * 6.4 + 14);
    out += `<path transform="translate(${sx} ${y - 10.5}) scale(.75)" fill="${icon}" d="${STAR}"/>`;
    out += `<text x="${n1(sx + 16)}" y="${y}">${count(s.stars)}</text>`;
    const fx = n1(sx + 16 + count(s.stars).length * 6.8 + 13);
    out += `<path transform="translate(${fx} ${y - 10.5}) scale(.75)" fill="${icon}" d="${FORK}"/>`;
    out += `<text x="${n1(fx + 16)}" y="${y}">${count(s.forks)}</text>`;
    return out + '</g>';
}

// The usual text column: kicker, name, two lines on what it does, stats.
function textColumn(c, s) {
    let out = `<text x="20" y="30" font-size="9.5" font-weight="600" letter-spacing="1.4" fill="${c.kickerColor || c.accent}">${esc(c.kicker)}</text>`;
    out += `<text x="20" y="53" font-size="19" font-weight="700" fill="#ffffff">${esc(c.title)}</text>`;
    c.desc.forEach((line, i) => {
        out += `<text x="20" y="${77 + i * 17}" font-size="12" fill="${c.descColor || '#c9d1d9'}">${esc(line)}</text>`;
    });
    return out + statsRow(c, s, 20, 141, c.stats);
}

function card(c, s) {
    const a = c.art(c, s);
    const base = c.base;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d" data-stars="${s.stars}" data-forks="${s.forks}">
<title id="t">${esc(c.repo)}</title>
<desc id="d">${esc(c.alt)}</desc>
<!-- Drawn by scripts/repo-cards.mjs: change that and run it again rather than editing this file. -->
<style>
text { font-family: ${FONT}; }
.mono { font-family: ${MONO}; }
${(a.style || '').trim()}
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>
<defs>
<clipPath id="card"><rect width="${W}" height="${H}" rx="10"/></clipPath>
<linearGradient id="scrim" x1="0" y1="0" x2="1" y2="0">
<stop offset="0" stop-color="${base}" stop-opacity=".96"/>
<stop offset=".44" stop-color="${base}" stop-opacity=".88"/>
<stop offset=".62" stop-color="${base}" stop-opacity=".38"/>
<stop offset=".78" stop-color="${base}" stop-opacity="0"/>
</linearGradient>
${(a.defs || '').trim()}
</defs>
<g clip-path="url(#card)">
<rect width="${W}" height="${H}" fill="${base}"/>
${a.back.trim()}
<rect width="${W}" height="${H}" fill="url(#scrim)"/>
${(a.front || '').trim()}
</g>
${(a.frame ?? `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="9.5" fill="none" stroke="${c.accent}" stroke-opacity=".45"/>`).trim()}
${(a.text ?? textColumn(c, s)).trim()}
</svg>
`;
}

// ===================================================================
// Minecraft-Client (Agalar Hack): a blocky night seen through the client,
// an ESP box on a player, StorageESP on a chest, the module list up right.
// ===================================================================
function minecraftArt(c) {
    const rnd = random(26);
    const accent = c.accent;
    // Ground height of each 10 px column, in blocks.
    const heights = [4, 4, 4, 5, 5, 5, 4, 4, 4, 4, 4, 5, 5, 5, 5, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6, 6, 5, 5, 5, 5, 5, 4, 4, 4, 4, 5, 5, 5, 5];
    const ground = i => H - heights[i] * 10;

    const px = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
    const defs = `
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050816"/><stop offset=".75" stop-color="#131d3b"/><stop offset="1" stop-color="#1d2a4d"/></linearGradient>
<pattern id="grass" width="10" height="10" patternUnits="userSpaceOnUse">${px(0, 0, 10, 10, '#4a3321')}${px(0, 0, 10, 3, '#3b6b29')}${px(0, 3, 2, 2, '#3b6b29')}${px(5, 3, 2, 1, '#3b6b29')}${px(8, 3, 2, 2, '#3b6b29')}${px(2, 0, 2, 1, '#4b8234')}${px(7, 1, 2, 1, '#2f5821')}${px(3, 6, 2, 2, '#3a2718')}${px(7, 7, 1, 2, '#5a3f29')}</pattern>
<pattern id="dirt" width="10" height="10" patternUnits="userSpaceOnUse">${px(0, 0, 10, 10, '#4a3321')}${px(1, 1, 2, 2, '#3a2718')}${px(6, 3, 2, 1, '#5a3f29')}${px(4, 6, 2, 2, '#3a2718')}${px(8, 8, 1, 1, '#5a3f29')}${px(0, 8, 1, 2, '#3a2718')}</pattern>
<pattern id="stone" width="10" height="10" patternUnits="userSpaceOnUse">${px(0, 0, 10, 10, '#3d4046')}${px(1, 2, 3, 1, '#32353a')}${px(6, 1, 2, 2, '#4a4d54')}${px(3, 6, 2, 2, '#32353a')}${px(7, 7, 2, 1, '#4a4d54')}</pattern>
<pattern id="leaves" width="10" height="10" patternUnits="userSpaceOnUse">${px(0, 0, 10, 10, '#244a1d')}${px(1, 1, 2, 2, '#1a3815')}${px(6, 2, 2, 2, '#2f5e26')}${px(3, 6, 2, 2, '#2f5e26')}${px(7, 7, 2, 2, '#1a3815')}</pattern>`;

    // Stars, a few of them twinkling; none behind the moon.
    let sky = `<rect width="${W}" height="${H}" fill="url(#sky)"/>`;
    for (let i = 0; i < 34; i++) {
        const x = 130 + rnd() * 268, y = 3 + rnd() * 92, k = rnd();
        if (x > 236 && x < 268 && y < 44) continue;
        const sz = k > .8 ? 2 : 1.2;
        const tw = k > .5 ? ` class="tw" style="animation-delay:-${n2(k * 7)}s"` : '';
        sky += `<rect${tw} x="${n1(x)}" y="${n1(y)}" width="${sz}" height="${sz}" fill="#e8ecff" opacity="${n2(.35 + k * .55)}"/>`;
    }
    // A square moon with a soft halo.
    sky += `<rect x="236" y="12" width="30" height="30" fill="#f4f1d8" opacity=".06"/><rect x="241" y="17" width="20" height="20" fill="#f4f1d8" opacity=".08"/>`;
    sky += px(244, 20, 14, 14, '#ebe7c9') + px(246, 23, 3, 3, '#d4cfad') + px(252, 27, 4, 3, '#d4cfad') + px(248, 30, 2, 2, '#d4cfad');
    // Flat block clouds drifting.
    sky += `<g class="cloud" fill="#dfe6ff" opacity=".09">${px(150, 40, 60, 7, '#dfe6ff')}${px(162, 33, 30, 7, '#dfe6ff')}${px(286, 58, 44, 6, '#dfe6ff')}${px(296, 52, 18, 6, '#dfe6ff')}</g>`;

    // Terrain: grass, two dirt, then stone; runs of equal height merged.
    let land = '';
    for (let i = 0; i < heights.length;) {
        let j = i;
        while (j + 1 < heights.length && heights[j + 1] === heights[i]) j++;
        const x = i * 10, w = (j - i + 1) * 10, top = ground(i);
        land += `<rect x="${x}" y="${top}" width="${w}" height="10" fill="url(#grass)"/>`;
        land += `<rect x="${x}" y="${top + 10}" width="${w}" height="20" fill="url(#dirt)"/>`;
        if (top + 30 < H) land += `<rect x="${x}" y="${top + 30}" width="${w}" height="${H - top - 30}" fill="url(#stone)"/>`;
        i = j + 1;
    }
    // An oak on the hill.
    const tree = (x, g) => px(x, g - 30, 10, 30, '#3b2a19') + px(x + 3, g - 24, 2, 6, '#2c1f12') +
        `<rect x="${x - 20}" y="${g - 50}" width="50" height="20" fill="url(#leaves)"/><rect x="${x - 10}" y="${g - 60}" width="30" height="10" fill="url(#leaves)"/>`;
    land += tree(240, ground(24)) + tree(60, ground(6));

    // A player on the slope with an ESP box and a nametag.
    const g = ground(31), fx = 306;
    let esp = px(fx, g - 18, 5, 5, '#7c5c44') + px(fx - 2, g - 13, 2, 6, '#7c5c44') + px(fx + 5, g - 13, 2, 6, '#7c5c44') +
        px(fx, g - 13, 5, 6, '#2c4a70') + px(fx, g - 7, 5, 7, '#232a40');
    esp += `<rect x="${fx - 4.5}" y="${g - 21.5}" width="14" height="22" fill="${accent}" fill-opacity=".1" stroke="${accent}" stroke-width="1"/>`;
    esp += `<rect x="${fx - 15}" y="${g - 32}" width="35" height="8" rx="1" fill="#000" fill-opacity=".55"/>`;
    esp += `<text x="${fx + 2.5}" y="${g - 26}" font-size="5.6" font-weight="700" text-anchor="middle" fill="#ffffff">Player123 <tspan fill="#62d68b">20</tspan></text>`;
    // A chest, picked out by StorageESP.
    const cg = ground(35), cx = 352;
    esp += px(cx, cg - 8, 9, 8, '#7a4f26') + px(cx, cg - 5, 9, 1, '#3d2712') + px(cx + 4, cg - 6, 1, 2, '#c9c9c9');
    esp += `<rect x="${cx - 1.5}" y="${cg - 9.5}" width="12" height="11" fill="#f0a030" fill-opacity=".14" stroke="#f0a030" stroke-width="1"/>`;

    // The module list, longest name first, the way the client draws it.
    const mods = ['StorageESP', 'Fullbright', 'AutoTotem', 'Freecam', 'Speed', 'Aura'];
    const hues = ['#58a6ff', '#62b0ff', '#6f9dff', '#8090ff', '#9384ff', '#a678f7'];
    let list = '';
    mods.forEach((m, i) => {
        const w = n1(m.length * 4.9 + 7), y = 5 + i * 10;
        list += `<rect x="${n1(395 - w)}" y="${y}" width="${w}" height="10" fill="#070b14" fill-opacity=".62"/>`;
        list += `<rect x="395" y="${y}" width="2" height="10" fill="${hues[i]}"/>`;
        list += `<text x="392" y="${y + 7.6}" font-size="8" font-weight="700" text-anchor="end" fill="${hues[i]}">${m}</text>`;
    });

    return {
        defs,
        style: `
.tw { animation: tw 5s ease-in-out infinite; }
@keyframes tw { 50% { opacity: .1; } }
.cloud { animation: drift 48s ease-in-out infinite alternate; }
@keyframes drift { from { transform: translateX(-24px); } to { transform: translateX(28px); } }`,
        back: sky + land + esp,
        front: list,
    };
}

// ===================================================================
// FolderLens: its cushion-shaded treemap, image files painted as their own
// thumbnails, and the magnifier from the app icon over it.
// ===================================================================
function squarify(items, x, y, w, h) {
    const total = items.reduce((t, i) => t + i.v, 0);
    let rest = items.map(i => ({ ...i, a: i.v * (w * h) / total }));
    const worst = (row, side) => {
        const sum = row.reduce((t, r) => t + r.a, 0);
        const max = Math.max(...row.map(r => r.a)), min = Math.min(...row.map(r => r.a));
        return Math.max(side * side * max / (sum * sum), (sum * sum) / (side * side * min));
    };
    const out = [];
    while (rest.length) {
        const side = Math.min(w, h);
        let row = [rest[0]], best = worst(row, side);
        for (let i = 1; i < rest.length; i++) {
            const next = worst([...row, rest[i]], side);
            if (next > best) break;
            row = [...row, rest[i]];
            best = next;
        }
        rest = rest.slice(row.length);
        const sum = row.reduce((t, r) => t + r.a, 0);
        if (w >= h) {
            const rw = sum / h;
            let yy = y;
            for (const r of row) { out.push({ ...r, x, y: yy, w: rw, h: r.a / rw }); yy += r.a / rw; }
            x += rw; w -= rw;
        } else {
            const rh = sum / w;
            let xx = x;
            for (const r of row) { out.push({ ...r, x: xx, y, w: r.a / rh, h: rh }); xx += r.a / rh; }
            y += rh; h -= rh;
        }
    }
    return out;
}

function folderlensArt(c) {
    const base = c.base;
    const folders = [
        { name: 'Videos', v: 48.2, color: '#2563eb', kids: [['Movies', 19.6], ['Trip 2026.mp4', 14.1], ['Clips', 9.3], ['Edits', 5.2]] },
        { name: 'Games', v: 31.5, color: '#0ea5e9', kids: [['Deadlock', 17.8], ['Minecraft', 8.2], ['Saves', 5.5]] },
        { name: 'Pictures', v: 18.7, color: '#eab308', photos: true, kids: [['Camera', 9.8], ['Screenshots', 5.1], ['Wallpapers', 3.8]] },
        { name: 'Downloads', v: 12.4, color: '#f97316', kids: [['ubuntu.iso', 6.1], ['backup.zip', 4.0], ['setup.exe', 2.3]] },
        { name: 'AppData', v: 9.1, color: '#64748b', kids: [['Cache', 5.6], ['Roaming', 3.5]] },
        { name: 'Music', v: 6.3, color: '#a855f7' },
        { name: 'Documents', v: 4.2, color: '#10b981' },
        { name: 'Other', v: 3.0, color: '#475569' },
    ];
    const label = (x, y, w, h, name, size, bold) => {
        if (w < 30 || h < 15 || name.length * 3.7 > w - 5) return '';
        let t = `<text x="${n1(x + 3.5)}" y="${n1(y + 9)}" font-size="6.4" font-weight="${bold ? 700 : 600}" fill="#ffffff" fill-opacity=".93">${esc(name)}</text>`;
        if (h > 22) t += `<text x="${n1(x + 3.5)}" y="${n1(y + 16.5)}" font-size="5.6" fill="#ffffff" fill-opacity=".72">${size} GB</text>`;
        return t;
    };
    let tm = '';
    for (const f of squarify(folders, 204, -1, 197, 162)) {
        tm += `<rect x="${n1(f.x)}" y="${n1(f.y)}" width="${n1(f.w)}" height="${n1(f.h)}" fill="${shade(f.color, -.55)}" stroke="${base}" stroke-width="1"/>`;
        if (!f.kids) {
            tm += `<rect x="${n1(f.x + 1)}" y="${n1(f.y + 1)}" width="${n1(f.w - 2)}" height="${n1(f.h - 2)}" fill="${f.color}"/><rect x="${n1(f.x + 1)}" y="${n1(f.y + 1)}" width="${n1(f.w - 2)}" height="${n1(f.h - 2)}" fill="url(#cushion)"/>`;
            tm += label(f.x, f.y, f.w, f.h, f.name, f.v, true);
            continue;
        }
        // A header band with the folder's name, then its contents.
        const head = 9;
        const title = `${f.name} · ${f.v} GB`;
        const t = title.length * 3.6 < f.w - 6 ? title : f.name.length * 3.6 < f.w - 6 ? f.name : '';
        if (t) tm += `<text x="${n1(f.x + 3)}" y="${n1(f.y + 7.4)}" font-size="6" font-weight="700" fill="#ffffff" fill-opacity=".86">${esc(t)}</text>`;
        const kids = squarify(f.kids.map(([name, v]) => ({ name, v })), f.x + 1, f.y + head, f.w - 2, f.h - head - 1);
        kids.forEach((k, i) => {
            const fill = f.photos ? `url(#photo${i % 3})` : shade(f.color, [0, .2, -.18, .34][i % 4]);
            const r = `x="${n1(k.x)}" y="${n1(k.y)}" width="${n1(k.w)}" height="${n1(k.h)}"`;
            tm += `<rect ${r} fill="${fill}" stroke="${shade(f.color, -.55)}" stroke-width=".8"/><rect ${r} fill="url(#cushion)"/>`;
            tm += label(k.x, k.y, k.w, k.h, k.name, k.v, false);
        });
    }
    // Three little photographs for the Pictures folder.
    const skies = [['#fbbf24', '#f43f5e'], ['#38bdf8', '#bae6fd'], ['#6366f1', '#f472b6']];
    const hills = ['#3f1d2b', '#1f4d3a', '#2a2350'];
    let defs = `<radialGradient id="cushion" cx=".32" cy=".26" r=".95"><stop offset="0" stop-color="#ffffff" stop-opacity=".34"/><stop offset=".48" stop-color="#ffffff" stop-opacity=".04"/><stop offset="1" stop-color="#000000" stop-opacity=".42"/></radialGradient>`;
    skies.forEach(([a, b], i) => {
        defs += `<linearGradient id="sky${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient>`;
        defs += `<pattern id="photo${i}" patternContentUnits="objectBoundingBox" width="1" height="1"><rect width="1" height="1" fill="url(#sky${i})"/><circle cx="${[.72, .28, .62][i]}" cy=".3" r=".1" fill="#fff7d6" fill-opacity=".9"/><path d="M0 .8 L.26 .46 L.48 .7 L.68 .48 L1 .84 V1 H0 Z" fill="${hills[i]}"/></pattern>`;
    });
    // The lens: the same treemap again, bigger, inside a circle.
    const L = { x: 318, y: 86, r: 25, k: 1.8 };
    defs += `<clipPath id="lens"><circle cx="${L.x}" cy="${L.y}" r="${L.r}"/></clipPath>`;
    defs += `<linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".16"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>`;
    defs += `<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>`;
    const hx = L.x + L.r * .72, hy = L.y + L.r * .72;
    const lens = `
<circle cx="${L.x + 2}" cy="${L.y + 4}" r="${L.r + 3}" fill="#000000" opacity=".45" filter="url(#soft)"/>
<line x1="${n1(hx + 2)}" y1="${n1(hy + 2)}" x2="${n1(hx + 22)}" y2="${n1(hy + 22)}" stroke="#000000" stroke-opacity=".35" stroke-width="8" stroke-linecap="round" filter="url(#soft)"/>
<g clip-path="url(#lens)"><rect x="${L.x - L.r}" y="${L.y - L.r}" width="${2 * L.r}" height="${2 * L.r}" fill="${base}"/><g transform="translate(${L.x} ${L.y}) scale(${L.k}) translate(${-L.x} ${-L.y})"><use href="#tm"/></g></g>
<circle cx="${L.x}" cy="${L.y}" r="${L.r}" fill="#dbeafe" fill-opacity=".1"/>
<path d="M${L.x - L.r * .62} ${L.y - L.r * .3} A${L.r * .7} ${L.r * .7} 0 0 1 ${L.x - L.r * .18} ${L.y - L.r * .66}" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>
<line x1="${n1(hx + 2)}" y1="${n1(hy + 2)}" x2="${n1(hx + 20)}" y2="${n1(hy + 20)}" stroke="#ffffff" stroke-width="6.5" stroke-linecap="round"/>
<circle cx="${L.x}" cy="${L.y}" r="${L.r}" fill="none" stroke="#ffffff" stroke-width="4.5"/>
<circle cx="${L.x}" cy="${L.y}" r="${L.r - 2.6}" fill="none" stroke="#bfdbfe" stroke-opacity=".7" stroke-width=".8"/>`;
    return {
        defs,
        style: `
.sweep { animation: sweep 9s ease-in-out infinite; }
@keyframes sweep { 0% { transform: translateX(0); opacity: 0; } 8% { opacity: 1; } 45% { transform: translateX(250px); opacity: 0; } 100% { transform: translateX(250px); opacity: 0; } }`,
        back: `<g id="tm">${tm}</g><rect class="sweep" x="150" y="0" width="46" height="${H}" fill="url(#sweep)"/>`,
        front: lens,
    };
}

// ===================================================================
// deadlock-modkit: a hero from its model studio in an art deco brass frame,
// over a night skyline under a sunburst, with souls drifting up.
// ===================================================================
function deadlockArt(c, s) {
    const GOLD_HI = '#f6e2a8', GOLD = '#d6b36a', GOLD_LO = '#8f6a2e', CREAM = '#ece4cf', AMBER = '#e8a33d';
    const hero = fs.readFileSync(path.join(SRC, 'deadlock-hero.jpg')).toString('base64');
    const mark = fs.readFileSync(path.join(SRC, 'deadlock-wordmark.svg'), 'utf8');
    const wordmark = id => new RegExp(`id="${id}"[^>]*\\sd="([^"]+)"`).exec(mark)[1];
    const rnd = random(6864);

    const defs = `
<linearGradient id="goldV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${GOLD_HI}"/><stop offset=".55" stop-color="${GOLD}"/><stop offset="1" stop-color="${GOLD_LO}"/></linearGradient>
<linearGradient id="goldH" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0"><stop offset="0" stop-color="${GOLD_LO}"/><stop offset=".25" stop-color="${GOLD_HI}"/><stop offset=".5" stop-color="${GOLD}"/><stop offset=".75" stop-color="${GOLD_HI}"/><stop offset="1" stop-color="${GOLD_LO}"/></linearGradient>
<radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="330" cy="78" r="125"><stop offset="0" stop-color="${AMBER}" stop-opacity=".34"/><stop offset=".55" stop-color="${AMBER}" stop-opacity=".07"/><stop offset="1" stop-color="${AMBER}" stop-opacity="0"/></radialGradient>
<radialGradient id="heroFade" cx=".52" cy=".42" r=".6"><stop offset=".62" stop-color="#ffffff"/><stop offset="1" stop-color="#000000"/></radialGradient>
<mask id="heroMask" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect x="262" y="7" width="136" height="163" fill="url(#heroFade)"/></mask>
<filter id="lift" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="linear" slope="1.45" intercept="-.03"/><feFuncG type="linear" slope="1.38" intercept="-.03"/><feFuncB type="linear" slope="1.3" intercept="-.03"/></feComponentTransfer></filter>
<radialGradient id="rim" gradientUnits="userSpaceOnUse" cx="330" cy="140" r="120"><stop offset="0" stop-color="${AMBER}" stop-opacity=".16"/><stop offset=".6" stop-color="${AMBER}" stop-opacity=".05"/><stop offset="1" stop-color="${AMBER}" stop-opacity="0"/></radialGradient>
<radialGradient id="soul" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#d9fff6" stop-opacity=".95"/><stop offset=".35" stop-color="#8ff0dc" stop-opacity=".5"/><stop offset="1" stop-color="#8ff0dc" stop-opacity="0"/></radialGradient>`;

    // Sunburst: thin rays fanning up from below the hero, and rings round it.
    const O = { x: 330, y: 172 };
    let back = '';
    for (let i = 0; i < 26; i++) {
        const a = (196 + i * 5.9) * Math.PI / 180, d = 1.25 * Math.PI / 180, R = 300;
        const p = t => `${n1(O.x + R * Math.cos(t))},${n1(O.y + R * Math.sin(t))}`;
        back += `<polygon points="${O.x},${O.y} ${p(a - d)} ${p(a + d)}" fill="${GOLD}" opacity="${i % 2 ? .05 : .09}"/>`;
    }
    for (const r of [58, 92, 128]) {
        back += `<path d="M${O.x - r} ${O.y} A${r} ${r} 0 0 1 ${O.x + r} ${O.y}" fill="none" stroke="${GOLD}" stroke-opacity=".12" stroke-width=".8"/>`;
    }
    back += `<rect width="${W}" height="${H}" fill="url(#glow)"/>`;

    // Skyline: stepped towers and spires, a far row and a near row, lit windows.
    const tower = (x, w, h, kind) => {
        const b = H, t = H - h;
        if (kind === 'step') {
            const w2 = w * .7, w3 = w * .4;
            return `M${x} ${b} V${t + 10} H${n1(x + (w - w2) / 2)} V${t + 5} H${n1(x + (w - w3) / 2)} V${t} H${n1(x + (w + w3) / 2)} V${t + 5} H${n1(x + (w + w2) / 2)} V${t + 10} H${x + w} V${b} Z`;
        }
        if (kind === 'spire') {
            const w2 = w * .6;
            return `M${x} ${b} V${t + 16} H${n1(x + (w - w2) / 2)} V${t + 9} L${n1(x + w / 2)} ${t - 6} L${n1(x + (w + w2) / 2)} ${t + 9} V${t + 16} H${x + w} V${b} Z`;
        }
        return `M${x} ${b} V${t} H${x + w} V${b} Z`;
    };
    const far = [[140, 18, 52, 'step'], [160, 14, 70, 'spire'], [178, 22, 46, 'flat'], [204, 16, 80, 'spire'], [224, 20, 58, 'step'], [248, 16, 88, 'spire'], [268, 24, 62, 'step'], [296, 14, 76, 'flat'], [314, 20, 94, 'spire'], [338, 22, 66, 'step'], [364, 16, 84, 'spire'], [384, 18, 60, 'step']];
    const near = [[132, 20, 30, 'flat'], [154, 14, 40, 'step'], [170, 22, 26, 'flat'], [194, 14, 50, 'spire'], [210, 24, 36, 'step'], [236, 12, 56, 'step'], [250, 20, 32, 'flat'], [272, 14, 46, 'spire'], [288, 26, 38, 'step'], [316, 12, 60, 'spire'], [330, 22, 34, 'flat'], [354, 16, 50, 'step'], [372, 26, 40, 'step'], [392, 12, 54, 'spire']];
    back += `<path d="${far.map(t => tower(...t)).join(' ')}" fill="#18211e" opacity=".9"/>`;

    // The hero stands behind the near row like one of the city's giant
    // statues. Its studio backdrop fades out with the mask; amber light from
    // the sunburst is laid back over it.
    back += `<image href="data:image/jpeg;base64,${hero}" x="262" y="7" width="136" height="163" preserveAspectRatio="xMidYMid slice" mask="url(#heroMask)" filter="url(#lift)"/>`;
    back += `<rect x="262" y="7" width="136" height="163" fill="url(#rim)" mask="url(#heroMask)" style="mix-blend-mode:screen"/>`;
    back += `<path d="${near.map(t => tower(...t)).join(' ')}" fill="#080c0b"/>`;
    let lit = '';
    for (const [x, w, h] of near) {
        for (let yy = H - h + 14; yy < H - 4; yy += 5) {
            for (let xx = x + 2; xx < x + w - 2; xx += 3.2) if (rnd() < .16) lit += `<rect x="${n1(xx)}" y="${yy}" width="1.1" height="1.6"/>`;
        }
    }
    back += `<g fill="${AMBER}" opacity=".6">${lit}</g>`;


    // Souls rising.
    let souls = '';
    for (let i = 0; i < 9; i++) {
        const x = 236 + rnd() * 156, y = 60 + rnd() * 92, r = 3.5 + rnd() * 3;
        souls += `<g transform="translate(${n1(x)} ${n1(y)})"><g class="soul" style="animation-duration:${n1(6 + rnd() * 5)}s;animation-delay:-${n1(rnd() * 10)}s"><circle r="${n1(r)}" fill="url(#soul)"/><circle r="${n1(r * .22)}" fill="#f2fffb"/></g></g>`;
    }

    // The frame: a stepped-corner brass border, a hairline inside it, fans in
    // the corners and a diamond top and bottom.
    const stepped = (i, a, b) => {
        const L = i, T = i, R = W - i, B = H - i;
        return `M${L + b} ${T} H${R - b} V${T + a} H${R - a} V${T + b} H${R} V${B - b} H${R - a} V${B - a} H${R - b} V${B} H${L + b} V${B - a} H${L + a} V${B - b} H${L} V${T + b} H${L + a} V${T + a} H${L + b} Z`;
    };
    const fan = `<g fill="none" stroke="url(#goldH)" stroke-width=".7" stroke-opacity=".85"><path d="M14 9 A5 5 0 0 1 9 14"/><path d="M19 9 A10 10 0 0 1 9 19"/><path d="M24 9 A15 15 0 0 1 9 24" stroke-opacity=".5"/><path d="M9 9 L18 18"/></g>`;
    const corner = (sx, sy) => `<g transform="translate(${sx < 0 ? W : 0} ${sy < 0 ? H : 0}) scale(${sx} ${sy})">${fan}</g>`;
    const diamond = (x, y) => `<path d="M${x} ${y - 4.5} L${x + 4.5} ${y} L${x} ${y + 4.5} L${x - 4.5} ${y} Z" fill="#0c1110" stroke="url(#goldH)" stroke-width="1"/><path d="M${x} ${y - 1.8} L${x + 1.8} ${y} L${x} ${y + 1.8} L${x - 1.8} ${y} Z" fill="${GOLD}"/>` +
        `<path d="M${x - 22} ${y - 2} H${x - 8} M${x + 8} ${y - 2} H${x + 22} M${x - 16} ${y + 2} H${x - 8} M${x + 8} ${y + 2} H${x + 16}" stroke="url(#goldH)" stroke-width=".7"/>`;
    const frame = `
<path d="${stepped(2.5, 4, 10)}" fill="none" stroke="url(#goldH)" stroke-width="1.4"/>
<rect x="7.5" y="7.5" width="${W - 15}" height="${H - 15}" fill="none" stroke="${GOLD}" stroke-opacity=".45" stroke-width=".6"/>
${corner(1, 1)}${corner(-1, 1)}${corner(1, -1)}${corner(-1, -1)}
${diamond(200, 2.5)}${diamond(200, H - 2.5)}`;

    // Text: kicker, the wordmark, a ruled MODKIT line, two lines, stats.
    let text = `<text x="22" y="31" font-size="8.5" font-weight="600" letter-spacing="1.7" fill="${CREAM}" fill-opacity=".72">HERO KIT · MOD MANAGER · HUD</text>`;
    text += `<path transform="translate(20 56)" fill="url(#goldV)" d="${wordmark('deadlock')}"/>`;
    text += `<path transform="translate(21 71)" fill="${CREAM}" d="${wordmark('modkit')}"/>`;
    text += `<path d="M100 67.5 H160" stroke="url(#goldH)" stroke-width=".9"/><path d="M164.5 64 L168 67.5 L164.5 71 L161 67.5 Z" fill="${GOLD}"/>`;
    c.desc.forEach((line, i) => {
        text += `<text x="22" y="${92 + i * 16}" font-size="12" fill="${CREAM}" fill-opacity=".9">${esc(line)}</text>`;
    });
    text += statsRow(c, s, 22, 140, { text: '#cfc6ae', icon: GOLD });

    return {
        defs,
        style: `
.soul { animation: rise 8s ease-in-out infinite; }
@keyframes rise { 0% { transform: translateY(10px); opacity: 0; } 25% { opacity: 1; } 75% { opacity: .85; } 100% { transform: translateY(-34px); opacity: 0; } }`,
        back,
        front: souls,
        frame,
        text,
    };
}

// ===================================================================
// lsaffe (DeckWatch): the Vessel tab's isometric deck stack, the deck in
// front picked out in signal amber, LSA and FFE markers, one overdue.
// ===================================================================
function deckwatchArt(c) {
    const AMBER = '#FFB000', LSA = '#009639', FFE = '#C8102E';
    // Plan coordinates: u along the ship (stern 0, bow 112), v across it.
    const hull = 'M0 -18 H80 C96 -18 106 -9 112 0 C106 9 96 18 80 18 H0 C-3 18 -4 15 -4 12 V-12 C-4 -15 -3 -18 0 -18 Z';
    const M = (ox, oy) => `matrix(1 -.5 1 .5 ${ox} ${oy})`;
    const P = (ox, oy, u, v) => [n1(ox + u + v), n1(oy + (v - u) / 2)];
    const decks = [
        { ox: 246, oy: 128, marks: [[6, 15, LSA], [28, 16, FFE]] },
        { ox: 258, oy: 102, marks: [[4, 15, FFE], [-1, 3, LSA]] },
        { ox: 270, oy: 76, front: true, marks: [[18, 13, LSA], [46, -14, FFE], [66, 12, FFE], [92, -4, LSA], [6, -8, AMBER]] },
    ];
    let back = `<rect width="${W}" height="${H}" fill="url(#navy)"/><rect width="${W}" height="${H}" fill="url(#iso)"/>`;
    // The deck spine: one dashed line through the same stern corner of each deck.
    const spine = decks.map(d => P(d.ox, d.oy, -2, 17));
    back += `<path d="M${spine.map(p => p.join(' ')).join(' L')}" fill="none" stroke="${AMBER}" stroke-opacity=".35" stroke-width=".8" stroke-dasharray="2 2"/>`;
    for (const d of decks) {
        const edge = d.front ? '#8A5B00' : '#10151F', top = d.front ? '#3a2f12' : '#1f2939', line = d.front ? AMBER : '#7D8797';
        back += `<path transform="translate(0 4) ${M(d.ox, d.oy)}" d="${hull}" fill="${edge}"/>`;
        back += `<path transform="${M(d.ox, d.oy)}" d="${hull}" fill="${top}" stroke="${line}" stroke-opacity="${d.front ? .95 : .6}" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
        // Hatches, the house aft, a centreline.
        let det = `<path d="M8 0 H104" stroke-dasharray="3 3"/><rect x="-1" y="-13" width="9" height="26"/>`;
        for (const u of [16, 32, 48, 64]) det += `<rect x="${u}" y="-10" width="12" height="20"/>`;
        back += `<g transform="${M(d.ox, d.oy)}" fill="none" stroke="${line}" stroke-opacity="${d.front ? .5 : .3}" stroke-width=".7" vector-effect="non-scaling-stroke">${det}</g>`;
    }
    // Markers stand up off their deck like pins.
    let pins = '';
    for (const d of decks) {
        for (const [u, v, col] of d.marks) {
            const [x, y] = P(d.ox, d.oy, u, v);
            pins += `<ellipse cx="${x}" cy="${y}" rx="2.4" ry="1.2" fill="#000000" opacity=".45"/>`;
            pins += `<line x1="${x}" y1="${y}" x2="${x}" y2="${n1(y - 6)}" stroke="#C9CED8" stroke-opacity=".7" stroke-width=".8"/>`;
            if (col === AMBER) pins += `<circle class="due" cx="${x}" cy="${n1(y - 9)}" r="3.4" fill="none" stroke="${AMBER}" stroke-width="1.2"/>`;
            pins += `<circle cx="${x}" cy="${n1(y - 9)}" r="3.4" fill="${col}" stroke="#ffffff" stroke-width=".9"/>`;
        }
    }
    // The Due tab's count, as a chip.
    pins += `<rect x="300" y="122" width="64" height="15" rx="7.5" fill="#1C2536" stroke="${AMBER}" stroke-opacity=".7"/><circle cx="310" cy="129.5" r="2.6" fill="${AMBER}"/><text x="316" y="132.4" font-size="7.6" font-weight="700" letter-spacing=".5" fill="${AMBER}">1 OVERDUE</text>`;
    return {
        defs: `
<linearGradient id="navy" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0A0E14"/><stop offset=".6" stop-color="#10151F"/><stop offset="1" stop-color="#1C2536"/></linearGradient>
<pattern id="iso" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="matrix(1 -.5 1 .5 0 0)"><path d="M0 0 H14 M0 0 V14" fill="none" stroke="#3A4A63" stroke-opacity=".38" stroke-width="1"/></pattern>`,
        style: `
.due { transform-box: fill-box; transform-origin: center; animation: due 2.4s ease-out infinite; }
@keyframes due { from { transform: scale(1); opacity: .9; } to { transform: scale(2.8); opacity: 0; } }`,
        back,
        front: pins,
    };
}

// ===================================================================
// FTPortal: a lobby on the local network, phones, a laptop and a browser
// round it, files going in and coming out.
// ===================================================================
function ftportalArt(c) {
    const ACC = '#4f8ef7', MUTED = '#9aa7bf', CARD = '#141720', TEXT = '#e8ecf5';
    const C = { x: 322, y: 72 };
    const devices = [
        { kind: 'android', x: 258, y: 30, label: 'Android' },
        { kind: 'ios', x: 384, y: 30, label: 'iOS' },
        { kind: 'laptop', x: 254, y: 122, label: 'Windows' },
        { kind: 'browser', x: 384, y: 122, label: 'Browser' },
    ];
    const icon = d => {
        const { x, y } = d, st = `fill="${CARD}" stroke="${MUTED}" stroke-width="1.2"`;
        switch (d.kind) {
            case 'android': return `<rect x="${x - 7}" y="${y - 12}" width="14" height="24" rx="2.6" ${st}/><circle cx="${x}" cy="${y - 9}" r=".9" fill="${MUTED}"/><rect x="${x - 4}" y="${y - 5}" width="8" height="2" rx="1" fill="${ACC}" fill-opacity=".8"/><rect x="${x - 4}" y="${y - 1}" width="6" height="1.6" rx=".8" fill="${MUTED}" fill-opacity=".6"/>`;
            case 'ios': return `<rect x="${x - 7}" y="${y - 12}" width="14" height="24" rx="3.4" ${st}/><rect x="${x - 2.6}" y="${y - 10}" width="5.2" height="1.6" rx=".8" fill="${MUTED}"/><rect x="${x - 4}" y="${y - 5}" width="8" height="2" rx="1" fill="${ACC}" fill-opacity=".8"/><rect x="${x - 4}" y="${y - 1}" width="6" height="1.6" rx=".8" fill="${MUTED}" fill-opacity=".6"/>`;
            case 'laptop': return `<rect x="${x - 13}" y="${y - 11}" width="26" height="16" rx="1.6" ${st}/><path d="M${x - 17} ${y + 6} H${x + 17} L${x + 14} ${y + 9} H${x - 14} Z" fill="${MUTED}" fill-opacity=".8"/><rect x="${x - 9}" y="${y - 7}" width="11" height="2" rx="1" fill="${ACC}" fill-opacity=".8"/><rect x="${x - 9}" y="${y - 3}" width="16" height="1.6" rx=".8" fill="${MUTED}" fill-opacity=".6"/>`;
            default: return `<rect x="${x - 14}" y="${y - 11}" width="28" height="20" rx="2" ${st}/><path d="M${x - 14} ${y - 6} H${x + 14}" stroke="${MUTED}" stroke-width="1"/><circle cx="${x - 11}" cy="${y - 8.5}" r=".8" fill="${MUTED}"/><circle cx="${x - 8.5}" cy="${y - 8.5}" r=".8" fill="${MUTED}"/><rect x="${x - 10}" y="${y - 3}" width="12" height="2" rx="1" fill="${ACC}" fill-opacity=".8"/><rect x="${x - 10}" y="${y + 1}" width="17" height="1.6" rx=".8" fill="${MUTED}" fill-opacity=".6"/>`;
        }
    };
    // Lines from each device to the portal's edge; the dashes flow the way the file goes.
    const ends = d => {
        const dx = C.x - d.x, dy = C.y - d.y, len = Math.hypot(dx, dy);
        return [n1(d.x + dx / len * 17), n1(d.y + dy / len * 17), n1(C.x - dx / len * 40), n1(C.y - dy / len * 40)];
    };
    const incoming = new Set(['android', 'laptop']);
    let back = `<rect width="${W}" height="${H}" fill="url(#halo)"/>`;
    for (const d of devices) {
        const [x1, y1, x2, y2] = ends(d);
        const [a, b, e, f] = incoming.has(d.kind) ? [x1, y1, x2, y2] : [x2, y2, x1, y1];
        back += `<path class="flow" d="M${a} ${b} L${e} ${f}" stroke="${ACC}" stroke-opacity=".55" stroke-width="1.1" fill="none"/>`;
    }
    // The portal.
    back += `<circle class="ripple" cx="${C.x}" cy="${C.y}" r="30" fill="none" stroke="${ACC}" stroke-width="1.2"/>`;
    back += `<circle class="spin" cx="${C.x}" cy="${C.y}" r="38" fill="none" stroke="${ACC}" stroke-opacity=".55" stroke-width="1" stroke-dasharray="3 4.2"/>`;
    back += `<circle cx="${C.x}" cy="${C.y}" r="30" fill="url(#portal)" stroke="${ACC}" stroke-width="2.4"/>`;
    back += `<g transform="translate(${C.x} ${C.y})" fill="none" stroke="${TEXT}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M-6 8 V-8 M-11 -3 L-6 -8 L-1 -3"/><path d="M6 -8 V8 M1 3 L6 8 L11 3"/></g>`;
    back += `<text class="mono" x="${C.x}" y="${C.y + 52}" font-size="6.4" text-anchor="middle" fill="${MUTED}">ftphakan.local:47171</text>`;
    for (const d of devices) {
        back += icon(d);
        back += `<text x="${d.x}" y="${d.y + 22}" font-size="6.4" text-anchor="middle" fill="${MUTED}">${d.label}</text>`;
    }
    // Files on the move: in from one device, out to the next, half a cycle apart.
    const chips = [['zip', 'android', 'in', 0], ['zip', 'ios', 'out', 2], ['mp4', 'laptop', 'in', 1], ['mp4', 'browser', 'out', 3]];
    let style = `
.flow { stroke-dasharray: 2 3; animation: flow 1s linear infinite; }
@keyframes flow { to { stroke-dashoffset: -10; } }
.spin { transform-box: fill-box; transform-origin: center; animation: spin 30s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.ripple { transform-box: fill-box; transform-origin: center; animation: ripple 3.2s ease-out infinite; }
@keyframes ripple { from { transform: scale(1); opacity: .7; } to { transform: scale(1.8); opacity: 0; } }`;
    let front = '';
    chips.forEach(([ext, kind, dir, delay], i) => {
        const d = devices.find(v => v.kind === kind);
        const [x1, y1] = ends(d);
        const [from, to] = dir === 'in' ? [[x1, y1], [C.x, C.y]] : [[C.x, C.y], [x1, y1]];
        style += `\n.c${i} { animation: c${i} 4s ease-in-out infinite; animation-delay: -${4 - delay}s; }`;
        style += `\n@keyframes c${i} { 0% { transform: translate(${from[0]}px, ${from[1]}px); opacity: 0; } 15% { opacity: 1; } 80% { opacity: 1; } 100% { transform: translate(${to[0]}px, ${to[1]}px); opacity: 0; } }`;
        front += `<g class="c${i}" opacity="0"><rect x="-9" y="-5.5" width="18" height="11" rx="2.2" fill="#1b2438" stroke="${ACC}" stroke-width=".9"/><text class="mono" x="0" y="2.2" font-size="5.6" text-anchor="middle" fill="${TEXT}">${ext}</text></g>`;
    });
    return {
        defs: `
<radialGradient id="halo" gradientUnits="userSpaceOnUse" cx="${C.x}" cy="${C.y}" r="110"><stop offset="0" stop-color="${ACC}" stop-opacity=".28"/><stop offset="1" stop-color="${ACC}" stop-opacity="0"/></radialGradient>
<radialGradient id="portal" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${ACC}" stop-opacity=".55"/><stop offset=".65" stop-color="#1a2747"/><stop offset="1" stop-color="${CARD}"/></radialGradient>`,
        style,
        back,
        front,
    };
}

// ===================================================================
// gdpi-tray: the app's own window over a Windows desktop, and its green
// "G" tile in the tray.
// ===================================================================
function gdpiArt(c) {
    // Colours from the app's Palette (Icons.cs).
    const ACTIVE = '#1A7F37', TEXT = '#1F2328', MUTED = '#59636E', LINE = '#D8DEE4', LINK = '#0969DA', SURFACE = '#F6F8FA';
    // The window, drawn at the screenshot's own size and scaled down.
    const win = `
<g transform="translate(230 12) scale(.33)">
<rect width="480" height="340" rx="16" fill="${SURFACE}" filter="url(#shadow)"/>
<g clip-path="url(#win)">
<rect width="480" height="78" fill="#ffffff"/><rect y="78" width="480" height="1.5" fill="${LINE}"/>
<circle cx="28" cy="30" r="7" fill="${ACTIVE}"/>
<text x="46" y="37" font-size="20" font-weight="700" fill="${TEXT}">Etkin</text>
<text x="46" y="60" font-size="13" fill="${MUTED}">Uygulanıyor: Discord.exe, RobloxPlayerBeta.exe</text>
<rect x="356" y="18" width="104" height="34" rx="6" fill="#ffffff" stroke="#D0D7DE" stroke-width="1.5"/>
<text x="408" y="40" font-size="14" font-weight="600" text-anchor="middle" fill="${TEXT}">Durdur</text>
<text x="22" y="108" font-size="15" font-weight="700" fill="${TEXT}">Uygulamalar</text>
<text x="22" y="127" font-size="12" fill="${MUTED}">GoodbyeDPI yalnızca bu uygulamaların bağlantılarına uygulanır.</text>
<rect x="20" y="140" width="440" height="140" fill="#ffffff" stroke="#8C959F" stroke-width="1.5"/>
<text x="28" y="160" font-size="12.5" fill="${TEXT}">Uygulama</text><text x="308" y="160" font-size="12.5" fill="${TEXT}">Durum</text><text x="392" y="160" font-size="12.5" fill="${TEXT}">Bağlantı</text>
<path d="M300 144 V168 M384 144 V168 M20 168 H460" stroke="${LINE}" stroke-width="1.5"/>
<rect x="21" y="171" width="438" height="21" fill="#DDF4FF"/>
<circle cx="36" cy="182" r="8" fill="#5865F2"/><path d="M32 183 Q36 187 40 183" stroke="#ffffff" stroke-width="1.6" fill="none"/>
<text x="52" y="187" font-size="13" fill="${TEXT}">Discord.exe</text><text x="308" y="187" font-size="13" fill="${ACTIVE}">Açık</text><text x="452" y="187" font-size="13" text-anchor="end" fill="${LINK}">128</text>
<rect x="29" y="195" width="15" height="15" rx="3" fill="${TEXT}"/><rect x="33.5" y="199.5" width="6" height="6" fill="#ffffff" transform="rotate(12 36.5 202.5)"/>
<text x="52" y="207" font-size="13" fill="${TEXT}">RobloxPlayerBeta.exe</text><text x="308" y="207" font-size="13" fill="${ACTIVE}">Açık</text><text x="452" y="207" font-size="13" text-anchor="end" fill="${LINK}">37</text>
<rect x="20" y="294" width="92" height="32" rx="6" fill="#ffffff" stroke="#D0D7DE" stroke-width="1.5"/><text x="66" y="315" font-size="13" text-anchor="middle" fill="${TEXT}">Ekle…</text>
<rect x="124" y="294" width="92" height="32" rx="6" fill="#ffffff" stroke="#D0D7DE" stroke-width="1.5"/><text x="170" y="315" font-size="13" text-anchor="middle" fill="#8C959F">Kaldır</text>
</g>
</g>`;
    // The taskbar and tray: the app's tile, wifi, sound, the clock.
    const T = 145;
    let bar = `<rect y="${T}" width="${W}" height="${H - T}" fill="#10141c" fill-opacity=".9"/><rect y="${T}" width="${W}" height=".6" fill="#ffffff" fill-opacity=".08"/>`;
    bar += `<path d="M314 ${T + 9.5} L317 ${T + 6.5} L320 ${T + 9.5}" fill="none" stroke="#ffffff" stroke-opacity=".8" stroke-width="1"/>`;
    bar += `<rect x="324" y="${T + 1.5}" width="16" height="12" rx="2.5" fill="#ffffff" fill-opacity=".1"/>`;
    bar += `<rect class="ping" x="327" y="${T + 2.5}" width="10" height="10" rx="2.4" fill="none" stroke="#3fb950" stroke-width="1"/>`;
    bar += `<rect x="327" y="${T + 2.5}" width="10" height="10" rx="2.4" fill="${ACTIVE}"/><text x="332" y="${T + 10.4}" font-size="8" font-weight="700" text-anchor="middle" fill="#ffffff">G</text>`;
    bar += `<g fill="none" stroke="#ffffff" stroke-opacity=".85" stroke-width="1" stroke-linecap="round"><path d="M344 ${T + 6.5} Q348.5 ${T + 3} 353 ${T + 6.5}"/><path d="M345.8 ${T + 8.4} Q348.5 ${T + 6.2} 351.2 ${T + 8.4}"/></g><circle cx="348.5" cy="${T + 10.4}" r=".9" fill="#ffffff"/>`;
    bar += `<path d="M357 ${T + 6} H359 L362 ${T + 3.5} V${T + 11.5} L359 ${T + 9} H357 Z" fill="#ffffff" fill-opacity=".85"/><path d="M364 ${T + 5.5} Q365.5 ${T + 7.5} 364 ${T + 9.5}" fill="none" stroke="#ffffff" stroke-opacity=".85" stroke-width=".9"/>`;
    bar += `<text x="393" y="${T + 10}" font-size="7.2" text-anchor="end" fill="#ffffff">21:04</text>`;
    // A tooltip off the tray tile.
    bar += `<g><rect x="290" y="126" width="84" height="14" rx="3" fill="#2b2f38" fill-opacity=".96" stroke="#ffffff" stroke-opacity=".12" stroke-width=".6"/><circle cx="297" cy="133" r="2" fill="#3fb950"/><text x="302" y="135.4" font-size="6.6" fill="#ffffff">GoodbyeDPI Tray: Etkin</text></g>`;
    return {
        defs: `
<radialGradient id="bloomA" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#4c8dff" stop-opacity=".95"/><stop offset="1" stop-color="#4c8dff" stop-opacity="0"/></radialGradient>
<radialGradient id="bloomB" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#9ec5ff" stop-opacity=".7"/><stop offset="1" stop-color="#9ec5ff" stop-opacity="0"/></radialGradient>
<radialGradient id="bloomC" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#1d4ed8" stop-opacity=".9"/><stop offset="1" stop-color="#1d4ed8" stop-opacity="0"/></radialGradient>
<filter id="shadow" x="-15%" y="-15%" width="130%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#000000" flood-opacity=".5"/></filter>
<clipPath id="win"><rect width="480" height="340" rx="16"/></clipPath>`,
        style: `
.ping { transform-box: fill-box; transform-origin: center; animation: ping 2.6s ease-out infinite; }
@keyframes ping { from { transform: scale(1); opacity: .9; } to { transform: scale(2.2); opacity: 0; } }`,
        back: `
<ellipse cx="300" cy="150" rx="170" ry="70" transform="rotate(-28 300 150)" fill="url(#bloomC)"/>
<ellipse cx="330" cy="120" rx="120" ry="44" transform="rotate(-38 330 120)" fill="url(#bloomA)"/>
<ellipse cx="282" cy="136" rx="90" ry="30" transform="rotate(-12 282 136)" fill="url(#bloomB)"/>
<ellipse cx="392" cy="40" rx="80" ry="34" transform="rotate(-20 392 40)" fill="url(#bloomC)"/>
${win}`,
        front: bar,
    };
}

// ===================================================================
// The latest projects. Each art function draws the picture behind the
// text column (the left ~55 % sits under the scrim).
// ===================================================================

// ===================================================================
// bridge3d: X-band radar PPI over the Istanbul Strait with amber land
// echoes, bridge return, rotating sweep and ARPA targets, over subtle
// S-52 ECDIS contours and TSS lanes.
// ===================================================================
function bridgeArt(c) {
    const rnd = random(3105);
    const CX = 318, CY = 80, R = 54;
    const RAD = Math.PI / 180;
    const pt = (deg, r) => [n1(CX + Math.sin(deg * RAD) * r), n1(CY - Math.cos(deg * RAD) * r)];

    const defs = `
<radialGradient id="bSea" gradientUnits="userSpaceOnUse" cx="${CX}" cy="${CY}" r="145">
<stop offset="0" stop-color="#0b1e36"/><stop offset=".55" stop-color="#071324"/><stop offset="1" stop-color="#050d1c"/>
</radialGradient>
<radialGradient id="bWell" cx=".5" cy=".5" r=".5">
<stop offset="0" stop-color="#0a182b"/><stop offset=".72" stop-color="#050c18"/><stop offset="1" stop-color="#03070f"/>
</radialGradient>
<radialGradient id="bLand" gradientUnits="userSpaceOnUse" cx="${CX}" cy="${CY}" r="${R}">
<stop offset=".25" stop-color="#8c4c08" stop-opacity=".68"/><stop offset=".68" stop-color="#5c3005" stop-opacity=".46"/><stop offset="1" stop-color="#1c1106" stop-opacity=".28"/>
</radialGradient>
<clipPath id="bPpi"><circle cx="${CX}" cy="${CY}" r="${R}"/></clipPath>`;

    // Subtle S-52 ECDIS background (depth contours, graticule & TSS separation arrows)
    // fading naturally under the scrim to the left.
    let back = `<rect width="${W}" height="${H}" fill="url(#bSea)"/>`;
    back += `<g stroke="#1b3a5c" stroke-opacity=".34" stroke-width=".6" fill="none">`;
    for (const x of [170, 210, 250]) back += `<line x1="${x}" y1="0" x2="${x}" y2="${H}"/>`;
    for (const y of [32, 80, 128]) back += `<line x1="140" y1="${y}" x2="${W}" y2="${y}"/>`;
    back += `</g>`;
    // Depth contours & faint TSS lane in the approach left of the PPI.
    back += `<g fill="none" stroke-linecap="round">
<path d="M168 160 C176 122 192 104 206 78 C218 54 222 26 234 0" stroke="#1d4d78" stroke-opacity=".42" stroke-width="1"/>
<path d="M188 160 C196 126 212 108 224 80 C236 54 242 28 252 0" stroke="#256396" stroke-opacity=".35" stroke-width=".8"/>
<path d="M214 156 L228 118 L244 74 L258 22" stroke="#c545c3" stroke-opacity=".28" stroke-width="2.2" stroke-dasharray="6 4"/>
<path d="M224 132 L231 114 M228 117 L231 114 L233 118" stroke="#c545c3" stroke-opacity=".38" stroke-width="1"/>
<path d="M238 90 L245 72 M242 75 L245 72 L247 76" stroke="#c545c3" stroke-opacity=".38" stroke-width="1"/>
</g>`;

    // Outer PPI housing shadow + well.
    back += `<circle cx="${CX}" cy="${CY}" r="${R + 9}" fill="#03070e" fill-opacity=".68"/>`;
    back += `<circle cx="${CX}" cy="${CY}" r="${R}" fill="url(#bWell)"/>`;

    // Inside the PPI: organic amber-gold Bosphorus land echoes, bridge return, range rings, sweep, targets.
    const euroCoast = 'M314 22 C310 31 301 38 302 47 C303 55 305 58 298 67 C291 76 291 84 296 95 C300 104 291 115 284 126 C280 132 277 137 274 142';
    const euroOuter = `${euroCoast} L256 142 L256 22 Z`;
    const asiaCoast = 'M336 22 C332 32 324 41 325 49 C326 57 328 60 322 69 C316 78 317 86 322 97 C326 106 318 117 312 128 C309 134 306 138 304 142';
    const asiaOuter = `${asiaCoast} L378 142 L378 22 Z`;

    let ppi = '';
    // Land echo bodies (radially fading radar-shadow interior + brighter ridge + hot shoreline returns).
    ppi += `<path d="${euroOuter}" fill="url(#bLand)"/>`;
    ppi += `<path d="${asiaOuter}" fill="url(#bLand)"/>`;
    ppi += `<path d="${euroCoast}" fill="none" stroke="#d9890e" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".72"/>`;
    ppi += `<path d="${asiaCoast}" fill="none" stroke="#d9890e" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".72"/>`;
    ppi += `<path d="${euroCoast}" fill="none" stroke="#ffe448" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".95"/>`;
    ppi += `<path d="${asiaCoast}" fill="none" stroke="#ffe448" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".95"/>`;
    // Speckled inland terrain returns and coastal returns.
    let speck = '';
    for (let i = 0; i < 42; i++) {
        const ang = rnd() * Math.PI * 2, dist = 16 + rnd() * (R - 18);
        const x = n1(CX + Math.cos(ang) * dist), y = n1(CY + Math.sin(ang) * dist);
        const chCenter = 313 - (y - 80) * 0.28;
        if (Math.abs(x - chCenter) < 13) continue;
        const hot = rnd() > .62;
        speck += `<rect x="${x}" y="${y}" width="${hot ? 2.1 : 1.4}" height="${hot ? 1.7 : 1.3}" fill="${hot ? '#f5b82e' : '#b8680c'}" opacity="${n2(.28 + rnd() * .48)}"/>`;
    }
    // Sea clutter speckles close to own ship.
    for (let i = 0; i < 14; i++) {
        const ang = rnd() * Math.PI * 2, dist = 4 + rnd() * 10;
        speck += `<circle cx="${n1(CX + Math.cos(ang) * dist)}" cy="${n1(CY + Math.sin(ang) * dist)}" r=".7" fill="#e09810" opacity="${n2(.25 + rnd() * .35)}"/>`;
    }
    ppi += speck;

    // Bosphorus suspension bridge radar echo spanning the narrows.
    ppi += `<line x1="297" y1="54" x2="330" y2="58" stroke="#e09810" stroke-width="2.1" stroke-opacity=".75"/>`;
    ppi += `<line x1="298" y1="54" x2="329" y2="58" stroke="#ffe866" stroke-width=".95" stroke-dasharray="2.4 1.2"/>`;
    ppi += `<circle cx="304" cy="54.8" r="1.35" fill="#fff29a"/><circle cx="323" cy="57.1" r="1.35" fill="#fff29a"/>`;

    // Rotating sweep wedge + leading ray (anchored at PPI center).
    const wedges = [[0, 4, .18], [4, 10, .12], [10, 18, .075], [18, 28, .04], [28, 42, .018]];
    let sweep = '';
    for (const [a0, a1, op] of wedges) {
        const [x0, y0] = pt(-a0, R), [x1, y1] = pt(-a1, R);
        sweep += `<path d="M${CX} ${CY} L${x0} ${y0} A${R} ${R} 0 0 0 ${x1} ${y1} Z" fill="#ffc642" fill-opacity="${op}"/>`;
    }
    const [sx, sy] = pt(0, R);
    sweep += `<line x1="${CX}" y1="${CY}" x2="${sx}" y2="${sy}" stroke="#ffe680" stroke-width="1.15" stroke-opacity=".78"/>`;
    ppi += `<g class="bSweep">${sweep}</g>`;

    // Range rings (green phosphor).
    for (const f of [1 / 3, 2 / 3]) {
        ppi += `<circle cx="${CX}" cy="${CY}" r="${n1(R * f)}" fill="none" stroke="#36845c" stroke-opacity=".55" stroke-width=".75"/>`;
    }
    // Heading line (018° along the strait) & dashed stern line.
    const [hx, hy] = pt(18, R), [stx, sty] = pt(198, R);
    ppi += `<line x1="${CX}" y1="${CY}" x2="${hx}" y2="${hy}" stroke="#dcfbe8" stroke-opacity=".82" stroke-width=".9"/>`;
    ppi += `<line x1="${CX}" y1="${CY}" x2="${stx}" y2="${sty}" stroke="#92d2ae" stroke-opacity=".35" stroke-width=".7" stroke-dasharray="2.5 3.5"/>`;

    // VRM (dashed amber ring) and EBL (dashed amber line).
    ppi += `<circle cx="${CX}" cy="${CY}" r="27" fill="none" stroke="#ffad42" stroke-opacity=".68" stroke-width=".85" stroke-dasharray="4 3"/>`;
    const [ex, ey] = pt(342, R);
    ppi += `<line x1="${CX}" y1="${CY}" x2="${ex}" y2="${ey}" stroke="#ffad42" stroke-opacity=".62" stroke-width=".8" stroke-dasharray="6 3 1.5 3"/>`;

    // Tracked AIS & ARPA targets (cyan normal vessels + 1 red CPA warning vessel).
    const targets = [
        { x: 315, y: 41, vx: -3, vy: 10.5, danger: false },
        { x: 303, y: 108, vx: 4.5, vy: -11.5, danger: false },
        { x: 311, y: 66, vx: -5, vy: 9.5, danger: true },
    ];
    for (const t of targets) {
        const col = t.danger ? '#ff5a4f' : '#56dcff';
        ppi += `<ellipse cx="${t.x}" cy="${t.y}" rx="2.3" ry="1.5" fill="#ffe448" opacity=".85"/>`;
        if (t.danger) {
            ppi += `<circle class="bWarn" cx="${t.x}" cy="${t.y}" r="4.4" fill="none" stroke="#ff5a4f" stroke-width="1"/>`;
        }
        ppi += `<circle cx="${t.x}" cy="${t.y}" r="2.9" fill="none" stroke="${col}" stroke-width="1.1"/>`;
        ppi += `<line x1="${t.x}" y1="${t.y}" x2="${n1(t.x + t.vx)}" y2="${n1(t.y + t.vy)}" stroke="${col}" stroke-width="1" stroke-linecap="round"/>`;
    }

    // Own ship reticle & ground vector.
    const [ox, oy] = pt(18, 12);
    ppi += `<circle cx="${CX}" cy="${CY}" r="2.5" fill="none" stroke="#d8f8e4" stroke-width="1.1"/>`;
    ppi += `<line x1="${CX}" y1="${CY}" x2="${ox}" y2="${oy}" stroke="#d8f8e4" stroke-width="1.1"/>`;

    // Bearing bezel + ticks + cardinal numbers + corner telemetry boxes in `front`.
    let front = `<g clip-path="url(#bPpi)">${ppi}</g>`;
    front += `<circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="#54b27e" stroke-opacity=".88" stroke-width="1.1"/>`;
    let ticks = '';
    for (let b = 0; b < 360; b += 5) {
        const is30 = b % 30 === 0, is10 = b % 10 === 0;
        const len = is30 ? 4.4 : is10 ? 3 : 1.7;
        const [x1, y1] = pt(b, R), [x2, y2] = pt(b, R + len);
        const col = is30 ? '#92dfb2' : is10 ? '#54b27e' : '#36845c';
        ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${is30 ? 1 : .65}" stroke-opacity="${is30 ? .95 : .7}"/>`;
    }
    front += ticks;
    // Lubber mark at 018°.
    const [l1x, l1y] = pt(18, R - 2.5), [l2x, l2y] = pt(18, R + 5.2);
    front += `<line x1="${l1x}" y1="${l1y}" x2="${l2x}" y2="${l2y}" stroke="#dcfbe8" stroke-width="1.4"/>`;
    // Cardinal bearing labels (spaced clear of the 30° ticks).
    for (const [b, txt, extra] of [[0, '000', 10.5], [90, '090', 12.2], [180, '180', 10.8], [270, '270', 12.2]]) {
        const [lx, ly] = pt(b, R + extra);
        front += `<text class="mono" x="${lx}" y="${n1(ly + 1.8)}" font-size="5.2" font-weight="600" text-anchor="middle" fill="#92dfb2" fill-opacity=".92">${txt}</text>`;
    }
    // Compact radar corner readouts (top-right & bottom-right).
    front += `<g class="mono">
<rect x="357" y="7" width="37" height="19" rx="2.5" fill="#040910" fill-opacity=".78" stroke="#367856" stroke-opacity=".5" stroke-width=".7"/>
<text x="390" y="14.5" font-size="5.3" font-weight="700" text-anchor="end" fill="#d6fae4">X-BAND</text>
<text x="390" y="22.5" font-size="5.1" text-anchor="end" fill="#92dfb2">3.0 NM</text>
<rect x="351" y="134" width="43" height="19" rx="2.5" fill="#040910" fill-opacity=".78" stroke="#367856" stroke-opacity=".5" stroke-width=".7"/>
<text x="390" y="141.5" font-size="5.1" font-weight="700" text-anchor="end" fill="#d6fae4">HDG 018°</text>
<text x="390" y="149.5" font-size="5.1" text-anchor="end" fill="#92dfb2">12.4 KN</text>
</g>`;

    return {
        defs,
        style: `
.bSweep { transform-origin: ${CX}px ${CY}px; animation: bSpin 8s linear infinite; }
@keyframes bSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
.bWarn { transform-box: fill-box; transform-origin: center; animation: bPulse 2.4s ease-out infinite; }
@keyframes bPulse { from { transform: scale(1); opacity: .95; } to { transform: scale(2.4); opacity: 0; } }`,
        back,
        front,
    };
}

// ===================================================================
// weather-map-game: a synoptic surface pressure chart with isobars
// round a red L and blue H, cold and warm fronts with real symbols,
// geostrophic wind flow and a WMO station plot.
// ===================================================================
function weatherArt(c) {
    const WARM = '#ef4444', COLD = '#3b82f6', GOLD = '#f5b83d';

    const defs = `
<linearGradient id="wSea" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="#0a1626"/><stop offset=".55" stop-color="#0e2036"/><stop offset="1" stop-color="#132a45"/>
</linearGradient>
<radialGradient id="wLowGlow" gradientUnits="userSpaceOnUse" cx="290" cy="58" r="78">
<stop offset="0" stop-color="#ef4444" stop-opacity=".16"/><stop offset=".6" stop-color="#ef4444" stop-opacity=".04"/><stop offset="1" stop-color="#ef4444" stop-opacity="0"/>
</radialGradient>
<radialGradient id="wHiGlow" gradientUnits="userSpaceOnUse" cx="370" cy="126" r="68">
<stop offset="0" stop-color="#3b82f6" stop-opacity=".18"/><stop offset="1" stop-color="#3b82f6" stop-opacity="0"/>
</radialGradient>`;

    // Helper: sample points along a polyline and place meteorological front symbols.
    function frontSymbols(pts, type, side, spacing, size) {
        const segs = [];
        let total = 0;
        for (let i = 0; i < pts.length - 1; i++) {
            const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1];
            const len = Math.hypot(dx, dy);
            segs.push({ a: pts[i], b: pts[i + 1], len, tx: dx / len, ty: dy / len, start: total });
            total += len;
        }
        const atDist = s => {
            for (const g of segs) {
                if (s <= g.start + g.len || g === segs[segs.length - 1]) {
                    const t = Math.max(0, Math.min(1, (s - g.start) / g.len));
                    return { x: g.a[0] + (g.b[0] - g.a[0]) * t, y: g.a[1] + (g.b[1] - g.a[1]) * t, tx: g.tx, ty: g.ty };
                }
            }
        };
        let out = '';
        for (let s = spacing * 0.6; s < total - spacing * 0.35; s += spacing) {
            const { x, y, tx, ty } = atDist(s);
            // Normal in SVG coords (y down): side=-1 points left of travel (north for eastward warm front, east for southward cold front).
            const nx = -ty * side, ny = tx * side;
            const h = size * 0.5;
            if (type === 'cold') {
                const p1 = `${n1(x - tx * h)},${n1(y - ty * h)}`;
                const p2 = `${n1(x + nx * size * 0.85)},${n1(y + ny * size * 0.85)}`;
                const p3 = `${n1(x + tx * h)},${n1(y + ty * h)}`;
                out += `<polygon points="${p1} ${p2} ${p3}" fill="${COLD}"/>`;
            } else {
                const ax = n1(x - tx * h), ay = n1(y - ty * h);
                const bx = n1(x + tx * h), by = n1(y + ty * h);
                const r = n1(h);
                // In SVG y-down, sweep=1 from (x-tx*h,y-ty*h) to (x+tx*h,y+ty*h) bulges in the (ty, -tx) = side<0 normal direction.
                const sweep = side < 0 ? 1 : 0;
                out += `<path d="M${ax} ${ay} A${r} ${r} 0 0 ${sweep} ${bx} ${by} Z" fill="${WARM}"/>`;
            }
        }
        return out;
    }

    let back = `<rect width="${W}" height="${H}" fill="url(#wSea)"/>`;
    back += `<rect width="${W}" height="${H}" fill="url(#wLowGlow)"/><rect width="${W}" height="${H}" fill="url(#wHiGlow)"/>`;

    // Faint curved Lambert-style graticule.
    back += `<g fill="none" stroke="#2c4b6e" stroke-opacity=".35" stroke-width=".6">
<path d="M130 28 Q270 46 405 22"/><path d="M130 82 Q270 100 405 76"/><path d="M130 136 Q270 154 405 130"/>
<path d="M185 -5 Q196 80 178 165"/><path d="M258 -5 Q264 80 256 165"/><path d="M332 -5 Q334 80 338 165"/>
</g>`;

    // Subtle landmass silhouettes (North Atlantic / Europe / Anatolia feel, dark chart palette).
    back += `<g fill="#192e46" fill-opacity=".68" stroke="#36597f" stroke-opacity=".55" stroke-width=".75">
<path d="M148 162 L156 134 L178 122 L202 126 L216 108 L236 112 L248 92 L274 88 L292 74 L322 78 L342 92 L372 86 L402 96 L402 162 Z"/>
<path d="M254 -4 L268 18 L286 24 L306 16 L332 22 L352 10 L376 14 L394 -4 Z"/>
<path d="M214 54 L224 42 L236 48 L232 62 L218 64 Z"/>
</g>`;

    // Isobars: concentric rings around L (290, 58) with subtle kinks across the cold & warm fronts,
    // and concentric ridge arcs around H (374, 128).
    const iso = [
        { d: 'M290 42 C304 42 315 48 317 57 C318 67 307 75 292 77 C279 79 271 74 268 65 C265 53 275 42 290 42 Z', ref: false },
        { d: 'M290 27 C315 27 336 39 341 56 C344 68 331 82 312 91 C295 99 282 101 273 107 C264 98 250 86 249 67 C248 44 266 27 290 27 Z', ref: false },
        { d: 'M292 10 C328 10 361 28 369 54 C374 71 354 92 329 107 C305 121 278 124 261 137 C246 123 226 103 226 71 C226 35 255 10 292 10 Z', ref: false },
        { d: 'M200 162 C196 124 202 82 210 42 C218 14 234 -4 264 -6', ref: false },
        { d: 'M294 162 C302 140 318 124 338 112 C356 101 378 92 404 88', ref: true },
        { d: 'M324 162 C326 134 344 106 372 99 C386 96 396 98 404 102', ref: false },
        { d: 'M348 162 C348 139 358 117 374 112 C386 109 396 113 404 120', ref: false },
    ];
    let isoSvg = '<g fill="none" stroke-linejoin="round">';
    for (const l of iso) {
        isoSvg += `<path d="${l.d}" stroke="${l.ref ? '#9cc0e6' : '#6f95bd'}" stroke-opacity="${l.ref ? .72 : .48}" stroke-width="${l.ref ? 1.5 : 1}"/>`;
    }
    isoSvg += '</g>';

    // Animated geostrophic wind streamlines: counterclockwise around L, clockwise around H.
    isoSvg += `<g fill="none" stroke-linecap="round">
<path class="wFlowCCW" d="M290 34 C269 34 256 49 257 66 C258 84 275 94 294 90 C316 85 332 70 331 55 C329 41 311 34 290 34 Z" stroke="#7dd3fc" stroke-opacity=".58" stroke-width="1.1"/>
<path class="wFlowCW" d="M352 152 C352 135 361 119 374 116 C385 114 393 118 398 126" stroke="#93c5fd" stroke-opacity=".5" stroke-width="1"/>
</g>`;

    // Isobar labels (spread cleanly apart with dark ocean halo).
    const isoLabels = [
        [270, 44, '996'],
        [252, 24, '1004'],
        [324, 132, '1012'],
        [366, 102, '1016'],
    ];
    for (const [x, y, txt] of isoLabels) {
        isoSvg += `<text x="${x}" y="${y}" font-size="6.4" font-weight="600" text-anchor="middle" fill="#a8c7e8" paint-order="stroke" stroke="#0c1b2e" stroke-width="2.4" stroke-linejoin="round">${txt}</text>`;
    }
    back += isoSvg;

    // Fronts starting cleanly outside the L label + L/H pressure centres + WMO station plot in `front`.
    const coldPts = [[287, 74], [280, 92], [270, 114], [258, 134], [246, 154]];
    const warmPts = [[300, 56], [322, 54], [346, 58], [372, 66], [398, 76]];
    const polyPath = pts => 'M' + pts.map(p => p.join(' ')).join(' L');

    let front = '';
    // Cold front (blue line + triangles pointing E-SE into the warm sector, side = -1).
    front += `<path d="${polyPath(coldPts)}" fill="none" stroke="${COLD}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    front += frontSymbols(coldPts, 'cold', -1, 18, 7.2);
    // Warm front (red line + semicircles pointing N-NE, side = -1).
    front += `<path d="${polyPath(warmPts)}" fill="none" stroke="${WARM}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    front += frontSymbols(warmPts, 'warm', -1, 20, 7.6);

    // Low pressure centre (L) with pulsing amber interactive halo (like weather-map-game).
    front += `<circle class="wPulse" cx="290" cy="58" r="11" fill="${GOLD}" fill-opacity=".12" stroke="${GOLD}" stroke-opacity=".78" stroke-width="1" stroke-dasharray="2.6 2.4"/>`;
    front += `<text x="290" y="63" font-size="16" font-weight="800" text-anchor="middle" fill="#ff5c6c" paint-order="stroke" stroke="#0a1626" stroke-width="3.2" stroke-linejoin="round">L</text>`;
    front += `<text x="290" y="73" font-size="6.8" font-weight="700" text-anchor="middle" fill="#e2ecf7" paint-order="stroke" stroke="#0a1626" stroke-width="2.4">992</text>`;

    // High pressure centre (H).
    front += `<text x="374" y="132" font-size="16" font-weight="800" text-anchor="middle" fill="#60a5fa" paint-order="stroke" stroke="#0a1626" stroke-width="3.2" stroke-linejoin="round">H</text>`;
    front += `<text x="374" y="142" font-size="6.8" font-weight="700" text-anchor="middle" fill="#e2ecf7" paint-order="stroke" stroke="#0a1626" stroke-width="2.4">1024</text>`;

    // WMO Station Plot in the warm sector (319, 98): wind from 205° (SSW) at 25 kt,
    // feathers pointing WNW (left of wind direction, toward Low pressure — NH convention).
    const sx = 319, sy = 98, sr = 3.4;
    const rad = 205 * Math.PI / 180;
    const ux = Math.sin(rad), uy = -Math.cos(rad); // points SSW (where wind comes from)
    const fx = -uy, fy = ux;                      // left of NNE wind flow -> WNW (toward Low)
    const staff = 20;
    const ex = sx + ux * (sr + staff), ey = sy + uy * (sr + staff);
    let barb = `M${n1(sx + ux * sr)} ${n1(sy + uy * sr)} L${n1(ex)} ${n1(ey)}`;
    // 2 full feathers (10 kt each) + 1 half feather (5 kt) = 25 kt.
    for (const [pos, scale] of [[0, 1], [4.2, 1], [8.4, 0.55]]) {
        const bx = ex - ux * pos, by = ey - uy * pos;
        barb += ` M${n1(bx)} ${n1(by)} L${n1(bx + (fx * 7.5 + ux * 2) * scale)} ${n1(by + (fy * 7.5 + uy * 2) * scale)}`;
    }
    front += `<g>
<path d="${barb}" fill="none" stroke="#eef5fc" stroke-width="1.2" stroke-linecap="round"/>
<circle cx="${sx}" cy="${sy}" r="${sr}" fill="#0c1c30" stroke="#eef5fc" stroke-width="1.2"/>
<path d="M${sx} ${sy - sr} A${sr} ${sr} 0 0 1 ${sx} ${sy + sr} Z" fill="#eef5fc"/>
<text x="${sx - 6.5}" y="${sy - 4.5}" font-size="6.6" font-weight="700" text-anchor="end" fill="#fb7185" paint-order="stroke" stroke="#0a1626" stroke-width="2.2">18</text>
<text x="${sx - 7.5}" y="${sy + 8.5}" font-size="6.6" font-weight="700" text-anchor="end" fill="#4ade80" paint-order="stroke" stroke="#0a1626" stroke-width="2.2">14</text>
<text x="${sx + 6.5}" y="${sy - 4.5}" font-size="6.4" font-weight="700" fill="#e2ecf7" paint-order="stroke" stroke="#0a1626" stroke-width="2.2">084</text>
</g>`;

    return {
        defs,
        style: `
.wFlowCCW { stroke-dasharray: 7 10; animation: wCCW 7s linear infinite; }
@keyframes wCCW { to { stroke-dashoffset: -34; } }
.wFlowCW { stroke-dasharray: 5 9; animation: wCW 9s linear infinite; }
@keyframes wCW { to { stroke-dashoffset: -28; } }
.wPulse { transform-box: fill-box; transform-origin: center; animation: wHalo 4s ease-in-out infinite; }
@keyframes wHalo { 50% { transform: scale(1.16); opacity: .55; } }`,
        back,
        front,
    };
}

// ===================================================================
// science-around-us: warm editorial field-guide palette with a faint
// concept-map network and four hands-on miniature lab vignettes —
// physics (wave), chemistry (molecule), biology (cell) and Earth &
// space (orbit) — over the site's four-field color band.
// ===================================================================
function scienceArt(c) {
    const PHY = '#86aeea', CHM = '#ec9a62', BIO = '#74c493', EAR = '#c99ad8', INK = '#ece6da', RULE = '#353128', PANEL = '#1c1a16';

    const defs = `
<radialGradient id="sGlow" gradientUnits="userSpaceOnUse" cx="315" cy="80" r="145">
<stop offset="0" stop-color="#29251d"/><stop offset="1" stop-color="#151411"/>
</radialGradient>
<clipPath id="sWaveClip"><rect x="234" y="24" width="66" height="44" rx="3"/></clipPath>
<radialGradient id="sSun" cx=".5" cy=".5" r=".5">
<stop offset="0" stop-color="#fff4cc"/><stop offset=".45" stop-color="#e0b056"/><stop offset="1" stop-color="#e0b056" stop-opacity="0"/>
</radialGradient>`;

    // Background: subtle concept-map graph (like graph.js & og.png) fading under the scrim.
    const nodes = [
        [168, 34, PHY, 4.5], [198, 66, PHY, 6], [176, 114, BIO, 5],
        [218, 28, CHM, 4], [214, 134, EAR, 4.5], [244, 78, CHM, 3.5],
        [308, 77, INK, 2.5],
    ];
    const edges = [[0, 1], [1, 2], [0, 3], [1, 5], [2, 4], [3, 5], [4, 5], [5, 6]];
    let back = `<rect width="${W}" height="${H}" fill="url(#sGlow)"/>`;
    back += '<g stroke="#453f34" stroke-opacity=".55" stroke-width=".9">';
    for (const [a, b] of edges) {
        back += `<line x1="${nodes[a][0]}" y1="${nodes[a][1]}" x2="${nodes[b][0]}" y2="${nodes[b][1]}"/>`;
    }
    back += '</g>';
    for (const [x, y, col, r] of nodes) {
        back += `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" fill-opacity=".65"/>`;
    }

    // Four miniature lab tiles (2x2 grid at x=228..388, y=10..142 — clear of text column).
    const tile = (x, y, col, label, body) => `
<g>
<rect x="${x}" y="${y}" width="76" height="62" rx="6" fill="${PANEL}" stroke="${RULE}" stroke-width=".9"/>
<circle cx="${x + 7.5}" cy="${y + 8.5}" r="2.1" fill="${col}"/>
<text x="${x + 12.5}" y="${y + 10.5}" font-size="5" font-weight="700" letter-spacing=".7" fill="${col}">${esc(label)}</text>
${body}
</g>`;

    // 1. Physics — harmonic wave interference lab (tile x=228, y=10)
    const wavePath = (amp, freq, phase, y0) => {
        let d = '';
        for (let i = 0; i <= 44; i++) {
            const dx = i * 3;
            const y = y0 + Math.sin(dx * freq + phase) * amp;
            d += `${i ? 'L' : 'M'}${n1(230 + dx)} ${n1(y)}`;
        }
        return d;
    };
    const phyBody = `
<line x1="234" y1="46" x2="298" y2="46" stroke="${RULE}" stroke-width=".7"/>
<line x1="266" y1="24" x2="266" y2="66" stroke="${RULE}" stroke-width=".6" stroke-dasharray="2 2"/>
<g clip-path="url(#sWaveClip)">
<g class="sWaveSlow"><path d="${wavePath(10, .11, 0, 46)}" fill="none" stroke="${EAR}" stroke-opacity=".42" stroke-width="1"/></g>
<g class="sWave">
<path d="${wavePath(13, .16, 0.8, 46)}" fill="none" stroke="${PHY}" stroke-width="1.6" stroke-linecap="round"/>
<circle cx="254.5" cy="33" r="2.1" fill="${INK}" stroke="${PHY}" stroke-width="1"/>
<circle cx="293.8" cy="33" r="2.1" fill="${INK}" stroke="${PHY}" stroke-width="1"/>
</g>
</g>
<text class="mono" x="299" y="67.5" font-size="4.6" text-anchor="end" fill="#8f887a">λ = 2.4 m</text>`;

    // 2. Chemistry — molecular bonds & thermal particles (tile x=312, y=10)
    const chmBody = `
<g class="sFloat">
<circle cx="350" cy="43" r="15" fill="none" stroke="${CHM}" stroke-opacity=".22" stroke-width=".8" stroke-dasharray="2.5 2.5"/>
<line x1="350" y1="43" x2="335" y2="53" stroke="${INK}" stroke-opacity=".65" stroke-width="1.5"/>
<line x1="350" y1="43" x2="365" y2="53" stroke="${INK}" stroke-opacity=".65" stroke-width="1.5"/>
<circle cx="350" cy="43" r="7.5" fill="${CHM}" fill-opacity=".92"/>
<circle cx="347.8" cy="40.6" r="2.1" fill="#ffd4b3" fill-opacity=".55"/>
<circle cx="335" cy="53" r="4.5" fill="${INK}"/>
<circle cx="365" cy="53" r="4.5" fill="${INK}"/>
</g>
<circle class="sDotA" cx="326" cy="31" r="2.2" fill="${PHY}" opacity=".85"/>
<circle class="sDotB" cx="375" cy="33" r="1.9" fill="#f08466" opacity=".85"/>
<circle cx="325" cy="61" r="1.5" fill="${CHM}" opacity=".55"/>
<text class="mono" x="383" y="67.5" font-size="4.6" text-anchor="end" fill="#8f887a">H₂O · 300 K</text>`;

    // 3. Biology — cross-section of a living cell (tile x=228, y=80)
    const bioBody = `
<g class="sCell">
<path d="M242 113 C242 98 256 93 271 95 C286 97 296 105 294 118 C292 130 278 135 262 134 C248 133 242 125 242 113 Z" fill="${BIO}" fill-opacity=".14" stroke="${BIO}" stroke-width="1.4"/>
<path d="M245 113 C245 101 257 96.5 270 98 C283 99.5 291 106 290 117 C288.5 127 277 131 263 130.5 C251 130 245 123 245 113 Z" fill="none" stroke="${BIO}" stroke-opacity=".42" stroke-width=".7"/>
<ellipse cx="265" cy="113" rx="9" ry="7" fill="${EAR}" fill-opacity=".28" stroke="${EAR}" stroke-width="1"/>
<circle cx="266.5" cy="112" r="2.8" fill="${EAR}" fill-opacity=".85"/>
<ellipse cx="283" cy="116" rx="4.5" ry="2.2" transform="rotate(-24 283 116)" fill="${CHM}" fill-opacity=".45" stroke="${CHM}" stroke-width=".8"/>
<ellipse cx="254" cy="123" rx="3.8" ry="1.9" transform="rotate(18 254 123)" fill="${CHM}" fill-opacity=".45" stroke="${CHM}" stroke-width=".8"/>
<circle cx="280" cy="105" r="1.5" fill="${BIO}" opacity=".8"/>
<circle cx="252" cy="105" r="1.3" fill="${PHY}" opacity=".8"/>
</g>`;

    // 4. Earth & Space — Keplerian orbit & star (tile x=312, y=80)
    // Counter-rotation inside the elliptical scale keeps the orbiting planet perfectly round at every angle.
    const earBody = `
<circle cx="325" cy="100" r=".9" fill="${INK}" opacity=".55"/>
<circle cx="378" cy="102" r=".8" fill="${INK}" opacity=".5"/>
<circle cx="374" cy="133" r="1" fill="${INK}" opacity=".45"/>
<circle cx="324" cy="131" r=".7" fill="${INK}" opacity=".4"/>
<ellipse cx="350" cy="114" rx="26" ry="12" transform="rotate(-18 350 114)" fill="none" stroke="${EAR}" stroke-opacity=".62" stroke-width=".95" stroke-dasharray="2.5 2"/>
<circle cx="346" cy="115" r="9" fill="url(#sSun)"/>
<circle cx="346" cy="115" r="4.6" fill="#f5d482"/>
<g transform="translate(350 114) rotate(-18) scale(1 .4615)">
<g class="sOrbit">
<g transform="translate(26 0)">
<g class="sOrbitFix">
<g transform="scale(1 2.167)">
<circle r="3.4" fill="${PHY}" stroke="${INK}" stroke-width=".7"/>
<circle cx="4.8" cy="-3.4" r="1.1" fill="${INK}"/>
</g>
</g>
</g>
</g>
</g>`;

    let front = '';
    front += tile(228, 10, PHY, 'PHYSICS', phyBody);
    front += tile(312, 10, CHM, 'CHEMISTRY', chmBody);
    front += tile(228, 80, BIO, 'BIOLOGY', bioBody);
    front += tile(312, 80, EAR, 'EARTH & SPACE', earBody);

    // Signature four-field stripe at bottom-right (echoing science-around-us/og.png).
    front += `<g>
<rect x="228" y="148" width="40" height="2.4" rx="1.2" fill="${PHY}"/>
<rect x="268" y="148" width="40" height="2.4" fill="${CHM}"/>
<rect x="308" y="148" width="40" height="2.4" fill="${BIO}"/>
<rect x="348" y="148" width="40" height="2.4" rx="1.2" fill="${EAR}"/>
</g>`;

    return {
        defs,
        style: `
.sWave { animation: sSlide 5.5s linear infinite; }
.sWaveSlow { animation: sSlide 8.5s linear infinite reverse; }
@keyframes sSlide { from { transform: translateX(0); } to { transform: translateX(-39.27px); } }
.sFloat { animation: sBob 5s ease-in-out infinite; }
@keyframes sBob { 50% { transform: translateY(-2.4px); } }
.sDotA { animation: sDriftA 4.2s ease-in-out infinite; }
@keyframes sDriftA { 50% { transform: translate(4px, 3px); } }
.sDotB { animation: sDriftB 4.8s ease-in-out infinite; }
@keyframes sDriftB { 50% { transform: translate(-4px, 4px); } }
.sCell { transform-box: fill-box; transform-origin: center; animation: sBreathe 6s ease-in-out infinite; }
@keyframes sBreathe { 50% { transform: scale(1.045); } }
.sOrbit { animation: sRot 9s linear infinite; }
.sOrbitFix { animation: sRot 9s linear infinite reverse; }
@keyframes sRot { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`,
        back,
        front,
    };
}

// ===================================================================
// fortnite-pirate-shop-autoclaim: a slice of the live purple glass
// auto-claim dashboard with its golden pirate emblem, claimed counter,
// animated progress bar and original item tiles tagged FREE & ✓.
// ===================================================================
function pirateArt(c) {
    const GOLD = '#fbbf24', GREEN = '#34d399', CHECK = '#22c55e', MUTED = '#b4a7d6';

    const defs = `
<radialGradient id="pBokehA" gradientUnits="userSpaceOnUse" cx="280" cy="130" r="115">
<stop offset="0" stop-color="#c2410c" stop-opacity=".42"/><stop offset="1" stop-color="#c2410c" stop-opacity="0"/>
</radialGradient>
<radialGradient id="pBokehB" gradientUnits="userSpaceOnUse" cx="375" cy="34" r="95">
<stop offset="0" stop-color="#7c3aed" stop-opacity=".46"/><stop offset="1" stop-color="#7c3aed" stop-opacity="0"/>
</radialGradient>
<radialGradient id="pBokehC" gradientUnits="userSpaceOnUse" cx="360" cy="145" r="80">
<stop offset="0" stop-color="#f59e0b" stop-opacity=".32"/><stop offset="1" stop-color="#f59e0b" stop-opacity="0"/>
</radialGradient>
<linearGradient id="pGlass" x1="0" y1="0" x2=".25" y2="1">
<stop offset="0" stop-color="#2c1b69" stop-opacity=".96"/><stop offset="1" stop-color="#170d3b" stop-opacity=".97"/>
</linearGradient>
<linearGradient id="pIcon" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#fde047"/><stop offset="1" stop-color="#f59e0b"/>
</linearGradient>
<linearGradient id="pBar" x1="0" y1="0" x2="1" y2="0">
<stop offset="0" stop-color="#f59e0b"/><stop offset=".6" stop-color="#fbbf24"/><stop offset="1" stop-color="#34d399"/>
</linearGradient>
<linearGradient id="pShine" x1="0" y1="0" x2="1" y2="0">
<stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".35"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
</linearGradient>
<filter id="pShadow" x="-15%" y="-15%" width="130%" height="140%">
<feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#050212" flood-opacity=".6"/>
</filter>
<clipPath id="pTileClip"><rect x="290" y="106" width="28" height="29" rx="4.5"/></clipPath>`;

    // Soft blurred warm/violet shop bokeh behind the glass modal.
    let back = `
<rect width="${W}" height="${H}" fill="url(#pBokehA)"/>
<rect width="${W}" height="${H}" fill="url(#pBokehB)"/>
<rect width="${W}" height="${H}" fill="url(#pBokehC)"/>`;

    // Original geometric item tiles (no game logos or copied art).
    const tiles = [
        { c1: '#38bdf8', c2: '#1d4ed8', state: 'done', icon: '<path d="M14 6 L16.2 10.6 L21.2 11.2 L17.5 14.6 L18.5 19.5 L14 17.1 L9.5 19.5 L10.5 14.6 L6.8 11.2 L11.8 10.6 Z" fill="#fef08a"/>' },
        { c1: '#f472b6', c2: '#9333ea', state: 'done', icon: '<circle cx="11.5" cy="17.5" r="2.8" fill="#ffffff"/><path d="M14.3 17.5 V8.5 L20 7.2 V14.8" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="17.5" cy="15.2" r="2.4" fill="#ffffff"/>' },
        { c1: '#fb923c', c2: '#be123c', state: 'done', icon: '<path d="M14 5.8 L20.5 12.2 L14 19.8 L7.5 12.2 Z" fill="#fde68a"/><path d="M14 5.8 L16.8 12.2 L14 19.8 L11.2 12.2 Z" fill="#ffffff" fill-opacity=".45"/>' },
        { c1: '#34d399', c2: '#0f766e', state: 'done', icon: '<path d="M8.2 17.2 L9.5 9.2 L14 12.4 L18.5 9.2 L19.8 17.2 Z" fill="#fef08a"/><circle cx="9.5" cy="8.2" r="1.2" fill="#ffffff"/><circle cx="14" cy="7.2" r="1.3" fill="#ffffff"/><circle cx="18.5" cy="8.2" r="1.2" fill="#ffffff"/>' },
        { c1: '#a78bfa', c2: '#4338ca', state: 'done', icon: '<path d="M15.2 5.8 L9.2 13.8 H13.8 L12.6 20.2 L19 12 H14.4 Z" fill="#fde047"/>' },
        { c1: '#fbbf24', c2: '#b45309', state: 'active', icon: '<path d="M14 6.2 L19.6 8.8 V13.6 C19.6 17.2 17 19.5 14 20.6 C11 19.5 8.4 17.2 8.4 13.6 V8.8 Z" fill="#fffbeb" fill-opacity=".92"/><path d="M14 8.5 V18.2 M10.6 12.4 H17.4" stroke="#b45309" stroke-width="1.3" stroke-linecap="round"/>' },
        { c1: '#22d3ee', c2: '#0369a1', state: 'free', icon: '<circle cx="14" cy="13" r="6" fill="none" stroke="#e0f2fe" stroke-width="1.4"/><polygon points="14,7.8 15.8,13 14,18.2 12.2,13" fill="#fef08a"/><circle cx="14" cy="13" r="1.4" fill="#0369a1"/>' },
        { c1: '#f87171', c2: '#7e22ce', state: 'free', icon: '<path d="M14 6.2 L15.8 11.2 L20.8 13 L15.8 14.8 L14 19.8 L12.2 14.8 L7.2 13 L12.2 11.2 Z" fill="#ffffff" fill-opacity=".92"/>' },
    ];

    let tileDefs = '';
    let tileSvg = '';
    tiles.forEach((t, i) => {
        const col = i % 4, row = Math.floor(i / 4);
        const x = n1(257 + col * 33), y = 72 + row * 34;
        tileDefs += `<linearGradient id="pt${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.c1}"/><stop offset="1" stop-color="${t.c2}"/></linearGradient>`;
        const border = t.state === 'active' ? `stroke="${GOLD}" stroke-width="1.35"` : t.state === 'done' ? `stroke="${GREEN}" stroke-opacity=".5" stroke-width=".75"` : `stroke="#ffffff" stroke-opacity=".22" stroke-width=".7"`;
        tileSvg += `<g transform="translate(${x} ${y})">`;
        tileSvg += `<rect width="28" height="29" rx="4.5" fill="url(#pt${i})" ${border}/>`;
        tileSvg += `<g opacity="${t.state === 'done' ? '.86' : '1'}">${t.icon}</g>`;
        tileSvg += `<path d="M0 22 H28 V24.5 A4.5 4.5 0 0 1 23.5 29 H4.5 A4.5 4.5 0 0 1 0 24.5 Z" fill="#0c0720" fill-opacity=".76"/>`;
        tileSvg += `<text x="14" y="27.2" font-size="4.4" font-weight="800" letter-spacing=".45" text-anchor="middle" fill="${t.state === 'done' ? GREEN : GOLD}">${t.state === 'done' ? 'CLAIMED' : 'FREE'}</text>`;
        if (t.state === 'done') {
            tileSvg += `<circle cx="24" cy="4.2" r="3.8" fill="${CHECK}" stroke="#170d3b" stroke-width="1"/><path d="M22.3 4.3 L23.5 5.5 L25.8 3" fill="none" stroke="#ffffff" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/>`;
        } else if (t.state === 'active') {
            tileSvg += `<g class="pPop"><circle cx="24" cy="4.2" r="3.8" fill="${GOLD}" stroke="#170d3b" stroke-width="1"/><path d="M22.3 4.3 L23.5 5.5 L25.8 3" fill="none" stroke="#170d3b" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
        }
        tileSvg += '</g>';
    });

    // Live glass dashboard panel (cleanly framed inside x=250..392, clear of text column).
    let front = `<g filter="url(#pShadow)">
<rect x="250" y="9" width="142" height="142" rx="9" fill="url(#pGlass)" stroke="#8f78e8" stroke-opacity=".48" stroke-width="1"/>
</g>
<g>
<!-- Golden pirate emblem -->
<rect x="257" y="16" width="14" height="14" rx="3.4" fill="url(#pIcon)"/>
<g fill="#190f3d">
<circle cx="264" cy="21.5" r="3.1"/>
<rect x="262.4" y="23.8" width="3.2" height="1.8" rx=".5"/>
<circle cx="262.8" cy="21.3" r=".85" fill="#fbbf24"/><circle cx="265.2" cy="21.3" r=".85" fill="#fbbf24"/>
<path d="M260.2 26.8 L267.8 24.4 M260.2 24.4 L267.8 26.8" stroke="#190f3d" stroke-width="1.15" stroke-linecap="round"/>
</g>
<!-- Header title + live dot -->
<text x="275.5" y="22.8" font-size="6.1" font-weight="800" letter-spacing=".35" fill="#ffffff">PIRATE SHOP</text>
<circle class="pLive" cx="277.5" cy="28" r="1.7" fill="${GREEN}"/>
<text x="281.5" y="29.6" font-size="4.6" fill="${MUTED}">Claiming free items…</text>
<rect x="366" y="17.5" width="18" height="10.5" rx="3" fill="#46318f" stroke="#7c63cf" stroke-opacity=".55" stroke-width=".6"/>
<text x="375" y="24.4" font-size="4.8" font-weight="700" text-anchor="middle" fill="#ffffff">Stop</text>

<!-- Big counter + animated progress bar + status pills -->
<text x="257" y="52" font-size="14.5" font-weight="800" fill="#ffffff">24</text>
<text x="275.5" y="52" font-size="7.2" font-weight="600" fill="${MUTED}">/ 29</text>
<text x="257" y="59.8" font-size="4" font-weight="700" letter-spacing=".45" fill="${MUTED}">ITEMS CLAIMED</text>

<rect x="303" y="42" width="81" height="5.2" rx="2.6" fill="#32206b"/>
<rect class="pFill" x="303" y="42" width="67" height="5.2" rx="2.6" fill="url(#pBar)"/>
<rect x="303" y="52" width="43" height="10.5" rx="5.2" fill="#2a1b5e" stroke="#644cb5" stroke-opacity=".45" stroke-width=".6"/>
<circle cx="308.5" cy="57.2" r="1.6" fill="${GREEN}"/>
<text x="312.5" y="59" font-size="4.4" font-weight="600" fill="#e9e4f8">Owned 347</text>
<rect x="349" y="52" width="35" height="10.5" rx="5.2" fill="#2a1b5e" stroke="#644cb5" stroke-opacity=".45" stroke-width=".6"/>
<circle cx="354.5" cy="57.2" r="1.6" fill="${GOLD}"/>
<text x="358.5" y="59" font-size="4.4" font-weight="600" fill="#e9e4f8">Left 5</text>

<!-- Item tiles -->
${tileSvg}
<g clip-path="url(#pTileClip)">
<rect class="pSweep" x="279" y="106" width="12" height="29" fill="url(#pShine)"/>
</g>
<text x="257" y="145.5" font-size="4.3" fill="#8f82b8">Main shop: 384 scanned · auto-claiming free items</text>
</g>`;

    return {
        defs: defs + tileDefs,
        style: `
.pLive { animation: pBlink 2.2s ease-in-out infinite; }
@keyframes pBlink { 50% { opacity: .28; } }
.pFill { transform-box: fill-box; transform-origin: left center; animation: pProg 5.5s ease-in-out infinite; }
@keyframes pProg { 0% { transform: scaleX(.84); } 55% { transform: scaleX(1); } 85% { transform: scaleX(1); } 100% { transform: scaleX(.84); } }
.pSweep { animation: pShine 3.6s ease-in-out infinite; }
@keyframes pShine { 0% { transform: translateX(0); opacity: 0; } 18% { opacity: 1; } 55% { transform: translateX(46px); opacity: 0; } 100% { transform: translateX(46px); opacity: 0; } }
.pPop { transform-box: fill-box; transform-origin: center; animation: pCheck 3.6s ease-in-out infinite; }
@keyframes pCheck { 0%, 28% { transform: scale(.65); opacity: .35; } 48%, 85% { transform: scale(1.08); opacity: 1; } 100% { transform: scale(.65); opacity: .35; } }`,
        back,
        front,
    };
}

// ===================================================================
// The cards, in README order.
// ===================================================================
const CARDS = [
    {
        repo: 'bridge3d', file: 'bridge3d', art: bridgeArt,
        kicker: "SHIP'S BRIDGE SIMULATOR", title: 'Bridge 3D',
        desc: ['ECDIS, radar and a 3D bridge view', 'over the Istanbul Strait, solo or crew.'],
        lang: 'JavaScript', base: '#050d1c', accent: '#38bdf8',
        alt: "bridge3d: a ship's bridge simulator in the browser, with an ECDIS chart, a radar sweep and the 3D bridge view over the Istanbul Strait.",
    },
    {
        repo: 'weather-map-game', file: 'weather-map-game', art: weatherArt,
        kicker: 'PILOT · MARINER · CURIOUS', title: 'Weather Map Game',
        desc: ['Learn to read surface pressure', 'charts by playing. Turkish and English.'],
        lang: 'TypeScript', base: '#0a1626', accent: '#f87171',
        alt: 'Weather Map Game: a surface pressure chart with isobars round a low and a high, a cold and a warm front, and station plots.',
    },
    {
        repo: 'science-around-us', file: 'science-around-us', art: scienceArt,
        kicker: 'AN INTERACTIVE FIELD GUIDE', title: 'Science Around Us', kickerColor: '#74c493',
        desc: ['The science of everyday things,', 'every idea with a hands-on lab.'],
        descColor: '#d4cec2', stats: { text: '#a39c8e', icon: '#a39c8e' },
        lang: 'JavaScript', base: '#151411', accent: '#74c493',
        alt: 'Science Around Us: an interactive field guide to physics, chemistry, biology and Earth science, shown as small lab simulations.',
    },
    {
        repo: 'fortnite-pirate-shop-autoclaim', file: 'pirate-shop-autoclaim', art: pirateArt,
        kicker: 'TAMPERMONKEY USERSCRIPT', title: 'Pirate Shop Auto-Claim', kickerColor: '#fbbf24',
        desc: ['Claims every free Item Shop item', 'while Pirate Shop Access is active.'],
        descColor: '#d0c8e2', stats: { text: '#a69cc2', icon: '#fbbf24' },
        lang: 'JavaScript', base: '#120b24', accent: '#f59e0b',
        alt: 'Pirate Shop Auto-Claim: a treasure chest of item tiles marked FREE and its live dashboard counting claimed items.',
    },
    {
        repo: 'Minecraft-Client', file: 'minecraft-client', art: minecraftArt,
        kicker: 'AGALAR HACK · FABRIC 26.2', title: 'Minecraft-Client',
        desc: ['Anarchy utility mod for Minecraft', 'with a control center and HUD.'],
        lang: 'Java', base: '#070b18', accent: '#58a6ff',
        alt: 'Minecraft-Client (Agalar Hack): a blocky night landscape seen through the client, an ESP box round a player, a chest picked out by StorageESP and the module list in the corner.',
    },
    {
        repo: 'FolderLens', file: 'folderlens', art: folderlensArt,
        kicker: 'DISK USAGE · WINDOWS', title: 'FolderLens',
        desc: ['See what takes up space on your PC', 'as a tree, treemap or duplicates.'],
        lang: 'Python', base: '#0a1120', accent: '#facc15',
        alt: 'FolderLens: a cushion-shaded treemap of a drive, pictures shown as their own thumbnails, with a magnifying glass over it.',
    },
    {
        repo: 'deadlock-modkit', file: 'deadlock-modkit', art: deadlockArt,
        kicker: '', title: 'Deadlock Modkit',
        desc: ['Custom heroes, a mod manager and', 'a counter-item HUD for Deadlock.'],
        lang: 'Go', base: '#0c1110', accent: '#d6b36a',
        alt: 'Deadlock Modkit: a hero from its model studio in an art deco brass frame, over a night skyline under a sunburst, with souls drifting up.',
    },
    {
        repo: 'lsaffe', file: 'lsaffe', art: deckwatchArt,
        kicker: 'DECKWATCH · ANDROID', title: 'lsaffe',
        desc: ['Offline Android app for shipboard', 'LSA and FFE inspections.'],
        lang: 'Kotlin', base: '#0A0E14', accent: '#FFB000',
        alt: 'lsaffe (DeckWatch): a ship\'s decks stacked in isometric view, the top one in signal amber, with life-saving and fire-fighting equipment markers and one overdue.',
    },
    {
        repo: 'FTPortal', file: 'ftportal', art: ftportalArt,
        kicker: 'LAN FILE SHARING', title: 'FTPortal',
        desc: ['Share files on your local network', 'from Windows, Android, iOS or web.'],
        lang: 'PowerShell', base: '#0d0f12', accent: '#4f8ef7',
        alt: 'FTPortal: a lobby on the local network with an Android phone, an iPhone, a Windows laptop and a browser round it, files moving in and out.',
    },
    {
        repo: 'gdpi-tray', file: 'gdpi-tray', art: gdpiArt,
        kicker: 'GOODBYEDPI TRAY · WINDOWS', title: 'gdpi-tray', kickerColor: '#3fb950',
        desc: ['GoodbyeDPI for only the apps you', 'pick, from the Windows tray.'],
        lang: 'C#', base: '#06102a', accent: '#3fb950',
        alt: 'gdpi-tray: the app\'s window over a Windows desktop, Discord and Roblox in its list, and its green G tile in the tray.',
    },
];

// ---------- stats ----------
async function fetchStats(repo) {
    const headers = { 'User-Agent': `${OWNER}-profile-cards`, Accept: 'application/vnd.github+json' };
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const res = await fetch(`https://api.github.com/repos/${OWNER}/${repo}`, { headers, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const j = await res.json();
    return { stars: j.stargazers_count, forks: j.forks_count };
}
function previousStats(file) {
    try {
        const t = fs.readFileSync(file, 'utf8');
        const st = /data-stars="(\d+)"/.exec(t), fk = /data-forks="(\d+)"/.exec(t);
        if (st && fk) return { stars: +st[1], forks: +fk[1] };
    } catch { /* no card yet */ }
    return null;
}

fs.mkdirSync(OUT, { recursive: true });
let failed = 0;
for (const c of CARDS) {
    if (ONLY && !ONLY.includes(c.file)) continue;
    const file = path.join(OUT, c.file + '.svg');
    let s = null;
    if (!OFFLINE) {
        try { s = await fetchStats(c.repo); }
        catch (e) { console.warn(`${c.repo}: GitHub API failed (${e.message}), keeping the card's numbers`); }
    }
    s = s || previousStats(file);
    if (!s) {
        console.error(`${c.repo}: no stars/forks from the API and no earlier card to take them from`);
        failed++;
        continue;
    }
    const svg = card(c, s);
    const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    if (svg !== old) fs.writeFileSync(file, svg);
    console.log(`${svg === old ? 'same' : 'wrote'} ${path.relative(ROOT, file)}  ★${s.stars} ⑂${s.forks}  ${(svg.length / 1024).toFixed(1)} KB`);
}
process.exit(failed ? 1 : 0);
