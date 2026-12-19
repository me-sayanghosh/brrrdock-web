#!/usr/bin/env python3
"""Draws the demo desktop's wallpapers: a winter valley at dusk, by day and at night.

Original flat vector artwork, generated so it stays crisp at any size.
usage: python3 tools/wallpaper.py   (writes assets/wallpaper-*.svg)
"""
import math
import random
from pathlib import Path

W, H = 1600, 1000

PALETTES = {
    'dusk': dict(
        sky=['#26478a', '#4f6fb4', '#a893c4', '#f4b9a4', '#ffd9ae'],
        sun='#fff1d6', cloud=['#f7c9bd', '#d8a9bd'], far=['#7d7fb5', '#e9d8e8'], mid=['#545f99', '#d3d4ee'],
        lake=['#8e9ccb', '#f6cdb6'], line='#39477a', hill=['#e9edfb', '#b9c3e6'], near=['#f6f8ff', '#ccd6f2'],
        pine=['#1f3d5c', '#2c5270'], snow='#eef3ff', wall=['#7a4a3c', '#5e372f'], roof='#4a2b2d',
        lit='#ffd27a', stars=0),
    'day': dict(
        sky=['#2f74c9', '#55a0e0', '#83c3ee', '#b9def7', '#e6f3fd'],
        sun='#fffdf0', cloud=['#ffffff', '#d5e8fa'], far=['#7ea2cf', '#eef6ff'], mid=['#4f79ad', '#e3eefb'],
        lake=['#76b0de', '#e6f4ff'], line='#2f5d82', hill=['#f4f9ff', '#c4daf2'], near=['#ffffff', '#d5e7f8'],
        pine=['#14503f', '#1f6b52'], snow='#ffffff', wall=['#a4553a', '#83402d'], roof='#5d3330',
        lit='#ffe3a1', stars=0),
    'night': dict(
        sky=['#060b22', '#0d1a45', '#1b2f68', '#34508c', '#5a72a8'],
        sun='#eef2ff', cloud=['#27396e', '#1d2c5c'], far=['#263667', '#8d9ccb'], mid=['#1b2a55', '#7282b5'],
        lake=['#24396e', '#5d74ad'], line='#0f1a3a', hill=['#7f91c2', '#4f639b'], near=['#a3b3dc', '#6c80b6'],
        pine=['#0b1a2e', '#132a42'], snow='#c9d5f4', wall=['#4a2f33', '#352129'], roof='#241820',
        lit='#ffc861', stars=130),
}


def n(value):
    return f'{value:.1f}'.rstrip('0').rstrip('.')


def path(points, fill, extra=''):
    d = 'M' + ' L'.join(f'{n(x)} {n(y)}' for x, y in points) + 'Z'
    return f'<path fill="{fill}" d="{d}"{extra}/>'


def range_of_peaks(rng, base, peaks, rock, snow):
    """A jagged range with a snow cap on every summit."""
    outline = [(0, H), (0, base)]
    caps = []
    previous = (0, base)
    for i, (x, y) in enumerate(peaks):
        nxt = peaks[i + 1] if i + 1 < len(peaks) else (W, base)
        valley = ((x + nxt[0]) / 2, max(y, nxt[1]) + rng.uniform(60, 110))
        outline += [(x, y), valley]
        depth = rng.uniform(0.34, 0.5)
        left = (x + (previous[0] - x) * depth, y + (previous[1] - y) * depth)
        right = (x + (valley[0] - x) * depth, y + (valley[1] - y) * depth)
        ragged = []
        for step in range(1, 6):
            t = step / 6
            ragged.append((right[0] + (left[0] - right[0]) * t, right[1] + (left[1] - right[1]) * t + (18 if step % 2 else -8)))
        caps.append(path([(x, y), right, *ragged, left], snow))
        previous = valley
    outline += [(W, base), (W, H)]
    return path(outline, rock) + ''.join(caps)


def pine(x, ground, height, p, rng):
    """A tiered pine with snow resting on each tier."""
    out = [f'<rect x="{n(x - height * 0.025)}" y="{n(ground - height * 0.14)}" width="{n(height * 0.05)}" height="{n(height * 0.16)}" fill="{p["roof"]}"/>']
    tiers = 4
    for i in range(tiers):
        base = ground - height * 0.1 - i * height * 0.19
        top = base - height * 0.34
        half = height * (0.27 - i * 0.045)
        colour = p['pine'][i % 2]
        out.append(path([(x - half, base), (x, top), (x + half, base), (x + half * 0.45, base - height * 0.035), (x, base), (x - half * 0.5, base - height * 0.03)], colour))
        out.append(path([(x, top), (x + half * 0.5, top + height * 0.17), (x + half * 0.22, top + height * 0.135),
                         (x + half * 0.02, top + height * 0.19), (x - half * 0.25, top + height * 0.13),
                         (x - half * 0.5, top + height * 0.17)], p['snow']))
    return ''.join(out)


