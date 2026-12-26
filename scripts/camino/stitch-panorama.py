#!/usr/bin/env python3
"""Project six square 90-degree Horizon captures onto a 360×180 equirectangular image."""

import argparse
import json
from pathlib import Path
import subprocess

import numpy as np


# Each face was captured with yaw increasing to the viewer's right, with yaw 0 on the poles.
FACES = {
    "south": ((0, 0, 1), (-1, 0, 0), (0, 1, 0)),
    "west": ((-1, 0, 0), (0, 0, -1), (0, 1, 0)),
    "north": ((0, 0, -1), (1, 0, 0), (0, 1, 0)),
    "east": ((1, 0, 0), (0, 0, 1), (0, 1, 0)),
    "up": ((0, 1, 0), (-1, 0, 0), (0, 0, -1)),
    "down": ((0, -1, 0), (-1, 0, 0), (0, 0, 1)),
}


def read_image(path: Path) -> np.ndarray:
    probe = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "stream=width,height", "-of", "json", str(path),
    ])
    size = json.loads(probe)["streams"][0]
    if size["width"] != size["height"]:
        raise ValueError(f"The Horizon capture must be square: {path}")
    raw = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(path), "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
    ])
    return np.frombuffer(raw, dtype=np.uint8).reshape(size["height"], size["width"], 3)


def sample(image: np.ndarray, u: np.ndarray, v: np.ndarray) -> np.ndarray:
    extent = image.shape[0]
    x = np.clip(u * extent - 0.5, 0, extent - 1)
    y = np.clip(v * extent - 0.5, 0, extent - 1)
    x0 = x.astype(int)
    y0 = y.astype(int)
    x1 = np.minimum(x0 + 1, extent - 1)
    y1 = np.minimum(y0 + 1, extent - 1)
    dx = (x - x0)[:, None]
    dy = (y - y0)[:, None]
    top = image[y0, x0] * (1 - dx) + image[y0, x1] * dx
    bottom = image[y1, x0] * (1 - dx) + image[y1, x1] * dx
    return np.rint(top * (1 - dy) + bottom * dy).astype(np.uint8)


def stitch(folder: Path, width: int) -> np.ndarray:
    height = width // 2
    longitude = ((np.arange(width, dtype=np.float32) + 0.5) / width - 0.5) * (2 * np.pi)
    latitude = (0.5 - (np.arange(height, dtype=np.float32) + 0.5) / height) * np.pi
    rays = np.stack(np.broadcast_arrays(
        -np.sin(longitude)[None, :] * np.cos(latitude)[:, None],
        np.sin(latitude)[:, None],
        np.cos(longitude)[None, :] * np.cos(latitude)[:, None],
    ), axis=-1)
    dominant = np.abs(rays).argmax(axis=-1)
    result = np.empty((height, width, 3), dtype=np.uint8)

    for face, (forward, right, up) in FACES.items():
        axis = next(index for index, number in enumerate(forward) if number)
        mask = (dominant == axis) & (rays[:, :, axis] * forward[axis] > 0)
        vectors = rays[mask]
        depth = np.abs(vectors[:, axis])
        result[mask] = sample(
            read_image(folder / f"{face}.png"),
            0.5 + 0.5 * (vectors @ right) / depth,
            0.5 - 0.5 * (vectors @ up) / depth,
        )
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("faces", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--width", type=int, default=3072)
    args = parser.parse_args()
    if args.width < 2 or args.width % 2:
        parser.error("--width must be a positive even integer")
    result = stitch(args.faces, args.width)
    height, width, _ = result.shape
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-video_size", f"{width}x{height}",
        "-i", "-", "-frames:v", "1", "-q:v", "2", str(args.output),
    ], input=result.tobytes(), check=True)


if __name__ == "__main__":
    main()
