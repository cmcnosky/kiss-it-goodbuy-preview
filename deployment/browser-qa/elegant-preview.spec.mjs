import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));
const buildRoot = path.resolve(process.env.KIGB_BROWSER_QA_ROOT || path.resolve(here, '../../.build/dist'));
const inventory = JSON.parse(readFileSync(path.join(buildRoot, 'inventory.json'), 'utf8'));
const piece = inventory.products.find(product => product.available && product.images?.length
  && product.itemNumber && product.variants.length === 1 && product.variants[0].available
  && !/gift.?card/i.test(product.title + ' ' + product.sourceProductType));
if (!piece) throw new Error('Elegant preview checks need an available photographed single-variant listing.');
const productPath = '/products/' + encodeURIComponent(piece.handle) + '/';
const searchPath = '/collection.html?q=' + encodeURIComponent(piece.itemNumber);
const viewports = [
  ['small phone', { width: 320, height: 812 }],
  ['phone', { width: 390, height: 844 }],
  ['tablet', { width: 768, height: 900 }],
  ['desktop', { width: 1440, height: 1000 }]
];

// Keep the staged real catalog and image URLs. Photo responses are small fixtures
// for routing/interaction checks; separate visual QA renders the real photographs.
// These checks never create a Shopify cart or send a submission.
test.beforeEach(async ({ page }) => {
  const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=', 'base64');
  await page.route('https://cdn.shopify.com/**', route => route.fulfill({ status: 200, contentType: 'image/png', body: pixel }));
  await page.route(/\/assets\/(?:editorial|catalog-clarity)\/.*\.(?:webp|png|jpe?g)(?:\?|$)/, route => route.fulfill({ status: 200, contentType: 'image/png', body: pixel }));
  await page.route('https://kissitgoodbuy.net/products.json**', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ products: [] })
  }));
  await page.route('https://kissitgoodbuy.net/api/**', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ errors: [{ message: 'Live data unavailable in the offline release fixture.' }] })
  }));
});

async function expectElegant(page) {
  await page.waitForLoadState('networkidle');
  await expect(page.locator('html')).toHaveAttribute('data-style', 'elegant');
  await expect(page.locator('.style-preview-bar')).toHaveCount(1);
  expect(new URL(page.url()).searchParams.get('style')).toBe('elegant');
}

async function expectCatalogQuery(page, values) {
  await expect(page).toHaveURL(url => url.pathname === '/collection.html'
    && url.searchParams.get('style') === 'elegant'
    && Object.entries(values).every(([key, value]) => url.searchParams.get(key) === value));
  await expectElegant(page);
}

async function productRecord(page) {
  return page.locator('.product-page').evaluate(element => ({
    title: element.querySelector('h1').textContent,
    price: element.querySelector('.product-price').textContent,
    facts: element.querySelector('.product-facts').textContent,
    description: element.querySelector('.product-description').textContent,
    photos: [...element.querySelectorAll('.product-thumbnails img')].map(image => image.getAttribute('src')),
    original: [...element.querySelectorAll('a')].find(link => link.textContent.includes('original listing'))?.getAttribute('href')
  }));
}

test('ordinary URLs remain the current design without a comparison preference', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveAttribute('data-style', /./);
  await expect(page.locator('.style-preview-bar')).toHaveCount(0);
  expect(await page.evaluate(() => typeof window.KIGBStyle)).toBe('undefined');
  await expect(page.locator('.wordmark')).toHaveAttribute('href', 'index.html');
  await expect(page.locator('.home-search [name="style"]')).toHaveCount(0);
  const currentBorder = await page.locator('article.product').first().evaluate(card => getComputedStyle(card).borderTopWidth);
  expect(parseFloat(currentBorder)).toBeGreaterThan(0);
  await page.goto('/collection.html');
  await expect(page.locator('#products .product')).toHaveCount(Math.min(24, inventory.products.length));
  await expect(page.locator('#results-count')).toContainText('of ' + inventory.products.length);
  await expect(page.locator('#products .product-photo').first()).not.toHaveAttribute('href', /style=/);
});

