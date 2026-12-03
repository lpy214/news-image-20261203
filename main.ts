// news-image-20261203: "The World in One Picture" -- a 1024x1024 poster
// summing up Thursday 3 December 2026 in six stories.
// Pure Node 22 standard library: own 5x7 bitmap font, shapes drawn by
// hand, PNG encoded by hand (zlib + a small CRC32). No network, no
// randomness, no clock reads, so two runs write byte-identical output.
//
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs it with no network and writes entry.png to
// $MAKEFUN_OUTPUT_DIR (default /output).

import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";

// ---------------------------------------------------------------- canvas
const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

type RGB = [number, number, number];
const PAPER: RGB = [250, 247, 240];
const INK: RGB = [24, 24, 30];
const NAVY: RGB = [16, 32, 56];
const NAVY2: RGB = [28, 52, 88];
const RED: RGB = [178, 34, 34];
const GOLD: RGB = [198, 148, 44];
const TEAL: RGB = [16, 110, 104];
const GREEN: RGB = [46, 125, 62];
const GREY: RGB = [112, 112, 118];
const LIGHT: RGB = [232, 236, 241];
const WHITE: RGB = [255, 255, 255];
const SKY: RGB = [178, 214, 235];
const SUN: RGB = [232, 126, 36];

function fill(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0];
    px[i * 3 + 1] = c[1];
    px[i * 3 + 2] = c[2];
  }
}

function set(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || x >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) set(i, j, c);
  }
}

function frame(x: number, y: number, w: number, h: number, c: RGB, t: number): void {
  rect(x, y, w, t, c);
  rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c);
  rect(x + w - t, y, t, h, c);
}

function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    set(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function circle(cx: number, cy: number, r: number, c: RGB): void {
  let x = 0;
  let y = r;
  let d = 3 - 2 * r;
  const plot = (ox: number, oy: number): void => {
    set(cx + ox, cy + oy, c);
    set(cx - ox, cy + oy, c);
    set(cx + ox, cy - oy, c);
    set(cx - ox, cy - oy, c);
    set(cx + oy, cy + ox, c);
    set(cx - oy, cy + ox, c);
    set(cx + oy, cy - ox, c);
    set(cx - oy, cy - ox, c);
  };
  while (y >= x) {
    plot(x, y);
    x++;
    if (d > 0) {
      y--;
      d = d + 4 * (x - y) + 10;
    } else {
      d = d + 4 * x + 6;
    }
  }
}

function disc(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt(r * r - y * y));
    for (let x = -half; x <= half; x++) set(cx + x, cy + y, c);
  }
}

function thickLine(x0: number, y0: number, x1: number, y1: number, c: RGB, t: number): void {
  const half = Math.floor(t / 2);
  for (let dy = -half; dy <= half; dy++) {
    for (let dx = -half; dx <= half; dx++) {
      line(x0 + dx, y0 + dy, x1 + dx, y1 + dy, c);
    }
  }
}

// ---------------------------------------------------------------- 5x7 font
// Each glyph: 7 rows of 5 bits, "1" = ink. Written from scratch.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  a: ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
  b: ["10000", "10000", "10110", "11001", "10001", "10001", "11110"],
  c: ["00000", "00000", "01110", "10000", "10000", "10001", "01110"],
  d: ["00001", "00001", "01101", "10011", "10001", "10001", "01111"],
  e: ["00000", "00000", "01110", "10001", "11111", "10000", "01110"],
  f: ["00110", "01001", "01000", "11110", "01000", "01000", "01000"],
  g: ["00000", "01111", "10001", "10001", "01111", "00001", "01110"],
  h: ["10000", "10000", "10110", "11001", "10001", "10001", "10001"],
  i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  j: ["00010", "00000", "00110", "00010", "00010", "10010", "01100"],
  k: ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
  l: ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
  m: ["00000", "00000", "11010", "10101", "10101", "10101", "10101"],
  n: ["00000", "00000", "10110", "11001", "10001", "10001", "10001"],
  o: ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  p: ["00000", "00000", "10110", "11001", "10001", "11110", "10000"],
  q: ["00000", "00000", "01101", "10011", "10001", "01111", "00001"],
  r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  s: ["00000", "00000", "01111", "10000", "01110", "00001", "11110"],
  t: ["01000", "01000", "11100", "01000", "01000", "01001", "00110"],
  u: ["00000", "00000", "10001", "10001", "10001", "10011", "01101"],
  v: ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
  w: ["00000", "00000", "10001", "10101", "10101", "10101", "01010"],
  x: ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  y: ["00000", "00000", "10001", "10001", "01111", "00001", "01110"],
  z: ["00000", "00000", "11111", "00010", "00100", "01000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "#": ["01010", "01010", "11111", "01010", "01010", "11111", "01010"],
  "*": ["00000", "10101", "01110", "11111", "01110", "10101", "00000"],
  "[": ["01110", "01000", "01000", "01000", "01000", "01000", "01110"],
  "]": ["01110", "00010", "00010", "00010", "00010", "00010", "01110"],
  _: ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
  "@": ["01110", "10001", "10111", "10101", "10110", "10000", "01110"],
  ">": ["10000", "01000", "00100", "00010", "00100", "01000", "10000"],
  "<": ["00010", "00100", "01000", "10000", "01000", "00100", "00010"],
  "°": ["01100", "10010", "01100", "00000", "00000", "00000", "00000"],
  "~": ["00000", "00000", "01001", "10110", "00000", "00000", "00000"],
};

