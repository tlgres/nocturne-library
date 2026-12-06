(() => {
  'use strict';
  const KEY = 'nocturn:sentence-archive:v1';
  const MAX_ITEMS = 20;
  const MAX_TEAM = 3;

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw.filter(Boolean).slice(0, MAX_ITEMS).map(item => ({...item, battle: !!item.battle}));
    } catch { return []; }
  }

  function save(items) {
    const clean = Array.isArray(items) ? items.slice(0, MAX_ITEMS) : [];
    localStorage.setItem(KEY, JSON.stringify(clean));
    window.dispatchEvent(new CustomEvent('nocturn:sentence-archive-change', {detail: clean}));
    return clean;
  }

  function uid() {
    return `sent-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
  }

  function add(item) {
    const items = load();
    if (items.length >= MAX_ITEMS) return {ok:false, reason:'full', items};
    const next = {
      id: item.id || uid(),
      text: String(item.text || '').trim(),
      category: item.category || 'culture',
      essence: item.essence || 'logic',
      source: item.source || {},
      collectedAt: item.collectedAt || new Date().toISOString(),
      battle: false
    };
    if (!next.text) return {ok:false, reason:'empty', items};
    items.unshift(next);
    save(items);
    return {ok:true, item:next, items};
  }

  function remove(id) {
    return save(load().filter(x => x.id !== id));
  }

  function update(id, patch) {
    return save(load().map(x => x.id === id ? {...x, ...patch} : x));
  }

  function setBattle(id, enabled) {
    const items = load();
    const current = items.find(x => x.id === id);
    if (!current) return {ok:false, reason:'missing', items};
    if (enabled && !current.battle && items.filter(x => x.battle).length >= MAX_TEAM) {
      return {ok:false, reason:'team-full', items};
    }
    const next = items.map(x => x.id === id ? {...x, battle:!!enabled} : x);
    save(next);
    return {ok:true, items:next};
  }

  function team() { return load().filter(x => x.battle).slice(0, MAX_TEAM); }

  window.NocturnSentenceArchive = {KEY, MAX_ITEMS, MAX_TEAM, load, save, add, remove, update, setBattle, team};
})();