for (const [name, viewport] of viewports) {
  for (const route of ['/', '/collection.html', productPath, '/cart.html', '/consign.html', '/visit.html']) {
  test(`elegant ${route} retains readable page structure at ${name} width`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
      await page.goto(route + '?style=elegant');
      await expectElegant(page);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('main')).toBeVisible();
      await expect(page.locator('.site-header .wordmark img')).toHaveAttribute('alt', 'Kiss It Good Buy — Furniture Consignment');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), route + ' has no horizontal overflow').toBe(true);
      const compare = page.getByRole('link', { name: 'View current style', exact: true });
      await compare.focus();
      await expect(compare).toBeFocused();
      const outline = await compare.evaluate(link => ({ style: getComputedStyle(link).outlineStyle, width: getComputedStyle(link).outlineWidth }));
      expect(outline.style).not.toBe('none');
      expect(parseFloat(outline.width)).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
  }
}

test('native homepage search carries the design through the real item-number search', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?style=elegant');
  const form = page.locator('.home-search');
  await expect(form.locator('input[name="style"]')).toHaveValue('elegant');
  await form.getByRole('searchbox').fill(piece.itemNumber);
  await form.getByRole('button', { name: 'Search', exact: true }).click();
  await expectCatalogQuery(page, { q: piece.itemNumber });
  await expect(page.locator('#products [data-save="' + piece.handle + '"]')).toBeVisible();
  await expect(page.locator('#products .card-dimensions').first()).not.toHaveText('');
  await expect(page.locator('#products .price').first()).toContainText('$');
  expect(await page.locator('#products .product').first().evaluate(card => getComputedStyle(card).borderTopWidth)).toBe('0px');
});

test('phone menu search remains usable and carries the design', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?style=elegant');
  const menu = page.locator('[data-menu]');
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#main-nav')).toBeVisible();
  await page.locator('#menu-query').fill(piece.itemNumber);
  await page.locator('.menu-search button[type="submit"]').click();
  await expectCatalogQuery(page, { q: piece.itemNumber });
  await expect(page.locator('#products [data-save="' + piece.handle + '"]')).toBeVisible();
});

test('desktop filters, sorting, pagination, and clearing retain the alternate', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/collection.html?style=elegant');
  await expectElegant(page);
  await page.locator('#desktop-availability').selectOption('available');
  await page.locator('#desktop-min').fill('1');
  await page.locator('#desktop-filters').getByRole('button', { name: 'Apply filters' }).click();
  await expectCatalogQuery(page, { availability: 'available', min: '1' });
  await page.locator('#catalog-sort').selectOption('price-low');
  await expectCatalogQuery(page, { availability: 'available', min: '1', sort: 'price-low' });
  const prices = await page.locator('#products .price').allTextContents();
  const numbers = prices.map(price => Number(price.match(/[\d,]+(?:\.\d+)?/)[0].replaceAll(',', '')));
  expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
  if (await page.getByRole('link', { name: 'Next page', exact: true }).count()) {
    await page.getByRole('link', { name: 'Next page', exact: true }).click();
    await expectCatalogQuery(page, { page: '2', availability: 'available', sort: 'price-low' });
  }
  await page.locator('#desktop-filters').getByRole('link', { name: 'Clear all', exact: true }).click();
  await expectCatalogQuery(page, {});
  expect([...new URL(page.url()).searchParams.entries()]).toEqual([['style', 'elegant']]);
  await expect(page.locator('#results-count')).toContainText('of ' + inventory.products.length);
});

test('phone filter dialog applies and clears filters without losing the alternate', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 812 });
  await page.goto('/collection.html?style=elegant');
  await page.locator('[data-open-filters]').click();
  const dialog = page.locator('#filter-dialog');
  await expect(dialog).toBeVisible();
  await page.locator('#mobile-availability').selectOption('available');
  await page.locator('#mobile-budget').fill('500');
  await dialog.getByRole('button', { name: 'Show results', exact: true }).click();
  await expectCatalogQuery(page, { availability: 'available', budget: '500' });
  await expect(page.locator('[data-open-filters] .filter-count')).toHaveText('2');
  await page.locator('[data-open-filters]').click();
  await dialog.getByRole('link', { name: 'Clear all', exact: true }).click();
  await expectCatalogQuery(page, {});
  await expect(page.locator('#results-count')).toContainText('of ' + inventory.products.length);
});

