/* Nocturn Observatory: dependency-free public metadata model. */
(() => {
  'use strict';
  function visibleCharacters(source) {
    let text = String(source || '').replace(/\r\n?/g, '\n');
    // Remove literal code fences, control tokens, and non-visible image addresses.
    text = text.replace(/^[ \t]*```[^\n]*\n[\s\S]*?^[ \t]*```[^\n]*$/gm, ' ')
      .replace(/^[ \t]*\[\[[A-Z][A-Z0-9_-]*(?:[^\n]*)\]\][ \t]*$/gm, ' ')
      .replace(/!\[[^\]]*\]\([^\n)]*\)/g, ' ')
      .replace(/\[([^\]]+)\]\([^\n)]*\)/g, '$1')
      .replace(/^[ \t]*\|?[ \t]*:?-{3,}:?(?:[ \t]*\|[ \t]*:?-{3,}:?)*[ \t]*\|?[ \t]*$/gm, '')
      .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
      .replace(/\{\{([^|}]+)(?:\|[^}]+)?\}\}/g, '$1')
      .replace(/\*\*|__|~~|`/g, '')
      .replace(/^\s*(?:ED|MUTE)\|[^|\n]*\|/gm, '')
      .replace(/&(?:nbsp|#x20|#32);/gi, ' ');
    return Array.from(text.replace(/\s|[|>*_~#]/g, '')).length;
  }
  function publicSeries(meta) { return !!meta && meta.publish !== 'draft'; }
  function publicLectures(meta) { return (Array.isArray(meta?.lectures) ? meta.lectures : []).filter(x => x && x.publish !== 'draft'); }
  function snapshot({items = [], categories = [], previous = null, today = new Date().toISOString().slice(0, 10)}) {
    let books = 0, lectures = 0, characters = 0;
    const grouped = new Map();
    const recent = [];
    const bySlug = new Map(categories.map(c => [c.slug, c.ko || c.slug]));
    for (const item of items) {
      const meta = item.meta;
      if (!publicSeries(meta)) continue;
      books += 1;
      const key = meta.kind === 'diary' || meta.kind === 'journal' ? meta.kind : (meta.category || 'other');
      const group = grouped.get(key) || {slug:key, name:bySlug.get(key) || ({diary:'유성 기록',journal:'궤도 문헌실'}[key] || key), books:0, lectures:0};
      group.books += 1;
      const visible = publicLectures(meta);
      group.lectures += visible.length;
      grouped.set(key, group);
      lectures += visible.length;
      for (const lec of visible) {
        const textCount = Number(item.charCounts?.[lec.file]);
        if (Number.isFinite(textCount) && textCount >= 0) characters += textCount;
      }
      const updated = String(meta.updatedAt || meta.publishedAt || meta.createdAt || '');
      recent.push({id:String(meta.id || ''),title:String(meta.title || meta.id || ''),category:key,updated,lectures:visible.length});
    }
    recent.sort((a,b) => b.updated.localeCompare(a.updated) || a.title.localeCompare(b.title));
    const summary = {books, lectures, characters};
    const history = Array.isArray(previous?.history) ? previous.history.filter(x => x && /^\d{4}-\d\d-\d\d$/.test(x.date)).slice(-29) : [];
    const now = {date:today, ...summary};
    const last = history[history.length - 1];
    if (!last || last.date !== today) {
      if (!last || ['books','lectures','characters'].some(k => last[k] !== summary[k])) history.push(now);
    } else {
      history[history.length - 1] = now;
    }
    return {
      schemaVersion:1, generatedAt:new Date().toISOString(), ...summary,
      categories:[...grouped.values()].sort((a,b)=>b.books-a.books || b.lectures-a.lectures || a.name.localeCompare(b.name)),
      recent:recent.slice(0,8),
      history:history.slice(-30)
    };
  }
  const exported = {visibleCharacters, publicSeries, publicLectures, snapshot};
  globalThis.NocturnObservatoryCore = exported;
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
})();
