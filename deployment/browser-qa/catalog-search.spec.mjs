import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 900 } });

test.beforeEach(async ({ page }) => {
  await page.route('https://kissitgoodbuy.net/**', route => route.abort());
});

async function openFixtureCatalog(page, search) {
  await page.goto(`/collection.html?${search}`);
  await page.evaluate(() => {
    let sequence = 0;
    const product = (title, type, { price = '500.00', item = '' } = {}) => {
      sequence += 1;
      return {
        id: String(960000000000000 + sequence),
        handle: `browser-search-fixture-${sequence}`,
        title,
        body_html: `<p>Item Number: ${item || `BROWSER-${sequence}`}</p>`,
        product_type: type,
        vendor: 'Browser Fixture Maker',
        tags: [],
        created_at: '2026-12-01T12:00:00Z',
        updated_at: '2026-12-01T12:00:00Z',
        published_at: '2026-12-01T12:00:00Z',
        images: [],
        variants: [{
          id: String(860000000000000 + sequence),
          title: 'Default Title',
          available: true,
          price,
          compare_at_price: null,
          sku: item || `BROWSER-${sequence}`,
          position: 1
        }],
        options: []
      };
    };
    const raw = [
      product('Black Leather Test Sofa', 'Sofa', { price: '1250.00', item: 'SOF-101' }),
      product('Test 3-Drw Nightstand', 'Nightstand', { item: 'BED-202' }),
      product('MCM Test Sideboard', 'Sideboard', { item: 'MCM-303' }),
      product('Woodbine Chairside 3-Drw Chest', 'Chest', { item: 'LIV-404' })
    ];
    PRODUCTS = presentProducts(window.KIGBCatalog.normalizeProducts(raw));
    remoteOrder = null;
    remoteSearch = null;
    refreshCatalogResults();
  });
}

test('catalog search understands shopper language and merchant notation', async ({ page }) => {
  await openFixtureCatalog(page, 'q=couch');
  await expect(page.locator('#products .product')).not.toHaveCount(0);
  await expect(page.locator('#products .product-title')).toHaveText(['Black Leather Test Sofa']);

  await openFixtureCatalog(page, 'q=night%20stand');
  await expect(page.locator('#products .product-title')).toHaveText(['Test 3-Drw Nightstand']);

  await openFixtureCatalog(page, 'q=M.C.M.');
  await expect(page.locator('#products .product-title')).toHaveText(['MCM Test Sideboard']);

  await openFixtureCatalog(page, 'q=SOF101');
  await expect(page.locator('#products .product-title')).toHaveText(['Black Leather Test Sofa']);

  await openFixtureCatalog(page, 'q=chair');
  await expect(page.locator('#products .product')).toHaveCount(0);
});

test('synonym searches still obey catalog filters', async ({ page }) => {
  await openFixtureCatalog(page, 'q=couch&budget=1');
  await expect(page.locator('#results-count')).toContainText(/^0 pieces/);
  await expect(page.locator('.catalog-empty h2')).toHaveText('No matches for “couch”');
  await expect(page.getByRole('link', { name: 'Clear search, keep filters' })).toHaveAttribute('href', 'collection.html?budget=1');
  await expect(page.getByRole('link', { name: 'Clear everything' })).toHaveAttribute('href', 'collection.html');
});

test('no-results recovery is readable, specific, and spans the product grid', async ({ page }) => {
  await openFixtureCatalog(page, 'q=velvet%20zeppelin');
  const empty = page.locator('.catalog-empty');
  await expect(empty).toBeVisible();
  await expect(empty).toContainText('Try fewer words, a maker’s name, or the item number.');
  await expect(page.getByRole('link', { name: 'Browse all inventory' })).toHaveAttribute('href', 'collection.html');
  const columns = await empty.evaluate(element => {
    const style = getComputedStyle(element);
    return [style.gridColumnStart, style.gridColumnEnd];
  });
  expect(columns).toEqual(['1', '-1']);
});
