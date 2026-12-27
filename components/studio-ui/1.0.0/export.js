// Studio UI 1.0.0 — export original PNG bytes, independent of the form draft.
;(()=>{
 // Keep save feedback local to the current preview or viewer.
 const saves=[...document.querySelectorAll('[data-save-png]')];
 const options=[...document.querySelectorAll('[data-save-options]')];
 const dialog=$('saveOptions');
 let directory=null,pending=false;
 const pref=(value)=>new Promise((resolve,reject)=>{
  const req=indexedDB.open('studio-png-export',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('prefs');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('prefs',value===undefined?'readonly':'readwrite');
   const store=tx.objectStore('prefs');
   const op=value===undefined?store.get('folder'):store.put(value,'folder');
   tx.oncomplete=()=>{db.close();resolve(op.result)};
   tx.onabort=()=>{db.close();reject(tx.error)};
  };
 });
 const where=()=>directory?directory.name:'浏览器下载目录';
 function update(){
  $('saveDestination').textContent=where();
  for(const b of saves){
   b.title='保存原始 PNG 至 '+where();
   b.disabled=pending||!selected;
  }
  for(const b of options)b.disabled=pending;
 }
 function notify(text){
  for(const el of document.querySelectorAll('[data-save-status]'))
   el.textContent=Boolean(el.closest('#gallery'))===gallery.open?text:'';

 }
 function stem(positive,stamp){
  const date=new Date(stamp||Date.now());
  const time=[date.getFullYear(),date.getMonth()+1,date.getDate(),date.getHours(),date.getMinutes(),date.getSeconds()]
   .map(n=>String(n).padStart(2,'0')).join('').replace(/^(.{8})/,'$1-');
  const tags=String(positive||'').split(/[,，、;\n；]+/u)
   .map(t=>t.replace(/[<>:"/\\|?*\x00-\x1f\u202a-\u202e\u2066-\u2069]/gu,' ').trim()
    .replace(/\s+/gu,'_').replace(/^[. _]+|[. _]+$/gu,'')).filter(Boolean).slice(0,10);
  const name=tags.join('-')||'image';
  let short='';
  for(const c of name){
   if(short.length+c.length>138||new TextEncoder().encode(short+c).length>212)break;
   short+=c;
  }
  return short.replace(/[. _-]+$/u,'')+'_'+time;
 }
 async function writeUnique(dir,base,blob){
  for(let i=0;i<1000;i++){
   const name=base+(i?' ('+i+')':'')+'.png';
   try{await dir.getFileHandle(name);continue}
   catch(e){if(e.name!=='NotFoundError')throw e}
   const file=await dir.getFileHandle(name,{create:true});
   const out=await file.createWritable();
   try{await out.write(blob);await out.close()}
   catch(e){await out.abort().catch(()=>{});throw e}
   return name;
  }
  throw Error('同名文件过多，请切换目录');
 }
 function download(blob,name){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=name;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 }
 const ready=window.showDirectoryPicker?pref().then(d=>{directory=d||null}).catch(()=>{}):Promise.resolve();
 ready.then(update);
 $('chooseDirectory').hidden=!window.showDirectoryPicker;
 for(const b of options)b.onclick=async()=>{
  await ready;update();$('saveError').textContent='';dialog.showModal();
 };
 async function changeFolder(next){
  directory=next;update();
  try{await pref(next)}catch{notify('仅本次使用该保存位置')}
  dialog.close();
 }
 $('chooseDirectory').onclick=async()=>{
  try{await changeFolder(await window.showDirectoryPicker({id:'studio-images',mode:'readwrite',startIn:'pictures'}))}
  catch(e){if(e.name!=='AbortError')$('saveError').textContent='无法选择此目录，请重试或使用下载目录'}
 };
 $('useDownloads').onclick=()=>changeFolder(null);
 $('closeSaveOptions').onclick=()=>dialog.close();
 async function saveOriginal(){
  if(pending||!selected)return;
  const name=selected,query='?name='+encodeURIComponent(name);
  const stamp=timing[name]?.end||timing[name]?.stamp||Date.now();
  pending=true;update();notify('正在保存 '+name);
  try{
   await ready;
   const dir=directory;
   if(dir&&await dir.requestPermission({mode:'readwrite'})!=='granted')
    throw Error('没有写入权限，请重新选择文件夹');
   const [response,meta]=await Promise.all([fetch('/image'+query),request('/meta'+query).catch(()=>null)]);
   if(!response.ok)throw Error('原图不可用');
   const blob=await response.blob();
   if(new Uint8Array(await blob.slice(0,8).arrayBuffer()).join()!=='137,80,78,71,13,10,26,10')
    throw Error('文件不是 PNG');
   const base=stem(meta?.positive||name.replace(/\.png$/i,''),stamp);
   if(dir){
    const action=()=>writeUnique(dir,base,blob);
    const file=navigator.locks?await navigator.locks.request('studio-export-'+base,action):await action();
    notify('已保存至 '+dir.name+' / '+file);
   }else{
    download(blob,base+'.png');notify('已请求下载 · '+base+'.png');
   }
  }catch(e){notify('保存失败 · '+e.message)}
  finally{pending=false;update()}
 }
 for(const b of saves)b.onclick=saveOriginal;
 new MutationObserver(()=>{if(!pending)notify('')}).observe($('caption'),{childList:true});
 gallery.addEventListener('close',()=>{if(!pending)notify('')});
 new MutationObserver(update).observe($('stage'),{attributes:true,attributeFilter:['disabled']});
})();
