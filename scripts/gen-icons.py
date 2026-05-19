#!/usr/bin/env python3
"""Generate simple PNG icons for OpenJSON extension using only stdlib."""
import struct
import zlib
import os

def make_png(width, height, pixels_rgba):
    """Create a PNG from raw RGBA pixel data."""
    def crc32(data):
        return struct.pack('>I', zlib.crc32(data) & 0xffffffff)
    
    def chunk(chunk_type, data):
        c = chunk_type + data
        return struct.pack('>I', len(data)) + c + crc32(c)
    
    # IHDR: width, height, bit_depth=8, color_type=2 (RGB), compress=0, filter=0, interlace=0
    ihdr_data = struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0)
    
    # Build raw image data (filter byte 0 per row + RGB pixels)
    raw_rows = []
    for y in range(height):
        row = bytearray([0])  # filter byte
        for x in range(width):
            idx = (y * width + x) * 4
            row += bytes([pixels_rgba[idx], pixels_rgba[idx+1], pixels_rgba[idx+2]])
        raw_rows.append(bytes(row))
    
    idat_data = zlib.compress(b''.join(raw_rows), 9)
    
    signature = b'\x89PNG\r\n\x1a\n'
    return signature + chunk(b'IHDR', ihdr_data) + chunk(b'IDAT', idat_data) + chunk(b'IEND', b'')


def generate_icon(size):
    """Generate an icon with a dark bg and orange {} brackets."""
    pixels = bytearray(size * size * 4)
    
    # Colors
    bg = (30, 30, 63, 255)    # dark blue-purple
    fg = (255, 165, 0, 255)   # orange brackets
    accent = (100, 200, 255, 255)  # light blue dots
    
    margin = max(1, int(size * 0.08))
    
    def set_pixel(x, y, color):
        if 0 <= x < size and 0 <= y < size:
            idx = (y * size + x) * 4
            pixels[idx] = color[0]
            pixels[idx+1] = color[1]
            pixels[idx+2] = color[2]
            pixels[idx+3] = color[3]
    
    # Fill background rectangle
    for y in range(margin, size - margin):
        for x in range(margin, size - margin):
            set_pixel(x, y, bg)
    
    # Draw { } brackets
    cx = size // 2
    cy = size // 2
    bh = max(4, int(size * 0.55))  # bracket height
    bw = max(1, int(size * 0.10))  # stroke width
    gap = max(2, int(size * 0.12)) # gap from center
    ext = max(1, int(size * 0.08)) # extra horizontal extent for middle notch
    
    # Left bracket {
    lx = cx - gap - bw  # left edge of bracket
    top_y = cy - bh // 2
    bot_y = cy + bh // 2
    
    for y in range(top_y, bot_y + 1):
        for w in range(bw):
            set_pixel(lx + w, y, fg)
    # top cap
    for t in range(bw):
        for w in range(int(bw * 1.5)):
            set_pixel(lx + w, top_y + t, fg)
    # bottom cap
    for t in range(bw):
        for w in range(int(bw * 1.5)):
            set_pixel(lx + w, bot_y - t, fg)
    # middle notch (brace middle)
    for t in range(bw):
        for w in range(ext + 1):
            set_pixel(lx - w, cy - t // 2, fg)
            set_pixel(lx - w, cy + t // 2, fg)
    
    # Right bracket }
    rx = cx + gap  # left edge of right bracket's main bar
    
    for y in range(top_y, bot_y + 1):
        for w in range(bw):
            set_pixel(rx + w, y, fg)
    # top cap
    for t in range(bw):
        for w in range(int(bw * 1.5)):
            set_pixel(rx - w, top_y + t, fg)
    # bottom cap
    for t in range(bw):
        for w in range(int(bw * 1.5)):
            set_pixel(rx - w, bot_y - t, fg)
    # middle notch
    for t in range(bw):
        for w in range(ext + 1):
            set_pixel(rx + bw + w, cy - t // 2, fg)
            set_pixel(rx + bw + w, cy + t // 2, fg)
    
    return make_png(size, size, bytes(pixels))


out_dir = os.path.join(os.path.dirname(__file__), '../public/icons')
os.makedirs(out_dir, exist_ok=True)

for size in [16, 48, 128]:
    png_data = generate_icon(size)
    path = os.path.join(out_dir, f'icon-{size}.png')
    with open(path, 'wb') as f:
        f.write(png_data)
    print(f'Generated {path} ({len(png_data)} bytes)')

print('Done!')
