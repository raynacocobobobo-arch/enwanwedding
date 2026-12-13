#!/usr/bin/env python3
# Enwan fleet 1.1.6, only for deployed 1.1.5.
import argparse, os, pathlib, sys, shutil, subprocess, tempfile, fcntl, datetime, time, urllib.request, urllib.parse, hashlib, json
import base64,zlib
EXPECTED={'app.py': 'c699a28f6f7e80134684e3cefdfeae20df0190dfb6d107e3d057525e2bbe24b1', 'worker.py': 'a3d0a33b2c74226150ae7963f461ffabb6c38b2537bffc284287b058da1d25d2', 'recognition.py': '0f1e8520c7d5445f72c6a94b4d401be7fbdcb767c19594d61bef97bb1021962b', 'static/app.js': '2c81e7cba3111df1aa173cf6f9ed9193220c6fef079a141ffa40ad00c942013b', 'static/index.html': '530b2dee68f21afc079484f25c04fd695ec745d8117f7f9ff3cc5a6cbdc9f1d7', 'document_images.py': None}
RESULT={'app.py': '635c4b4cb672ab199c114fe052ea81123f64e89a74b64abef841042f161e47d4', 'worker.py': 'd58aa375c4e0b88029e61d4eaffd341da45cafabe79723109e8f1add96c10518', 'recognition.py': '697c94691d8a74c130656a5cdd41f790503e257359fdd612c7edeb628468efa0', 'static/app.js': '3fce0b753ddb76f8d13d5998124aec281b473114b57698f61a7ed5c7a817dafd', 'static/index.html': '8d3415e99b9ae300ed827661581e40b3d6f46105770f570527072ef72bb16060', 'document_images.py': '105ab2e01ad2a896ea2575ad8dbc26da5efff62501a61fc1562250b6a46afff5'}
DELTA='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'

def patch(root):
    changes=json.loads(zlib.decompress(base64.b64decode(DELTA)))
    for f,h in EXPECTED.items():
        p=root/f
        if h is None:
            if p.exists():raise RuntimeError('Unexpected new file: '+f)
        elif not p.is_file() or hashlib.sha256(p.read_bytes()).hexdigest()!=h:raise RuntimeError('Unexpected V1.1.5 source: '+f)
    for f,ops in changes.items():
        p=root/f;src=p.read_text() if p.exists() else ''
        for a,b,replacement in reversed(ops):src=src[:a]+replacement+src[b:]
        raw=src.encode()
        if hashlib.sha256(raw).hexdigest()!=RESULT[f]:raise RuntimeError('Patched source mismatch: '+f)
        p.write_bytes(raw)
    for f in ('app.py','worker.py','recognition.py','document_images.py'):compile((root/f).read_text(),f,'exec')
    if shutil.which('node'):subprocess.run(['node','--check',str(root/'static/app.js')],check=True)

def read_url(url):
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(urllib.request.Request(url,headers={'Cache-Control':'no-cache'}),timeout=8) as r:
        return r.read(),r.headers.get('Content-Type','')

def smoke(origin,rel,version):
    raw,_=read_url(origin+'health');assert json.loads(raw)['version']==version, 'Unexpected version via '+origin
    for i in range(1,10):
        data,ct=read_url(origin+'photos/'+str(i)+'.webp?v=116')
        assert 'image/webp' in ct and data==(rel/f'static/photos/{i}.webp').read_bytes(), 'Bad image via '+origin+': '+str(i)
    if version=='1.1.6':
        html,_=read_url(origin);js,_=read_url(origin+'app.js?v=116')
        assert b'app.js?v=116' in html and b'projects?month=' in js and b'calendar?month=' in js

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
        rel=releases/(datetime.datetime.now().strftime('%Y%m%d-%H%M%S')+'-v116')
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
            (rel/'v116-previous-release').write_text(str(old)+'\n')
            prepare_release_permissions(rel)
            # Existing server may already fail the public photo path: verify route after switch, not before.
            v,_=read_url(local+'health');assert json.loads(v)['version']=='1.1.5','Wrong live baseline'
            switch(root,rel);switched=True;subprocess.run(['systemctl','restart','enwan-fleet'],check=True)
            for attempt in range(15):
                try:smoke(local,rel,'1.1.6');break
                except Exception:
                    if attempt==14:raise
                    time.sleep(1)
            smoke(public,rel,'1.1.6')
            for service in ('enwan-workbench','enwan-rili','enwan-fleet'):
                subprocess.run(['systemctl','is-active','--quiet',service],check=True)
        except BaseException:
            if switched:
                switch(root,old);subprocess.run(['systemctl','restart','enwan-fleet'],check=False)
                print('Rolled back to',old,file=sys.stderr)
            raise
        print('V1.1.6 installed:',rel,'Previous:',old)
        print('Verified both local and HTTPS /fleet/ image responses; live authorization/notification state unchanged.')

if __name__=='__main__':
    ap=argparse.ArgumentParser();g=ap.add_mutually_exclusive_group(required=True);g.add_argument('--stage',type=pathlib.Path);g.add_argument('--apply',action='store_true');ap.add_argument('--origin');a=ap.parse_args()
    if a.stage:patch(a.stage.resolve(strict=True))
    elif a.origin:apply(a.origin)
    else:ap.error('--apply requires --origin')
