// Takes the survey: asks GitHub for the last year of contributions and every
// public repository, and writes what the chart needs to chart/survey.json.
//
//   GITHUB_TOKEN=... node chart/survey.mjs [user]
//
// chart/draw.mjs works from that file alone, so the chart can be redrawn
// offline and the same survey always gives the same chart.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const user = process.argv[2] || 'MrHakan';
const token = process.env.GITHUB_TOKEN;
if (!token) {
    console.error('GITHUB_TOKEN is required');
    process.exit(1);
}

async function gql(query, variables) {
    const res = await fetch('https://api.github.com/graphql', {
        method: 'POST',
        headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-chart' },
        body: JSON.stringify({ query, variables }),
        signal: AbortSignal.timeout(30000),
    });
    const body = await res.json();
    if (!res.ok || body.errors) throw new Error(JSON.stringify(body.errors || body).slice(0, 600));
    return body.data;
}

const { user: head } = await gql(`query($login: String!) {
    user(login: $login) {
        followers { totalCount }
        contributionsCollection {
            contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
        }
    }
}`, { login: user });

const repos = [];
for (let after = null, more = true; more;) {
    const { user: u } = await gql(`query($login: String!, $after: String) {
        user(login: $login) {
            repositories(ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, first: 25, after: $after, orderBy: { field: CREATED_AT, direction: ASC }) {
                pageInfo { hasNextPage endCursor }
                nodes {
                    name description homepageUrl createdAt pushedAt isArchived stargazerCount
                    languages(first: 12, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } }
                    releases(first: 100, orderBy: { field: CREATED_AT, direction: DESC }) {
                        totalCount
                        nodes { tagName publishedAt releaseAssets(first: 20) { nodes { downloadCount } } }
                    }
                }
            }
        }
    }`, { login: user, after });
    for (const r of u.repositories.nodes) {
        repos.push({
            name: r.name,
            description: r.description || '',
            homepage: r.homepageUrl || '',
            created: r.createdAt.slice(0, 10),
            pushed: r.pushedAt ? r.pushedAt.slice(0, 10) : r.createdAt.slice(0, 10),
            archived: r.isArchived,
            stars: r.stargazerCount,
            releases: r.releases.totalCount,
            downloads: r.releases.nodes.flatMap(n => n.releaseAssets.nodes).reduce((a, n) => a + n.downloadCount, 0),
            languages: Object.fromEntries(r.languages.edges.map(e => [e.node.name, e.size])),
        });
    }
    more = u.repositories.pageInfo.hasNextPage;
    after = u.repositories.pageInfo.endCursor;
}

// Today is not over, so the survey stops at yesterday.
const today = new Date().toISOString().slice(0, 10);
const days = head.contributionsCollection.contributionCalendar.weeks
    .flatMap(w => w.contributionDays)
    .filter(d => d.date < today)
    .map(d => [d.date, d.contributionCount]);
if (days.length < 364) throw new Error(`only ${days.length} days came back, the chart needs 364`);
const surveyed = days.at(-1)[0];

// Charts carry the week of every correction made to them. This one goes by ISO
// week, and keeps the last year of them.
function isoWeek(date) {
    const thursday = new Date(Date.parse(date) + (3 - (new Date(date).getUTCDay() + 6) % 7) * 86400000);
    const year = thursday.getUTCFullYear();
    return [year, 1 + Math.floor((thursday - Date.UTC(year, 0, 1)) / 604800000)];
}
const file = new URL('survey.json', import.meta.url);
const last = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const corrections = last.corrections || [];
const week = isoWeek(today);
if (String(corrections.at(-1)) !== String(week)) corrections.push(week);

// Profile views are counted by komarev.com, which the README calls once a visit.
// If it is down, last week's count stands.
async function views() {
    for (let tries = 0; tries < 3; tries++) {
        try {
            const res = await fetch(`https://komarev.com/ghpvc/?username=${user}&style=flat`, { signal: AbortSignal.timeout(12000) });
            const found = [...(await res.text()).matchAll(/>\s*([\d,]+)\s*<\/text>/g)].at(-1);
            if (res.ok && found) return Number(found[1].replace(/,/g, ''));
            console.warn(`no profile views from komarev.com (HTTP ${res.status})`);
        } catch (e) { console.warn(`no profile views from komarev.com (${e.message})`); }
    }
    return last.profile?.views;
}
const profile = { followers: head.followers.totalCount, views: await views() };

// One line per day and per repository, so a weekly correction reads as a diff.
const lines = list => list.map(x => '    ' + JSON.stringify(x)).join(',\n');
writeFileSync(file, `{
  "user": ${JSON.stringify(user)},
  "surveyed": "${surveyed}",
  "corrections": ${JSON.stringify(corrections.slice(-52))},
  "profile": ${JSON.stringify(profile)},
  "days": [
${lines(days)}
  ],
  "repos": [
${lines(repos)}
  ]
}
`);
console.log(`surveyed ${days.length} days and ${repos.length} repositories of ${user}, up to ${surveyed}`);
