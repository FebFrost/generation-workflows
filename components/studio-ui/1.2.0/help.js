// One help panel at a time. Keep its text available to assistive technology.
;(()=>{
 let active=null,pinned=false,hideTimer;
 const closeInfo=()=>{
  clearTimeout(hideTimer);
  if(!active)return;
  active.button.setAttribute('aria-expanded','false');
  active.tip.hidden=true;
  active=null;pinned=false;
 };
 const defer=()=>{if(!pinned)hideTimer=setTimeout(closeInfo,180)};
 function position(){
  if(!active)return;
  const {button,tip}=active,r=button.getBoundingClientRect();
  const w=tip.offsetWidth,h=tip.offsetHeight,gap=6;
  const x=Math.max(8,Math.min(r.left,innerWidth-w-8));
  const y=r.bottom+gap+h<=innerHeight-8?r.bottom+gap:r.top-h-gap;
  tip.style.left=x+'px';tip.style.top=Math.max(8,y)+'px';
 }
 function help(target,key,label,text){
  if(!target)return;
  const button=document.createElement('button'),tip=document.createElement('span');
  button.type='button';button.className='uiInfo';button.dataset.info=key;
  button.setAttribute('aria-label',label+'说明');
  button.innerHTML='<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="8"/><path stroke-linecap="round" d="M10 9v5M10 6v.3"/></svg>';
  tip.id='info-'+key;tip.className='uiHelp';tip.hidden=true;
  tip.setAttribute('role','tooltip');tip.textContent=text;
  button.setAttribute('aria-describedby',tip.id);button.setAttribute('aria-expanded','false');
  target.append(button);(target.closest('dialog')||document.body).append(tip);
  const show=()=>{
   clearTimeout(hideTimer);
   if(active?.button===button)return;
   closeInfo();active={button,tip};button.setAttribute('aria-expanded','true');
   tip.hidden=false;position();
  };
  button.onpointerenter=e=>{if(e.pointerType==='mouse'&&!pinned)show()};
  button.onpointerleave=defer;
  button.onfocus=()=>{if(button.matches(':focus-visible'))show()};
  button.onblur=()=>{if(active?.button===button)closeInfo()};
  button.onclick=()=>{
   if(active?.button===button&&pinned){closeInfo();return}
   show();pinned=true;
  };
  tip.onpointerenter=()=>clearTimeout(hideTimer);tip.onpointerleave=defer;
 }
 document.addEventListener('pointerdown',e=>{
  if(active&&!active.button.contains(e.target)&&!active.tip.contains(e.target))closeInfo();
 },true);
 document.addEventListener('keydown',e=>{
  if(active&&e.key==='Escape'){e.preventDefault();e.stopPropagation();closeInfo()}
 },true);
 document.addEventListener('close',closeInfo,true);
 window.addEventListener('resize',position);
 document.addEventListener('scroll',e=>{if(e.target!==active?.tip)closeInfo()},true);
 const el=s=>document.querySelector(s);
 help(el('.promptHead strong'),'prompt','提示词','Enter 补逗号，Shift+Enter 换行。用 @ 搜画师，选中文字后右键分组或收藏。');
 const ref=el('#references .row strong');
 const count=ref?.querySelector('small');
 const refHint=el('#references').dataset.help;
 if(count)count.before(Object.assign(document.createElement('span'),{className:'refHelp'}));
 help(ref?.querySelector('.refHelp')||ref,'reference','参考图',refHint);
 help(el('.denoiseTitle'),'denoise','重绘幅度','数值越低，结果越接近底图。');
 help(el('.cfgTitle'),'cfg','CFG',el('.cfgTitle')?.dataset.help);
 help(el('.paramTitle'),'params','生成参数',el('.paramTitle')?.dataset.help);
 help(el('#destLabel'),'export','保存原图','文件名取前 10 个标签和时间。PNG 会保留完整提示词等原始元信息。');
})();
for(const el of document.querySelectorAll('#msg,[data-save-status]')){
 let timer;
 new MutationObserver(()=>{
  clearTimeout(timer);
  if(/^已(?:加载|载入|收藏|取消收藏|入队|复制|导入|保存|请求下载)/.test(el.textContent)){
   timer=setTimeout(()=>el.textContent='',3500);
  }
 }).observe(el,{childList:true});
}
