"""Incremental, non-destructive build from an installed studio-ui 1.0.0 host."""
from pathlib import Path
import argparse, hashlib, json, shutil
HERE=Path(__file__).resolve().parent
FILES=('index.html','app.js','style.css','server.py')
def read(p):return p.read_text(encoding='utf8')
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def one(s,a,b):
    if s.count(a)!=1:raise ValueError('Expected one occurrence: '+a[:75])
    return s.replace(a,b)
def span(s,start,end,body):
    a=s.index(start)
    b=s.index(end,a)
    return one(s,s[a:b],body)
def build(src,dest):
    html,js,css,server=[read(src/name) for name in FILES]
    html=one(html,'data-studio-ui="1.0.0"','data-studio-ui="1.1.0" data-preview="1.2.0"')
    html=one(html,'<button type="button" id="stage"',read(HERE/'empty.html')+'<button hidden type="button" id="stage"')
    js=one(js,'if(state[k]!=null)',"if(k!=='seed'&&state[k]!=null)")
    js=one(js,"let selected='',previous='',last='',busy=false;","let selected='',previous='',last='',busy=false,manualSelection=false;\n"+read(HERE/'preview.js'))
    js=span(js,'function view(name',' selected=name;',"""function view(name,manual=true){
 previewRevision++;manualSelection=manual;
 showPreview(true);
""").replace('let pinned=false;','')
    js=one(js,'previous=signature;filesNow=files;', 'previous=signature;const oldFiles=filesNow;filesNow=files;')
    js=span(js,'  if(files.length&&(!files.includes(selected)','  h.scrollTop=scroll;', '  previewState(files,oldFiles);\n')
    js=one(js,'drag={x:e.clientX,y:e.clientY,dx,dy}', 'drag={x:e.clientX,y:e.clientY,dx,dy,blank:outsidePhoto(e.clientX,e.clientY),moved:false}')
    js=one(js,' if(!points.has(e.pointerId))return;',""" if(!points.has(e.pointerId))return;
 if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=6)drag.moved=true;""")
    js=one(js,'  if(Math.hypot(x,y)<6){',"""  if(!drag.moved&&Math.hypot(x,y)<6){
   if(drag.blank&&outsidePhoto(e.clientX,e.clientY)){
    points.clear();drag=pinch=tap=null;gallery.close();return;
   }""")
    js=one(js,'// Studio UI 1.0.0',read(HERE/'context.js')+'\n// Studio UI 1.1.0')
    js=one(js,"async function saveOriginal(){\n  if(pending||!selected)return;\n  const name=selected,query=", "async function saveOriginal(name){\n  if(pending||!name)return;\n  const query=")
    js=one(js," for(const b of saves)b.onclick=saveOriginal;",""" for(const b of saves)b.onclick=()=>saveOriginal(selected);
 attachImageMenu(saveOriginal,()=>options[0].onclick());""")
    css+='\n'+read(HERE/'preview.css')
    server=one(server,"                p=image_file(json.loads(self.rfile.read(size))['name'])","""                body=json.loads(self.rfile.read(size))
                if body.get('folderOnly') is True:
                    subprocess.Popen([str(Path(os.environ['WINDIR'])/'explorer.exe'),str(OUT)])
                    return self.reply({})
                p=image_file(body['name'])""")
    compile(server,'server.py','exec')
    manifest=dict(version='1.1.0',base='1.0.0',components=dict(prompt='1.1.0',toolbar='1.0.0',preview='1.2.0'),files={})
    dest.mkdir(parents=True,exist_ok=False)
    for f in ('reference-input.css','reference-input.js'):shutil.copy2(src/f,dest/f)
    for name,content in zip(FILES,(html,js,css,server)):
        (dest/name).write_text(content,encoding='utf8',newline='\n')
        manifest['files'][name]=dict(before=digest(src/name),after=digest(dest/name))
    (dest/'studio-ui.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('studio',type=Path)
    p.add_argument('release',type=Path)
    args=p.parse_args()
    build(args.studio,args.release)
