/* v0.49 - user-controlled backup UI. No server, no automatic uploads. */
(() => {
  'use strict';
  const core=window.NocturnDataBackupCore;
  if (!core) return;
  const panel=document.createElement('div');
  panel.className='nocturn-backup-overlay';panel.hidden=true;
  panel.innerHTML=`<section class="nocturn-backup-card" role="dialog" aria-modal="true" aria-labelledby="nocturn-backup-title">
    <header><div><small>NOCTURN · LOCAL DATA</small><h2 id="nocturn-backup-title">내 기록 보관함</h2></div><button type="button" data-backup-close aria-label="닫기">×</button></header>
    <p>이 브라우저의 독서 설정, 진행도, 주석, 문장 서고, Nata 포인트를 JSON 파일로 보관할 수 있습니다. 서버에 전송하지 않습니다.</p>
    <div class="nocturn-backup-actions"><button type="button" data-backup-export>JSON 백업 다운로드</button><label class="nocturn-backup-import">JSON 파일 선택<input type="file" accept=".json,application/json" data-backup-import hidden></label></div>
    <p class="nocturn-backup-status" role="status">다른 브라우저로 옮길 때에는 같은 사이트 주소에서 가져와 주세요.</p>
    <p class="nocturn-backup-warning">복원은 백업에 포함된 키를 덮어씁니다. 현재 기록을 먼저 백업하는 것이 안전합니다. 적용 후 페이지를 새로고침합니다.</p>
    <footer><button type="button" data-backup-close>닫기</button></footer>
  </section>`;
  document.body.appendChild(panel);
  const status=panel.querySelector('.nocturn-backup-status');
  const input=panel.querySelector('[data-backup-import]');
  let lastFocus=null;
  function close(){panel.hidden=true;document.documentElement.classList.remove('nocturn-backup-open');lastFocus?.focus?.();}
  function open(){lastFocus=document.activeElement;panel.hidden=false;document.documentElement.classList.add('nocturn-backup-open');status.textContent='백업 파일은 이 기기에만 저장됩니다.';panel.querySelector('[data-backup-export]').focus();}
  document.addEventListener('click',e=>{const button=e.target.closest('[data-nocturn-backup-open]');if(button){e.preventDefault();open();}});
  panel.querySelectorAll('[data-backup-close]').forEach(b=>b.addEventListener('click',close));
  panel.addEventListener('click',e=>{if(e.target===panel)close();});
  document.addEventListener('keydown',e=>{if(!panel.hidden && e.key==='Escape'){e.stopPropagation();close();}});
  function download(bundle) {
    const data=JSON.stringify(bundle,null,2);
    const blob=new Blob([data],{type:'application/json;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download=`nocturn-backup-${new Date().toISOString().slice(0,10)}.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
  }
  panel.querySelector('[data-backup-export]').addEventListener('click',()=>{
    try{const bundle=core.makeBundle(localStorage);download(bundle);status.textContent=`${Object.keys(bundle.records).length}개 저장 항목을 백업했습니다.`;}
    catch(err){status.textContent=`백업에 실패했습니다: ${err.message}`;}
  });
  input.addEventListener('change',async()=>{
    const file=input.files?.[0];input.value='';if(!file)return;
    try {
      if(file.size>core.MAX_BYTES*1.5)throw Error('파일이 너무 큽니다.');
      const records=core.parseBundle(JSON.parse(await file.text()));
      const info=core.analyze(localStorage,records);
      if(!info.total)throw Error('복원할 항목이 없습니다.');
      const message=`${info.total}개 항목 중 ${info.changes}개 변경, 기존 ${info.overwrite}개 항목 덮어쓰기.\n\n현재 데이터를 먼저 백업했습니까?\n복원하시겠습니까?`;
      if(!window.confirm(message)){status.textContent='가져오기를 취소했습니다.';return;}
      core.restore(localStorage,records);
      status.textContent=`${info.total}개 항목 복원 완료. 새로고침합니다.`;
      window.location.reload();
    }catch(err){status.textContent=`가져오기에 실패했습니다: ${err.message}`;}
  });
})();
