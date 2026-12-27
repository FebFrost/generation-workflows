const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const [, , root, png]=process.argv;
const bytes=fs.readFileSync(png);
async function check(b,studio){
 const p=await b.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 p.setDefaultTimeout(4000);
 const errors=[];let render,folder,ready=true,files=['a.png','b.png'];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{window.showDirectoryPicker=()=>navigator.storage.getDirectory()});
 await p.route('**/*',async r=>{
  const url=new URL(r.request().url()),key=url.pathname,name=url.searchParams.get('name');
  if(url.hostname!=='localhost')return r.abort();
  const json=data=>r.fulfill({json:data});
  if(key==='/tags')return json([['sky','天空','',1000,'0'],['skyline','天际线','',99,'0']]);
  if(key==='/loras')return json({loras:[{name:'demo',available:true,label:'demo',model:1,clip:1,default:false,trigger:'@demo'}],samplers:['euler']});
  if(key==='/state')return json({files,jobs:[],errors:[],modelReady:ready,turboReady:ready,missing:ready?[]:['model'],timing:{'a.png':{end:1700000000000},'b.png':{stamp:1700000001000}}});
  if(key==='/image')return r.fulfill({body:bytes,contentType:'image/png'});
  if(key==='/folder'){folder=r.request().postDataJSON();return json({})}
  if(key==='/meta')return json({negative:'blur',seed:4321,width:512,height:512,steps:8,cfg:1,turbo:0,references:[],positive:name==='a.png'?'a:b, cloud, 3,4,5,6,7,8,9,十,EXTRA':'second，tag'});
  if(key==='/render'){render=r.request().postDataJSON();return json({prompt_id:'test1234'})}
  const file=path.join(root,studio,key==='/'?'index.html':path.basename(key));
  if(fs.existsSync(file))return r.fulfill({path:file});
  return r.fulfill({status:404,body:''})
 });
 try{
 await p.goto('http://localhost/');await p.waitForFunction(()=>tags.length>0&&filesNow.length);
 assert(await p.isVisible('#emptyPreview'));assert(await p.isHidden('#stage'));
 await p.click('#openOutput');await p.waitForTimeout(100);assert(folder.folderOnly);
 await p.fill('#seed','777');await p.click('#loadLast');await p.waitForSelector('#stage:enabled');
 assert.equal(await p.inputValue('#seed'),'');assert.match(await p.inputValue('#positive'),/^a:b/);
 if(await p.locator('#negative').count())assert.equal(await p.inputValue('#negative'),'blur');
 await p.click('#restore');await p.waitForFunction(()=>document.getElementById('seed').value==='4321');
 await p.reload();await p.waitForFunction(()=>tags.length>0&&filesNow.length);
 assert.equal(await p.inputValue('#seed'),'');assert(await p.isVisible('#emptyPreview'));
 files=['new.png',...files];await p.evaluate(()=>refresh());await p.waitForFunction(()=>selected==='new.png');
 await p.click('#history button[data-name="a.png"]');assert.equal(await p.inputValue('#seed'),'');
 if(process.env.SCREEN&&studio==='Anima')await p.screenshot({path:'ui-preview.png'});
 for(const id of await p.locator('#positive,#negative').evaluateAll(ns=>ns.map(x=>x.id))){
  const t=p.locator('#'+id);
  for(const [tail,expected,at] of [['\nclouds','sky,\nclouds',4],[', clouds','sky, clouds',5],['，云','sky，云',4],['clouds','sky, clouds',5]]){
   await t.fill(tail);await t.press('Control+Home');await t.pressSequentially('sky');
   await p.locator('#suggest button').first().click();
   assert.equal(await t.inputValue(),expected);assert.equal(await t.evaluate(x=>x.selectionStart),at)
  }
 }
 assert(await p.evaluate(()=>run.form.id==='form'&&run.getBoundingClientRect().top<positive.getBoundingClientRect().top));
 if(['Janku','ZTurbo','Moss'].includes(studio)){
  ready=false;await p.evaluate(()=>refresh());assert(await p.isDisabled('#run'));
  ready=true;await p.evaluate(()=>refresh());assert(await p.isEnabled('#run'));
 }
 if(process.env.SCREEN && studio==='Anima')await p.screenshot({path:'ui-desktop.png',clip:{x:0,y:0,width:1440,height:240}});
 await p.click('#run');await p.waitForFunction(()=>document.querySelector('#msg').textContent.includes('test1234'));assert.equal(render.positive,'sky, clouds');
 async function verifyDownload(button,prefix){
  const d=p.waitForEvent('download');await p.click(button);const dl=await d;
  assert(dl.suggestedFilename().startsWith(prefix),dl.suggestedFilename());
  assert(bytes.equals(fs.readFileSync(await dl.path())));
 }
 await p.click('#stage',{button:'right'});await verifyDownload('#contextSave','a_b-cloud-');
 await p.click('#history button[data-name="b.png"] img',{button:'right'});
 await verifyDownload('#contextSave','second-tag_');
 await verifyDownload('.preview [data-save-png]','a_b-cloud-3-4-5-6-7-8-9-十_');
 await p.click('#stage');await p.click('#plus');await p.click('#next');
 await verifyDownload('#gallery [data-save-png]','second-tag_');
 await p.click('#viewport',{button:'right'});await verifyDownload('#contextSave','second-tag_');
 await p.click('#reset');await p.click('#viewport');assert(await p.isVisible('#gallery'));
 await p.click('#viewport',{position:{x:3,y:3}});assert(await p.isHidden('#gallery'));
 await p.click('#stage');
 await p.click('#gallery [data-save-options]');await p.click('#chooseDirectory');
 await p.waitForSelector('#saveOptions',{state:'hidden'});
 for(let i=1;i<=2;i++){
  await p.click('#gallery [data-save-png]');
  await p.waitForFunction(()=>!document.querySelector('#gallery [data-save-png]').disabled);
  const msg=await p.innerText('#gallery [data-save-status]');assert.match(msg,/已保存至/);
 }
 await p.reload();await p.waitForSelector('#loadLast:enabled');
 assert(await p.isVisible('#emptyPreview'));await p.click('#history button[data-name="a.png"]');
 await p.click('.preview [data-save-png]');await p.waitForFunction(()=>!document.querySelector('.preview [data-save-png]').disabled);
 const exported=await p.evaluate(async()=>{const dir=await navigator.storage.getDirectory(),a=[];
 for await(const [name,handle] of dir.entries()){const f=await handle.getFile();a.push([name,f.size])}return a});
 assert.equal(exported.length,3);assert(exported.every(f=>f[1]===bytes.length));assert(exported.some(f=>f[0].endsWith(' (1).png')));
 await p.setViewportSize({width:390,height:870});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(process.env.SCREEN && studio==='Anima'){
  await p.screenshot({path:'ui-phone.png',clip:{x:0,y:0,width:390,height:320}});
  await p.click('#stage');await p.screenshot({path:'ui-dialog.png',clip:{x:0,y:0,width:390,height:140}});
 }
 files=[];await p.evaluate(()=>refresh());await p.waitForSelector('#emptyPreview');assert(await p.isDisabled('#loadLast'));
 assert.deepEqual(errors,[]);console.log(studio,'PASS')
 }catch(e){console.error(studio,errors,e.message.slice(0,290),await p.locator('#gallery [data-save-status]').textContent({timeout:200}).catch(()=>''));process.exitCode=1}
 finally{await p.close()}
}
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']});try{
 const studios=fs.readdirSync(root,{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name);
 for(let i=0;i<studios.length;i+=3)await Promise.all(studios.slice(i,i+3).map(s=>check(b,s)))
}finally{await b.close()}})()
