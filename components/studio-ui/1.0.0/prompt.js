function complete(t,a,b,word,enter=false){
 const tail=t.value.slice(b);
 const existing=tail.match(/^[ \t]*[,，][ \t]*/);
 const sep=existing?'':enter&&/^[ \t]*[\n\r]/.test(tail)?',':
  !enter&&/^[ \t]*[\n\r]/.test(tail)?'':/^[ \t]/.test(tail)?',':', ';
 replace(t,a,b,word+sep);
 if(enter){
  const at=a+word.length+sep.length+(existing?.[0].length??tail.match(/^[ \t]*/)[0].length);
  t.setSelectionRange(at,at);
 }
 close();
}
function separate(t){
 const at=t.selectionEnd,left=t.value.slice(0,at),right=t.value.slice(at);
 if(!left.slice(left.lastIndexOf('\n')+1).trim()){
  if(t.selectionStart!==at)t.setSelectionRange(at,at);
  return false;
 }
 const gap=right.match(/^[ \t]*/)[0].length;
 if(/[,，][ \t]*$/.test(left)){
  if(!gap&&/[,，]$/.test(left)&&!/^\n/.test(right))replace(t,at,at,' ');
  else t.setSelectionRange(at+gap,at+gap);
  close();
 }else if(/[ \t]$/.test(left)&&!/^\s*[,，]/.test(right)){
  const end=left.trimEnd().length;
  replace(t,end,end,',');
  t.setSelectionRange(at+1+gap,at+1+gap);
  close();
 }else complete(t,at,at,'',true);
 return true;
}
function search(t){
 suggest.hidden=true;
 if(composing||t.selectionStart!==t.selectionEnd||document.activeElement!==t)return;
 const b=t.selectionStart,raw=t.value.slice(0,b).match(/[^,，\n]*$/)[0].trimStart();
 if(!raw||raw.length>90)return;
 const artist=raw.startsWith('@'),q=raw.replace(/^@/,'').toLowerCase().replaceAll(' ','_');
 if(!q&&!artist)return;
 const buckets=[[],[],[],[]];
 for(const x of tags){
  if(artist&&x.c!=='1')continue;
  const k=x.en===q||x.zh===q?0:x.en.startsWith(q)||x.zh.startsWith(q)?1:x.en.includes(q)||x.zh.includes(q)?2:x.aliases.includes(q)?3:-1;
  if(k>=0&&buckets[k].length<16)buckets[k].push(x);
 }
 const hits=buckets.flat().slice(0,16);if(!hits.length)return;
 suggest.replaceChildren();current=0;
 for(const x of hits)row(suggest,x.en+(x.zh?' · '+x.zh:''),()=>complete(t,b-raw.length,b,x.en,true));
 suggest.firstChild.className='active';suggest.scrollTop=0;
 anchor={t,index:b,start:b-raw.length,hits,offset:caretOffset(t)};
 suggest.hidden=false;
 positionSuggestions();
}
for(const t of PROMPT_FIELDS){
 resizeObserver.observe(t);
 t.addEventListener('scroll',()=>positionSuggestions(),{passive:true});
 t.addEventListener('selectionchange',()=>{
  if(!suggest.hidden&&anchor?.t===t&&(t.selectionStart!==anchor.index||t.selectionEnd!==anchor.index))search(t);
 });
 t.oncompositionstart=()=>{composing=true;suggest.hidden=true};
 t.oncompositionend=()=>{composing=false;delaySearch()};
 function delaySearch(){cancel('find');timers.find=setTimeout(()=>search(t),100)}
 t.oninput=()=>{suggest.hidden=true;if(t===pos)adjust();else save();delaySearch()};
 t.onblur=()=>{suggest.hidden=true;cancel('find')};
 t.onkeydown=e=>{
  if(composing||e.isComposing||e.keyCode===229)return;
  const active=!suggest.hidden&&suggest.style.visibility!=='hidden'&&anchor?.t===t&&
    t.selectionStart===anchor.index&&t.selectionEnd===anchor.index;
  if(e.key==='Enter'){
   if(e.shiftKey||e.altKey||e.ctrlKey||e.metaKey){close();return}
   if(active){
    e.preventDefault();complete(t,anchor.start,anchor.index,anchor.hits[current].en,true);
   }else if(separate(t))e.preventDefault();
   return;
  }
  if(!active)return;
  const items=suggest.children;
  if(['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();items[current].className='';current=(current+(e.key==='ArrowUp'?-1:1)+items.length)%items.length;
   items[current].className='active';items[current].scrollIntoView({block:'nearest'});
  }else if(e.key==='Tab'){e.preventDefault();complete(t,anchor.start,anchor.index,anchor.hits[current].en)}
  else if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
   close();delaySearch();
  }
 };
}