test('deep product details keep the actual listing, photographs, dimensions, price, and official links', async ({ page }) => {
  await page.goto(productPath);
  const ordinary = await productRecord(page);
  await page.goto(productPath + '?style=elegant');
  await expectElegant(page);
  expect(await productRecord(page)).toEqual(ordinary);
  await expect(page.locator('base')).toHaveAttribute('href', '../../');
  const originalLink = page.getByRole('link', { name: 'View the store’s original listing ↗', exact: true });
  await expect(originalLink).toHaveAttribute('href', piece.productUrl);
  await expect(page.locator('a[href^="tel:"]').first()).toHaveAttribute('href', 'tel:+18174819754');
  await expect(page.locator('.breadcrumb').getByRole('link', { name: 'Shop the finds', exact: true }))
    .toHaveAttribute('href', /\/collection\.html\?style=elegant$/);
  const zoom = page.locator('[data-photo-open="sharp"]');
  await zoom.click();
  await expect(page.locator('#photo-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(zoom).toBeFocused();
});

test('save, quick add, dynamic bag links, and the shortlist work within the alternate', async ({ page }) => {
  await page.goto(searchPath + '&style=elegant');
  const save = page.locator('#products [data-save="' + piece.handle + '"]');
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#products [data-quick-add="' + piece.handle + '"]').click();
  const bagLink = page.locator('#products [data-bag-for="' + piece.handle + '"]');
  await expect(bagLink).toHaveAttribute('href', /\/cart\.html\?style=elegant$/);
  await expect(bagLink).toBeFocused();
  await bagLink.click();
  await expectElegant(page);
  await expect(page.locator('.cart-line')).toHaveCount(1);
  await expect(page.locator('.cart-line')).toContainText(piece.title);
  await page.locator('.site-header .shortlist-link').click();
  await expectElegant(page);
  await expect(page.locator('main [data-save="' + piece.handle + '"]')).toHaveAttribute('aria-pressed', 'true');
});

test('product navigation and Back to results retain filtered context and mode', async ({ page }) => {
  await page.goto(searchPath + '&style=elegant&sort=price-low');
  const photo = page.locator('#products .product-photo').first();
  await photo.click();
  await expectElegant(page);
  await expect(page).toHaveURL(url => url.pathname.startsWith('/products/'));
  const back = page.locator('.catalog-return');
  await expect(back).toBeVisible();
  const resultUrl = new URL(await back.getAttribute('href'));
  expect(resultUrl.searchParams.get('q')).toBe(piece.itemNumber);
  expect(resultUrl.searchParams.get('sort')).toBe('price-low');
  expect(resultUrl.searchParams.get('style')).toBe('elegant');
  await back.click();
  await expectCatalogQuery(page, { q: piece.itemNumber, sort: 'price-low' });
});

test('comparison exit preserves the page context and does not persist a theme preference', async ({ page }) => {
  await page.goto(searchPath + '&style=elegant&sort=price-low#products');
  await page.getByRole('link', { name: 'View current style', exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === '/collection.html'
    && url.searchParams.get('q') === piece.itemNumber && url.searchParams.get('sort') === 'price-low'
    && !url.searchParams.has('style') && url.hash === '#products');
  await expect(page.locator('html')).not.toHaveAttribute('data-style', /./);
  await expect(page.locator('.style-preview-bar')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('html')).not.toHaveAttribute('data-style', /./);
  await page.goBack();
  await expectElegant(page);
  await page.goForward();
  await expect(page.locator('html')).not.toHaveAttribute('data-style', /./);
});

test('Owner Studio remains outside the alternate presentation', async ({ page }) => {
  await page.goto('/?style=elegant');
  const studioLink = page.locator('.account-menu-panel a[href="studio.html"]');
  await expect(studioLink).toHaveCount(1);
  await page.goto('/studio.html?style=elegant');
  await expect(page.locator('html')).not.toHaveAttribute('data-style', /./);
  await expect(page.locator('.style-preview-bar')).toHaveCount(0);
  await expect(page.locator('#studio-login-form')).toBeVisible();
});