function drawChar(ch: string, x: number, y: number, s: number, c: RGB): void {
  const g = FONT[ch];
  if (!g) return;
  for (let r = 0; r < 7; r++) {
    for (let col = 0; col < 5; col++) {
      if (g[r][col] === "1") {
        rect(x + col * s, y + r * s, s, s, c);
      }
    }
  }
}

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function drawText(s: string, x: number, y: number, scale: number, c: RGB): void {
  for (let i = 0; i < s.length; i++) {
    drawChar(s[i], x + i * 6 * scale, y, scale, c);
  }
}

function drawTextCentered(s: string, cx: number, y: number, scale: number, c: RGB): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}

// Greedy word wrap; returns lines that fit maxWidth pixels.
function wrap(s: string, scale: number, maxWidth: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const trial = cur ? cur + " " + w : w;
    if (textWidth(trial, scale) <= maxWidth || !cur) {
      cur = trial;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawWrapped(s: string, x: number, y: number, scale: number, maxWidth: number, c: RGB, leading: number): number {
  const lines = wrap(s, scale, maxWidth);
  for (let i = 0; i < lines.length; i++) {
    drawText(lines[i], x, y + i * (7 * scale + leading), scale, c);
  }
  return lines.length;
}

// ---------------------------------------------------------------- PNG encode
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, "ascii"), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}

function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter none
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// ---------------------------------------------------------------- icons
// Small drawn scenes, one per story. Each fits in a ~150x150 box.

function drawGlobe(cx: number, cy: number, r: number): void {
  disc(cx, cy, r, SKY);
  circle(cx, cy, r, WHITE);
  // meridians and parallels
  for (let k = -2; k <= 2; k++) {
    const yy = cy + Math.round((k * r) / 2.6);
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - (yy - cy) * (yy - cy))));
    line(cx - half, yy, cx + half, yy, WHITE);
  }
  for (let k = -1; k <= 1; k++) {
    const xx = cx + Math.round((k * r) / 2.2);
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - (xx - cx) * (xx - cx))));
    line(xx, cy - half, xx, cy + half, WHITE);
  }
  // land blobs
  disc(cx - Math.floor(r * 0.35), cy - Math.floor(r * 0.3), Math.floor(r * 0.28), GREEN);
  disc(cx + Math.floor(r * 0.4), cy + Math.floor(r * 0.25), Math.floor(r * 0.22), GREEN);
  disc(cx + Math.floor(r * 0.15), cy - Math.floor(r * 0.55), Math.floor(r * 0.16), GREEN);
}

