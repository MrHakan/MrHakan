// A picture that suits both the reader's theme and their screen.
//
// Asking for both in one media query does not hold on GitHub. For a reader who
// has fixed their theme it rewrites every <source> that names that theme to
// match always, so the first one wins whatever the screen: desktops got the
// phone's chart. It also drops all but the first file of a srcset, and sizes.
//
// So there is a picture for every layout, one after the other. Each first asks
// about the screen, and takes no width at all on a screen that is another
// layout's. Only then does it ask about the theme.
export const NOTHING = 'chart/ship/_sky.svg';

// file(display, layout) names a file; layouts maps each name to its media.
export function themed(alt, file, width, layouts) {
    const names = Object.keys(layouts);
    return names.map((name, i) => {
        const elsewhere = names.filter(n => n !== name).map(n => layouts[n].media).join(', ');
        // The link takes its name from all of them, so one description will do.
        return `<picture><source media="${elsewhere}" srcset="${NOTHING}" width="0"><source media="(prefers-color-scheme: dark)" srcset="${file('night', name)}" width="${width}"><img align="top" src="${file('paper', name)}" width="${width}" alt="${i === names.length - 1 ? alt : ''}"></picture>`;
    }).join('');
}
