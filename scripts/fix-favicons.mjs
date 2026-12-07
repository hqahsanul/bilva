import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import crypto from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Compact Bilva three-leaf mark for app icons / favicons. */
const BILWA_ICON_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Sri Bilva">
  <rect width="512" height="512" rx="112" fill="#0E3D30"/>
  <g fill="#F4E7C4" transform="translate(96 120) scale(5)">
    <path d="M32 0C41 9 44 19 41 31 36 36 28 36 23 31 20 19 23 9 32 0Z"/>
    <path d="M2 24C16 22 28 28 33 41 31 50 21 55 12 52 3 47 0 36 2 24Z"/>
    <path d="M62 24C48 22 36 28 31 41 33 50 43 55 52 52 61 47 64 36 62 24Z"/>
  </g>
</svg>
`;

/** CRM uses slightly brighter green to match admin chrome. */
const CRM_ICON_SVG = BILWA_ICON_SVG.replace("#0E3D30", "#0B5C2E");

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? (0xedb88320 ^ (c >>> 1)) : c >>> 1;
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

/** Tiny solid PNG (used only as ICO fallback when we can't rasterize SVG). */
function solidPng(size, r, g, b) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      const i = row + 1 + x * 4;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
      raw[i + 3] = 255;
    }
  }
  // Draw a simple 3-leaf silhouette by painting cream pixels in leaf regions
  const paint = (px, py) => {
    if (px < 0 || py < 0 || px >= size || py >= size) return;
    const row = py * (size * 4 + 1);
    const i = row + 1 + px * 4;
    raw[i] = 244;
    raw[i + 1] = 231;
    raw[i + 2] = 196;
    raw[i + 3] = 255;
  };
  const inEllipse = (x, y, cx, cy, rx, ry) => {
    const dx = (x - cx) / rx;
    const dy = (y - cy) / ry;
    return dx * dx + dy * dy <= 1;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // top leaf
      if (inEllipse(x, y, size * 0.5, size * 0.34, size * 0.16, size * 0.24)) paint(x, y);
      // left leaf
      if (inEllipse(x, y, size * 0.34, size * 0.58, size * 0.2, size * 0.18)) paint(x, y);
      // right leaf
      if (inEllipse(x, y, size * 0.66, size * 0.58, size * 0.2, size * 0.18)) paint(x, y);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", compressed),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function pngToIco(png, size = 32) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  const entry = Buffer.alloc(16);
  entry[0] = size >= 256 ? 0 : size;
  entry[1] = size >= 256 ? 0 : size;
  entry[2] = 0;
  entry[3] = 0;
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(png.length, 8);
  entry.writeUInt32LE(6 + 16, 12);
  return Buffer.concat([header, entry, png]);
}

function write(rel, content) {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
  console.log("wrote", rel, typeof content === "string" ? content.length : content.length);
}

// Replace letter placeholders with Bilva leaf icons
write("landing-page/public/icons/icon.svg", BILWA_ICON_SVG);
write("bilwa-crm/public/icons/icon.svg", CRM_ICON_SVG);

// Replace huge/duplicate or missing browser favicons with the compact Bilva mark.
// Detailed emblem remains at landing-page/public/assets/logo/sri-bilwa-favicon.svg.
write("landing-page/public/favicon.svg", BILWA_ICON_SVG);
write("bilwa-crm/public/favicon.svg", CRM_ICON_SVG);

const landingPng = solidPng(32, 14, 61, 48);
const crmPng = solidPng(32, 11, 92, 46);
write("landing-page/public/favicon.ico", pngToIco(landingPng, 32));
write("bilwa-crm/public/favicon.ico", pngToIco(crmPng, 32));

// Cleanup Lovable extract leftovers
for (const rel of [
  "landing-page/public/_favicon-extract.png",
  "landing-page/public/_bilwa-favicon-source.png",
]) {
  const abs = path.join(root, rel);
  if (fs.existsSync(abs)) {
    fs.unlinkSync(abs);
    console.log("removed", rel);
  }
}

console.log("done", crypto.createHash("sha256").update(landingPng).digest("hex").slice(0, 8));