// Beijing: rising sun, stepped wall, two flag poles.
function iconBeijing(x: number, y: number, s: number): void {
  rect(x, y, s, s, NAVY2);
  disc(x + Math.floor(s * 0.68), y + Math.floor(s * 0.32), Math.floor(s * 0.16), SUN);
  // wall steps
  rect(x + Math.floor(s * 0.08), y + Math.floor(s * 0.78), Math.floor(s * 0.84), Math.floor(s * 0.08), RED);
  rect(x + Math.floor(s * 0.16), y + Math.floor(s * 0.66), Math.floor(s * 0.3), Math.floor(s * 0.12), RED);
  rect(x + Math.floor(s * 0.56), y + Math.floor(s * 0.66), Math.floor(s * 0.3), Math.floor(s * 0.12), RED);
  rect(x + Math.floor(s * 0.24), y + Math.floor(s * 0.54), Math.floor(s * 0.18), Math.floor(s * 0.12), RED);
  // flag poles
  thickLine(x + Math.floor(s * 0.2), y + Math.floor(s * 0.2), x + Math.floor(s * 0.2), y + Math.floor(s * 0.55), WHITE, 3);
  thickLine(x + Math.floor(s * 0.8), y + Math.floor(s * 0.2), x + Math.floor(s * 0.8), y + Math.floor(s * 0.55), WHITE, 3);
  rect(x + Math.floor(s * 0.2), y + Math.floor(s * 0.2), Math.floor(s * 0.24), Math.floor(s * 0.14), RED);
  rect(x + Math.floor(s * 0.56), y + Math.floor(s * 0.2), Math.floor(s * 0.24), Math.floor(s * 0.14), GOLD);
}

// Law: a document with a seal and a check mark.
function iconLaw(x: number, y: number, s: number): void {
  rect(x, y, s, s, LIGHT);
  rect(x + Math.floor(s * 0.22), y + Math.floor(s * 0.14), Math.floor(s * 0.56), Math.floor(s * 0.6), WHITE);
  frame(x + Math.floor(s * 0.22), y + Math.floor(s * 0.14), Math.floor(s * 0.56), Math.floor(s * 0.6), NAVY, 3);
  for (let i = 0; i < 3; i++) {
    rect(x + Math.floor(s * 0.3), y + Math.floor(s * 0.24 + i * 0.12), Math.floor(s * 0.4), 4, NAVY);
  }
  disc(x + Math.floor(s * 0.72), y + Math.floor(s * 0.68), Math.floor(s * 0.14), RED);
  circle(x + Math.floor(s * 0.72), y + Math.floor(s * 0.68), Math.floor(s * 0.14), WHITE);
  thickLine(x + Math.floor(s * 0.64), y + Math.floor(s * 0.68), x + Math.floor(s * 0.7), y + Math.floor(s * 0.74), WHITE, 3);
  thickLine(x + Math.floor(s * 0.7), y + Math.floor(s * 0.74), x + Math.floor(s * 0.82), y + Math.floor(s * 0.6), WHITE, 3);
}

// Aid: a crate with a star, on a plain field.
function iconAid(x: number, y: number, s: number): void {
  rect(x, y, s, s, LIGHT);
  rect(x + Math.floor(s * 0.14), y + Math.floor(s * 0.8), Math.floor(s * 0.72), Math.floor(s * 0.06), GREEN);
  rect(x + Math.floor(s * 0.24), y + Math.floor(s * 0.3), Math.floor(s * 0.52), Math.floor(s * 0.5), GOLD);
  frame(x + Math.floor(s * 0.24), y + Math.floor(s * 0.3), Math.floor(s * 0.52), Math.floor(s * 0.5), INK, 3);
  line(x + Math.floor(s * 0.24), y + Math.floor(s * 0.3), x + Math.floor(s * 0.76), y + Math.floor(s * 0.8), INK);
  line(x + Math.floor(s * 0.76), y + Math.floor(s * 0.3), x + Math.floor(s * 0.24), y + Math.floor(s * 0.8), INK);
  disc(x + Math.floor(s * 0.5), y + Math.floor(s * 0.55), Math.floor(s * 0.11), RED);
  disc(x + Math.floor(s * 0.5), y + Math.floor(s * 0.55), Math.floor(s * 0.05), WHITE);
}

// Space: a satellite on an orbit ring against dark sky.
function iconSpace(x: number, y: number, s: number): void {
  rect(x, y, s, s, NAVY);
  for (let i = 0; i < 12; i++) {
    const sx = x + Math.floor(s * (0.1 + 0.8 * ((i * 37) % 10) / 10));
    const sy = y + Math.floor(s * (0.08 + 0.75 * ((i * 53) % 10) / 10));
    set(sx, sy, WHITE);
    set(sx + 1, sy, WHITE);
  }
  circle(x + Math.floor(s * 0.5), y + Math.floor(s * 0.5), Math.floor(s * 0.42), GOLD);
  rect(x + Math.floor(s * 0.18), y + Math.floor(s * 0.42), Math.floor(s * 0.2), Math.floor(s * 0.16), TEAL);
  rect(x + Math.floor(s * 0.62), y + Math.floor(s * 0.42), Math.floor(s * 0.2), Math.floor(s * 0.16), TEAL);
  rect(x + Math.floor(s * 0.42), y + Math.floor(s * 0.4), Math.floor(s * 0.16), Math.floor(s * 0.2), WHITE);
  frame(x + Math.floor(s * 0.42), y + Math.floor(s * 0.4), Math.floor(s * 0.16), Math.floor(s * 0.2), INK, 2);
  disc(x + Math.floor(s * 0.5), y + Math.floor(s * 0.5), 4, RED);
}

