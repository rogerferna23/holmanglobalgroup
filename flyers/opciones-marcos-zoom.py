# -*- coding: utf-8 -*-
"""Opciones de tercio inferior (lower third) para elegir el estilo del marco de Zoom.
Tema masterclass (rojo, blanco y negro). Cada opción sale como PNG transparente y
como prueba sobre una foto, más una hoja comparativa.

    python flyers/opciones-marcos-zoom.py [foto.jpg]
Salida: flyers/zoom-marcos/opciones/
"""
import pathlib
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

PROJ = pathlib.Path("/Users/holmanorjuela/Documents/Claude/Holman Global Group LLC")
OUT = PROJ / "flyers/zoom-marcos/opciones"
FONTS = pathlib.Path.home() / "Library/Fonts"
W, H, S = 1920, 1080, 2

INK = (11, 16, 22)
RED = (122, 30, 44)
WHITE = (255, 255, 255)
GREY = (90, 96, 106)

Q = lambda px: ImageFont.truetype(str(FONTS / "Questrial-Regular.ttf"), int(px * S))
JR = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-Regular.ttf"), int(px * S))
JS = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-SemiBold.ttf"), int(px * S))

NOMBRE = "Holman Orjuela"
CARGO = "Fundador · Coach de marca y negocios"
EVENTO = "MASTERCLASS · MÚSICA QUE SANA"
TRANSL = 205  # blanco un poco transparente (80 %)


def s(v):
    return int(v * S)


def tw(d, text, font, tr=0):
    return sum(d.textlength(c, font=font) for c in text) + s(tr) * max(len(text) - 1, 0)


def tracked(d, x, y, text, font, fill, tr=0):
    for c in text:
        d.text((x, y), c, font=font, fill=fill)
        x += d.textlength(c, font=font) + s(tr)


def lienzo():
    img = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
    return img, ImageDraw.Draw(img), sh, ImageDraw.Draw(sh)


def cerrar(img, sh, logo=True):
    if logo:
        lp = s(72)
        lg = Image.open(PROJ / "public/logo-h.png").convert("RGBA").resize((lp, lp), Image.LANCZOS)
        img.alpha_composite(lg, (W * S - s(90) - lp, s(80)))
        ImageDraw.Draw(sh).ellipse([W * S - s(90) - lp, s(80), W * S - s(90), s(80) + lp], fill=(0, 0, 0, 120))
    sh = sh.filter(ImageFilter.GaussianBlur(s(9)))
    return Image.alpha_composite(sh, img).resize((W, H), Image.LANCZOS)


# 1 · Barra delgada: una sola línea, nombre | cargo, raya roja a la izquierda
def op1():
    img, d, sh, sd = lienzo()
    x0, y1, h = s(90), H * S - s(90), s(64)
    fn, fc = Q(36), JS(15)
    wn = d.textlength(NOMBRE, font=fn)
    wc = tw(d, CARGO.upper(), fc, 3)
    w = int(s(28) + wn + s(52) + wc + s(32))
    y0 = y1 - h
    sd.rectangle([x0, y0, x0 + w, y1], fill=(0, 0, 0, 90))
    d.rectangle([x0, y0, x0 + w, y1], fill=WHITE + (TRANSL,))
    d.rectangle([x0, y0, x0 + s(6), y1], fill=RED)
    d.text((x0 + s(28), y0 + s(12)), NOMBRE, font=fn, fill=INK)
    sx = x0 + s(28) + wn + s(26)
    d.line([(sx, y0 + s(18)), (sx, y1 - s(18))], fill=RED, width=s(2))
    tracked(d, sx + s(26), y0 + s(24), CARGO.upper(), fc, INK, 3)
    # evento en texto pequeño encima, sin caja
    tracked(d, x0, y0 - s(30), EVENTO, JS(14), WHITE, 5)
    sd.text((x0, y0 - s(30)), EVENTO, font=JS(14), fill=(0, 0, 0, 200))
    return cerrar(img, sh)


