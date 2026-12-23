// node --test chart/chart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { draw } from './draw.mjs';
import { character, lights } from './lights.mjs';
import { drawPlan } from './plans.mjs';
import { render } from './readme.mjs';
import { shipFiles, shipMarkup, stowage } from './ship.mjs';
import { rings, survey as sound, toField, toPath } from './seabed.mjs';

const real = JSON.parse(readFileSync(new URL('survey.json', import.meta.url), 'utf8'));
const withDays = f => ({ ...real, days: real.days.map(([d, v], i) => [d, f(i, v)]) });

function sane(svg) {
    assert.doesNotMatch(svg, /NaN|undefined|Infinity|null/);
    const open = svg.match(/<(g|defs|svg|clipPath|style|title|desc)\b/g).length, shut = svg.match(/<\/(g|defs|svg|clipPath|style|title|desc)>/g).length;
    assert.equal(open, shut, 'every group is closed');
    assert.ok(svg.length < 300_000, `${svg.length} bytes is too heavy for a README`);
    for (const [, id] of svg.matchAll(/href="#(\w+)"/g)) assert.ok(svg.includes(`id="${id}"`), `glyph ${id} is defined`);
}

for (const format of ['wide', 'tall']) for (const display of ['paper', 'night']) {
    test(`${display}-${format} draws this week's survey`, () => {
        const { svg, stats } = draw(real, display, format);
        sane(svg);
        assert.ok(stats.placed >= stats.labels - 3, `no room for ${stats.dropped}`);
        for (const [i, a] of stats.names.entries()) for (const b of stats.names.slice(i + 1)) {
            const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
            assert.ok(x <= 2 || y <= 2, 'names do not cover each other');
        }
    });
}

test('every plan draws, day and night', () => {
    const plans = lights(real).flatMap(s => s.lights).filter(l => l.plan);
    assert.ok(plans.length);
    for (const l of plans) for (const display of ['paper', 'night']) {
        const svg = drawPlan(l, display);
        sane(svg);
        assert.ok(svg.length < 60_000, `${l.repo} is ${svg.length} bytes`);
        assert.equal(svg, drawPlan(l, display));
    }
});

test('the ship is whole: every picture on the page is drawn, every project aboard once', () => {
    const sections = lights(real), files = shipFiles(sections, real), markup = shipMarkup(sections);
    for (const [name, svg] of files) { sane(svg); assert.ok(svg.length < 60_000, `${name} is ${svg.length} bytes`); }
    const used = new Set([...markup.matchAll(/chart\/ship\/([\w.-]+\.svg)/g)].map(m => m[1]));
    assert.deepEqual([...used].sort(), [...files.keys()].sort());
    const aboard = stowage(sections).flat().map(c => c.id), projects = sections.flatMap(s => s.lights).filter(l => l.plan).map(l => l.repo);
    assert.deepEqual([...aboard].sort(), [...projects, 'ageoftroll'].sort());
    for (const c of stowage(sections).flat()) assert.equal(markup.split(`href="${c.href}"`).length, 2, `${c.name} has one link`);
});

test('the pictures of the ship leave no gap', () => {
    const markup = shipMarkup(lights(real));
    assert.doesNotMatch(markup.replace(/<[^>]*>/g, ''), /\s/);
    for (const row of markup.split('<br>')) {
        const widths = [...row.matchAll(/width="([\d.]+)%"/g)].map(m => +m[1]);
        assert.ok(widths.reduce((a, b) => a + b, 0) <= 99.6, 'a row fits on one line');
    }
});

test('she still floats with a card more or fewer', () => {
    for (const drop of [1, 2, 3, 9]) {
        const sections = lights(real).map((s, i) => (i ? s : { ...s, lights: s.lights.slice(drop) }));
        for (const svg of shipFiles(sections, real).values()) sane(svg);
    }
});

test('the same survey gives the same chart', () => {
    assert.equal(draw(real, 'paper', 'wide').svg, draw(real, 'paper', 'wide').svg);
});

const years = {
    'nothing all year': () => 0,
    'one a day': () => 1,
    'no quiet days': i => 5 + i % 40,
    'a single day of work': i => (i === 200 ? 400 : 0),
    'four figures': i => (i * 7919) % 2400,
    'only the last week': (i, v) => (i > 360 ? v : 0),
};
for (const [name, f] of Object.entries(years)) test(`survives ${name}`, () => {
    sane(draw(withDays(f), 'paper', 'wide').svg);
    sane(draw(withDays(f), 'night', 'tall').svg);
});

test('survives an account with no lights', () => {
    sane(draw({ ...real, repos: [] }, 'paper', 'wide').svg);
});

test('a lone peak is one closed contour round it', () => {
    const points = [];
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) points.push({ x: 20 + x * 40, y: 20 + y * 40, v: x === 2 && y === 2 ? 100 : 0 });
    const found = rings(sound(points, { x: 0, y: 0, w: 200, h: 200 }, { w: 40, h: 40 }), toField(5));
    assert.equal(found.length, 1);
    for (const [x, y] of found[0]) assert.ok(Math.hypot(x - 100, y - 100) < 40);
    assert.match(toPath(found), /^M[^MNz]+z$/);
});

test('characteristics say what is true of the repository', () => {
    const repo = { pushed: '2026-12-20', homepage: 'https://mrhakan.github.io/x/', stars: 2, downloads: 0 };
    assert.equal(character(repo, '2026-12-22').text, 'Fl G 3s 2m');
    assert.equal(character({ ...repo, pushed: '2026-12-01' }, '2026-12-22').text, 'Fl G 5s 2m');
    assert.equal(character({ ...repo, pushed: '2026-10-10', homepage: '', downloads: 382 }, '2026-12-22').text, 'Fl 10s 2m 382M');
    assert.equal(character({ ...repo, pushed: '2024-01-01', homepage: '', stars: 0 }, '2026-12-22').text, 'F');
});

test('README is only touched between its marks', () => {
    const text = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    const once = render(text, real);
    assert.equal(render(once, real), once);
    const outside = s => s.replace(/(<!-- chart:(\w+) -->)[\s\S]*?(<!-- \/chart:\2 -->)/g, '$1$3');
    assert.equal(outside(once), outside(text));
    assert.throws(() => render('no marks here', real), /lost its/);
});
