# -*- coding: utf-8 -*-
"""Fondos virtuales de Zoom (1920x1080) con marco de marca y el nombre de cada uno.
Temas: ecos (dorado, clases del club), masterclass (vino tinto, «Música que sana»)
y hgg (dorado, sesiones 1 a 1 y reuniones). Personas: Holman y Sol.

El nombre va arriba a la izquierda y la marca arriba a la derecha: el centro y la
parte de abajo quedan libres para la cabeza y los hombros.

    ./.venv/bin/python flyers/generar-fondos-zoom.py
Salida: flyers/zoom-fondos/zoom-<tema>-<persona>.png
"""
import pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

PROJ = pathlib.Path("/Users/holmanorjuela/Documents/Claude/Holman Global Group LLC")
OUT = PROJ / "flyers/zoom-fondos"
FONTS = pathlib.Path.home() / "Library/Fonts"
W, H = 1920, 1080
S = 2  # supermuestreo

BG = (11, 16, 22)
GOLD = (240, 184, 0)
WINE = (122, 30, 44)
ROSE = (222, 150, 160)  # vino aclarado para que se lea sobre negro
WHITE = (255, 255, 255)
MUTED = (184, 190, 199)
DIM = (107, 115, 128)

Q = lambda px: ImageFont.truetype(str(FONTS / "Questrial-Regular.ttf"), px)
JL = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-Light.ttf"), px)
JR = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-Regular.ttf"), px)
JS = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-SemiBold.ttf"), px)

PERSONAS = {
    "holman": dict(nombre="Holman Orjuela", cargo="Fundador · Coach de marca y negocios"),
    "sol": dict(nombre="Sol Alarcón", cargo="Directora Comercial"),
}

TEMAS = {
    "ecos": dict(halo=GOLD, linea=GOLD, acento=GOLD, marca="ecos"),
    "hgg": dict(halo=GOLD, linea=GOLD, acento=GOLD, marca="hgg"),
    "masterclass": dict(halo=WINE, linea=(150, 52, 66), acento=ROSE, marca="masterclass"),
}


def background(halo_color, strength):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    nx, ny = xx / W, yy / H

    def halo(cx, cy, rx, ry, s, falloff):
        d = np.sqrt(((nx - cx) / rx) ** 2 + ((ny - cy) / ry) ** 2)
        return np.clip(1.0 - d, 0.0, 1.0) ** falloff * s

    # luz detrás de la persona (centro) + un brillo suave arriba
    glow = halo(0.5, 0.55, 0.42, 0.62, strength, 1.4) + halo(0.5, -0.15, 0.6, 0.35, strength * 0.5, 1.6)
    glow = np.clip(glow, 0, 1)[..., None]
    arr = np.array(BG, np.float32) * (1 - glow) + np.array(halo_color, np.float32) * glow
    # viñeta: bordes más oscuros = más profundidad
    vig = np.clip(np.sqrt((nx - 0.5) ** 2 * 1.2 + (ny - 0.5) ** 2), 0, 1)[..., None]
    arr *= 1 - 0.45 * vig ** 2
    base = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    # bokeh: luces desenfocadas a los lados, como un set con fondo lejano
    bok = Image.new("RGB", (W, H), (0, 0, 0))
    bd = ImageDraw.Draw(bok)
    rng = np.random.default_rng(3)
    for _ in range(14):
        side = rng.choice([0, 1])
        x = rng.uniform(0.04, 0.30) if side == 0 else rng.uniform(0.70, 0.96)
        y = rng.uniform(0.30, 0.95)
        r = rng.uniform(10, 42)
        a = rng.uniform(0.2, 0.7)
        c = tuple(int(v * a) for v in halo_color)
        bd.ellipse([x * W - r, y * H - r, x * W + r, y * H + r], fill=c)
    bok = bok.filter(ImageFilter.GaussianBlur(9))
    arr = np.array(base, np.float32) + np.array(bok, np.float32) * 0.35
    grain = np.random.default_rng(7).normal(0, 7, (H, W, 1)).astype(np.float32)
    return Image.fromarray(np.clip(arr + grain, 0, 255).astype(np.uint8)).resize((W * S, H * S), Image.LANCZOS)