# 2 · Cinta de lado a lado: banda fina en todo el ancho, nombre a la izquierda y evento a la derecha
def op2():
    img, d, sh, sd = lienzo()
    h = s(70)
    y1 = H * S - s(60)
    y0 = y1 - h
    d.rectangle([0, y0, W * S, y1], fill=WHITE + (TRANSL,))
    d.rectangle([0, y0 - s(4), W * S, y0], fill=RED)
    x = s(90)
    fn = Q(34)
    d.text((x, y0 + s(16)), NOMBRE, font=fn, fill=INK)
    x2 = x + d.textlength(NOMBRE, font=fn) + s(24)
    tracked(d, x2, y0 + s(28), CARGO.upper(), JR(14), GREY, 3)
    fe = JS(15)
    tracked(d, W * S - s(90) - tw(d, EVENTO, fe, 5), y0 + s(27), EVENTO, fe, RED, 5)
    return cerrar(img, sh)


# 3 · Minimalista: sin caja, solo texto con una línea roja larga debajo
def op3():
    img, d, sh, sd = lienzo()
    x0, y = s(90), H * S - s(170)
    fn = Q(46)
    for dd, col in ((sd, (0, 0, 0, 220)), (d, WHITE)):
        dd.text((x0, y), NOMBRE, font=fn, fill=col)
    ly = y + s(66)
    d.rectangle([x0, ly, x0 + s(560), ly + s(3)], fill=RED)
    sd.rectangle([x0, ly, x0 + s(560), ly + s(3)], fill=(0, 0, 0, 160))
    for dd, col in ((sd, (0, 0, 0, 220)), (d, WHITE)):
        tracked(dd, x0, ly + s(16), CARGO.upper(), JS(15), col, 3.5)
        tracked(dd, x0, ly + s(42), EVENTO, JR(13), col if dd is sd else (230, 200, 205), 5)
    return cerrar(img, sh)


# 4 · Dos piezas: pestaña roja con «MASTERCLASS» pegada a una barra blanca larga
def op4():
    img, d, sh, sd = lienzo()
    x0, h = s(90), s(60)
    y1 = H * S - s(90)
    y0 = y1 - h
    fe, fn, fc = JS(15), Q(32), JR(14)
    tab = "MASTERCLASS"
    wt = int(tw(d, tab, fe, 5) + s(40))
    wn = d.textlength(NOMBRE, font=fn)
    wc = tw(d, CARGO.upper(), fc, 3)
    wb = int(s(26) + wn + s(30) + wc + s(30))
    sd.rectangle([x0, y0, x0 + wt + wb, y1], fill=(0, 0, 0, 90))
    d.rectangle([x0, y0, x0 + wt, y1], fill=RED)
    tracked(d, x0 + s(20), y0 + s(22), tab, fe, WHITE, 5)
    bx = x0 + wt
    d.rectangle([bx, y0, bx + wb, y1], fill=WHITE + (TRANSL,))
    d.text((bx + s(26), y0 + s(12)), NOMBRE, font=fn, fill=INK)
    tracked(d, bx + s(26) + wn + s(30), y0 + s(24), CARGO.upper(), fc, GREY, 3)
    # debajo, el título en una franja fina
    st = "MÚSICA QUE SANA"
    ws = int(tw(d, st, JS(12), 5) + s(28))
    d.rectangle([bx, y1, bx + ws, y1 + s(26)], fill=INK + (225,))
    tracked(d, bx + s(14), y1 + s(7), st, JS(12), WHITE, 5)
    return cerrar(img, sh)


