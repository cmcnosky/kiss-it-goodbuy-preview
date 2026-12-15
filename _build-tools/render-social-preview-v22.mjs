#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const assets = path.join(root, 'assets');
const output = path.join(assets, 'social-preview-kiss-it-good-buy-v22');
const require = createRequire(path.join(root, 'deployment/browser-qa/package.json'));
const { chromium } = require('playwright');

async function embedded(filename, type) {
  const bytes = await readFile(path.join(assets, filename));
  return 'data:' + type + ';base64,' + bytes.toString('base64');
}

const [portrait, chair, glass, jazz, logo, bold] = await Promise.all([
  embedded('editorial/cat-meets-eames.webp', 'image/webp'),
  embedded('products/copper-swivel-chair.jpg', 'image/jpeg'),
  embedded('editorial/crystal-chandelier-prisms.webp', 'image/webp'),
  embedded('editorial/smiroldo-drummer-v2-789.webp', 'image/webp'),
  embedded('brand-original.png', 'image/png'),
  embedded('grotesk-bold.ttf', 'font/ttf')
]);

// Keep the entire wordmark and action on a cream 630px square. Photo
// panels flank that square on wide cards and drop away in a center crop.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="title description">
  <title id="title">Kiss It Good Buy Furniture Consignment</title>
  <desc id="description">The original lipstick kiss and store name between four gallery photographs. Shop the inventory.</desc>
  <style>
    @font-face { font-family: Grotesk; src: url('${bold}') format('truetype'); font-weight: 700; }
    text { font-family: Grotesk, Arial, sans-serif; font-weight: 700; }
    .name { font-family: Georgia, serif; font-weight: 400; }
  </style>
  <rect width="1200" height="630" fill="#fff8ed"/>
  <g id="gallery">
    <rect width="285" height="329" fill="#cedbb2"/>
    <svg x="11" y="11" width="263" height="307" viewBox="24 142 490 572" overflow="hidden">
      <image width="900" height="900" href="${portrait}"/>
    </svg>
    <rect y="329" width="285" height="301" fill="#edc56b"/>
    <image x="11" y="340" width="263" height="279" preserveAspectRatio="xMidYMid slice" href="${chair}"/>
    <rect x="915" width="285" height="329" fill="#edc56b"/>
    <image x="926" y="11" width="263" height="307" preserveAspectRatio="xMidYMid slice" href="${glass}"/>
    <rect x="915" y="329" width="285" height="301" fill="#df7d69"/>
    <svg x="926" y="340" width="263" height="279" viewBox="126 141 534 528" preserveAspectRatio="xMidYMid slice" overflow="hidden">
      <image width="789" height="789" href="${jazz}"/>
    </svg>
  </g>
  <g id="identity">
    <path d="M344 73H488 M712 73H856" stroke="#812c23" stroke-width="3"/>
    <svg x="528" y="22" width="144" height="107" viewBox="865 485 1255 930" overflow="hidden">
      <image width="3012" height="1901" href="${logo}"/>
    </svg>
    <g text-anchor="middle" fill="#302c28">
      <text class="name" x="596" y="267" font-size="164" letter-spacing="-4.4">Kiss It</text>
      <text class="name" x="593" y="404" font-size="130" font-style="italic" fill="#b54333" letter-spacing="-4.8">Good Buy</text>
      <text x="600" y="489" font-size="46" letter-spacing="-.75">Furniture Consignment</text>
    </g>
  </g>
  <g id="shop">
    <rect x="344" y="523" width="512" height="80" rx="7" fill="#812c23"/>
    <text x="377" y="576" fill="#fff8ed" font-size="39" letter-spacing="-.7">Shop the inventory</text>
    <path d="M777 563h43m-17-17 17 17-17 17" fill="none" stroke="#fff8ed" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;

await writeFile(output + '.svg', svg);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1});
  await page.goto(pathToFileURL(output + '.svg').href);
  await page.evaluate(async () => {
    await document.fonts.ready;
    if (!document.fonts.check('700 46px Grotesk')) throw Error('Storefront font failed to load');
    for (const el of document.querySelectorAll('text')) {
      const box = el.getBoundingClientRect();
      if (box.left < 295 || box.right > 905 || box.top < 0 || box.bottom > 630)
        throw Error('Text outside center crop: ' + el.textContent);
    }
  });
  await page.screenshot({path:output + '.png',animations:'disabled'});
} finally {
  await browser.close();
}