// Wildlife: a green arched bridge over a road, with trees.
function iconWildlife(x: number, y: number, s: number): void {
  rect(x, y, s, s, SKY);
  rect(x, y + Math.floor(s * 0.72), s, Math.floor(s * 0.28), INK);
  for (let i = 0; i < 5; i++) {
    rect(x + Math.floor(s * (0.08 + i * 0.18)), y + Math.floor(s * 0.83), Math.floor(s * 0.08), 4, WHITE);
  }
  // arch
  for (let a = 0; a <= 20; a++) {
    const t = (a / 20) * Math.PI;
    const ax = x + Math.floor(s * 0.08 + Math.cos(t) * s * 0.42 + s * 0.42);
    const ay = y + Math.floor(s * 0.68 - Math.sin(t) * s * 0.34);
    rect(ax - 4, ay - 4, 9, 9, GREEN);
  }
  rect(x + Math.floor(s * 0.08), y + Math.floor(s * 0.6), Math.floor(s * 0.84), Math.floor(s * 0.08), GREEN);
  // trees on the bridge
  disc(x + Math.floor(s * 0.25), y + Math.floor(s * 0.48), Math.floor(s * 0.09), GREEN);
  disc(x + Math.floor(s * 0.5), y + Math.floor(s * 0.42), Math.floor(s * 0.11), GREEN);
  disc(x + Math.floor(s * 0.75), y + Math.floor(s * 0.48), Math.floor(s * 0.09), GREEN);
  rect(x + Math.floor(s * 0.48), y + Math.floor(s * 0.5), 5, Math.floor(s * 0.1), INK);
  // a deer crossing
  rect(x + Math.floor(s * 0.38), y + Math.floor(s * 0.56), Math.floor(s * 0.16), Math.floor(s * 0.05), INK);
  rect(x + Math.floor(s * 0.52), y + Math.floor(s * 0.52), Math.floor(s * 0.05), Math.floor(s * 0.05), INK);
}

// Climate: a thermometer, mercury past the 2C mark.
function iconClimate(x: number, y: number, s: number): void {
  rect(x, y, s, s, LIGHT);
  rect(x + Math.floor(s * 0.44), y + Math.floor(s * 0.12), Math.floor(s * 0.12), Math.floor(s * 0.56), WHITE);
  frame(x + Math.floor(s * 0.44), y + Math.floor(s * 0.12), Math.floor(s * 0.12), Math.floor(s * 0.56), INK, 3);
  disc(x + Math.floor(s * 0.5), y + Math.floor(s * 0.74), Math.floor(s * 0.16), RED);
  rect(x + Math.floor(s * 0.47), y + Math.floor(s * 0.3), Math.floor(s * 0.06), Math.floor(s * 0.42), RED);
  for (let i = 0; i < 4; i++) {
    rect(x + Math.floor(s * 0.6), y + Math.floor(s * 0.2 + i * 0.12), Math.floor(s * 0.1), 3, INK);
  }
  drawText("2°", x + Math.floor(s * 0.68), y + Math.floor(s * 0.16), 2, RED);
}

// ---------------------------------------------------------------- stories
interface Story {
  tag: string;
  headline: string;
  body: string;
  icon: (x: number, y: number, s: number) => void;
  accent: RGB;
}

const LEAD: Story = {
  tag: "ASIA - DIPLOMACY",
  headline: "KIM MEETS XI IN BEIJING",
  body: "North Korea's Kim Jong Un makes his first state visit to China in 15 years. Xi Jinping says the two countries will tighten ties.",
  icon: iconBeijing,
  accent: RED,
};

