"""Build studio-ui 1.2.0 from a 1.1.0 installation. Read the UI copy policy first."""
from pathlib import Path
import argparse, hashlib, json, re, shutil
HERE=Path(__file__).resolve().parent
FILES=('index.html','app.js','style.css','reference-input.js')
def read(p):return p.read_text(encoding='utf8')
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def one(s,a,b):
    if s.count(a)!=1:raise ValueError('Unexpected template: '+a[:60])
    return s.replace(a,b)
def build(src,dest):
    html,js,css,ref=[read(src/name) for name in FILES]
    html=one(html,'data-studio-ui="1.1.0"','data-studio-ui="1.2.0" data-help="1.0.0"')
    qwen='id="modeTip"' in html
    moss='id="turbo"' in html
    krea='id="loraList"' in html
    hint='拖入或粘贴一张图片，最大 20 MB。底图按输出比例居中裁剪。'
    if qwen:hint='拖入或粘贴最多 4 张图，每张最大 20 MB。第一张居中裁剪，其余保留原比例。'
    if moss:hint='拖入或粘贴最多 10 张图，每张最大 20 MB。可分别标注参考对象。'
    html=one(html,'<section id="references"','<section data-help="'+hint+'" id="references"')
    html=re.sub(r'<div class="tip"(?: id="(?:modeTip|cfgTip)")?>.*?</div>','',html)
    html=re.sub(r'(<textarea id="positive"[^>]+) placeholder="[^"]*"','\\1',html)
    html=one(html,'  <strong>从历史记录选图，或开始生成</strong>\n','')
    html=one(html,'载入最近一张图片和提示词，种子留空','')
    html=one(html,' <small>原始 PNG · 保留元信息</small>','')
    html=one(html,'<p>保留原始 PNG 和元信息。文件名取图中前 10 个正面标签及生成时间。</p>','')
    html=html.replace('er_sde（糖水推荐）','er_sde').replace('euler（快速）','euler').replace('默认糖水4件套','恢复默认')
    param=''
    if krea:param='CFG 固定为 1。使用 er_sde 时可从 12 步开始。'
    if qwen:param='UC 可调步数和 CFG。Turbo 固定为 8 步、CFG 1。'
    if 'Z-Image' in html:param='可从 8 步、CFG 1 开始。'
    title='<strong>生成参数</strong>' if not param else '<strong class="paramTitle" data-help="'+param+'">生成参数</strong>'
    html=re.sub(r'<strong>生成参数</strong><small[^>]*>.*?</small>',title,html)
    cfg='CFG 为 1 时跳过负面提示词。' if not moss else 'CFG 随所选预设自动调整。'
    html=re.sub(r'<label>CFG(<input id="cfg"[^>]*>)</label>',r'<div><span class="cfgTitle" data-help="'+cfg+r'"><label for="cfg">CFG</label></span>\1</div>',html)
    html=html.replace(' title="随预设自动切换"','')
    html=html.replace('<small>登录 Civitai 下载，保留原名放在「下载」文件夹。</small>','')
    js=re.sub(r"^ +\$\('(?:modeTip|cfgTip|sched)'\)\.textContent=.*\n",'',js,flags=re.M)
    js=js.replace('<strong>LoRA 加载器</strong><p>当前画室进程仍是旧版。重启画室后生效。</p>','').replace('打开新版画室 ↗','打开 LoRA 画室 ↗')
    js=js.replace("message('已加载上次的图片与提示词 · 种子留空')","message('')")
    js=js.replace("const initialHint=emptyHint.textContent;\n",'').replace("emptyHint.textContent=latest?initialHint:'还没有生成记录';","emptyHint.textContent='';")
    js=js.replace("jobs===null?'引擎启动中…'","jobs===null?'引擎未连接'")
    js=js.replace("if(importing)message('校验通过 '+lCatalog.filter(x=>x.available).length+' / 2，请核对下载文件名及版本');","if(importing)message(lCatalog.every(x=>x.available)?'已导入':'请将原名模型文件放入下载目录后重试');")
    ref=re.sub(r'<div class="tip">.*?</div>','',ref)
    ref=re.sub(r"status.textContent = message\(\) \|\| .*?;",'status.textContent = message();',ref)
    ref=ref.replace("if (limit === 0) return '当前模型不支持参考图';","if (limit === 0) return '';")
    ref=ref.replace('placeholder="例如：煌的发型，或左侧书本的封面"','placeholder="参考对象（选填）"')
    ref=re.sub(r'<label for="denoise">重绘幅度 (<output.*?</output>)</label>',r'<div class="denoiseTitle"><label for="denoise">重绘幅度</label>\1</div>',ref)
    ref=ref.replace("每张图片最大 20 MB","图片超过 20 MB，请压缩后重试。")
    ref=one(ref,'async function upload(files){' if moss else 'async function upload(files) {',
        """const uploadError=document.createElement('div');
  uploadError.setAttribute('role','alert');
  uploadError.className='uploadError';
  root.append(uploadError);
  function reportUpload(error){uploadError.textContent=error.message||error}
  async function upload(files) {
    uploadError.textContent='';""")
    a=ref.index('async function upload(files)')
    b=ref.index('add.onclick',a)
    ref=ref[:a]+ref[a:b].replace('notify(','reportUpload(')+ref[b:]
    ref=ref.replace("set:data=>{refs=", "set:data=>{uploadError.textContent='';refs=").replace("set(data) {", "set(data) {\n      uploadError.textContent='';")
    ref=ref.replace('refs.splice(i,1);',"uploadError.textContent='';refs.splice(i,1);").replace('items.splice(i, 1);',"uploadError.textContent='';items.splice(i, 1);")
    if qwen:
        ref=re.sub(r'<div class="strength" hidden>\s*</div>','',ref)
        ref=ref.replace("    root.querySelector('.strength').hidden = !items.length;\n",'')
    js+='\n'+read(HERE/'help.js')
    css+='\n'+read(HERE/'help.css')
    for marker in ('cfgTip','modeTip',"$('sched')",'载入最近一张图片和提示词','初版开发'):
        if marker in js+html:raise ValueError(marker)
    manifest=dict(version='1.2.0',base='1.1.0',components=dict(prompt='1.1.0',toolbar='1.0.0',preview='1.2.0',help='1.0.0'),files={})
    dest.mkdir(parents=True,exist_ok=False)
    shutil.copy2(src/'reference-input.css',dest/'reference-input.css')
    for name,content in zip(FILES,(html,js,css,ref)):
        (dest/name).write_text(content,encoding='utf8',newline='\n')
        manifest['files'][name]=dict(before=digest(src/name),after=digest(dest/name))
    (dest/'studio-ui.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('studio',type=Path)
    p.add_argument('release',type=Path)
    args=p.parse_args()
    build(args.studio,args.release)
