/**
 * 大封面背后两张撕边纸的选图。
 *
 * 叠放之后，观众只能看见后层往右下错开的窄边。窄边必须来自这一期自己的条目配图，
 * 而且不能切到文字或主体。判断不了、文件读不了、或者窄边不干净时，用空白撕边纸。
 * 封面本身不拿来当后层，避免把封面主体切出一条。
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { inflateSync } from "node:zlib";
import { issueSegment } from "../data/issue-rules.mjs";

const POS_BL = "0% 100%";
const POS_BR = "100% 100%";

// 桌面和手机上，后层 b2 相对正面纸的位移。多留一点 shrink，把撕边和旋转造成的多露出来的一圈也算进去。
const LAYOUTS = [
  { W: 688, padL: 14, padT: 14, padR: 14, padB: 32, tx: 42, ty: 38, deg: 5.2, shrink: 16 },
  { W: 820, padL: 14, padT: 14, padR: 14, padB: 32, tx: 42, ty: 38, deg: 5.2, shrink: 18 },
  { W: 240, padL: 10, padT: 10, padR: 10, padB: 22, tx: 23, ty: 21, deg: 5.2, shrink: 10 },
  { W: 400, padL: 10, padT: 10, padR: 10, padB: 22, tx: 23, ty: 21, deg: 5.2, shrink: 12 },
];

const FRAME_W = 160;
const FRAME_H = 90;
const VISIBLE_FRAME = buildVisibleFrame();

function buildVisibleFrame() {
  const visible = new Uint8Array(FRAME_W * FRAME_H);
  for (const layout of LAYOUTS) {
    const iw = layout.W - layout.padL - layout.padR;
    const ih = (iw * 9) / 16;
    const sheetHeight = layout.padT + ih + layout.padB;
    const cx = layout.W / 2;
    const cy = sheetHeight / 2;
    const rad = (layout.deg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    for (let gy = 0; gy < FRAME_H; gy += 1) {
      for (let gx = 0; gx < FRAME_W; gx += 1) {
        const lx = layout.padL + ((gx + 0.5) / FRAME_W) * iw;
        const ly = layout.padT + ((gy + 0.5) / FRAME_H) * ih;
        const dx = lx - cx;
        const dy = ly - cy;
        const sx = dx * cos - dy * sin + cx + layout.tx;
        const sy = dx * sin + dy * cos + cy + layout.ty;
        const m = layout.shrink;
        const hidden = sx >= m && sy >= m && sx < layout.W - m && sy < sheetHeight - m;
        if (!hidden) visible[gy * FRAME_W + gx] = 1;
      }
    }
  }
  return visible;
}

function frameOfSource(x, y, width, height, objectPosition) {
  const posX = objectPosition === POS_BL ? 0 : 1;
  const scale = Math.max(16 / width, 9 / height);
  const offsetX = (width * scale - 16) * posX;
  const offsetY = (height * scale - 9) * 1;
  return [(x * scale - offsetX) / 16, (y * scale - offsetY) / 9];
}

function prefer(positions, preferred) {
  return positions.includes(preferred) ? preferred : positions[0];
}

export function entryImagePaths(issue) {
  const paths = [];
  const seen = new Set();
  const cover = typeof issue.cover === "string" ? issue.cover : null;
  // 栏目标识来自 Notion，按条目上的键读取。回退数据的键顺序仍由校验函数排好。
  const entries = issue.entries ?? {};
  for (const slug of Object.keys(entries)) {
    const list = entries[slug];
    if (!Array.isArray(list)) continue;
    for (const entry of list) {
      const src = entry?.image;
      if (typeof src !== "string" || src.length === 0 || src === cover || seen.has(src)) continue;
      if (!src.startsWith(`/issues/${issueSegment(issue.number)}/`)) continue;
      seen.add(src);
      paths.push(src);
    }
  }
  return paths;
}

export function selectBackSheets(issue, sliverIsQuiet) {
  const found = [];
  for (const src of entryImagePaths(issue)) {
    const positions = [];
    if (sliverIsQuiet(src, POS_BL)) positions.push(POS_BL);
    if (sliverIsQuiet(src, POS_BR)) positions.push(POS_BR);
    if (positions.length === 0) continue;
    found.push({ src, positions });
    if (found.length === 2) break;
  }
  if (found.length === 0) return { b1: null, b2: null };
  if (found.length === 1) {
    const { src, positions } = found[0];
    return {
      b1: { src, objectPosition: prefer(positions, POS_BL) },
      b2: { src, objectPosition: prefer(positions, POS_BR) },
    };
  }
  return {
    b1: { src: found[0].src, objectPosition: prefer(found[0].positions, POS_BL) },
    b2: { src: found[1].src, objectPosition: prefer(found[1].positions, POS_BR) },
  };
}

function luminance(r, g, b) {
  return (r * 3 + g * 4 + b) >> 3;
}

/**
 * 窄边里允许细小的星光（又圆又亮、中间有光晕），不允许成块的字、长条，或一块被切到的主体。
 * 返回 true 表示这块窄边可以露出来。
 */
