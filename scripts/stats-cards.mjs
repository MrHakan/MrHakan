// Draws the profile README's stats, top languages and activity cards as SVGs.
// The public github-readme-stats and activity-graph deployments went down, so
// the snake workflow now renders these itself once a day with GITHUB_TOKEN and
// publishes them to the `output` branch next to the snake.
//
// Usage: GITHUB_TOKEN=... node scripts/stats-cards.mjs <user> <out-dir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [user = 'MrHakan', outDir = 'dist'] = process.argv.slice(2);
const token = process.env.GITHUB_TOKEN;
if (!token) { console.error('GITHUB_TOKEN is required'); process.exit(1); }

const THEMES = {
    dark: { bg: '#0d1117', border: '#30363d', title: '#38bdf8', icon: '#38bdf8', text: '#c9d1d9', muted: '#8b949e', track: '#21262d' },
    light: { bg: '#ffffff', border: '#d0d7de', title: '#0b3d91', icon: '#0369a1', text: '#24292f', muted: '#57606a', track: '#eaeef2' },
};
const FONT = `font-family="'Segoe UI', Ubuntu, 'Helvetica Neue', Sans-Serif"`;

async function gql(query, variables) {
    const res = await fetch('https://api.github.com/graphql', {
        method: 'POST',
        headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'mrhakan-stats-cards' },
        body: JSON.stringify({ query, variables }),
    });
    const body = await res.json();
    if (!res.ok || body.errors) throw new Error(JSON.stringify(body.errors || body).slice(0, 400));
    return body.data;
}

