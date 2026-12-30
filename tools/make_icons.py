"""Generate PNG toolbar icons for the extension using only the Python stdlib."""

import math
import pathlib
import struct
import zlib

BLUE = (26, 115, 232)
WHITE = (255, 255, 255)
RED = (234, 67, 53)
SCALE = 4  # supersampling factor


def clamp(value, low=0.0, high=1.0):
    return max(low, min(high, value))


def rounded_rect_sdf(x, y, x0, y0, x1, y1, radius):
    dx = max(x0 + radius - x, 0.0, x - (x1 - radius))
    dy = max(y0 + radius - y, 0.0, y - (y1 - radius))
    return math.hypot(dx, dy) - radius


def segment_distance(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    t = clamp((wx * vx + wy * vy) / (vx * vx + vy * vy))
    return math.hypot(px - (ax + t * vx), py - (ay + t * vy))


def coverage(sdf):
    """Approximate anti-aliased coverage for a signed distance in normalized units."""
    return clamp(0.5 - sdf * 200.0)


def blend(dst, color, alpha):
    return tuple(dst[i] * (1 - alpha) + color[i] * alpha for i in range(3))


def sample(x, y):
    # Rounded-square blue background.
    bg = coverage(rounded_rect_sdf(x, y, 0.02, 0.02, 0.98, 0.98, 0.22))
    if bg <= 0:
        return (0, 0, 0, 0)
    rgb = blend(WHITE, BLUE, bg)

    # Three white "suggestion" rows.
    for cy in (0.34, 0.50, 0.66):
        bar = coverage(rounded_rect_sdf(x, y, 0.22, cy - 0.045, 0.78, cy + 0.045, 0.045))
        rgb = blend(rgb, WHITE, bar)

    # White halo then red diagonal strike-through.
    halo = coverage(segment_distance(x, y, 0.18, 0.84, 0.84, 0.18) - 0.075)
    strike = coverage(segment_distance(x, y, 0.18, 0.84, 0.84, 0.18) - 0.052)
    rgb = blend(rgb, WHITE, halo)
    rgb = blend(rgb, RED, strike)

    return (*(int(round(c)) for c in rgb), int(round(bg * 255)))


def render(size):
    rows = []
    for py in range(size):
        row = bytearray([0])  # PNG filter type 0
        for px in range(size):
            acc = [0.0, 0.0, 0.0, 0.0]
            for sy in range(SCALE):
                for sx in range(SCALE):
                    x = (px + (sx + 0.5) / SCALE) / size
                    y = (py + (sy + 0.5) / SCALE) / size
                    r, g, b, a = sample(x, y)
                    acc[0] += r * a / 255
                    acc[1] += g * a / 255
                    acc[2] += b * a / 255
                    acc[3] += a
            n = SCALE * SCALE
            alpha = acc[3] / n
            if alpha > 0:
                rgb = [acc[i] * 255 / acc[3] for i in range(3)]
            else:
                rgb = [0, 0, 0]
            row.extend(int(round(clamp(c, 0, 255))) for c in (*rgb, alpha * 255))
        rows.append(bytes(row))
    return b"".join(rows)


def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_png(path, size):
    raw = render(size)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )
    path.write_bytes(png)


def main():
    out = pathlib.Path(__file__).resolve().parent.parent / "icons"
    out.mkdir(exist_ok=True)
    for size in (16, 48, 128):
        write_png(out / f"icon{size}.png", size)
        print(f"wrote {out / f'icon{size}.png'}")


if __name__ == "__main__":
    main()
