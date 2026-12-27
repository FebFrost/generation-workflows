const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=process.argv[2];
async function audit(browser,name,touch){
 const p=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1440,height:940},hasTouch:touch,isMobile:touch});
 p.setDefaultTimeout(3200);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',async r=>{
  const url=new URL(r.request().url()),key=url.pathname;
  const json=data=>r.fulfill({json:data});
  if(key==='/tags')return json([]);
  if(key==='/loras')return json({loras:[{name:'demo',available:true,label:'示例画风',model:1,clip:1,default:false,trigger:'@demo'}],samplers:['euler']});
  if(key==='/state')return json({files:[],jobs:[],errors:[],missing:[],turboReady:true,modelReady:true});
  if(key==='/ref'){
   if(r.request().method()==='POST')return json({file:'valid.png',label:''});
   if(url.searchParams.get('file')==='valid.png')return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'});
   return r.fulfill({status:404,body:''});
  }
  const file=path.join(root,name,key==='/'?'index.html':path.basename(key));
  return fs.existsSync(file)?r.fulfill({path:file}):r.abort()
 });
 try{
 await p.goto('http://localhost/');await p.waitForSelector('[data-info=reference]');
 const body=await p.innerText('body');
 assert(!/载入最近一张|拖入或粘贴|CFG 为 1 时|选中文字后|支持中文|暂未|未完成|当前画室进程|推荐|上次的图片与提示词/.test(body));
 assert.equal(await p.locator('.tip:visible,#emptyHint:visible,.uiHelp:visible').count(),0);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(process.env.SCREEN&&['Anima','Qwen21','Krea2','Moss'].includes(name))await p.screenshot({path:name+(touch?'-phone':'-wide')+'.png'});
 for(const key of ['prompt','reference',await p.locator('#cfg[type=hidden]').count()?'params':'cfg']){
  const button=p.locator('[data-info='+key+']'),tip=p.locator('#info-'+key);
  if(touch)await button.tap();else await button.hover();
  await tip.waitFor({state:'visible'});
  const box=await tip.boundingBox();assert(box.x>=0&&box.y>=0&&box.x+box.width<=p.viewportSize().width&&box.y+box.height<=p.viewportSize().height);
  if(key==='reference')assert.match(await tip.innerText(),/20 MB/);
  if(process.env.SCREEN&&name==='Anima'&&key==='reference')await p.screenshot({path:'info-'+touch+'.png'});
  if(touch)await button.tap();else {await p.keyboard.press('Escape');await p.mouse.move(0,0)}
  await tip.waitFor({state:'hidden'});
 }
 await p.keyboard.press('Tab');await p.locator('[data-info=prompt]').focus();await p.waitForSelector('#info-prompt');await p.keyboard.press('Escape');
 assert(await p.isHidden('#info-prompt'));
 await p.evaluate(()=>refsUI.set([{file:'missing.png',label:'sample'}]));
 if(name!=='Moss')await p.waitForSelector('#references .tip:visible');
 if(await p.locator('#denoise').count())assert(await p.isVisible('[data-info=denoise]'));
 await p.evaluate(()=>refsUI.set([]));assert.equal(await p.locator('.tip:visible').count(),0);
 await p.evaluate(()=>{
  const t=new DataTransfer();t.items.add(new File([new Uint8Array(20*1024*1024+1)],'large.png',{type:'image/png'}));
  document.querySelector('#references').dispatchEvent(new DragEvent('drop',{dataTransfer:t,bubbles:true}));
 });
 await p.waitForSelector('#references .uploadError:visible');
 assert.match(await p.innerText('#references .uploadError'),/压缩后重试/);
 await p.locator('#references input[type=file]').setInputFiles({name:'small.png',mimeType:'image/png',buffer:Buffer.from('sample')});
 await p.waitForSelector('#references img');assert(await p.isHidden('#references .uploadError'));
 assert.deepEqual(errors,[]);console.log(name,touch?'touch':'desktop','PASS');
 }catch(e){console.error(name,touch,e.message.slice(0,220),errors);process.exitCode=1}
 finally{await p.close()}
}
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']});try{
for(const name of fs.readdirSync(root,{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name))await Promise.all([audit(b,name,false),audit(b,name,true)])
}finally{await b.close()}})()