async function collect() {
    const head = await gql(`query($login: String!) {
        user(login: $login) {
            createdAt
            followers { totalCount }
            pullRequests { totalCount }
            issues { totalCount }
            contributionsCollection {
                totalCommitContributions
                restrictedContributionsCount
                contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
            }
        }
    }`, { login: user });
    const repos = [];
    let after = null;
    for (let page = 0; page < 10; page++) {
        const d = await gql(`query($login: String!, $after: String) {
            user(login: $login) {
                repositories(ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, first: 100, after: $after) {
                    totalCount
                    pageInfo { hasNextPage endCursor }
                    nodes { name stargazerCount languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } } }
                }
            }
        }`, { login: user, after });
        const r = d.user.repositories;
        repos.push(...r.nodes);
        if (!r.pageInfo.hasNextPage) break;
        after = r.pageInfo.endCursor;
    }
    let downloads = null;
    try {
        const res = await fetch('https://gh-stats.mrhakan.workers.dev/downloads/details.json', { signal: AbortSignal.timeout(10000) });
        if (res.ok) downloads = (await res.json()).total;
    } catch { /* the card just leaves the row out */ }
    return { u: head.user, repos, downloads };
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => n >= 1e4 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k' : n.toLocaleString('en-US');

// 16px octicon-style paths
const ICONS = {
    star: 'M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.75.75 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z',
    commit: 'M11.93 8.5a4.002 4.002 0 0 1-7.86 0H.75a.75.75 0 0 1 0-1.5h3.32a4.002 4.002 0 0 1 7.86 0h3.32a.75.75 0 0 1 0 1.5Zm-1.43-.75a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z',
    pr: 'M1.5 3.25a2.25 2.25 0 1 1 3 2.122v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.25 2.25 0 0 1 1.5 3.25Zm5.677-.177L9.573.677A.25.25 0 0 1 10 .854V2.5h1A2.5 2.5 0 0 1 13.5 5v5.628a2.251 2.251 0 1 1-1.5 0V5a1 1 0 0 0-1-1h-1v1.646a.25.25 0 0 1-.427.177L7.177 3.427a.25.25 0 0 1 0-.354Z',
    issue: 'M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM1.5 8a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Z',
    repo: 'M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8Z',
    download: 'M2.75 14A1.75 1.75 0 0 1 1 12.25v-2.5a.75.75 0 0 1 1.5 0v2.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25v-2.5a.75.75 0 0 1 1.5 0v2.5A1.75 1.75 0 0 1 13.25 14ZM7.25 7.689V2a.75.75 0 0 1 1.5 0v5.689l1.97-1.969a.749.749 0 1 1 1.06 1.06l-3.25 3.25a.749.749 0 0 1-1.06 0L4.22 6.78a.749.749 0 1 1 1.06-1.06l1.97 1.969Z',
    people: 'M2 5.5a3.5 3.5 0 1 1 5.898 2.549 5.508 5.508 0 0 1 3.034 4.084.75.75 0 1 1-1.482.235 4 4 0 0 0-7.9 0 .75.75 0 0 1-1.482-.236A5.507 5.507 0 0 1 3.102 8.05 3.493 3.493 0 0 1 2 5.5ZM11 4a3.001 3.001 0 0 1 2.22 5.018 5.01 5.01 0 0 1 2.56 3.012.749.749 0 0 1-.885.954.752.752 0 0 1-.549-.514 3.507 3.507 0 0 0-2.522-2.372.75.75 0 0 1-.574-.73v-.352a.75.75 0 0 1 .416-.672A1.5 1.5 0 0 0 11 5.5.75.75 0 0 1 11 4Zm-5.5-.5a2 2 0 1 0-.001 3.999A2 2 0 0 0 5.5 3.5Z',
};

function frame(t, w, h, title, body) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>
.t{font:600 18px 'Segoe UI',Ubuntu,Sans-Serif;fill:${t.title}}
.l{font:400 14px 'Segoe UI',Ubuntu,Sans-Serif;fill:${t.text}}
.v{font:700 14px 'Segoe UI',Ubuntu,Sans-Serif;fill:${t.text}}
.m{font:400 12px 'Segoe UI',Ubuntu,Sans-Serif;fill:${t.muted}}
.in{opacity:0;animation:in .5s ease-out forwards}
@keyframes in{to{opacity:1}}
@media (prefers-reduced-motion:reduce){.in{animation:none;opacity:1}}
</style>
<rect x="0.5" y="0.5" rx="10" width="${w - 1}" height="${h - 1}" fill="${t.bg}" stroke="${t.border}"/>
<text x="25" y="35" class="t">${esc(title)}</text>
${body}
</svg>
`;
}

function statsCard(t, d) {
    const stars = d.repos.reduce((a, r) => a + r.stargazerCount, 0);
    const cc = d.u.contributionsCollection;
    const rows = [
        ['star', 'Stars earned', stars],
        ['commit', 'Commits, last year', cc.totalCommitContributions + cc.restrictedContributionsCount],
        ['pr', 'Pull requests', d.u.pullRequests.totalCount],
        ['issue', 'Issues', d.u.issues.totalCount],
        ['repo', 'Public repos', d.repos.length],
        ...(d.downloads != null ? [['download', 'Release downloads', d.downloads]] : []),
    ];
    const h = 70 + rows.length * 25 + 15;
    const body = rows.map(([icon, label, value], i) => {
        const y = 65 + i * 25;
        return `<g class="in" style="animation-delay:${150 + i * 120}ms" transform="translate(25 ${y})">
<path transform="translate(0 -12.5)" fill="${t.icon}" d="${ICONS[icon]}"/>
<text x="25" y="0" class="l">${esc(label)}:</text>
<text x="200" y="0" class="v">${num(value)}</text>
</g>`;
    }).join('\n');
    // ring: contributions in the last year
    const total = cc.contributionCalendar.totalContributions;
    const R = 40, C = 2 * Math.PI * R, cx = 385, cy = h / 2 + 12;
    const ring = `<g transform="translate(${cx} ${cy})">
<circle r="${R}" fill="none" stroke="${t.track}" stroke-width="6"/>
<circle r="${R}" fill="none" stroke="${t.icon}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}" transform="rotate(-90)">
<animate attributeName="stroke-dashoffset" from="${C.toFixed(1)}" to="0" dur="1.2s" fill="freeze" calcMode="spline" keySplines="0.3 0 0.2 1" keyTimes="0;1"/>
</circle>
<text y="6" text-anchor="middle" class="v" style="font-size:20px">${num(total)}</text>
<text y="${R + 22}" text-anchor="middle" class="m">contributions, 1y</text>
</g>`;
    return frame(t, 495, h, 'GitHub stats', body + '\n' + ring);
}

function langsCard(t, d, count = 8) {
    const by = new Map();
    for (const r of d.repos) for (const e of r.languages.edges) {
        const cur = by.get(e.node.name) || { size: 0, color: e.node.color || '#858585' };
        cur.size += e.size;
        by.set(e.node.name, cur);
    }
    const top = [...by.entries()].sort((a, b) => b[1].size - a[1].size).slice(0, count);
    const sum = top.reduce((a, [, v]) => a + v.size, 0);
    const W = 300, X = 25;
    let x = X;
    const bar = top.map(([, v]) => {
        const w = (v.size / sum) * W;
        const s = `<rect x="${x.toFixed(2)}" y="50" width="${Math.max(w, 0.5).toFixed(2)}" height="8" fill="${v.color}"/>`;
        x += w;
        return s;
    }).join('');
    const rows = Math.ceil(top.length / 2);
    const items = top.map(([name, v], i) => {
        const col = i < rows ? 0 : 1, row = i % rows;
        return `<g class="in" style="animation-delay:${200 + i * 90}ms" transform="translate(${X + col * 165} ${80 + row * 25})">
<circle cx="5" cy="-4" r="5" fill="${v.color}"/>
<text x="16" y="0" class="l" style="font-size:12px">${esc(name)} ${(100 * v.size / sum).toFixed(2)}%</text>
</g>`;
    }).join('\n');
    const h = 80 + rows * 25 + 10;
    return frame(t, 350, h, 'Most used languages', `<clipPath id="bar"><rect x="${X}" y="50" width="${W}" height="8" rx="4"/></clipPath>
<g clip-path="url(#bar)">${bar}</g>
${items}`);
}

function activityCard(t, d, days = 31) {
    const all = d.u.contributionsCollection.contributionCalendar.weeks.flatMap(w => w.contributionDays);
    const pts = all.slice(-days);
    const W = 840, H = 300, L = 60, R = 25, T = 60, B = 50;
    const max = Math.max(4, ...pts.map(p => p.contributionCount));
    const step = Math.pow(10, Math.floor(Math.log10(max))) / (max / Math.pow(10, Math.floor(Math.log10(max))) < 2.5 ? 2 : 1);
    const top = Math.ceil(max / step) * step;
    const xs = i => L + (i / (pts.length - 1)) * (W - L - R);
    const ys = v => T + (1 - v / top) * (H - T - B);
    const line = pts.map((p, i) => `${xs(i).toFixed(1)},${ys(p.contributionCount).toFixed(1)}`).join(' ');
    const area = `${L},${ys(0)} ${line} ${xs(pts.length - 1).toFixed(1)},${ys(0)}`;
    const grid = [];
    for (let v = 0; v <= top; v += step) grid.push(`<line x1="${L}" x2="${W - R}" y1="${ys(v).toFixed(1)}" y2="${ys(v).toFixed(1)}" stroke="${t.track}"/><text x="${L - 10}" y="${(ys(v) + 4).toFixed(1)}" text-anchor="end" class="m">${v}</text>`);
    const labels = pts.map((p, i) => i % 5 === 0 || i === pts.length - 1
        ? `<text x="${xs(i).toFixed(1)}" y="${H - B + 20}" text-anchor="middle" class="m">${p.date.slice(5).replace('-', '/')}</text>` : '').join('');
    const dots = pts.map((p, i) => `<circle cx="${xs(i).toFixed(1)}" cy="${ys(p.contributionCount).toFixed(1)}" r="3" fill="${t.bg}" stroke="${t.icon}" stroke-width="2"><title>${p.date}: ${p.contributionCount}</title></circle>`).join('');
    const total = pts.reduce((a, p) => a + p.contributionCount, 0);
    return frame(t, W, H, `Contributions, last ${days} days`, `<text x="${W - R}" y="35" text-anchor="end" class="m">${num(total)} in ${days} days</text>
${grid.join('\n')}
<defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${t.icon}" stop-opacity="0.35"/><stop offset="1" stop-color="${t.icon}" stop-opacity="0"/></linearGradient>
<clipPath id="reveal"><rect x="0" y="0" width="0" height="${H}"><animate attributeName="width" from="0" to="${W}" dur="1.4s" fill="freeze"/></rect></clipPath></defs>
<g clip-path="url(#reveal)">
<polygon points="${area}" fill="url(#fill)"/>
<polyline points="${line}" fill="none" stroke="${t.icon}" stroke-width="2.5" stroke-linejoin="round"/>
${dots}
</g>
${labels}`);
}

const data = await collect();
mkdirSync(outDir, { recursive: true });
for (const [name, t] of Object.entries(THEMES)) {
    const sfx = name === 'dark' ? '-dark' : '';
    writeFileSync(join(outDir, `stats${sfx}.svg`), statsCard(t, data));
    writeFileSync(join(outDir, `top-langs${sfx}.svg`), langsCard(t, data));
    writeFileSync(join(outDir, `activity${sfx}.svg`), activityCard(t, data));
}
console.log(`cards for ${user}: ${data.repos.length} repos, downloads ${data.downloads ?? 'n/a'}`);
