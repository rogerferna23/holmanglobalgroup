# -*- coding: utf-8 -*-
"""Flyer de la masterclass del vie 4 dic 2026 («Música que sana») — HGG, en la marca CLARA de
/masterclass (src/styles/masterclass.css, `.sr.mc`): papel #F8F5EF → #E6DFD3,
tinta #0B1016, oro de tinta #9C7600, botón dorado metálico. La foto es la del saco gris a cuadros y corbata roja
(public/masterclass/holman-musica.webp, recortada con Vision del Mac),
fundido abajo como en la página. Questrial + Josefin Sans.
Salidas: vertical 4x5 (feed) y story 9x16 (estados e historias).

    python3 -m venv .venv && ./.venv/bin/pip install pillow numpy
    ./.venv/bin/python flyers/generar-flyer-masterclass-musica.py
"""
import pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

PROJ = pathlib.Path("/Users/holmanorjuela/Documents/Claude/Holman Global Group LLC")
OUT = PROJ / "flyers"
FONTS = pathlib.Path.home() / "Library/Fonts"
S = 2  # supermuestreo

TINTA = (11, 16, 22)
TEXTO = (58, 65, 75)
SUAVE = (138, 144, 153)
# Cada masterclass tiene su color: la de música va en vino tinto (como la corbata).
ORO = (122, 30, 44)   # vino #7A1E2C
FILETE = (228, 221, 218)

Q = lambda px: ImageFont.truetype(str(FONTS / "Questrial-Regular.ttf"), px)
JL = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-Light.ttf"), px)
JR = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-Regular.ttf"), px)
JM = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-Medium.ttf"), px)
JS = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-SemiBold.ttf"), px)

# Lo mismo que APRENDES en src/lib/masterclass.ts, en corto para la pieza.
APRENDES = [
    "Calma la ansiedad respirando al ritmo de la música",
    "Suelta el estrés que se guarda en el cuerpo",
    "Levanta tu ánimo con tu propia escalera musical",
]

# 4 dic: Miami UTC-5 (como Colombia); Chile en horario de verano (UTC-3).
HORAS = [
    "8 P. M. COLOMBIA · MIAMI · PERÚ · ECUADOR",
    "7 P. M. MÉXICO · 9 P. M. VENEZUELA · 10 P. M. ARGENTINA Y CHILE",
]

FORMATOS = {
    # medidas en px finales (se multiplican por S)
    "45": dict(H=1350, pad=70, top=54, logo=40, wm=12, foto_h=700, foto_x=0.535, foto_pie=850,
               eb=16, h1=62, sub=25, ondas_y=760, txt_y=250, fecha=36, hora_cl=22, pts_y=870, pt=21, horas_y=1128,
               nota=14, btn_y=1206, btn_h=74, btn=22),
    "916": dict(H=1920, pad=70, top=120, logo=48, wm=14, foto_h=820, foto_x=0.47, foto_pie=1230,
                eb=19, h1=78, sub=31, ondas_y=1040, txt_y=330, fecha=44, hora_cl=26, pts_y=1260, pt=25, horas_y=1560,
                nota=17, btn_y=1680, btn_h=92, btn=26),
}


def fondo(w, h):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx, ny = xx / w, yy / h
    a, b, c = np.array([252, 251, 249.]), np.array([248, 246, 243.]), np.array([240, 236, 233.])
    t = nx[..., None]
    lin = np.where(t < 0.6, a + (b - a) * (t / 0.6), b + (c - b) * ((t - 0.6) / 0.4))
    d = np.sqrt(((nx - 0.74) / 0.75) ** 2 + ((ny - 0.30) / 0.45) ** 2)
    luz = (np.clip(1 - d, 0, 1) ** 1.4 * 0.85)[..., None]
    arr = lin * (1 - luz) + np.array([255, 255, 254.]) * luz
    grano = np.random.default_rng(7).normal(0, 5, (h, w, 1)).astype(np.float32)
    return Image.fromarray(np.clip(arr + grano, 0, 255).astype(np.uint8)).convert("RGBA")