const CARDS: Story[] = [
  {
    tag: "USA - POLITICS",
    headline: "EPSTEIN FILES BILL PASSES",
    body: "The Senate unanimously passes a second Epstein files bill. It goes to President Trump.",
    icon: iconLaw,
    accent: NAVY2,
  },
  {
    tag: "MIDDLE EAST",
    headline: "US AID CLEARED FOR SYRIA",
    body: "Trump authorises US military aid to Syria, a step towards normalising ties.",
    icon: iconAid,
    accent: TEAL,
  },
  {
    tag: "DEFENCE - SPACE",
    headline: "CHINA TESTED SPACE WEAPON",
    body: "The Pentagon says China tested a space weapon in low Earth orbit in October.",
    icon: iconSpace,
    accent: NAVY2,
  },
  {
    tag: "ENVIRONMENT",
    headline: "WILDLIFE BRIDGE OPENS",
    body: "The world's largest wildlife crossing opens over a Los Angeles freeway.",
    icon: iconWildlife,
    accent: GREEN,
  },
];

const CLIMATE: Story = {
  tag: "CLIMATE",
  headline: "NOVEMBER BREAKS 2°C",
  body: "First month more than 2°C above pre-industrial levels, scientists report.",
  icon: iconClimate,
  accent: RED,
};

// ---------------------------------------------------------------- layout
function drawHeader(): void {
  rect(0, 0, W, 168, NAVY);
  rect(0, 168, W, 6, GOLD);
  drawText("THE WORLD TODAY", 32, 26, 2, GOLD);
  drawText("3 DECEMBER 2026", 32, 58, 5, WHITE);
  drawText("THURSDAY  -  ONE DAY, ONE IMAGE", 32, 128, 2, LIGHT);
  drawGlobe(896, 84, 58);
}

function drawLead(): void {
  const x = 32;
  const y = 190;
  const w = W - 64;
  const h = 226;
  rect(x, y, w, h, WHITE);
  frame(x, y, w, h, INK, 3);
  rect(x, y, 12, h, LEAD.accent);
  const tx = x + 32;
  drawText(LEAD.tag, tx, y + 22, 2, LEAD.accent);
  const hl = wrap(LEAD.headline, 4, 560);
  for (let i = 0; i < hl.length; i++) {
    drawText(hl[i], tx, y + 56 + i * 40, 4, INK);
  }
  drawWrapped(LEAD.body, tx, y + 56 + hl.length * 40 + 8, 2, 560, INK, 5);
  LEAD.icon(x + w - 208, y + 24, 178);
}

function drawCard(s: Story, x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, WHITE);
  frame(x, y, w, h, INK, 2);
  rect(x, y, w, 8, s.accent);
  const ix = x + 18;
  const iy = y + 44;
  s.icon(ix, iy, 112);
  const tx = ix + 132;
  const tw = w - 132 - 28;
  drawText(s.tag, tx, y + 24, 2, s.accent);
  const hl = wrap(s.headline, 3, tw);
  for (let i = 0; i < hl.length; i++) {
    drawText(hl[i], tx, y + 52 + i * 30, 3, INK);
  }
  drawWrapped(s.body, tx, y + 52 + hl.length * 30 + 6, 2, tw, INK, 5);
}

function drawClimateStrip(): void {
  const x = 32;
  const y = 872;
  const w = W - 64;
  const h = 78;
  rect(x, y, w, h, NAVY);
  drawText("CLIMATE", x + 20, y + 16, 2, GOLD);
  drawText("NOVEMBER BREAKS 2°C", x + 20, y + 42, 3, WHITE);
  drawWrapped(
    "First month more than 2°C above pre-industrial levels, scientists report.",
    x + 420,
    y + 16,
    2,
    w - 440,
    LIGHT,
    5,
  );
}

function drawAlso(): void {
  const y = 966;
  drawText("ALSO TODAY:", 32, y, 2, RED);
  drawWrapped(
    "India votes to expand its parliament to 850 seats  -  Ukraine appeals for more air defences  -  Storms flood Southern California",
    32 + textWidth("ALSO TODAY:  ", 2),
    y,
    2,
    W - 64 - textWidth("ALSO TODAY:  ", 2),
    INK,
    5,
  );
}

// ---------------------------------------------------------------- main
function main(): void {
  fill(PAPER);
  drawHeader();
  drawLead();
  const cw = Math.floor((W - 64 - 16) / 2);
  drawCard(CARDS[0], 32, 432, cw, 208);
  drawCard(CARDS[1], 32 + cw + 16, 432, cw, 208);
  drawCard(CARDS[2], 32, 656, cw, 208);
  drawCard(CARDS[3], 32 + cw + 16, 656, cw, 208);
  drawClimateStrip();
  drawAlso();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  writeFileSync(outDir + "/entry.png", encodePng());
}

main();
