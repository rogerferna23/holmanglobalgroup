# -*- coding: utf-8 -*-
"""Flyer de la clase de regalo de ECOS (mar 15 dic 2026: oratoria con Holman,
gratis con la cuenta Básico). Negro con halo dorado y sin foto, como todos los de
ECOS, pero con acabado más editorial: marco fino, «EN VIVO · HOY», título con
degradado dorado, fecha y hora en dos columnas y el acceso gratis en una franja.
Salidas: vertical 4x5 (feed) y story 9x16 (estados e historias).

    ./redes/.venv/bin/python flyers/generar-flyer-clase-regalo.py
"""
import pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

PROJ = pathlib.Path("/Users/holmanorjuela/Documents/Claude/Holman Global Group LLC")
OUT = PROJ / "flyers"
FONTS = pathlib.Path.home() / "Library/Fonts"
S = 2  # supermuestreo

BG = (11, 16, 22)
GOLD = (240, 184, 0)
GOLD_L = (255, 222, 130)
GOLD_D = (176, 128, 20)
WHITE = (255, 255, 255)
MUTED = (184, 190, 199)
DIM = (107, 115, 128)
RED = (232, 64, 64)

Q = lambda px: ImageFont.truetype(str(FONTS / "Questrial-Regular.ttf"), px)
JL = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-Light.ttf"), px)
JR = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-Regular.ttf"), px)
JS = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-SemiBold.ttf"), px)

HORAS = [
    "8 P. M. COLOMBIA · MIAMI · PERÚ · ECUADOR",
    "7 P. M. MÉXICO · 9 P. M. VENEZUELA · 10 P. M. ARGENTINA Y CHILE",
]

# medidas en px finales; y = posición vertical de cada bloque
FORMATOS = {
    "45": dict(H=1350, logo=90, pill=255, pre=345, h1=410, h1px=200, linea=650, bloque=700,
               quien=880, franja=965, horas=1150, url=1250),
    "916": dict(H=1920, logo=200, pill=430, pre=560, h1=640, h1px=220, linea=920, bloque=990,
                quien=1190, franja=1330, horas=1580, url=1690),
}


def background(w, h):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx, ny = xx / w, yy / h

    def halo(cx, cy, rx, ry, strength, falloff):
        d = np.sqrt(((nx - cx) / rx) ** 2 + ((ny - cy) / ry) ** 2)
        return np.clip(1.0 - d, 0.0, 1.0) ** falloff * strength

    glow = (halo(0.5, -0.12, 0.75, 0.42, 0.26, 1.5) + halo(0.5, 0.38, 0.60, 0.26, 0.10, 1.6)
            + halo(0.5, 1.10, 0.60, 0.30, 0.14, 1.6))
    glow = np.clip(glow, 0, 1)[..., None]
    arr = np.array(BG, np.float32) * (1 - glow) + np.array(GOLD, np.float32) * glow
    # viñeta suave en los bordes
    vig = np.clip(np.sqrt((nx - 0.5) ** 2 + (ny - 0.5) ** 2) * 1.3 - 0.35, 0, 1)[..., None] * 0.45
    arr = arr * (1 - vig)
    grain = np.random.default_rng(7).normal(0, 8, (h, w, 1)).astype(np.float32)
    return Image.fromarray(np.clip(arr + grain, 0, 255).astype(np.uint8))


def tracked(d, cx, y, text, font, fill, tr, anchor="c"):
    tw = sum(d.textlength(ch, font=font) for ch in text) + tr * max(len(text) - 1, 0)
    x = cx - tw / 2 if anchor == "c" else cx
    for ch in text:
        d.text((x, y), ch, font=font, fill=fill)
        x += d.textlength(ch, font=font) + tr
    return tw


def gold_text(img, cx, y, text, font):
    """Texto con degradado dorado vertical y un brillo suave detrás."""
    d = ImageDraw.Draw(img)
    l, t, r, b = d.textbbox((cx, y), text, font=font, anchor="ma")
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).text((cx, y), text, font=font, fill=255, anchor="ma")
    glow = mask.filter(ImageFilter.GaussianBlur(S * 28)).point(lambda v: int(v * 0.35))
    img.paste(Image.new("RGB", img.size, GOLD), (0, 0), glow)
    h = max(b - t, 1)
    grad = np.zeros((img.size[1], img.size[0], 3), np.float32)
    ys = np.clip((np.arange(img.size[1]) - t) / h, 0, 1)[:, None]
    top, mid, bot = (np.array(c, np.float32) for c in (GOLD_L, GOLD, GOLD_D))
    col = np.where(ys < 0.5, top + (mid - top) * (ys / 0.5), mid + (bot - mid) * ((ys - 0.5) / 0.5))
    grad[:] = col[:, None, :] if col.ndim == 2 else col
    img.paste(Image.fromarray(grad.astype(np.uint8)), (0, 0), mask)
    return b


