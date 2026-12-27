// Preview 1.2.0. Refresh starts with a blank preview and a random seed.
let previewRevision=0, firstSnapshot=true, lastRequest=0;
const blank=$('emptyPreview'),lastButton=$('loadLast'),emptyHint=$('emptyHint');
const initialHint=emptyHint.textContent;
function showPreview(show){
 blank.hidden=show;
 $('stage').hidden=!show;
}
function previewState(files,oldFiles){
 const latest=files[0];
 const fresh=!!latest&&!firstSnapshot&&!oldFiles.includes(latest);
 firstSnapshot=false;
 lastButton.disabled=!latest;
 emptyHint.textContent=latest?initialHint:'还没有生成记录';
 if(selected&&!files.includes(selected)){
  previewRevision++;
  selected='';
  if(gallery.open)gallery.close();
 }
 if(fresh&&!gallery.open&&(!selected||(!manualSelection&&selected===last))){
  view(latest,false);
 }
 last=latest||'';
 if(!selected){
  $('preview').removeAttribute('src');
  $('caption').textContent=$('time').textContent='';
  for(const id of ['stage','folder','restore','copyPrompt'])$(id).disabled=true;
  showPreview(false);
 }else{
  if(gallery.open)updateIndex();
  $('time').textContent=timeText(selected);
 }
}
lastButton.onclick=async()=>{
 const name=filesNow[0],revision=previewRevision,requestId=++lastRequest;
 if(!name)return;
 const draft=pos.value,negative=typeof neg==='undefined'?null:neg.value;
 lastButton.disabled=true;emptyHint.textContent='正在载入图片和提示词…';
 try{
  const meta=await request('/meta?name='+encodeURIComponent(name));
  if(requestId!==lastRequest||revision!==previewRevision||!filesNow.includes(name))return;
  if(pos.value!==draft||(negative!==null&&neg.value!==negative)){
   emptyHint.textContent='提示词已编辑，已保留当前草稿';return;
  }
  if(typeof meta.positive!=='string')throw Error('图片缺少提示词');
  view(name,false);
  if(pos.value!==meta.positive){groups=[];old=pos.value=meta.positive}
  if(negative!==null)neg.value=meta.negative??'';
  $('seed').value='';draw();
  message('已加载上次的图片与提示词 · 种子留空');
 }catch(e){
  if(requestId===lastRequest&&revision===previewRevision)emptyHint.textContent='载入失败 · '+e.message;
 }finally{if(requestId===lastRequest)lastButton.disabled=!filesNow.length}
};
$('openOutput').onclick=async()=>{
 // Older running servers can locate an existing image until restarted.
 try{await request('/folder',{folderOnly:true,name:filesNow[0]||''})}
 catch(e){emptyHint.textContent=filesNow.length?e.message:'目录为空时，请重启画室服务后再打开'}
};
function outsidePhoto(x,y){
 const box=large.getBoundingClientRect();
 return large.complete&&large.naturalWidth>0&&(x<box.left||x>box.right||y<box.top||y>box.bottom);
}