export function sliverLooksQuiet(width, height, rgba, objectPosition) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2) return false;
  if (objectPosition !== POS_BL && objectPosition !== POS_BR) return false;
  const step = Math.max(2, Math.round(Math.min(width, height) / 360));
  const cells = new Map();
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const [fx, fy] = frameOfSource(x, y, width, height, objectPosition);
      if (fx < 0 || fy < 0 || fx >= 1 || fy >= 1) continue;
      const gx = Math.min(FRAME_W - 1, Math.floor(fx * FRAME_W));
      const gy = Math.min(FRAME_H - 1, Math.floor(fy * FRAME_H));
      if (VISIBLE_FRAME[gy * FRAME_W + gx] !== 1) continue;
      const index = (y * width + x) * 4;
      if (rgba[index + 3] < 128) continue;
      const qx = Math.floor(x / step);
      const qy = Math.floor(y / step);
      cells.set(qx + qy * width, luminance(rgba[index], rgba[index + 1], rgba[index + 2]));
    }
  }
  if (cells.size < 24) return false;

  const values = [...cells.values()].sort((a, b) => a - b);
  const median = values[Math.floor(values.length / 2)];
  const deviant = [];
  for (const [key, value] of cells) {
    if (Math.abs(value - median) < 36) continue;
    deviant.push({ qx: key % width, qy: Math.floor(key / width), value });
  }
  if (deviant.length / cells.size > 0.18 && median >= 50) return false;

  const indexByKey = new Map();
  for (const point of deviant) indexByKey.set(`${point.qx},${point.qy}`, point);
  const seen = new Set();
  for (const point of deviant) {
    const start = `${point.qx},${point.qy}`;
    if (seen.has(start)) continue;
    const stack = [point];
    seen.add(start);
    const members = [];
    while (stack.length > 0) {
      const current = stack.pop();
      members.push(current);
      const neighbors = [
        [current.qx + 1, current.qy],
        [current.qx - 1, current.qy],
        [current.qx, current.qy + 1],
        [current.qx, current.qy - 1],
      ];
      for (const [qx, qy] of neighbors) {
        const neighborKey = `${qx},${qy}`;
        if (seen.has(neighborKey) || !indexByKey.has(neighborKey)) continue;
        seen.add(neighborKey);
        stack.push(indexByKey.get(neighborKey));
      }
    }
    if (isCutSubject(members, median, step)) return false;
  }
  return true;
}

function isCutSubject(members, median, step) {
  const area = members.length * step * step;
  if (area < 70) return false;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let sum = 0;
  for (const member of members) {
    minX = Math.min(minX, member.qx);
    maxX = Math.max(maxX, member.qx);
    minY = Math.min(minY, member.qy);
    maxY = Math.max(maxY, member.qy);
    sum += member.value;
  }
  const mean = sum / members.length;
  let variance = 0;
  for (const member of members) {
    const delta = member.value - mean;
    variance += delta * delta;
  }
  const std = Math.sqrt(variance / members.length);
  const boxW = maxX - minX + 1;
  const boxH = maxY - minY + 1;
  const aspect = Math.max(boxW, boxH) / Math.max(1, Math.min(boxW, boxH));
  const brighter = mean >= median + 40;
  const compact = aspect <= 2.4 && area <= 2800;
  const softGlow = std >= 12 && mean < 200;
  const sharpGlow = std >= 45;
  const starGlow = brighter && compact && (softGlow || sharpGlow);
  return !starGlow;
}

const quietCache = new Map();
let hotSrc = "";
let hotDecoded = null;

function resolvePublicImage(src) {
  if (typeof src !== "string" || !src.startsWith("/") || src.includes("..") || src.includes("\\") || src.includes("\0")) {
    return null;
  }
  const root = path.resolve(process.cwd(), "public");
  const file = path.resolve(root, `.${src}`);
  if (file !== root && !file.startsWith(`${root}${path.sep}`)) return null;
  return file;
}

export function sliverIsQuiet(src, objectPosition) {
  const key = `${src}\n${objectPosition}`;
  const cached = quietCache.get(key);
  if (cached !== undefined) return cached;
  let quiet = false;
  try {
    const decoded = loadDecoded(src);
    quiet = decoded ? sliverLooksQuiet(decoded.width, decoded.height, decoded.rgba, objectPosition) : false;
  } catch {
    quiet = false;
  }
  quietCache.set(key, quiet);
  return quiet;
}

