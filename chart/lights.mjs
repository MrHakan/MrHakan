// The lights: which repositories have one, and what each shows.
//
// The characteristic is written the way a chart writes it, and every part of it
// is something true about the repository:
//
//   Fl G 3s 2m 127M
//   |  | |  |  downloads of its releases
//   |  | |  stars
//   |  | flashes every 3 s: pushed this week; 5 s: this month; 10 s: this quarter
//   |  green: opens in your browser
//   flashing; F, fixed, once it has been left alone for longer
import { readFileSync } from 'node:fs';

const DAY = 86400000;
export const list = JSON.parse(readFileSync(new URL('lights.json', import.meta.url), 'utf8')).sections;

export function character(repo, surveyed) {
    const idle = (Date.parse(surveyed) - Date.parse(repo.pushed)) / DAY;
    const period = idle < 7 ? 3 : idle < 31 ? 5 : idle < 92 ? 10 : 0;
    const live = /^https:\/\/mrhakan\.github\.io\//.test(repo.homepage);
    const text = [
        period ? 'Fl' : 'F',
        live && 'G',
        period && `${period}s`,
        repo.stars && `${repo.stars}m`,
        repo.downloads && `${repo.downloads}M`,
    ].filter(Boolean).join(' ');
    return { period, live, text };
}

// Every light in lights.json joined to its repository in the survey. A light
// whose repository has gone (renamed, made private) is reported and left out.
export function lights(survey) {
    const byName = new Map(survey.repos.map(r => [r.name.toLowerCase(), r]));
    return list.map(section => ({
        ...section,
        lights: section.lights.flatMap(l => {
            const repo = byName.get(l.repo.toLowerCase());
            if (!repo) { console.warn(`light out: no public repository called ${l.repo}`); return []; }
            return [{ ...repo, ...l, ...character(repo, survey.surveyed) }];
        }),
    }));
}
