"""Build a separate, versioned copy of a compatible studio frontend."""
from pathlib import Path
import argparse,hashlib,json,re,shutil
ROOT=Path(__file__).resolve().parent
VERSION='1.0.0'
def read(p):return p.read_text(encoding='utf-8')
def one(s,old,new):
    if s.count(old)!=1:raise ValueError('Unexpected template: '+old[:60])
    return s.replace(old,new)
def build(source,dest):
    html,js,css=[read(source/f) for f in ('index.html','app.js','style.css')]
    if 'data-studio-ui' in html:raise ValueError('Use a clean baseline, not a previously built bundle')
    fields,=re.findall(r'for\(const t of (\[pos(?:,neg)?\])\)',js)
    for marker in ['function caretOffset(t)','function replace(t,a,b,s)','async function request(path,data)',"$('stage')",'timing[name]','selected=name']:
        if marker not in js:raise ValueError('Missing integration point: '+marker)
    head,=re.findall(r'<div class="row"><strong>[^<]+</strong><button id="stars">.*?</button></div>',html)
    run='<button id="run" disabled>✦　生成图像</button><div id="msg" role="status"></div>'
    html=one(html,run,'')
    html=one(html,head,head[:-6].replace('class="row"','class="row promptHead"')+run.replace('id="run"','id="run" form="form" type="submit"').replace('</button>','</button></div>'))
    pair='<span class="savePair"><button type="button" data-save-png disabled>保存原图</button><button type="button" data-save-options aria-label="选择保存文件夹" title="选择保存文件夹">▾</button></span>'
    status='<output role="status" data-save-status></output>'
    html=one(html,'<button id="folder"',pair+'<button id="folder"')
    html=one(html,'<button type="button" id="stage"',status+'<button type="button" id="stage"')
    html=one(html,'<button id="screen">',pair+status+'<button id="screen">')
    html=one(html,'<dialog id="gallery"',"""<dialog id="saveOptions" aria-labelledby="destLabel">
<strong id="destLabel">保存原图</strong>
<p>保存位置 · <span id="saveDestination"></span></p>
<p>保留原始 PNG 和元信息。文件名取图中前 10 个正面标签及生成时间。</p>
<button id="chooseDirectory">选择文件夹</button><button id="useDownloads">用下载目录</button><button id="closeSaveOptions">关闭</button>
<div id="saveError" role="alert"></div></dialog>
<dialog id="gallery" """.rstrip())
    html=one(html,'<main>',f'<main data-studio-ui="{VERSION}">')
    a=js.index('function complete(')
    b=js.index('async function request(',a)
    prompt=read(ROOT/'prompt.js').replace('PROMPT_FIELDS',fields)
    # Keep the host's search ranking and language-specific filters.
    start='function search(t){'
    end=' suggest.replaceChildren();current=0;'
    prompt=prompt[:prompt.index(start)]+js[js.index(start,a,b):js.index(end,a,b)]+prompt[prompt.index(end):]
    js=js[:a]+prompt+js[b:]+'\n'+read(ROOT/'export.js')
    css+='\n'+read(ROOT/'ui.css')
    dest.mkdir(parents=True,exist_ok=False)
    for f in source.iterdir():
        if f.suffix in ('.css','.js','.html'):shutil.copy2(f,dest/f.name)
    manifest={'version':VERSION,'components':{'prompt':'1.1.0','toolbar':'1.0.0','preview':'1.1.0'},'fields':fields,'files':{}}
    for name,content in [('index.html',html),('app.js',js),('style.css',css)]:
        (dest/name).write_text(content,encoding='utf8')
        manifest['files'][name]={key:hashlib.sha256((root/name).read_bytes()).hexdigest() for key,root in [('before',source),('after',dest)]}
    (dest/'studio-ui.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('source',type=Path)
    parser.add_argument('dest',type=Path)
    args=parser.parse_args()
    build(args.source,args.dest)
