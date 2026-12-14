"""HTTP regression with synthetic users and vehicle, no production data."""
import os,sys,tempfile,subprocess,shutil,json,urllib.request,urllib.error,datetime as dt,time,socket,sqlite3
from pathlib import Path
from zoneinfo import ZoneInfo
ROOT=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as temp:
 t=Path(temp);app=t/'app';shutil.copytree(ROOT,app,ignore=shutil.ignore_patterns('__pycache__','seed','data'));(app/'seed').mkdir()
 v=dict(id='6',name='演示车',plate='DEMO',kind='ev',location='公司',enabled=True,verified=True,authorized=['A','B','Admin'],manager='Admin',problem='',insurance_start='2020-01-01',insurance_end='2099-01-01',inspection_end='2099-01-01')
 for n,val in [('vehicles',[v]),('docs',[]),('history',[])]: (app/'seed'/f'{n}.json').write_text(json.dumps(val))
 ac=t/'account';ac.mkdir();(ac/'users.json').write_text(json.dumps({'users':{n:{'role':'admin' if n=='Admin' else 'viewer','permissions':({'fleet':'rw','fleet-admin':'rw','fleet-finance':'rw'} if n=='Admin' else {'fleet':'rw'})} for n in ['A','B','C','Admin']}}));(ac/'sessions.json').write_text(json.dumps({'sessions':{n:{'name':n} for n in ['A','B','C','Admin']}}))
 auth=t/'auth';auth.mkdir();(auth/'enwan_auth.py').write_text('import json\ndef read_db(p):\n return json.load(open(p))\ndef allowed(db,name,key,write=False):\n return db["users"][name].get("permissions",{}).get(key)=="rw"\n');(auth/'registry.py').write_text('REGISTRY={"fleet":{},"fleet-admin":{},"fleet-finance":{}}\n')
 with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
 env=os.environ|{'FLEET_DATA':str(t/'data'),'FLEET_ACCOUNT':str(ac),'FLEET_PORT':str(port),'FLEET_DEMO':'0','FLEET_PERMISSIONS_PATH':str(auth),'FLEET_NOTIFY':'0','FLEET_RECOGNITION_ENABLE':'0'}
 p=subprocess.Popen([sys.executable,'app.py'],cwd=app,env=env,stderr=subprocess.PIPE)
 def req(path,body=None,who='Admin',status=200):
  r=urllib.request.Request(f'http://127.0.0.1:{port}/'+path,data=json.dumps(body).encode() if body is not None else None,headers={'Cookie':'session='+who,'X-Fleet-Request':'1'})
  try:
   with urllib.request.urlopen(r,timeout=5) as q:actual=q.status;raw=q.read()
  except urllib.error.HTTPError as e:actual=e.code;raw=e.read()
  assert actual==status,(path,actual,status,raw);return json.loads(raw)
 def vehicle(who='Admin'):return req('api/state',who=who)['vehicles'][0]
 def booking(who='Admin'):return next(b for b in req('api/state',who=who)['bookings'] if b['id']==bid)
 def now():return dt.datetime.now(ZoneInfo('Asia/Shanghai')).replace(tzinfo=None,microsecond=0)
 def plan(direct=False):return dict(vehicle='6',office=True,purpose='搬运设备',direct=direct,checked=direct,mileage=None,start=(now()+dt.timedelta(minutes=5)).isoformat(),end=(now()+dt.timedelta(hours=2)).isoformat())
 def act(id,a,who='A',status=200,**kw):return req('api/action',dict(id=id,action=a,mileage=kw.pop('mileage',100),**kw),who,status)
 try:
  for _ in range(40):
   try:req('health');break
   except OSError:time.sleep(.1)
  assert req('health')['version']=='1.2.9';assert vehicle()['key_status']=='unknown'
  req('api/key_setup',dict(vehicle='6',home='柜06',location='柜06'),'A',400)
  req('api/key_setup',dict(vehicle='6',home='柜06',location='柜06'))
  assert vehicle('A')['key_location']=='柜06' and vehicle('C')['key_location']==''
  for bad in (None,'','日常办公','其他','   '):req('api/book',plan()|{'purpose':bad},'A',400)
  bid=req('api/book',plan(), 'A')['id'];assert booking()['project']['name']=='搬运设备';assert vehicle('A')['key_status']=='stored';act(bid,'cancel')
  bid=req('api/book',plan(True),'A')['id'];assert vehicle('B')['key_holder']=='A' and vehicle('C')['key_holder']==''
  req('api/key_setup',dict(vehicle='6',home='柜06',location='柜06'),status=400)
  req('api/key_missing',dict(vehicle='6',reason='未找到'),'B',400)
  time.sleep(1.1);req('api/handover',dict(id=bid,person='B'),'A');assert vehicle('A')['key_holder']=='B'
  act(bid,'return','A',400,keys=True,parking='公司',charged=True,key_location='柜06')
  act(bid,'return','B',400,keys=True,parking='公司',charged=True,key_location='')
  act(bid,'return','B',400,mileage=None,keys=True,parking='库房',charged=True,key_location='库房钥匙柜');assert booking()['status']=='active' and vehicle()['key_holder']=='B'
  act(bid,'return','B',keys=True,parking='库房',charged=True,key_location='库房钥匙柜')
  assert vehicle()['key_location']=='库房钥匙柜' and vehicle()['key_home']=='柜06' and vehicle()['parking']=='库房'
  assert booking()['key_location']=='库房钥匙柜' and booking('C')['key_location']==''
  bid=req('api/book',plan(True),'A')['id'];act(bid,'return','A',keys=False,key_missing=True,key_reason='钥匙遗失',parking='公司',charged=True)
  assert vehicle()['key_status']=='missing' and '钥匙' in vehicle()['blocked'];assert booking()['status']=='returned';assert booking()['key_location']=='未归还/找不到'
  issue=vehicle()['key_issue_id'];req('api/book',plan(True),'B',400)
  subprocess.run([sys.executable,'-c','import worker; worker.generate()'],cwd=app,env=env,check=True)
  with sqlite3.connect(t/'data/fleet.sqlite') as c:
   assert {r[0] for r in c.execute("SELECT person FROM notices WHERE key LIKE ?",('issue:'+issue+':%',))}=={'A','Admin'}
  req('api/close',dict(id=issue,result='未确认',verified=True),status=400)
  req('api/key_missing',dict(vehicle='6',reason='仍未找到'),'B');assert vehicle()['key_issue_id']==issue
  req('api/key_setup',dict(vehicle='6',home='柜06',location=''));assert vehicle()['key_status']=='missing'
  req('api/key_setup',dict(vehicle='6',home='柜06',location='柜06'));assert vehicle()['key_status']=='stored' and not vehicle()['blocked'];assert next(x for x in req('api/state')['issues'] if x['id']==issue)['status']=='closed'
  bid=req('api/book',plan(True),'A')['id'];act(bid,'return','A',keys=True,parking='公司',charged=True);assert vehicle()['key_status']=='unknown' # cached old client cannot falsely claim a location
  print('PASS HTTP: initial unknown, fixed slot, reservation, direct start, handover, permissions, return history, missing key block, dedup, confirmed recovery, old client')
 finally:
  p.terminate();p.wait(timeout=5);err=p.stderr.read().decode();print(err) if err else None
