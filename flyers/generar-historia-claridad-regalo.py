# -*- coding: utf-8 -*-
"""Historia general de la Sesión de Claridad de regalo — HGG (26 nov 2026). Para estados de
WhatsApp: «responde a este estado» o escribe al número de Holman.
Mismo fondo y tipografías que generar-historia-clase.py.
Uso: python generar-historia-claridad-regalo.py
Salida: claridad-regalo-story-9x16.png (1080×1920)."""
import pathlib
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

PROJ = pathlib.Path("/Users/holmanorjuela/Documents/Claude/Holman Global Group LLC")
OUT = PROJ / "flyers"
FONTS = pathlib.Path.home() / "Library/Fonts"
S = 2  # supermuestreo
W, H = 1080 * S, 1920 * S

BG = (11, 16, 22)
GOLD = (240, 184, 0)
WHITE = (255, 255, 255)
MUTED = (184, 190, 199)
DIM = (107, 115, 128)

Q = lambda px: ImageFont.truetype(str(FONTS / "Questrial-Regular.ttf"), px * S)
JL = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-Light.ttf"), px * S)
JR = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-Regular.ttf"), px * S)
JS = lambda px: ImageFont.truetype(str(FONTS / "JosefinSans-SemiBold.ttf"), px * S)

def background():
    w, h = W // S, H // S
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx, ny = xx / w, yy / h

    def halo(cx, cy, rx, ry, strength, falloff):
        d = np.sqrt(((nx - cx) / rx) ** 2 + ((ny - cy) / ry) ** 2)
        return np.clip(1.0 - d, 0.0, 1.0) ** falloff * strength

    glow = halo(0.5, -0.10, 0.70, 0.40, 0.22, 1.5) + halo(0.5, 0.55, 0.65, 0.30, 0.10, 1.6) + halo(0.5, 1.08, 0.55, 0.30, 0.12, 1.6)
    glow = np.clip(glow, 0, 1)[..., None]
    arr = np.array(BG, np.float32) * (1 - glow) + np.array(GOLD, np.float32) * glow
    grain = np.random.default_rng(7).normal(0, 9, (h, w, 1)).astype(np.float32)
    img = Image.fromarray(np.clip(arr + grain, 0, 255).astype(np.uint8))
    return img.resize((W, H), Image.LANCZOS)


def track_width(d, text, font, tracking):
    return sum(d.textlength(ch, font=font) for ch in text) + tracking * max(len(text) - 1, 0)


def draw_tracked(d, cx, y, text, font, fill, tracking):
    x = cx - track_width(d, text, font, tracking) / 2
    for ch in text:
        d.text((x, y), ch, font=font, fill=fill)
        x += d.textlength(ch, font=font) + tracking


def center(d, y, text, font, fill):
    d.text((W / 2, y), text, font=font, fill=fill, anchor="ma")


def build():
    img = background()
    d = ImageDraw.Draw(img)

    # Encabezado (debajo de la zona que tapa la barra de estados)
    y = 330 * S
    draw_tracked(d, W / 2, y, "SESIÓN DE CLARIDAD · DE REGALO", JS(24), GOLD, 7 * S)

    # Pregunta
    y += 110 * S
    for linea, color in [("¿Tú también", WHITE), ("quieres tener", WHITE), ("claridad?", GOLD)]:
        center(d, y, linea, Q(96), color)
        y += 118 * S

    y += 40 * S
    d.line((W / 2 - 40 * S, y, W / 2 + 40 * S, y), fill=GOLD, width=2 * S)
    y += 60 * S
    for linea in ["Agenda tu Sesión de Claridad", "de regalo."]:
        center(d, y, linea, Q(54), WHITE)
        y += 70 * S

    y += 40 * S
    for linea in ["45 minutos por Zoom con Holman o alguien", "de su equipo para ordenar tus ideas y ver", "tu siguiente paso con un plan claro."]:
        center(d, y, linea, JL(34), MUTED)
        y += 50 * S

    # Llamado
    y = 1440 * S
    draw_tracked(d, W / 2, y, "RESPONDE A ESTE ESTADO", JS(26), GOLD, 7 * S)
    y += 66 * S
    center(d, y, "o escribe «Quiero mi Sesión de Claridad» al", JL(30), MUTED)
    y += 50 * S
    center(d, y, "+57 323 910 3261", Q(52), WHITE)

    # Firma
    logo_px = 46 * S
    y = 1720 * S
    logo = Image.open(PROJ / "public/logo-h.png").convert("RGBA").resize((logo_px, logo_px), Image.LANCZOS)
    img.paste(logo, (W // 2 - logo_px // 2, y), logo)
    draw_tracked(d, W / 2, y + logo_px + 16 * S, "HOLMAN GLOBAL GROUP", JR(16), DIM, 5 * S)

    out = OUT / "claridad-regalo-story-9x16.png"
    img.resize((W // S, H // S), Image.LANCZOS).save(out, optimize=True)
    print(out)


if __name__ == "__main__":
    build()
