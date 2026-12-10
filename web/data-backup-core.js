/* Nocturn v0.49 - portable local-only user data bundle. Pure helpers exposed for regression tests. */
((root) => {
  'use strict';
  const PREFIXES = ['nocturn:', 'nocturne:', 'deconstructed:'];
  const MAX_KEYS = 2500;
  const MAX_BYTES = 6 * 1024 * 1024;
  const FORMAT = 'nocturn-user-data';
  const VERSION = 1;
  const allowedKey = key => typeof key === 'string' && key.length < 500 && PREFIXES.some(p => key.startsWith(p)) && !/[\x00-\x1f]/.test(key);
  const byteLength = s => new TextEncoder().encode(s).length;
  function collect(storage) {
    const records = Object.create(null);
    for (let i=0;i<storage.length;i++) {
      const key=storage.key(i);
      if (!allowedKey(key)) continue;
      const value=storage.getItem(key);
      if (typeof value==='string') records[key]=value;
    }
    return records;
  }
  function makeBundle(storage, now=new Date().toISOString()) {
    const records=collect(storage);
    return {format:FORMAT, version:VERSION, exportedAt:now, origin:typeof location==='object'?location.origin:null, records};
  }
  function parseBundle(data) {
    if (!data || Array.isArray(data) || typeof data !== 'object' || data.format!==FORMAT || data.version!==VERSION || !data.records || Array.isArray(data.records) || typeof data.records!=='object') throw new Error('Nocturn 사용자 데이터 백업(v1) 형식이 아닙니다.');
    const keys=Object.keys(data.records);
    if (keys.length > MAX_KEYS) throw new Error('백업에 저장 항목이 너무 많습니다.');
    const values=Object.create(null);
    for (const key of keys) {
      if (!allowedKey(key) || typeof data.records[key] !== 'string') throw new Error('허용되지 않은 저장 항목이 포함되어 있습니다.');
      values[key]=data.records[key];
    }
    if(byteLength(JSON.stringify(values)) > MAX_BYTES) throw new Error('백업 파일의 데이터가 너무 큽니다.');
    return values;
  }
  function analyze(storage, records) {
    const keys=Object.keys(records);
    return {total:keys.length, changes:keys.filter(k=>storage.getItem(k)!==records[k]).length, overwrite:keys.filter(k=>storage.getItem(k)!==null && storage.getItem(k)!==records[k]).length};
  }
  // Set only the saved keys; never clear unrelated storage (or legacy keys).
  // Roll back touched keys if storage is full or a write fails.
  function restore(storage, records) {
    const keys=Object.keys(records), old=new Map();
    try {
      for (const key of keys) {old.set(key,storage.getItem(key));storage.setItem(key,records[key]);}
    } catch(err) {
      for (const [key,val] of old) {
        try {if(val===null)storage.removeItem(key);else storage.setItem(key,val);}catch(_){/* best effort */}
      }
      throw err;
    }
    return keys.length;
  }
  root.NocturnDataBackupCore = Object.freeze({allowedKey,collect,makeBundle,parseBundle,analyze,restore,MAX_BYTES});
})(typeof window === 'undefined' ? globalThis : window);
