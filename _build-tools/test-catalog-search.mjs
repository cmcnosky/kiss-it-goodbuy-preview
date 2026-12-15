import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '..');
const inventory = JSON.parse(fs.readFileSync(path.join(root, 'inventory.json'), 'utf8'));
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8').split('// BROWSER START')[0];
const context = {
  location: new URL('https://example.test/collection.html'),
  URL,
  URLSearchParams,
  Intl,
  Date,
  KIGB_INVENTORY: inventory,
  localStorage: { getItem: () => null }
};
context.window = context;
vm.createContext(context);
for (const file of ['photo-tones.js', 'photo-delivery.js', 'catalog-normalize.js', 'catalog.js', 'commerce.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
}
vm.runInContext(app, context);
const run = code => vm.runInContext(code, context);

function auditCatalog(source) {
  const searches = ['couch', 'night stand', 'dresser', 'vintage glass top', 'vtg w/gls top', 'M.C.M.', 'set of 2 sconces', 'coffee table'];
  const report = Object.fromEntries(searches.map(query => {
    context.auditQuery = query;
    return [query, [...run("filterProducts(PRODUCTS,filterState(new URLSearchParams({q:auditQuery}))).slice(0,6).map(product=>product.title)")]];
  }));
  console.log(JSON.stringify({ source, products: run('PRODUCTS.length'), report }, null, 2));
}

if (process.argv.includes('--audit-current')) {
  auditCatalog('saved inventory snapshot');
  process.exit(0);
}

if (process.argv.includes('--audit-live')) {
  const raw = [];
  for (let page = 1; page <= 100; page += 1) {
    const response = await fetch(`https://kissitgoodbuy.net/products.json?limit=250&page=${page}`);
    assert.equal(response.ok, true, `live inventory page ${page} responds successfully`);
    const batch = (await response.json()).products;
    assert.ok(Array.isArray(batch), `live inventory page ${page} is an array`);
    raw.push(...batch);
    if (batch.length < 250) break;
  }
  context.liveProducts = raw;
  run('PRODUCTS=presentProducts(window.KIGBCatalog.normalizeProducts(liveProducts));remoteOrder=null;remoteSearch=null;');
  auditCatalog('live products.json');
  process.exit(0);
}

let sequence = 0;
function product(title, type, { price = '500.00', available = true, item = '', tags = [] } = {}) {
  sequence += 1;
  const id = String(970000000000000 + sequence);
  return {
    id,
    handle: `search-fixture-${sequence}`,
    title,
    body_html: `<p>Item Number: ${item || `SEARCH-${sequence}`}</p>`,
    product_type: type,
    vendor: 'Search Fixture Maker',
    tags,
    created_at: '2026-12-01T12:00:00Z',
    updated_at: '2026-12-01T12:00:00Z',
    published_at: '2026-12-01T12:00:00Z',
    images: [],
    variants: [{
      id: String(870000000000000 + sequence),
      title: 'Default Title',
      available,
      price,
      compare_at_price: null,
      sku: item || `SEARCH-${sequence}`,
      position: 1
    }],
    options: []
  };
}

const fixtures = [
  product('Black Leather Haven Reclining Sofa 85x34x39', 'Sofa', { price: '1250.00', item: 'SOF-101' }),
  product('Ballard Designs Emile 3-Drw Nightstand', 'Nightstand', { item: 'BED-202' }),
  product('Lane Park Chest 54x19x44', 'Chest', { item: 'BED-303' }),
  product('Antique Mule Cedar Chest W/Two Drawers', 'Chest', { item: 'ANT-404' }),
  product('Woodbine Chairside 3-Drw Chest', 'Chest', { item: 'LIV-454' }),
  product('Veranda Cream 9-Drw Dresser', 'Dresser', { item: 'BED-505' }),
  product('Vtg Korean Yakjang Apothecary Chest W/Gls Top', 'Cabinet', { item: 'VTG-606' }),
  product('S/2 Visual Comfort Scallop Sconces W/Silk Shades', 'Wall Sconce', { item: 'LGT-707' }),
  product('SET/4 Test Dining Chairs', 'Chair Set', { item: 'CHR-757' }),
  product('Sage 2pc Gemma Sectional', 'Sectional', { item: 'SEC-808' }),
  product('MCM G Plan Teak Sideboard', 'Sideboard', { item: 'MCM-909' }),
  product('Hooker Seneca White Wash Credenza', 'Credenza', { item: 'DIN-010' }),
  product('Noguchi Style Glass Cocktail Table', 'Cocktail Table', { item: 'TBL-111' }),
  product('Framed Art Print', 'Artwork', { item: 'ART-212' }),
  product('Smart Home Console', 'Console Cabinet', { item: 'ELC-313' }),
  product('Serena & Lily Balboa Bar Stool', 'Barstool', { item: 'STL-414' }),
  product('Oak Chair One', 'Chair', { item: 'CHR-515' }),
  product('Oak Chair Two', 'Chair', { item: 'CHR-616' })
];
context.fixtureProducts = fixtures;
run('PRODUCTS=presentProducts(window.KIGBCatalog.normalizeProducts(fixtureProducts));remoteOrder=null;remoteSearch=null;');

const handles = query => [...run(`filterProducts(PRODUCTS,filterState(new URLSearchParams(${JSON.stringify(query)}))).map(product=>product.handle)`)];
const titles = query => [...run(`filterProducts(PRODUCTS,filterState(new URLSearchParams(${JSON.stringify(query)}))).map(product=>product.title)`)];

assert.deepEqual(titles('q=couch'), ['Black Leather Haven Reclining Sofa 85x34x39']);
assert.deepEqual(titles('q=night+stand'), ['Ballard Designs Emile 3-Drw Nightstand']);
assert.deepEqual(titles('q=vintage+with+glass+top'), ['Vtg Korean Yakjang Apothecary Chest W/Gls Top']);
assert.deepEqual(titles('q=set+of+2+sconces'), ['S/2 Visual Comfort Scallop Sconces W/Silk Shades']);
assert.deepEqual(titles('q=set+of+4+chairs'), ['SET/4 Test Dining Chairs']);
assert.deepEqual(titles('q=2+piece+sectional'), ['Sage 2pc Gemma Sectional']);
assert.deepEqual(titles('q=M.C.M.+sideboard'), ['MCM G Plan Teak Sideboard']);
assert.deepEqual(titles('q=coffee+table'), ['Noguchi Style Glass Cocktail Table']);
assert.deepEqual(titles('q=serena+and+lily'), ['Serena & Lily Balboa Bar Stool']);
assert.deepEqual(titles('q=SOF101'), ['Black Leather Haven Reclining Sofa 85x34x39']);

assert.deepEqual(titles('q=dresser'), [
  'Veranda Cream 9-Drw Dresser',
  'Lane Park Chest 54x19x44'
], 'dresser includes drawer-style chests, but not a cedar storage chest');
assert.deepEqual(titles('q=art'), ['Framed Art Print'], 'word-prefix matching must not match “Smart”');
assert.deepEqual(titles('q=sideboard'), [
  'MCM G Plan Teak Sideboard',
  'Hooker Seneca White Wash Credenza'
]);
assert.equal(handles('q=---').length, 0, 'punctuation without a searchable term must not return the full catalog');

assert.equal(handles('q=couch&budget=1000').length, 0, 'synonyms still obey the price filter');
assert.equal(handles('q=couch&budget=1300&type=Sofa&availability=available').length, 1, 'synonyms preserve type and stock filters');
assert.equal(handles('q=couch&availability=sold').length, 0, 'stock filters are not bypassed by search');

run("remoteSearch={query:'couch',productIds:[]};remoteOrder=remoteSearch;");
assert.deepEqual(titles('q=couch'), ['Black Leather Haven Reclining Sofa 85x34x39'], 'an empty remote response must not erase a valid local synonym match');
run(`remoteSearch={query:'chair',productIds:[
  'gid://shopify/Product/'+PRODUCTS.find(product=>product.title==='Oak Chair Two').id,
  'gid://shopify/Product/'+PRODUCTS.find(product=>product.title==='Oak Chair One').id
]};remoteOrder=remoteSearch;`);
assert.deepEqual(titles('q=chair'), ['Oak Chair Two', 'Oak Chair One', 'SET/4 Test Dining Chairs'], 'Shopify relevance order remains authoritative for its own hits, followed by other valid local matches');
run('remoteSearch=null;remoteOrder=null;');

const emptyWithBudget = run("catalogResults(filterState(new URLSearchParams('q=velvet+zeppelin&budget=200')))");
assert.match(emptyWithBudget, /No matches for “velvet zeppelin”/);
assert.match(emptyWithBudget, /href="collection\.html\?budget=200">Clear search, keep filters<\/a>/);
assert.match(emptyWithBudget, /Clear everything/);
const searchOnly = run("catalogResults(filterState(new URLSearchParams('q=velvet+zeppelin')))");
assert.match(searchOnly, /href="collection\.html">Browse all inventory<\/a>/);
assert.doesNotMatch(searchOnly, /sort=relevance/, 'clearing a search must not leave a meaningless relevance sort in the URL');

console.log('Catalog search checks passed: furniture aliases, merchant abbreviations, punctuation, false-positive boundaries, filters, remote ordering, and no-results recovery.');
