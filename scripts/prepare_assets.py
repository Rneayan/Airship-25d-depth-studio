#!/usr/bin/env python3
"""
Prepare RGBA layered PNGs and companion depth maps from raw AI-generated 16:9 images.
Pure-Pillow implementation (no numpy dependency).
"""

import math
import os
from pathlib import Path
from PIL import Image, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets" / "raw"
OUT_DIR = ROOT / "assets"
TARGET_SIZE = (1280, 720)


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    if edge1 == edge0:
        return 0.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def chroma_key_to_rgba(img: Image.Image, hi_excess: int = 46, lo_excess: int = 16) -> Image.Image:
    """
    Convert a chroma-key green (#00FF00) background image to clean RGBA with despill.
    Zeroes out RGB on fully transparent pixels to prevent bilinear green-fringe bleed.
    """
    rgb = img.convert("RGB").resize(TARGET_SIZE, Image.Resampling.LANCZOS)
    w, h = rgb.size
    raw_bytes = rgb.tobytes()
    out_bytes = bytearray(w * h * 4)

    for i in range(0, len(raw_bytes), 3):
        r = raw_bytes[i]
        g = raw_bytes[i + 1]
        b = raw_bytes[i + 2]
        max_rb = r if r > b else b
        g_excess = g - max_rb

        if g > 55 and g_excess >= hi_excess:
            alpha = 0
        elif g > 55 and g_excess > lo_excess:
            t = 1.0 - smoothstep(lo_excess, hi_excess, float(g_excess))
            alpha = int(round(255.0 * t))
        else:
            alpha = 255

        # Despill greenish edge & bounce reflections
        if g > max_rb and g > 40:
            spill_t = smoothstep(5.0, 28.0, float(g_excess))
            target_g = int(max_rb * 0.95)
            g = int(round(g * (1.0 - spill_t) + target_g * spill_t))

        j = (i // 3) * 4
        if alpha == 0:
            out_bytes[j] = 0
            out_bytes[j + 1] = 0
            out_bytes[j + 2] = 0
            out_bytes[j + 3] = 0
        else:
            out_bytes[j] = r
            out_bytes[j + 1] = g
            out_bytes[j + 2] = b
            out_bytes[j + 3] = alpha

    rgba = Image.frombytes("RGBA", (w, h), bytes(out_bytes))

    # Clean 1px isolated chroma specks in alpha channel
    r_ch, g_ch, b_ch, a_ch = rgba.split()
    a_med = a_ch.filter(ImageFilter.MedianFilter(size=3))
    # Keep crisp details while suppressing isolated pinholes/dots
    a_bytes = bytearray(a_ch.tobytes())
    m_bytes = a_med.tobytes()
    for idx in range(len(a_bytes)):
        if a_bytes[idx] < 24 and m_bytes[idx] == 0:
            a_bytes[idx] = 0
        elif a_bytes[idx] > 235 and m_bytes[idx] == 255:
            a_bytes[idx] = 255
        else:
            a_bytes[idx] = int(0.65 * a_bytes[idx] + 0.35 * m_bytes[idx])

    a_clean = Image.frombytes("L", (w, h), bytes(a_bytes))
    return Image.merge("RGBA", (r_ch, g_ch, b_ch, a_clean))


def generate_bg_depth(bg_img: Image.Image) -> Image.Image:
    """
    Generate a 1-point perspective tunnel depth map:
    bright (near) at outer perimeter, dark (deep) at center vanishing point,
    subtly modulated by image luminance for architectural relief.
    """
    w, h = TARGET_SIZE
    lum = bg_img.convert("L").resize(TARGET_SIZE, Image.Resampling.LANCZOS)
    lum_blur = lum.filter(ImageFilter.GaussianBlur(radius=4))
    lum_bytes = lum_blur.tobytes()

    cx = w * 0.5
    cy = h * 0.5
    out = bytearray(w * h)

    for y in range(h):
        dy = (y - cy) / (h * 0.5)
        dy2 = dy * dy
        row_off = y * w
        for x in range(w):
            dx = (x - cx) / (w * 0.5)
            dist = math.sqrt(dx * dx + dy2)
            radial = min(1.0, dist / 1.15)
            radial_curved = math.pow(radial, 0.85)
            l_val = lum_bytes[row_off + x] / 255.0
            val = radial_curved * 0.82 + l_val * 0.18
            out[row_off + x] = max(0, min(255, int(round(val * 255.0))))

    return Image.frombytes("L", (w, h), bytes(out))


def generate_subject_depth(rgba_img: Image.Image) -> Image.Image:
    """
    Generate a smooth volumetric depth map for a cutout hero RGBA layer:
    center mass bulges forward (bright), silhouette edges taper smoothly.
    """
    w, h = rgba_img.size
    alpha = rgba_img.split()[3]
    blur_wide = alpha.filter(ImageFilter.GaussianBlur(radius=34))
    blur_mid = alpha.filter(ImageFilter.GaussianBlur(radius=12))

    a_b = alpha.tobytes()
    bw_b = blur_wide.tobytes()
    bm_b = blur_mid.tobytes()
    out = bytearray(w * h)

    for i in range(len(a_b)):
        # Smooth volumetric core bulge + soft boundary extension
        core = (bw_b[i] * 0.65 + bm_b[i] * 0.35) / 255.0
        mask = a_b[i] / 255.0
        # Keep non-zero gradual slope near edges to prevent geometry spikes
        val = (0.35 + 0.65 * core) * (0.45 * mask + 0.55 * (bm_b[i] / 255.0))
        out[i] = max(0, min(255, int(round(val * 255.0))))

    return Image.frombytes("L", (w, h), bytes(out)).filter(ImageFilter.GaussianBlur(radius=4))


def process_scene(scene_name: str, layer_map: dict):
    raw_scene = RAW_DIR / scene_name
    out_scene = OUT_DIR / scene_name
    out_scene.mkdir(parents=True, exist_ok=True)

    bg_raw_path = raw_scene / layer_map["bg"]
    if bg_raw_path.exists():
        bg_img = Image.open(bg_raw_path).convert("RGBA").resize(TARGET_SIZE, Image.Resampling.LANCZOS)
        bg_img.save(out_scene / "bg_tunnel.png", "PNG")
        bg_depth = generate_bg_depth(bg_img)
        bg_depth.save(out_scene / "bg_depth.png", "PNG")
        print(f"[{scene_name}] Saved bg_tunnel.png & bg_depth.png")
    else:
        print(f"[{scene_name}] MISSING {bg_raw_path}")

    for raw_name, out_name, make_depth in layer_map["cutouts"]:
        raw_path = raw_scene / raw_name
        if not raw_path.exists():
            print(f"[{scene_name}] MISSING {raw_path}")
            continue
        raw_img = Image.open(raw_path)
        rgba = chroma_key_to_rgba(raw_img)
        rgba.save(out_scene / out_name, "PNG")
        print(f"[{scene_name}] Saved {out_name}")

        if make_depth:
            subj_depth = generate_subject_depth(rgba)
            subj_depth.save(out_scene / "subject_depth.png", "PNG")
            print(f"[{scene_name}] Saved subject_depth.png")


def main():
    scenes = {
        "clockwork": {
            "bg": "bg_tunnel_raw.png",
            "cutouts": [
                ("ring_gears_raw.png", "ring_gears.png", False),
                ("subject_airship_raw.png", "subject_airship.png", True),
                ("fg_blueprints_raw.png", "fg_blueprints.png", False),
            ],
        },
        "film_archive": {
            "bg": "bg_tunnel_raw.png",
            "cutouts": [
                ("ring_films_raw.png", "ring_films.png", False),
                ("subject_camera_raw.png", "subject_camera.png", True),
                ("fg_filmstrip_raw.png", "fg_filmstrip.png", False),
            ],
        },
    }

    for scene_name, layer_map in scenes.items():
        process_scene(scene_name, layer_map)


if __name__ == "__main__":
    main()
