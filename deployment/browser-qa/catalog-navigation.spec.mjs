import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));
const buildRoot = path.resolve(process.env.KIGB_BROWSER_QA_ROOT || path.resolve(here, '../../.build/dist'));
const inventory = JSON.parse(readFileSync(path.join(buildRoot, 'inventory.json'), 'utf8'));
const galleryProduct = inventory.products.find(product => product?.handle && product.images?.length >= 3);

if (!galleryProduct) throw new Error('The browser fixture needs a product with at least three photographs.');

test.beforeEach(async ({ page }) => {
  const pixel = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=',
    'base64'
  );
  await page.route('https://cdn.shopify.com/**', route => route.fulfill({
    status: 200,
    contentType: 'image/png',
    body: pixel
  }));
  await page.route('https://kissitgoodbuy.net/products.json**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ products: [] })
  }));
  await page.route('https://kissitgoodbuy.net/api/**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ errors: [{ message: 'Live data unavailable in the offline release fixture.' }] })
  }));
});

test('a product returns to its place in a filtered and sorted second catalog page', async ({ page }) => {
  const search = '?sort=name&page=2&availability=available';
  await page.goto('/collection.html' + search);

  const cards = page.locator('#products .product-photo[id]');
  await expect(cards).toHaveCount(24);
  const chosen = cards.nth(11);
  const anchorId = await chosen.getAttribute('id');
  expect(anchorId).toMatch(/^find-[a-z0-9][a-z0-9-]*$/);

  await chosen.scrollIntoViewIfNeeded();
  await chosen.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(chosen).toBeInViewport();
  const productHref = await chosen.getAttribute('href');
  expect(productHref).toBeTruthy();
  await chosen.click();

  await expect(page).toHaveURL(new RegExp('/products/[^/]+/$'));
  const back = page.locator('.breadcrumb .catalog-return');
  await expect(back).toHaveText(/Back to results/);
  const returnUrl = new URL(await back.getAttribute('href'));
  expect(returnUrl.pathname).toBe('/collection.html');
  expect(returnUrl.search).toBe(search);
  expect(returnUrl.hash).toBe('#' + anchorId);

  await back.click();
  await expect(page).toHaveURL(url => (
    url.pathname === '/collection.html'
    && url.search === search
    && (!url.hash || url.hash === '#' + anchorId)
  ));
  const returned = page.locator('#' + anchorId);
  await expect(returned).toBeInViewport();
  await expect(returned).toHaveAttribute('href', productHref);
});

test('a directly opened product keeps the ordinary catalog breadcrumb', async ({ page }) => {
  await page.goto('/products/' + encodeURIComponent(galleryProduct.handle) + '/');

  const breadcrumb = page.locator('.breadcrumb');
  await expect(breadcrumb.locator('.catalog-return')).toHaveCount(0);
  await expect(breadcrumb.getByRole('link', { name: 'Shop the finds', exact: true }))
    .toHaveAttribute('href', 'collection.html');
});

