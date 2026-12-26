import unittest
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'adapters'))
from anima_panel import build
from anima_lora import CATALOG, BY_NAME, resolve

class Tests(unittest.TestCase):
    def test_graph(self):
        for items in ([],CATALOG[:1],CATALOG[1:],CATALOG,CATALOG[::-1]):
            data=build(dict(loras=items),BY_NAME)
            api=data['prompt']
            meta=data['extra_data']['extra_pnginfo']
            graph=meta['workflow']
            nodes={n['id']:n for n in graph['nodes']}
            self.assertEqual(len(nodes),9+len(items))
            self.assertEqual([x['name'] for x in meta['studio_loras']],[x['name'] for x in items])
            for lid,s,p,d,q,kind in graph['links']:
                self.assertEqual(nodes[d]['inputs'][q]['link'],lid)
                self.assertIn(lid,nodes[s]['outputs'][p]['links'])
                key=nodes[d]['inputs'][q]['name']
                self.assertEqual(api[str(d)]['inputs'][key],[str(s),p])
            for node in nodes.values():
                for slot,o in enumerate(node['outputs']):
                    self.assertEqual(sorted(o['links'] or []),sorted(l[0] for l in graph['links'] if l[1:3]==[node['id'],slot]))

    def test_guards(self):
        for row in [dict(name='../bad'),dict(name='moss'),dict(CATALOG[0],clip=float('nan'))]:
            with self.assertRaises(ValueError):
                build(dict(loras=[row]),BY_NAME)
        with self.assertRaises(ValueError):
            build(dict(loras=CATALOG),[])
        d=build(dict(loras=[dict(CATALOG[0],model=-5,clip=7)],width=2304,height=1296),BY_NAME)
        n=d['prompt']['10']['inputs']
        self.assertEqual((n['strength_model'],n['strength_clip']),(-2,2))
        self.assertEqual(d['prompt']['8']['class_type'],'VAEDecodeTiled')
        self.assertEqual(build(dict(width=2000,height=1000),[])['prompt']['8']['class_type'],'VAEDecode')
        for item in CATALOG:
            with self.assertRaises(ValueError):
                resolve(item,[dict(name=item['version'],baseModel='MOSS')])
if __name__=='__main__':
    unittest.main()
