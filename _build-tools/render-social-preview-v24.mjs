#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const assets = path.join(root, 'assets');
const output = path.join(assets, 'social-preview-kiss-it-good-buy-v24');
const require = createRequire(path.join(root, 'deployment/browser-qa/package.json'));
const { chromium } = require('playwright');

async function embedded(filename, type) {
  const bytes = await readFile(path.join(assets, filename));
  return 'data:' + type + ';base64,' + bytes.toString('base64');
}

const [portrait, room, glass, sign, bold] = await Promise.all([
  embedded('editorial/cat-meets-eames.webp', 'image/webp'),
  embedded('editorial/gallery-showroom-v2-1135.webp', 'image/webp'),
  embedded('editorial/crystal-chandelier-prisms.webp', 'image/webp'),
  embedded('brand-header-readable-v2.svg', 'image/svg+xml'),
  embedded('grotesk-bold.ttf', 'font/ttf')
]);

// A centered 630px square retains the complete storefront sign. The city
// and state flank it on the wider card. Both use the storefront typeface.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="title description">
  <title id="title">Kiss It Good Buy Furniture Consignment in Grapevine, Texas</title>
  <desc id="description">The gallery’s arched lipstick sign on sage green below an orange Eames chair, chandelier crystals, and the furnished showroom.</desc>
  <style>
    @font-face { font-family: Grotesk; src: url('${bold}') format('truetype'); font-weight: 700; }
    text { font-family: Grotesk, Arial, sans-serif; font-weight: 700; }
  </style>
  <rect width="1200" height="630" fill="#812c23"/>
  <rect x="7.5" y="7.5" width="1185" height="615" fill="none" stroke="#fff8ed" stroke-width="3"/>
  <g id="gallery">
    <image x="14" y="14" width="584" height="138" preserveAspectRatio="xMidYMid slice" href="${glass}"/>
    <image x="14" y="160" width="584" height="208" preserveAspectRatio="xMidYMid slice" href="${room}"/>
    <svg x="606" y="14" width="580" height="354" viewBox="0 209 900 550" preserveAspectRatio="xMidYMid slice" overflow="hidden">
      <image width="900" height="900" href="${portrait}"/>
    </svg>
  </g>
  <g id="location">
    <rect x="14" y="376" width="1172" height="240" fill="#cedbb2"/>
    <g id="diamond-rule" transform="translate(192 448)">
      <path d="M-86 0H-18 M18 0H86" stroke="#812c23" stroke-width="3"/>
      <path d="M-9 0L0 -9L9 0L0 9Z" fill="#812c23"/>
    </g>
    <use href="#diamond-rule" y="92"/>
    <use href="#diamond-rule" x="816"/>
    <use href="#diamond-rule" x="816" y="92"/>
    <g text-anchor="middle" fill="#302c28" font-size="39" letter-spacing="-1">
      <text x="192" y="507">Grapevine</text>
      <text x="1008" y="507">Texas</text>
    </g>
  </g>
  <g id="sign">
    <rect x="310" y="324" width="580" height="274" rx="290" ry="74" fill="#fff8ed" stroke="#812c23" stroke-width="10"/>
    <rect x="320" y="334" width="560" height="254" rx="280" ry="66" fill="none" stroke="#812c23" stroke-width="2"/>
    <image x="335" y="351" width="530" height="220" href="${sign}"/>
  </g>
</svg>`;

await writeFile(output + '.svg', svg);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1});
  await page.goto(pathToFileURL(output + '.svg').href);
  await page.evaluate(async () => {
    await document.fonts.ready;
    if (!document.fonts.check('700 39px Grotesk')) throw Error('Storefront font failed to load');
    const sign = document.getElementById('sign').getBoundingClientRect();
    if (sign.left < 295 || sign.right > 905 || sign.bottom > 620)
      throw Error('Sign outside square preview');
    for (const el of document.querySelectorAll('text')) {
      const box = el.getBoundingClientRect();
      if (box.left < 96 || box.right > 1104 || (box.left < sign.right && box.right > sign.left))
        throw Error('Location label outside 8:5 preview or over sign: ' + el.textContent);
    }
  });
  await page.screenshot({path:output + '.png',animations:'disabled'});
} finally {
  await browser.close();
}
