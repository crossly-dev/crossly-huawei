#!/usr/bin/env node
// Make every icon the app and the store listing need from the Crossly brand mark, with no dependencies.
//
//   node scripts/make-icons.mjs           write the icons
//   node scripts/make-icons.mjs --check   fail when a committed icon is missing or differs
//
// Source: store/icon-source-512.png (https://crossly.net/icon-512.png): the mark on a dark rounded square, on
// white. Watch launchers and the AppGallery listing mask icons themselves, so the outputs are full bleed: the
// white around the rounded square is painted in the square's own colour, then the square is cut out.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { decodePng, encodePng, flatten, resize } from './png.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = 'store/icon-source-512.png';

export const ICONS = [
  // The launcher icon of the ability (config.json: "icon": "$media:icon").
  { file: 'entry/src/main/resources/base/media/icon.png', size: 114 },
  // The application icon (AppScope/app.json5: "icon": "$media:app_icon").
  { file: 'AppScope/resources/base/media/app_icon.png', size: 114 },
  // Shown on the start page of the app. Lite wearables turn images into bitmaps at build time: keep it small.
  { file: 'entry/src/main/js/MainAbility/common/logo.png', size: 96 },
  // AppGallery Connect listing icon for watches: 216 x 216 PNG.
  { file: 'store/icon-216.png', size: 216 },
];

function luminance(image, x, y) {
  const at = (y * image.width + x) * 4;
  return (image.data[at] * 299 + image.data[at + 1] * 587 + image.data[at + 2] * 114) / 1000;
}

/**
 * The brand square, full bleed: everything reachable from the image border without crossing the dark square
 * (the white surround and the soft edge of the rounded corners) takes the square's colour, and the result is
 * cropped to the square's bounding box.
 */
export function fullBleed(source) {
  const { width, height } = source;
  const data = Buffer.from(source.data);
  const image = { width, height, data };

  // The square's colour: the darkest pixel on the vertical centre line.
  let dark = [0, 0, 0];
  let darkest = 256;
  const cx = Math.floor(width / 2);
  for (let y = 0; y < height; y += 1) {
    const value = luminance(image, cx, y);
    if (value < darkest) {
      darkest = value;
      const at = (y * width + cx) * 4;
      dark = [data[at], data[at + 1], data[at + 2]];
    }
  }
  // The darkest pixel may be an outlier: take the most common colour among the dark pixels instead.
  const counts = new Map();
  let most = 0;
  for (let i = 0; i < width * height; i += 1) {
    if (luminance(image, i % width, Math.floor(i / width)) > darkest + 24) continue;
    const key = (data[i * 4] << 16) | (data[i * 4 + 1] << 8) | data[i * 4 + 2];
    const count = (counts.get(key) || 0) + 1;
    counts.set(key, count);
    if (count > most) {
      most = count;
      dark = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
    }
  }
  const threshold = (dark[0] * 299 + dark[1] * 587 + dark[2] * 114) / 1000 + 24;

  const outside = new Uint8Array(width * height);
  const stack = [];
  function visit(x, y) {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const index = y * width + x;
    if (outside[index] === 1 || luminance(image, x, y) <= threshold) return;
    outside[index] = 1;
    stack.push(index);
  }
  for (let x = 0; x < width; x += 1) {
    visit(x, 0);
    visit(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    visit(0, y);
    visit(width - 1, y);
  }
  while (stack.length > 0) {
    const index = stack.pop();
    const x = index % width;
    const y = (index - x) / width;
    visit(x + 1, y);
    visit(x - 1, y);
    visit(x, y + 1);
    visit(x, y - 1);
  }

  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      if (outside[index] === 1) {
        data[index * 4] = dark[0];
        data[index * 4 + 1] = dark[1];
        data[index * 4 + 2] = dark[2];
        data[index * 4 + 3] = 255;
      } else {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (right < left || bottom < top) throw new Error('the source icon has no dark square');

  // A square crop centred on the brand square, as large as the square's shorter side.
  const size = Math.min(right - left + 1, bottom - top + 1);
  const cropLeft = Math.max(0, Math.min(width - size, Math.round((left + right + 1 - size) / 2)));
  const cropTop = Math.max(0, Math.min(height - size, Math.round((top + bottom + 1 - size) / 2)));
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    data.copy(out, y * size * 4, ((cropTop + y) * width + cropLeft) * 4, ((cropTop + y) * width + cropLeft + size) * 4);
  }
  return { image: { width: size, height: size, data: out }, background: dark };
}

export function render(source, size) {
  const bleed = fullBleed(source);
  return encodePng(flatten(resize(bleed.image, size, size), bleed.background), { alpha: false });
}

/** Compare decoded pixels: the compressed bytes may differ between zlib versions. */
function samePixels(left, right) {
  const a = decodePng(left);
  const b = decodePng(right);
  return a.width === b.width && a.height === b.height && a.data.equals(b.data);
}

function main() {
  const check = process.argv.includes('--check');
  const source = decodePng(fs.readFileSync(path.join(ROOT, SOURCE)));
  let problems = 0;
  for (const icon of ICONS) {
    const target = path.join(ROOT, icon.file);
    const bytes = render(source, icon.size);
    if (check) {
      if (!fs.existsSync(target)) {
        console.error('missing: ' + icon.file);
        problems += 1;
      } else if (!samePixels(fs.readFileSync(target), bytes)) {
        console.error('out of date: ' + icon.file);
        problems += 1;
      } else {
        console.log('ok: ' + icon.file + '  ' + icon.size + ' x ' + icon.size);
      }
      continue;
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, bytes);
    console.log(icon.file + '  ' + icon.size + ' x ' + icon.size + '  ' + bytes.length + ' bytes');
  }
  if (problems > 0) {
    console.error('Run: node scripts/make-icons.mjs');
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
