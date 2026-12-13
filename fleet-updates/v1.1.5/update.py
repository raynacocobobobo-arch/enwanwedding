#!/usr/bin/env python3
# Enwan fleet 1.1.5, only for deployed 1.1.4.
import argparse, os, pathlib, sys, shutil, subprocess, tempfile, fcntl, datetime, time, urllib.request, urllib.parse, hashlib, json
EXPECTED={'app.py': '7697ad778ed1bd8de70ea96abfb2e7f6c7d73a147b8c8413d49c3b2ea1f6333d', 'business.py': '8cfcd3a6422f6b43c4a78e4de8fc8ec0098dbd280baf6c94f8a0d290da27fd1f', 'worker.py': '61d68784384016f8d47121ed9bfa7a247ce5c19077d49424a1e5c789e61a9775', 'static/app.js': '0ade8c7a2563dcf60306ce5130dacce7aee8c6ffc789993eae762c05a7f83ca5', 'static/style.css': '18acee6574b2e11f6f6ea3d24d4d8c3a7c3e8151911a22b9c64de93af6fec232', 'static/index.html': 'f0530133a7ecc716ee29320fe7c5373f11224a5cf46d42310639f6466a85f84e'}
RESULT={'app.py': 'c699a28f6f7e80134684e3cefdfeae20df0190dfb6d107e3d057525e2bbe24b1', 'business.py': '28c28f113982b83dd52e3e7016f2c482066474d5c5b97412607a91791aa63772', 'worker.py': 'a3d0a33b2c74226150ae7963f461ffabb6c38b2537bffc284287b058da1d25d2', 'static/app.js': '2c81e7cba3111df1aa173cf6f9ed9193220c6fef079a141ffa40ad00c942013b', 'static/style.css': '00787a5e7eb40fcf4a9529d1a1c1cf080e2ddaee4d835df621ecec58870f7c7f', 'static/index.html': '530b2dee68f21afc079484f25c04fd695ec745d8117f7f9ff3cc5a6cbdc9f1d7'}
CHANGES='from pathlib import Path\nimport hashlib,sys\nroot=Path(sys.argv[1])\ndef edit(path, pairs):\n p=root/path;s=p.read_text()\n for a,b in pairs:\n  if s.count(a)!=1:raise RuntimeError(f\'{path}: anchor missing or ambiguous: {a[:90]}\')\n  s=s.replace(a,b,1)\n p.write_text(s)\n# Shared driving privileges are explicit, not inferred from employment or admin status.\nedit(\'app.py\',[\n("def blocked(c,v,u):",\'\'\'def driver_group(v):return \'passenger\' if v[\'kind\'] in (\'car\',\'ev\') else v[\'kind\']\ndef driver_permissions(c):\n r=c.execute("SELECT value FROM settings WHERE key=\'driver_permissions\'").fetchone()\n return json.loads(r[0]) if r else {\'passenger\':[],\'truck\':[],\'bike\':[]}\ndef authorization_mode(v):return v.get(\'authorization_mode\',\'individual\' if v.get(\'authorized\') else \'shared\')\ndef authorized(c,v,u):\n import business\n return business.person(u) and u in (v.get(\'authorized\',[]) if authorization_mode(v)==\'individual\' else driver_permissions(c).get(driver_group(v),[]))\ndef blocked(c,v,u):\'\'\'),\n("if u not in v[\'authorized\']:return \'未获得本车驾驶授权\'", "if not authorized(c,v,u):return \'未获得该车型驾驶授权\'"),\n("if not v[\'enabled\']:return \'尚未开放：请管理员确认车辆及驾驶授权\'", "if not v[\'enabled\']:return \'尚未开放：请管理者确认车辆使用条件\'"),\n("\'version\':\'1.1.4\'", "\'version\':\'1.1.5\'"),\n("result.update(business.state(c,u));", "result.update(business.state(c,u));\\n    if u[\'admin\']:result[\'driver_permissions\']=driver_permissions(c)"),\n("elif path==\'/api/vehicle\':",\'\'\'elif path==\'/api/driver_permissions\':\n    groups=x.get(\'groups\');people=users()\n    if not isinstance(groups,dict) or set(groups)!={\'passenger\',\'truck\',\'bike\'} or any(not isinstance(a,list) or any(not isinstance(n,str) or not business.person(n) for n in a) for a in groups.values()):raise ValueError(\'驾驶人员授权无效\')\n    groups={g:sorted(set(a)) for g,a in groups.items()};c.execute("INSERT INTO settings VALUES(\'driver_permissions\',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",(dump(groups),));log(c,name,\'driver_permissions\',groups);result={}\n   elif path==\'/api/open_vehicles\':\n    ids=x.get(\'ids\');\n    if x.get(\'confirmed\') is not True or not isinstance(ids,list) or not ids:raise ValueError(\'请实际确认所选车辆安全、证件与使用条件\')\n    opened=[];skipped=[]\n    for vid in dict.fromkeys(ids):\n     v=vehicle(c,vid);candidate=v|{\'enabled\':True,\'verified\':True};allowed=[n for n in users() if authorized(c,candidate,n)]\n     why=blocked(c,candidate,allowed[0]) if allowed else \'请先设置驾驶授权\'\n     if why:skipped.append({\'id\':vid,\'reason\':why});continue\n     c.execute(\'UPDATE vehicles SET data=? WHERE id=?\',(dump(candidate),v[\'id\']));opened.append(vid)\n    log(c,name,\'open_vehicles\',{\'opened\':opened,\'skipped\':skipped});result={\'opened\':opened,\'skipped\':skipped}\n   elif path==\'/api/vehicle\':\'\'\'),\n("v.update(authorized=sorted(set(au)),manager=manager,enabled=x.get(\'enabled\') is True,verified=x.get(\'verified\') is True)","mode=x.get(\'authorization_mode\', \'individual\' if au else authorization_mode(v))\\n    if mode not in (\'shared\',\'individual\'):raise ValueError(\'授权方式无效\')\\n    v.update(authorized=sorted(set(au)),authorization_mode=mode,manager=manager,enabled=x.get(\'enabled\') is True,verified=x.get(\'verified\') is True)"),\n("if v[\'enabled\'] and (not v[\'verified\'] or not manager or not au):raise ValueError(\'开放前须核验证件、设置负责人和授权员工\')", "if v[\'enabled\'] and (not v[\'verified\'] or not any(authorized(c,v,n) for n in people)):raise ValueError(\'开放前须确认使用条件并设置驾驶授权\')"),\n("c.execute(\'UPDATE vehicles SET data=? WHERE id=?\',(dump(v),v[\'id\']));log(c,name,\'vehicle\',{\'id\':v[\'id\']});result={}","if v[\'enabled\']:\\n     allowed=[n for n in people if authorized(c,v,n)]\\n     why=blocked(c,v,allowed[0])\\n     if why:raise ValueError(why)\\n    c.execute(\'UPDATE vehicles SET data=? WHERE id=?\',(dump(v),v[\'id\']));log(c,name,\'vehicle\',{\'id\':v[\'id\']});result={}"),\n])\nedit(\'business.py\',[("need(target in v[\'authorized\'],\'接替人员未获得驾驶授权\')","need(app.authorized(c,v,target),\'接替人员未获得驾驶授权\')")])\n# Keep reminder recipients consistent; no silent missing recipient for unassigned vehicles.\nedit(\'worker.py\',[("targets=[v.get(\'manager\')]","targets=maintenance.recipients(v)"),("or [v.get(\'manager\')]","or maintenance.recipients(v)")])\n# Calendar markers and one compact, actionable inbox. Do not count future reminders as tasks.\njs=root/\'static/app.js\';s=js.read_text()\na=s.index(\'function homeView(\');b=s.index(\'function managementView(\',a)\nhome=s[a:b];start=home.index(\'${businessTodos()}\');end=home.index(\'<div class="section-head">\',start)\nhome=home[:start]+\'${unifiedTodos()}\'+home[end:];s=s[:a]+home+s[b:]\na=s.index(\'function businessTodos()\');b=s.index(\'function caseView(\',a)\ns=s[:a]+\'\'\'function unifiedTodos(){let rows=[];let add=(key,title,detail,action,bad=false)=>{if(!rows.some(x=>x.key===key))rows.push({key,title,detail,action,bad})};for(let k of S.cases||[]){if((S.user.admin&&[\'trace\',\'dispute\',\'proof_review\'].includes(k.status))||(S.finance&&k.status===\'review\')||(k.kind===\'violation\'&&k.data.assigned===S.user.name&&[\'driver_confirm\',\'handling\'].includes(k.status)))add(\'case:\'+k.id,(vby(k.vehicle)?.plate||\'\')+\' · \'+({violation:\'交通违法\',expense:\'费用\',insurance:\'保单\'}[k.kind]||\'业务\'),statusCN[k.status],"caseAction(\'"+k.id+"\')")}if(S.finance){let assets=(S.custody||[]).filter(a=>[\'待移交\',\'待核实\'].includes(a.status));for(let a of assets)add(\'asset:\'+a.id,(vby(a.vehicle)?.plate||\'\')+\' · \'+a.kind,a.status,"custodyAction(\'"+a.id+"\')")}if(S.user.admin){for(let i of S.issues||[])if(i.status===\'open\')add(\'issue:\'+i.id,label(vby(i.vehicle)),i.description,"resolveIssue(\'"+i.id+"\')",i.kind===\'安全\');for(let e of S.maintenance_today||[])if(e.kind!==\'safety\'&&[\'attention\',\'overdue\',\'due\'].includes(e.phase)){let key=e.id.split(\':\'+e.phase+\':\')[0];add(\'maint:\'+key,label(vby(e.vehicle))+\' · \'+e.title,e.unverified?\'资料待确认\':\'需要处理\',"go(\'"+(e.kind===\'insurance\'?\'docs\':\'vehicles\')+"\')",e.phase===\'overdue\')}let n=S.vehicles.filter(v=>!v.enabled||!v.verified).length;if(n)add(\'setup\',\'车辆开放设置\',n+\' 辆未开放\',"openBatch()")};if(!rows.length)return \'\';return `<section class="management-summary unified-todos"><button class="todo-toggle" onclick="toggleTodos()" aria-expanded="${showTodos}"><span class="todo-symbol ${rows.some(r=>r.bad)?\'bad\':\'warn\'}">${ico(\'alert\')}</span><span><strong>待处理 · ${rows.length} 项</strong><small>${rows.some(r=>r.bad)?\'含安全或逾期事项\':\'仅显示需要确认的事项\'}</small></span><span class="chev">${showTodos?\'⌃\':\'⌄\'}</span></button>${showTodos?rows.map(r=>`<button class="todo" onclick="${r.action}"><span class="todo-symbol ${r.bad?\'bad\':\'warn\'}">${ico(\'file\')}</span><span><strong>${E(r.title)}</strong><small>${E(r.detail)}</small></span><span class="chev">›</span></button>`).join(\'\'):\'\'}</section>`}\n\'\'\'+s[b:]\n# Existing vehicle editor still supports legacy individual permissions.\ns=s.replace(\'<label>驾驶授权人员（一次性设置）</label>\', \'\'\'<label>使用权限</label><select id="authMode"><option value="shared" ${(v.authorization_mode||((v.authorized||[]).length?\'individual\':\'shared\'))===\'shared\'?\'selected\':\'\'}>共享车辆 · 按车型授权</option><option value="individual" ${(v.authorization_mode||((v.authorized||[]).length?\'individual\':\'shared\'))===\'individual\'?\'selected\':\'\'}>专用车辆 · 指定员工</option></select><label>仅专用车辆需选择人员</label>\'\'\')\ns=s.replace(\'manager:$(\\\'#manager\\\').value,check_cycle:\', \'manager:$(\\\'#manager\\\').value,authorization_mode:$(\\\'#authMode\\\').value,check_cycle:\')\ns=s.replace(\'仅首次设置；已授权员工之后直接出车。安全问题仍须实际处理。\',\'共享车辆按统一驾驶授权使用；负责人仅负责维护，可留空。安全问题仍须实际处理。\')\ns=s.replace(\'${S.user.admin?`<button class="history-entry" onclick="go(\\\'alltrips\\\')">\',\'${S.user.admin?`<button class="history-entry" onclick="editPermissions()">${ico(\\\'settings\\\')}<span>驾驶资格与授权</span><span class="chev">›</span></button><button class="history-entry" onclick="openBatch()">${ico(\\\'car\\\')}<span>批量开放车辆</span><span class="chev">›</span></button><button class="history-entry" onclick="go(\\\'alltrips\\\')">\',1)\n# calendar helper works for count-based project selector too.\ns=s.replace("${ct?\'<small>\'+ct+\'项</small>\':\'\'}","${Array.isArray(ct)?\'<span class=\\"cal-dots\\">\'+ct.map(k=>\'<i class=\\"dot-\'+k+\'\\"></i>\').join(\'\')+\'</span>\':ct?\'<small>\'+ct+\'项</small>\':\'\'}")\ns=s.replace("d=>(trips?daily(d).length:0)+maintenanceOn(d).length+projectsOn(d).length", "d=>[...(projectsOn(d).length?[\'project\']:[]),...(trips&&daily(d).length?[\'booking\']:[]),...new Set(maintenanceOn(d).map(e=>e.kind))]")\ns=s.replace(\'<div class="card">${cal(month,day,\',\'<div class="card"><div class="cal-legend">${[[\\\'project\\\',\\\'项目\\\'],[\\\'booking\\\',\\\'用车\\\'],[\\\'check\\\',\\\'验车\\\'],[\\\'insurance\\\',\\\'保险\\\'],[\\\'inspection\\\',\\\'年检\\\'],[\\\'service\\\',\\\'保养\\\'],[\\\'safety\\\',\\\'安全\\\']].map(([k,n])=>`<span><i class="dot-${k}"></i>${n}</span>`).join(\\\'\\\')}</div>${cal(month,day,\',1)\ns+=\'\'\'\nfunction editPermissions(){let groups=S.driver_permissions||{};modal(\'驾驶资格与授权\',`<p>仅确认实际具备相应驾驶资格且经公司授权的员工。设置一次，适用于对应的共享车辆；不替代专用车权限。</p>${[[\'passenger\',\'轿车 / 新能源\'],[\'truck\',\'货车（须满足所驾驶车辆准驾资格）\'],[\'bike\',\'两轮电动车\']].map(([g,n])=>`<details class="card"><summary>${n} · ${(groups[g]||[]).length} 人</summary><div class="checks">${(S.people||[]).map(p=>`<label><input type="checkbox" name="permit-${g}" value="${E(p)}" ${(groups[g]||[]).includes(p)?\'checked\':\'\'}> ${E(p)}</label>`).join(\'\')}</div></details>`).join(\'\')}<button class="full" onclick="savePermissions()">确认授权</button>`)}\nfunction savePermissions(){let groups={};for(let g of [\'passenger\',\'truck\',\'bike\'])groups[g]=[...document.querySelectorAll(\'[name=permit-\'+g+\']:checked\')].map(x=>x.value);mutate(\'driver_permissions\',{groups})}\nfunction openBatch(){let open=S.vehicles.filter(v=>!v.enabled||!v.verified);modal(\'一次性开放车辆\',`<button class="alt full" onclick="editPermissions()">先设置共享驾驶授权</button><p>仅选择已实际确认安全、有效证件及使用条件的车辆。安全问题、证件失效或没有驾驶授权会自动拦截。</p>${open.map(v=>`<label><input type="checkbox" name="open-car" value="${E(v.id)}" ${v.blocked?.includes(\'安全\')?\'disabled\':\'\'}> ${E(label(v))} · ${E(v.plate)} ${v.blocked?.includes(\'安全\')?\'（安全停用）\':\'\'}</label>`).join(\'\')||\'<p>没有待开放车辆</p>\'}<label><input id="confirmed-open" type="checkbox"> 我已实际确认所选车辆的安全及合法使用条件</label><button class="full" onclick="saveBatch()">开放所选车辆</button>`)}\nasync function saveBatch(){try{let ids=[...document.querySelectorAll(\'[name=open-car]:checked\')].map(x=>x.value);let r=await api(\'open_vehicles\',{ids,confirmed:$(\'#confirmed-open\').checked});await refresh();modal(\'开放结果\',`<p>已开放 ${r.opened.length} 辆</p>${r.skipped.map(v=>`<p>${E(label(vby(v.id)))}：${E(v.reason)}</p>`).join(\'\')}`)}catch(e){toast(e.message)}}\n\'\'\'\ns=s.replace(\'webp?v=114\',\'webp?v=115\');js.write_text(s)\n(root/\'static/style.css\').open(\'a\').write(\'\'\'\\n.cal-dots{display:flex;flex-wrap:wrap;gap:3px;justify-content:center;min-height:8px;max-width:100%}.cal-dots i,.cal-legend i{width:6px;height:6px;border-radius:50%;display:inline-block;flex-shrink:0}.cal-legend{display:flex;flex-wrap:wrap;justify-content:center;gap:5px 10px;margin-bottom:10px;font-size:10px;color:#536574}.cal-legend span{display:flex;align-items:center;gap:4px}.dot-project{background:#64748b}.dot-booking{background:#16a34a}.dot-check{background:#0d9488}.dot-insurance{background:#2563eb}.dot-inspection{background:#d97706}.dot-service{background:#9333ea}.dot-safety{background:#dc2626}.cal button.on .cal-dots i{outline:1px solid #fff}.unified-todos{margin-bottom:6px}.unified-todos .todo-toggle{min-height:44px}\\n\'\'\')\nedit(\'static/index.html\', [(\'style.css?v=114\',\'style.css?v=115\'),(\'app.js?v=114\',\'app.js?v=115\')])\n'