function loadDecoded(src) {
  if (hotSrc === src) return hotDecoded;
  hotSrc = src;
  hotDecoded = null;
  const file = resolvePublicImage(src);
  if (!file) return null;
  hotDecoded = decodePng(readFileSync(file));
  return hotDecoded;
}

function decodePng(buffer) {
  if (buffer.length < 8 || buffer[0] !== 0x89 || buffer.toString("ascii", 1, 4) !== "PNG") return null;
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idat = [];
  let palette = null;
  let transparency = null;
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    const start = offset + 8;
    const end = start + length;
    if (end + 4 > buffer.length) return null;
    if (type === "IHDR") {
      width = buffer.readUInt32BE(start);
      height = buffer.readUInt32BE(start + 4);
      bitDepth = buffer[start + 8];
      colorType = buffer[start + 9];
      interlace = buffer[start + 12];
    } else if (type === "PLTE") {
      palette = buffer.subarray(start, end);
    } else if (type === "tRNS") {
      transparency = buffer.subarray(start, end);
    } else if (type === "IDAT") {
      idat.push(buffer.subarray(start, end));
    } else if (type === "IEND") {
      break;
    }
    offset = end + 4;
  }
  if (bitDepth !== 8 || interlace !== 0 || width < 1 || height < 1) return null;
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colorType];
  if (!channels) return null;
  if (colorType === 3 && !palette) return null;

  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  if (raw.length < height * (stride + 1)) return null;
  const rgba = new Uint8Array(width * height * 4);
  let cursor = 0;
  let previous = new Uint8Array(stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[cursor];
    cursor += 1;
    const row = Uint8Array.from(raw.subarray(cursor, cursor + stride));
    cursor += stride;
    unfilter(row, previous, filter, channels);
    paintRow(rgba, y * width * 4, row, width, colorType, channels, palette, transparency);
    previous = row;
  }
  return { width, height, rgba };
}

function unfilter(row, previous, filter, channels) {
  if (filter === 0) return;
  for (let index = 0; index < row.length; index += 1) {
    const left = index >= channels ? row[index - channels] : 0;
    const up = previous[index];
    const upLeft = index >= channels ? previous[index - channels] : 0;
    if (filter === 1) row[index] = (row[index] + left) & 255;
    else if (filter === 2) row[index] = (row[index] + up) & 255;
    else if (filter === 3) row[index] = (row[index] + ((left + up) >> 1)) & 255;
    else if (filter === 4) row[index] = (row[index] + paeth(left, up, upLeft)) & 255;
    else throw new Error(`不认识的 PNG 过滤 ${filter}`);
  }
}

function paeth(left, up, upLeft) {
  const estimate = left + up - upLeft;
  const leftDistance = Math.abs(estimate - left);
  const upDistance = Math.abs(estimate - up);
  const diagonal = Math.abs(estimate - upLeft);
  if (leftDistance <= upDistance && leftDistance <= diagonal) return left;
  if (upDistance <= diagonal) return up;
  return upLeft;
}

function paintRow(rgba, offset, row, width, colorType, channels, palette, transparency) {
  for (let x = 0; x < width; x += 1) {
    const source = x * channels;
    const target = offset + x * 4;
    if (colorType === 0) {
      const gray = row[source];
      rgba[target] = gray;
      rgba[target + 1] = gray;
      rgba[target + 2] = gray;
      rgba[target + 3] = transparency && transparency.length >= 2 && gray === transparency[1] ? 0 : 255;
    } else if (colorType === 2) {
      rgba[target] = row[source];
      rgba[target + 1] = row[source + 1];
      rgba[target + 2] = row[source + 2];
      rgba[target + 3] = matchesTransparency(transparency, row[source], row[source + 1], row[source + 2]) ? 0 : 255;
    } else if (colorType === 3) {
      const index = row[source];
      const paletteAt = index * 3;
      rgba[target] = palette[paletteAt];
      rgba[target + 1] = palette[paletteAt + 1];
      rgba[target + 2] = palette[paletteAt + 2];
      rgba[target + 3] = transparency && index < transparency.length ? transparency[index] : 255;
    } else if (colorType === 4) {
      const gray = row[source];
      rgba[target] = gray;
      rgba[target + 1] = gray;
      rgba[target + 2] = gray;
      rgba[target + 3] = row[source + 1];
    } else {
      rgba[target] = row[source];
      rgba[target + 1] = row[source + 1];
      rgba[target + 2] = row[source + 2];
      rgba[target + 3] = row[source + 3];
    }
  }
}

function matchesTransparency(transparency, r, g, b) {
  return transparency?.length === 6 && transparency[1] === r && transparency[3] === g && transparency[5] === b;
}
