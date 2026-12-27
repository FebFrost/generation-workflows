"""Verify the installed version, and try rollback + reinstall only in a temporary copy."""
import argparse,json,shutil,tempfile
from pathlib import Path
from install import FILES,digest,install
def check(studio,release,backup):
    manifest=json.loads((release/'studio-ui.json').read_text('utf8'))
    def verify(root,key):
        for name in FILES:
            if digest(root/name)!=manifest['files'][name][key]:
                raise ValueError('Hash mismatch: '+str(root/name))
    verify(studio,'after')
    verify(backup,'before')
    verify(release,'after')
    with tempfile.TemporaryDirectory() as tmp:
        clone=Path(tmp)/'studio'
        clone.mkdir()
        for name in FILES:shutil.copy2(studio/name,clone/name)
        install(clone,release,backup,True)
        verify(clone,'before')
        install(clone,release,Path(tmp)/'backup',False)
        verify(clone,'after')
    print('PASS',studio.name,manifest['version'],manifest['components'])
if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ('studio','release','backup'):p.add_argument(name,type=Path)
    a=p.parse_args()
    check(a.studio,a.release,a.backup)
