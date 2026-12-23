/* URL-only design comparison. The ordinary storefront does not opt in. */
(() => {
  'use strict';
  if (new URLSearchParams(location.search).get('style') !== 'elegant') return;

  const root = document.documentElement;
  const site = new URL('.', document.baseURI);
  const entryPages = /^(?:index|collection|story|consign|visit|shortlist|product|cart|planner)(?:\.html)?\/?$/;
  let stopped = false;
  let observer;
  let queued = false;
  let comparison;
  const changedLinks = new Map();
  const addedFields = new Set();

  function storefrontUrl(value) {
    let url;
    try { url = new URL(value, document.baseURI); } catch { return null; }
    if (url.origin !== site.origin || !url.pathname.startsWith(site.pathname)) return null;
    const route = url.pathname.slice(site.pathname.length);
    return !route || entryPages.test(route) || /^products\/[a-z0-9][a-z0-9-]*\/(?:index\.html)?$/.test(route)
      ? url : null;
  }

  if (!storefrontUrl(location.href)) return;
  root.dataset.style = 'elegant';

  const active = () => !stopped && root.dataset.style === 'elegant' && !root.classList.contains('studio-preview');
  function url(value) {
    if (!active() || !value || String(value).startsWith('#')) return value;
    const destination = storefrontUrl(value);
    if (!destination || (destination.searchParams.has('style') && destination.searchParams.get('style') !== 'elegant')) return value;
    destination.searchParams.set('style', 'elegant');
    return destination.href;
  }

  function decorateLink(link) {
    if (!active() || link.hasAttribute('download') || link.hasAttribute('data-style-exit')) return;
    const before = link.getAttribute('href');
    const after = url(before);
    if (before && before !== after) {
      changedLinks.set(link, { before, after });
      link.setAttribute('href', after);
    }
  }

  function decorateForm(form) {
    // Native search submits replace the action query; carry the style as a field.
    // Forms handled by the application (bag, filters, consignment, Studio) stay intact.
    if (!active() || form.method.toLowerCase() !== 'get' || !form.hasAttribute('action')) return;
    const destination = storefrontUrl(form.getAttribute('action'));
    if (!destination || destination.pathname !== new URL('collection.html', site).pathname || form.querySelector('[name="style"]')) return;
    const field = document.createElement('input');
    field.type = 'hidden';
    field.name = 'style';
    field.value = 'elegant';
    field.dataset.styleField = '';
    form.append(field);
    addedFields.add(field);
  }

  function refresh() {
    queued = false;
    if (!active()) return;
    document.querySelectorAll('a[href]').forEach(decorateLink);
    document.querySelectorAll('form[action]').forEach(decorateForm);
    if (!comparison?.isConnected) {
      const app = document.getElementById('app');
      if (!app) return;
      comparison = document.createElement('aside');
      comparison.className = 'style-preview-bar';
      comparison.setAttribute('aria-label', 'Design comparison');
      const label = document.createElement('span');
      label.textContent = 'Elegant gallery preview';
      const link = document.createElement('a');
      link.dataset.styleExit = '';
      link.textContent = 'View current style';
      comparison.append(label, link);
      app.before(comparison);
    }
    const original = new URL(location.href);
    original.searchParams.delete('style');
    const link = comparison.querySelector('a');
    if (link.href !== original.href) link.href = original.href;
    // Do not retain references to cards removed by live inventory rendering.
    for (const link of changedLinks.keys()) if (!link.isConnected) changedLinks.delete(link);
    for (const field of addedFields) if (!field.isConnected) addedFields.delete(field);
  }

  function scheduleRefresh() {
    if (queued || !active()) return;
    queued = true;
    queueMicrotask(refresh);
  }

  function disable() {
    stopped = true;
    observer?.disconnect();
    delete root.dataset.style;
    comparison?.remove();
    for (const [link, change] of changedLinks) {
      if (link.getAttribute('href') === change.after) link.setAttribute('href', change.before);
    }
    for (const field of addedFields) field.remove();
    changedLinks.clear();
    addedFields.clear();
  }

  // Direct application navigations use this helper; DOM links use the observer.
  window.KIGBStyle = Object.freeze({ url, disable });

  function mount() {
    if (root.classList.contains('studio-preview')) { disable(); return; }
    if (!active()) return;
    refresh();
    observer = new MutationObserver(scheduleRefresh);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['href', 'action'] });
    document.addEventListener('click', event => {
      const link = event.target.closest?.('a[href]');
      if (link) decorateLink(link);
    }, true);
    document.addEventListener('submit', event => {
      if (event.target instanceof HTMLFormElement) decorateForm(event.target);
    }, true);
    // Browser-restored pages keep their own URL mode and comparison destination.
    window.addEventListener('pageshow', () => {
      if (new URLSearchParams(location.search).get('style') !== 'elegant') disable();
      else refresh();
    });
    window.addEventListener('popstate', () => {
      if (new URLSearchParams(location.search).get('style') !== 'elegant') disable();
      else refresh();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
