#!/usr/bin/env node
// Generates simple colored square PNG icons for OpenJSON
// Uses only Node.js built-ins + a minimal PNG encoder (no canvas needed)

import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, '../public/icons');
mkdirSync(outDir, { recursive: true });

// Minimal PNG encoder
function createPNG(width, height, pixels) {
  // pixels: Uint8Array of RGBA values, row by row
  const { deflateSync } = await import('zlib').catch(() => { throw new Error('need zlib'); });
  
  // This is done synchronously
  const zlib = require('zlib');
  
  function crc32(buf) {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      table[i] = c;
    }
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function chunk(type, data) {
    const typeBytes = Buffer.from(type, 'ascii');
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const crcData = Buffer.concat([typeBytes, data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(crcData), 0);
    return Buffer.concat([len, typeBytes, data, crc]);
  }

  // IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  // Raw image data (filter byte 0 per row)
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 3)] = 0; // filter byte
    for (let x = 0; x < width; x++) {
      const pi = (y * width + x) * 4;
      const ri = y * (1 + width * 3) + 1 + x * 3;
      raw[ri] = pixels[pi];
      raw[ri + 1] = pixels[pi + 1];
      raw[ri + 2] = pixels[pi + 2];
    }
  }

  const compressed = zlib.deflateSync(raw);

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', compressed), chunk('IEND', Buffer.alloc(0))]);
}

function generateIcon(size) {
  // Background: dark blue-purple (#1e1e3f)
  // Center: bright JSON brackets in orange/amber
  const bg = [30, 30, 63]; // #1e1e3f
  const fg = [255, 165, 0]; // #FFA500 orange
  
  const pixels = new Uint8Array(size * size * 4);
  
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      
      // Rounded rectangle background
      const margin = Math.max(1, Math.floor(size * 0.08));
      const radius = Math.floor(size * 0.2);
      const inBg = x >= margin && x < size - margin && y >= margin && y < size - margin;
      
      // Simple bracket pattern in the center
      const cx = size / 2;
      const cy = size / 2;
      const bw = size * 0.12; // bracket width
      const bh = size * 0.55; // bracket height
      const gap = size * 0.15; // gap from center
      
      // Left bracket {
      const lx = cx - gap - bw;
      // Right bracket }
      const rx = cx + gap;
      
      const inLeftBracket = (
        // vertical bar
        (x >= lx && x < lx + bw * 0.4 && y >= cy - bh/2 && y < cy + bh/2) ||
        // top horizontal
        (x >= lx && x < lx + bw && y >= cy - bh/2 && y < cy - bh/2 + bw * 0.4) ||
        // bottom horizontal
        (x >= lx && x < lx + bw && y >= cy + bh/2 - bw * 0.4 && y < cy + bh/2) ||
        // middle notch (curved brace left stub)
        (x >= lx - bw * 0.5 && x < lx + bw * 0.2 && y >= cy - bw * 0.2 && y < cy + bw * 0.2)
      );
      
      const inRightBracket = (
        // vertical bar
        (x >= rx + bw * 0.6 && x < rx + bw && y >= cy - bh/2 && y < cy + bh/2) ||
        // top horizontal
        (x >= rx && x < rx + bw && y >= cy - bh/2 && y < cy - bh/2 + bw * 0.4) ||
        // bottom horizontal
        (x >= rx && x < rx + bw && y >= cy + bh/2 - bw * 0.4 && y < cy + bh/2) ||
        // middle notch
        (x >= rx + bw * 0.8 && x < rx + bw * 1.5 && y >= cy - bw * 0.2 && y < cy + bw * 0.2)
      );
      
      if (inBg) {
        pixels[idx] = bg[0];
        pixels[idx + 1] = bg[1];
        pixels[idx + 2] = bg[2];
        pixels[idx + 3] = 255;
        
        if (inLeftBracket || inRightBracket) {
          pixels[idx] = fg[0];
          pixels[idx + 1] = fg[1];
          pixels[idx + 2] = fg[2];
        }
      } else {
        pixels[idx] = 0; pixels[idx + 1] = 0; pixels[idx + 2] = 0; pixels[idx + 3] = 0;
      }
    }
  }
  
  return createPNG(size, size, pixels);
}

for (const size of [16, 48, 128]) {
  const png = generateIcon(size);
  const outPath = join(outDir, `icon-${size}.png`);
  writeFileSync(outPath, png);
  console.log(`Generated ${outPath}`);
}

console.log('Icons generated successfully!');
