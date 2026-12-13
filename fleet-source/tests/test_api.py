import os,tempfile,pathlib,subprocess,sys,urllib.request,urllib.error,json,time,datetime as dt,threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from zoneinfo import ZoneInfo
ROOT=pathlib.Path(__file__).resolve().parents[1]; now=dt.datetime.now(ZoneInfo('Asia/Shanghai')).replace(tzinfo=None,microsecond=0)
class Schedule(BaseHTTPRequestHandler):
 def do_GET(self):
  if 'session=' not in self.headers.get('Cookie',''):self.send_error(401);return
  d=json.loads((ROOT/'tests/schedule-sample.json').read_text()); b=json.dumps(d).encode(); self.send_response(200);self.end_headers();self.wfile.write(b)
 def log_message(self,*a):pass
with tempfile.TemporaryDirectory() as tmp:
 t=pathlib.Path(tmp);ac=t/'accounts';ac.mkdir();(ac/'users.json').write_text(json.dumps({'users':{'Admin':{'role':'admin'},'Employee':{'role':'viewer'},'Client':{'role':'client'},'Readonly':{'role':'viewer','permissions':{'fleet':'r'}}}}));(ac/'sessions.json').write_text(json.dumps({'sessions':{s:{'name':n,'role':r} for s,n,r in [('admin','Admin','admin'),('emp','Employee','viewer'),('client','Client','client'),('readonly','Readonly','viewer')]}}))
 server=ThreadingHTTPServer(('127.0.0.1',0),Schedule);threading.Thread(target=server.serve_forever,daemon=True).start();port=server.server_address[1];env=os.environ|{'FLEET_ACCOUNT':str(ac),'FLEET_DATA':str(t/'data'),'FLEET_PORT':'19011','FLEET_SCHEDULE':f'http://127.0.0.1:{port}/api/video-schedule/data'};p=subprocess.Popen([sys.executable,'app.py'],cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
 def req(path,body=None,token='admin',expected=200,header=True):
  h={'Cookie':'session='+token};h.update({'X-Fleet-Request':'1'} if header else {});r=urllib.request.Request('http://127.0.0.1:19011/'+path,data=json.dumps(body).encode() if body is not None else None,headers=h)
  try:
   with urllib.request.urlopen(r,timeout=8) as x: status=x.status; raw=x.read()
  except urllib.error.HTTPError as x:status=x.code;raw=x.read()
  assert status==expected,(path,status,expected,raw[:500]);return json.loads(raw) if raw.startswith(b'{') else raw
 try:
  for _ in range(40):
   try:req('health');break
   except OSError:time.sleep(.15)
  req('api/state',token='none',expected=401);req('api/state',token='client',expected=401)
  s=req('api/state');assert len(s['vehicles'])==9 and len(s['documents'])==31 and len(s['history'])==29
  assert len(s['issues'])==2 and all(v['blocked'] for v in s['vehicles']); print('PASS seed/auth')
  employee=req('api/state',token='emp');assert 'documents' not in employee and 'authorized' not in employee['vehicles'][0]
  req('api/doc/'+s['documents'][0]['id'],token='emp',expected=403)
  v=s['vehicles'][4];cfg={**v,'enabled':True,'verified':True,'authorized':['Employee','Admin'],'manager':'Admin'}
  req('api/vehicle',cfg,token='emp',expected=400);req('api/vehicle',cfg,token='readonly',expected=403);req('api/vehicle',cfg,header=False,expected=403);req('api/vehicle',cfg)
  projects=req('api/projects?month=2026-12',token='emp');assert any(x['number'] for a in projects.values() for x in a);assert any(not x['number'] for a in projects.values() for x in a);print('PASS real schedule structure and privileges')
  start=(now-dt.timedelta(minutes=1)).isoformat();end=(now+dt.timedelta(hours=4)).isoformat();b={'vehicle':'5','start':start,'end':end,'office':True};rid=req('api/book',b,token='emp')['id'];req('api/book',b,token='emp',expected=400);req('api/book',b|{'vehicle':'1'},token='emp',expected=400)
  req('api/action',{'id':rid,'action':'start','checked':True},token='emp');req('api/action',{'id':rid,'action':'return','keys':True},token='emp',expected=400);req('api/action',{'id':rid,'action':'return','keys':True,'parking':'公司主楼','charged':True},token='emp');assert next(b for b in req('api/state')['bookings'] if b['id']==rid)['status']=='returned';print('PASS overlap, pickup, EV charging')
  dr=req('api/book',b|{'direct':True,'checked':True},token='emp')['id'];live=next(x for x in req('api/state')['bookings'] if x['id']==dr);assert live['status']=='active' and live['started'];req('api/book',b|{'direct':True,'checked':True},token='emp',expected=400);req('api/action',{'id':dr,'action':'return','keys':True,'charged':True},token='emp',expected=400);req('api/action',{'id':dr,'action':'return','keys':True,'charged':True,'parking':'恩万2号库'},token='emp');state=req('api/state');assert next(v for v in state['vehicles'] if v['id']=='5')['parking']=='恩万2号库';assert next(x for x in state['bookings'] if x['id']==dr)['parking']=='恩万2号库';print('PASS direct start, parking required and persisted')
  future=(now+dt.timedelta(days=1)).isoformat();end2=(now+dt.timedelta(days=3)).isoformat();b2=req('api/book',b|{'start':future,'end':end2},token='emp')['id'];req('api/book',b|{'start':(now+dt.timedelta(days=2)).isoformat(),'end':(now+dt.timedelta(days=4)).isoformat()},token='emp',expected=400);req('api/action',{'id':b2,'action':'cancel'},token='emp'); print('PASS cross-day booking')
  # Real project association: choose future sample project with ID
  pr=next(x for day,items in projects.items() for x in items if day>=now.date().isoformat() and x['number']);r=req('api/book',{'vehicle':'5','day':pr['day'],'uid':pr['uid'],'start':(now+dt.timedelta(hours=5)).isoformat(),'end':(now+dt.timedelta(hours=6)).isoformat()},token='emp')['id'];q=next(b for b in req('api/state')['bookings'] if b['id']==r);assert q['project']['number']==pr['number'];print('PASS project number server validation')
  req('api/issue',{'vehicle':'5','description':'轮胎异常','kind':'安全'},token='emp');req('api/book',b,token='emp',expected=400);iss=next(x for x in req('api/state')['issues'] if x['vehicle']=='5');req('api/close',{'id':iss['id'],'result':'维修','verified':False},expected=400);req('api/close',{'id':iss['id'],'result':'实际检查恢复','verified':True});print('PASS safety stop and resolution')
  req('api/export');subprocess.run([sys.executable,'worker.py','--dry'],cwd=ROOT,env=env,check=True);subprocess.run([sys.executable,'ai_report.py'],cwd=ROOT,env=env,check=True);assert req('api/state')['report']['stats']['vehicles']==9;print('PASS export, dry notification, report')
 finally:p.terminate();p.wait(timeout=5);server.shutdown()