def window(x, y, w, h, p):
    return (f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}" rx="3" fill="{p["lit"]}"/>'
            f'<path stroke="{p["roof"]}" stroke-width="{n(max(1.5, w * 0.08))}" fill="none" d="M{n(x + w / 2)} {n(y)}v{n(h)}M{n(x)} {n(y + h / 2)}h{n(w)}"/>')


def cabin(x, ground, s, p, garland=False):
    """A log cabin, gable toward us, with a snowed roof, lit windows and a smoking chimney."""
    w, h, rise = 170 * s, 100 * s, 86 * s
    top = ground - h
    peak = (x + w / 2, top - rise)
    out = []
    chimney = x + w * 0.72
    out.append(f'<rect x="{n(chimney)}" y="{n(top - rise * 0.85)}" width="{n(24 * s)}" height="{n(rise * 0.6)}" fill="{p["wall"][1]}"/>')
    out.append(f'<rect x="{n(chimney - 4 * s)}" y="{n(top - rise * 0.85 - 9 * s)}" width="{n(32 * s)}" height="{n(11 * s)}" rx="{n(5 * s)}" fill="{p["snow"]}"/>')
    for i, (dx, dy, r) in enumerate([(12, -30, 11), (26, -52, 15), (46, -76, 19), (72, -96, 22)]):
        out.append(f'<circle cx="{n(chimney + dx * s)}" cy="{n(top - rise * 0.85 + dy * s)}" r="{n(r * s)}" fill="{p["cloud"][0]}" opacity="{n(0.75 - i * 0.15)}"/>')
    out.append(path([(x, ground), (x, top), peak, (x + w, top), (x + w, ground)], p['wall'][0]))
    for i in range(1, 9):
        y = ground - i * 13 * s
        out.append(f'<path stroke="{p["wall"][1]}" stroke-width="{n(2.4 * s)}" d="M{n(x + 2)} {n(y)}h{n(w - 4) if y > top else 0}"/>')
    over = 22 * s
    roof = [(x - over, top + 8 * s), peak, (x + w + over, top + 8 * s), (x + w + over, top + 22 * s), (peak[0], peak[1] + 18 * s), (x - over, top + 22 * s)]
    out.append(path(roof, p['roof']))
    drift = [(x - over - 4 * s, top + 10 * s), (peak[0], peak[1] - 16 * s), (x + w + over + 4 * s, top + 10 * s),
             (x + w + over - 8 * s, top + 12 * s), (peak[0], peak[1] + 4 * s), (x - over + 8 * s, top + 12 * s)]
    out.append(path(drift, p['snow']))
    door_w, door_h = 36 * s, 56 * s
    out.append(f'<rect x="{n(x + w / 2 - door_w / 2)}" y="{n(ground - door_h)}" width="{n(door_w)}" height="{n(door_h)}" rx="{n(5 * s)}" fill="{p["roof"]}"/>')
    out.append(f'<circle cx="{n(x + w / 2)}" cy="{n(ground - door_h * 0.66)}" r="{n(9 * s)}" fill="none" stroke="#2f7d55" stroke-width="{n(5 * s)}"/>')
    out.append(f'<circle cx="{n(x + w / 2)}" cy="{n(ground - door_h * 0.66 + 9 * s)}" r="{n(3.2 * s)}" fill="#d63a34"/>')
    out.append(window(x + 18 * s, ground - 66 * s, 34 * s, 36 * s, p))
    out.append(window(x + w - 52 * s, ground - 66 * s, 34 * s, 36 * s, p))
    out.append(window(peak[0] - 15 * s, top - rise * 0.42, 30 * s, 28 * s, p))
    if garland:
        colours = ['#ff4d45', '#ffc23d', '#38c76a', '#4c9bff']
        for i in range(13):
            t = i / 12
            gx = x - over + 6 * s + (w + over * 2 - 12 * s) * t
            gy = top + 30 * s + math.sin(t * math.pi * 3) ** 2 * 9 * s
            out.append(f'<circle cx="{n(gx)}" cy="{n(gy)}" r="{n(4.6 * s)}" fill="{colours[i % 4]}"/>')
    out.append(f'<ellipse cx="{n(peak[0])}" cy="{n(ground + 3 * s)}" rx="{n(w * 0.72)}" ry="{n(13 * s)}" fill="{p["near"][0]}"/>')
    return ''.join(out)


