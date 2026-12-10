'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const web=path.join(__dirname,'..','web');
const read=(file)=>fs.readFileSync(path.join(web,file),'utf8');
function storage(initial={}){
  const map=new Map(Object.entries(initial));
  return {get length(){return map.size;}, key:i=>[...map.keys()][i]??null, getItem:k=>map.has(k)?map.get(k):null, setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k),snapshot:()=>Object.fromEntries(map)};
}
function testBackup(){
  const context={TextEncoder,location:{origin:'https://example.test'}};context.window=context;
  vm.runInNewContext(read('data-backup-core.js'),context);
  const core=context.NocturnDataBackupCore;
  const original=storage({'nocturne:webprefs:v1':'{"theme":"ivory"}','nocturn:reader-annotations:v1':'[{"note":"안녕"}]','nocturn:nata-rewards:v1':'{"balance":3}','deconstructed:lastlecture:v1:a':'02','other:app':'private'});
  const bundle=core.makeBundle(original);
  assert.equal(Object.keys(bundle.records).length,4);
  assert.equal(bundle.records['other:app'],undefined);
  const parsed=core.parseBundle(JSON.parse(JSON.stringify(bundle)));
  assert.equal(Object.keys(parsed).length,4);
  const target=storage({'other:app':'keep','nocturn:nata-rewards:v1':'older'});
  assert.equal(core.analyze(target,parsed).overwrite,1);
  assert.equal(core.restore(target,parsed),4);
  assert.equal(target.getItem('other:app'),'keep');
  assert.equal(target.getItem('nocturn:nata-rewards:v1'),'{"balance":3}');
  assert.throws(()=>core.parseBundle({...bundle,records:{'evil:key':'a'}}),/허용되지/);
  assert.throws(()=>core.parseBundle({...bundle,version:500}),/형식/);
  assert.throws(()=>core.parseBundle({...bundle,records:{'nocturn:bad':2}}),/허용되지/);
  // If quota throws halfway, touched keys are rolled back.
  const broken=storage({'nocturne:webprefs:v1':'old'});const rawSet=broken.setItem;
  broken.setItem=(key,value)=>{if(key==='nocturn:reader-annotations:v1')throw Error('Quota');rawSet(key,value);};
  assert.throws(()=>core.restore(broken,parsed),/Quota/);
  assert.equal(broken.getItem('nocturne:webprefs:v1'),'old');
  console.log('PASS backup: coverage, validation, non-destructive restore, rollback');
}
function testReaderLinks(){
  const study=read('study.html'),front=read('index.html');
  for(const src of ['data-backup-core.js','data-backup.js','nata-clock.js','app.js','sentence-capture.js','reader-annotations.js'])assert.ok(study.includes(`src="${src}?`),`reader link ${src}`);
  assert.ok(study.includes('data-nocturn-backup-open'));
  assert.ok(front.includes('data-nocturn-backup-open'));
  for(const src of ['data-backup-core.js','data-backup.js'])assert.ok(front.includes(`src="${src}?`));
  assert.ok(study.indexOf('data-backup-core.js')<study.indexOf('data-backup.js'));
  for(const f of ['nata-clock.css','nata-clock.js','data-backup-core.js','data-backup.js','data-backup.css','reader-annotations.js','sentence-archive.js','app.js'])assert.ok(fs.existsSync(path.join(web,f)));
  assert.ok(read('nata-clock.css').includes('conic-gradient'));
  assert.ok(study.includes('nata-clock-running-portrait'));
  assert.ok(read('nata-clock.js').includes("state.phase==='running'"));
  assert.ok(read('app.js').includes('function quizHtml('));
  assert.ok(read('app.js').includes('data-cloze-key'));
  assert.ok(read('app.js').includes("block.type === 'cast'"));
  assert.ok(read('reader-annotations.js').includes('function validAnnotation'));
  assert.ok(read('sentence-archive.js').includes('nocturn:sentence-archive:v1'));
  console.log('PASS reader: core feature wiring and Nata icon/ring resources');
}
function testTimer(){
  const store=storage();
  const elements=new Map();
  function el(id){if(!elements.has(id))elements.set(id,{id,hidden:id==='nata-clock-panel',style:{setProperty(){}},classList:{toggle(k,on){this[k]=on;},add(k){this[k]=true},remove(k){this[k]=false}},setAttribute(){},addEventListener(ev,fn){this[ev]=fn;},contains(){return false;},focus(){},textContent:'',disabled:false,dataset:{}});return elements.get(id);}
  const document={body:{classList:{contains:s=>s==='study-page'}},getElementById:el,querySelectorAll(){return[]},addEventListener(){},hidden:false};
  const fakeDate=class extends Date {static now(){return fakeDate.time;} };fakeDate.time=100000;
  const sandbox={document,localStorage:store,Date:fakeDate,Math,JSON,Number,String,Array,Object,globalThis:null,navigator:{},setInterval:(fn)=>{sandbox.tick=fn;},window:{addEventListener(){}},console};sandbox.globalThis=sandbox;
  vm.runInNewContext(read('nata-clock.js'),sandbox);
  assert.equal(el('nata-clock-toggle').classList['nata-is-running'],false);
  el('nata-clock-start').click();
  assert.equal(el('nata-clock-toggle').classList['nata-is-running'],true);
  fakeDate.time+=2*60000;
  el('nata-clock-pause').click();
  assert.equal(el('nata-clock-toggle').classList['nata-is-running'],false);
  const paused=JSON.parse(store.getItem('nocturn:nata-clock:v1'));
  assert.equal(paused.phase,'paused');
  el('nata-clock-start').click();
  assert.equal(el('nata-clock-toggle').classList['nata-is-running'],true);
  el('nata-clock-reset').click();
  assert.equal(el('nata-clock-toggle').classList['nata-is-running'],false);
  assert.equal(store.getItem('nocturn:nata-rewards:v1'),null);
  console.log('PASS clock: idle / active / paused / reset button state, no false rewards');
}
testBackup();testReaderLinks();testTimer();
console.log('All v0.49 regression checks passed.');
