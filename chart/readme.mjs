// Keeps the numbers in README.md true: rewrites whatever stands between
//   <!-- chart:NAME --> and <!-- /chart:NAME -->
// from the survey and lights.json, and leaves every other word alone.
import { readFileSync, writeFileSync } from 'node:fs';
import { lights } from './lights.mjs';
import { long } from './draw.mjs';

const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
const count = n => n.toLocaleString('en-US');
const and = list => list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0];

function lightTables(survey) {
    return lights(survey).filter(s => s.lights.length).map(({ title, lights: list }) => [
        `### ${title}`, '',
        '| Light | What it is |', '| :-- | :-- |',
        ...list.map(l => {
            const source = `https://github.com/${survey.user}/${l.repo}`;
            const name = l.live ? `[**${l.name}**](${l.homepage})` : `[**${l.name}**](${source})`;
            return `| ${name.replace(/ (?=[^\]]*\*\*\])/g, '&nbsp;')}<br>\`${l.text.replace(/ /g, '\u00a0')}\` | ${l.remark}${l.live ? ` [Source](${source})` : ''} |`;
        }),
    ].join('\n')).join('\n\n');
}

function tally(survey) {
    const { repos } = survey, sizes = {};
    // Markup and styles are not what the projects are written in.
    for (const r of repos) for (const [name, size] of Object.entries(r.languages)) if (!/^(HTML|CSS|GLSL|Batchfile|Makefile)$/.test(name)) sizes[name] = (sizes[name] || 0) + size;
    const top = Object.entries(sizes).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name]) => name);
    return `Corrected to ${long(survey.surveyed)}: ${count(repos.length)} public repositories, ${count(sum(repos, r => r.stars))} stars and ${count(sum(repos, r => r.downloads))} release downloads, written mostly in ${and(top)}.`;
}

export function render(text, survey) {
    const parts = { lights: `\n${lightTables(survey)}\n`, tally: tally(survey) };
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
