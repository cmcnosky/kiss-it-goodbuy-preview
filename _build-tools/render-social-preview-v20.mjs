#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const assets = path.join(root, 'assets');
const output = path.join(assets, 'social-preview-kiss-it-good-buy-v20');
const require = createRequire(path.join(root, 'deployment/browser-qa/package.json'));
const { chromium } = require('playwright');

async function embedded(filename, type) {
  const bytes = await readFile(path.join(assets, filename));
  return 'data:image/' + type + ';base64,' + bytes.toString('base64');
}

const [portrait, glass, logo] = await Promise.all([
  embedded('editorial/cat-meets-eames.webp', 'webp'),
  embedded('editorial/crystal-chandelier-prisms.webp', 'webp'),
  embedded('brand-original.png', 'png')
]);

// Both lines of the name and the original kiss fit inside a centered 630px square.
// The photographs can be trimmed by a share client without cutting the lettering.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="title description">
  <title id="title">Kiss It Good Buy Furniture Consignment</title>
  <desc id="description">The original red lipstick kiss and the store name between crystal chandelier prisms and the showroom’s orange Eames chairs. Grapevine, Texas.</desc>
  <rect width="1200" height="630" fill="#fff8ed"/>
  <image x="0" y="0" width="276" height="557" preserveAspectRatio="xMidYMid slice" href="${glass}"/>
  <rect x="915" width="285" height="557" fill="#cedbb2"/>
  <svg x="928" y="13" width="259" height="531" viewBox="90 55 397 815" overflow="hidden">
    <image width="900" height="900" href="${portrait}"/>
  </svg>
  <svg x="531" y="35" width="138" height="102" viewBox="865 485 1255 930" overflow="hidden">
    <image width="3012" height="1901" href="${logo}"/>
  </svg>
  <g text-anchor="middle">
    <text x="599" y="272" font-family="Georgia, serif" font-size="143" letter-spacing="-5" fill="#302c28">Kiss It</text>
    <text x="601" y="409" font-family="Georgia, serif" font-size="126" font-style="italic" letter-spacing="-5" fill="#b54333">Good Buy</text>
    <text x="600" y="489" font-family="Arial, sans-serif" font-size="38" font-weight="bold" fill="#302c28">Furniture consignment</text>
  </g>
  <rect y="557" width="1200" height="73" fill="#df7d69"/>
  <text x="600" y="604" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" font-weight="bold" letter-spacing="2" fill="#302c28">GRAPEVINE, TEXAS</text>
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
