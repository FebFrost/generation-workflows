"""Deploy a tested bundle to one matching frontend, or roll it back."""
from pathlib import Path
import argparse,hashlib,json,os,shutil,tempfile
FILES=('reference-input.js','style.css','app.js','index.html')
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def install(dest,release,backup,rollback):
    manifest=json.loads((release/'studio-ui.json').read_text('utf8'))
    if manifest['version']!='1.2.0':raise ValueError('Unexpected bundle version')
    source=backup if rollback else release
    old,new=('after','before') if rollback else ('before','after')
    for name in FILES:
        entry=manifest['files'][name]
        if (dest/name).is_symlink() or digest(dest/name)!=entry[old] or digest(source/name)!=entry[new]:
            raise ValueError('Baseline or bundle changed: '+name)
    if not rollback:
        backup.mkdir(parents=True,exist_ok=False)
        for name in FILES:shutil.copy2(dest/name,backup/name)
        shutil.copy2(release/'studio-ui.json',backup/'studio-ui.json')
    with tempfile.TemporaryDirectory(dir=dest) as tmp:
        tmp=Path(tmp)
        for name in FILES:
            shutil.copy2(source/name,tmp/name)
            shutil.copy2(dest/name,tmp/('prev-'+name))
        written=[]
        try:
            for name in FILES:
                if digest(dest/name)!=manifest['files'][name][old]:raise ValueError('Concurrent edit: '+name)
                os.replace(tmp/name,dest/name)
                written.append(name)
                if digest(dest/name)!=manifest['files'][name][new]:raise ValueError('Verification failed: '+name)
        except Exception:
            for name in reversed(written):os.replace(tmp/('prev-'+name),dest/name)
            raise
    print('Rolled back' if rollback else 'Installed',manifest['version'],dest)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ['studio','release','backup']:p.add_argument(k,type=Path)
    p.add_argument('--rollback',action='store_true')
    a=p.parse_args()
    install(a.studio,a.release,a.backup,a.rollback)
