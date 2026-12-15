#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const assets = path.join(root, 'assets');
const output = path.join(assets, 'social-preview-kiss-it-good-buy-v21');
const require = createRequire(path.join(root, 'deployment/browser-qa/package.json'));
const { chromium } = require('playwright');

async function embedded(filename, type) {
  const bytes = await readFile(path.join(assets, filename));
  return 'data:image/' + type + ';base64,' + bytes.toString('base64');
}

const [portrait, glass, jazz, logo] = await Promise.all([
  embedded('editorial/cat-meets-eames.webp', 'webp'),
  embedded('editorial/crystal-chandelier-prisms.webp', 'webp'),
  embedded('editorial/smiroldo-drummer-v2-789.webp', 'webp'),
  embedded('brand-original.png', 'png')
]);

// Both lines of the name and the original kiss fit inside a centered 630px square.
// The photographs can be trimmed by a share client without cutting the lettering.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="title description">
  <title id="title">Kiss It Good Buy Furniture Consignment</title>
  <desc id="description">Kiss It Good Buy Furniture Consignment in Grapevine, Texas. The original lipstick kiss above the store name, framed by orange Eames chairs, crystal chandelier prisms, and a painting of a drummer.</desc>
  <rect width="1200" height="630" fill="#fff8ed"/>
  <rect width="277" height="630" fill="#cedbb2"/>
  <svg x="15" y="15" width="247" height="600" viewBox="78 45 338 821" overflow="hidden">
    <image width="900" height="900" href="${portrait}"/>
  </svg>
  <rect x="923" width="277" height="315" fill="#edc56b"/>
  <image x="938" y="15" width="247" height="285" preserveAspectRatio="xMidYMid slice" href="${glass}"/>
  <rect x="923" y="315" width="277" height="315" fill="#df7d69"/>
  <svg x="938" y="330" width="247" height="285" viewBox="140 137 515 535" preserveAspectRatio="xMidYMid slice" overflow="hidden">
    <image width="789" height="789" href="${jazz}"/>
  </svg>
  <svg x="527" y="27" width="146" height="108" viewBox="865 485 1255 930" overflow="hidden">
    <image width="3012" height="1901" href="${logo}"/>
  </svg>
  <g text-anchor="middle">
    <text x="598" y="272" font-family="Georgia, serif" font-size="158" letter-spacing="-6" fill="#302c28">Kiss It</text>
    <text x="591" y="411" font-family="Georgia, serif" font-size="131" font-style="italic" letter-spacing="-6" fill="#b54333">Good Buy</text>
    <text x="600" y="503" font-family="Arial, sans-serif" font-size="41" font-weight="bold" fill="#302c28">Furniture Consignment</text>
    <path d="M385 542H815" stroke="#8d3126" stroke-width="3"/>
    <text x="600" y="591" font-family="Arial, sans-serif" font-size="30" font-weight="bold" letter-spacing="3" fill="#812c23">GRAPEVINE, TEXAS</text>
  </g>
</svg>`;

await writeFile(output + '.svg', svg);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1});
  await page.goto(pathToFileURL(output + '.svg').href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({path:output + '.png',animations:'disabled'});
} finally {
  await browser.close();
}
