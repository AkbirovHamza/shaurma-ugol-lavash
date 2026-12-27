/* Apply a saved palette before the first painted frame. No system or network dependency. */
(() => {
  'use strict';
  const key = 'harf.theme.v1';
  const root = document.documentElement;
  const sync = value => {
    const theme = value === 'dark' ? 'dark' : 'light';
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#101113' : '#f8f8f7');
    for (const radio of document.querySelectorAll('input[name="harf-theme"]')) radio.checked = radio.value === theme;
  };
  let saved; try { saved = localStorage.getItem(key); } catch (_) {}
  sync(saved);
  document.addEventListener('DOMContentLoaded', () => {
    sync(root.dataset.theme);
    for (const radio of document.querySelectorAll('input[name="harf-theme"]')) radio.addEventListener('change', () => {
      if (!radio.checked) return;
      sync(radio.value);
      try { localStorage.setItem(key, radio.value); } catch (_) {}
    });
  });
  window.addEventListener('storage', e => { if (e.key === key || e.key === null) sync(e.newValue); });
})();