test('keyboard arrows select photographs, the image opens details, and only the corner control enlarges', async ({ page }) => {
  await page.goto('/products/' + encodeURIComponent(galleryProduct.handle) + '/');

  const mainPhoto = page.locator('.main-product-image[data-multiple]');
  const detailsLink = mainPhoto.locator('.piece-info-link');
  const enlarge = mainPhoto.locator('[data-photo-open="sharp"]');
  const status = page.locator('#product-photo-status');
  const thumbnails = page.locator('.product-thumbnails [data-photo]');
  await expect(status).toHaveText('Photo 1 of ' + galleryProduct.images.length);

  await detailsLink.focus();
  await detailsLink.press('ArrowRight');
  await expect(status).toHaveText('Photo 2 of ' + galleryProduct.images.length);
  await expect(thumbnails.nth(1)).toHaveAttribute('aria-pressed', 'true');

  await thumbnails.nth(0).click();
  await expect(status).toHaveText('Photo 1 of ' + galleryProduct.images.length);
  await thumbnails.nth(0).press('ArrowRight');
  await expect(thumbnails.nth(1)).toBeFocused();
  await expect(status).toHaveText('Photo 2 of ' + galleryProduct.images.length);

  await detailsLink.click();
  await expect(page).toHaveURL(/#piece-details$/);
  await expect(page.locator('#piece-details')).toBeInViewport();
  await expect(page.locator('#photo-dialog')).not.toBeVisible();

  await enlarge.click();
  await expect(page.locator('#photo-dialog')).toBeVisible();
  await expect(page.locator('#zoom-image')).toHaveAttribute('alt', /./);
});

test.describe('touch gallery', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 }
  });

  test('only the click belonging to a swipe is ignored, even with an immediate second contact', async ({ page }) => {
    await page.goto('/products/' + encodeURIComponent(galleryProduct.handle) + '/');
    const main = page.locator('.main-product-image[data-multiple]');
    const result = await main.evaluate(frame => {
      const enlarge = frame.querySelector('[data-photo-open]');
      const dispatch = (target, type, id, x, y) => target.dispatchEvent(new PointerEvent(type, {
        pointerId: id, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y,
        bubbles: true, cancelable: true, detail: type === 'click' ? 1 : 0
      }));
      const dialog = document.querySelector('#photo-dialog');
      const info = frame.querySelector('.piece-info-link');
      const box = info.getBoundingClientRect();
      const row = box.y + box.height / 2;
      dispatch(info, 'pointerdown', 1, box.x + box.width * .8, row);
      dispatch(info, 'pointerup', 1, box.x + box.width * .2, row);
      const allowed = dispatch(info, 'click', 1, box.x + box.width * .2, row);
      const afterSwipe = dialog.open;
      const circle = enlarge.getBoundingClientRect();
      for (const type of ['pointerdown','pointerup','click']) {
        dispatch(enlarge, type, 2, circle.x + circle.width / 2, circle.y + circle.height / 2);
      }
      return { allowed, afterSwipe, afterTap: dialog.open };
    });
    expect(result).toEqual({ allowed: false, afterSwipe: false, afterTap: true });
    await expect(page.locator('#product-photo-status'))
      .toHaveText('Photo 2 of ' + galleryProduct.images.length);
  });

  test('a horizontal swipe changes the photograph and the next tap enlarges it', async ({ page, context }) => {
    await page.goto('/products/' + encodeURIComponent(galleryProduct.handle) + '/');

    const mainPhoto = page.locator('.main-product-image[data-multiple]');
    const displayed = mainPhoto.locator('#main-product-image');
    const enlarge = mainPhoto.locator('[data-photo-open="sharp"]');
    await displayed.evaluate(img => img.decode());
    const firstSrc = await displayed.evaluate(img => img.currentSrc);
    await mainPhoto.scrollIntoViewIfNeeded();
    await mainPhoto.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const box = await mainPhoto.boundingBox();
    expect(box).toBeTruthy();
    const y = Math.max(20, Math.min(824, box.y + box.height / 2));
    const startX = Math.min(365, box.x + box.width * 0.78);
    const endX = Math.max(25, box.x + box.width * 0.22);
    const cdp = await context.newCDPSession(page);

    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: startX, y, radiusX: 4, radiusY: 4, force: 1 }]
    });
    for (let step = 1; step <= 5; step += 1) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{
          x: startX + ((endX - startX) * step / 5),
          y,
          radiusX: 4,
          radiusY: 4,
          force: 1
        }]
      });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

    await expect(page.locator('#product-photo-status'))
      .toHaveText('Photo 2 of ' + galleryProduct.images.length);
    await expect(page.locator('#photo-dialog')).not.toBeVisible();

    // Wait for the new picture itself to be ready. The status label is set
    // synchronously, even while the browser is still loading that image.
    await expect.poll(() => displayed.evaluate(img => img.currentSrc)).not.toBe(firstSrc);
    await displayed.evaluate(img => img.decode());
    const secondSrc = await displayed.evaluate(img => img.currentSrc);
    // Space the two physical gestures apart. A tap within ~100 ms of a
    // simulated fling can be used by Chromium to stop the gesture.
    await page.waitForTimeout(500);
    await expect(page.locator('#photo-dialog')).not.toBeVisible();
    await enlarge.tap();
    await expect(page.locator('#photo-dialog')).toBeVisible();
    const enlarged = page.locator('#zoom-image');
    await enlarged.evaluate(img => img.decode());
    expect(await enlarged.evaluate(img => img.currentSrc)).toBe(secondSrc);
  });
});

test('a catalog photo opens its listing even at the transparent corners of the zoom control', async ({ page }) => {
  await page.goto('/collection.html');
  const frame = page.locator('#products .piece-photo:has([data-preview-piece])').first();
  const zoom = frame.locator('[data-preview-piece]');
  const details = frame.locator('a.product-photo');
  const href = await details.evaluate(link => link.href);
  await zoom.scrollIntoViewIfNeeded();
  const targets = await zoom.evaluate(button => {
    const { x, y, width, height } = button.getBoundingClientRect();
    const at = (dx, dy) => document.elementFromPoint(x + dx, y + dy)?.closest('a,button');
    return {
      center: at(width / 2, height / 2) === button,
      corners: [[1, 1], [width - 1, 1], [1, height - 1], [width - 1, height - 1]]
        .every(([dx, dy]) => at(dx, dy) === button.previousElementSibling)
    };
  });
  expect(targets).toEqual({ center: true, corners: true });
  await zoom.click();
  const dialog = page.locator('dialog.photo-dialog[open]');
  await expect(dialog).toBeVisible();
  expect(await dialog.locator('img').getAttribute('src')).toBe(await details.locator('img').evaluate(img => img.src));
  await page.keyboard.press('Escape');
  await expect(zoom).toBeFocused();
  const box = await zoom.boundingBox();
  await page.mouse.click(box.x + 1, box.y + 1);
  await expect(page).toHaveURL(href);
  await expect(page.locator('#photo-dialog')).not.toBeVisible();
});
