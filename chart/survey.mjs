// Takes the survey: asks GitHub for the last year of contributions and every
// public repository, and writes what the chart needs to chart/survey.json.
//
//   GITHUB_TOKEN=... node chart/survey.mjs [user]
//
// chart/draw.mjs works from that file alone, so the chart can be redrawn
// offline and the same survey always gives the same chart.
import { writeFileSync } from 'node:fs';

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

const days = head.contributionsCollection.contributionCalendar.weeks
    .flatMap(w => w.contributionDays)
    .map(d => [d.date, d.contributionCount]);

// One line per day and per repository, so a weekly correction reads as a diff.
const lines = list => list.map(x => '    ' + JSON.stringify(x)).join(',\n');
writeFileSync(new URL('survey.json', import.meta.url), `{
  "user": ${JSON.stringify(user)},
  "surveyed": "${days.at(-1)[0]}",
  "days": [
${lines(days)}
  ],
  "repos": [
${lines(repos)}
  ]
}
`);
console.log(`surveyed ${days.length} days and ${repos.length} repositories of ${user}, up to ${days.at(-1)[0]}`);
