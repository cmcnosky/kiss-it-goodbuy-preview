#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const assets = path.join(root, 'assets');
const output = path.join(assets, 'social-preview-kiss-it-good-buy-v25');
const require = createRequire(path.join(root, 'deployment/browser-qa/package.json'));
const { chromium } = require('playwright');

async function embedded(filename, type = 'image/webp') {
  const bytes = await readFile(path.join(assets, filename));
  return 'data:' + type + ';base64,' + bytes.toString('base64');
}

// Use the same three works as the home gallery. The nested viewBoxes only
// control framing. Keep both the photographs and the header artwork intact.
const [portrait, glass, art, sign, bold] = await Promise.all([
  embedded('editorial/cat-meets-eames.webp'),
  embedded('editorial/crystal-chandelier-prisms.webp'),
  embedded('editorial/smiroldo-drummer-v2-789.webp'),
  embedded('brand-header-readable-v2.svg', 'image/svg+xml'),
  embedded('grotesk-bold.ttf', 'font/ttf')
]);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="title description">
  <title id="title">Kiss It Good Buy Furniture Consignment in Grapevine, Texas</title>
  <desc id="description">The gallery’s lipstick sign below a cat beside an orange Eames chair, flanked by chandelier prisms and a watercolor of a drummer.</desc>
  <style>
    @font-face { font-family: Grotesk; src: url('${bold}') format('truetype'); font-weight: 700; }
    .mat { stroke: #812c23; stroke-width: 5; }
    .frame { stroke: #812c23; stroke-width: 4; fill: #fff8ed; }
    text { font-family: Grotesk, Arial, sans-serif; font-weight: 700; }
  </style>
  <rect width="1200" height="630" fill="#812c23"/>
  <rect x="8" y="8" width="1184" height="614" fill="none" stroke="#fff8ed" stroke-width="3"/>
  <rect x="14" y="14" width="1172" height="602" class="mat" fill="#cedbb2"/>
  <g id="lighting">
    <rect x="14" y="14" width="268" height="510" class="mat" fill="#edc56b"/>
    <rect x="27" y="27" width="242" height="484" rx="6" class="frame"/>
    <svg x="33" y="33" width="230" height="472" viewBox="82 0 1080 1002" preserveAspectRatio="xMidYMid slice" overflow="hidden">
      <image width="1448" height="1086" href="${glass}"/>
    </svg>
  </g>
  <g id="seating">
    <rect x="295" y="27" width="610" height="303" rx="6" class="frame"/>
    <svg x="301" y="33" width="598" height="291" viewBox="0 209 900 438" preserveAspectRatio="xMidYMid slice" overflow="hidden">
      <image width="900" height="900" href="${portrait}"/>
    </svg>
  </g>
  <g id="art">
    <rect x="918" y="14" width="268" height="510" class="mat" fill="#df7d69"/>
    <rect x="931" y="27" width="242" height="484" rx="6" class="frame"/>
    <svg x="937" y="33" width="230" height="472" viewBox="255 163 464 456" preserveAspectRatio="xMidYMid slice" overflow="hidden">
      <image width="789" height="789" href="${art}"/>
    </svg>
  </g>
  <g id="sign">
    <rect x="298" y="239" width="604" height="286" rx="302" ry="76" fill="#fff8ed" stroke="#812c23" stroke-width="10"/>
    <rect x="308" y="249" width="584" height="266" rx="292" ry="68" fill="none" stroke="#812c23" stroke-width="2.5"/>
    <image x="317" y="261" width="566" height="242" href="${sign}"/>
  </g>
  <g id="location">
    <g id="diamond-rule" transform="translate(226 572)" stroke="#812c23">
      <path d="M-162 -4H-21 M21 -4H162" stroke-width="5"/>
      <path d="M-162 4H-21 M21 4H162" stroke-width="2.5"/>
      <path d="M-11 0L0 -11L11 0L0 11Z" fill="#812c23" stroke="none"/>
    </g>
    <use href="#diamond-rule" x="748"/>
    <text x="600" y="588" fill="#302c28" text-anchor="middle" font-size="48" letter-spacing="-1.2">Grapevine, Texas</text>
  </g>
</svg>`;

await writeFile(output + '.svg', svg);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(output + '.svg').href);
  const checks = await page.evaluate(async () => {
    await document.fonts.ready;
    const images = [...document.querySelectorAll('image')];
    await Promise.all(images.map(image => image.decode()));
    const bounds = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
    return {
      count: images.length,
      font: document.fonts.check('700 48px Grotesk'),
      sign: bounds('#sign'),
      label: bounds('#location text')
    };
  });
  assert.equal(checks.count, 4);
  assert.ok(checks.font, 'Storefront font failed to load');
  // A centered square on a 1200 x 630 preview spans x = 285 through 915.
  assert.ok(checks.sign.left >= 295 && checks.sign.right <= 905, 'Sign outside square crop');
  assert.ok(checks.label.left > 395 && checks.label.right < 805, 'Location touches the divider');
  assert.ok(checks.label.top > checks.sign.bottom + 5 && checks.label.bottom < 614, 'Location overlaps the frame');
  await page.screenshot({ path: output + '.png', animations: 'disabled' });
} finally {
  await browser.close();
}