# 5 · Elaborado: barra blanca con corte diagonal rojo y línea fina que se alarga
def op5():
    img, d, sh, sd = lienzo()
    x0, h = s(90), s(78)
    y1 = H * S - s(90)
    y0 = y1 - h
    fn, fc = Q(36), JS(14)
    wn = d.textlength(NOMBRE, font=fn)
    wc = tw(d, CARGO.upper(), fc, 3)
    lp = s(52)
    w = int(s(20) + lp + s(22) + max(wn, wc) + s(40))
    cut = s(34)
    poly = [(x0, y0), (x0 + w + cut, y0), (x0 + w, y1), (x0, y1)]
    sd.polygon(poly, fill=(0, 0, 0, 90))
    d.polygon(poly, fill=WHITE + (TRANSL,))
    red = [(x0 + w + cut + s(8), y0), (x0 + w + cut + s(30), y0), (x0 + w + s(22), y1), (x0 + w + s(0) + s(0), y1)]
    d.polygon([(x0 + w + cut + s(6), y0), (x0 + w + cut + s(24), y0), (x0 + w + s(18), y1), (x0 + w + s(0), y1)], fill=RED)
    d.rectangle([x0, y1, x0 + s(900), y1 + s(3)], fill=RED)
    lg = Image.open(PROJ / "public/logo-h.png").convert("RGBA").resize((lp, lp), Image.LANCZOS)
    img.alpha_composite(lg, (x0 + s(20), y0 + (h - lp) // 2))
    tx = x0 + s(20) + lp + s(22)
    d.text((tx, y0 + s(10)), NOMBRE, font=fn, fill=INK)
    tracked(d, tx + s(2), y0 + s(52), CARGO.upper(), fc, RED, 3)
    for dd, col in ((sd, (0, 0, 0, 200)), (d, WHITE)):
        tracked(dd, x0, y0 - s(28), EVENTO, JS(13), col, 5)
    return cerrar(img, sh, logo=False)


# 6 · Cápsula: esquinas redondeadas, logo H dentro, nombre y cargo en dos líneas pequeñas
def op6():
    img, d, sh, sd = lienzo()
    x0, h = s(90), s(76)
    y1 = H * S - s(90)
    y0 = y1 - h
    fn, fc = Q(30), JS(13)
    wn = d.textlength(NOMBRE, font=fn)
    wc = tw(d, CARGO.upper(), fc, 3)
    lp = s(56)
    w = int(s(10) + lp + s(20) + max(wn, wc) + s(28))
    w2 = int(tw(d, EVENTO, JS(13), 5) + s(48))
    sd.rounded_rectangle([x0, y0, x0 + w + w2, y1], radius=h // 2, fill=(0, 0, 0, 90))
    d.rounded_rectangle([x0, y0, x0 + w + w2, y1], radius=h // 2, fill=RED)
    d.rounded_rectangle([x0, y0, x0 + w, y1], radius=h // 2, fill=WHITE + (235,))
    lg = Image.open(PROJ / "public/logo-h.png").convert("RGBA").resize((lp, lp), Image.LANCZOS)
    img.alpha_composite(lg, (x0 + s(10), y0 + (h - lp) // 2))
    tx = x0 + s(10) + lp + s(20)
    d.text((tx, y0 + s(12)), NOMBRE, font=fn, fill=INK)
    tracked(d, tx + s(1), y0 + s(48), CARGO.upper(), fc, GREY, 3)
    tracked(d, x0 + w + s(24), y0 + s(30), EVENTO, JS(13), WHITE, 5)
    return cerrar(img, sh, logo=False)


OPCIONES = [
    ("1-barra-delgada", "1 · Barra delgada", op1),
    ("2-cinta-completa", "2 · Cinta de lado a lado", op2),
    ("3-minimalista", "3 · Minimalista (sin caja)", op3),
    ("4-dos-piezas", "4 · Dos piezas", op4),
    ("5-elaborado", "5 · Elaborado con corte", op5),
    ("6-capsula", "6 · Cápsula", op6),
]

if __name__ == "__main__":
    foto = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
    OUT.mkdir(parents=True, exist_ok=True)
    base = ImageOps.fit(Image.open(foto).convert("RGBA"), (W, H)) if foto else None
    tiles = []
    for slug, titulo, fn in OPCIONES:
        m = fn()
        m.save(OUT / f"marco-{slug}.png", optimize=True)
        if base is not None:
            p = Image.alpha_composite(base, m).convert("RGB")
            p.save(OUT / f"prueba-{slug}.jpg", quality=88)
            tiles.append((titulo, p))
        print(slug)
    if tiles:
        tw_, th = 960, 540
        sheet = Image.new("RGB", (tw_ * 2 + 60, (th + 70) * 3 + 30), (245, 243, 240))
        d = ImageDraw.Draw(sheet)
        for i, (t, p) in enumerate(tiles):
            cx, cy = 20 + (i % 2) * (tw_ + 20), 20 + (i // 2) * (th + 70)
            d.text((cx, cy), t, font=ImageFont.truetype(str(FONTS / "Questrial-Regular.ttf"), 34), fill=INK)
            sheet.paste(p.resize((tw_, th), Image.LANCZOS), (cx, cy + 50))
        sheet.save(OUT / "opciones-comparar.jpg", quality=88)
