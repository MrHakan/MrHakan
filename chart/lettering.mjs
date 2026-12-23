// Lettering as outlines. The faces are in chart/type/faces.json; every glyph an
// SVG uses goes once into its <defs> and is placed with <use>.
import { readFileSync } from 'node:fs';

const FACES = JSON.parse(readFileSync(new URL('type/faces.json', import.meta.url), 'utf8'));

export function width(text, { face, size, track = 0 }) {
    return layout(text, face, track).width * size / 1000;
}

function layout(text, face, track) {
    const { glyphs, kern } = FACES[face];
    const chars = [...text], at = [];
    let x = 0;
    chars.forEach((c, i) => {
        const g = glyphs[c];
        if (!g) throw new Error(`"${c}" in "${text}" is not in chart/type/faces.json: add it to extract.py`);
        at.push([c, x]);
        x += g[0] + (i < chars.length - 1 ? (kern[c + chars[i + 1]] || 0) + track : 0);
    });
    return { at, width: x };
}

export class Lettering {
    #used = new Map();

    #id(face, char) {
        const k = face + char;
        if (!this.#used.has(k)) this.#used.set(k, { id: 'g' + this.#used.size.toString(36), d: FACES[face].glyphs[char][1] });
        return this.#used.get(k).id;
    }

    // One line of text. anchor: 0 left, .5 centred, 1 right.
    line(text, { face, size, x, y, anchor = 0, track = 0, attrs = '' }) {
        const l = layout(text, face, track), k = size / 1000;
        const uses = l.at.filter(([c]) => c !== ' ').map(([c, at]) => `<use href="#${this.#id(face, c)}"${at ? ` x="${Math.round(at)}"` : ''}/>`).join('');
        return `<g transform="translate(${(x - l.width * k * anchor).toFixed(1)} ${y.toFixed(1)})scale(${+k.toFixed(5)})"${attrs}>${uses}</g>`;
    }

    // Many short centred numbers of one size, in a single scaled group.
    numbers(list, { face, size, attrs = '' }) {
        const k = size / 1000;
        const uses = list.map(({ text, x, y }) => {
            const l = layout(text, face, 0);
            return l.at.map(([c, at]) => `<use href="#${this.#id(face, c)}" x="${Math.round(x / k - l.width / 2 + at)}" y="${Math.round(y / k + 350)}"/>`).join('');
        }).join('');
        return `<g transform="scale(${+k.toFixed(5)})"${attrs}>${uses}</g>`;
    }

    defs() {
        return [...this.#used.values()].map(({ id, d }) => `<path id="${id}" d="${d}"/>`).join('');
    }
}

// Breaks text into as few lines as fit in max, then evens them out.
export function wrap(text, max, style) {
    const words = text.split(' ');
    const fill = limit => {
        const lines = [];
        for (const word of words) {
            const longer = lines.length ? lines.at(-1) + ' ' + word : word;
            if (lines.length && width(longer, style) <= limit) lines[lines.length - 1] = longer; else lines.push(word);
        }
        return lines;
    };
    const lines = fill(max).length;
    let best = fill(max);
    for (let limit = max - 4; limit > max / 2; limit -= 4) {
        const next = fill(limit);
        if (next.length > lines) break;
        best = next;
    }
    return best;
}
