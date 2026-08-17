#!/usr/bin/env python3
"""Generiert die PWA-Icons fuer den Review-Link Generator.
Einmalig lokal ausgefuehrt, Ergebnis wird als PNG ins icons/-Verzeichnis committet.
"""
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "icons")
os.makedirs(OUT, exist_ok=True)

INK = (23, 37, 53, 255)        # dunkles Tintenblau
PETROL = (58, 110, 106, 255)   # gedecktes Petrol
WHITE = (255, 255, 255, 255)

FONT_BOLD = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"


def draw_mark(size, safe_ratio):
    """Zeichnet das Icon-Motiv (Wortmarke 'RL' + Petrol-Balken) auf Groesse `size`.
    safe_ratio steuert, wie viel Rand fuer maskierbare Icons frei bleibt."""
    img = Image.new("RGBA", (size, size), INK)
    draw = ImageDraw.Draw(img)

    content = int(size * safe_ratio)
    offset = (size - content) // 2

    font_size = int(content * 0.52)
    font = ImageFont.truetype(FONT_BOLD, font_size)
    text = "RL"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = (size - tw) / 2 - bbox[0]
    ty = offset + content * 0.30 - bbox[1]
    draw.text((tx, ty), text, font=font, fill=WHITE)

    bar_h = max(2, int(content * 0.07))
    bar_w = int(content * 0.62)
    bar_x = (size - bar_w) / 2
    bar_y = offset + content * 0.66
    draw.rectangle([bar_x, bar_y, bar_x + bar_w, bar_y + bar_h], fill=PETROL)

    return img


def save_flat(img, path):
    """Speichert ohne Alphakanal (fuer apple-touch-icon, iOS ignoriert Transparenz)."""
    flat = Image.new("RGB", img.size, INK[:3])
    flat.paste(img, mask=img.split()[3])
    flat.save(path, "PNG")


icon_192 = draw_mark(192, safe_ratio=0.86)
icon_192.save(os.path.join(OUT, "icon-192.png"))

icon_512 = draw_mark(512, safe_ratio=0.86)
icon_512.save(os.path.join(OUT, "icon-512.png"))

# Maskable: mehr Sicherheitsabstand, da OS ggf. Kreis/Rundung zuschneidet
icon_512_maskable = draw_mark(512, safe_ratio=0.62)
icon_512_maskable.save(os.path.join(OUT, "icon-512-maskable.png"))

# Apple Touch Icon: iOS rundet selbst ab, ignoriert Alpha -> flach speichern
icon_180 = draw_mark(180, safe_ratio=0.86)
save_flat(icon_180, os.path.join(OUT, "apple-touch-icon-180.png"))

print("Icons erzeugt in", os.path.abspath(OUT))
for f in sorted(os.listdir(OUT)):
    print(" -", f)
