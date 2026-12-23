'use strict';
const $=(s,root=document)=>root.querySelector(s);
const $$=(s,root=document)=>[...root.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:n%1?2:0,maximumFractionDigits:2}).format(n);
const icons={expand:'<path d="M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7"/>',search:'<circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/>',heart:'<path d="M20.8 4.8a5.5 5.5 0 0 0-7.8 0L12 5.9l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.4a5.5 5.5 0 0 0 0-7.8Z"/>',arrow:'<path d="M4 12h16M14 6l6 6-6 6"/>',close:'<path d="m5 5 14 14M19 5 5 19"/>',menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',bag:'<path d="M5 7h14l1 14H4L5 7Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/>',user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>'};
const icon=n=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${icons[n]||icons.arrow}</svg>`;
const urls={shop:'https://kissitgoodbuy.net/collections/all',account:'https://kissitgoodbuy.net/account',newsletter:'https://kissitgoodbuy.net/#newsletter-form-sections--20243435815149__footer',facebook:'https://www.facebook.com/kissitgoodbuyconsignment',tiktok:'https://www.tiktok.com/@kigb_grapevine',maps:'https://www.google.com/maps/search/?api=1&query=Kiss+It+Good+Buy+201+East+Franklin+Street+Grapevine+TX+76051',reviews:'https://www.google.com/maps/place/Kiss+It+Good+Buy+Grapevine+Furniture+Consignment/@32.9370941,-97.0776191,16z/data=!4m8!3m7!1s0x864c2b39422af9a7:0xcee2485ca1a813c1!8m2!3d32.9370941!4d-97.0776191!9m1!1b1!16s%2Fg%2F1tcz_y45',portal:'https://kissitgoodbuy.net/apps/consignor'};
const Photos=window.KIGBPhotos;
const baseInventory=window.KIGB_INVENTORY||{products:[],collections:[],fetchedAt:''};
const studioState=window.KIGBStudioState?.read?.()||{active:false,draft:{}};
const studioActive=studioState.active===true;
if(studioActive)window.KIGBStyle?.disable();
const cartStorageKey=studioActive?'kigb-studio-cart-v1':'kigb-cart-v1',favoritesStorageKey=studioActive?'kigb-studio-favorites':'kigb-favorites',recentStorageKey=studioActive?'kigb-studio-recent':'kigb-recent';
const studioContent=(key,fallback)=>studioActive?(studioState.draft.content?.[key]??fallback):fallback;
let inventory=studioActive&&window.KIGBStudioRuntime?window.KIGBStudioRuntime.applyInventory(baseInventory,studioState.draft):baseInventory;
const edits=window.PRODUCTS||[];
// Only expand inventory shorthand in the display copy. The source title,
// search data, measurements, condition notes and owner edits stay intact.
function shopTitle(product,preferred){
 if(product._studioEditedTitle)return product.title;
 const title=window.KIGBCatalog.accurateTitle({...product,displayTitle:preferred});
 if(title!==product.title)return title;
 const size=String(product.dimensionsRaw||'').trim();
 const withoutSize=size && title.endsWith(' '+size) && /\d\s*(?:[LWDH]\s*)?[x×]\s*\d/i.test(size)
  ?title.slice(0,-size.length).trim():title;
 return withoutSize.replace(/\bVtg\b/ig,'Vintage').replace(/\bW\s*\/\s*(?=[A-Za-z]{2})/g,'with ')
  .replace(/\bGls\b/ig,'Glass').replace(/\b(\d+)-Lt\b/ig,'$1-Light')
  .replace(/\b(\d+)pc\b/ig,'$1-Piece');
}
function presentProducts(list){return list.map(p=>{const images=Photos.gallery(p),old=edits.find(x=>x.handle===p.handle),preferredTitle=p._studioEditedTitle?p.title:(old?.displayTitle||p.title),displayTitle=shopTitle(p,preferredTitle);return {...p,images,exactTitle:p.title,displayTitle,image:images[0]?.src||'assets/brand-original.png',altImage:images[1]?.src,dimensionsShort:/gift.?card/i.test(p.title)?`${money(p.minPrice)}–${money(p.maxPrice)} denominations`:p.dimensionsRaw||'Measurements: ask the gallery',category:p.sourceProductType||'Gallery find',itemNumber:p.itemNumber||p.variants[0]?.sku||'',referenceId:String(p.id)};});}
function catalogCardinality(products){if(!Array.isArray(products)||!products.length)throw new Error('Catalog contains no products');const productIds=new Set(),handles=new Set(),variantIds=new Set();for(const product of products){const id=String(product?.id||''),handle=String(product?.handle||'');if(!/^\d+$/.test(id)||productIds.has(id))throw new Error('Catalog has a missing or duplicate product ID');if(!/^[a-z0-9][a-z0-9-]{0,254}$/.test(handle)||handles.has(handle))throw new Error('Catalog has a missing or duplicate product handle');if(!Array.isArray(product.variants)||!product.variants.length)throw new Error('Catalog product has no variants');productIds.add(id);handles.add(handle);for(const variant of product.variants){const variantId=String(variant?.id||'');if(!/^\d+$/.test(variantId)||variantIds.has(variantId))throw new Error('Catalog has a missing or duplicate variant ID');variantIds.add(variantId);}}return {products:productIds.size,variants:variantIds.size};}
function assertLiveCatalogComplete(products,baselineProducts=baseInventory.products){const current=catalogCardinality(products),baseline=catalogCardinality(baselineProducts);for(const key of ['products','variants']){const lost=baseline[key]-current[key];if(lost>=10&&lost/baseline[key]>=.25)throw new Error(`Live catalog ${key} fell from ${baseline[key]} to ${current[key]}`);}return current;}
let PRODUCTS=presentProducts(inventory.products),liveState='snapshot',liveTime=inventory.fetchedAt,refreshPromise=null;
let remoteOrder=null,remoteSearch=null;
const staticHandles=new Set(baseInventory.products.map(p=>p.handle));
const numericProductId=id=>String(id).split('/').pop();
let saved=new Set(),storageWorks=true,cartLines=[],recent=[];
function readStoredJson(key){let raw;try{raw=localStorage.getItem(key);}catch{storageWorks=false;return null;}if(raw===null)return null;try{return JSON.parse(raw);}catch{return null;}}
{const r=readStoredJson(recentStorageKey);recent=Array.isArray(r)?r.filter(x=>typeof x==='string').slice(0,12):[];}
{const s=readStoredJson(favoritesStorageKey);saved=new Set(Array.isArray(s)?s.filter(x=>typeof x==='string'):[]);}
{const c=readStoredJson(cartStorageKey);try{cartLines=window.KIGBCommerce.normalizeCart(c??[]);}catch{cartLines=[];}}
const route=location.pathname.replace(/\/+$/, '').split('/').pop().replace(/\.html$/, '')||'index';
const params=new URLSearchParams(location.search);
const productHandle=window.KIGB_PRODUCT_HANDLE||params.get('piece')||'';
let page=window.KIGB_PRODUCT_HANDLE?'product.html':['collection','story','consign','visit','shortlist','planner','product','cart','studio','practice-checkout'].includes(route)?route+'.html':'index.html';
const productHref=p=>{const href=staticHandles.has(p.handle)?'products/'+encodeURIComponent(p.handle)+'/':'product.html?piece='+encodeURIComponent(p.handle);return window.KIGBStyle?.url(href)||href;};
const shopSectionPages=new Set(['product.html','cart.html','shortlist.html','planner.html']);
const navItem=(href,label)=>{const current=page===href?'page':href==='collection.html'&&shopSectionPages.has(page)?'location':'';return `<a href="${href}" ${current?`aria-current="${current}"`:''}>${label}</a>`;};
const stamp=t=>t?new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}):'the last update';
function inventoryStatus(){if(studioActive)return 'Practice inventory · your draft changes stay on this browser. No real stock or prices are changed.';return liveState==='live'?`Inventory checked ${esc(stamp(liveTime))}. Final stock and totals are confirmed at checkout.`:liveState==='loading'?'Checking the gallery’s live inventory…':`Inventory saved ${esc(stamp(liveTime))}. ${liveState==='offline'?'Live update unavailable. ':''}The store confirms current stock and prices at checkout.`;}
function snapshot(){return `<div class="catalog-status-wrap"><p class="catalog-status" data-live-status role="status">${inventoryStatus()}</p>${liveState==='offline'?'<button type="button" class="text-link" data-retry-inventory>Check again</button>':''}</div>`;}
function stock(p){return `<span class="stock-label ${p.available?'':'sold-out'}" data-available="${p.available}">${p.available?'Available':'Sold out'}</span>`;}
const isGiftCard=p=>/gift.?card/i.test((p.sourceProductType||'')+' '+p.title);
function priceText(p){return `${p.minPrice!==p.maxPrice?'From ':''}${money(p.price)}`;}
function productImageAlt(product,image=product.images[0]){const supplied=String(image?.alt||'').trim();return product._studioEditedTitle||!supplied||supplied===product.exactTitle||supplied===product.title?product.displayTitle:supplied;}
function productPhoto(product,index=0,options={}){
 const image=product.images?.[index];
 if(!image)return '';
 return Photos.image(image,{alt:productImageAlt(product,image),...options});
}
function header(){const departments=[['','All finds'],['new-items','New arrivals'],['seating','Seating'],['tables','Tables'],['art','Art'],['mirrors-1','Mirrors'],['category:Lighting','Lighting']];return `<div class="utility">
  <a class="utility-location" href="visit.html">${icon('pin')}<span class="utility-long">201 E. Franklin Street, <span class="utility-district">downtown </span>Grapevine</span><span class="utility-short"><span class="utility-neighborhood">Downtown </span>Grapevine</span></a>
  <span class="utility-hours"><span>Tue–Sat <b>10:30–6</b></span> <span>Sun <b>12–5</b></span></span>
  <a class="utility-phone" href="tel:+18174819754">817-481-9754</a>
</div><header class="site-header"><div class="header-inner"><a class="wordmark" href="index.html" aria-label="Kiss It Good Buy home"><img src="assets/brand-header-readable-v2.svg" width="3012" height="1250" alt="Kiss It Good Buy — Furniture Consignment"></a><nav class="nav" id="main-nav" aria-label="Main navigation" tabindex="-1"><form class="menu-search" action="collection.html" role="search" aria-label="Search from the navigation"><label class="sr-only" for="menu-query">Search inventory</label><input id="menu-query" type="search" name="q" placeholder="Search the inventory"><button type="submit" aria-label="Search inventory">${icon('search')}</button></form>${navItem('collection.html','Shop the finds')}${navItem('consign.html','Consign with us')}${navItem('visit.html','Visit the gallery')}${navItem('story.html','Our story')}<a class="mobile-inventory" href="${urls.account}">Customer account ↗</a><a class="mobile-inventory" href="${urls.portal}">Consignor account ↗</a><a class="mobile-login" href="studio.html">Log in</a></nav><div class="header-actions"><a class="icon-button" href="collection.html#catalog-search" aria-label="Search all inventory">${icon('search')}</a><details class="account-menu"><summary aria-label="Open account menu">${icon('user')}</summary><nav class="account-menu-panel" aria-label="Account options"><a href="${urls.account}">Customer account ↗</a><a href="${urls.portal}">Consignor account ↗</a><a href="studio.html">Log in</a></nav></details><a class="shortlist-link" href="shortlist.html" aria-label="Your shortlist">${icon('heart')}<span class="saved-count" ${saved.size ? '' : 'hidden'}>${saved.size||'0'}</span></a><a class="cart-link" href="cart.html" aria-label="Shopping bag">${icon('bag')}<span class="cart-count" ${cartLines.length ? '' : 'hidden'}>${cartLines.reduce((n,l)=>n+l.quantity,0)}</span></a><button class="icon-button menu-button" aria-label="Open menu" aria-expanded="false" aria-controls="main-nav" data-menu>${icon('menu')}${icon('close')}</button></div></div></header><nav class="store-navigation ${page==='index.html'?'home-store-navigation':''}" aria-label="Shop by collection">${departments.map(([h,label])=>`<a href="collection.html${h?(h.startsWith('category:')?'?category='+encodeURIComponent(h.slice(9)):'?collection='+h+(h==='new-items'?'&sort=newest':'')):''}">${label}</a>`).join('')}<a href="collection.html?budget=500">$500 &amp; under</a><a href="collection.html?q=gift%20card">Gift cards</a></nav>`;}
function footer(){return `<footer class="site-footer"><div class="footer-grid"><section class="footer-brand" aria-label="Gallery contact">
  <div class="footer-signature">
    <a class="footer-home" href="index.html" aria-label="Kiss It Good Buy home"><img class="footer-logo" src="assets/brand-header-readable-v2.svg" width="3012" height="1250" alt="Kiss It Good Buy — Furniture Consignment"></a>
    <p>Grapevine, Texas <span aria-hidden="true">·</span> Est. 2002</p>
  </div>
  <address class="footer-contact"><a href="tel:+18174819754">817-481-9754</a><a href="mailto:info@kissitgoodbuy.net">info@kissitgoodbuy.net</a></address>
</section><div><h3>Shop</h3><a href="collection.html">Shop all inventory</a><a href="collection.html?collection=new-items&amp;sort=newest">New arrivals</a><a href="shortlist.html">Your shortlist</a><a href="cart.html">Your shopping bag</a><a href="${urls.account}">Customer account ↗</a></div><div><h3>Consign &amp; connect</h3><a href="consign.html">How to consign</a><a href="${urls.portal}">Consignor account ↗</a><a href="story.html">The gallery’s story</a><a href="${urls.facebook}" target="_blank" rel="noopener">Facebook ↗</a><a href="${urls.tiktok}" target="_blank" rel="noopener">TikTok ↗</a></div><div><h3>Visit the gallery</h3><a href="${urls.maps}" target="_blank" rel="noopener">201 East Franklin Street<br>Grapevine, TX 76051 ↗</a><p class="footer-hours"><span>Tue–Sat <b>10:30–6</b></span><span>Sunday <b>12–5</b></span><span>Monday <b>closed</b></span></p><a href="visit.html">Plan your visit</a><a href="${urls.reviews}" target="_blank" rel="noopener">Read customer reviews ↗</a></div></div><div class="newsletter-block"><div><h3>New arrivals by email</h3><p>Get the latest finds and news from the gallery.</p></div><form class="newsletter-form" method="post" action="https://kissitgoodbuy.net/contact#newsletter-form-sections--20243435815149__footer"><input type="hidden" name="form_type" value="customer"><input type="hidden" name="utf8" value="✓"><input type="hidden" name="contact[tags]" value="newsletter"><label class="sr-only" for="newsletter-email">Email address</label><input id="newsletter-email" type="email" name="contact[email]" autocomplete="email" placeholder="Your email address" required><button class="button red" type="submit" disabled>Subscribe ↗</button><small>You’ll continue to the store’s website to confirm your subscription.</small><noscript><a href="${urls.newsletter}">Join the email list on the store’s website ↗</a></noscript></form></div><div class="footer-policies"><a href="https://kissitgoodbuy.net/policies/shipping-policy">Pickup & transport ↗</a><a href="https://kissitgoodbuy.net/policies/refund-policy">Returns ↗</a><a href="https://kissitgoodbuy.net/policies/privacy-policy">Privacy ↗</a><a href="https://kissitgoodbuy.net/policies/terms-of-service">Terms ↗</a></div><div class="footer-bottom"><a class="cleargrain-credit" href="https://cleargraindocs.com/built/kiss-it-goodbuy" style="display:inline-flex;align-items:center;gap:.4rem"><img src="assets/brand-cleargrain-mark.png" alt="" width="20" height="20" style="display:block;width:20px;height:20px;flex:0 0 20px"><span>Built by Cleargrain</span></a></div></footer>`;}
// A listing link and its photo control are siblings. Only the button's
// painted circle is a zoom target, even when the pointer is over the icon.
function previewButton(piece) {
 if(!piece.images.length)return '';
 return `<button type="button" class="photo-expand" data-preview-piece="${esc(piece.handle)}" aria-label="Enlarge photo of ${esc(piece.displayTitle)}" aria-haspopup="dialog">${icon('expand')}</button>`;
}
function productCard(p,{result=false}={}){return `<article class="product"><div class="piece-photo"><a ${result?'id="find-'+esc(p.handle)+'" ':''}class="product-photo ${p.images.length?'':'product-photo-empty'}" href="${productHref(p)}" aria-label="View ${esc(p.displayTitle)}">${p.images.length?productPhoto(p,0,{width:700,height:700,loading:'lazy'}):'<img src="assets/brand-original.png" alt="" width="700" height="700" loading="lazy">'}${p.images.length?'':'<span class="missing-photo-label">Photograph not supplied</span>'}</a>${previewButton(p)}</div><button class="save" data-save="${p.handle}" aria-label="${saved.has(p.handle)?'Unsave':'Save'} ${esc(p.displayTitle)}" aria-pressed="${saved.has(p.handle)}">${icon('heart')}</button><div class="product-info"><div class="object-tag"><span>${esc(p.sourceProductType||'Gallery find')}</span><span>${p.itemNumber?'No. '+esc(p.itemNumber):'Gift card'}</span></div><a class="product-title" href="${productHref(p)}">${esc(p.displayTitle)}</a><p class="card-dimensions">${esc(p.dimensionsShort)}</p><div class="card-bottom"><p class="price">${priceText(p)}${p.compareAtPrice>p.price&&p.minPrice===p.maxPrice?`<span class="previous-price"><span class="sr-only">Store-listed regular price: </span><s>${money(p.compareAtPrice)}</s></span>`:''}</p>${p.available?'':stock(p)}</div>${p.available?(p.variants.length===1?(cartLines.some(l=>l.variantId==='gid://shopify/ProductVariant/'+p.variants[0].id)?`<a class="card-add in-bag" href="cart.html" data-bag-for="${p.handle}">View your bag ${icon('arrow')}</a>`:`<button type="button" class="card-add" data-quick-add="${p.handle}" aria-label="Add ${esc(p.displayTitle)} to bag">Add to bag ${icon('bag')}</button>`):`<a class="card-add" href="${productHref(p)}">Choose options ${icon('arrow')}</a>`):''}</div></article>`;}
const productByImage=name=>{const old=edits.find(p=>p.image.includes(name));return PRODUCTS.find(p=>p.handle===old?.handle);};
function curated(){return ['leopard-loveseat.jpg','g-plan-sideboard.jpg','art-deco-fan-mirror.jpg','copper-swivel-chair.jpg','dragonfly-lamp.jpg','hammered-zinc-table.jpg'].map(productByImage).filter((p,i,a)=>p&&p.available&&a.findIndex(x=>x?.id===p.id)===i);}
function productPhotoNavigation(product){
 if(!product.images.length)return '';
 return `<div class="product-photo-nav"><span id="product-photo-status" role="status" aria-live="polite">Photo 1 of ${product.images.length}</span><div aria-label="Product photo controls"><button type="button" class="icon-button" data-photo-step="-1" aria-label="Previous photograph" disabled>←</button><button type="button" class="icon-button" data-photo-step="1" aria-label="Next photograph" ${product.images.length===1?'disabled':''}>→</button></div></div>`;
}

function statedProductCondition(product){
 const match=String(product?.displayTitle||'').match(/\b(AS IS|LIKE NEW|NEW)\s*$/i);
 if(!match)return null;
 return match[1].toUpperCase().replace(/^LIKE NEW$/,'Like new').replace(/^NEW$/,'New');
}

function productQuestionUrl(product,isGift){
 const reference=product.itemNumber?'item '+product.itemNumber:'this piece';
 const subject='Question about '+(isGift?'gift cards':reference);
 if(isGift){
  const body='Hello, I have a question about this gift card:\n'+product.displayTitle+'\n'+product.productUrl+'\n\nMy question:';
  return 'mailto:info@kissitgoodbuy.net?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
 }
 const questions=['Is this piece still available?','Could you describe any wear, repairs, marks, or other condition details?'];
 if(!product.dimensionsRaw||product.dimensions?.labelStatus!=='labeled')questions.push('Could you confirm the complete measurements and their order?');
 questions.push('What pickup timing should I plan for?');
 const body='Hello, I am interested in '+reference+':\n'+product.displayTitle+'\n'+product.productUrl+'\n\nCould you please confirm:\n- '+questions.join('\n- ')+'\n\nThank you.';
 return 'mailto:info@kissitgoodbuy.net?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}

function productQuestionPanel(product,isGift){
 const heading=isGift?'Questions about the gift card?':'Have a question?';
 const explanation=isGift?'The email already includes the gift-card listing.':'The email already includes the item number and a few questions you may want to ask.';
 return `<aside class="piece-question"><div><span class="eyebrow">${isGift?'Before you send it':'Before you make the trip'}</span><strong>${heading}</strong><p>${explanation}</p></div><a class="button outline" href="${productQuestionUrl(product,isGift)}">Ask the gallery ↗</a></aside>`;
}

function photoSizeControls() {
 return `<button type="button" class="text-link" data-photo-zoom aria-pressed="false" aria-keyshortcuts="+ = - 0">Zoom in</button><button type="button" class="text-link" data-photo-size aria-pressed="false">View at 100%</button>`;
}

function phonePurchase(product,variant){
 if(isGiftCard(product)||product.variants.length!==1)return '';
 const inBag=cartLines.some(line=>line.variantId==='gid://shopify/ProductVariant/'+variant.id);
 const action=inBag?`<a class="button" href="cart.html">View bag ${icon('arrow')}</a>`:`<button class="button" type="submit" form="add-to-cart" aria-label="Add ${esc(product.displayTitle)} to bag">Add to bag ${icon('bag')}</button>`;
 return `<div class="phone-purchase"><span><strong>${money(variant.priceCents/100)}</strong>${stock(variant)}</span>${variant.available?action:''}</div>`;
}
// Only offer a way back when this product was reached from our own catalog.
// The href also works in a new tab, without exposing search terms in product URLs.
function catalogReturn(){
 if(typeof document==='undefined' || !document.referrer) return null;
 const catalog=new URL('collection.html',document.baseURI);
 const from=new URL(document.referrer);
 if(from.origin!==catalog.origin || from.pathname!==catalog.pathname) return null;
 catalog.search=from.search;
 catalog.hash='find-'+productHandle;
 return catalog;
}
function shopBreadcrumb(){
 const back=catalogReturn();
 return back
  ? `<a class="catalog-return" href="${esc(back.href)}"><span aria-hidden="true">←</span> Back to results</a>`
  : '<a href="collection.html">Shop the finds</a>';
}
function productPage(){
 const product=PRODUCTS.find(item=>item.handle===productHandle);
 if(!product){
  return `<main id="main" class="wrap section"><h1>This piece has moved on.</h1><p>The listing may no longer be published. Check the gallery’s latest inventory.</p><a class="button red" href="collection.html">Find another good piece</a>${snapshot()}</main>`;
 }
 const variant=product.variants.find(item=>String(item.id)===params.get('variant'))||product.variants.find(item=>item.available)||product.variants[0];
 const isGift=isGiftCard(product);
 const gallery=product.images.length
  ? `<div class="main-product-image"${product.images.length>1?' data-multiple':''}>
    <a class="piece-info-link" href="${productHref(product)}#piece-details" aria-label="See details for ${esc(product.displayTitle)}"${product.images.length>1?' aria-keyshortcuts="ArrowLeft ArrowRight"':''}>${productPhoto(product,0,{id:'main-product-image',width:1000,height:1000,loading:'eager',fetchpriority:'high'})}</a>
    <button type="button" class="photo-expand" data-photo-open="sharp" aria-label="Enlarge photograph of ${esc(product.displayTitle)}" aria-haspopup="dialog" aria-controls="photo-dialog">${icon('expand')}</button>
   </div>${productPhotoNavigation(product)}<div class="product-thumbnails" aria-label="Product photographs">${product.images.map((image,index)=>`<button type="button" data-photo="${index}" aria-label="View photograph ${index+1} of ${product.images.length}" aria-pressed="${index===0}">${Photos.image(image,{alt:'',width:82,height:82,loading:index<4?'eager':'lazy'})}</button>`).join('')}</div>`
  : `<div class="main-product-image image-placeholder"><img src="assets/brand-original.png" alt="Kiss It Good Buy"><p>Photograph not supplied.</p><a href="mailto:info@kissitgoodbuy.net?subject=${encodeURIComponent('Photo request for '+(product.itemNumber?'item '+product.itemNumber:'this piece'))}">Ask to see this piece ↗</a></div><p>No photograph is available for this listing. Ask the gallery for images.</p>`;
 const variantOptions=product.variants.length>1
  ? `<div class="variant-options"><label for="product-variant">${esc(product.options.map(option=>typeof option==='string'?option:option.name).join(' / ')||'Choose an option')}<select id="product-variant" name="variant">${product.variants.map(item=>`<option value="${item.id}" ${item.id===variant.id?'selected':''}>${esc(item.title)}${item.available?'':' — Sold out'}</option>`).join('')}</select></label></div>`
  : `<input id="product-variant" type="hidden" name="variant" value="${variant.id}">`;
 const addLabel=variant.available?(isGift?'Add to bag for myself':'Add to bag'):'Sold out';
 const giftPanel=isGift?`<aside class="gift-recipient-panel add-confirmation" role="note"><strong>Sending it to someone else?</strong><p>On the store’s gift-card page, you can add the recipient’s email, name, delivery date, and a personal message.</p><a class="text-link" id="gift-personalize-link" href="${esc(new URL('?variant='+variant.id,product.productUrl).href)}">Personalize &amp; send a gift card →</a></aside>`:'';
 const measurementFact=product.dimensionsRaw
  ? `<div><dt>Measurements as listed</dt><dd>${esc(product.dimensionsRaw)}${product.dimensions?.labelStatus==='unlabeled'?'<small class="measurement-note">The listing does not label width, depth, and height. Confirm the order and units before buying.</small>':''}</dd></div>`
  : isGift?'':'<div><dt>Measurements</dt><dd>Ask the gallery before buying.</dd></div>';
 const condition=statedProductCondition(product);
 const conditionFact=isGift?'':condition
  ? `<div><dt>Listed condition</dt><dd class="listed-condition"><strong>${esc(condition)}</strong><small class="measurement-note">This is the condition shown in the listing. Ask the gallery about specific wear or repairs.</small></dd></div>`
  : '<div><dt>Condition check</dt><dd>Ask the gallery about wear, repairs, marks, and close-up photographs.</dd></div>';
 return `<main id="main" class="product-page"><div class="breadcrumb"><a href="index.html">Home</a> / ${shopBreadcrumb()} / ${esc(product.sourceProductType||'Gift card')}</div><div class="product-layout"><div class="product-gallery">${phonePurchase(product,variant)}${gallery}</div><div class="product-purchase" id="piece-details" tabindex="-1"><p class="eyebrow">${esc(product.vendor||product.sourceProductType||'From the gallery')} · ${isGift?'Digital gift card':'Item '+esc(product.itemNumber)}</p><h1>${esc(product.displayTitle)}</h1><div id="product-price" class="product-price">${variantPrice(variant)}</div><div class="product-availability"><span id="variant-stock">${stock(variant)}</span><span data-pickup-status>${isGift?'Gift card details in the listing':'Local pickup · Grapevine, Texas'}</span></div><form id="add-to-cart" data-handle="${product.handle}">${variantOptions}<div class="purchase-controls"><label for="product-quantity">Quantity<input type="number" min="1" max="250" step="1" name="quantity" id="product-quantity" value="1" required inputmode="numeric"></label><button type="submit" class="button red" id="add-button" ${variant.available?'':'disabled'}>${addLabel} ${icon('bag')}</button></div><p class="form-note">${studioActive?'This is practice inventory. Adding a piece does not reserve real stock.':'Adding this piece to your bag does not reserve it. The store confirms stock and totals at checkout.'}</p><div id="add-confirmation" class="add-confirmation" role="status" hidden></div></form>${giftPanel}<div class="detail-actions"><button class="button outline" data-save="${product.handle}" aria-pressed="${saved.has(product.handle)}" aria-label="${saved.has(product.handle)?'Unsave ':'Save '}${esc(product.displayTitle)}">${icon('heart')} <span data-save-label>${saved.has(product.handle)?'Saved to shortlist':'Save to shortlist'}</span></button><button class="text-link" data-share-piece="${product.handle}">Share this find ↗</button></div>${snapshot()}<dl class="product-facts"><div><dt>${isGift?'Reference':'Item number'}</dt><dd>${isGift?'Gift card':esc(product.itemNumber)}</dd></div>${measurementFact}${conditionFact}</dl>${productQuestionPanel(product,isGift)}<div class="product-reassurance"><details open><summary>Pickup, transport & returns</summary><p>${isGift?'See the store’s gift card terms and delivery information in the listing.':'Pieces purchased online must be picked up at 201 E. Franklin Street in Grapevine. Bring a suitable vehicle, or ask the gallery to recommend a local mover.'}</p>${isGift?'':'<p>Ask about returns before buying. The store’s policy says refunds must be arranged in person. Approved refunds are issued by check, minus a 3.3% transaction fee.</p>'}<p><a href="https://kissitgoodbuy.net/policies/shipping-policy">Pickup & transport policy ↗</a> · <a href="https://kissitgoodbuy.net/policies/refund-policy">Return policy ↗</a></p></details><a class="text-link" href="tel:+18174819754">Call 817-481-9754</a><a class="text-link" href="${product.productUrl}">View the store’s original listing ↗</a></div></div><div class="product-description"><h2>About this piece</h2>${!product._studioEditedTitle&&product.displayTitle!==product.title&&!product.description?.includes(product.title)?`<p class="listing-title">Listed as ${esc(product.title)}</p>`:''}<div class="source-description">${product.sourceHtml||'<p>Ask the gallery for more details about this piece.</p>'}</div></div></div>${relatedProducts(product)}${recentlyViewed()}<dialog id="photo-dialog" class="dialog photo-dialog" aria-labelledby="photo-dialog-label"><div class="dialog-top"><span id="photo-dialog-label">${esc(product.displayTitle)}</span><button class="icon-button" data-close aria-label="Close photograph">${icon('close')}</button></div><div class="photo-dialog-stage" role="region" aria-label="Photograph">${productPhoto(product,0,{id:'zoom-image',width:2000,height:2000,loading:'lazy',fullSize:true})}</div><div class="photo-dialog-tools" aria-label="Photograph viewing options">${photoSizeControls()}<button type="button" class="text-link" data-photo-version="original">View store photo</button></div></dialog></main>`;
}
function displaySelection(images,count){
 const candidates=[...images.map(productByImage),...PRODUCTS];
 return candidates.filter((p,i,a)=>p&&p.available&&p.images.length&&!isGiftCard(p)&&a.findIndex(x=>x?.id===p.id)===i).slice(0,count);
}
function latestFinds(exclude=[]){
 const excluded=new Set(exclude.map(p=>p.id));
 return PRODUCTS.filter(p=>p.available&&p.images.length&&!isGiftCard(p)&&!excluded.has(p.id)).sort((a,b)=>new Date(b.publishedAt||b.createdAt)-new Date(a.publishedAt||a.createdAt)).slice(0,4);
}

function hours(){return `<div class="hours"><div><span>Tuesday–Saturday</span><span>10:30 am–6 pm</span></div><div><span>Sunday</span><span>12 pm–5 pm</span></div><div><span>Monday</span><span>Closed</span></div></div>`;}
function map(){return `<div class="location-placard"><span class="eyebrow">DESTINATION / DOWNTOWN GRAPEVINE</span><span class="placard-arrow" aria-hidden="true">↗</span><strong>201 E.<br>FRANKLIN.</strong><span>GRAPEVINE, TX 76051</span><a href="${urls.maps}" target="_blank" rel="noopener">OPEN IN MAPS ↗</a></div>`;}
function visitBlock(heading='h2'){return `<div class="visit-grid"><div><${heading}>Visit the<br><em>showroom.</em></${heading}><p>Pull up a chair, take a closer look at the finish, or bring your measurements and ask about a piece.</p><p>201 East Franklin Street<br>Grapevine, Texas 76051</p>${hours()}<a class="button" href="${urls.maps}" target="_blank" rel="noopener">Get directions ${icon('arrow')}</a> <a class="text-link" style="margin-left:17px" href="tel:+18174819754">Call the gallery</a></div>${map()}</div>`;}
function socialBand(){return `<div class="social-band"><div><h3>There’s always something to discover.</h3><p>Follow the gallery for fresh finds, close-ups, and a little unexpected inspiration.</p></div><a class="text-link" href="${urls.facebook}" target="_blank" rel="noopener">Fresh finds on Facebook ↗</a></div>`;}
function heroObject(p,cls=''){return `<article class="hero-object ${cls}"><a href="${productHref(p)}" data-product="${p.handle}" class="hero-photo" aria-label="Explore ${esc(p.displayTitle)}">${productPhoto(p,0,{width:780,height:780,loading:cls?'eager':'lazy',fetchpriority:cls?'high':undefined})}</a><div class="hero-ticket"><span class="eyebrow">${p.itemNumber?'No. '+esc(p.itemNumber):'Gift card'}</span><a href="${productHref(p)}" data-product="${p.handle}">${esc(p.displayTitle)}</a><div><span>${priceText(p)}</span><button data-product="${p.handle}" aria-label="Details for ${esc(p.displayTitle)}">${icon('arrow')}</button></div></div></article>`;}
const chapterHasCollection=(p,handles)=>p.collections?.some(handle=>handles.includes(handle));
const chapterType=p=>String(p.sourceProductType||'').trim().toLowerCase();
const chapterMatches={
 light:p=>chapterHasCollection(p,['lamps','ceiling-wall-1'])||/\b(lamp|lamps|chandelier|chandeliers|pendant|pendants|sconce|sconces|lighting)\b/.test(chapterType(p)),
 form:p=>!chapterMatches.light(p)&&(chapterHasCollection(p,['tables','mirrors-1'])||/\b(sideboard|sideboards|mirror|mirrors|cabinet|cabinets|table|tables|chest|chests|console|consoles|credenza|credenzas|dresser|dressers|nightstand|nightstands|desk|desks|etagere|etageres|shelf|shelves|shelving|bookcase|bookcases|hutch|hutches|buffet|buffets)\b/.test(chapterType(p))),
 color:p=>chapterHasCollection(p,['art'])||/\b(painting|paintings|art|artwork|sculpture|sculptures|statue|statues|wall decor)\b/.test(chapterType(p))
};
const chapterDate=p=>Date.parse(p.publishedAt||p.createdAt)||0;
function chapterFinds(images,matches,count=2,exclude=[]){
 const excluded=new Set([...exclude].map(item=>typeof item==='object'?item.id:item));
 const eligible=p=>p&&p.available&&p.images.length&&!isGiftCard(p)&&!excluded.has(p.id)&&matches(p);
 const preferred=images.map(productByImage).filter(eligible);
 const fallbacks=PRODUCTS.filter(eligible).sort((a,b)=>chapterDate(b)-chapterDate(a));
 const seen=new Set();
 return [...preferred,...fallbacks].filter(p=>!seen.has(p.id)&&seen.add(p.id)).slice(0,count);
}
function chapterEmpty(message,href,label){return `<div class="empty chapter-empty"><p>${message} The online selection changes often.</p><a class="button outline" href="${href}">${label} ${icon('arrow')}</a></div>`;}
function chapterPieces(items,message,href,label){return `<div class="chapter-pieces">${items.length?items.map(productCard).join(''):chapterEmpty(message,href,label)}</div>`;}
function relatedLightingCard(piece) {
  if (!piece) return `<a class="lighting-directory-link" href="collection.html?category=Lighting">Explore the lighting collection ${icon('arrow')}</a>`;
  return `<a class="lighting-pick" href="${productHref(piece)}">
    ${Photos.image(piece.images[0],{alt:'',width:72,height:72,loading:'lazy'})}
    <span class="lighting-pick-text"><span>Related find in the catalog</span><strong>${esc(piece.displayTitle)}</strong></span>
    <span class="lighting-pick-price">${esc(priceText(piece))} ${icon('arrow')}</span>
  </a>`;
}

function visualDepartments() {
  const departments = [
    { name: 'Seating', filter: 'collection=seating', category: 'Seating', preferred: 'leopard-loveseat.jpg' },
    { name: 'Tables & storage', filter: 'category=Tables%20%26%20Storage', category: 'Tables & Storage', preferred: 'g-plan-sideboard.jpg' },
    { name: 'Lighting', filter: 'category=Lighting', category: 'Lighting', preferred: 'dragonfly-lamp.jpg' },
    { name: 'Art & objects', filter: 'category=Art%20%26%20Objects', category: 'Art & Objects', preferred: 'birdhouse-painting.jpg' }
  ];
  const used = new Set();
  return departments.map(department => {
    const inDepartment = product => matchesCategory(product, department.category);
    const preferred = product => inDepartment(product) && (department.category !== 'Art & Objects' || chapterMatches.color(product));
    const piece = chapterFinds([department.preferred], preferred, 1, used)[0] || chapterFinds([], inDepartment, 1, used)[0];
    if (piece) used.add(piece.id);
    const photo = piece ? `<div class="piece-photo"><a href="${productHref(piece)}" aria-label="View ${esc(piece.displayTitle)}">${productPhoto(piece,0,{width:240,height:180,loading:'lazy'})}</a>${previewButton(piece)}</div>` : '';
    return `<div class="department-card">${photo}<a href="collection.html?${department.filter}"><span>${esc(department.name)} ${icon('arrow')}</span></a></div>`;
  }).join('');
}

const galleryPhotographs = {
  chandelier: ['murano-overview-v2', 1280, 1280, 'Two-tier Murano glass chandelier with fluted cups and curling arms'],
  cup: ['murano-fluted-cup-v2', 640, 640, 'Close view of the fluted candle cup and ribbed glass leaf'],
  branches: ['murano-glass-branches-v2', 640, 640, 'Glass leaves and spiral arms seen from beneath the chandelier'],
  drummer: ['smiroldo-drummer-v2', 789, 789, 'A drummer leaning over a red and gold kit, with loose strokes of blue and green'],
  chest: ['lane-park-chest-v2', 798, 798, 'Front view of the Bernhardt Lane Park chest with its geometric wood panels'],
  showroom: ['gallery-showroom-v2', 1135, 596, 'Furniture, art, and accessories arranged in the Kiss It Good Buy showroom']
};
const galleryPhotoTones = { branches: 'midtones' };

// Use the store's stable product IDs. An archived photograph remains useful
// after a one-of-a-kind listing leaves the inventory.
const archivePieces = {
  eames: {
    id:'9386785472749', title:'Orange Eames chairs', file:'cat-meets-eames.webp', width:900, height:900,
    alt:'Orange Eames chairs with molded seats and chrome wire bases',
    description:'The gallery had a set of four Herman Miller Eames chairs. The orange shells rest on slender chrome wire bases.',
    department:'seating', filter:'collection=seating'
  },
  crystal: {
    title:'Crystal chandelier prisms', file:'crystal-chandelier-prisms.webp', width:1448, height:1086,
    alt:'Faceted crystal chandelier prisms catching amber light',
    description:'Long, narrow prisms hang alongside clusters of faceted crystals. The straight edges and the smaller facets catch the light in different ways.',
    department:'lighting', filter:'category=Lighting'
  },
  chandelier: {
    id:'8638401216749', title:'Murano glass chandelier',
    description:'This two-tier Italian chandelier has 18 lights. Look closely at the fluted cups, ribbed glass leaves, and curling arms.',
    department:'lighting', filter:'category=Lighting'
  },
  drummer: {
    id:'15416756535533', title:'Jazz Musician',
    description:'Michael Smiroldo used watercolor and ink to capture a drummer leaning over a red and gold kit.',
    department:'art', filter:'collection=art'
  },
  chest: {
    id:'15433765257453', title:'Bernhardt Lane Park chest',
    description:'The geometric panels across the front give this wide chest its distinctive pattern.',
    department:'furniture', filter:'category=Tables%20%26%20Storage'
  }
};

function archivePhotoLink(image, file, alt, key) {
  const piece = archivePieces[key];
  const match = piece?.id && PRODUCTS.find(p=>numericProductId(p.id)===piece.id);
  const samePage = page==='story.html' && params.get('archive')===key;
  const href = key==='showroom' ? 'visit.html' : match ? productHref(match)
    : 'story.html?archive='+key+(samePage?'#piece-details':'');
  const label = key==='showroom' ? 'Plan your showroom visit' : 'View '+(match?.displayTitle||piece.title);
  return `<span class="archive-photo-link"><a class="archive-item" href="${esc(href)}" aria-label="${esc(label)}">${image}</a><a class="photo-expand" href="${file}" data-archive-photo aria-haspopup="dialog" aria-label="Enlarge photograph: ${esc(alt)}">${icon('expand')}</a></span>`;
}

function galleryPhoto(key, eager = false) {
  const info=archivePieces[key];
  const [name, width, height, alt] = galleryPhotographs[key] || ['', info.width, info.height, info.alt];
  const file = 'assets/editorial/'+(info?.file || name+'-'+width+'.webp');
  const tone = galleryPhotoTones[key];
  const image = `<img src="${file}" width="${width}" height="${height}" alt="${alt}" loading="${eager ? 'eager' : 'lazy'}" decoding="async"${key==='eames' && eager?' fetchpriority="high"':''}${tone ? ` data-photo-tone="${tone}"` : ''}>`;
  return archivePhotoLink(image, file, alt, ['cup','branches'].includes(key)?'chandelier':key);
}

function archivePage(key) {
  const piece=archivePieces[key];
  const current=piece.id && PRODUCTS.find(p=>numericProductId(p.id)===piece.id);
  const request=encodeURIComponent('Looking for something like the '+piece.title+' in the gallery archive');
  return `<main id="main" class="archive-page">
    <div class="breadcrumb"><a href="index.html">Home</a> / <a href="story.html">Our story</a> / Gallery archive</div>
    <section class="archive-details">
      ${galleryPhoto(key,true)}
      <div id="piece-details" tabindex="-1">
        <p class="eyebrow">Gallery archive</p>
        <h1>${esc(piece.title)}</h1>
        <p>${esc(piece.description)}</p>
        ${current?`<a class="button red" href="${productHref(current)}">See the listing ${icon('arrow')}</a>`:`<p>This is an archive photo. For something similar, browse the current selection or ask the gallery.</p>`}
        <div class="archive-actions"><a class="button red" href="collection.html?${piece.filter}">Shop ${piece.department} ${icon('arrow')}</a>
        <a class="button outline" href="mailto:info@kissitgoodbuy.net?subject=${request}">Ask the gallery ↗</a></div>
      </div>
    </section>
  </main>`;
}
// A reading nook is built from whole listings, never from individual variant
// prices or from the archive. When one category empties the module steps aside.
const nookSlots=[
 {name:'Chair',type:/^(?:accent chair|chair|chair & ottoman)$/i,first:['3678-305','8486-4','9000-2224','8435-47','9000-1983']},
 {name:'Side table',type:/^(?:side table|accent table|end table)$/i,first:['3678-302','5846-990','9000-1243','8435-159','7121-19']},
 {name:'Lamp',type:/^(?:table|accent|desk) lamp$/i,first:['9000-2206','6629-20','4370-35','8435-40','9000-1880']}
];
const nookKey=studioActive?'kigb-practice-nook':'kigb-reading-nook';
let nookHandles=[];
try{
 const value=JSON.parse(window.sessionStorage?.getItem(nookKey)||'[]');
 if(Array.isArray(value)&&value.length===3&&value.every(v=>typeof v==='string'))nookHandles=value;
}catch{} // A private browser can still use the mixer for this visit.
function nookSelection(catalog,handles){
 const eligible=catalog.filter(p=>p.available&&p.images?.length&&p.variants.length===1&&p.variants[0].available
   &&Number.isSafeInteger(p.variants[0].priceCents)&&p.variants[0].priceCents>0&&!isGiftCard(p));
 const groups=nookSlots.map(({type,first})=>{
  const order=p=>first.includes(p.itemNumber)?first.indexOf(p.itemNumber):first.length;
  const seen=new Set();
  return eligible.filter(p=>type.test(String(p.sourceProductType||'').trim())&&!/\b(pendant|chandelier|sconce)\b/i.test(p.title))
   .sort((a,b)=>order(a)-order(b)||chapterDate(b)-chapterDate(a))
   .filter(p=>!seen.has(p.displayTitle)&&seen.add(p.displayTitle));
 });
 if(groups.some(group=>!group.length))return null;
 const pieces=groups.map((group,i)=>group.find(p=>p.handle===handles[i])||group[0]);
 return {groups,pieces,total:pieces.reduce((sum,p)=>sum+p.variants[0].priceCents,0)};
}
function nookCaption(piece){
 if(piece._studioEditedTitle)return piece.displayTitle;
 const captions={
  '9413782208749':'Design Within Reach Lina chair',
  '9311180226797':'Lulu and Georgia Stein side table',
  '8745043132653':'Uttermost Minaret table lamp'
 };
 return captions[piece.id] && !/as[ -]?is|damage|repair|wear/i.test(piece.title)?captions[piece.id]:piece.displayTitle;
}
function nookCard(selection,index){
 const p=selection.pieces[index],slot=nookSlots[index],price=money(p.variants[0].priceCents/100);
 const control=(delta,label)=>`<button type="button" id="nook-${index}-${label}" data-switch-piece="${index}" data-direction="${delta}" aria-label="${label} ${slot.name.toLowerCase()}">${icon('arrow')}</button>`;
 return `<article class="nook-piece" data-nook-handle="${esc(p.handle)}">
   <div class="piece-photo"><a class="nook-photo" href="${productHref(p)}" aria-label="View ${esc(p.displayTitle)}">${productPhoto(p,0,{width:520,height:520,loading:'lazy'})}</a>${previewButton(p)}</div>
   <div class="nook-paging">${selection.groups[index].length>1?control(-1,'Previous'):''}<span>${slot.name}</span>${selection.groups[index].length>1?control(1,'Next'):''}</div>
   <a class="nook-name" href="${productHref(p)}"><span>${esc(nookCaption(p))}</span><strong>${price}</strong></a>
 </article>`;
}
function readingNook(selection){
 if(!selection)return '';
 const allSaved=selection.pieces.every(p=>saved.has(p.handle));
 return `<div class="nook-head"><div><p class="eyebrow">Mix &amp; match</p><h2 id="nook-title">Build a <em>reading nook.</em></h2></div>
   <p>Use the arrows to swap pieces. Select a photo to see the full listing.</p></div>
   <div class="nook-pieces">${nookSlots.map((_,i)=>nookCard(selection,i)).join('')}</div>
   <div class="nook-foot">
     <div class="nook-total"><span>Subtotal for all three</span><strong>${money(selection.total/100)}</strong></div>
     <button type="button" class="button" id="nook-save" ${allSaved?'disabled':''}>${icon('heart')} <span>${allSaved?'All three saved':'Save all three'}</span></button>
     <a class="text-link" id="nook-view" href="shortlist.html">View shortlist</a>
     ${studioActive?'':'<button type="button" class="text-link" id="nook-share">Copy a link to this set</button>'}
   </div>
   <p role="status" class="nook-status"></p>`;
}

function home(){
 const nook=nookSelection(PRODUCTS,nookHandles);
 const arrivals=latestFinds([]);
 const [relatedLight]=chapterFinds(['brenta-chandelier.jpg'], chapterMatches.light, 1);
 const chapterUsed=new Set(relatedLight ? [relatedLight.id] : []);
 const lights=chapterFinds(['brenta-chandelier.jpg','dragonfly-lamp.jpg'],chapterMatches.light,2,chapterUsed);
 if (!lights.length && relatedLight) lights.push(relatedLight);
 lights.forEach(p=>chapterUsed.add(p.id));
 const forms=chapterFinds(['g-plan-sideboard.jpg','art-deco-fan-mirror.jpg'],chapterMatches.form,2,chapterUsed);forms.forEach(p=>chapterUsed.add(p.id));
 const colors=chapterFinds(['birdhouse-painting.jpg','medallion-sculpture.jpg'],chapterMatches.color,2,chapterUsed);colors.forEach(p=>chapterUsed.add(p.id));
 return `<main id="main" class="gallery-home affection-home">
 <section class="room-entrance affection-hero" aria-labelledby="welcome-title">
   <div class="room-welcome affection-hero-copy"><div><p class="eyebrow">Furniture consignment in Grapevine</p><h1 id="welcome-title">${esc(studioContent('heroTitle','Objects of'))}<br> <em>${esc(studioContent('heroAccent','affection.'))}</em></h1></div><div class="welcome-action"><p>${esc(studioContent('heroIntro','Come for a chair. You might fall for a chandelier.')).replace(/^Come for a chair[.] You might fall for a chandelier[.]$/,'Come for a chair.<br> You might fall for a chandelier.').replace(/\n/g,'<br> ')}</p><a class="button red" href="collection.html">Shop the inventory ${icon('arrow')}</a><a class="text-link" href="visit.html">Plan your visit</a></div></div>
   <div class="room-photograph shop-window" role="group" aria-label="From the gallery archive">
     <figure class="window-seat">
       ${galleryPhoto('eames',true)}
       <figcaption><span class="print-title"><small>Gallery archive</small><strong>Orange Eames chairs</strong></span><a href="collection.html?collection=seating" aria-label="Shop seating"><span>Shop </span>seating ${icon('arrow')}</a></figcaption>
     </figure>
     <figure class="window-light">
       ${galleryPhoto('crystal',true)}
       <figcaption><a href="collection.html?category=Lighting" aria-label="Shop lighting"><span>Shop </span>lighting ${icon('arrow')}</a></figcaption>
     </figure>
     <figure class="window-art">
       ${galleryPhoto('drummer',true)}
       <figcaption><a href="collection.html?collection=art" aria-label="Shop art"><span>Shop </span>art ${icon('arrow')}</a></figcaption>
     </figure>
   </div>
 </section>

 <div class="gallery-finder">
   <label for="home-search">Search the shop</label>
   <form action="collection.html" class="home-search finder-form" role="search" aria-label="Search the inventory">
     ${icon('search')}<input id="home-search" name="q" type="search" placeholder="Try sofa or lamp" autocomplete="off" aria-controls="shop-matches"><button type="submit">Search</button>
   </form>
   <a href="index.html#reading-nook" id="nook-jump" ${nook?'':'hidden'}>Build a reading nook <span aria-hidden="true">↓</span></a>
 </div>
 <div id="shop-matches" hidden>
   <div class="match-intro"><span role="status"></span><button type="button" aria-label="Close search suggestions" data-dismiss-matches>${icon('close')}</button></div>
   <div class="match-pieces"></div>
 </div>

 <section class="gallery-discovery" aria-label="Browse the inventory">
   <div class="arrival-heading"><div><h2>New arrivals</h2></div><div class="arrival-heading-actions"><div class="arrival-controls" aria-label="Browse new arrivals" hidden><button type="button" data-arrival-step="-1" aria-label="Previous arrivals" aria-controls="arrival-track">←</button><button type="button" data-arrival-step="1" aria-label="Next arrivals" aria-controls="arrival-track">→</button></div><a class="text-link" href="collection.html?collection=new-items&amp;sort=newest">View all<span class="arrival-label"> new arrivals</span></a></div></div>
   <div class="arrival-track" id="arrival-track" role="region" aria-label="New arrivals" tabindex="0">${arrivals.length?arrivals.map(productCard).join(''):'<p>Explore the full inventory for the latest available pieces.</p>'}</div>
   <div class="discovery-foot">${snapshot()}<a href="planner.html">${icon('heart')} Check the fit and plan your pickup ${icon('arrow')}</a></div>
   <div class="discovery-heading"><h2 id="discovery-title">Shop by department</h2><a class="text-link" href="collection.html?budget=500">Browse finds $500 &amp; under</a></div>
   <nav class="department-portraits" aria-label="Shop by department">${visualDepartments()}</nav>
 </section>

 <section id="reading-nook" aria-label="Build a reading nook" tabindex="-1" ${nook?'':'hidden'}>${readingNook(nook)}</section>
 <aside class="gallery-proof" aria-label="Local recognition"><p><strong>Voted first in furniture and home decor</strong><span>2026 Southlake Style Readers’ Choice</span></p><a href="https://www.southlakestyle.com/readers-choice/readers-choice-2026/readers-choice-2026-retail/" target="_blank" rel="noopener">See the results ↗</a></aside>

 <div class="gallery-index" hidden role="group" aria-label="Browse gallery features">
   <span>Inside the gallery</span>
   ${['Lighting','Furniture','Art','Archive'].map((label,i)=>`<button type="button" aria-pressed="${i===0}" aria-controls="feature-${i}">${label}</button>`).join('')}
 </div>
 <section id="feature-0" class="gallery-chapter light-chapter" aria-labelledby="light-title">
   <figure class="chapter-photograph murano-study">
     <div class="murano-print">
       <span class="study-label">Gallery archive</span>
       ${galleryPhoto('chandelier')}
       <div class="murano-details">${galleryPhoto('cup')}${galleryPhoto('branches')}</div>
       <figcaption>Murano glass<span>Fluted cups and ribbed leaves</span></figcaption>
     </div>
   </figure>
   <div class="chapter-shop"><p class="eyebrow">Lighting</p><h2 id="light-title">Light up<br><em>your room.</em></h2><p>Look closely at the Murano chandelier. Even the leaves and curling arms are made of glass.</p><a href="collection.html?category=Lighting" class="text-link">Explore lighting ${icon('arrow')}</a>${chapterPieces(lights,'No available lighting is shown online right now.','collection.html?category=Lighting','Browse all lighting')}
     ${relatedLightingCard(relatedLight)}
   </div>
 </section>

 <section id="feature-1" class="form-chapter" aria-labelledby="form-title"><div class="form-heading"><p class="eyebrow">From the online inventory</p><h2 id="form-title">Furniture with<br><em>character.</em></h2><p>Notice the shape of a mirror or the grain on a cabinet door. Those details can make an everyday piece stand out.</p><a href="collection.html?category=Tables%20%26%20Storage" class="text-link">Explore furniture & storage ${icon('arrow')}</a></div><div class="form-main">${forms[0]?productCard(forms[0]):chapterEmpty('No available furniture or mirrors are shown online right now.','collection.html?category=Tables%20%26%20Storage','Browse furniture & storage')}</div><div class="form-side">${forms[1]?productCard(forms[1]):''}<a class="browse-mirrors" href="collection.html?collection=mirrors-1">Mirrors<span>Shop the collection ${icon('arrow')}</span></a></div></section>

 <section id="feature-2" class="gallery-chapter color-chapter" aria-labelledby="color-title"><div class="chapter-shop"><p class="eyebrow">Art &amp; objects</p><h2 id="color-title">The piece that<br><em>starts a conversation.</em></h2><p>Look at the streaks of blue and green around the drummer. You can almost see him move.</p><a href="collection.html?category=Art%20%26%20Objects" class="text-link">Explore art & objects ${icon('arrow')}</a>${chapterPieces(colors,'No available art or objects are shown online right now.','collection.html?category=Art%20%26%20Objects','Browse art & objects')}</div><figure class="chapter-photograph drummer-study"><div class="drummer-print">${galleryPhoto('drummer')}<figcaption>Jazz Musician<span>Michael Smiroldo · Gallery archive</span></figcaption></div></figure></section>

 <section id="feature-3" class="gallery-note affection-editorial" aria-labelledby="affection-editorial-title"><div class="affection-editorial-copy"><h2 id="affection-editorial-title">From the<br><em>gallery archive.</em></h2><p>These pieces have passed through the shop. Select a photo for details, or use the corner arrows for a closer look.</p><a href="story.html" class="text-link">Get to know the gallery ${icon('arrow')}</a></div><div class="affection-editorial-pictures"><figure>${galleryPhoto('crystal',false)}<figcaption><strong>Crystal chandelier prisms</strong></figcaption></figure><figure>${galleryPhoto('chest')}<figcaption><strong>Bernhardt Lane Park chest</strong></figcaption></figure></div></section>

 <section class="gallery-doors" aria-label="Visit or consign"><div class="visit-door"><p class="eyebrow">Visit the showroom</p><h2>Come look <em>around.</em></h2><p class="door-address">201 East Franklin Street<br>Historic Downtown Grapevine, Texas</p>${hours()}<div class="door-actions"><a class="button" href="${urls.maps}" target="_blank" rel="noopener">Get directions ↗</a><a class="text-link" href="visit.html">Plan your visit</a></div><p class="door-note">You’ll pick up your purchase at the gallery. If it’s a large piece, plan how you’ll get it home.</p></div><div class="consign-door"><p class="eyebrow">Consign with us</p><h2>Ready to <em>make room?</em></h2><p>Tell the gallery what you’d like to sell. Include the measurements, the maker if you know it, and photos that show any wear.</p><ol><li><span>01</span>Send photographs and details.</li><li><span>02</span>Wait for the gallery’s approval.</li><li><span>03</span>Schedule a time to drop it off.</li></ol><div class="door-actions"><a class="button red" href="consign.html">Offer a piece ${icon('arrow')}</a><a class="text-link" href="${urls.portal}">Consignor account ↗</a></div></div></section>
 </main>`;
}
function filterState(query=params){const positive=k=>{const n=Number(query.get(k));return query.has(k)&&Number.isFinite(n)&&n>=0?n:null;};return {q:(query.get('q')||'').trim(),collection:query.get('collection')||'',category:query.get('category')||'',type:query.get('type')||'',brand:query.get('brand')||'',availability:['available','sold'].includes(query.get('availability'))?query.get('availability'):'',min:positive('min'),budget:positive('budget'),sort:['newest','oldest','best-selling','relevance','price-low','price-high','name','name-desc'].includes(query.get('sort'))?(query.get('sort')==='relevance'&&!query.get('q')?'featured':query.get('sort')):(query.get('q')?'relevance':'featured'),page:Math.max(1,Math.floor(Number(query.get('page'))||1))};}
function matchesCategory(p,c){if(!c||c==='All finds')return true;const memberships={Seating:['seating'],'Tables & Storage':['tables','dining-room','bedroom','office','living-room'],'Art & Objects':['art','home-accents','jewelry','mirrors-1'],Lighting:['lamps','ceiling-wall-1']};return (memberships[c]||[]).some(h=>p.collections.includes(h));}
function catalogSearchText(value){return String(value??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,' and ').replace(/\bw\s*\/\s*/g,' with ').replace(/\b(?:s|set)\s*\/\s*2\b/g,' pair ').replace(/\b(?:s|set)\s*\/\s*(\d+)\b/g,' set $1 ').replace(/\bs\s*\/\s*n\b/g,' signed numbered ').replace(/\blmt[\s./-]*ed\b/g,' limited edition ').replace(/\bm(?:\s*[./-]?\s*)c(?:\s*[./-]?\s*)m\b/g,' mcm ').replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').replace(/\bset\s+of\s+(\d+)\b/g,' set $1 ').replace(/\b(?:mcm|mid\s*century\s*modern|midcentury\s*modern)\b/g,' midcenturymodern ').replace(/\bnight\s*stands?\b|\bnightstands?\b/g,' nightstand ').replace(/\blove\s*seats?\b|\bloveseats?\b/g,' loveseat ').replace(/\b(?:coffee|cocktail)\s+tables?\b/g,' coffeetable ').replace(/\bbar\s*stools?\b|\bbarstools?\b/g,' barstool ').replace(/\bchests?\s+of\s+drawers?\b/g,' dresser ').replace(/\bset\s+2\b|\bpairs?\b/g,' pair ').replace(/\b(?:sofas?|couch(?:es)?)\b/g,' sofa ').replace(/\b(?:vtg|vintage)\b/g,' vintage ').replace(/\b(?:sideboards?|buffets?|credenzas?|servers?)\b/g,' sideboard ').replace(/\b(?:dressers?)\b/g,' dresser ').replace(/\b(?:gls|glass)\b/g,' glass ').replace(/\b(?:drw|dwr|drawers?)\b/g,' drawer ').replace(/\b(\d+)\s*(?:pc|pcs|pieces?)\b/g,' $1 piece ').replace(/\b(?:lt|lights?)\b/g,' light ').replace(/\b(?:pc|pcs|pieces?)\b/g,' piece ').replace(/\bartworks?\b/g,' art ').replace(/\bchairs?\b/g,' chair ').replace(/\btables?\b/g,' table ').replace(/\blamps?\b/g,' lamp ').replace(/\bmirrors?\b/g,' mirror ').replace(/\bprints?\b/g,' print ').replace(/\bpaintings?\b/g,' painting ').replace(/\brugs?\b/g,' rug ').replace(/\bdesks?\b/g,' desk ').replace(/\bbeds?\b/g,' bed ').replace(/\bbench(?:es)?\b/g,' bench ').replace(/\bstools?\b/g,' stool ').replace(/\bcabinets?\b/g,' cabinet ').replace(/\bchests?\b/g,' chest ').replace(/\bsectionals?\b/g,' sectional ').replace(/\brecliners?\b/g,' recliner ').replace(/\bott?omans?\b/g,' ottoman ').replace(/\bsconces?\b/g,' sconce ').replace(/\bchandeliers?\b/g,' chandelier ').replace(/\bpendants?\b/g,' pendant ').replace(/\bsculptures?\b/g,' sculpture ').replace(/\bvases?\b/g,' vase ').replace(/\bscreens?\b/g,' screen ').replace(/\s+/g,' ').trim();}
// A catalog refresh creates new product records. Cache the searchable
// representation by object, so it expires with those records.
const searchIndex=new WeakMap();
function catalogSearchDocument(product){
 const indexed=searchIndex.get(product);
 if(indexed)return indexed;
 const title=catalogSearchText(product.displayTitle||product.title);
 const type=catalogSearchText(product.sourceProductType);
 const rawTitle=catalogSearchText(product.title),extra=[];
 if(type==='dresser')extra.push('chest');
 if(type==='bachelors chest')extra.push('dresser chest');
 if(type==='chest'&&/\b(?:drawer|master|bombe|lane park|serpentine)\b/.test(rawTitle)&&
    !/\b(?:cedar|storage|apothecary|trunk|chairside|accent)\b/.test(rawTitle))extra.push('dresser');
 const identifiers=[product.itemNumber,...product.variants.map(v=>v.sku)].filter(Boolean);
 const details=catalogSearchText([product.title,product.description,product.vendor,
   product.sourceProductType,...identifiers,...product.tags,...extra].join(' '));
 const tokens=(title+' '+details).split(' ').filter(Boolean);
 if(tokens.includes('coffeetable'))tokens.push('table');
 if(tokens.includes('sofa'))tokens.push('couch');
 const doc={title,type,tokens,titleTokens:title.split(' ').filter(Boolean),
   identifiers:identifiers.map(v=>catalogSearchText(v).replace(/\s/g,''))};
 searchIndex.set(product,doc);
 return doc;
}
const catalogExactSearchTerms=new Set(['art','barstool','bed','bench','cabinet','chair','chandelier','chest','dresser','drawer','glass','lamp','light','loveseat','mirror','nightstand','ottoman','painting','pair','pendant','piece','print','recliner','rug','screen','sculpture','sectional','sconce','sideboard','sofa','stool','table','vase','vintage']);
function catalogTokenMatches(tokens,term){return tokens.some(token=>token===term||(!catalogExactSearchTerms.has(term)&&term.length>=3&&token.startsWith(term)));}
function searchScorer(query){
 const normalized=catalogSearchText(query);
 if(!normalized)return ()=>0;
 const terms=[...new Set(normalized.split(' ').filter(Boolean))];
 const compact=normalized.replace(/\s/g,'');
 return product=>{
  const doc=catalogSearchDocument(product);
  if(compact.length>=3&&doc.identifiers.includes(compact))return 1200;
  if(compact.length>=4&&doc.identifiers.some(value=>value.startsWith(compact)))return 1050;
  if(!terms.every(term=>catalogTokenMatches(doc.tokens,term)))return 0;
  let score=doc.title===normalized?900:100;
  if((' '+doc.title+' ').includes(' '+normalized+' '))score+=360;
  if(doc.type===normalized)score+=220;
  for(const term of terms){
   if(doc.titleTokens.includes(term))score+=42;
   else if(catalogTokenMatches(doc.titleTokens,term))score+=28;
   else score+=8;
  }
  return score;
 };
}
function filterProducts(list,s){const scoreProduct=s.q?searchScorer(s.q):null;const liveSearch=s.q&&remoteSearch?.query===s.q?new Set(remoteSearch.productIds.map(numericProductId)):null,scores=new Map(),positions=new Map(list.map((p,i)=>[p.id,i]));let found=list.filter(p=>{const score=s.q?scoreProduct(p):1,searchMatch=!s.q||score>0||liveSearch?.has(p.id);scores.set(p.id,score);return searchMatch&&(!s.collection||p.collections.includes(s.collection))&&matchesCategory(p,s.category)&&(!s.type||p.sourceProductType===s.type)&&(!s.brand||p.vendor===s.brand)&&(!s.availability||(s.availability==='available')===p.available)&&p.variants.some(v=>(s.min===null||v.price>=s.min)&&(s.budget===null||v.price<=s.budget));});if(s.sort==='relevance'){const ranks=remoteOrder?new Map(remoteOrder.productIds.map((id,i)=>[numericProductId(id),i])):null;if(ranks&&!s.q)found=found.filter(p=>ranks.has(p.id));found.sort((a,b)=>{const aRank=ranks?.get(a.id),bRank=ranks?.get(b.id),aRemote=aRank!==undefined,bRemote=bRank!==undefined;if(aRemote!==bRemote)return aRemote?-1:1;if(aRemote&&bRemote&&aRank!==bRank)return aRank-bRank;return (scores.get(b.id)||0)-(scores.get(a.id)||0)||(positions.get(a.id)||0)-(positions.get(b.id)||0);});}else if(remoteOrder&&s.sort==='best-selling'){const ranks=new Map(remoteOrder.productIds.map((id,i)=>[numericProductId(id),i]));found.sort((a,b)=>(ranks.get(a.id)??99999)-(ranks.get(b.id)??99999));}else if(s.sort==='oldest')found.sort((a,b)=>new Date(a.publishedAt||a.createdAt)-new Date(b.publishedAt||b.createdAt));else if(s.sort==='price-low')found.sort((a,b)=>a.price-b.price);else if(s.sort==='price-high')found.sort((a,b)=>b.price-a.price);else if(s.sort==='name')found.sort((a,b)=>a.title.localeCompare(b.title));else if(s.sort==='name-desc')found.sort((a,b)=>b.title.localeCompare(a.title));else if(s.sort==='newest')found.sort((a,b)=>new Date(b.publishedAt||b.createdAt)-new Date(a.publishedAt||a.createdAt));else {const order=curated().map(p=>p.id);found.sort((a,b)=>(order.includes(a.id)?order.indexOf(a.id):99)-(order.includes(b.id)?order.indexOf(b.id):99));}return found;}
function filterUrl(s,patch={}){const v={...s,...patch},u=new URLSearchParams();for(const k of ['q','collection','category','type','brand','availability','min','budget','sort','page'])if(v[k]!==''&&v[k]!==null&&v[k]!==undefined&&!(k==='sort'&&v[k]==='featured')&&!(k==='page'&&v[k]===1))u.set(k,String(v[k]));const href='collection.html'+(u.size?'?'+u:'');return window.KIGBStyle?.url(href)||href;}
function selectOptions(values,current,first){return `<option value="">${first}</option>`+values.map(v=>`<option value="${esc(typeof v==='string'?v:v[0])}" ${(typeof v==='string'?v:v[0])===current?'selected':''}>${esc(typeof v==='string'?v:v[1])}</option>`).join('');}
function filterFields(s,prefix){const collections=inventory.collections.filter(c=>(c.productIds.length||c.membershipUnknown)&&c.handle!=='all').map(c=>[c.handle,c.title]).sort((a,b)=>a[1].localeCompare(b[1]));const types=[...new Set(PRODUCTS.map(p=>p.sourceProductType).filter(Boolean))].sort();const brands=[...new Set(PRODUCTS.map(p=>p.vendor).filter(Boolean))].sort();return `<div class="filter-group"><label for="${prefix}-collection">Collection</label><select id="${prefix}-collection" name="collection">${selectOptions(collections,s.collection,'All collections')}</select></div><div class="filter-group"><label for="${prefix}-type">Type of piece</label><select id="${prefix}-type" name="type">${selectOptions(types,s.type,'All product types')}</select></div><div class="filter-group"><label for="${prefix}-brand">Brand or maker</label><select id="${prefix}-brand" name="brand">${selectOptions(brands,s.brand,'All brands')}</select></div><div class="filter-group"><label for="${prefix}-availability">Availability</label><select id="${prefix}-availability" name="availability">${selectOptions([['available','Available pieces'],['sold','Sold out']],s.availability,'All inventory')}</select></div><div class="filter-group"><label for="${prefix}-min">Minimum price ($)</label><input type="number" min="0" step="0.01" name="min" id="${prefix}-min" value="${s.min??''}" placeholder="No minimum"><label for="${prefix}-budget">Maximum price ($)</label><input type="number" min="0" step="0.01" name="budget" id="${prefix}-budget" value="${s.budget??''}" placeholder="No maximum"></div>`;}
function collection(){const s=filterState(),filterCount=catalogFilterCount(s);return `<main id="main" class="catalog-page"><section class="catalog-intro"><div class="breadcrumb"><a href="index.html">Home</a> / Shop the finds</div><div class="catalog-title-row"><div><h1>Shop the <em>gallery.</em></h1></div><div><a class="text-link" href="shortlist.html">Compare your favorites ${icon('arrow')}</a></div></div></section><div class="shop-layout"><aside class="shop-sidebar" aria-label="Filter inventory"><h2>Find what you like.</h2><form id="desktop-filters">${filterFields(s,'desktop')}<button class="button outline" type="submit">Apply filters</button><a class="text-link" href="collection.html">Clear all</a></form></aside><section class="shop-main" aria-label="Inventory results"><form class="catalog-toolbar" id="catalog-search-form"><div class="catalog-search-line"><label class="search-wrap">${icon('search')}<input id="catalog-search" name="q" type="search" value="${esc(s.q)}" placeholder="Name or item number" aria-label="Search all inventory"></label><button class="button outline catalog-search-button" type="submit" aria-label="Search catalog"><span>Search</span>${icon('arrow')}</button></div><div class="filter-group"><label for="catalog-sort">Sort by</label><select name="sort" id="catalog-sort">${[['featured','Featured'],['newest','Newest first'],['oldest','Oldest first'],['best-selling','Best-selling'],['relevance','Search relevance'],['price-low','Price: low to high'],['price-high','Price: high to low'],['name','Name: A–Z'],['name-desc','Name: Z–A']].map(([v,l])=>`<option value="${v}" ${s.sort===v?'selected':''} ${v==='relevance'&&!s.q?'disabled':''}>${l}</option>`).join('')}</select></div><button class="filter-toggle" type="button" data-open-filters aria-haspopup="dialog" aria-controls="filter-dialog">Filters ${filterCount?`<span class="filter-count" aria-label="${filterCount} active ${filterCount===1?'filter':'filters'}">${filterCount}</span>`:''}${icon('menu')}</button></form>${catalogQuickBrowse(s)}${snapshot()}<div id="catalog-results">${catalogResults(s)}</div></section></div><dialog class="filter-dialog dialog" id="filter-dialog" aria-labelledby="filter-title"><div class="dialog-top"><h2 id="filter-title">Find your piece.</h2><button type="button" class="icon-button" data-close aria-label="Close filters">${icon('close')}</button></div><form id="mobile-filters"><div class="dialog-content">${filterFields(s,'mobile')}</div><div class="dialog-actions"><a class="button outline" href="collection.html">Clear all</a><button class="button red" type="submit">Show results</button></div></form></dialog></main>`;}
function catalogFilterCount(state){
  return ['collection','category','type','brand','availability','min','budget']
    .filter(key=>state[key]!==''&&state[key]!==null).length;
}
function catalogQuickBrowse(state){
  const links=[
    ['Available now','collection.html?availability=available',{availability:'available'}],
    ['New arrivals','collection.html?collection=new-items&amp;sort=newest',{collection:'new-items',sort:'newest'}],
    ['Seating','collection.html?collection=seating',{collection:'seating'}],
    ['Tables & storage','collection.html?category=Tables%20%26%20Storage',{category:'Tables & Storage'}],
    ['Lighting','collection.html?category=Lighting',{category:'Lighting'}],
    ['Art & objects','collection.html?category=Art%20%26%20Objects',{category:'Art & Objects'}],
    ['$500 &amp; under','collection.html?budget=500',{budget:500}],
    ['Mirrors','collection.html?collection=mirrors-1',{collection:'mirrors-1'}],
    ['Gift cards','collection.html?q=gift%20card',{q:'gift card',sort:'relevance'}]
  ];
  return `<nav class="catalog-quick-browse" aria-label="Browse the catalog"><div class="collection-chips">${links.map(([label,href,filters])=>`<a href="${href}"${isExactCatalogShortcut(state,filters)?' aria-current="page"':''}>${label}</a>`).join('')}</div></nav>`;
}
function isExactCatalogShortcut(state,filters){
  const expected={q:'',collection:'',category:'',type:'',brand:'',availability:'',min:null,budget:null,sort:'featured',page:1,...filters};
  return Object.entries(expected).every(([key,value])=>state[key]===value);
}
const filterNames={q:'search',collection:'collection',category:'category',type:'type of piece',brand:'brand or maker',availability:'availability',min:'minimum price',budget:'maximum price'};
function removeCatalogFilterUrl(s,key){if(key==='q')return filterUrl(s,{q:'',sort:s.sort==='relevance'?'featured':s.sort,page:1});return filterUrl(s,{[key]:key==='min'||key==='budget'?null:'',page:1});}
function catalogEmptyState(s){const hasFilters=catalogFilterCount(s)>0;if(s.q){const clearSearch=removeCatalogFilterUrl(s,'q');return `<div class="empty catalog-empty"><p class="eyebrow">Nothing found</p><h2>No matches for “${esc(s.q)}”</h2><p>${hasFilters?'The search may be right, but the other filters are narrowing the results. Clear only the search to keep those filters, or start over.':'Try fewer words, a maker’s name, or the item number. Punctuation, “couch,” and “night stand” are all okay.'}</p><div class="catalog-empty-actions"><a class="button red" href="${esc(clearSearch)}">${hasFilters?'Clear search, keep filters':'Browse all inventory'}</a>${hasFilters?'<a class="button outline" href="collection.html">Clear everything</a>':''}</div></div>`;}return `<div class="empty catalog-empty"><p class="eyebrow">No pieces found</p><h2>No pieces match these filters.</h2><p>Remove a filter to see more of the current catalog.</p><a class="button red" href="collection.html">Clear all filters</a></div>`;}
function catalogResults(s){const found=filterProducts(PRODUCTS,s),pages=Math.max(1,Math.ceil(found.length/24)),pageNo=Math.min(s.page,pages),start=(pageNo-1)*24,shown=found.slice(start,start+24);const active=Object.entries(s).filter(([k,v])=>['q','collection','category','type','brand','availability','min','budget'].includes(k)&&v!==''&&v!==null);return `<div class="active-filters">${active.map(([k,v])=>`<a href="${esc(removeCatalogFilterUrl(s,k))}" aria-label="Remove ${esc(filterNames[k]||k)} filter ${esc(v)}">${esc(({min:'From $',budget:'Up to $',q:'Search: ',availability:'Stock: '})[k]||'')}${esc(k==='collection'?(inventory.collections.find(c=>c.handle===v)?.title||v):k==='availability'?(v==='available'?'Available':'Sold out'):v)} ×</a>`).join('')}${active.length?'<a href="collection.html">Clear all</a>':''}</div><div class="results-line"><p id="results-count" aria-live="polite">${found.length?`${start+1}–${Math.min(start+24,found.length)} of ${found.length}`:'0'} ${found.length===1?'piece':'pieces'}${found.length!==PRODUCTS.length?` · ${PRODUCTS.length} in the full catalog`:''}</p><a href="shortlist.html">Your shortlist ${icon('heart')}</a></div><div id="products" class="product-grid">${shown.length?shown.map(p=>productCard(p,{result:true})).join(''):catalogEmptyState(s)}</div>${pages>1?`<nav class="pagination" aria-label="Inventory pages">${pageNo>1?`<a href="${esc(filterUrl(s,{page:pageNo-1}))}" aria-label="Previous page">←</a>`:''}${Array.from({length:pages},(_,i)=>i+1).filter(n=>n===1||n===pages||Math.abs(n-pageNo)<3).map((n,i,a)=>(i&&n-a[i-1]>1?'<span aria-hidden="true">…</span>':'')+`<a href="${esc(filterUrl(s,{page:n}))}" ${n===pageNo?'aria-current="page"':''} aria-label="Page ${n}">${n}</a>`).join('')}${pageNo<pages?`<a href="${esc(filterUrl(s,{page:pageNo+1}))}" aria-label="Next page">→</a>`:''}</nav>`:''}`;}
function relatedProducts(p){const items=PRODUCTS.filter(x=>x.id!==p.id&&x.available&&(x.sourceProductType===p.sourceProductType||x.collections.some(c=>p.collections.includes(c)&&!['all','new-items'].includes(c)))).slice(0,4);return items.length?`<section class="related-products"><div class="section-head"><div><p class="eyebrow">Keep a good thing going</p><h2>You might also love.</h2></div><a class="text-link" href="collection.html">All finds ↗</a></div><div class="product-grid">${items.map(productCard).join('')}</div></section>`:'';}
function recentlyViewed(){const items=recent.map(h=>PRODUCTS.find(p=>p.handle===h)).filter(p=>p&&p.handle!==productHandle).slice(0,4);return items.length?`<section class="related-products recent-products"><div class="section-head"><div><p class="eyebrow">A second look</p><h2>Recently viewed.</h2></div></div><div class="product-grid">${items.map(productCard).join('')}</div></section>`:'';}
function variantPrice(v){return `${money(v.price)}${v.compareAtPrice>v.price?` <span class="previous-price"><span class="sr-only">Store-listed regular price: </span><s>${money(v.compareAtPrice)}</s></span>`:''}`;}

function story(){
 const key=params.get('archive');
 if(Object.hasOwn(archivePieces,key))return archivePage(key);
 return `<main id="main" class="gallery-story info-page info-page--story"><section class="story-opener"><div><p class="eyebrow">A Grapevine original since 2002</p><h1>A place for<br><em>the unexpected.</em></h1><p>Stop by the showroom for vintage furniture, designer pieces, art, and lighting.</p><a class="button red" href="visit.html">Come look around ${icon('arrow')}</a></div>${galleryPhoto('showroom', true)}</section><div class="story-caption">Inside the Grapevine showroom. The pieces on display change.</div><section class="story-history"><div><h2>How the gallery<br>got here.</h2></div><div><p>Kiss It Good Buy opened in 2002 and moved to 201 East Franklin Street in 2017. The gallery brings furniture, art, lighting, and accessories together in historic downtown Grapevine.</p><p>When the gallery prices a piece, it considers its age and condition, what it originally sold for, and what similar pieces sell for today.</p><a class="text-link" href="${urls.reviews}" target="_blank" rel="noopener">Read customer reviews on Google ↗</a></div></section><section class="gallery-values" aria-label="The gallery’s approach"><div><span class="eyebrow">Character</span><h3>A mix worth exploring.</h3><p>A vintage cabinet can look right at home beside a modern chair. See which pieces you like together.</p></div><div><span class="eyebrow">Quality</span><h3>Look a little closer.</h3><p>Use the arrows in the corner of a photo to see it up close. If you want to check the finish or look for wear, stop by and see it in person.</p></div><div><span class="eyebrow">Connection</span><h3>Bring your questions.</h3><p>If you’re trying to picture a piece at home, bring a photo of the room and your measurements.</p><a class="text-link" href="tel:+18174819754">Let’s talk · 817-481-9754 ↗</a></div></section><section class="archive-section"><div class="section-head"><div><p class="eyebrow">From the gallery’s photo archive</p><h2>A few past<br>favorites.</h2></div><p>Select a piece for details or use the corner arrows to enlarge the photo.</p></div><div class="archive-grid"><figure>${galleryPhoto('chest')}<figcaption><span>FORM</span>A Bernhardt Lane Park chest with geometric wood panels.</figcaption></figure><figure>${galleryPhoto('drummer')}<figcaption><span>COLOR</span>A drummer at a red and gold kit, painted by Michael Smiroldo.</figcaption></figure><figure>${galleryPhoto('chandelier')}<figcaption><span>LIGHT</span>A two-tier Murano glass chandelier.</figcaption></figure></div></section><section class="story-end"><div><h2>Looking to buy<br>or consign?</h2><p>Browse the current finds or see how to consign a piece of your own.</p></div><div><a class="button red" href="collection.html">Explore the finds ${icon('arrow')}</a><a class="button outline" href="consign.html">Consign with us ${icon('arrow')}</a></div></section></main>`;}

function faq(items){return `<div class="faq">${items.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`;}
function consign(){return `<main id="main" class="wrap info-page info-page--consign"><section class="page-title"><div class="breadcrumb"><a href="index.html">Home</a> / Consign with us</div><p class="eyebrow">Let a good thing go on</p><h1>Give a good piece<br><em>its next chapter.</em></h1><p>Moving, redecorating, or making room? Start by emailing a few photos and basic details. Furniture must be approved before drop-off.</p><div class="consign-start"><a class="button red" href="mailto:info@kissitgoodbuy.net?subject=Consignment%20photo%20review">Email photos for review</a><a class="text-link" href="consign.html#inquiry-form">Use the guided email form</a></div></section><div class="consignment-at-a-glance"><div><strong>50 / 50</strong><span>Consignor and store split the sale</span></div><div><strong>90 days</strong><span>Published consignment period</span></div><div><strong>Approval first</strong><span>Furniture drop-off by appointment</span></div></div><div class="consignor-access"><span>Already consigning with us?</span><a href="${urls.portal}" target="_blank" rel="noopener">OPEN YOUR CONSIGNOR ACCOUNT ↗</a></div><section class="two-col section consignment-workflow"><div><h2>Before you<br><em>bring it in.</em></h2><div class="steps"><div class="step"><span>01</span><div><h3>Gather the details.</h3><p>Photograph the whole piece, maker’s label, and any wear. Include its size, approximate age, and condition.</p></div></div><div class="step"><span>02</span><div><h3>Email the gallery for review.</h3><p>Send photos, dimensions, condition details, and any visible wear before you arrange transport.</p></div></div><div class="step"><span>03</span><div><h3>Arrange an appointment.</h3><p>Approved drop-offs are scheduled on Tuesdays, Thursdays, and Saturdays. Final acceptance follows an in-person inspection.</p></div></div></div><div class="notice">Pieces should be clean and in very good condition. The gallery does not clean or repair consignments.</div><a class="text-link" href="https://kissitgoodbuy.net/pages/consignment" target="_blank" rel="noopener">Read the published consignment information ↗</a></div><div class="form-box" id="inquiry-form"><h2>Tell us about your piece.</h2><p class="intro">Fill this out to create an email draft. You’ll attach photos and send it from your email app.</p><div class="photo-checklist"><strong>Four photos to include</strong><span>Whole piece · Maker’s label · Close-up detail · Any wear</span><small>Attach these after you open the draft in your email app.</small></div><form id="consignment-form"><div class="fields"><div class="field"><label for="your-name">Your name *</label><input id="your-name" name="name" required autocomplete="name" maxlength="120"></div><div class="field"><label for="item-category">Type of piece *</label><select id="item-category" name="category" required><option value="">Select a type</option><option>Seating</option><option>Table or storage</option><option>Art or mirror</option><option>Lighting</option><option>Decorative object</option><option>Several pieces</option></select></div><div class="field full"><label for="item-description">What would you like to consign? *</label><input id="item-description" name="description" placeholder="For example, a walnut dining table and six chairs" required maxlength="400"></div><div class="field full"><label for="item-size">Dimensions (width × depth × height)</label><input id="item-size" name="dimensions" placeholder="Include inches or centimeters" maxlength="150"></div><div class="field"><label for="item-condition">Condition *</label><select id="item-condition" name="condition" required><option value="">Select condition</option><option>Excellent — little or no visible wear</option><option>Very good — minor visible wear</option><option>Visible damage or repairs needed — unlikely to qualify</option><option>Unsure — please review my photos</option></select></div><div class="field full"><label for="item-notes">Wear, damage, odors, or other details *</label><textarea id="item-notes" name="notes" required maxlength="1000" placeholder="Please mention scratches, stains, tears, fading, missing parts, pet odors, or repairs. Write “none known” if appropriate."></textarea></div></div><details class="optional-fields"><summary>Brand, age, and original price (if known)</summary><div class="fields"><div class="field"><label for="item-brand">Brand or maker</label><input id="item-brand" name="brand" placeholder="If known" maxlength="150"></div><div class="field"><label for="item-age">Approximate age</label><input id="item-age" name="age" placeholder="If known" maxlength="100"></div><div class="field"><label for="item-price">Original purchase price</label><input id="item-price" name="originalPrice" placeholder="If known. Receipts are helpful." maxlength="100"></div></div></details><p id="condition-note" class="form-note" role="status" hidden>Pieces needing repair are unlikely to qualify. The gallery cannot clean or repair consignments. Disclose all issues and wait for a review before arranging transport.</p><p class="form-note">This form only creates the draft. It does not send anything or guarantee acceptance.</p><button class="button" type="submit" disabled>Create email draft</button></form><div id="email-ready" class="email-ready" hidden><h3>Your email draft is ready.</h3><p class="intro">Before you send it to info@kissitgoodbuy.net, attach clear photos of the full piece, maker’s label, close-up details, and any wear.</p><label class="eyebrow" for="email-body">Your email draft</label><textarea id="email-body" readonly></textarea><a id="email-launch" class="button red" href="mailto:info@kissitgoodbuy.net">Open email draft ↗</a><button id="copy-email" class="button" type="button">Copy text</button><p id="draft-guidance" class="form-note">Nothing has been sent yet. If your email app doesn’t open, copy the text and email the gallery with your photos.</p></div></div></section><section class="section consignment-terms"><div class="section-head"><div><p class="eyebrow">Clear expectations, from the start</p><h2>Know what to <em>expect.</em></h2></div><p>These details come from the store’s published consignment information. Confirm the current agreement with the gallery.</p></div>${faq([['How long is the consignment period?','The consignment period is 90 days. The gallery may extend it or donate an unsold piece and provide a donation slip. Before you sign, ask what happens if your piece doesn’t sell.'],['How are prices and proceeds handled?','You and the gallery split the proceeds 50/50. The published schedule calls for markdowns of 10–20% every 30 days, up to a total of 50% during the contract. Confirm your piece’s starting price and markdown schedule before you sign.'],['What happens after my piece sells?','Your proceeds are payable 30 days after your piece sells. Contact the gallery to confirm your balance and request a check. The gallery processes requested checks on the 20th, and you can pick yours up on or after the 21st.'],['Can I bring pieces in without an appointment?','Furniture must be approved first. The store schedules drop-offs on Tuesdays, Thursdays, and Saturdays. For more than five accessories, prepare an item list.'],['Can the gallery help with transport?','The gallery can recommend third-party movers. Confirm the cost and arrangements directly with the mover before booking.'],['Already a consignor?','Use the <a href="'+urls.portal+'" target="_blank" rel="noopener">existing consignor portal ↗</a> or call <a href="tel:+18174819754">817-481-9754</a> with questions about your items or payment.']])}</section></main>`;}
function visit(){return `<main id="main" class="wrap info-page info-page--visit"><section class="page-title visit-breadcrumb"><div class="breadcrumb"><a href="index.html">Home</a> / Visit the gallery</div></section><section class="visit-primary">${visitBlock('h1')}</section><section class="statement visit-pickup-note"><div class="statement-inner"><h2>Find it online.<br><em>Meet it in person.</em></h2><p>You’ll pick up online purchases at the gallery. Buying something large? Check that it fits in your vehicle or arrange for a mover. Call us if you need measurements or a mover recommendation.</p></div></section><section class="section two-col visit-faq-section"><div><p class="eyebrow">Before you make the trip</p><h2 style="margin-top:18px">Worth knowing <em>before you go.</em></h2><p>Have a question about a specific piece? Keep its listing handy when you call so the gallery can find the right details.</p><a class="text-link" href="tel:+18174819754">817-481-9754 ${icon('arrow')}</a></div>${faq([['Can I buy online?','Yes. Choose a piece, add it to your bag, and continue to the store’s secure checkout. The store confirms current stock, prices, taxes, and pickup details there.'],['Do you ship furniture?','The current policy says purchases are for local pickup. The store can recommend local movers. If you live outside the area, you’ll need to arrange your own transport. <a href="https://kissitgoodbuy.net/policies/shipping-policy" target="_blank" rel="noopener">Read the current transport policy ↗</a>.'],['Can I return a purchase?','Ask the gallery before buying. The published policy says refunds must be arranged in the store. Approved refunds are issued by check, minus a 3.3% transaction fee. It does not list every eligibility condition. <a href="https://kissitgoodbuy.net/policies/refund-policy" target="_blank" rel="noopener">Read the current refund policy ↗</a>.'],['Can I bring in something to consign?','Start by emailing photos and details. Furniture must be approved before drop-off, and you’ll need an appointment. <a href="consign.html">Prepare a consignment inquiry</a>.'],['Is every pictured piece still available?','The catalog refreshes from the store when you open the site. Check the inventory timestamp and call before making a special trip. Photos on the story page may show earlier displays.']])}</section><div class="social-band"><div><h3>See what customers are saying.</h3><p>Read reviews on the gallery’s Google listing.</p></div><a class="text-link" href="${urls.reviews}" target="_blank" rel="noopener">Read the reviews ↗</a></div>${socialBand()}</main>`;}

function cart(){return `<main id="main" class="cart-page"><section class="page-title"><div class="breadcrumb"><a href="index.html">Home</a> / Shopping bag</div><p class="eyebrow">Make room for a good find</p><h1>Your <em>shopping bag.</em></h1><p>${studioActive?'Review your sample pieces, then try the practice checkout. No real order is placed.':'Review your pieces, then continue to the store’s secure checkout.'}</p></section><div id="cart-content">${cartContent()}</div></main>`;}
function checkoutRecoveryMarkup(record){return record?`<div class="checkout-recovery"><strong>Your secure Shopify checkout is ready</strong><p>This checkout contains the items currently in your bag. The link will stay available in this tab for up to 15 minutes. Shopify confirms final stock, prices, and totals.</p><a class="button outline" href="${esc(record.checkoutUrl)}">Open secure Shopify checkout ${icon('arrow')}</a><button type="button" class="text-link" data-dismiss-checkout-recovery>Clear this link</button></div>`:'';}
function bagPlannerLink(){
  const handles = new Set(cartLines.map(line => line.productHandle));
  const items = PRODUCTS.filter(product => handles.has(product.handle) && !isGiftCard(product))
    .map(product => product.itemNumber || product.referenceId)
    .filter(Boolean);
  if (!items.length) return '';
  const query = new URLSearchParams({ items: items.join(',') });
  return `<a class="text-link" href="planner.html?${query}">Plan fit &amp; pickup ${icon('arrow')}</a>`;
}
function cartContent(){if(!cartLines.length)return `<div class="empty"><h2>Your next good find is waiting.</h2><p>Add a piece from the gallery to start your bag.</p><a class="button red" href="collection.html">Explore all finds ${icon('arrow')}</a></div>`;const summary=window.KIGBCommerce.cartSummary(cartLines),recovery=studioActive?null:window.KIGBCheckoutRecovery?.load(cartLines);let fallback='';try{fallback=window.KIGBCommerce.buildCartReviewUrl(cartLines);}catch{}return `<div class="cart-layout"><div class="cart-items">${cartLines.map((l,i)=>{const p=PRODUCTS.find(p=>p.handle===l.productHandle),v=p?.variants.find(v=>'gid://shopify/ProductVariant/'+v.id===l.variantId),available=!!v?.available&&l.available;return `<article class="cart-line"><a href="${p?productHref(p):'collection.html'}">${p&&!p.images.length?'<span class="cart-photo-missing">Photograph<br>not supplied</span>':Photos.image(p?.images?.[0]||l.imageUrl,{alt:p?.displayTitle||l.productTitle,width:160,height:160,loading:'lazy'})}</a><div class="cart-line-info"><span class="eyebrow">${p?(p.itemNumber?'Item '+esc(p.itemNumber):'Gift card'):'No longer listed'}</span><h2><a href="${p?productHref(p):'collection.html'}">${esc(p?.displayTitle||l.productTitle)}</a></h2>${l.variantTitle&&l.variantTitle!=='Default Title'?`<p>${esc(l.variantTitle)}</p>`:''}<p>${l.priceCents===null?'Price will be checked':money(l.priceCents/100)+' each'}</p>${available?'':'<p class="stock-label sold-out">Unavailable — remove to continue</p>'}<button class="cart-remove text-link" data-remove="${l.variantId}" aria-label="Remove ${esc(l.productTitle)} from bag">Remove</button></div><div class="cart-quantity"><label class="sr-only" for="quantity-${i}">Quantity for ${esc(l.productTitle)}</label><button type="button" data-quantity="${l.variantId}" data-delta="-1" aria-label="Decrease quantity for ${esc(l.productTitle)}">−</button><input id="quantity-${i}" type="number" min="1" max="250" step="1" value="${l.quantity}" data-cart-quantity="${l.variantId}" aria-label="Quantity for ${esc(l.productTitle)}"><button type="button" data-quantity="${l.variantId}" data-delta="1" aria-label="Increase quantity for ${esc(l.productTitle)}">+</button></div><p class="line-total">${l.priceCents===null?'To be confirmed':money(l.priceCents*l.quantity/100)}</p></article>`;}).join('')}<div class="bag-next-steps"><a class="text-link" href="collection.html">← Keep looking</a>${bagPlannerLink()}</div></div><aside class="cart-summary"><h2>Your finds</h2><div class="subtotal"><span>Subtotal · ${summary.itemCount} ${summary.itemCount===1?'item':'items'}</span><strong>${summary.subtotalCents===null?'To be confirmed':money(summary.subtotalCents/100)}</strong></div><p>${studioActive?'Practice subtotal only. No payment, tax charge, or real order is submitted.':'Taxes and any applicable charges are calculated by the store at checkout.'}</p><button class="button red" data-checkout ${summary.hasUnavailable?'disabled':''}>${studioActive?'Practice checkout':'Secure checkout'} ${icon('arrow')}</button><div id="checkout-message" class="checkout-message" role="status" tabindex="-1"></div>${checkoutRecoveryMarkup(recovery)}<p class="form-note">${studioActive?'Practice checkout records a sample order in your Owner Studio. Real stock is untouched.':'Checkout opens Kiss It Good Buy’s Shopify checkout. Items are not reserved until the store completes your purchase.'}</p>${snapshot()}<div class="live-commerce-only"><details><summary>Already shopping on the original store?</summary><p>This bag is saved in this browser. It is separate from any bag you started on the original store.</p><a class="text-link" href="https://kissitgoodbuy.net/cart">View the store’s existing cart ↗</a></details><details><summary>Having trouble checking out?</summary><p>Review these same items in the store’s cart, where prices and stock will be checked again.</p>${fallback?`<a class="text-link" href="${esc(fallback)}">Review these pieces at the store ↗</a>`:`<a class="text-link" href="${urls.shop}">Open the store ↗</a>`}</details><p><a href="https://kissitgoodbuy.net/policies/shipping-policy">Pickup & transport ↗</a><br><a href="https://kissitgoodbuy.net/policies/refund-policy">Returns ↗</a></p></div></aside></div>`;}
function shortlist(){return `<main id="main" class="shortlist-page"><section class="page-title"><div class="breadcrumb"><a href="index.html">Home</a> / Your shortlist</div><p class="eyebrow">Compare your favorite pieces</p><h1>Your <em>shortlist.</em></h1><p>Compare photos, prices, and listed measurements before you decide.</p></section><div id="shortlist-content">${shortlistContent()}</div><section class="measure-note"><h2>Before you call it yours.</h2><div><h3>Measure the room—and the route.</h3><p>Measure your space, the doorways and stairs along the way, and the inside of your vehicle. If a listing doesn’t say which measurement is which or what units it uses, ask the gallery before you buy.</p></div><div><h3>Ask about condition and pickup.</h3><p>Ask the gallery about wear, finishes, and transport. Keep the item number handy so they can quickly identify the piece.</p></div></section></main>`;}
function shortlistItems(){const shared=params.get('items'),ids=shared!==null?shared.split(','):null;return PRODUCTS.filter(p=>ids?(p.itemNumber&&ids.includes(p.itemNumber))||ids.includes(String(p.id)):saved.has(p.handle));}
function shortlistInquiry(items){return 'Hello Kiss It Good Buy,\n\nI am interested in these pieces:\n\n'+items.map(p=>(p.itemNumber?'Item '+p.itemNumber:'Gift card')+' — '+p.title+'\n'+p.productUrl).join('\n\n')+'\n\nCould you confirm current availability, condition, and pickup arrangements?\n\nMy questions or room measurements (optional):\n\nThank you.';}
function shortlistInquiryActions(items){const body=shortlistInquiry(items),base='mailto:info@kissitgoodbuy.net?subject='+encodeURIComponent('Questions about my shortlisted finds'),url=base+'&body='+encodeURIComponent(body);return url.length<=1800?`<a class="button outline" href="${url}">Prepare an email ↗</a>`:`<div class="long-inquiry"><button class="button outline" data-copy-inquiry>1. Copy inquiry text</button><a class="text-link" href="${base}">2. Open email app & paste ↗</a><small>Copy the details, then paste them into your email. Nothing has been sent.</small></div>`;}
function shortlistContent(){const items=shortlistItems(),shared=params.has('items'),missing=(shared?params.get('items').split(',').length:saved.size)-items.length;if(!items.length)return `<div class="shortlist-empty"><span>${icon('heart')}</span><h2>${shared?'These pieces have moved on.':'Your shortlist starts<br>with a good find.'}</h2><p>${shared?'These listings are no longer in the catalog. Browse the gallery for something new.':'Select the heart on a piece to save it. Keep a few here, compare the details, and share your list.'}</p><a class="button red" href="collection.html">Explore the finds ${icon('arrow')}</a></div>`;return `<div class="shortlist-tools"><p>${shared?'You’re viewing a shared shortlist.':'Saved on this browser.'} Saving is not a hold or reservation.${missing>0?` ${missing} previously saved ${missing===1?'piece is':'pieces are'} no longer listed.`:''}</p><button class="button red" data-share-list>Copy shareable link ${icon('arrow')}</button>${shared?'<a class="text-link" href="shortlist.html">View my own shortlist</a>':''}</div><div class="compare-scroll" tabindex="0" role="region" aria-label="Compare shortlisted pieces"><table class="compare-table"><caption class="sr-only">Photographs, prices, and dimensions for your shortlisted finds</caption><thead><tr><th scope="col" class="compare-label">Your possibilities<br><span>${items.length} ${items.length===1?'piece':'pieces'}</span></th>${items.map(p=>`<th scope="col"><a href="${productHref(p)}">${p.images.length?productPhoto(p,0,{width:300,height:300,loading:'lazy'}):'<span class="cart-photo-missing">Photograph not supplied</span>'}<span>${esc(p.displayTitle)}</span></a></th>`).join('')}</tr></thead><tbody><tr><th scope="row">Price</th>${items.map(p=>`<td class="price">${priceText(p)}</td>`).join('')}</tr><tr><th scope="row">Availability</th>${items.map(p=>`<td>${stock(p)}</td>`).join('')}</tr><tr><th scope="row">Listed dimensions</th>${items.map(p=>`<td>${esc(isGiftCard(p)?'Digital gift card · choose denomination':(p.dimensionsRaw||'Ask the gallery'))}</td>`).join('')}</tr><tr><th scope="row">Item number</th>${items.map(p=>`<td>${esc(p.itemNumber||'Gift card')}</td>`).join('')}</tr><tr><th scope="row">Condition</th>${items.map(p=>`<td>${isGiftCard(p)?'See gift-card terms in the original listing.':'Review the description and confirm wear with the gallery.'}</td>`).join('')}</tr><tr><th scope="row">Take a closer look</th>${items.map(p=>`<td><a class="button outline" href="${productHref(p)}">Details & buy ${icon('arrow')}</a><button class="compare-remove" data-save="${p.handle}" aria-pressed="${saved.has(p.handle)}" aria-label="${saved.has(p.handle)?'Remove '+esc(p.displayTitle)+' from my shortlist':'Save '+esc(p.displayTitle)+' to my shortlist'}">${saved.has(p.handle)?'Remove from my shortlist':'Save to my shortlist'}</button></td>`).join('')}</tr></tbody></table></div>${snapshot()}<div class="shortlist-question"><div><h2>One email. All your item numbers.</h2><p>Ask about availability, condition, or pickup with the right pieces already included. Considering them for a particular room? Add your room measurements and a photo to your email.</p></div>${shortlistInquiryActions(items)}</div>`;}
function productWithPlanner(){const markup=productPage(),p=PRODUCTS.find(p=>p.handle===productHandle);if(!p||isGiftCard(p))return markup;const item=encodeURIComponent(p.itemNumber||p.referenceId);return markup.replace(/(<button class="text-link" data-share-piece="[^"]+">Share this find ↗<\/button>)(<\/div>)/,`$1<a class="text-link planner-link" href="planner.html?items=${item}">Plan fit & pickup ↗</a>$2`);}
function visitWithPlanner(){return visit().replace('</p></div></section><section class="section two-col visit-faq-section">','</p><a class="button outline planner-link" href="planner.html">Build a fit & pickup plan '+icon('arrow')+'</a></div></section><section class="section two-col visit-faq-section">');}
function shortlistWithPlanner(){const shared=params.get('items'),href='planner.html'+(shared!==null?'?items='+encodeURIComponent(shared):'');return shortlist().replace(/(<button class="button red" data-share-list>)/,`<a class="button outline planner-link" href="${href}">Plan fit & pickup ${icon('arrow')}</a>$1`);}
function footerWithPlanner(){return footer().replace('<a href="shortlist.html">Your shortlist</a>','<a href="shortlist.html">Your shortlist</a><a href="planner.html">Fit & pickup planner</a>');}
function planner(){return `<main id="main" class="planner-page"><section class="planner-hero"><div class="planner-hero-copy"><p class="eyebrow">The fit & pickup planner</p><h1>Make room<br><em>for a good find.</em></h1><p>See how a piece measures up against your room, your doorways, and your vehicle. Save the item number and any questions you want to ask at the gallery.</p></div><aside class="planner-hero-note"><div><strong>Measure the room.<br>Check the doorways.</strong><p>The planner points out measurements to double-check. Confirm the fit before you buy. Saving a plan doesn’t reserve the piece.</p></div></aside></section><div id="planner-app"><p class="planner-loading">Preparing your saved pieces…</p></div></main>`;}
function ownerStudio(){return window.KIGBStudio?.render({inventory:baseInventory})||'<main id="main"><h1>Log in.</h1><p>The account page is loading.</p></main>'; }
function practiceCheckout(){return window.KIGBStudioRuntime.checkoutPage(cartLines,studioActive);}
const templates={'studio.html':ownerStudio,'practice-checkout.html':practiceCheckout,'index.html':home,'collection.html':collection,'story.html':story,'consign.html':consign,'visit.html':visitWithPlanner,'shortlist.html':shortlistWithPlanner,'planner.html':planner,'product.html':productWithPlanner,'cart.html':cart};
function studioHeader(){return '<header class="studio-site-header"><a href="studio.html" aria-label="Kiss It Good Buy"><img src="assets/brand-header-readable-v2.svg" width="3012" height="1250" alt="Kiss It Good Buy — Furniture Consignment"></a><span>ACCOUNT ACCESS</span></header>'; }
function pageHtml(){return (studioActive&&page!=='studio.html'?window.KIGBStudioRuntime.toolbar(true):'')+(page==='studio.html'?studioHeader():header())+(templates[page]||home)()+(page==='studio.html'?'':footerWithPlanner());}

// BROWSER START — the build renders the pure templates above this marker.
// Preserve the visible login form, including credentials typed during script loading.
if (page !== 'studio.html' || !$('#studio-app')) {
  // The HTML is usable before the deferred scripts arrive. Keep the live form
  // node so typing, selection and expanded optional fields survive startup.
  const initialForms = ['.home-search', '#consignment-form', '.newsletter-form']
    .map(selector => ({ selector, node: $(selector) }))
    .filter(form => form.node);
  const focusedControl = initialForms.some(form => form.node.contains(document.activeElement))
    ? document.activeElement : null;
  $('#app').innerHTML = pageHtml();
  if(page==='story.html' && $('.archive-page'))document.title=$('.archive-page h1').textContent+' | Kiss It Good Buy';
  for (const { selector, node } of initialForms) $(selector)?.replaceWith(node);
  focusedControl?.focus({ preventScroll: true });
}
// Start only after hydration, so a saved preference never flashes a beat.
function setupLogoMotion() {
  if (!window.CSS?.registerProperty || !CSS.supports('color', 'color-mix(in srgb, red, blue)')) return;
  const signs = document.querySelectorAll('.site-header .wordmark, .site-footer .footer-home, .studio-site-header > a');
  const key = 'kigb-logo-motion';
  const policies = $('.site-footer .footer-policies');
  const control = policies && document.createElement('button');
  function setMotion(on) {
    signs.forEach(sign => sign.classList.toggle('kiss-sign', on));
    if (control) control.textContent = on ? 'Pause logo animation' : 'Play logo animation';
  }
  let enabled = true;
  try { enabled = localStorage.getItem(key) !== 'off'; } catch {}
  setMotion(enabled);
  if (control) {
    control.className = 'logo-motion';
    control.type = 'button';
    control.addEventListener('click', () => {
      enabled = !enabled;
      setMotion(enabled);
      try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch {}
    });
    policies.append(control);
  }
}
setupLogoMotion();
// A tab opened before a practice-mode change must not submit with stale permissions.
document.addEventListener('submit',event=>{if(page!=='studio.html'&&(window.KIGBStudioState?.read?.().active===true)!==studioActive){event.preventDefault();event.stopImmediatePropagation();location.reload();}},true);
// INTERACTION STATE START — keep controls stable when live data rerenders a region.
const recentQuickAdds=new Set();
const focusDataKeys=['cartQuantity','quantity','remove','save','quickAdd','bagFor','shareList','sharePiece','photo','photoStep','zoom','checkout','openFilters','close','menu'];
function captureFocusState(root=document){root=root||document;const el=document.activeElement;if(!el||el===document.body||!(root===document||root.contains(el)))return null;const dataKey=focusDataKeys.find(k=>el.dataset&&k in el.dataset);let selectionStart=null,selectionEnd=null;try{selectionStart=el.selectionStart;selectionEnd=el.selectionEnd;}catch{}return {dataKey,dataValue:dataKey?el.dataset[dataKey]:null,delta:el.dataset?.delta??null,id:el.id||'',tag:el.tagName||'',name:el.getAttribute?.('name')||'',href:el.getAttribute?.('href')||'',role:el.getAttribute?.('role')||'',ariaLabel:el.getAttribute?.('aria-label')||'',selectionStart,selectionEnd};}
function findFocusTarget(state,root=document){root=root||document;if(!state)return null;const candidates=$$('*',root);if(state.dataKey){const keys=state.dataKey==='quickAdd'?['quickAdd','bagFor']:state.dataKey==='bagFor'?['bagFor','quickAdd']:[state.dataKey],match=candidates.find(el=>el.dataset&&keys.some(key=>key in el.dataset&&el.dataset[key]===state.dataValue)&&(state.delta===null||el.dataset.delta===state.delta));if(match)return match;}if(state.id){const match=document.getElementById(state.id);if(match&&(root===document||root.contains(match)))return match;}return candidates.find(el=>el.tagName===state.tag&&(!state.name||el.getAttribute('name')===state.name)&&(!state.href||el.getAttribute('href')===state.href)&&(!state.role||el.getAttribute('role')===state.role)&&(!state.ariaLabel||el.getAttribute('aria-label')===state.ariaLabel))||null;}
function focusElement(el,state=null){if(!el?.focus)return false;try{el.focus({preventScroll:true});}catch{el.focus();}if(state?.selectionStart!==null&&el.setSelectionRange)try{el.setSelectionRange(state.selectionStart,state.selectionEnd);}catch{}return true;}
function restoreFocusState(state,root=document){return focusElement(findFocusTarget(state,root),state);}
function showQuickAddConfirmation(button){const handle=button.dataset?.quickAdd||button.dataset?.bagFor,link=document.createElement('a');link.className='card-add card-add-confirmation';link.href='cart.html';if(handle){link.dataset.bagFor=handle;recentQuickAdds.add(handle);}link.innerHTML=`Added — view your bag ${icon('arrow')}`;button.replaceWith(link);focusElement(link);return link;}
function refreshQuickAddConfirmations(root=document){for(const handle of recentQuickAdds){const link=$$('[data-bag-for]',root).find(el=>el.dataset?.bagFor===handle);if(!link)continue;link.classList.add('card-add-confirmation');link.innerHTML=`Added — view your bag ${icon('arrow')}`;}}
function selectedPhotoIndex(){const selected=$('[data-photo][aria-pressed="true"]');return selected?Number(selected.dataset.photo):0;}
function setPhotoDialogView(mode='sharp'){
 const product=PRODUCTS.find(item=>item.handle===productHandle),image=product?.images[selectedPhotoIndex()],zoom=$('#zoom-image');
 if(!image||!zoom)return false;
 const original=mode==='original';
 Photos.apply(zoom,image,original
  ? {alt:productImageAlt(product,image),original:true,tone:false}
  : {alt:productImageAlt(product,image),fullSize:true});
 zoom.dataset.photoView=original?'original':'sharp';
 const dialog=$('#photo-dialog'),version=$('[data-photo-version]');
 if(dialog)dialog.dataset.photoView=zoom.dataset.photoView;
 if(version){version.dataset.photoVersion=original?'sharp':'original';version.textContent=original?'Back to gallery photo':'View store photo';}
 setPhotoScale(dialog, 'fit');
 return true;
}
function openProductPhoto(mode,opener){
 const dialog=$('#photo-dialog');
 if(!dialog||!setPhotoDialogView(mode))return;
 dialog._photoOpener=opener;
 showPhotoViewer(dialog);
}

// Size the photograph itself. A portrait can be limited by height even when
// the dialog still has horizontal room, and vice versa for a panorama.
function layoutViewerPhoto(stage, point) {
 const image = stage.querySelector('img');
 if (!image?.naturalWidth || !image.naturalHeight || !stage.closest('dialog')?.open) return;
 const bounds = stage.getBoundingClientRect();
 if (!bounds.width || !bounds.height) return;
 const fitWidth = Math.min(bounds.width, bounds.height * image.naturalWidth / image.naturalHeight);
 const mode = stage.dataset.scale || 'fit';
 const nativeWidth = image.naturalWidth / (window.devicePixelRatio || 1);
 let width = fitWidth;
 if (mode === 'native') width = nativeWidth;
 if (mode === 'zoom') {
  const startWidth = stage.hasAttribute('data-zoom-from-native') ? Math.max(fitWidth, nativeWidth) : fitWidth;
  width = startWidth * 2;
 }
 stage.style.setProperty('--viewer-photo-width', width + 'px');
 stage.classList.toggle('can-pan', mode !== 'fit' && (stage.scrollWidth > stage.clientWidth || stage.scrollHeight > stage.clientHeight));
 if (point) {
  stage.scrollLeft = width * point.x - stage.clientWidth / 2;
  stage.scrollTop = width * image.naturalHeight / image.naturalWidth * point.y - stage.clientHeight / 2;
 }
}

function setPhotoScale(dialog, mode, point = {x: 0.5, y: 0.5}) {
 if (!dialog) return;
 const stage = dialog.querySelector('.photo-dialog-stage');
 const zoom = dialog.querySelector('[data-photo-zoom]');
 const native = dialog.querySelector('[data-photo-size]');
 if (mode !== stage.dataset.scale) {
  stage.toggleAttribute('data-zoom-from-native', mode === 'zoom' && stage.dataset.scale === 'native');
 }
 stage.dataset.scale = mode;
 stage.classList.toggle('is-actual-size', mode === 'native');
 stage.tabIndex = mode === 'fit' ? -1 : 0;
 zoom.setAttribute('aria-pressed', String(mode === 'zoom'));
 zoom.textContent = mode === 'zoom' ? 'Zoom out' : 'Zoom in';
 native.setAttribute('aria-pressed', String(mode === 'native'));
 native.textContent = mode === 'native' ? 'Fit to window' : 'View at 100%';
 layoutViewerPhoto(stage, point);
}

function showPhotoViewer(dialog) {
 dialog.showModal();
 const stage = dialog.querySelector('.photo-dialog-stage');
 setPhotoScale(dialog, 'fit');
 viewerResizeObserver?.observe(stage);
 dialog.addEventListener('close', () => viewerResizeObserver?.unobserve(stage), {once:true});
}

function selectProductPhoto(index){
 const product=PRODUCTS.find(item=>item.handle===productHandle),photoIndex=Number(index),image=product?.images[photoIndex];
 if(!image)return;
 const main=$('#main-product-image'),zoom=$('#zoom-image');
 Photos.apply(main,image,{alt:productImageAlt(product,image)});
 $$('[data-photo]').forEach(button=>button.setAttribute('aria-pressed',Number(button.dataset.photo)===photoIndex));
 // Reveal the selected thumbnail without scrolling the page past the main image.
 const selected=$('.product-thumbnails [aria-pressed="true"]'),strip=selected?.parentElement;
 if(strip && strip.scrollWidth>strip.clientWidth){
  const thumb=selected.getBoundingClientRect(),rail=strip.getBoundingClientRect();
  if(thumb.left<rail.left || thumb.right>rail.right)strip.scrollLeft+=thumb.left-rail.left+(thumb.width-rail.width)/2;
 }
 const status=$('#product-photo-status');
 if(status)status.textContent=`Photo ${photoIndex+1} of ${product.images.length}`;
 const previous=$('[data-photo-step="-1"]'),next=$('[data-photo-step="1"]');
 if(previous)previous.disabled=photoIndex===0;
 if(next)next.disabled=photoIndex===product.images.length-1;
 if(zoom)setPhotoDialogView(zoom.dataset.photoView||'sharp');
}
let productRefreshPending=false;
function refreshProductMain(){const dialog=$('#photo-dialog');if(dialog?.open){productRefreshPending=true;return;}productRefreshPending=false;const main=$('#main'),focus=captureFocusState(main),state={variant:$('#product-variant')?.value,quantity:$('#product-quantity')?.value,photo:selectedPhotoIndex(),confirmation:$('#add-confirmation')&&!$('#add-confirmation').hidden?$('#add-confirmation').innerHTML:null};main.outerHTML=productWithPlanner();refreshQuickAddConfirmations($('#main'));const p=PRODUCTS.find(p=>p.handle===productHandle),variant=$('#product-variant');if(state.variant&&variant&&p?.variants.some(v=>v.id===state.variant))variant.value=state.variant;if(state.quantity!==undefined&&$('#product-quantity'))$('#product-quantity').value=state.quantity;selectProductPhoto(state.photo);if(state.confirmation!==null&&$('#add-confirmation')){$('#add-confirmation').innerHTML=state.confirmation;$('#add-confirmation').hidden=false;}updateVariant();loadPickup();restoreFocusState(focus,$('#main'));}
let arrivalRailResizeObserver=null;
let arrivalRailFrame=0;
function updateArrivalRail(){
 const track=$('#arrival-track'),controls=$('.arrival-controls');
 if(!track||!controls)return;
 const maximum=Math.max(0,track.scrollWidth-track.clientWidth);
 const overflow=maximum>2;
 controls.hidden=!overflow;
 const previous=controls.querySelector('[data-arrival-step="-1"]'),next=controls.querySelector('[data-arrival-step="1"]');
 if(previous)previous.disabled=!overflow||track.scrollLeft<=2;
 if(next)next.disabled=!overflow||track.scrollLeft>=maximum-2;
}
function queueArrivalRailUpdate(){
 cancelAnimationFrame(arrivalRailFrame);
 arrivalRailFrame=requestAnimationFrame(updateArrivalRail);
}
function setupArrivalRail(){
 arrivalRailResizeObserver?.disconnect();
 arrivalRailResizeObserver=null;
 const track=$('#arrival-track');
 if(!track)return;
 track.addEventListener('scroll',queueArrivalRailUpdate,{passive:true});
 if(typeof ResizeObserver==='function'){
  arrivalRailResizeObserver=new ResizeObserver(queueArrivalRailUpdate);
  arrivalRailResizeObserver.observe(track);
 }
 queueArrivalRailUpdate();
}
function arrivalRailTarget(track,direction){
 const current=track.scrollLeft;
 const maximum=Math.max(0,track.scrollWidth-track.clientWidth);
 const trackLeft=track.getBoundingClientRect().left;
 const stops=$$('.product',track).map(card=>card.getBoundingClientRect().left-trackLeft+current);
 const target=direction<0
  ? [...stops].reverse().find(position=>position<current-2)??0
  : stops.find(position=>position>current+2)??maximum;
 if(direction<0&&target<44)return 0;
 if(direction>0&&maximum-target<44)return maximum;
 return target;
}
function moveArrivalRail(direction){
 const track=$('#arrival-track');
 if(!track)return;
 track.scrollTo({left:arrivalRailTarget(track,direction),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
function refreshHomeMain(){
 // Inventory can finish loading while someone is zooming an archive print or
 // typing. Preserve those nodes (including their focus, selection and pixels).
 const main=$('#main'),focus=captureFocusState(main),railPosition=$('#arrival-track')?.scrollLeft;
 const next=document.createElement('template');
 next.innerHTML=home();
 for(const selector of ['.gallery-discovery','.light-chapter .chapter-shop','.form-main','.form-side','.color-chapter .chapter-shop']){
  const current=$(selector,main),replacement=$(selector,next.content);
  if(current&&replacement)current.replaceWith(replacement);
 }
 refreshQuickAddConfirmations(main);
 if(railPosition!==undefined&&$('#arrival-track'))$('#arrival-track').scrollLeft=railPosition;
 setupArrivalRail();
 refreshNook();
 if(!$('#shop-matches').hidden)previewHomeSearch($('#home-search'));
 if(!main.contains(document.activeElement))restoreFocusState(focus,main);
}
function refreshCatalogResults(){const box=$('#catalog-results'),focus=captureFocusState(box);box.innerHTML=catalogResults(filterState());refreshQuickAddConfirmations(box);restoreFocusState(focus,box);}
// INTERACTION STATE END
function rememberNook(selection){
 if(!selection)return;
 nookHandles=selection.pieces.map(p=>p.handle);
 try{window.sessionStorage.setItem(nookKey,JSON.stringify(nookHandles));}catch{}
}
function updateNookSave(selection=nookSelection(PRODUCTS,nookHandles)){
 const button=$('#nook-save');
 if(!button||!selection)return;
 button.disabled=selection.pieces.every(p=>saved.has(p.handle));
 $('span',button).textContent=button.disabled?'All three saved':'Save all three';
}
function refreshNook(){
 const box=$('#reading-nook'),selection=nookSelection(PRODUCTS,nookHandles);
 const changed=selection&&nookHandles.some((handle,i)=>selection.pieces[i].handle!==handle);
 const jump=$('#nook-jump');
 box.hidden=jump.hidden=!selection;
 box.innerHTML=readingNook(selection);
 if(changed)toast('The selection changed. We replaced a piece that’s no longer available.');
 rememberNook(selection);
}
if(page==='index.html'){
 const galleryIndex=$('.gallery-index');
 const featureButtons=$$('button',galleryIndex);
 function showFeature(active){
  for(const button of featureButtons){
   button.setAttribute('aria-pressed',String(button===active));
   document.getElementById(button.getAttribute('aria-controls')).hidden=button!==active;
  }
 }
 galleryIndex.hidden=false;
 showFeature(featureButtons[0]);
 galleryIndex.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(button)showFeature(button);
 });
 const nook=$('#reading-nook');
 $('#nook-jump').addEventListener('click',event=>{
  if(event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
  event.preventDefault();
  nook.focus({preventScroll:true});
  nook.scrollIntoView({block:'start'});
 });
 rememberNook(nookSelection(PRODUCTS,nookHandles));
 nook.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button||button.disabled)return;
  const selection=nookSelection(PRODUCTS,nookHandles);
  if(!selection){refreshNook();return;}
  const {pieces,groups}=selection;
  if(button.hasAttribute('data-switch-piece')){
   const i=Number(button.dataset.switchPiece),group=groups[i];
   const next=group[(group.indexOf(pieces[i])+Number(button.dataset.direction)+group.length)%group.length];
   pieces[i]=next;
   rememberNook(selection);
   const total=money(pieces.reduce((sum,p)=>sum+p.variants[0].priceCents,0)/100);
   const card=button.closest('.nook-piece');
   const template=document.createElement('template');
   template.innerHTML=nookCard(selection,i);
   for(const selector of ['.piece-photo','.nook-name'])$(selector,card).replaceWith($(selector,template.content));
   card.dataset.nookHandle=next.handle;
   $('.nook-total strong',nook).textContent=total;
   $('.nook-status',nook).textContent=next.displayTitle+', '+money(next.variants[0].priceCents/100)+'. Subtotal '+total+'.';
   updateNookSave(selection);
  }else if(button.id==='nook-save'){
   pieces.forEach(p=>saved.add(p.handle));
   try{localStorage.setItem(favoritesStorageKey,JSON.stringify([...saved]));}catch{storageWorks=false;}
   updateFavorites();
   toast(storageWorks?'All three saved to your shortlist.':'Saved for this visit. Browser storage is unavailable.');
   $('.nook-status',nook).textContent=storageWorks?'All three pieces are on your shortlist.':'Saved for this visit. Browser storage is unavailable.';
   $('#nook-view').focus({preventScroll:true});
  }else if(button.id==='nook-share'){
   const url=new URL('shortlist.html',document.baseURI);
   url.searchParams.set('items',pieces.map(p=>p.id).join(','));
   copyLink(url.href,'Link to these three pieces copied.');
  }
 });
}

// Real suggestion links allow Tab to a piece or Enter to submit the search.
function previewHomeSearch(input){
 const box=$('#shop-matches'),term=input.value.trim();
 if(term.length<2){box.hidden=true;return;}
 const query=filterState(new URLSearchParams({q:term}));
 const pieces=filterProducts(PRODUCTS,query).filter(piece=>piece.available&&piece.images.length&&!isGiftCard(piece)).slice(0,3);
 if(!pieces.length){box.hidden=true;return;}
 const list=$('.match-pieces',box);
 list.innerHTML=pieces.map(piece=>`<a href="${productHref(piece)}">
   ${productPhoto(piece,0,{width:84,height:84,loading:'eager',alt:''})}
   <span>${esc(piece.displayTitle)}<strong>${esc(priceText(piece))}</strong></span>
   ${icon('arrow')}</a>`).join('');
 box.hidden=false;
 $('[role="status"]',box).textContent=`${pieces.length} quick ${pieces.length===1?'match':'matches'} for “${term}”`;
}
if(page==='index.html'){
 const matches=$('#shop-matches'),input=$('#home-search');
 const dismiss=()=>{matches.hidden=true;input.focus({preventScroll:true});};
 input.addEventListener('input',event=>{if(!event.isComposing)previewHomeSearch(input);});
 input.addEventListener('compositionend',()=>previewHomeSearch(input));
 input.addEventListener('click',()=>{if(matches.hidden)previewHomeSearch(input);});
 $('[data-dismiss-matches]').addEventListener('click',dismiss);
 document.addEventListener('keydown',event=>{
  if(matches.hidden||!event.target.closest('.finder-form,#shop-matches'))return;
  if(event.key==='Escape'){event.preventDefault();dismiss();}
  if(event.key==='ArrowDown'&&event.target===input){event.preventDefault();$('a',matches)?.focus();}
 });
}

function updatePhotoDisplayScale() {
 document.documentElement.style.setProperty('--photo-display-density', String(window.devicePixelRatio || 1));
 const stage = document.querySelector('.photo-dialog[open] .photo-dialog-stage');
 if (stage) layoutViewerPhoto(stage);
}
const viewerResizeObserver = typeof ResizeObserver === 'function'
 ? new ResizeObserver(entries => entries.forEach(entry => layoutViewerPhoto(entry.target)))
 : null;
updatePhotoDisplayScale();
window.addEventListener('resize', updatePhotoDisplayScale);
window.addEventListener('resize',queueArrivalRailUpdate,{passive:true});
if(page==='index.html')setupArrivalRail();
document.addEventListener('load', event => {
 const image = event.target;
 if (image.naturalWidth && image.matches('.photo-dialog-stage > img')) {
  layoutViewerPhoto(image.parentElement, {x: 0.5, y: 0.5});
 } else if (image.naturalWidth && image.matches('#main-product-image')) {
  image.style.setProperty('--photo-native-width', image.naturalWidth + 'px');
 }
}, true);
if(page==='product.html'&&productHandle){recent=[productHandle,...recent.filter(h=>h!==productHandle)].slice(0,12);try{localStorage.setItem(recentStorageKey,JSON.stringify(recent));}catch{}}
function toast(message){const t=$('#toast');t.textContent=message;t.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.hidden=true,4500);}
function updateHeaderCount(selector, count, label) {
  for (const badge of $$(selector)) {
    badge.textContent = String(count);
    badge.hidden = count === 0;
    badge.parentElement.setAttribute('aria-label', count ? label + ' (' + count + ')' : label);
  }
}
function updateCartCount(){updateHeaderCount('.cart-count',cartLines.reduce((n,l)=>n+l.quantity,0),'Shopping bag');}
function persistCart({preserveCheckout=false}={}){if(!preserveCheckout&&!studioActive)window.KIGBCheckoutRecovery?.clear();try{localStorage.setItem(cartStorageKey,JSON.stringify(cartLines));}catch{storageWorks=false;}updateCartCount();}
function addSingleVariantProductToBag(handle){
 const product=PRODUCTS.find(item=>item.handle===handle),variant=product?.variants?.length===1?product.variants[0]:null;
 if(!product||!product.available||!variant?.available)return false;
 try{
  cartLines=window.KIGBCommerce.addLine(cartLines,{variantId:String(variant.id),quantity:1,productHandle:product.handle,productTitle:product.title,variantTitle:variant.title==='Default Title'?'':variant.title,priceCents:variant.priceCents,compareAtPriceCents:variant.compareAtPriceCents,imageUrl:product.image,onlineStoreUrl:product.productUrl,available:variant.available,currencyCode:'USD'});
  persistCart();
  return true;
 }catch(error){toast(error.message);return false;}
}
function renderCart({save=true}={}){if(save&&!studioActive)window.KIGBCheckoutRecovery?.clear();const box=$('#cart-content'),focus=captureFocusState(box),activeLine=document.activeElement?.closest?.('.cart-line'),lineIndex=box&&activeLine?$$('.cart-line',box).indexOf(activeLine):-1;if(box)box.innerHTML=cartContent();if(save)persistCart();else updateCartCount();if(focus&&box&&!restoreFocusState(focus,box)){const lines=$$('.cart-line',box),line=lines[Math.min(Math.max(lineIndex,0),Math.max(lines.length-1,0))];focusElement(line?.querySelector('[data-remove],a,button,input')||box.querySelector('a,button,input'));}}
function updateFavorites(){const box=$('#shortlist-content'),focus=captureFocusState(box),oldButtons=box?$$('[data-save]',box):[],saveIndex=oldButtons.indexOf(document.activeElement);for(const el of $$('[data-save]')){const p=PRODUCTS.find(p=>p.handle===el.dataset.save);el.setAttribute('aria-pressed',saved.has(el.dataset.save));el.setAttribute('aria-label',(saved.has(el.dataset.save)?'Unsave ':'Save ')+(p?.displayTitle||'piece'));const label=el.querySelector('[data-save-label]');if(label)label.textContent=saved.has(el.dataset.save)?'Saved to shortlist':'Save to shortlist';}updateHeaderCount('.saved-count',saved.size,'Your shortlist');if(box){box.innerHTML=shortlistContent();if(focus&&!restoreFocusState(focus,box)){const buttons=$$('[data-save]',box);focusElement(buttons[Math.min(Math.max(saveIndex,0),Math.max(buttons.length-1,0))]||box.querySelector('a,button,[tabindex]'));}}}
// CROSS-TAB STATE START — keep saved pieces and the bag consistent across open site tabs.
function refreshCartViewsFromStorage(){updateCartCount();if(page==='cart.html')renderCart({save:false});else if(page==='collection.html')refreshCatalogResults();else if(page==='product.html')refreshProductMain();else if(page==='index.html')refreshHomeMain();else if(page==='planner.html')window.KIGBPlanner?.refresh();}
function syncStoredCart(raw){try{const parsed=raw===null?[]:JSON.parse(raw);if(!Array.isArray(parsed))return false;cartLines=window.KIGBCommerce.normalizeCart(parsed);refreshCartViewsFromStorage();return true;}catch{return false;}}
function syncStoredFavorites(raw){try{const parsed=raw===null?[]:JSON.parse(raw);if(!Array.isArray(parsed))return false;saved=new Set(parsed.filter(value=>typeof value==='string'));updateFavorites();return true;}catch{return false;}}
window.addEventListener('storage',event=>{if(event.storageArea&&event.storageArea!==localStorage)return;if(event.key===cartStorageKey)syncStoredCart(event.newValue);else if(event.key===favoritesStorageKey)syncStoredFavorites(event.newValue);else if(event.key===null){syncStoredCart(null);syncStoredFavorites(null);}});
// CROSS-TAB STATE END
const updateFavoritesBase=updateFavorites;
updateFavorites=function updateFavoritesWithPlanner(){updateFavoritesBase();if(page==='index.html')updateNookSave();if(page==='planner.html')window.KIGBPlanner?.refresh();};
let copyFallbackReturnFocus=null;
function dismissCopyFallback(){const box=$('#copy-link-fallback'),target=copyFallbackReturnFocus;copyFallbackReturnFocus=null;if(box)box.remove();if(target?.isConnected)focusElement(target);}
function showCopyFallback(value,trigger=document.activeElement,title='Copy this text',message='Select and copy the text shown.'){let box=$('#copy-link-fallback');copyFallbackReturnFocus=trigger&&trigger!==document.body?trigger:copyFallbackReturnFocus;if(!box){box=document.createElement('div');box.id='copy-link-fallback';box.className='copy-fallback';box.setAttribute('role','region');box.setAttribute('aria-labelledby','copy-fallback-title');box.innerHTML='<strong id="copy-fallback-title"></strong><label class="sr-only" for="share-link-text">Text to copy</label><textarea id="share-link-text" readonly></textarea><button type="button" data-dismiss-copy>Done</button>';document.body.append(box);}box.querySelector('#copy-fallback-title').textContent=title;const text=box.querySelector('textarea');text.value=value;text.focus();text.select();toast(message);return box;}
async function copyLink(value,message='Link copied. Ready to share.'){const trigger=document.activeElement;try{await navigator.clipboard.writeText(value);toast(message);}catch{showCopyFallback(value,trigger);}}
// SHORTLIST SHARE START — long lists become a complete manual inquiry instead of a truncated URL.
const SHORTLIST_SHARE_URL_LIMIT=1800;
function shortlistShareUrl(items){const u=new URL('shortlist.html',document.baseURI);u.searchParams.set('items',items.map(p=>p.itemNumber||p.referenceId).join(','));return u.href;}
function shareShortlist(trigger=document.activeElement){const items=shortlistItems(),url=shortlistShareUrl(items);if(url.length<=SHORTLIST_SHARE_URL_LIMIT){copyLink(url);return true;}showCopyFallback(shortlistInquiry(items),trigger,'Copy your complete shortlist inquiry','This shortlist is too long for a reliable link. Copy the complete inquiry shown instead.');return false;}
// SHORTLIST SHARE END
function updateStatus(){$$('[data-live-status]').forEach(el=>{el.textContent=inventoryStatus();const wrap=el.closest?.('.catalog-status-wrap');if(!wrap)return;let retry=wrap.querySelector('[data-retry-inventory]');if(liveState==='offline'&&!retry){retry=document.createElement('button');retry.type='button';retry.className='text-link';retry.dataset.retryInventory='';retry.textContent='Check again';wrap.append(retry);}if(retry)retry.hidden=liveState!=='offline';});}
function mergeCartCatalog({applyPrices=page==='cart.html'}={}){let changed=false;cartLines=cartLines.map(l=>{const p=PRODUCTS.find(p=>p.handle===l.productHandle),v=p?.variants.find(v=>'gid://shopify/ProductVariant/'+v.id===l.variantId);if(!v)return {...l,available:false};if(l.priceCents!==v.priceCents)changed=true;return {...l,available:v.available,imageUrl:p.image,productTitle:p.title,...(applyPrices?{priceCents:v.priceCents,compareAtPriceCents:v.compareAtPriceCents}:{})};});persistCart({preserveCheckout:true});return changed;}
function showCartPriceChange(changed){const message=$('#checkout-message');if(changed&&message)message.textContent='Prices have changed since your last visit. Review the updated subtotal before continuing.';}
async function refreshInventory(){if(studioActive||page==='studio.html')return;if(refreshPromise)return refreshPromise;liveState='loading';updateStatus();refreshPromise=(async()=>{try{const raw=[],rawIds=new Set();for(let n=1;n<=100;n++){const response=await fetch('https://kissitgoodbuy.net/products.json?limit=250&page='+n,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(12000)});if(!response.ok)throw new Error('Catalog response '+response.status);const data=await response.json();if(!Array.isArray(data.products))throw new Error('Invalid inventory');for(const product of data.products){const id=String(product?.id||'');if(!/^\d+$/.test(id)||rawIds.has(id))throw new Error('Catalog pagination returned a missing or duplicate product ID');rawIds.add(id);raw.push(product);}if(data.products.length<250)break;if(n===100)throw new Error('Catalog pagination incomplete');}if(!raw.length)throw new Error('Catalog incomplete');const members={};for(const c of inventory.collections)for(const id of c.productIds)(members[id]??=[]).push(c.handle);const products=window.KIGBCatalog.normalizeProducts(raw,{memberships:members});assertLiveCatalogComplete(products);for(const p of products)if(!p.collections.includes('new-items'))p.collections.push('new-items');inventory={...inventory,products,fetchedAt:new Date().toISOString()};PRODUCTS=presentProducts(products);if(page==='collection.html'&&window.KIGBData){try{const directory=await window.KIGBData.getCollections();inventory.collections=directory.map(c=>{const saved=inventory.collections.find(x=>x.handle===c.handle);return {...saved,...c,productIds:saved?.productIds||[],membershipUnknown:!saved};});}catch{}}liveTime=inventory.fetchedAt;liveState='live';const priceChanged=mergeCartCatalog({applyPrices:page==='cart.html'});if(page==='collection.html'){await applyRemoteDiscovery();refreshFilterOptions();refreshCatalogResults();}else if(page==='cart.html'){renderCart({save:false});showCartPriceChange(priceChanged);}else if(page==='product.html')refreshProductMain();else if(page==='index.html')refreshHomeMain();updateStatus();updateFavorites();}catch(error){liveState='offline';updateStatus();}})();try{await refreshPromise;}finally{refreshPromise=null;}}

function refreshFilterOptions(){for(const prefix of ['desktop','mobile']){const box=document.createElement('div');box.innerHTML=filterFields(filterState(),prefix);for(const fresh of box.querySelectorAll('select')){const target=$('#'+fresh.id);if(target){const value=target.value;target.innerHTML=fresh.innerHTML;if([...target.options].some(o=>o.value===value))target.value=value;}}}}
async function applyRemoteDiscovery(){if(studioActive)return;const s=filterState();try{if(s.collection&&window.KIGBData){const c=await window.KIGBData.getCollection(s.collection);if(c){const ids=new Set(c.productIds.map(numericProductId));for(const p of PRODUCTS){p.collections=p.collections.filter(h=>h!==s.collection);if(ids.has(String(p.id)))p.collections.push(s.collection);}}}if(s.category&&window.KIGBData){const groups={Seating:['seating'],'Tables & Storage':['tables','dining-room','bedroom','office','living-room'],'Art & Objects':['art','home-accents','jewelry','mirrors-1'],Lighting:['lamps','ceiling-wall-1']};const selected=await Promise.all((groups[s.category]||[]).map(h=>window.KIGBData.getCollection(h)));for(const c of selected.filter(Boolean)){const ids=new Set(c.productIds.map(numericProductId));for(const p of PRODUCTS){p.collections=p.collections.filter(h=>h!==c.handle);if(ids.has(p.id))p.collections.push(c.handle);}}}if(window.KIGBData&&s.q){remoteSearch=await window.KIGBData.getProductOrder('RELEVANCE',s.q);if(s.sort==='relevance')remoteOrder=remoteSearch;}if(window.KIGBData&&s.sort==='best-selling'){remoteOrder=await window.KIGBData.getProductOrder('BEST_SELLING',s.q);}}catch{if($('#catalog-results'))toast('The latest collection order could not load. Showing the last saved selection.');}}
let productLive=null;
async function loadPickup(){if(studioActive)return;if(page!=='product.html'||isGiftCard(PRODUCTS.find(p=>p.handle===productHandle)||{title:''}))return;try{productLive=await window.KIGBCommerce.fetchProduct(productHandle);updatePickup();}catch{}}
function updatePickup(){const el=$('[data-pickup-status]');if(!el||!productLive)return;const id=$('#product-variant')?.value,v=productLive.variants.nodes.find(v=>v.id.endsWith('/'+id)),pick=v?.storeAvailability.nodes.find(x=>x.available);el.textContent=pick?`${pick.location.name} · ${pick.pickUpTime}`:'Ask the gallery to confirm pickup timing.';}
function updateVariant(){const p=PRODUCTS.find(p=>p.handle===productHandle),v=p?.variants.find(v=>v.id===$('#product-variant')?.value);if(!v)return;$('#product-price').innerHTML=variantPrice(v);$('#variant-stock').innerHTML=stock(v);$('#add-button').disabled=!v.available;$('#add-button').innerHTML=(v.available?(isGiftCard(p)?'Add to bag for myself':'Add to bag'):'Sold out')+' '+icon('bag');const giftLink=$('#gift-personalize-link');if(giftLink){const giftUrl=new URL(p.productUrl);giftUrl.searchParams.set('variant',v.id);giftLink.href=giftUrl.href;}const u=new URL(location.href);if(p.variants.length>1)u.searchParams.set('variant',v.id);history.replaceState(null,'',u);updatePickup();}
function navigateFilters(form){const next={...filterState(),page:1};for(const [k,v] of new FormData(form)){if(['q','sort','collection','type','brand','availability'].includes(k))next[k]=String(v);if(['min','budget'].includes(k))next[k]=v!==''?Math.max(0,Number(v)):null;}if(form.id!=='catalog-search-form'&&next.collection!==filterState().collection)next.category='';location.href=new URL(filterUrl(next),document.baseURI).href;}
function checkoutMessage(message){const el=$('#checkout-message');if(el){el.textContent=message;el.focus();}else toast(message);}
async function checkout(){if(Boolean(window.KIGBStudioState?.read?.().active)!==studioActive){location.reload();return;}if(studioActive){mergeCartCatalog({applyPrices:true});renderCart({save:false});const summary=window.KIGBCommerce.cartSummary(cartLines);if(summary.hasUnavailable||!summary.priceComplete){checkoutMessage('Your practice inventory changed. Review the bag before continuing.');return;}location.href='practice-checkout.html';return;}const button=$('[data-checkout]');if(!button||button.disabled)return;button.disabled=true;button.textContent='Checking your pieces…';checkoutMessage('Checking current prices, stock, and quantities with the store.');try{const result=await window.KIGBCommerce.createCheckout(cartLines);cartLines=result.lines;persistCart();window.KIGBCheckoutRecovery?.save(result.checkoutUrl,result.lines);renderCart({save:false});const b=$('[data-checkout]');if(b){b.disabled=true;b.textContent='Opening secure checkout…';}checkoutMessage('Your pieces are ready. If checkout does not open, use the secure checkout link below.');try{location.assign(result.checkoutUrl);}catch{checkoutMessage('Shopify prepared your checkout, but this browser did not open it. Use “Open secure Shopify checkout” below.');}}catch(error){if(error.details?.currentLines){cartLines=error.details.currentLines;renderCart();}const details=[...(error.details?.issues||[]),...(error.details?.userErrors||[]),...(error.details?.warnings||[])].map(x=>x.message).filter(Boolean);checkoutMessage([error.message,...details].join(' '));const b=$('[data-checkout]');if(b){b.disabled=window.KIGBCommerce.cartSummary(cartLines).hasUnavailable;b.innerHTML='Review & retry checkout '+icon('arrow');}}}
document.addEventListener('click',e=>{if(e.target.closest('[data-dismiss-copy]')){e.stopImmediatePropagation();dismissCopyFallback();}});
document.addEventListener('click',event=>{
 const control=event.target.closest?.('[data-arrival-step]');
 if(!control||control.disabled)return;
 moveArrivalRail(Number(control.dataset.arrivalStep));
});
document.addEventListener('keydown',event=>{
 const track=event.target.closest?.('#arrival-track');
 if(!track||event.target!==track||event.ctrlKey||event.metaKey||event.altKey)return;
 const direction={ArrowLeft:-1,PageUp:-1,ArrowRight:1,PageDown:1}[event.key];
 let target;
 if(direction)target=arrivalRailTarget(track,direction);
 else if(event.key==='Home')target=0;
 else if(event.key==='End')target=Math.max(0,track.scrollWidth-track.clientWidth);
 else return;
 event.preventDefault();
 track.scrollTo({left:target,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
});
document.addEventListener('click',e=>{const t=e.target.closest('button,a');if(!t)return;if(t.hasAttribute('data-menu')){setNavigationOpen(t.getAttribute('aria-expanded')!=='true');}if(t.hasAttribute('data-close'))t.closest('dialog').close();if(t.hasAttribute('data-open-filters'))$('#filter-dialog').showModal();if(t.hasAttribute('data-product')){e.preventDefault();const p=PRODUCTS.find(p=>p.handle===t.dataset.product);if(p)location.href=new URL(productHref(p),document.baseURI).href;}if(t.hasAttribute('data-save')){const h=t.dataset.save;saved.has(h)?saved.delete(h):saved.add(h);try{localStorage.setItem(favoritesStorageKey,JSON.stringify([...saved]));}catch{storageWorks=false;}updateFavorites();toast(saved.has(h)?(storageWorks?'Saved to your shortlist.':'Saved for this visit. Browser storage is unavailable.'):'Removed from your shortlist.');}if(t.hasAttribute('data-photo'))selectProductPhoto(Number(t.dataset.photo));if(t.hasAttribute('data-zoom'))$('#photo-dialog').showModal();if(t.hasAttribute('data-share-list'))shareShortlist(t);else if(t.hasAttribute('data-share-piece'))copyLink(new URL(productHref(PRODUCTS.find(p=>p.handle===t.dataset.sharePiece)),document.baseURI).href);if(t.hasAttribute('data-copy-inquiry'))copyLink(shortlistInquiry(shortlistItems()),'Inquiry copied. Paste it into your email app.');if(t.hasAttribute('data-dismiss-copy'))t.closest('.copy-fallback').remove();if(t.hasAttribute('data-remove')||t.hasAttribute('data-quantity')){const id=t.dataset.remove||t.dataset.quantity,line=cartLines.find(l=>l.variantId===id);if(line){try{cartLines=window.KIGBCommerce.updateLine(cartLines,id,t.hasAttribute('data-remove')?0:Math.min(250,line.quantity+Number(t.dataset.delta)));renderCart();}catch(error){toast(error.message);}}}if(t.hasAttribute('data-quick-add')){const p=PRODUCTS.find(p=>p.handle===t.dataset.quickAdd),v=p?.variants.find(v=>v.available);if(p&&v){try{cartLines=window.KIGBCommerce.addLine(cartLines,{variantId:v.id,quantity:1,productHandle:p.handle,productTitle:p.title,variantTitle:v.title==='Default Title'?'':v.title,priceCents:v.priceCents,compareAtPriceCents:v.compareAtPriceCents,imageUrl:p.image,onlineStoreUrl:p.productUrl,available:v.available,currencyCode:'USD'});persistCart();showQuickAddConfirmation(t);toast('Added to your bag. Open the bag to review or checkout.');}catch(error){toast(error.message);}}}if(t.hasAttribute('data-checkout'))checkout();});
document.addEventListener('submit',e=>{if(['desktop-filters','mobile-filters','catalog-search-form'].includes(e.target.id)){e.preventDefault();navigateFilters(e.target);}if(e.target.id==='add-to-cart'){e.preventDefault();const p=PRODUCTS.find(p=>p.handle===e.target.dataset.handle),f=new FormData(e.target),v=p.variants.find(v=>v.id===f.get('variant'));if(!v?.available){toast('This option is no longer available.');return;}try{cartLines=window.KIGBCommerce.addLine(cartLines,{variantId:String(v.id),quantity:Number(f.get('quantity')),productHandle:p.handle,productTitle:p.title,variantTitle:v.title==='Default Title'?'':v.title,priceCents:v.priceCents,compareAtPriceCents:v.compareAtPriceCents,imageUrl:p.image,onlineStoreUrl:p.productUrl,available:v.available,currencyCode:'USD'});persistCart();const quick=$('.phone-purchase button');if(quick){const wasFocused=quick===document.activeElement;quick.outerHTML=`<a class="button" href="cart.html">View bag ${icon('arrow')}</a>`;if(wasFocused)focusElement($('.phone-purchase a'));}$('#add-confirmation').hidden=false;$('#add-confirmation').innerHTML=`Added to your bag. <a href="cart.html">Review your bag & checkout →</a>`;toast(storageWorks?'Added to your shopping bag.':'Added for this visit. Browser storage is unavailable.');}catch(error){toast(error.message);}}});
// Use the actual history entry for exact scroll restoration when it is
// known. Otherwise follow the normal filtered link to the item anchor.
document.addEventListener('click',event=>{
 const back=event.target.closest?.('a.catalog-return');
 if(!back || event.defaultPrevented || event.button!==0 ||
    event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
 const nav=window.navigation;
 const index=nav?.currentEntry?.index;
 if(!(index>0))return;
 const previous=nav.entries()[index-1]?.url;
 if(!previous || previous.split('#')[0]!==back.href.split('#')[0])return;
 event.preventDefault();
 history.back();
});

// Touch browsers can round a tap just outside the disc onto its border.
// Only the inside of the one-pixel outline should open a photo. Keyboard
// activations have no pointer coordinates and keep native button behavior.
document.addEventListener('click',event=>{
 const circle=event.target.closest?.('.photo-expand');
 if(!circle || !event.detail || event.defaultPrevented || event.button!==0)return;
 const box=circle.getBoundingClientRect();
 const distance=Math.hypot(event.clientX-box.left-box.width/2,event.clientY-box.top-box.height/2);
 if(distance<=Math.min(box.width,box.height)/2-1)return;
 event.preventDefault();
 event.stopImmediatePropagation();
 circle.previousElementSibling?.click();
},true);

// A swipe changes the angle. A tap on the photograph goes to the details.
// All input methods use the same photo selection and live status controls.
let photoDrag=null, swipeTarget=null;
document.addEventListener('pointerdown',event=>{
 swipeTarget=null;
 const button=event.target.closest?.('.main-product-image[data-multiple]');
 photoDrag=button && !event.target.closest('.photo-expand') && event.pointerType==='touch' && event.isPrimary
  ? {button,x:event.clientX,y:event.clientY,id:event.pointerId} : null;
});
document.addEventListener('pointercancel',()=>{photoDrag=null;});
document.addEventListener('pointerup',event=>{
 if(!photoDrag || event.pointerId!==photoDrag.id)return;
 const {x,y,button}=photoDrag;
 photoDrag=null;
 const dx=event.clientX-x,dy=event.clientY-y;
 if(!button.isConnected || Math.abs(dx)<Math.max(40,Math.abs(dy)*1.5))return;
 swipeTarget=button;
 selectProductPhoto(selectedPhotoIndex()+(dx<0?1:-1));
});
document.addEventListener('keydown',event=>{
 if(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
    !event.target.closest?.('.main-product-image[data-multiple], .product-thumbnails button'))return;
 if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
 event.preventDefault();
 selectProductPhoto(selectedPhotoIndex()+(event.key==='ArrowLeft'?-1:1));
 if(event.target.closest('.product-thumbnails'))$('[data-photo][aria-pressed="true"]')?.focus();
});
document.addEventListener('click',event=>{
 const frame=event.target.closest?.('.main-product-image');
 if(frame && frame===swipeTarget && event.detail>0){swipeTarget=null;event.preventDefault();return;}
 const open=event.target.closest?.('.photo-expand[data-photo-open]');
 if(open){openProductPhoto(open.dataset.photoOpen,open);return;}
 const version=event.target.closest?.('[data-photo-version]');
 if(version){setPhotoDialogView(version.dataset.photoVersion);return;}
 const control = event.target.closest?.('[data-photo-size], [data-photo-zoom]');
 if (control) {
  const mode = control.hasAttribute('data-photo-zoom') ? 'zoom' : 'native';
  setPhotoScale(control.closest('dialog'), control.getAttribute('aria-pressed') === 'true' ? 'fit' : mode);
  return;
 }
 const image = event.target.closest?.('.photo-dialog-stage > img');
 if (image && image.parentElement.dataset.scale === 'fit') {
  const box = image.getBoundingClientRect();
  setPhotoScale(image.closest('dialog'), 'zoom', {
   x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height
  });
 }
});
// Touch uses the browser's native scrolling. Mouse users can also grab the photo.
document.addEventListener('pointerdown', event => {
 const stage = event.target.closest?.('.photo-dialog-stage.can-pan');
 if (!stage || event.pointerType !== 'mouse' || event.button !== 0) return;
 event.preventDefault();
 const left = stage.scrollLeft, top = stage.scrollTop;
 stage.setPointerCapture(event.pointerId);
 stage.classList.add('is-dragging');
 const move = pointer => {
  if (pointer.pointerId !== event.pointerId) return;
  stage.scrollLeft = left + event.clientX - pointer.clientX;
  stage.scrollTop = top + event.clientY - pointer.clientY;
 };
 stage.addEventListener('pointermove', move);
 stage.addEventListener('lostpointercapture', () => {
  stage.removeEventListener('pointermove', move);
  stage.classList.remove('is-dragging');
 }, {once:true});
});
document.addEventListener('keydown', event => {
 if (event.ctrlKey || event.metaKey || event.altKey) return;
 const dialog = event.target.closest?.('.photo-dialog[open]');
 if (!dialog) return;
 if (['+', '=', '-', '0'].includes(event.key)) {
  event.preventDefault();
  setPhotoScale(dialog, ['+', '='].includes(event.key) ? 'zoom' : 'fit');
  return;
 }
 const stage = dialog.querySelector('.photo-dialog-stage.can-pan');
 const offset = {ArrowLeft:[-80,0], ArrowRight:[80,0], ArrowUp:[0,-80], ArrowDown:[0,80]}[event.key];
 if (stage && Array.isArray(offset)) {
  event.preventDefault();
  stage.scrollBy(...offset);
 }
});
document.addEventListener('change',e=>{if(e.target.id==='product-variant')updateVariant();if(e.target.id==='catalog-sort')navigateFilters($('#catalog-search-form'));if(e.target.hasAttribute('data-cart-quantity')){try{cartLines=window.KIGBCommerce.updateLine(cartLines,e.target.dataset.cartQuantity,e.target.value);renderCart();}catch(error){toast(error.message);renderCart();}}});
function setNavigationOpen(open) {
 const menu = $('#main-nav'), trigger = $('[data-menu]');
 if (!menu || !trigger) return;
 menu.classList.toggle('open', open);
 trigger.setAttribute('aria-expanded', String(open));
 trigger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
 if (open) menu.focus({preventScroll:true});
}
document.addEventListener('keydown', event => {
 if (event.key === 'Escape' && $('#main-nav.open')) {
  setNavigationOpen(false);
  $('[data-menu]').focus();
 }
});
function closeNavigationOutside(event) {
 if ($('#main-nav.open') && !event.target.closest?.('#main-nav, [data-menu]')) setNavigationOpen(false);
}
document.addEventListener('pointerdown', closeNavigationOutside);
document.addEventListener('focusin', closeNavigationOutside);
window.matchMedia('(min-width: 1001px)').addEventListener('change', event => {
 if (event.matches && $('#main-nav.open')) setNavigationOpen(false);
});
document.addEventListener('click', event => {
 const link = event.target.closest?.('.photo-expand[data-archive-photo], .photo-expand[data-preview-piece]');
 if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
 const sourceImage = link.previousElementSibling?.querySelector('img');
 if (!sourceImage) return;
 const dialog = document.createElement('dialog');
 if (typeof dialog.showModal !== 'function') return;
 event.preventDefault();
 dialog.className = 'dialog photo-dialog';
 dialog.setAttribute('aria-labelledby', 'archive-photo-title');
 dialog.innerHTML = `<div class="dialog-top"><span id="archive-photo-title"></span><button class="icon-button" data-close aria-label="Close photograph">${icon('close')}</button></div><div class="photo-dialog-stage" role="region" aria-label="Photograph"></div><div class="photo-dialog-tools">${photoSizeControls()}</div>`;
 const image = sourceImage.cloneNode(false);
 image.loading = 'eager';
 for(const name of ['width','height','style','fetchpriority'])image.removeAttribute(name);
 image.src = sourceImage.currentSrc || sourceImage.src;
 dialog.querySelector('#archive-photo-title').textContent = image.alt;
 dialog.querySelector('.photo-dialog-stage').append(image);
 dialog.addEventListener('close', () => {
  dialog.remove();
  const current = link.dataset.previewPiece
   ? $$('[data-preview-piece]').find(candidate=>candidate.dataset.previewPiece===link.dataset.previewPiece)
   : $$('[data-archive-photo]').find(candidate=>candidate.href===link.href);
  focusElement(link.isConnected ? link : current);
 }, { once: true });
 document.body.append(dialog);
 showPhotoViewer(dialog);
});
document.addEventListener('click',event=>{
 const control=event.target.closest('[data-photo-step]');
 if(!control)return;
 selectProductPhoto(selectedPhotoIndex()+Number(control.dataset.photoStep));
});
document.addEventListener('click',e=>{const menu=$('.account-menu[open]');if(menu&&!menu.contains(e.target))menu.removeAttribute('open');});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const menu=$('.account-menu[open]');if(menu){e.preventDefault();menu.removeAttribute('open');menu.querySelector('summary')?.focus();}}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#copy-link-fallback')){e.preventDefault();dismissCopyFallback();}});
// SAME-PAGE NAVIGATION START — the document base must not redirect skip links away from the current page.
document.addEventListener('click',e=>{const link=e.target.closest?.('.skip-link');if(!link)return;const main=$('#main');if(!main)return;e.preventDefault();main.setAttribute('tabindex','-1');focusElement(main);main.scrollIntoView({block:'start'});try{const u=new URL(location.href);u.hash='main';if(u.href!==location.href)history.pushState(history.state,'',u.href);}catch{}});
// SAME-PAGE NAVIGATION END
document.addEventListener('click',e=>{if(e.target.tagName==='DIALOG'){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});
document.addEventListener('close',event=>{if(event.target.id==='photo-dialog'){const opener=event.target._photoOpener;event.target._photoOpener=null;if(opener?.isConnected)focusElement(opener);}if(productRefreshPending)setTimeout(refreshProductMain,0);},true);

const inquiryForm = $('#consignment-form');
const emailReady = $('#email-ready');
let lastPracticeInquiry = null;

function refreshPracticeInquiryAction() {
  const record = $('[data-practice-inquiry]');
  if (!record) return;
  record.disabled = $('#email-body').value === lastPracticeInquiry;
  record.textContent = record.disabled ? 'Practice inquiry recorded' : 'Submit practice inquiry';
}

function prepareConsignmentDraft(event) {
  event.preventDefault();
  const fields = new FormData(inquiryForm);
  const body = `Hello Kiss It Good Buy,\n\nI would like to request a consignment review.\n\nName: ${fields.get('name')}\nType: ${fields.get('category')}\nPiece(s): ${fields.get('description')}\nBrand/maker: ${fields.get('brand')||'Not known'}\nApproximate age: ${fields.get('age')||'Not known'}\nDimensions: ${fields.get('dimensions')||'To be provided'}\nOriginal purchase price: ${fields.get('originalPrice')||'Not known'}\nCondition: ${fields.get('condition')}\nWear, damage, odors, or other details: ${fields.get('notes')}\n\nI will attach photos of the full piece, labels, details, and any wear before sending. I understand photo review does not guarantee acceptance and furniture must be approved before drop-off.\n\nThank you,\n${fields.get('name')}`;
  const subject = 'Consignment review: ' + String(fields.get('description')).slice(0, 120);
  const mailLink = 'mailto:info@kissitgoodbuy.net?subject=' + encodeURIComponent(subject);
  const fullLink = mailLink + '&body=' + encodeURIComponent(body);
  const needsPaste = fullLink.length > 1800;
  const launch = $('#email-launch');
  const copy = $('#copy-email');
  $('#email-body').value = body;
  launch.href = needsPaste ? mailLink : fullLink;
  launch.textContent = needsPaste ? '2. Open email app & paste ↗' : 'Open email draft ↗';
  copy.textContent = needsPaste ? '1. Copy draft text' : 'Copy text';
  emailReady.insertBefore(needsPaste ? copy : launch, needsPaste ? launch : copy);
  $('#draft-guidance').textContent = needsPaste
    ? 'Copy the draft first, then open your email app and paste it. Attach your photos before sending.'
    : 'Attach your photos in your email app. If the app does not open, copy the draft and email it to the gallery.';
  emailReady.hidden = false;
  refreshPracticeInquiryAction();
  emailReady.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  focusElement(emailReady);
}

if (inquiryForm && emailReady) {
  emailReady.tabIndex = -1;
  emailReady.setAttribute('role', 'region');
  emailReady.setAttribute('aria-labelledby', 'email-ready-title');
  emailReady.querySelector('h3').id = 'email-ready-title';
  inquiryForm.addEventListener('submit', prepareConsignmentDraft);
  const invalidateDraft = () => {
    if (emailReady.hidden) return;
    emailReady.hidden = true;
    $('#email-body').value = '';
    $('#email-launch').removeAttribute('href');
    inquiryForm.querySelector('button[type="submit"]').textContent = 'Update email draft →';
  };
  inquiryForm.addEventListener('input', invalidateDraft);
  inquiryForm.addEventListener('change', invalidateDraft);
}
$('#copy-email')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#email-body').value);toast('Draft copied. Add photos before sending.');}catch{$('#email-body').focus();$('#email-body').select();toast('Select and copy the draft text above.');}});



function syncConditionNote(){const input=$('#item-condition'),note=$('#condition-note');if(input&&note)note.hidden=!input.value.startsWith('Visible damage');}
$('#item-condition')?.addEventListener('change',syncConditionNote);
syncConditionNote();
window.addEventListener('pageshow',syncConditionNote);
document.addEventListener('click',event=>{if(event.target.closest('[data-retry-inventory]'))refreshInventory();});
const refreshInventoryBase=refreshInventory;
refreshInventory=async function refreshInventoryWithPlanner(){await refreshInventoryBase();if(page==='planner.html')window.KIGBPlanner?.refresh();};
if(page==='planner.html'){
  window.KIGBPlannerContext={products:()=>PRODUCTS,shortlistItems,productHref,photo:(image,options)=>Photos.image(image,options),esc,icon,toast,copyText:(value,message)=>copyLink(value,message),inventoryStatus:()=>inventoryStatus(),inBag:handle=>cartLines.some(line=>line.productHandle===handle),addToBag:handle=>addSingleVariantProductToBag(handle)};
  window.KIGBPlanner?.mount(window.KIGBPlannerContext);
  window.dispatchEvent(new CustomEvent('kigb:planner-ready'));
}
refreshInventory();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-new Date(liveTime).getTime()>300000)refreshInventory();});

document.addEventListener('click',event=>{if(event.target.closest('[data-dismiss-checkout-recovery]')){window.KIGBCheckoutRecovery?.clear();renderCart({save:false});toast('The prepared checkout link was cleared.');}if(event.target.closest('[data-exit-studio]')){window.KIGBStudioState.setActive(false);if(!window.KIGBStudioState.getStatus().persisted){toast('Your browser could not save the mode change. Export a backup in Owner Studio before leaving.');return;}location.href='index.html';}});
if(page==='studio.html')window.KIGBStudio?.mount({inventory:baseInventory,productHref,toast});
if(studioActive&&page!=='studio.html'){
  mergeCartCatalog({applyPrices:true});
  if(page==='cart.html')renderCart({save:false});
  if(page==='practice-checkout.html')$('#main').outerHTML=practiceCheckout();
  window.KIGBStudioRuntime.applyTheme(studioState.draft);
  const applyPracticeLabels=()=>{const checkoutButton=$('[data-checkout]');if(checkoutButton)checkoutButton.innerHTML='Practice checkout '+icon('arrow');$$('.newsletter-form small').forEach(el=>el.textContent='Practice signup. Nothing is sent to the business.');};
  applyPracticeLabels();
  document.addEventListener('click',event=>{const link=event.target.closest('a');if(!link)return;const href=link.getAttribute('href')||'';if(/^(?:mailto:|tel:)/i.test(href)||/^https:\/\/kissitgoodbuy\.net\/(?:cart|account|apps|products)/i.test(href)){event.preventDefault();event.stopImmediatePropagation();toast('Practice mode: this would connect to the real store. No request was sent.');}},true);
  $$('.newsletter-form').forEach(form=>form.addEventListener('submit',event=>{event.preventDefault();event.stopImmediatePropagation();try{window.KIGBStudioState.createMessage({kind:'newsletter',title:'Practice newsletter signup',body:'Sample signup: '+new FormData(form).get('contact[email]')});toast('Practice signup recorded in Owner Studio. No subscription was sent.');form.reset();}catch(error){toast(error.message);}},true));
  if (emailReady) {
    const record = document.createElement('button');
    record.type = 'button';
    record.className = 'button red';
    record.dataset.practiceInquiry = '';
    emailReady.append(record);
    refreshPracticeInquiryAction();
    record.addEventListener('click', () => {
      const body = $('#email-body').value;
      if (emailReady.hidden || !body || body === lastPracticeInquiry) return;
      try {
        window.KIGBStudioState.createMessage({ kind: 'consignment', title: 'Practice consignment inquiry', body });
        lastPracticeInquiry = body;
        refreshPracticeInquiryAction();
        toast('Practice inquiry recorded in Owner Studio. No email was sent.');
      } catch (error) { toast(error.message); }
    });
  }
}
if(page==='practice-checkout.html'&&studioActive){
 const displayedPracticeBag=window.KIGBCheckoutRecovery.cartFingerprint(cartLines);
 window.KIGBStudioRuntime.mountPractice({getLines:()=>{
  const current=window.KIGBStudioState.read();if(!current.active)throw new Error('Practice preview ended. Return to Owner Studio to begin another dry run.');
  inventory=window.KIGBStudioRuntime.applyInventory(baseInventory,current.draft);PRODUCTS=presentProducts(inventory.products);mergeCartCatalog({applyPrices:true});
  const summary=window.KIGBCommerce.cartSummary(cartLines);
  if(summary.hasUnavailable||!summary.priceComplete||displayedPracticeBag!==window.KIGBCheckoutRecovery.cartFingerprint(cartLines))throw new Error('Your practice inventory changed. Return to the practice bag to review the latest pieces and prices.');
  return cartLines;
 },clearBag:()=>{cartLines=[];persistCart();},render:markup=>{const main=$('#main');main.innerHTML=markup;const previousScrollBehavior=document.documentElement.style.scrollBehavior;document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,0);document.documentElement.style.scrollBehavior=previousScrollBehavior;main.tabIndex=-1;focusElement(main);},toast});
}

// Until the draft handler is attached, native form submission would put the inquiry in the URL.
const prepareInquiry = $('#consignment-form button[type="submit"]');
if (prepareInquiry) prepareInquiry.disabled = false;

// Enable the public form only after the current tab has installed its submission handlers.
const subscribe = $('.newsletter-form button[type="submit"]');
if (subscribe) subscribe.disabled = false;