def tracked(d, x, y, text, font, fill, tr, align="left"):
    width = sum(d.textlength(ch, font=font) for ch in text) + tr * max(len(text) - 1, 0)
    if align == "right":
        x -= width
    for ch in text:
        d.text((x, y), ch, font=font, fill=fill)
        x += d.textlength(ch, font=font) + tr
    return width


def marco(d, color):
    """Marco fino con esquinas marcadas."""
    sc = lambda v: int(v * S)
    m = sc(34)
    faint = color + (70,)
    d.rectangle([m, m, W * S - m, H * S - m], outline=faint, width=sc(1.5))
    L, t = sc(70), sc(3)
    for (x, y, dx, dy) in [(m, m, 1, 1), (W * S - m, m, -1, 1), (m, H * S - m, 1, -1), (W * S - m, H * S - m, -1, -1)]:
        d.line([(x, y), (x + dx * L, y)], fill=color + (255,), width=t)
        d.line([(x, y), (x, y + dy * L)], fill=color + (255,), width=t)


def paste(img, path, h, right_x, top_y, crop=None):
    logo = Image.open(path).convert("RGBA")
    if crop:
        logo = logo.crop(crop)
    w = int(logo.width * h / logo.height)
    logo = logo.resize((w, h), Image.LANCZOS)
    img.alpha_composite(logo, (right_x - w, top_y))
    return w


def build(tema, persona):
    t, p = TEMAS[tema], PERSONAS[persona]
    sc = lambda v: int(v * S)
    img = background(t["halo"], 0.42 if tema == "masterclass" else 0.24).convert("RGBA")
    over = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(over)
    marco(d, t["linea"])

    # ── nombre (arriba a la izquierda)
    x0, y0 = sc(96), sc(92)
    d.rectangle([x0, y0 + sc(6), x0 + sc(4), y0 + sc(118)], fill=t["acento"] + (255,))
    tx = x0 + sc(30)
    d.text((tx, y0), p["nombre"], font=Q(sc(58)), fill=WHITE)
    tracked(d, tx, y0 + sc(78), p["cargo"].upper(), JS(sc(19)), t["acento"], sc(3.5))
    tracked(d, tx, y0 + sc(108), "HOLMAN GLOBAL GROUP", JR(sc(15)), MUTED, sc(5))

    # ── marca (arriba a la derecha)
    rx, ry = W * S - sc(96), sc(88)
    if t["marca"] == "ecos":
        lw = paste(over, PROJ / "public/ecos-logo.png", sc(96), rx, ry, crop=(112, 0, 630, 515))
        tracked(d, rx, ry + sc(116), "BUSINESS CLUB", JS(sc(16)), GOLD, sc(6), "right")
    elif t["marca"] == "hgg":
        lw = paste(over, PROJ / "public/logo-h.png", sc(92), rx, ry)
        tracked(d, rx, ry + sc(108), "HOLMAN GLOBAL GROUP", JS(sc(16)), GOLD, sc(5), "right")
    else:
        lw = paste(over, PROJ / "public/logo-h.png", sc(64), rx, ry)
        tracked(d, rx - lw - sc(22), ry + sc(8), "MASTERCLASS", JS(sc(18)), ROSE, sc(7), "right")
        tracked(d, rx - lw - sc(22), ry + sc(34), "ECOS BUSINESS CLUB", JR(sc(14)), MUTED, sc(5), "right")
        tt = "Música que sana"
        f = Q(sc(46))
        d.text((rx - d.textlength(tt, font=f), ry + sc(86)), tt, font=f, fill=WHITE)

    # ── pie discreto (esquina de abajo a la derecha)
    tracked(d, W * S - sc(96), H * S - sc(84), "HOLMANGLOBALGROUP.COM", JR(sc(14)), DIM, sc(5), "right")

    img = Image.alpha_composite(img, over).convert("RGB").resize((W, H), Image.LANCZOS)
    OUT.mkdir(parents=True, exist_ok=True)
    out = OUT / f"zoom-{tema}-{persona}.png"
    img.save(out, optimize=True)
    print(out.relative_to(PROJ))


if __name__ == "__main__":
    for tema in TEMAS:
        for persona in PERSONAS:
            build(tema, persona)
