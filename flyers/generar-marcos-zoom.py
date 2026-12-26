# -*- coding: utf-8 -*-
"""Marcos transparentes para Zoom, estilo noticiero (1920x1080, PNG con transparencia).
No reemplazan el fondo: van encima de la cámara (OBS → Cámara virtual → Zoom).

Híbrido 5 + 6 (elegido por Holman el 3 dic 2026): abajo a la izquierda, barra recta,
delgada y alargada en dos tramos. Tramo 1: logo H, nombre y cargo (blanco un poco
transparente en la masterclass, negro en ECOS y HGG). Tramo 2, tras un corte en diagonal:
el evento sobre el color de acento, con diagonal al final. Sin línea suelta ni esquinas.

    python flyers/generar-marcos-zoom.py
Salida: flyers/zoom-marcos/marco-<tema>-<persona>.png
"""
import pathlib
from PIL import Image, ImageDraw, ImageFilter, ImageFont

PROJ = pathlib.Path("/Users/holmanorjuela/Documents/Claude/Holman Global Group LLC")
OUT = PROJ / "flyers/zoom-marcos"
FONTS = pathlib.Path.home() / "Library/Fonts"
W, H, S = 1920, 1080, 2

INK = (11, 16, 22)
GOLD = (240, 184, 0)
WINE = (122, 30, 44)
WHITE = (255, 255, 255)

Q = lambda px: ImageFont.truetype(str(FONTS / "Questrial-Regular.ttf"), int(px * S))
JS = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-SemiBold.ttf"), int(px * S))

PERSONAS = {
    "holman": dict(nombre="Holman Orjuela", cargo="Fundador · Coach de marca y negocios"),
    "sol": dict(nombre="Sol Alarcón", cargo="Directora Comercial"),
}

TEMAS = {
    # masterclass: rojo, blanco y negro
    "masterclass": dict(barra=WHITE + (205,), nombre=INK, cargo=WINE, acento=WINE, evento_txt=WHITE, evento="MASTERCLASS · MÚSICA QUE SANA"),
    # ECOS y HGG en negro con dorado
    "ecos": dict(barra=INK + (215,), nombre=WHITE, cargo=GOLD, acento=GOLD, evento_txt=INK, evento="ECOS BUSINESS CLUB"),
    "hgg": dict(barra=INK + (215,), nombre=WHITE, cargo=GOLD, acento=GOLD, evento_txt=INK, evento="HOLMAN GLOBAL GROUP"),
}


def s(v):
    return int(v * S)


def tw(d, text, font, tr=0):
    return sum(d.textlength(c, font=font) for c in text) + s(tr) * max(len(text) - 1, 0)


def tracked(d, x, y, text, font, fill, tr=0):
    for c in text:
        d.text((x, y), c, font=font, fill=fill)
        x += d.textlength(c, font=font) + s(tr)


def build(tema, persona):
    t, p = TEMAS[tema], PERSONAS[persona]
    img = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d, sd = ImageDraw.Draw(img), ImageDraw.Draw(sh)

    x0, h = s(60), s(78)  # márgenes: 60 a la izquierda, 64 abajo
    y1 = H * S - s(64)
    y0 = y1 - h
    fn, fc = Q(36), JS(14)
    cargo = p["cargo"].upper()
    wn = d.textlength(p["nombre"], font=fn)
    wc = tw(d, cargo, fc, 3)
    lp = s(52)
    w = int(s(20) + lp + s(22) + max(wn, wc) + s(40))
    cut = s(34)

    # segundo tramo: el evento en el color de acento
    fe = JS(14)
    we = int(tw(d, t["evento"], fe, 5))
    w2 = we + s(36) + cut
    # tramo 1 (nombre): recto a la izquierda, diagonal donde empieza el tramo 2
    tramo1 = [(x0, y0), (x0 + w + cut, y0), (x0 + w, y1), (x0, y1)]
    # tramo 2 (evento): misma diagonal de entrada y diagonal al final
    tramo2 = [(x0 + w + cut, y0), (x0 + w + cut + w2, y0), (x0 + w + w2, y1), (x0 + w, y1)]
    sd.polygon([(x0, y0), (x0 + w + cut + w2, y0), (x0 + w + w2, y1), (x0, y1)], fill=(0, 0, 0, 90))
    d.polygon(tramo1, fill=t["barra"])
    d.polygon(tramo2, fill=t["acento"])

    # logo H, nombre y cargo
    lg = Image.open(PROJ / "public/logo-h.png").convert("RGBA").resize((lp, lp), Image.LANCZOS)
    img.alpha_composite(lg, (x0 + s(20), y0 + (h - lp) // 2))
    tx = x0 + s(20) + lp + s(22)
    d.text((tx, y0 + s(10)), p["nombre"], font=fn, fill=t["nombre"])
    tracked(d, tx + s(2), y0 + s(52), cargo, fc, t["cargo"], 3)

    # evento dentro del tramo de color, centrado en la parte recta
    ex = x0 + w + cut / 2 + (w2 - we) / 2
    tracked(d, ex, y0 + (h - s(14)) / 2 - s(1), t["evento"], fe, t["evento_txt"], 5)

    sh = sh.filter(ImageFilter.GaussianBlur(s(8)))
    out_img = Image.alpha_composite(sh, img).resize((W, H), Image.LANCZOS)
    OUT.mkdir(parents=True, exist_ok=True)
    out = OUT / f"marco-{tema}-{persona}.png"
    out_img.save(out, optimize=True)
    print(out.relative_to(PROJ))
    return out


if __name__ == "__main__":
    for tema in TEMAS:
        for persona in PERSONAS:
            build(tema, persona)