def patch(root):
    for f,h in EXPECTED.items():
        if hashlib.sha256((root/f).read_bytes()).hexdigest()!=h:raise RuntimeError("Unexpected V1.1.4 source: "+f)
    oldargv=sys.argv[:]
    try:
        sys.argv=["changes.py",str(root)]
        exec(compile(CHANGES,"changes.py","exec"),{"__name__":"__main__"})
        for f,h in RESULT.items():
            if hashlib.sha256((root/f).read_bytes()).hexdigest()!=h:raise RuntimeError("Patched source mismatch: "+f)
        for f in ("app.py","business.py","worker.py"):compile((root/f).read_text(),f,"exec")
        if shutil.which("node"):subprocess.run(["node","--check",str(root/"static/app.js")],check=True)
    finally:sys.argv=oldargv

def read_url(url):
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(urllib.request.Request(url,headers={'Cache-Control':'no-cache'}),timeout=8) as r:
        return r.read(),r.headers.get('Content-Type','')

def smoke(origin,rel,version):
    raw,_=read_url(origin+'health');assert json.loads(raw)['version']==version, 'Unexpected version via '+origin
    for i in range(1,10):
        data,ct=read_url(origin+'photos/'+str(i)+'.webp?v=115')
        assert 'image/webp' in ct and data==(rel/f'static/photos/{i}.webp').read_bytes(), 'Bad image via '+origin+': '+str(i)
    if version=='1.1.5':
        html,_=read_url(origin);js,_=read_url(origin+'app.js?v=115')
        assert b'app.js?v=115' in html and b'projects?month=' in js and b'calendar?month=' in js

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
        rel=releases/(datetime.datetime.now().strftime('%Y%m%d-%H%M%S')+'-v115')
        shutil.copytree(old,rel,symlinks=True)
        switched=False
        try:
            patch(rel)
            (rel/'v115-previous-release').write_text(str(old)+'\n')
            prepare_release_permissions(rel)
            # Existing server may already fail the public photo path: verify route after switch, not before.
            v,_=read_url(local+'health');assert json.loads(v)['version']=='1.1.4','Wrong live baseline'
            switch(root,rel);switched=True;subprocess.run(['systemctl','restart','enwan-fleet'],check=True)
            for attempt in range(15):
                try:smoke(local,rel,'1.1.5');break
                except Exception:
                    if attempt==14:raise
                    time.sleep(1)
            smoke(public,rel,'1.1.5')
            for service in ('enwan-workbench','enwan-rili','enwan-fleet'):
                subprocess.run(['systemctl','is-active','--quiet',service],check=True)
        except BaseException:
            if switched:
                switch(root,old);subprocess.run(['systemctl','restart','enwan-fleet'],check=False)
                print('Rolled back to',old,file=sys.stderr)
            raise
        print('V1.1.5 installed:',rel,'Previous:',old)
        print('Verified both local and HTTPS /fleet/ image responses; live authorization/notification state unchanged.')

if __name__=='__main__':
    ap=argparse.ArgumentParser();g=ap.add_mutually_exclusive_group(required=True);g.add_argument('--stage',type=pathlib.Path);g.add_argument('--apply',action='store_true');ap.add_argument('--origin');a=ap.parse_args()
    if a.stage:patch(a.stage.resolve(strict=True))
    elif a.origin:apply(a.origin)
    else:ap.error('--apply requires --origin')
