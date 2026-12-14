#!/usr/bin/env python3
# Enwan fleet 1.2.5: focused HRPM schedule fix. No secrets or production data.
import argparse, os, pathlib, sys, shutil, subprocess, fcntl, datetime, time, urllib.request, urllib.parse, hashlib, json
PROJECT_CODE="def scheduled_slot(t,month):\n if not isinstance(t,dict):return None\n day=t.get('date');a=t.get('start');b=t.get('end')\n if not isinstance(day,str) or not day.startswith(month+'-') or not re.fullmatch(r'\\d{4}-\\d{2}-\\d{2}',day):return None\n try:dt.date.fromisoformat(day)\n except ValueError:return None\n if not isinstance(a,str) or not isinstance(b,str):return None\n a=a.strip().zfill(5);b=b.strip().zfill(5)\n if not re.fullmatch(r'(?:[01]\\d|2[0-3]):[0-5]\\d',a) or not re.fullmatch(r'(?:[01]\\d|2[0-3]):[0-5]\\d',b) or a>=b:return None\n return day,a,b\n\ndef get_projects(month,cookie):\n if not re.fullmatch(r'\\d{4}-\\d{2}',month):raise ValueError('月份格式错误')\n if DEMO:j=read(ROOT/'tests/schedule-sample.json')\n else:\n  try:\n   q=urllib.request.Request(SCHEDULE+'?'+urllib.parse.urlencode({'month':month}),headers={'Cookie':cookie})\n   with urllib.request.urlopen(q,timeout=8) as r:j=json.load(r)\n  except:raise ValueError('日程接口暂不可用，请稍后重试')\n if not isinstance(j.get('months'),dict):raise ValueError('日程接口返回结构异常')\n m=j['months'].get(month,{}) or {};out={};staff_slots={}\n # Only explicit time slots qualify. A date in a memo or staff_by_date alone is not a booking candidate.\n for staff in m.get('staff',[]):\n  for a in staff.get('assignments',[]):\n   slot=scheduled_slot(a,month)\n   if slot and a.get('project_row') not in (None,''):staff_slots.setdefault(str(a['project_row']),[]).append(slot)\n for p in m.get('projects',[]):\n  if p.get('stage') in ('已取消','取消','作废'):continue\n  uid=p.get('project_uid') or ('row:'+str(p.get('row')));slots={};addresses={}\n  for t in p.get('timeline',[]):\n   slot=scheduled_slot(t,month)\n   if not slot:continue\n   day,a,b=slot;slots.setdefault(day,[]).append((a,b))\n   if isinstance(t.get('address'),str) and t['address'].strip():addresses.setdefault(day,[]).append(t['address'].strip())\n  if p.get('row') not in (None,''):\n   for day,a,b in staff_slots.get(str(p['row']),[]):slots.setdefault(day,[]).append((a,b))\n  for day,ss in sorted(slots.items()):\n   addr=addresses.get(day,[])\n   if not addr and isinstance(p.get('address'),str) and p['address'].strip():addr=[p['address'].strip()]\n   out.setdefault(day,[]).append({'addresses':list(dict.fromkeys(addr)),'uid':uid,'number':str(p.get('project_no') or '').strip(),'name':str(p.get('name') or ''),'day':day,'start':min(x[0] for x in ss),'end':max(x[1] for x in ss)})\n return out\n"