def retrato(alto):
    im = Image.open(PROJ / "public/masterclass/holman-musica.webp").convert("RGBA")
    ancho = int(im.width * alto / im.height)
    im = im.resize((ancho, alto), Image.LANCZOS)
    a = np.array(im.getchannel("A"), np.float32)
    y = np.linspace(0, 1, alto)[:, None]
    fade = np.clip((1.0 - y) / 0.20, 0, 1)  # se funde el último 20 %, como la página
    im.putalpha(Image.fromarray((a * fade).astype(np.uint8)))
    return im


def tracked_w(d, t, f, tr):
    return sum(d.textlength(ch, font=f) for ch in t) + tr * max(len(t) - 1, 0)


def tracked(d, x, y, t, f, fill, tr, anchor="c"):
    if anchor == "c":
        x -= tracked_w(d, t, f, tr) / 2
    for ch in t:
        d.text((x, y), ch, font=f, fill=fill)
        x += d.textlength(ch, font=f) + tr


def envolver(d, palabras, f, max_w):
    lineas, cur = [], []
    for p in palabras:
        prueba = " ".join([w for w, _ in cur] + [p[0]])
        if cur and d.textlength(prueba, font=f) > max_w:
            lineas.append(cur); cur = []
        cur.append(p)
    if cur:
        lineas.append(cur)
    return lineas


