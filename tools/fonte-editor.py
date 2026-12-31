"""Gera assets/fonts/editor-pine.woff2: a fonte do editor Pine (Cascadia Mono, OFL) com um espaço reservado antes das cores
predefinidas (color.aqua, color.red…), onde o editor desenha o quadradinho com a prévia da cor.

O editor é um <textarea> transparente sobre o código colorido: as duas camadas precisam ter a mesma largura em cada letra. Com o
espaço dentro da própria fonte (o "c" fica mais largo só nesses nomes), as duas camadas e o cursor continuam alinhados.

  pip install fonttools brotli
  npm pack @fontsource/cascadia-mono   (e extraia)
  python3 tools/fonte-editor.py package/files/cascadia-mono-latin-400-normal.woff2
"""
import copy, os, sys
from fontTools.ttLib import TTFont
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString

CORES = 'aqua black blue fuchsia gray green lime maroon navy olive orange purple red silver teal white yellow'.split()
f = TTFont(sys.argv[1])
cmap = f.getBestCmap()
for t in ('GSUB', 'GPOS', 'GDEF'):   # sem as ligaduras da fonte original
    if t in f: del f[t]
g = lambda ch: cmap[ord(ch)]
adv = f['hmtx'][g('c')][0]
gap = round(adv * 1.5)
f['glyf']  # carrega antes de criar a letra nova
wide = 'c.cor'
order = f.getGlyphOrder() + [wide]
glyph = copy.deepcopy(f['glyf'][g('c')])
if glyph.isComposite():
    for c in glyph.components: c.x += gap
else:
    glyph.coordinates.translate((gap, 0))
f.setGlyphOrder(order)
f['glyf'].glyphs[wide] = glyph
f['glyf'].glyphOrder = order
glyph.recalcBounds(f['glyf'])
f['hmtx'][wide] = (adv + gap, glyph.xMin)
f['maxp'].numGlyphs = len(order)
word = ' '.join(g(chr(c)) for c in range(128) if chr(c).isalnum() or chr(c) == '_')
olor = ' '.join(g(c) for c in 'olor.')
c, dot = g('c'), g('.')
r = ['@W = [%s];' % word, '@A = [%s %s];' % (word, dot), 'feature calt {', '  lookup COR {']
r.append("    ignore sub @A %s' %s;" % (c, olor))
for n in CORES:
    s = ' '.join(g(x) for x in n)
    r.append("    ignore sub %s' %s %s @W;" % (c, olor, s))
for n in CORES:
    s = ' '.join(g(x) for x in n)
    r.append("    sub %s' %s %s by %s;" % (c, olor, s, wide))
r += ['  } COR;', '} calt;']
addOpenTypeFeaturesFromString(f, '\n'.join(r))
# nome próprio: a licença OFL reserva "Cascadia Code" para a original
for n in f['name'].names:
    if n.nameID in (1, 3, 4, 6, 16): n.string = 'TMEditorPine' if n.nameID == 6 else 'TM Editor Pine'
f.flavor = 'woff2'
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'fonts', 'editor-pine.woff2')
f.save(out)
print(os.path.getsize(out), 'bytes, espaço de', gap, 'em', adv)
