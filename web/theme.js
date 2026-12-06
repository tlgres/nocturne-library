(() => {
  'use strict';
  const KEY = 'nocturne:theme:v1';
  const ALLOWED = new Set(['nocturn','ivory','slate']);
  function normalise(value){ return ALLOWED.has(value) ? value : 'nocturn'; }
  function apply(value){
    const theme = normalise(value);
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme === 'ivory' ? 'light' : 'dark';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'ivory' ? '#d9cdb4' : theme === 'slate' ? '#151b20' : '#07070b');
    return theme;
  }
  function get(){
    try { return normalise(localStorage.getItem(KEY) || 'nocturn'); }
    catch (_) { return 'nocturn'; }
  }
  function set(value){
    const theme = apply(value);
    try { localStorage.setItem(KEY, theme); } catch (_) {}
    window.dispatchEvent(new CustomEvent('nocturne-theme-change', { detail:{theme} }));
    return theme;
  }
  apply(get());
  globalThis.NocturneTheme = { KEY, get, set, apply };
})();