def boton(w, h):
    """Píldora vino: #9E3444 → #7A1E2C → #5E1520 a 135°."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    t = np.clip((xx / w + yy / h) / 2, 0, 1)[..., None]
    c0, c1, c2 = np.array([158, 52, 68.]), np.array([122, 30, 44.]), np.array([94, 21, 32.])
    col = np.where(t < 0.55, c0 + (c1 - c0) * (t / 0.55), c1 + (c2 - c1) * ((t - 0.55) / 0.45))
    rgba = np.concatenate([col, np.full((h, w, 1), 255.)], axis=2)
    img = Image.fromarray(rgba.astype(np.uint8))
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], radius=h // 2, fill=255)
    img.putalpha(m)
    return img


def ondas(img, cy, x0, sc, escala=1.0):
    """Cinco ondas finas en oro, muy suaves: el guiño musical de la pieza."""
    W, H = img.size
    capa = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(capa)
    xs = np.linspace(x0, W * 0.66, 700)
    for i in range(5):
        amp = sc(38) * escala * (1 - i * 0.15)
        fase = i * 0.7
        env = np.sin(np.linspace(0, np.pi, xs.size))  # entra y sale suave
        ys = cy + amp * env * np.sin(((xs - x0) / W) * np.pi * (7 + i * 0.5) + fase)
        alpha = int(120 - i * 18)
        d.line(list(zip(xs, ys)), fill=ORO + (alpha,), width=max(1, sc(1.6)))
    img.alpha_composite(capa)


def build(fmt):
    k = FORMATOS[fmt]
    W1, H1 = 1080, k["H"]
    W, H = W1 * S, H1 * S
    sc = lambda v: int(v * S)
    img = fondo(W, H)
    cx, pad = W // 2, sc(k["pad"])

    ondas(img, sc(k["ondas_y"]), sc(k["pad"]), sc)

    # foto a la derecha, apoyada sobre el filete de «lo que te llevas»
    foto = retrato(sc(k["foto_h"]))
    img.alpha_composite(foto, (int(W * k["foto_x"]), sc(k["foto_pie"]) - foto.height))
    d = ImageDraw.Draw(img)

    # marca
    y = sc(k["top"])
    logo = Image.open(PROJ / "public/logo-h.png").convert("RGBA").resize((sc(k["logo"]),) * 2, Image.LANCZOS)
    img.alpha_composite(logo, (pad, y))
    tracked(d, pad + sc(k["logo"]) + sc(16), y + (sc(k["logo"]) - sc(k["wm"])) // 2,
            "HOLMAN GLOBAL GROUP LLC", JR(sc(k["wm"])), SUAVE, sc(k["wm"]) * 0.38, anchor="l")

    # texto
    y = sc(k["txt_y"])
    tracked(d, pad, y, "MASTERCLASS GRATUITA · EN VIVO", JS(sc(k["eb"])), ORO, sc(k["eb"]) * 0.28, anchor="l")
    y += sc(k["eb"]) + sc(26)
    f_h1 = Q(sc(k["h1"] * 1.25))
    d.text((pad, y), "Música", font=f_h1, fill=TINTA)
    y += int(sc(k["h1"] * 1.25) * 1.08)
    d.text((pad, y), "que sana", font=f_h1, fill=ORO)
    y += int(sc(k["h1"] * 1.25) * 1.25)
    f_sub = JL(sc(k["sub"]))
    sub = "Cómo usarla para calmar la ansiedad, soltar el estrés y levantar el ánimo"
    for linea in envolver(d, [(w, TEXTO) for w in sub.split()], f_sub, int(W * 0.50) - pad):
        d.text((pad, y), " ".join(w for w, _ in linea), font=f_sub, fill=TEXTO)
        y += int(sc(k["sub"]) * 1.38)
    y += sc(30)
    d.line([(pad, y), (pad + sc(56), y)], fill=ORO, width=sc(2))
    y += sc(28)
    d.text((pad, y), "Viernes 4 de diciembre", font=Q(sc(k["fecha"])), fill=TINTA)
    y += int(sc(k["fecha"]) * 1.3)
    d.text((pad, y), "8:00 p. m. · hora de Miami", font=JL(sc(k["hora_cl"])), fill=TEXTO)

    # lo que te llevas: tres columnas con filete arriba (como .mc-puntos)
    y = sc(k["pts_y"])
    d.line([(pad, y), (W - pad, y)], fill=FILETE, width=S)
    y += sc(34)
    tracked(d, pad, y, "LO QUE TE LLEVAS", JS(sc(k["nota"])), ORO, sc(k["nota"]) * 0.3, anchor="l")
    y += sc(k["nota"]) + sc(24)
    gap = sc(30)
    cw = (W - pad * 2 - gap * 2) // 3
    f_pt, f_n = JR(sc(k["pt"])), Q(sc(k["pt"] + 6))
    for i, t in enumerate(APRENDES):
        x0 = pad + i * (cw + gap)
        if i:
            d.line([(x0 - gap // 2, y), (x0 - gap // 2, y + sc(k["pt"]) * 5)], fill=FILETE, width=S)
        d.text((x0, y), f"0{i + 1}", font=f_n, fill=ORO)
        yy = y + int(sc(k["pt"] + 6) * 1.5)
        for linea in envolver(d, [(w, TINTA) for w in t.split()], f_pt, cw - sc(8)):
            d.text((x0, yy), " ".join(w for w, _ in linea), font=f_pt, fill=TINTA)
            yy += int(sc(k["pt"]) * 1.32)

    # horas por país
    y = sc(k["horas_y"])
    f_nota = JM(sc(k["nota"]))
    tracked(d, cx, y, HORAS[0], f_nota, TINTA, sc(k["nota"]) * 0.22)
    tracked(d, cx, y + int(sc(k["nota"]) * 1.8), HORAS[1], f_nota, TEXTO, sc(k["nota"]) * 0.22)

    # botón de registro
    y = sc(k["btn_y"])
    f_b = JS(sc(k["btn"]))
    t = "Regístrate gratis en holmanglobalgroup.com/masterclass"
    bw = int(d.textlength(t, font=f_b) + sc(k["btn_h"]) * 1.2)
    b = boton(bw, sc(k["btn_h"]))
    img.alpha_composite(b, (cx - bw // 2, y))
    d = ImageDraw.Draw(img)
    d.text((cx, y + sc(k["btn_h"]) // 2), t, font=f_b, fill=(255, 252, 244), anchor="mm")

    suffix = {"45": "vertical-4x5", "916": "story-9x16"}[fmt]
    img.convert("RGB").resize((W1, H1), Image.LANCZOS).save(OUT / f"masterclass-2026-12-04-musica-{suffix}.png", optimize=True)
    print(f"  {suffix}: {W1}x{H1}")


def build_og():
    """Imagen al compartir el enlace (1200x630) → public/masterclass/og.jpg."""
    W1, H1 = 1200, 630
    W, H = W1 * S, H1 * S
    sc = lambda v: int(v * S)
    img = fondo(W, H)
    pad = sc(64)
    ondas(img, sc(520), pad, sc)
    foto = retrato(sc(600))
    img.alpha_composite(foto, (W - foto.width - sc(30), H - foto.height + sc(40)))
    d = ImageDraw.Draw(img)
    y = sc(70)
    tracked(d, pad, y, "MASTERCLASS GRATUITA · EN VIVO", JS(sc(18)), ORO, sc(5), anchor="l")
    y += sc(44)
    d.text((pad, y), "Música", font=Q(sc(92)), fill=TINTA)
    y += sc(98)
    d.text((pad, y), "que sana", font=Q(sc(92)), fill=ORO)
    y += sc(122)
    f_sub = JL(sc(26))
    for linea in envolver(d, [(w, TEXTO) for w in "Cómo usarla para calmar la ansiedad, soltar el estrés y levantar el ánimo".split()], f_sub, sc(600)):
        d.text((pad, y), " ".join(w for w, _ in linea), font=f_sub, fill=TEXTO)
        y += sc(36)
    y += sc(20)
    d.text((pad, y), "Viernes 4 de diciembre · 8 p. m. Miami y Colombia", font=JR(sc(24)), fill=TINTA)
    img.convert("RGB").resize((W1, H1), Image.LANCZOS).save(PROJ / "public/masterclass/og.jpg", quality=88)
    print("  og: 1200x630")

# ---------------------------------------------------------------------------
# Versión del evento: Holman y Sol (host) lado a lado, del mismo tamaño.
# ---------------------------------------------------------------------------
DUO = {
    # feed: sin «lo que te llevas» (el subtítulo ya lo dice), todo con aire
    "45": dict(H=1350, top=54, logo=40, wm=12, eb=16, h1=80, sub=30, tit_y=128, fotos_top=392, fotos_h=548,
               nom=30, rol=18, fecha_y=978, fecha=34, hora=22, puntos=False, nota=15, horas_y=1100,
               btn_y=1190, btn_h=74, btn=22),
    "916": dict(H=1920, top=120, logo=48, wm=14, eb=19, h1=100, sub=38, tit_y=280, fotos_top=580, fotos_h=700,
                nom=38, rol=22, fecha_y=1330, fecha=40, hora=26, puntos=True, pts_y=1440, pt=25, nota=17, horas_y=1690,
                btn_y=1776, btn_h=92, btn=26),
}


def persona(ruta, alto):
    im = Image.open(ruta).convert("RGBA")
    im = im.crop(im.getbbox())
    im = im.resize((int(im.width * alto / im.height), alto), Image.LANCZOS)
    a = np.array(im.getchannel("A"), np.float32)
    y = np.linspace(0, 1, alto)[:, None]
    im.putalpha(Image.fromarray((a * np.clip((1.0 - y) / 0.34, 0, 1) ** 1.4).astype(np.uint8)))
    return im


def sombra(foto, sc):
    """Sombra suave detrás de la persona (separa el blazer blanco del fondo blanco)."""
    pad = sc(40)
    a = foto.getchannel("A").point(lambda v: int(v * 0.22))
    capa = Image.new("RGBA", (foto.width + pad * 2, foto.height + pad * 2), (0, 0, 0, 0))
    negro = Image.new("RGBA", foto.size, (60, 30, 36, 255)); negro.putalpha(a)
    capa.alpha_composite(negro, (pad, pad))
    return capa.filter(ImageFilter.GaussianBlur(sc(14))), pad


def puntos(d, k, sc, W, pad):
    y = sc(k["pts_y"])
    d.line([(pad, y), (W - pad, y)], fill=FILETE, width=S)
    y += sc(30)
    tracked(d, pad, y, "LO QUE TE LLEVAS", JS(sc(k["nota"])), ORO, sc(k["nota"]) * 0.3, anchor="l")
    y += sc(k["nota"]) + sc(20)
    gap = sc(30)
    cw = (W - pad * 2 - gap * 2) // 3
    f_pt, f_n = JR(sc(k["pt"])), Q(sc(k["pt"] + 6))
    for i, t in enumerate(APRENDES):
        x0 = pad + i * (cw + gap)
        if i:
            d.line([(x0 - gap // 2, y), (x0 - gap // 2, y + sc(k["pt"]) * 5)], fill=FILETE, width=S)
        d.text((x0, y), f"0{i + 1}", font=f_n, fill=ORO)
        yy = y + int(sc(k["pt"] + 6) * 1.5)
        for linea in envolver(d, [(w, TINTA) for w in t.split()], f_pt, cw - sc(8)):
            d.text((x0, yy), " ".join(w for w, _ in linea), font=f_pt, fill=TINTA)
            yy += int(sc(k["pt"]) * 1.32)



def build_duo(fmt):
    k = DUO[fmt]
    W1, H1 = 1080, k["H"]
    W, H = W1 * S, H1 * S
    sc = lambda v: int(v * S)
    img = fondo(W, H)
    cx, pad = W // 2, sc(70)
    d = ImageDraw.Draw(img)

    # marca centrada
    lg = sc(k["logo"])
    logo = Image.open(PROJ / "public/logo-h.png").convert("RGBA").resize((lg, lg), Image.LANCZOS)
    wm = "HOLMAN GLOBAL GROUP LLC"
    f_wm = JR(sc(k["wm"]))
    ancho = lg + sc(16) + tracked_w(d, wm, f_wm, sc(k["wm"]) * 0.38)
    x0 = cx - ancho // 2
    img.alpha_composite(logo, (int(x0), sc(k["top"])))
    tracked(d, x0 + lg + sc(16), sc(k["top"]) + (lg - sc(k["wm"])) // 2, wm, f_wm, SUAVE, sc(k["wm"]) * 0.38, anchor="l")

    # título centrado
    y = sc(k["tit_y"])
    tracked(d, cx, y, "MASTERCLASS GRATUITA · EN VIVO", JS(sc(k["eb"])), ORO, sc(k["eb"]) * 0.28)
    y += sc(k["eb"]) + sc(22)
    f_h1 = Q(sc(k["h1"]))
    a, b = "Música ", "que sana"
    tw = d.textlength(a + b, font=f_h1)
    d.text((cx - tw / 2, y), a, font=f_h1, fill=TINTA)
    d.text((cx - tw / 2 + d.textlength(a, font=f_h1), y), b, font=f_h1, fill=ORO)
    y += int(sc(k["h1"]) * 1.2)
    f_sub = JR(sc(k["sub"]))
    # dos líneas fijas, sin partir ninguna de las tres frases
    lineas = [
        [("Cómo usarla para", TEXTO), ("calmar la ansiedad,", ORO)],
        [("soltar el estrés", ORO), ("y", TEXTO), ("levantar el ánimo", ORO)],
    ]
    y += sc(6)
    for partes in lineas:
        linea = [(w, col) for t, col in partes for w in t.split()]
        tw = d.textlength(" ".join(w for w, _ in linea), font=f_sub)
        x = cx - tw / 2
        for w, col in linea:
            d.text((x, y), w, font=f_sub, fill=col)
            x += d.textlength(w + " ", font=f_sub)
        y += int(sc(k["sub"]) * 1.38)

    # ondas detrás de los dos
    capa = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dc = ImageDraw.Draw(capa)
    xs = np.linspace(pad, W - pad, 900)
    cy = sc(k["fotos_top"]) + sc(k["fotos_h"]) * 0.62
    for i in range(5):
        amp = sc(40) * (1 - i * 0.15)
        env = np.sin(np.linspace(0, np.pi, xs.size))
        ys = cy + amp * env * np.sin(((xs - pad) / W) * np.pi * (8 + i * 0.5) + i * 0.7)
        dc.line(list(zip(xs, ys)), fill=ORO + (int(110 - i * 18),), width=max(1, sc(1.6)))
    img.alpha_composite(capa)

    # los dos, mismo alto
    alto = sc(k["fotos_h"])
    gente = [
        (persona(PROJ / "public/masterclass/holman-musica.webp", alto), 0.29, "Holman Orjuela", "Coach · ECOS Music"),
        (persona(PROJ / "public/masterclass/sol-recorte.webp", int(alto * 0.97)), 0.71, "Sol Alarcón", "Host · Directora Comercial"),
    ]
    for foto, fx, _, _ in gente:
        px, py = int(W * fx - foto.width / 2), sc(k["fotos_top"]) + alto - foto.height
        sb, m = sombra(foto, sc)
        img.alpha_composite(sb, (px - m + sc(6), py - m + sc(10)))
        img.alpha_composite(foto, (px, py))
    d = ImageDraw.Draw(img)
    yn = sc(k["fotos_top"]) + alto - sc(k["nom"]) * 2.2
    for _, fx, nombre, rol in gente:
        d.text((W * fx, yn), nombre, font=Q(sc(k["nom"])), fill=TINTA, anchor="ma")
        tracked(d, W * fx, yn + sc(k["nom"]) * 1.35, rol.upper(), JS(sc(k["rol"] * 0.8)), ORO, sc(k["rol"]) * 0.22)

    # fecha
    y = sc(k["fecha_y"])
    d.text((cx, y), "Viernes 4 de diciembre", font=Q(sc(k["fecha"])), fill=TINTA, anchor="ma")
    y += int(sc(k["fecha"]) * 1.35)
    d.text((cx, y), "8:00 p. m. · hora de Miami", font=JL(sc(k["hora"])), fill=TEXTO, anchor="ma")

    # lo que te llevas (solo en la historia)
    if k["puntos"]:
        puntos(d, k, sc, W, pad)

    # horas y botón
    y = sc(k["horas_y"])
    f_nota = JM(sc(k["nota"]))
    tracked(d, cx, y, HORAS[0], f_nota, TINTA, sc(k["nota"]) * 0.22)
    tracked(d, cx, y + int(sc(k["nota"]) * 1.8), HORAS[1], f_nota, TEXTO, sc(k["nota"]) * 0.22)
    y = sc(k["btn_y"])
    f_b = JS(sc(k["btn"]))
    t = "Regístrate gratis en holmanglobalgroup.com/masterclass"
    bw = int(d.textlength(t, font=f_b) + sc(k["btn_h"]) * 1.2)
    img.alpha_composite(boton(bw, sc(k["btn_h"])), (cx - bw // 2, y))
    d = ImageDraw.Draw(img)
    d.text((cx, y + sc(k["btn_h"]) // 2), t, font=f_b, fill=(255, 250, 250), anchor="mm")

    suffix = {"45": "vertical-4x5", "916": "story-9x16"}[fmt]
    img.convert("RGB").resize((W1, H1), Image.LANCZOS).save(OUT / f"masterclass-2026-12-04-musica-con-sol-{suffix}.png", optimize=True)
    print(f"  con Sol {suffix}: {W1}x{H1}")


print("Generando flyers de la masterclass «Música que sana» (marca clara)…")
# Solo Holman: la que queda para Hotmart y lo que venga después.
build("45")
build("916")
build_og()
# Para promocionar el evento del 4 dic: con Sol de host.
build_duo("45")
build_duo("916")
