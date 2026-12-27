"""Gera os arquivos do logo do TradingMiu (coruja + linha do gráfico) a partir de um desenho único em traços.

Logo novo pedido pelo Miu em 21/12/2026 (arte original em build/logo-full.png). O desenho está nas coordenadas da arte
1024x1024; os traços que encostam na linha do gráfico são recortados por uma máscara (o vão escuro da arte).
Uso: python3 tools/logo/gen.py   (precisa de rsvg-convert e Pillow) — regrava build/ e os ícones do Android/iOS.
"""
import math, os, subprocess, io
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
BG = '#0B1320'
STOPS = [(0, '#8B54EF'), (.5, '#5A85F2'), (1, '#19C8F8')]
L, R = (422, 453), (601, 453)

def arc(cx, cy, r, a0, a1, sweep):
    p = lambda a: (cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a)))
    (x0, y0), (x1, y1) = p(a0), p(a1)
    span = (a1 - a0) % 360 if sweep else (a0 - a1) % 360
    return f"M{x0:.1f} {y0:.1f}A{r} {r} 0 {1 if span > 180 else 0} {sweep} {x1:.1f} {y1:.1f}"

CHART = "M272 466L373 370L505 491L518 491L646 372L671 388L772 287"
ARROW = "M737 287L772 287L776 323"
EARS = "M343 398C320 350 310 298 330 249L511.5 419L693 249C710 290 708 332 685 370"
HEAD = ("M322 424L319 459C306 500 312 562 380 590C395 596 410 597 423 605C451 625 481 638 511.5 638C542 638 572 625 600 605"
        "C613 597 628 596 643 590C711 562 721 500 699 404L689 364")
PUPILS = ["M405 452.5a17.5 17.5 0 1 0 35 0a17.5 17.5 0 1 0 -35 0", "M584 452.5a17.5 17.5 0 1 0 35 0a17.5 17.5 0 1 0 -35 0"]
CROWN = "M402 316C440 296 480 292 511.5 292C543 292 583 296 621 316"
BEAK = "M511.5 495L483 531L511.5 570L540 531Z"
RINGS = [arc(*L, 55, -112, 18, 0), arc(*R, 55, 180 + 112, 180 - 18, 1)]

def mark(sid='', sw=19, gap=8, color=None, cls=False):
    """Só o desenho (grupo SVG + defs). sid: sufixo dos ids (várias cópias na mesma página)."""
    g, k = 'tmg' + sid, 'tmk' + sid
    stroke = color or f'url(#{g})'
    c = (lambda n: f' class="{n}"') if cls else (lambda n: '')
    pl = ' pathLength="1"' if cls else ''
    stops = ''.join(f'<stop offset="{o}" stop-color="{s}"/>' for o, s in STOPS)
    defs = (f'<defs>' + ('' if color else f'<linearGradient id="{g}" gradientUnits="userSpaceOnUse" x1="263" y1="0" x2="784" y2="0">{stops}</linearGradient>') +
            f'<mask id="{k}" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="#fff"/>'
            f'<path d="{CHART}" fill="none" stroke="#000" stroke-width="{sw + 2 * gap}" stroke-linecap="round" stroke-linejoin="round"/></mask></defs>')
    body = (f'<g fill="none" stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round">'
            f'<g mask="url(#{k})"><path{c("tm-ears")} d="{EARS}"/><path d="{HEAD}"/></g>'
            f'<g{c("tm-eyes")} stroke-width="{round(sw * 16 / 19, 1)}">' + ''.join(f'<path d="{d}"/>' for d in PUPILS) + '</g>'
            f'<path d="{CROWN}"/><path d="{BEAK}"/>' + ''.join(f'<path d="{d}"/>' for d in RINGS) +
            f'<path{c("tm-chart")}{pl} d="{CHART}"/><path{c("tm-arrow")}{pl} d="{ARROW}"/></g>')
    return defs + body

