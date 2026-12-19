#!/usr/bin/env python3
"""Draws the demo desktop's wallpapers: quiet snow hills at night, by day and at dusk.

Original artwork, generated so it stays crisp at any size. Soft gradients and a few pines,
calm enough that the windows and the snow in front stay the subject.

usage: python3 tools/wallpaper.py   (writes assets/wallpaper-*.svg)
"""
import random
from pathlib import Path

W, H = 1600, 1000

PALETTES = {
    'night': dict(
        sky=['#05081a', '#0b1334', '#1a2a5c', '#31477f'], glow='#7f9be0', disc='#e9eefc', stars=90,
        ridges=[('#3a4f86', '#263a6c'), ('#27396b', '#172449'), ('#6f83b6', '#3c4e82'), ('#b4c2e4', '#6a7cac')],
        pine=['#111d42', '#0a1230']),
    'day': dict(
        sky=['#4d86cf', '#77a9e0', '#a9cdef', '#dcecf9'], glow='#ffffff', disc='#fffdf4', stars=0,
        ridges=[('#b9d3ee', '#8fb3db'), ('#8fb2da', '#6a92c2'), ('#e4eefa', '#b4cae6'), ('#ffffff', '#cfe0f3')],
        pine=['#3d6591', '#2c5079']),
    'dusk': dict(
        sky=['#1c1f4a', '#4a3b72', '#a4628a', '#efa98c'], glow='#ffc9a0', disc='#fff0dc', stars=30,
        ridges=[('#8a679c', '#634e85'), ('#5d4a80', '#3c3263'), ('#b9a3c6', '#74649a'), ('#e8d9e6', '#a593bb')],
        pine=['#2c244c', '#1d1838']),
}

# Each ridge: the height at evenly spaced points from left to right, lowest in the middle
# so the windows have open sky behind them.
RIDGES = [
    [600, 520, 610, 668, 640, 694, 600, 540, 620],
    [690, 640, 700, 752, 780, 742, 690, 700, 650],
    [760, 790, 836, 850, 826, 860, 846, 790, 760],
    [910, 880, 900, 934, 950, 926, 908, 882, 900],
]


def n(value):
    return f'{value:.1f}'.rstrip('0').rstrip('.')


def heights(ridge):
    step = W / (len(ridge) - 1)
    return [(i * step, y) for i, y in enumerate(ridge)]


def smooth(points):
    """A closed hill through `points`, as Catmull-Rom curves."""
    d = f'M0 {H}L{n(points[0][0])} {n(points[0][1])}'
    for i in range(len(points) - 1):
        p0 = points[max(i - 1, 0)]
        p1, p2 = points[i], points[i + 1]
        p3 = points[min(i + 2, len(points) - 1)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f'C{n(c1[0])} {n(c1[1])} {n(c2[0])} {n(c2[1])} {n(p2[0])} {n(p2[1])}'
    return d + f'L{W} {H}Z'


def ground(points, x):
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if x0 <= x <= x1:
            t = (x - x0) / (x1 - x0)
            return y0 + (y1 - y0) * t * t * (3 - 2 * t)
    return points[-1][1]


def pine(x, foot, height, fill):
    """A slim fir: four tiers, widening downward."""
    tiers = 4
    left, right = [], []
    for i in range(tiers):
        low = foot - height + height * (i + 1) / tiers
        wide = height * (0.09 + 0.055 * i)
        right += [(x + wide, low), (x + wide * 0.45, low - height * 0.035)]
        left += [(x - wide, low), (x - wide * 0.45, low - height * 0.035)]
    points = [(x, foot - height), *right[:-1], *reversed(left[:-1])]
    d = 'M' + 'L'.join(f'{n(px)} {n(py)}' for px, py in points) + 'Z'
    return f'<path fill="{fill}" d="{d}"/>'


def grove(rng, points, centre, count, tall, fill):
    trees = []
    for _ in range(count):
        x = centre + rng.gauss(0, 58)
        trees.append(pine(x, ground(points, max(0, min(W, x))) + 14, tall * rng.uniform(0.55, 1.1), fill))
    return ''.join(trees)


def draw(name, look):
    rng = random.Random(7)
    sky = ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in zip((0, 0.28, 0.52, 0.7), look['sky']))
    defs = [f'<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">{sky}</linearGradient>',
            f'<radialGradient id="glow"><stop offset="0" stop-color="{look["glow"]}" stop-opacity="0.55"/>'
            f'<stop offset="1" stop-color="{look["glow"]}" stop-opacity="0"/></radialGradient>']
    for i, (top, bottom) in enumerate(look['ridges']):
        defs.append(f'<linearGradient id="r{i}" x1="0" y1="0" x2="0" y2="1">'
                    f'<stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bottom}"/></linearGradient>')
    body = [f'<rect width="{W}" height="{H}" fill="url(#sky)"/>']
    for _ in range(look['stars']):
        body.append(f'<circle cx="{n(rng.uniform(0, W))}" cy="{n(rng.uniform(0, 440))}" r="{n(rng.uniform(0.7, 1.7))}" '
                    f'fill="#fff" opacity="{n(rng.uniform(0.25, 0.8))}"/>')
    body.append('<circle cx="760" cy="250" r="230" fill="url(#glow)"/>')
    body.append(f'<circle cx="760" cy="250" r="34" fill="{look["disc"]}"/>')
    for i, ridge in enumerate(RIDGES):
        points = heights(ridge)
        body.append(f'<path fill="url(#r{i})" d="{smooth(points)}"/>')
        if i == 1:
            body.append(grove(rng, points, 140, 9, 100, look['pine'][0]))
            body.append(grove(rng, points, 1470, 10, 110, look['pine'][0]))
        if i == 2:
            body.append(grove(rng, points, 40, 6, 150, look['pine'][1]))
            body.append(grove(rng, points, 1580, 6, 140, look['pine'][1]))
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMax slice">'
           f'<defs>{"".join(defs)}</defs>{"".join(body)}</svg>\n')
    out = Path(__file__).resolve().parent.parent / 'assets' / f'wallpaper-{name}.svg'
    out.write_text(svg)
    print(out.name, len(svg), 'bytes')


for name, look in PALETTES.items():
    draw(name, look)