def patch(root):
    expected={'app.py':'2212b93027d1279f4cbb2d74ebcb9ab24d39eda686f5349e5fce1f05a0a81454','static/index.html':'1b97313873237107c158c87feef988853eec5f38c09f0917576bc43942fead4d'}
    result={'app.py':'efaf264fc5be6d3b34aaa82090358445b1e1aaebc00fbaef0d276362b1950c8a','static/index.html':'78c397e189b80b208e5e8894f9fe8adf5df2c88dd6f489d7a244667caee14729'}
    for name,sha in expected.items():
        p=root/name
        if not p.is_file() or p.is_symlink() or hashlib.sha256(p.read_bytes()).hexdigest()!=sha:
            raise RuntimeError('Unknown or locally modified V1.2.4 baseline: '+name+'; no changes made.')
    old=(root/'app.py').read_text()
    start=old.index('def get_projects(month,cookie):');end=old.index('class HTTP(',start)
    app=(old[:start]+PROJECT_CODE+old[end:]).replace("'version':'1.2.4'","'version':'1.2.5'")
    html=(root/'static/index.html').read_text().replace('?v=124','?v=125')
    changes={'app.py':app.encode(),'static/index.html':html.encode()}
    for name,raw in changes.items():
        if hashlib.sha256(raw).hexdigest()!=result[name]:raise RuntimeError('Payload mismatch: '+name)
    compile(app,'app.py','exec')
    for name,raw in changes.items():(root/name).write_bytes(raw)
    print('Verified focused upgrade from 1.2.4 to 1.2.5')
    return '1.2.4'

def read_url(url):
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(urllib.request.Request(url,headers={'Cache-Control':'no-cache'}),timeout=8) as r:
        return r.read(),r.headers.get('Content-Type','')

def smoke(origin,rel,version):
    raw,_=read_url(origin+'health');assert json.loads(raw)['version']==version, 'Unexpected version via '+origin
    for i in range(1,10):
        data,ct=read_url(origin+'photos/'+str(i)+'.webp?v=125')
        assert 'image/webp' in ct and data==(rel/f'static/photos/{i}.webp').read_bytes(), 'Bad image via '+origin+': '+str(i)
    if version=='1.2.5':
        html,_=read_url(origin);js,_=read_url(origin+'app.js?v=125')
        assert b'app.js?v=125' in html and b'projects?month=' in js and b'calendar?month=' in js and b'function bookCar(' in js and b'function pickPurpose(' in js and b'function keySetup(' in js and b'function placePicker(' in js and b'function weeklySummary(' in js and b'function weeklyMileageCard(' in js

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
        rel=releases/(datetime.datetime.now().strftime('%Y%m%d-%H%M%S')+'-v125')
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
            baseline=patch(rel)
            (rel/'v125-previous-release').write_text(str(old)+'\n')
            prepare_release_permissions(rel)
            # Existing server may already fail the public photo path: verify route after switch, not before.
            v,_=read_url(local+'health');assert json.loads(v)['version']==baseline,'Wrong live baseline'
            subprocess.run([sys.executable,str(old/'local_storage.py'),'backup','/var/lib/enwan-fleet',str(root/'backups')],check=True)
            switch(root,rel);switched=True;subprocess.run(['systemctl','restart','enwan-fleet'],check=True)
            for attempt in range(15):
                try:smoke(local,rel,'1.2.5');break
                except Exception:
                    if attempt==14:raise
                    time.sleep(1)
            smoke(public,rel,'1.2.5')
            for service in ('enwan-workbench','enwan-rili','enwan-fleet'):
                subprocess.run(['systemctl','is-active','--quiet',service],check=True)
        except BaseException:
            if switched:
                switch(root,old);subprocess.run(['systemctl','restart','enwan-fleet'],check=False)
                try:
                    v,_=read_url(local+'health');assert json.loads(v)['version']==baseline
                    print('Rolled back to',old,file=sys.stderr)
                except Exception:
                    print('Rollback needs manual verification:',old,file=sys.stderr)
            raise
        print('V1.2.5 installed:',rel,'Previous:',old)
        print('Verified both local and HTTPS /fleet/ image responses; live authorization/notification state unchanged.')

if __name__=='__main__':
    ap=argparse.ArgumentParser();g=ap.add_mutually_exclusive_group(required=True);g.add_argument('--stage',type=pathlib.Path);g.add_argument('--apply',action='store_true');ap.add_argument('--origin');a=ap.parse_args()
    if a.stage:patch(a.stage.resolve(strict=True))
    elif a.origin:apply(a.origin)
    else:ap.error('--apply requires --origin')
