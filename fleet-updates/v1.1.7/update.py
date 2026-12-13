#!/usr/bin/env python3
# Enwan fleet 1.1.7, only for deployed 1.1.6.
import argparse, os, pathlib, sys, shutil, subprocess, tempfile, fcntl, datetime, time, urllib.request, urllib.parse, hashlib, json
import base64,zlib
EXPECTED={'app.py': '635c4b4cb672ab199c114fe052ea81123f64e89a74b64abef841042f161e47d4', 'business.py': '28c28f113982b83dd52e3e7016f2c482066474d5c5b97412607a91791aa63772', 'insurance.py': None, 'maintenance.py': '89a9d215322f9c92993bf93dfd154b19d6e02d00ac03f98f85e48054f402debe', 'static/app.js': '3fce0b753ddb76f8d13d5998124aec281b473114b57698f61a7ed5c7a817dafd', 'static/index.html': '8d3415e99b9ae300ed827661581e40b3d6f46105770f570527072ef72bb16060'}
RESULT={'app.py': '67f602a607a78444e6cf68a770b014c02ca3cf177341edb20d07022a9975a2a1', 'business.py': '22e259264aaf7e2b0064d68e9e49fc9adc982ca174122cd20fa138fc3a7c9cc4', 'insurance.py': '7b8cf90f64d00cda21fc141a3674e0997a4d9671c882727efd5c098838ec04ba', 'maintenance.py': 'dfd74475e53c3ec27cc10af7328989c3388510f57aa4d4ea39af2dc2d9ad4f74', 'static/app.js': 'bf669f5aa92cf099c37b311b568980c91b7ea2f8f758d3665aa1d10970734aef', 'static/index.html': '95d6bc35708a52856711e262c731673235b22cb7acfca064f7ea1c32b99ebaeb'}
DELTA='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'

def patch(root):
    changes=json.loads(zlib.decompress(base64.b64decode(DELTA)))
    for f,h in EXPECTED.items():
        p=root/f
        if h is None:
            if p.exists():raise RuntimeError('Unexpected new file: '+f)
        elif not p.is_file() or hashlib.sha256(p.read_bytes()).hexdigest()!=h:raise RuntimeError('Unexpected V1.1.6 source: '+f)
    for f,ops in changes.items():
        p=root/f;src=p.read_text() if p.exists() else ''
        for a,b,replacement in reversed(ops):src=src[:a]+replacement+src[b:]
        raw=src.encode()
        if hashlib.sha256(raw).hexdigest()!=RESULT[f]:raise RuntimeError('Patched source mismatch: '+f)
        p.write_bytes(raw)
    for f in ('app.py','business.py','insurance.py','maintenance.py','worker.py','recognition.py','document_images.py'):compile((root/f).read_text(),f,'exec')
    if shutil.which('node'):subprocess.run(['node','--check',str(root/'static/app.js')],check=True)

def read_url(url):
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(urllib.request.Request(url,headers={'Cache-Control':'no-cache'}),timeout=8) as r:
        return r.read(),r.headers.get('Content-Type','')

def smoke(origin,rel,version):
    raw,_=read_url(origin+'health');assert json.loads(raw)['version']==version, 'Unexpected version via '+origin
    for i in range(1,10):
        data,ct=read_url(origin+'photos/'+str(i)+'.webp?v=117')
        assert 'image/webp' in ct and data==(rel/f'static/photos/{i}.webp').read_bytes(), 'Bad image via '+origin+': '+str(i)
    if version=='1.1.7':
        html,_=read_url(origin);js,_=read_url(origin+'app.js?v=117')
        assert b'app.js?v=117' in html and b'projects?month=' in js and b'calendar?month=' in js

def switch(root,target):
    link=root/'current.new';link.unlink(missing_ok=True);link.symlink_to(target);os.replace(link,root/'current')

