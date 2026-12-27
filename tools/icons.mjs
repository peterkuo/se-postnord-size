// Minimalist Nordic parcel + 3 cm gauge icon for se-postnord-size.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function inRoundedRect(x, y, left, top, right, bottom, r) {
  if (x < left || x > right || y < top || y > bottom) return false;
  const cx = x < left + r ? left + r : x > right - r ? right - r : x;
  const cy = y < top + r ? top + r : y > bottom - r ? bottom - r : y;
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const boxL = n * 0.18;
  const boxR = n * 0.82;
  const boxT = n * 0.22;
  const boxB = n * 0.78;
  const boxRCorner = n * 0.06;

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let color = 0x005b82; // Nordic postal blue background

      if (inRoundedRect(px, py, boxL, boxT, boxR, boxB, boxRCorner)) {
        color = 0xf6f4ee; // Warm Nordic paper parcel

        // Center sealing tape strip
        if (px >= n * 0.44 && px <= n * 0.56 && py <= n * 0.48) {
          color = 0xd6cfc0;
        }
        // Horizontal 3 cm slot ruler gauge across lower band
        const barT = n * 0.60;
        const barB = n * 0.67;
        if (px >= n * 0.25 && px <= n * 0.75 && py >= barT && py <= barB) {
          color = 0x005b82;
        }
        // Amber tick mark on ruler (3 cm threshold marker)
        if (px >= n * 0.56 && px <= n * 0.61 && py >= n * 0.56 && py <= n * 0.70) {
          color = 0xc7821b;
        }
        // Small label corner accent
        if (px >= n * 0.25 && px <= n * 0.39 && py >= n * 0.30 && py <= n * 0.38) {
          color = 0x236143;
        }
      }

      data.writeUIntBE(color, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
