/* Question Room: independent question normalization and selection. */
(function(root){'use strict';
const text=v=>typeof v==='string'?v.trim():'';
function normalize(input){
 if(!input||typeof input!=='object')throw Error('JSON 형식 오류');
 const result=[],errors=[]; const ids=new Set();
 function add(q,id,department,kind,source,context=''){
  const question=[context,text(q?.question)].filter(Boolean).join('\n\n');
  const options=q?.options; const answer=q?.answer;
  if(!text(q?.question)||!Array.isArray(options)||options.length<2||options.length>9||options.some(o=>!text(o))||!Number.isInteger(answer)||answer<1||answer>options.length){errors.push(id+' : 문항·선지·정답 형식 오류');return;}
  if(ids.has(id)){errors.push(id+' : 중복 ID');return;}ids.add(id);
  result.push({id,department:text(department)||'기타',kind:text(kind)||'general',question,options:options.map(text),answer,explanation:text(q.explanation),source:{question:text(source?.question),explanation:text(source?.explanation),problemId:text(source?.problemId)},favorite:Boolean(q.favorite)});
 }
 if(Array.isArray(input.quizSets)){
  input.quizSets.forEach((s,i)=>{const base=text(s?.id)||'set-'+i;const c=s?.content||{};const dep=c.department||s?.department;const src=s?.source;
   if(Array.isArray(c.questions))c.questions.forEach((q,k)=>add(q,base+':q:'+k,dep,q?.kind,src));
   else if(Array.isArray(c.stages)){let ctx=text(c.initialPresentation);c.stages.forEach((q,k)=>{ctx=[ctx,text(q?.clinicalUpdate)].filter(Boolean).join('\n\n');add(q,base+':s:'+k,dep,'progressive',src,ctx);});}
   else errors.push(base+' : 지원하지 않는 세트');
  });
 }else if(input.format==='nocturn-question-bank'&&input.version===1&&Array.isArray(input.questions)){
  input.questions.forEach((q,i)=>add(q,text(q?.id)||'q-'+i,q?.department,q?.kind,q?.source));
 }else throw Error('지원 형식: Bella Mate quizSets 또는 Nocturn 문제은행 JSON');
 return {questions:result,errors};
}
function select(questions,{department='',kind='',filter='all',order='random',limit=20}={},history={},random=Math.random){
 const out=questions.filter(q=>(!department||q.department===department)&&(!kind||q.kind===kind)&&(filter==='all'||filter==='wrong'&&history[q.id]?.lastCorrect===false||filter==='favorite'&&(history[q.id]?.favorite??q.favorite)||filter==='new'&&!history[q.id]?.attempts));
 if(order==='random')for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
 return out.slice(0,limit===0?out.length:limit).map(q=>q.id);
}
const api={normalize,select};if(typeof module==='object'&&module.exports)module.exports=api;else root.NocturnQuestionCore=api;
})(globalThis);
