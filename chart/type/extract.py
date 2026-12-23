"""Turns the chart's typefaces into chart/type/faces.json: outlines, advance
widths and kerning for the characters the chart can use.

An SVG in a README cannot load a font, and draw.mjs has to measure text to
place it, so lettering is drawn as outlines. Only needed again to change a
face or add characters:

    pip install fonttools brotli uharfbuzz
    npm pack @fontsource/old-standard-tt @fontsource/barlow-semi-condensed
    python chart/type/extract.py <folder with both packages unpacked>
"""
import io, json, pathlib, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import uharfbuzz as hb

FACES = {
    'roman': 'old-standard-tt-{}-400-normal',
    'italic': 'old-standard-tt-{}-400-italic',
    'sans': 'barlow-semi-condensed-{}-500-normal',
    'slope': 'barlow-semi-condensed-{}-500-italic',
}
CHARS = ''.join(chr(c) for c in range(32, 127)) + 'ÇĞİÖŞÜçğıöşü·–—‘’“”°×…'
root = pathlib.Path(sys.argv[1])
out = {}
for face, pattern in FACES.items():
    glyphs, kern = {}, {}
    for subset in ('latin', 'latin-ext'):
        font = TTFont(next(root.rglob(pattern.format(subset) + '.woff2')))
        font.flavor = None
        raw = io.BytesIO(); font.save(raw)
        shaper = hb.Font(hb.Face(raw.getvalue()))
        k = 1000 / font['head'].unitsPerEm
        cmap, glyphset = font.getBestCmap(), font.getGlyphSet()
        have = [c for c in CHARS if ord(c) in cmap and c not in glyphs]
        for c in have:
            name = cmap[ord(c)]
            pen = SVGPathPen(glyphset, ntos=lambda v: str(round(v)))
            glyphset[name].draw(TransformPen(pen, (k, 0, 0, -k, 0, 0)))
            glyphs[c] = [round(glyphset[name].width * k), pen.getCommands()]
        for a in have:
            for b in have:
                buf = hb.Buffer(); buf.add_str(a + b); buf.guess_segment_properties()
                hb.shape(shaper, buf, {'liga': False})
                pos = buf.glyph_positions
                d = round(pos[0].x_advance * k) - glyphs[a][0]
                if len(pos) == 2 and abs(d) >= 8:
                    kern[a + b] = d
    missing = [c for c in CHARS if c not in glyphs]
    print(face, len(glyphs), 'glyphs', len(kern), 'pairs', 'missing', missing)
    out[face] = {'glyphs': glyphs, 'kern': kern}
lines = []
for face, f in out.items():
    g = ',\n'.join(f'      {json.dumps(c, ensure_ascii=False)}: {json.dumps(v)}' for c, v in f['glyphs'].items())
    lines.append(f'  "{face}": {{\n    "kern": {json.dumps(f["kern"], ensure_ascii=False, separators=(",", ":"))},\n    "glyphs": {{\n{g}\n    }}\n  }}')
path = pathlib.Path(__file__).with_name('faces.json')
path.write_text('{\n' + ',\n'.join(lines) + '\n}\n', encoding='utf-8')
print(path, path.stat().st_size)
