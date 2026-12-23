// The two ways a chart is read.
export const DISPLAYS = {
    // Admiralty paper: buff land, green that dries, blue shoals, white deeps, magenta notes.
    paper: {
        land: '#f3e1ab', dry: '#c6d5a3', tints: ['#a6d3ec', '#c8e4f3', '#e6f2f9', '#ffffff'],
        coast: '#2b2a26', contour: '#86a9bd', safety: '#3f6d88', shoal: '#1d1f21', deep: '#5b6a75',
        ink: '#1b1b1a', soft: '#55585a', note: '#a62c84', halo: '#ffffff', track: '#4c4f54',
        flare: () => '#c13a99', plate: '#ffffff',
        red: '#d23b2e', green: '#2c9a58', yellow: '#dca414', blue: '#2b6ea3',
    },
    // S-52 at night: the same sea with the lamps out, so the bridge keeps its eyes.
    night: {
        land: '#38321f', dry: '#2b4537', tints: ['#184062', '#132d46', '#0f1e2f', '#0d1117'],
        coast: '#8d835f', contour: '#37546b', safety: '#7f97a8', shoal: '#d5dde3', deep: '#8797a3',
        ink: '#e3e8ec', soft: '#a3adb5', note: '#cf6db5', halo: '#0d1117', track: '#e8693c',
        flare: l => (l.live ? '#3ddc84' : '#ffd54a'), plate: '#0d1117',
        red: '#ff6f61', green: '#3ddc84', yellow: '#ffd54a', blue: '#5cb0f0',
    },
};
