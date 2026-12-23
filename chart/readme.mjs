// Keeps the numbers in README.md true: rewrites whatever stands between
//   <!-- chart:NAME --> and <!-- /chart:NAME -->
// from the survey and lights.json, and leaves every other word alone.
import { readFileSync, writeFileSync } from 'node:fs';
import { lights } from './lights.mjs';
import { themed } from './markup.mjs';
import { shipMarkup } from './ship.mjs';
import { long } from './draw.mjs';

const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
const count = n => n.toLocaleString('en-US');
const and = list => list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0];

const source = (survey, l) => `https://github.com/${survey.user}/${l.repo}`;
const escape = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// A card opens the thing itself when it runs in a browser, else its repository.
function card(survey, l) {
    const file = `chart/plans/${l.repo.toLowerCase()}`;
    return `<a href="${l.live ? l.homepage : source(survey, l)}"><picture><source media="(prefers-color-scheme: dark)" srcset="${file}-night.svg"><img width="404" src="${file}-paper.svg" alt="${escape(`${l.name}: ${l.plan}`)}"></picture></a>`;
}

function line(survey, l) {
    const name = `[**${l.name}**](${l.live ? l.homepage : source(survey, l)})`;
    // No-break spaces keep a characteristic on one line.
    return `- ${name} \`${l.text.replace(/ /g, '\u00a0')}\`${l.live ? ` · [source](${source(survey, l)})` : ''}<br>${l.remark}`;
}

function sections(survey) {
    return lights(survey).filter(s => s.lights.length).map(({ title, lights: list }) => {
        const cards = list.filter(l => l.plan), rest = list.filter(l => !l.plan), live = cards.filter(l => l.live);
        return [
            `### ${title}`,
            cards.length && `<p align="center">\n${cards.map(l => card(survey, l)).join('\n')}\n</p>`,
            live.length && `<p align="center"><sub>Source: ${live.map(l => `<a href="${source(survey, l)}">${escape(l.name)}</a>`).join(' · ')}</sub></p>`,
            rest.length && rest.map(l => line(survey, l)).join('\n'),
        ].filter(Boolean).join('\n\n');
    }).join('\n\n');
}

function tally(survey) {
    const { repos } = survey, sizes = {};
    // Markup and styles are not what the projects are written in.
    for (const r of repos) for (const [name, size] of Object.entries(r.languages)) if (!/^(HTML|CSS|GLSL|Batchfile|Makefile)$/.test(name)) sizes[name] = (sizes[name] || 0) + size;
    const top = Object.entries(sizes).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name]) => name);
    return `Corrected to ${long(survey.surveyed)}: ${count(repos.length)} public repositories, ${count(sum(repos, r => r.stars))} stars and ${count(sum(repos, r => r.downloads))} release downloads, written mostly in ${and(top)}.`;
}

// Upright on phones, and beside the profile's side column on a small tablet.
const CHART = {
    tall: { media: '(max-width: 599.98px), (min-width: 768px) and (max-width: 849.98px)' },
    wide: { media: '(min-width: 600px) and (max-width: 767.98px), (min-width: 850px)' },
};
const hero = () => `<a href="https://mrhakan.github.io/">${themed("MrHakan's last year on GitHub drawn as a nautical chart. Every sounding is one day's contributions, quiet spells are land, and projects are lights on the day each one began.", (display, format) => `chart/${display}-${format}.svg`, '100%', CHART)}</a>`;

export function render(text, survey) {
    const parts = { hero: hero(), lights: `\n${sections(survey)}\n`, tally: tally(survey), ship: shipMarkup(survey) };
    for (const [name, body] of Object.entries(parts)) {
        const open = `<!-- chart:${name} -->`, close = `<!-- /chart:${name} -->`;
        const a = text.indexOf(open), b = text.indexOf(close);
        if (a < 0 || b < a) throw new Error(`README.md has lost its ${open} ... ${close} marks`);
        text = `${text.slice(0, a + open.length)}\n${body}\n${text.slice(b)}`;
    }
    return text;
}

export function updateReadme(survey, file) {
    const old = readFileSync(file, 'utf8'), text = render(old, survey);
    if (text !== old) writeFileSync(file, text);
    console.log(text === old ? 'README.md already up to date' : 'README.md brought up to date');
}
