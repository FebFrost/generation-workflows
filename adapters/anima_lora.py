"""Anima-only catalog, optional installer, and paired graph transformation."""
import hashlib
import json
import math
import shutil
import tempfile
from pathlib import Path
from urllib.request import urlopen

# Stable, local names. Upstream filenames vary by release.
CATALOG = [
    dict(name='anima-aniframe-v2.safetensors', label='AniFrame · 镜头与光影',
         model_id=3048873, version='Anima v2.0', trigger='@anifr', model=.8, clip=1., default=False),
    dict(name='anima-sekali-p-v2-nor.safetensors', label='sekali_p · Normal',
         model_id=3005005, version='anima v2-nor', trigger='@skp_n', model=.7, clip=1., default=False),
]
BY_NAME = {item['name']:item for item in CATALOG}
SAMPLERS = ['euler','er_sde']


def resolve(item, versions):
    version, = [v for v in versions if v['name'].strip().casefold()==item['version'].casefold()
                and v['baseModel'].strip().casefold().startswith('anima')]
    file, = [f for f in version['files'] if f['type']=='Model'
             and f['name'].lower().endswith('.safetensors') and f.get('primary', True)]
    return file['downloadUrl'], file['hashes']['SHA256'].lower()


def install(root):
    if root.name.lower()!='loras' or root.parent.name.lower()!='models' or not root.is_dir():
        raise ValueError('Choose the existing models/loras directory')
    for item in CATALOG:
        target=root/item['name']
        print(item['label'],item['version'],flush=True)
        with urlopen('https://civitai.com/api/v1/models/'+str(item['model_id']),timeout=30) as r:
            url,sha=resolve(item,json.load(r)['modelVersions'])
        if not url.startswith(('https://civitai.com/','https://civitai.red/')):
            raise ValueError('Unexpected download host')
        digest=hashlib.sha256()
        with tempfile.TemporaryDirectory(dir=root) as temp:
            new=Path(temp)/'download.part'
            if not target.exists():
                with urlopen(url,timeout=120) as response,new.open('wb') as f:
                    shutil.copyfileobj(response,f)
            with (target if target.exists() else new).open('rb') as f:
                for block in iter(lambda:f.read(1024*1024),b''):
                    digest.update(block)
            if digest.hexdigest()!=sha:
                raise ValueError('SHA256 mismatch. Existing files preserved.')
            if new.exists():
                target.hardlink_to(new)
        print('SHA256 OK',target.name)


def weight(value):
    if type(value) not in (int,float) or not math.isfinite(value):
        raise ValueError('Invalid weight')
    return max(-2.,min(2.,value))


def inject(data, selected, available, sampler='euler'):
    if sampler not in SAMPLERS or not isinstance(selected,list) or len(selected)>len(CATALOG):
        raise ValueError('Invalid sampler or selection')
    chosen=[]
    seen=set()
    for row in selected:
        name=row.get('name') if isinstance(row,dict) else None
        if not isinstance(name,str) or name not in BY_NAME or name not in available or name in seen:
            raise ValueError('Unknown, unavailable or duplicate LoRA')
        seen.add(name)
        chosen.append(dict(name=name,**{k:weight(row.get(k,BY_NAME[name][k])) for k in ('model','clip')}))
    api=data['prompt']
    meta=data['extra_data']['extra_pnginfo']
    graph=meta['workflow']
    nodes={n['id']:n for n in graph['nodes']}
    meta.update(studio_loras=chosen,studio_sampler=sampler)
    api['7']['inputs']['sampler_name']=nodes[7]['widgets_values'][4]=sampler
    size=api['6']['inputs']
    if size['width']*size['height']>2_000_000:
        api['8']['class_type']='VAEDecodeTiled'
        api['8']['inputs'].update(tile_size=512,overlap=64,temporal_size=64,temporal_overlap=8)
        nodes[8].update(type='VAEDecodeTiled',widgets_values=[512,64,64,8],size=[330,190],title='分块解码')
        nodes[8]['properties']['Node name for S&R']='VAEDecodeTiled'
    if not chosen:
        return data
    for i in (4,5,6,7,8,9):
        nodes[i]['pos'][0]+=len(chosen)*380
        nodes[i]['order']+=len(chosen)
    for link in graph['links']:
        if link[3] in (4,5,7) and link[5] in ('MODEL','CLIP'):
            nodes[link[1]]['outputs'][link[2]]['links'].remove(link[0])
            link[1]=9+len(chosen)
            link[2]=int(link[5]=='CLIP')
    model,clip=[1,0],[2,0]
    for index,row in enumerate(chosen):
        ident=10+index
        title=BY_NAME[row['name']]['label']
        api[str(ident)]=dict(class_type='LoraLoader',inputs=dict(
            model=[str(model[0]),model[1]],clip=[str(clip[0]),clip[1]],lora_name=row['name'],
            strength_model=row['model'],strength_clip=row['clip']),_meta={'title':title})
        node=dict(id=ident,type='LoraLoader',title=title,pos=[375+380*index,0],size=[340,150],
                  flags={},order=3+index,mode=0,inputs=[],outputs=[],
                  properties={'Node name for S&R':'LoraLoader'},
                  widgets_values=[row['name'],row['model'],row['clip']])
        for port,(kind,(source,slot)) in enumerate(zip(('MODEL','CLIP'),(model,clip))):
            graph['last_link_id']+=1
            lid=graph['last_link_id']
            graph['links'].append([lid,source,slot,ident,port,kind])
            nodes[source]['outputs'][slot]['links'].append(lid)
            node['inputs'].append(dict(name=kind.lower(),type=kind,link=lid))
            node['outputs'].append(dict(name=kind,type=kind,slot_index=port,
                links=[l[0] for l in graph['links'] if l[1:3]==[ident,port]]))
        graph['nodes'].append(node)
        nodes[ident]=node
        graph['last_node_id']=ident
        model,clip=[ident,0],[ident,1]
    api['7']['inputs']['model']=[str(model[0]),0]
    for i in ('4','5'):
        api[i]['inputs']['clip']=[str(clip[0]),1]
    return data


if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument('--install',required=True,type=Path)
    install(parser.parse_args().install)
