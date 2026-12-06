"""Build compact planner assets from the official LOLA Site04 TIFFs and LROC PDS IMG."""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFile


ROOT = Path(__file__).resolve().parents[1]
# A 7.5 km study crop inside Site04. Pixel coordinates refer to the original 5 m grid.
LEFT, TOP, SIDE = 700, 200, 1500
GRID = 35


def write_json(path, payload):
    path.write_text(json.dumps(payload, allow_nan=False, separators=(",", ":")) + "\n", encoding="utf-8")


def lola(path):
    with Image.open(path) as image:
        if image.size != (3200, 3200) or image.tag_v2[33550][:2] != (5, 5):
            raise ValueError(f"Unexpected Site04 grid in {path}")
        if image.tag_v2[33922][3:5] != (-9000, 1000):
            raise ValueError(f"Unexpected Site04 origin in {path}")
        # NASA publishes uncompressed, one-row strips. A prefix download is
        # sufficient if every strip touched by this crop is present.
        if image.tag_v2[259] != 1 or image.tag_v2[278] != 1:
            raise ValueError(f"Unexpected TIFF strip layout in {path}")
        last = TOP + SIDE - 1
        if path.stat().st_size < image.tag_v2[273][last] + image.tag_v2[279][last]:
            raise ValueError(f"Incomplete TIFF crop in {path}")
        ImageFile.LOAD_TRUNCATED_IMAGES = True
        return np.asarray(image.crop((LEFT, TOP, LEFT + SIDE, TOP + SIDE)))


def illumination(path):
    with path.open("rb") as file:
        label = file.read(9712)
        if b"WAC_POLE_ILL_TWI_SOUTH_100M" not in label or b'"v1.3"' not in label:
            raise ValueError("Unexpected illumination product")
        raster = np.fromfile(file, dtype="<f4").reshape(1214, 1214)
    # Both source products use south polar stereographic, lon 0, radius 1,737,400 m.
    east = -9000 + (LEFT + np.arange(SIDE) + 0.5) * 5
    north = 1000 - (TOP + np.arange(SIDE) + 0.5) * 5
    cols = np.floor(607 + east / 100).astype(int)
    rows = np.floor(607 - north / 100).astype(int)
    return raster[np.ix_(rows, cols)]


def footprint(slope, light, row, col, size):
    half = size // 10
    region = np.s_[row - half:row + half, col - half:col + half]
    grades = slope[region]
    measured = grades[np.isfinite(grades) & (grades >= 0) & (grades <= 90)]
    sun = light[region]
    has_light = np.all(np.isfinite(sun) & (sun >= 0) & (sun <= 100))
    return {
        "size": size, "cells": int(grades.size), "measured": int(measured.size),
        "within": [int(np.count_nonzero(measured <= limit)) for limit in range(31)],
        "illumination": round(float(sun.mean()), 2) if has_light else None,
    }


def candidate_centers(slope):
    """Sample each sector and retain three sector centers as comparison targets."""
    gentle = np.isfinite(slope) & (slope >= 0) & (slope <= 10)
    summed = np.pad(gentle.astype(np.int32), ((1, 0), (1, 0))).cumsum(0).cumsum(1)
    for row in range(3):
        for col in range(3):
            y = row * 500
            x = col * 500
            if row == col:
                yield y + 250, x + 250
                continue
            points = [(r, c) for r in range(y + 60, y + 450, 20) for c in range(x + 60, x + 450, 20)]
            yield max(points, key=lambda p: summed[p[0]+20, p[1]+20] - summed[p[0]-20, p[1]+20]
                      - summed[p[0]+20, p[1]-20] + summed[p[0]-20, p[1]-20])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="Directory containing slope.tif, surface.tif and light.img")
    args = parser.parse_args()
    files = [args.directory / name for name in ("slope.tif", "surface.tif", "light.img")]
    slope, surface = map(lola, files[:2])
    light = illumination(files[2])
    areas = []
    for row, col in candidate_centers(slope):
        areas.append({
            "id": f"Area {len(areas) + 1}", "east": -9000 + (LEFT + col) * 5,
            "north": 1000 - (TOP + row) * 5, "u": col / SIDE, "v": row / SIDE,
            "footprints": [footprint(slope, light, row, col, size) for size in (100, 200, 400)],
        })
    digest = hashlib.sha256()
    for crop in (slope, surface, light):
        digest.update(crop.astype("<f4").tobytes())
    digest.update(json.dumps(areas, separators=(",", ":")).encode())
    version = "Site04-WAC-v1.3-" + digest.hexdigest()[:10]
    write_json(ROOT / "src/main/resources/shackleton-survey.json", {
        "version": version, "width": SIDE * 5, "height": SIDE * 5, "areas": areas,
    })
    points = np.linspace(0, SIDE - 1, GRID).round().astype(int)
    sample = np.ix_(points, points)
    height = surface[sample]
    if not np.isfinite(height).all():
        raise ValueError("Terrain visualization crop has missing elevations")
    heights = (height - height.min()) / (height.max() - height.min())
    write_json(ROOT / "frontend/public/shackleton-terrain.json", {
        "version": version, "size": GRID, "elevation": np.round(heights, 4).flatten().tolist(),
        "slope": [round(float(value), 1) if np.isfinite(value) else None for value in slope[sample].flatten()],
        "illumination": [round(float(value), 1) if 0 <= value <= 100 else None for value in light[sample].flatten()],
    })
    # Illuminate the measured terrain from the northwest for the overhead view.
    dy, dx = np.gradient(surface, 5.0)
    shade = (0.72 + 0.48 * dx + 0.50 * dy) / np.sqrt(1 + dx * dx + dy * dy)
    relief = np.clip(67 + 172 * shade, 25, 245).astype(np.uint8)
    Image.fromarray(relief).resize((1000, 1000), Image.Resampling.LANCZOS).save(
        ROOT / "frontend/public/shackleton-relief.webp", quality=89
    )
    print(version, "prepared", len(areas), "candidate areas")


if __name__ == "__main__":
    main()
