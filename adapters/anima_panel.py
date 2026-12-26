"""Local companion for the stock Anima workflow. No change to the existing studio."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import json
import secrets
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit,parse_qs
from uuid import UUID

from comfyui import HTTP,prepare
from anima_lora import CATALOG,SAMPLERS,inject

ROOT=Path(__file__).resolve().parents[1]


def call(path,data=None):
    body=json.dumps(data).encode() if data is not None else None
    with HTTP.open(f'http://127.0.0.1:{engine}/'+path,body,timeout=15) as r:
        return json.load(r)


def available():
    field=call('object_info/LoraLoader')['LoraLoader']['input']['required']['lora_name']
    return field[0] if isinstance(field[0],list) else field[1]['options']


def build(payload,files):
    values={k:payload[k] for k in ('positive','negative','width','height','steps','cfg','seed') if k in payload}
    if values.get('seed') is None:
        values['seed']=secrets.randbits(48)
    for k,low,high in [('width',64,2560),('height',64,2560),('steps',1,40),('seed',0,2**53-1)]:
        if k in values and (type(values[k]) is not int or not low<=values[k]<=high
                            or (k in ('width','height') and values[k]%8)):
            raise ValueError(k)
    if 'cfg' in values and (type(values['cfg']) not in (float,int) or not 0<=values['cfg']<=10):
        raise ValueError('cfg')
    for k in ('positive','negative'):
        if k in values and not isinstance(values[k],str):
            raise ValueError(k)
    data,_=prepare(ROOT/'workflows/anima',values)
    return inject(data,payload.get('loras',[]),files,payload.get('sampler','euler'))


class Handler(BaseHTTPRequestHandler):
    def reply(self,data,status=200):
        html=isinstance(data,bytes)
        content=data if html else json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type',('text/html' if html else 'application/json')+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self):
        try:
            if self.headers['Host']!=address:
                return self.reply({},403)
            url=urlsplit(self.path)
            if url.path=='/':
                return self.reply((ROOT/'components/lora-loader/anima.html').read_bytes())
            if url.path=='/loras':
                files=available()
                return self.reply(dict(loras=[dict(i,available=i['name'] in files) for i in CATALOG],
                                       samplers=SAMPLERS))
            if url.path=='/meta':
                pid=str(UUID(parse_qs(url.query)['id'][0]))
                job=call('history/'+pid).get(pid)
                if not job:
                    return self.reply(dict(status='pending'))
                prompt=job['prompt']
                meta=prompt[3]['extra_pnginfo']
                return self.reply(dict(status=job['status']['status_str'],studio_loras=meta['studio_loras'],
                    sampler=meta['studio_sampler'],seed=prompt[2]['7']['inputs']['seed'],
                    positive=prompt[2]['4']['inputs']['text'],negative=prompt[2]['5']['inputs']['text'],
                    **{k:prompt[2]['6']['inputs'][k] for k in ('width','height')},
                    **{k:prompt[2]['7']['inputs'][k] for k in ('steps','cfg')},
                    images=job['outputs'].get('9',{}).get('images',[]),engine=engine))
            self.reply({},404)
        except Exception as e:
            self.reply(dict(error=str(e)),400)

    def do_POST(self):
        try:
            if (self.path!='/render' or self.headers['Host']!=address
                or self.headers.get('Origin')!='http://'+address
                or self.headers.get_content_type()!='application/json'):
                return self.reply({},403)
            size=int(self.headers['Content-Length'])
            if not 0<size<=65536:
                return self.reply({},413)
            payload=json.loads(self.rfile.read(size))
            data=build(payload,available() if payload.get('loras') else [])
            self.reply(call('prompt',data))
        except Exception as e:
            self.reply(dict(error=str(e)),400)


if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument('--engine',type=int,default=8199)
    parser.add_argument('--port',type=int,default=18200)
    args=parser.parse_args()
    engine=args.engine
    address=f'127.0.0.1:{args.port}'
    print('http://'+address,flush=True)
    ThreadingHTTPServer(('127.0.0.1',args.port),Handler).serve_forever()