def logo_svg(view='243.5 160 560 560', size=None, **kw):
    wh = f' width="{size}" height="{size}"' if size else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg"{wh} viewBox="{view}">{mark(**kw)}</svg>'

def icon_svg(size=512, rx=0.225, full=False, sw=19, pad=0.8):
    """Ícone do app: fundo escuro (quadrado arredondado, ou cheio para o iOS) com a coruja no centro."""
    side = 521 / pad
    x0, y0 = 523.5 - side / 2, 440 - side / 2
    bg = (f'<rect x="{x0}" y="{y0}" width="{side}" height="{side}" fill="{BG}"/>' if full else
          f'<rect x="{x0}" y="{y0}" width="{side}" height="{side}" rx="{side * rx:.1f}" fill="{BG}"/>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="{x0:.1f} {y0:.1f} {side:.1f} {side:.1f}">'
            f'<title>TradingMiu</title>{bg}{mark(sw=sw)}</svg>')

def adaptive_svg(mono=False, sw=23, r=33):
    """Camada da frente do ícone adaptativo do Android (108 dp, sem fundo): o launcher recorta e mostra os 72 dp do meio.
    A coruja inteira cabe no círculo de raio `r` dp, dentro da área segura (33 dp) que nenhum formato corta."""
    cx, cy, rad = 523.5, 428, 294 + sw / 2   # menor círculo em volta do desenho
    side = 108 * rad / r
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{cx - side / 2:.1f} {cy - side / 2:.1f} {side:.1f} {side:.1f}">'
            f'{mark(sw=sw, color="#fff" if mono else None)}</svg>')

def png(svg, size):
    r = subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size)], input=svg.encode(), capture_output=True, check=True)
    return Image.open(io.BytesIO(r.stdout)).convert('RGBA')

def sw_for(px):   # traço mais grosso nos tamanhos pequenos, para a coruja não sumir
    return 27 if px <= 24 else 24 if px <= 48 else 21 if px <= 96 else 19

if __name__ == '__main__':
    B = os.path.join(ROOT, 'build')
    open(os.path.join(B, 'logo.svg'), 'w').write(logo_svg(view='250 222 548 436') + '\n')
    open(os.path.join(B, 'icon.svg'), 'w').write(icon_svg() + '\n')
    png(icon_svg(sw=19), 512).save(os.path.join(B, 'icon.png'), optimize=True)
    sizes = [16, 24, 32, 48, 64, 128, 256]
    ims = [png(icon_svg(sw=sw_for(s), pad=0.9 if s <= 32 else 0.8), s) for s in sizes]
    ims[-1].save(os.path.join(B, 'icon.ico'), sizes=[(s, s) for s in sizes], append_images=ims[:-1])
    for d, s in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
        png(icon_svg(sw=sw_for(s), pad=0.78), s).save(os.path.join(ROOT, f'android/app/src/main/res/mipmap-{d}/ic_launcher.png'), optimize=True)
        # Android 8+: frente do ícone adaptativo e versão de uma cor (ícones temáticos do Android 13+)
        for n, mono in [('foreground', False), ('monochrome', True)]:
            png(adaptive_svg(mono), s * 108 // 48).save(os.path.join(ROOT, f'android/app/src/main/res/mipmap-{d}/ic_launcher_{n}.png'), optimize=True)
    png(icon_svg(full=True, sw=19, pad=0.74), 1024).convert('RGB').save(os.path.join(ROOT, 'ios/TradingMiu/Assets.xcassets/AppIcon.appiconset/icon-1024.png'), optimize=True)
    # trechos para colar no HTML (titlebar), traço mais grosso para 22–28 px
    open(os.path.join(os.path.dirname(__file__), 'inline.svg'), 'w').write(logo_svg(view='253.5 173.5 540 540', sid='B', sw=26, gap=9, cls=True) + '\n')
    print('ok')
