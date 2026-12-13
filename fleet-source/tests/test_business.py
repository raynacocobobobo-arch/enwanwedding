# Extend the real HTTP regression harness; use only isolated temporary data.
from pathlib import Path
source=Path(__file__).with_name('test_api.py').read_text()
source=source.replace("'Client':{'role':'client'}", "'Finance':{'role':'viewer'},'Client':{'role':'client'}").replace("('client','Client','client')", "('fin','Finance','viewer'),('client','Client','client')").replace("'FLEET_ACCOUNT':str(ac)", "'FLEET_FINANCE_USERS':'Finance','FLEET_ACCOUNT':str(ac)")
extra='''
  import base64,sqlite3
  # Authorised driver handover, exact time intervals and access control.
  live_id=req('api/book',b|{'direct':True,'checked':True},token='emp')['id'];time.sleep(1.1)
  req('api/handover',{'id':live_id,'person':'Admin'},token='readonly',expected=403)
  req('api/handover',{'id':live_id,'person':'Admin'},token='emp')
  live=next(x for x in req('api/state')['bookings'] if x['id']==live_id);assert live['driver']=='Admin' and len(live['drivers'])==2
  req('api/action',{'id':live_id,'action':'return','keys':True,'charged':True,'parking':'公司主楼'},token='emp',expected=400)
  req('api/action',{'id':live_id,'action':'return','keys':True,'charged':True,'parking':'公司主楼'})
  # A synthetic historical driving interval on a real seeded vehicle, isolated from production.
  with sqlite3.connect(t/'data/fleet.sqlite') as c:
   day=(now-dt.timedelta(days=2)).date().isoformat();project=json.dumps({'name':'测试项目','number':'TEST001'})
   c.execute("INSERT INTO bookings(id,vehicle,person,start,end,project,status,started,returned,created) VALUES(?,?,?,?,?,?,?,?,?,?)",('test-history','5','Employee',day+'T08:00:00',day+'T17:00:00',project,'returned',day+'T08:00:00',day+'T17:00:00',day+'T08:00:00'))
   c.executemany("INSERT INTO drivers VALUES(?,?,?,?,?,?,?)",[('driver1','test-history','Employee',day+'T08:00:00',day+'T08:00:00','Employee',1),('driver2','test-history','Admin',day+'T12:00:00',day+'T12:00:00','Employee',1)])
  v=next(v for v in req('api/state')['vehicles'] if v['id']=='5');raw=f"{v['plate']} 于{day} 10:35 违反禁止标线指示，罚款100元";draft=req('api/violation_preview',{'raw':raw})['draft'];assert draft['vehicle']=='5' and draft['amount']=='100' and draft['when']==day+'T10:35:00'
  viol={'action':'create','kind':'violation','vehicle':'5','raw':raw,'when':draft['when'],'description':'违反禁止标线指示','amount':'100'}
  cid=req('api/case',viol)['id'];k=next(k for k in req('api/state')['cases'] if k['id']==cid);assert k['data']['assigned']=='Employee' and k['status']=='driver_confirm' and k['data']['matches'][0]['project']['number']=='TEST001'
  req('api/case',viol,expected=400);req('api/case',{'id':cid,'action':'confirm'},expected=400);req('api/case',{'id':cid,'action':'confirm'},token='emp')
  # minimal genuine PNG bytes, only file signature validation is asserted here
  file={'name':'凭证.png','data':base64.b64encode(bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000b49444154789c636000020000050001a5f645400000000049454e44ae426082')).decode()}
  req('api/case',{'id':cid,'action':'proof','file':file},token='emp');req('api/case',{'id':cid,'action':'finish','verified':True,'reason':'官方凭证已核实'})
  k=next(k for k in req('api/state')['cases'] if k['id']==cid);assert k['status']=='closed' and (t/'data'/k['data']['archive']/'manifest.json').exists()
  for when,target in [(day+'T13:00:00','Admin'),(day,'')]:
   i=req('api/case',viol|{'when':when,'description':'测试其他违法','amount':'10'})['id'];z=next(k for k in req('api/state')['cases'] if k['id']==i);assert z['data']['assigned']==target
  print('PASS driver change, unique trace, date-only ambiguity, evidence and archive')
  a=req('api/state')['custody'];bank=next(r for r in a if r['status']=='抵押在银行');due=(now+dt.timedelta(days=1)).isoformat();req('api/custody',{'id':bank['id'],'action':'lend','person':'Employee','due':due},expected=400)
  asset='reg-1';req('api/custody',{'id':asset,'action':'locate','location':'财务柜A','finance':True},token='emp',expected=400);req('api/custody',{'id':asset,'action':'locate','location':'财务柜A','finance':True});req('api/custody',{'id':asset,'action':'lend','person':'Employee','due':due});req('api/custody',{'id':asset,'action':'lend','person':'Employee','due':due},expected=400);req('api/custody',{'id':asset,'action':'return','location':'财务柜B'});assert next(r for r in req('api/state')['custody'] if r['id']==asset)['location']=='财务柜B';print('PASS custody permissions, mortgage, lend and return')
  expense={'action':'create','kind':'expense','vehicle':'5','booking':'test-history','category':'充电','amount':'58.60','date':day,'file':file};eid=req('api/case',expense,token='emp')['id'];req('api/case',{'id':eid,'action':'finish','verified':True},token='emp',expected=400);req('api/case',{'id':eid,'action':'finish','verified':True});e=next(k for k in req('api/state')['cases'] if k['id']==eid);assert e['data']['project']['number']=='TEST001' and e['status']=='closed';eid2=req('api/case',expense,token='emp')['id'];req('api/case',{'id':eid2,'action':'finish','verified':True},expected=400);print('PASS expense permission, project linkage, duplicate warning, archive')
  ins=req('api/case',{'action':'create','kind':'insurance','vehicle':'5','policy_kind':'交强险','file':file})['id'];req('api/case',{'id':ins,'action':'finish','verified':True,'number':'TEST-POLICY','starts':(now-dt.timedelta(days=1)).isoformat(),'ends':(now+dt.timedelta(days=365)).isoformat(),'premium':'1000'});assert next(k for k in req('api/state')['cases'] if k['id']==ins)['status']=='closed';print('PASS insurance verification and archive')

  # Local data remains independent of the current release and accessible to authorised finance.
  import hashlib
  assert len(list((t/'data/docs').iterdir()))==31
  fin=req('api/state',token='fin');assert fin['finance'] and len(fin['documents'])==31
  initial=fin['documents'][0];assert req('api/doc/'+initial['id'],token='fin')==(t/'data/docs'/initial['id']).read_bytes()
  for d in fin['documents']:
   if d['id'].endswith('.webp'):assert req('api/doc/'+d['id'],token='fin')==(t/'data/docs'/d['id']).read_bytes()
  print('PASS WebP financial downloads')
  import io
  from PIL import Image
  raw=io.BytesIO();Image.new('RGB',(3000,1800),'white').save(raw,'PNG');pic=base64.b64encode(raw.getvalue()).decode()
  req('api/doc',{'vehicle':'5','name':'财务测试.png','data':pic},token='fin')
  doc=next(x for x in req('api/state',token='fin')['documents'] if x['name']=='财务测试.webp');assert Image.open(io.BytesIO(req('api/doc/'+doc['id'],token='fin'))).size==(2400,1440)
  raw=io.BytesIO();Image.new('RGB',(800,500),'gray').save(raw,'PNG');newpic=base64.b64encode(raw.getvalue()).decode()
  req('api/doc',{'vehicle':'5','name':'新证件.png','data':newpic,'replace':doc['id'],'confirmed':False},token='fin',expected=400)
  req('api/doc',{'vehicle':'6','name':'新证件.png','data':newpic,'replace':doc['id'],'confirmed':True},token='fin',expected=400)
  old=doc['id'];req('api/doc',{'vehicle':'5','name':'新证件.png','data':newpic,'replace':old,'confirmed':True},token='fin');assert not (t/'data/docs'/old).exists();doc=next(x for x in req('api/state',token='fin')['documents'] if x['name']=='新证件.webp');assert doc['review']==0
  req('api/doc',{'vehicle':'5','name':'损坏.png','data':base64.b64encode(b'\\x89PNGbad').decode(),'replace':doc['id'],'confirmed':True},token='fin',expected=400);assert (t/'data/docs'/doc['id']).exists()
  print('PASS image WebP conversion, explicit replacement, cross-vehicle and invalid file protection')
  req('api/doc/'+doc['id'],token='emp',expected=403);req('api/doc',{'vehicle':'5','name':'无权.png','data':file['data']},token='emp',expected=400)
  case=next(k for k in req('api/state',token='fin')['cases'] if k['id']==eid);ev=case['files'][0]['id'];assert req('api/evidence/'+ev,token='fin')==base64.b64decode(file['data']);req('api/evidence/'+ev,token='readonly',expected=403)
  with sqlite3.connect(t/'data/fleet.sqlite') as c:
   ep,sha=c.execute('SELECT local_path,sha FROM evidence WHERE id=?',(ev,)).fetchone()
  archived=t/'data'/case['data']['archive']/(sha+'.png');original=archived.read_bytes()
  # Closed cases read the actual archive, not a possibly stale staging copy.
  archived.write_bytes(b'corrupt');req('api/evidence/'+ev,token='fin',expected=400);archived.write_bytes(original)
  dest=subprocess.check_output([sys.executable,'local_storage.py','backup',str(t/'data'),str(t/'backups')],cwd=ROOT,text=True).strip();dest=pathlib.Path(dest)
  counts=json.loads(subprocess.check_output([sys.executable,'local_storage.py','verify',str(dest)],cwd=ROOT,text=True));assert counts['documents']==32 and counts['closed_archives']==3 and (dest/'docs'/doc['id']).exists()
  # Restore test to an isolated data directory, independent of bundled seed files.
  import shutil
  restore=t/'restored';shutil.copytree(dest,restore);assert json.loads(subprocess.check_output([sys.executable,'local_storage.py','verify',str(restore)],cwd=ROOT,text=True))==counts
  print('PASS local original migration, finance upload and download, archive integrity, consistent backup and restore')
'''
source=source.replace(" finally:p.terminate()",extra+" finally:p.terminate()")
exec(compile(source,__file__,'exec'))
