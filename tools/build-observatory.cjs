// Optional Node CLI for public statistics when not using Wizard.
// Usage from repository root: node tools/build-observatory.cjs
'use strict';
const fs=require('fs');
const path=require('path');
const model=require('../web/observatory-core.js');
const web=path.resolve(__dirname,'../web');
const json=p=>JSON.parse(fs.readFileSync(path.join(web,p),'utf8'));
const library=json('library.json');
const categories=json('categories.json').categories||[];
let prev=null;try { prev=json('observatory-data.json'); } catch (_){}
const items=[];
for(const entry of library.series||[]){
  let meta;
  try{meta=json(entry.meta);}catch(e){console.warn('Missing meta:',entry.meta);continue;}
  if(!model.publicSeries(meta)) continue;
  const charCounts={};
  for(const lecture of model.publicLectures(meta)){
    if (!/^[^/\\]+\.md$/i.test(lecture.file||'')) continue;
    try {charCounts[lecture.file]=model.visibleCharacters(fs.readFileSync(path.join(web,entry.path,lecture.file),'utf8'));}
    catch(e){console.warn('Missing lecture:',entry.path,lecture.file);}
  }
  items.push({meta,charCounts});
}
const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});
const result=model.snapshot({items,categories,previous:prev,today});
fs.writeFileSync(path.join(web,'observatory-data.json'),JSON.stringify(result,null,2)+'\n');
console.log(`Observatory updated: ${result.books} books / ${result.lectures} lectures / ${result.characters} characters`);
