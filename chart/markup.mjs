// A picture that suits both the reader's theme and their screen.
//
// Asking for both in one media query does not hold on GitHub. For a reader who
// has fixed their theme it rewrites every <source> that names that theme to
// match always, so the first one wins whatever the screen: a desktop got the
// phone's chart. So the theme goes in media, where GitHub looks for it, and the
// screen goes in srcset with sizes, which it leaves alone.
//
// The widths in srcset are not the pictures' real ones. They are set so far
// apart that each size can only mean one file, on any density of display.
// files(display) lists one file per layout, in the order of layouts; the last
// layout is the one for every screen the others do not claim.
export function themed(alt, files, width, layouts) {
    const names = Object.keys(layouts), claim = ['1w', '1000w', '1000000w'].slice(-names.length), ask = { '1w': '0.01px', '1000w': '100px', '1000000w': '100000px' };
    const set = display => `srcset="${files(display).map((f, i) => `${f} ${claim[i]}`).join(', ')}" sizes="${names.slice(0, -1).flatMap((n, i) => layouts[n].media.split(', ').map(m => `${m} ${ask[claim[i]]}`)).concat(ask[claim.at(-1)]).join(', ')}"`;
    return `<picture><source media="(prefers-color-scheme: dark)" ${set('night')}><img align="top" ${set('paper')} src="${files('paper').at(-1)}" width="${width}" alt="${alt}"></picture>`;
}
