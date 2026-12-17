#!/usr/bin/env node
// Render with Node 24 and the storefront's pinned Playwright Chromium.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { crc32 } from 'node:zlib';

const root = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(root, 'deployment/browser-qa/package.json'));
const sharp = createRequire(import.meta.url)('sharp');
const { chromium } = require('playwright');
const artwork = path.join(root, 'assets/social-preview-kiss-it-good-buy-');
const source = await readFile(artwork + 'v25.svg', 'utf8');
const css = await readFile(path.join(root, 'integration.css'), 'utf8');
const shared = css.match(/@property --kiss-beat[\s\S]+?(?=\/\* End shared sign motion\.)/);
assert.ok(shared, 'Missing storefront sign animation');
const svg = source.replace('<g id="sign">', '<g id="sign" class="kiss-sign">')
  .replace('</style>', `
    <![CDATA[
    ${shared[0]}
    ]]>
    /* Reserve space between the edge of the plaque and the two photographs. */
    #sign { --cream: #fff8ed; --frame: #812c23; --frame-pulse: .014; --print-pulse: .026; }
    #sign, #sign image { transform-box: fill-box; transform-origin: center; }
    @media screen and (prefers-reduced-motion: no-preference) {
      #sign rect:first-child { fill: var(--sign-paper); stroke: var(--sign-edge); }
      #sign rect:nth-child(2) { stroke: var(--sign-trim); }
      #sign image { transform: var(--sign-zoom); filter: var(--sign-ink); }
    }
  </style>`);
const temp = path.join(root, '.build/social-preview-kiss-it-good-buy-v26.svg');
await mkdir(path.dirname(temp), {recursive:true});
await writeFile(temp, svg);

// Keep the full photographic composition in the default PNG. Only the
// rectangle surrounding the sign needs to be replaced on later frames.
const canvas = { x: 0, y: 0, width: 1200, height: 630 };
const region = { x: 282, y: 226, width: 636, height: 312 };
function uint32(...values) {
  const buf = Buffer.alloc(values.length * 4);
  values.forEach((v, i) => buf.writeUInt32BE(v, i * 4));
  return buf;
}
function chunk(name, data) {
  const body = Buffer.concat([Buffer.from(name), data]);
  return Buffer.concat([uint32(data.length), body, uint32(crc32(body))]);
}
function readFrame(png, clip) {
  const chunks = [];
  for (let i = 8; i < png.length;) {
    const length = png.readUInt32BE(i);
    const name = png.toString('ascii', i + 4, i + 8);
    if (name === 'IDAT') chunks.push(png.subarray(i + 8, i + 8 + length));
    i += length + 12;
  }
  assert.equal(png.readUInt32BE(16), clip.width);
  assert.equal(png.readUInt32BE(20), clip.height);
  assert.ok(chunks.length);
  return Buffer.concat(chunks);
}
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1,reducedMotion:'no-preference'});
  await page.goto(pathToFileURL(temp).href);
  const duration = await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.querySelectorAll('image')].map(image => image.decode()));
    const pulse = document.getAnimations().find(a => a.animationName === 'kiss-pulse');
    pulse.pause();
    return pulse.effect.getTiming().duration;
  });
  // Start on the warmest beat, so clients that flatten the card still
  // have the complete sign. Use a single long delay for the rest interval.
  const times = [];
  for (const [start,end,steps] of [[14,24,10],[24,34,10],[34,55,20],[55,100,1],[100,114,14]]) {
    for (let i=0; i<steps; i++) times.push(Math.round(duration * (start + i*(end-start)/steps)/100));
  }
  let sequence = 0, format, previous;
  const out = [];
  for (const [i,time] of times.entries()) {
    const clip = i === 0 ? canvas : region;
    const bounds = await page.evaluate(t => {
      document.getAnimations().find(a => a.animationName === 'kiss-pulse').currentTime = t;
      return document.getElementById('sign').getBoundingClientRect().toJSON();
    }, time);
    assert.ok(bounds.left >= 293 && bounds.right <= 907 && bounds.top >= 232 && bounds.bottom <= 532);
    if (!i) assert.ok(bounds.width > 611, 'Missing pulse on the default frame');
    const shot = await page.screenshot({ clip, animations:'allow' });
    const raw = {width:clip.width,height:clip.height,channels:4};
    const rgba = await sharp(shot).ensureAlpha().raw().toBuffer();
    if (i === 0) {
      previous = await sharp(shot).extract({left:region.x,top:region.y,width:region.width,height:region.height}).ensureAlpha().raw().toBuffer();
    } else {
      // APNG OVER lets the decoder reuse unchanged pixels losslessly.
      const frame = Buffer.from(rgba);
      for (let j=0; j<rgba.length; j+=4) {
        if (rgba.readUInt32LE(j) === previous.readUInt32LE(j)) rgba.writeUInt32LE(0,j);
      }
      previous = frame;
    }
    const png = await sharp(rgba,{raw}).png({compressionLevel:9,adaptiveFiltering:!i}).toBuffer();
    if (!i) {
      format = png.subarray(24,29);
      out.push(png.subarray(0,33),chunk('acTL',uint32(times.length,0)));
    } else assert.deepEqual(png.subarray(24,29), format);
    const delay = (times[i+1] ?? duration + times[0]) - time;
    const timing = Buffer.alloc(6); // milliseconds, dispose=NONE
    timing[5] = i ? 1 : 0; // OVER for deltas, SOURCE on each restart
    timing.writeUInt16BE(delay);
    timing.writeUInt16BE(1000,2);
    out.push(chunk('fcTL',Buffer.concat([uint32(sequence++,clip.width,clip.height,clip.x,clip.y),timing])));
    const pixels = readFrame(png,clip);
    out.push(!i ? chunk('IDAT',pixels) : chunk('fdAT',Buffer.concat([uint32(sequence++),pixels])));
  }
  out.push(chunk('IEND',Buffer.alloc(0)));
  const card = Buffer.concat(out);
  console.log(`Animated link preview: ${times.length} frames, ${duration} ms, ${card.length} bytes.`);
  assert.ok(card.length < 5000000, 'Share card exceeds size budget');
  await writeFile(artwork + 'v26.png',card);
} finally {
  await browser.close();
}