def build(fmt):
    k = FORMATOS[fmt]
    W1, H1 = 1080, k["H"]
    W, H = W1 * S, H1 * S
    sc = lambda v: int(v * S)
    img = background(W1, H1).resize((W, H), Image.LANCZOS)
    d = ImageDraw.Draw(img)
    cx = W / 2

    # marco fino con esquinas marcadas
    m = sc(40)
    d.rectangle((m, m, W - m, H - m), outline=(*GOLD_D,), width=sc(1))
    c = sc(34)
    for (x, y, sx, sy) in [(m, m, 1, 1), (W - m, m, -1, 1), (m, H - m, 1, -1), (W - m, H - m, -1, -1)]:
        d.line((x, y, x + sx * c, y), fill=GOLD, width=sc(3))
        d.line((x, y, x, y + sy * c), fill=GOLD, width=sc(3))

    # marca
    lp = sc(64)
    logo = Image.open(PROJ / "public/logo-h.png").convert("RGBA").resize((lp, lp), Image.LANCZOS)
    img.paste(logo, (int(cx - lp / 2), sc(k["logo"])), logo)
    tracked(d, cx, sc(k["logo"]) + lp + sc(22), "ECOS BUSINESS CLUB", JS(sc(22)), GOLD, sc(7))

    # píldora EN VIVO · HOY
    f = JS(sc(22))
    txt = "EN VIVO · HOY"
    tw = sum(d.textlength(ch, font=f) for ch in txt) + sc(5) * (len(txt) - 1)
    pw, ph = tw + sc(80), sc(54)
    py = sc(k["pill"])
    d.rounded_rectangle((cx - pw / 2, py, cx + pw / 2, py + ph), radius=ph // 2, outline=GOLD, width=sc(2))
    dot = sc(7)
    dx = cx - tw / 2 - sc(10)
    d.ellipse((dx - dot, py + ph / 2 - dot, dx + dot, py + ph / 2 + dot), fill=RED)
    tracked(d, cx + sc(10), py + sc(15), txt, f, WHITE, sc(5))

    # título
    d.text((cx, sc(k["pre"])), "Clase abierta de", font=Q(sc(58)), fill=WHITE, anchor="ma")
    gold_text(img, cx, sc(k["h1"]), "Oratoria", Q(sc(k["h1px"])))
    d = ImageDraw.Draw(img)

    # separador con rombo
    y = sc(k["linea"])
    d.line((cx - sc(150), y, cx - sc(16), y), fill=GOLD_D, width=sc(1))
    d.line((cx + sc(16), y, cx + sc(150), y), fill=GOLD_D, width=sc(1))
    r = sc(7)
    d.polygon([(cx, y - r), (cx + r, y), (cx, y + r), (cx - r, y)], fill=GOLD)

    # fecha y hora en dos columnas
    y = sc(k["bloque"])
    col = sc(230)
    tracked(d, cx - col, y, "MARTES", JS(sc(22)), MUTED, sc(6))
    d.text((cx - col, y + sc(40)), "15 dic", font=Q(sc(84)), fill=WHITE, anchor="ma")
    d.line((cx, y + sc(6), cx, y + sc(140)), fill=GOLD_D, width=sc(1))
    tracked(d, cx + col, y, "HORA DE MIAMI", JS(sc(22)), MUTED, sc(6))
    d.text((cx + col, y + sc(40)), "8:00 pm", font=Q(sc(84)), fill=WHITE, anchor="ma")

    # quién la da
    d.text((cx, sc(k["quien"])), "con Holman Orjuela", font=JL(sc(40)), fill=GOLD, anchor="ma")

    # franja: gratis con la cuenta Básico
    fy = sc(k["franja"])
    fw, fh = sc(820), sc(150)
    franja = Image.new("RGBA", (int(fw), int(fh)), (255, 255, 255, 0))
    fd = ImageDraw.Draw(franja)
    fd.rounded_rectangle((0, 0, fw - 1, fh - 1), radius=sc(20), fill=(240, 184, 0, 26), outline=(240, 184, 0, 150), width=sc(2))
    img.paste(franja, (int(cx - fw / 2), fy), franja)
    d = ImageDraw.Draw(img)
    d.text((cx, fy + sc(26)), "Entra gratis", font=Q(sc(58)), fill=GOLD, anchor="ma")
    d.text((cx, fy + sc(100)), "con tu cuenta Básico · sin tarjeta", font=JL(sc(29)), fill=WHITE, anchor="ma")

    # horas por país y enlace
    y = sc(k["horas"])
    for i, t in enumerate(HORAS):
        tracked(d, cx, y, t, JR(sc(18)), WHITE if i == 0 else MUTED, sc(4))
        y += sc(36)
    tracked(d, cx, sc(k["url"]), "HOLMANGLOBALGROUP.COM/ECOS", JS(sc(24)), GOLD, sc(7))

    suffix = {"45": "vertical-4x5", "916": "story-9x16"}[fmt]
    img.resize((W1, H1), Image.LANCZOS).save(OUT / f"ecos-clase-regalo-2026-12-15-{suffix}.png", optimize=True)
    print(f"  {suffix}: {W1}x{H1}")


print("Generando flyers de la clase de regalo…")
build("45")
build("916")
