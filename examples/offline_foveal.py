#!/usr/bin/env python3
"""Bake a gaze-contingent composite of two images for a *fixed* fixation point.

This is the offline / print analogue of the real-time engine: given a
"peripheral" image (the one meant to be seen) and a "foveal" decoy, it blends
them under a Gaussian foveal mask centered on a chosen gaze point, and also
applies periphery-appropriate degradation to the foveal region.

Because the fixation is baked in, the effect only "works" if the viewer actually
looks at the marked point — useful for posters, illusions, and stills that
document the technique.

Usage:
    python offline_foveal.py PERIPHERY FOVEA OUT [gx gy] [--radius R]

    PERIPHERY   image shown in the periphery (the real artwork)
    FOVEA       decoy shown where the eye fixates
    OUT         output path
    gx gy       gaze center, normalized 0..1 (default 0.5 0.5), origin TOP-left
    --radius    foveal radius as a fraction of image height (default 0.14)

Requires: pillow, numpy   (pip install pillow numpy)
"""

import argparse
import numpy as np
from PIL import Image, ImageFilter


def load_rgb(path, size):
    img = Image.open(path).convert("RGB").resize(size, Image.LANCZOS)
    return np.asarray(img).astype(np.float32) / 255.0


def gaussian_foveal_mask(h, w, gx, gy, radius_frac):
    """1.0 at the gaze center, 0.0 in the far periphery. Aspect-corrected."""
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    u = xs / w
    v = ys / h
    aspect = w / h
    dx = (u - gx) * aspect
    dy = v - gy
    sigma = max(radius_frac, 1e-3)
    d2 = dx * dx + dy * dy
    return np.exp(-d2 / (2.0 * sigma * sigma))[..., None]  # (h,w,1)


def peripheral_color_collapse(rgb, amount):
    """Keep luminance + blue/yellow, crush red/green — how color dies off-axis."""
    luma = rgb @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    luma = luma[..., None]
    by = (rgb[..., 2:3] - luma) - (rgb[..., 0:1] + rgb[..., 1:2] - 2 * luma) * 0.5
    desat = luma + np.array([-0.15, -0.15, 0.30], dtype=np.float32) * by
    return rgb * (1 - amount) + desat * amount


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("periphery")
    ap.add_argument("fovea")
    ap.add_argument("out")
    ap.add_argument("gx", nargs="?", type=float, default=0.5)
    ap.add_argument("gy", nargs="?", type=float, default=0.5)
    ap.add_argument("--radius", type=float, default=0.14,
                    help="foveal radius as fraction of image height")
    args = ap.parse_args()

    # Match output size to the periphery image.
    with Image.open(args.periphery) as im:
        size = im.size  # (w, h)
    w, h = size

    periphery = load_rgb(args.periphery, size)
    fovea = load_rgb(args.fovea, size)

    # Periphery is low-acuity: blur the "real" image so it only reads as coarse
    # pattern (blur applied to the array via PIL for a clean separable kernel).
    per_img = Image.fromarray((periphery * 255).astype(np.uint8))
    per_blur = np.asarray(per_img.filter(ImageFilter.GaussianBlur(radius=max(w, h) * 0.004)))
    periphery = per_blur.astype(np.float32) / 255.0

    mask = gaussian_foveal_mask(h, w, args.gx, args.gy, args.radius)  # 1 at gaze

    # Color survives in the periphery and collapses toward the fovea, so drive
    # the collapse amount by the foveal mask.
    periphery = peripheral_color_collapse(periphery, mask * 0.6)

    out = periphery * (1.0 - mask) + fovea * mask
    out = np.clip(out, 0.0, 1.0)

    # Mark the intended fixation with a subtle crosshair so viewers know where
    # to look (remove for a "pure" piece).
    cx, cy = int(args.gx * w), int(args.gy * h)
    out[max(cy - 8, 0):cy + 8, cx, :] = 0.6
    out[cy, max(cx - 8, 0):cx + 8, :] = 0.6

    Image.fromarray((out * 255).astype(np.uint8)).save(args.out)
    print(f"wrote {args.out}  ({w}x{h}, gaze=({args.gx:.2f},{args.gy:.2f}), "
          f"radius={args.radius})")


if __name__ == "__main__":
    main()