def cloud(x, y, s, colour, shade):
    body = [(0, 0, 34), (40, -16, 44), (92, -4, 36), (128, 8, 24), (-32, 10, 22)]
    out = [f'<g transform="translate({n(x)} {n(y)}) scale({n(s)})">']
    out.append(f'<rect x="-52" y="12" width="204" height="24" rx="12" fill="{shade}"/>')
    out += [f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{colour}"/>' for cx, cy, r in body]
    out.append(f'<rect x="-44" y="6" width="188" height="24" rx="12" fill="{colour}"/></g>')
    return ''.join(out)


def draw(name, p):
    rng = random.Random(7)  # the same valley at every hour
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMax slice">']
    stops = ''.join(f'<stop offset="{n(o)}" stop-color="{c}"/>' for o, c in zip([0, 0.22, 0.42, 0.56, 0.66], p['sky']))
    out.append(f'<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1">{stops}</linearGradient>')
    for key in ('lake', 'hill', 'near'):
        out.append(f'<linearGradient id="{key}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{p[key][0]}"/><stop offset="1" stop-color="{p[key][1]}"/></linearGradient>')
    out.append(f'</defs><rect width="{W}" height="{H}" fill="url(#s)"/>')
    for _ in range(p['stars']):
        out.append(f'<circle cx="{n(rng.uniform(0, W))}" cy="{n(rng.uniform(0, 420))}" r="{n(rng.uniform(0.8, 2.2))}" fill="#fff" opacity="{n(rng.uniform(0.35, 0.95))}"/>')
    out.append(f'<circle cx="820" cy="250" r="54" fill="{p["sun"]}"/>')
    if name == 'night':
        out.append(f'<circle cx="846" cy="233" r="47" fill="{p["sky"][1]}"/>')
    for x, y, s in [(170, 210, 1.15), (540, 130, 0.8), (1050, 300, 0.95), (1430, 150, 1.0), (420, 360, 0.6)]:
        out.append(cloud(x, y, s, *p['cloud']))

    out.append(range_of_peaks(rng, 620, [(150, 400), (430, 330), (700, 470), (1010, 345), (1290, 440), (1500, 370)], *p['far']))
    out.append(range_of_peaks(rng, 670, [(60, 540), (330, 470), (560, 560), (870, 505), (1130, 580), (1410, 485)], *p['mid']))

    # The lake, and what it mirrors.
    out.append(f'<rect y="650" width="{W}" height="120" fill="url(#lake)"/>')
    for _ in range(46):
        x, y, w = rng.uniform(0, W), rng.uniform(664, 752), rng.uniform(30, 130)
        out.append(f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="3" rx="1.5" fill="{p["snow"]}" opacity="{n(rng.uniform(0.18, 0.55))}"/>')
    x = -20
    while x < W + 20:
        h = rng.uniform(20, 56)
        out.append(path([(x - h * 0.28, 668), (x, 668 - h), (x + h * 0.28, 668)], p['line']))
        x += rng.uniform(9, 20)

    out.append('<path fill="url(#hill)" d="M0 740 C170 690 330 735 500 748 S820 708 1010 738 S1390 700 1600 722 V1000 H0Z"/>')
    for x, ground, h in [(70, 752, 92), (120, 760, 66), (545, 764, 74), (590, 770, 104), (640, 766, 60), (1005, 752, 88), (1048, 758, 58), (1530, 738, 110), (1480, 744, 70)]:
        out.append(pine(x, ground, h, p, rng))
    out.append(cabin(700, 800, 0.62, p))
    out.append(cabin(845, 778, 0.46, p))

    out.append('<path fill="url(#near)" d="M0 842 C210 790 420 868 690 860 S1010 800 1230 832 S1500 850 1600 815 V1000 H0Z"/>')
    out.append(cabin(1150, 862, 1.22, p, garland=True))
    for x, ground, h in [(1455, 884, 250), (1560, 905, 320), (1075, 866, 150), (210, 880, 270), (100, 912, 340), (300, 884, 170)]:
        out.append(pine(x, ground, h, p, rng))
    # A rail fence running down to the cabin.
    posts = [(430 + i * 74, 905 - math.sin(i / 7 * math.pi) * 26) for i in range(8)]
    for offset in (-34, -18):
        d = 'M' + ' L'.join(f'{n(x)} {n(y + offset)}' for x, y in posts)
        out.append(f'<path fill="none" stroke="{p["wall"][1]}" stroke-width="6" d="{d}"/>')
    for x, y in posts:
        out.append(f'<rect x="{n(x - 6)}" y="{n(y - 46)}" width="12" height="52" rx="3" fill="{p["wall"][0]}"/><rect x="{n(x - 9)}" y="{n(y - 52)}" width="18" height="10" rx="5" fill="{p["snow"]}"/>')
    out.append('<path fill="url(#near)" d="M0 935 C300 900 620 955 900 942 S1330 905 1600 940 V1000 H0Z"/>')
    out.append('</svg>')
    return ''.join(out)


if __name__ == '__main__':
    assets = Path(__file__).resolve().parent.parent / 'assets'
    for name, palette in PALETTES.items():
        (assets / f'wallpaper-{name}.svg').write_text(draw(name, palette))
        print(f'wallpaper-{name}.svg', (assets / f'wallpaper-{name}.svg').stat().st_size, 'bytes')
