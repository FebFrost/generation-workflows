const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const [, , root, png]=process.argv;
const bytes=fs.readFileSync(png);
async function check(b,studio){
 const p=await b.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 p.setDefaultTimeout(4000);
 const errors=[];let render,ready=true;
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{window.showDirectoryPicker=()=>navigator.storage.getDirectory()});
 await p.route('**/*',async r=>{
  const url=new URL(r.request().url()),key=url.pathname,name=url.searchParams.get('name');
  if(url.hostname!=='localhost')return r.abort();
  const json=data=>r.fulfill({json:data});
  if(key==='/tags')return json([['sky','天空','',1000,'0'],['skyline','天际线','',99,'0']]);
  if(key==='/loras')return json({loras:[{name:'demo',available:true,label:'demo',model:1,clip:1,default:false,trigger:'@demo'}],samplers:['euler']});
  if(key==='/state')return json({files:['a.png','b.png'],jobs:[],errors:[],modelReady:ready,turboReady:ready,missing:ready?[]:['model'],timing:{'a.png':{end:1700000000000},'b.png':{stamp:1700000001000}}});
  if(key==='/image')return r.fulfill({body:bytes,contentType:'image/png'});
  if(key==='/meta')return json({positive:name==='a.png'?'a:b, cloud, 3,4,5,6,7,8,9,十,EXTRA':'second，tag'});
  if(key==='/render'){render=r.request().postDataJSON();return json({prompt_id:'test1234'})}
  const file=path.join(root,studio,key==='/'?'index.html':path.basename(key));
  if(fs.existsSync(file))return r.fulfill({path:file});
  return r.fulfill({status:404,body:''})
 });
 try{
 await p.goto('http://localhost/');await p.waitForFunction(()=>tags.length>0&&selected);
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
 await verifyDownload('.preview [data-save-png]','a_b-cloud-3-4-5-6-7-8-9-十_');
 await p.click('#stage');await p.click('#plus');await p.click('#next');
 await verifyDownload('#gallery [data-save-png]','second-tag_');
 await p.click('#gallery [data-save-options]');await p.click('#chooseDirectory');
 await p.waitForSelector('#saveOptions',{state:'hidden'});
 for(let i=1;i<=2;i++){
  await p.click('#gallery [data-save-png]');
  await p.waitForFunction(()=>!document.querySelector('#gallery [data-save-png]').disabled);
  const msg=await p.innerText('#gallery [data-save-status]');assert.match(msg,/已保存至/);
 }
 await p.reload();await p.waitForSelector('#stage:enabled');
 await p.click('.preview [data-save-png]');await p.waitForFunction(()=>!document.querySelector('.preview [data-save-png]').disabled);
 const files=await p.evaluate(async()=>{const dir=await navigator.storage.getDirectory(),a=[];
 for await(const [name,handle] of dir.entries()){const f=await handle.getFile();a.push([name,f.size])}return a});
 assert.equal(files.length,3);assert(files.every(f=>f[1]===bytes.length));assert(files.some(f=>f[0].endsWith(' (1).png')));
 await p.setViewportSize({width:390,height:870});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(process.env.SCREEN && studio==='Anima'){
  await p.screenshot({path:'ui-phone.png',clip:{x:0,y:0,width:390,height:320}});
  await p.click('#stage');await p.screenshot({path:'ui-dialog.png',clip:{x:0,y:0,width:390,height:140}});
 }
 assert.deepEqual(errors,[]);console.log(studio,'PASS')
 }catch(e){console.error(studio,errors,e.message.slice(0,290),await p.locator('#gallery [data-save-status]').textContent({timeout:200}).catch(()=>''));process.exitCode=1}
 finally{await p.close()}
}
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']});try{
 const studios=fs.readdirSync(root,{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name);
 for(let i=0;i<studios.length;i+=3)await Promise.all(studios.slice(i,i+3).map(s=>check(b,s)))
}finally{await b.close()}})()