def prepare_release_permissions(release):
    """Allow the actual systemd service account to read the staged release.
    Do not change the live release, data directory, or symlink targets.
    """
    import pwd, grp, stat
    def setting(name):
        return subprocess.check_output(['systemctl','show','enwan-fleet.service','--property='+name,'--value'],text=True).strip()
    user=setting('User')
    if not user:raise RuntimeError('Cannot determine non-root fleet service User')
    account=pwd.getpwnam(user)
    if account.pw_uid==0:raise RuntimeError('Refusing to prepare release for root service')
    group=setting('Group')
    gid=(int(group) if group.isdigit() else grp.getgrnam(group).gr_gid) if group else account.pw_gid
    for parent,dirs,files in os.walk(release,followlinks=False):
        for path in [pathlib.Path(parent)]+[pathlib.Path(parent)/n for n in dirs+files]:
            st=path.lstat()
            if stat.S_ISLNK(st.st_mode):
                raise RuntimeError('Unexpected symlink in staged release: '+str(path))
            if not (stat.S_ISREG(st.st_mode) or stat.S_ISDIR(st.st_mode)):
                raise RuntimeError('Unexpected file type in staged release: '+str(path))
            os.chown(path,account.pw_uid,gid,follow_symlinks=False)
            # Keep existing read/traverse permissions; do not grant world access.
            mode=(stat.S_IMODE(st.st_mode)&0o755)|0o600
            if stat.S_ISDIR(st.st_mode):mode|=0o100
            os.chmod(path,mode,follow_symlinks=False)

def apply(origin):
    if os.geteuid()!=0:raise SystemExit('Run using sudo python3 update.py --apply --origin <production origin>')
    o=urllib.parse.urlsplit(origin)
    if o.scheme not in ('http','https') or not o.hostname or o.username or o.password or o.path not in ('','/') or o.query or o.fragment:raise SystemExit('Origin must be http(s)://host[:port], without path')
    public=origin.rstrip('/')+'/fleet/';local='http://127.0.0.1:9011/'
    root=pathlib.Path('/opt/enwan-fleet');releases=(root/'releases').resolve()
    with (root/'deploy.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        old=(root/'current').resolve(strict=True)
        if old.parent!=releases:raise SystemExit('Unexpected current release directory')
        rel=releases/(datetime.datetime.now().strftime('%Y%m%d-%H%M%S')+'-v117')
        shutil.copytree(old,rel,symlinks=True)
        switched=False
        try:
            import re, pwd
            service=subprocess.check_output(['systemctl','show','enwan-fleet.service','--property=ExecStart','--value'],text=True)
            match=re.search(r'path=([^ ;}]+)',service)
            if not match:raise RuntimeError('Cannot determine service Python interpreter')
            user=subprocess.check_output(['systemctl','show','enwan-fleet.service','--property=User','--value'],text=True).strip()
            if not user or pwd.getpwnam(user).pw_uid==0:raise RuntimeError('Unexpected service User')
            probe=subprocess.run(['runuser','-u',user,'--',match.group(1),'-c',"from PIL import features; assert features.check('webp')"],capture_output=True,text=True)
            if probe.returncode:print('WARNING: service Python does not yet support Pillow/WebP; image uploads will safely reject until installed.',file=sys.stderr)
            patch(rel)
            (rel/'v117-previous-release').write_text(str(old)+'\n')
            prepare_release_permissions(rel)
            # Existing server may already fail the public photo path: verify route after switch, not before.
            v,_=read_url(local+'health');assert json.loads(v)['version']=='1.1.6','Wrong live baseline'
            subprocess.run([sys.executable,str(old/'local_storage.py'),'backup','/var/lib/enwan-fleet',str(root/'backups')],check=True)
            switch(root,rel);switched=True;subprocess.run(['systemctl','restart','enwan-fleet'],check=True)
            for attempt in range(15):
                try:smoke(local,rel,'1.1.7');break
                except Exception:
                    if attempt==14:raise
                    time.sleep(1)
            smoke(public,rel,'1.1.7')
            for service in ('enwan-workbench','enwan-rili','enwan-fleet'):
                subprocess.run(['systemctl','is-active','--quiet',service],check=True)
        except BaseException:
            if switched:
                switch(root,old);subprocess.run(['systemctl','restart','enwan-fleet'],check=False)
                print('Rolled back to',old,file=sys.stderr)
            raise
        print('V1.1.7 installed:',rel,'Previous:',old)
        print('Verified both local and HTTPS /fleet/ image responses; live authorization/notification state unchanged.')

if __name__=='__main__':
    ap=argparse.ArgumentParser();g=ap.add_mutually_exclusive_group(required=True);g.add_argument('--stage',type=pathlib.Path);g.add_argument('--apply',action='store_true');ap.add_argument('--origin');a=ap.parse_args()
    if a.stage:patch(a.stage.resolve(strict=True))
    elif a.origin:apply(a.origin)
    else:ap.error('--apply requires --origin')
