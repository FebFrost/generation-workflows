// Save the exact image that received the right click, even if the selection changes.
function attachImageMenu(save,choose){
 const menu=$('imageMenu');
 let target='';
 function open(e,name){
  if(e.shiftKey||!name||menu.open)return;
  e.preventDefault();e.stopPropagation();close();
  target=name;
  $('contextSave').disabled=false;
  menu.showModal();
  menu.style.left=Math.max(4,Math.min(e.clientX,innerWidth-menu.offsetWidth-5))+'px';
  menu.style.top=Math.max(4,Math.min(e.clientY,innerHeight-menu.offsetHeight-5))+'px';
 }
 $('stage').addEventListener('contextmenu',e=>open(e,selected));
 vp.addEventListener('contextmenu',e=>open(e,selected));
 $('history').addEventListener('contextmenu',e=>{
  const item=e.target.closest('button[data-name]');
  if(item)open(e,item.dataset.name);
 });
 menu.addEventListener('click',e=>{if(e.target===menu)menu.close()});
 menu.addEventListener('contextmenu',e=>{if(!e.shiftKey)e.preventDefault()});
 $('contextSave').onclick=()=>{const name=target;menu.close();save(name)};
 $('contextDestination').onclick=()=>{menu.close();choose()};
}
