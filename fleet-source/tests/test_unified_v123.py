"""Synthetic V1.1 interface contract test; never imports production account data."""
import os,sys,tempfile,json,datetime as dt,base64
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
with tempfile.TemporaryDirectory() as tmp:
 p=Path(tmp);os.environ.update(FLEET_DATA=str(p/'data'),FLEET_ACCOUNT=str(p/'account'),FLEET_DEMO='0',FLEET_NOTIFY='0',FLEET_PERMISSIONS_PATH=str(p/'auth'))
 (p/'account').mkdir();(p/'auth').mkdir()
 (p/'auth/enwan_auth.py').write_text('import json\ndef read_db(p):\n return json.load(open(p))\ndef allowed(db,name,key,write=False):\n return db["users"][name].get("permissions",{}).get(key)=="rw"\n')
 (p/'auth/registry.py').write_text('REGISTRY={"fleet":{},"fleet-admin":{},"fleet-finance":{}}\n')
 def user(role='viewer',**perms):return {'role':role,'permissions':{'fleet':'rw',**perms}}
 users={'manager':user(**{'fleet-admin':'rw'}),'finance':user(**{'fleet-finance':'rw'}),'root':user('admin',**{'fleet-admin':'rw'}),'worker':user(),'client':user('client'),'disabled':dict(user(),enabled=False),'missing':{'role':'admin'},'reader':user(**{'fleet':'r'})}
 (p/'account/users.json').write_text(json.dumps({'users':users}));(p/'account/sessions.json').write_text(json.dumps({'sessions':{n:{'name':n} for n in users}}))
 import app,business,weekly_report,worker,maintenance
 def ident(n):return app.identity('session='+n)
 assert ident('manager')['admin'] and not business.finance(ident('manager'))
 assert business.finance(ident('finance')) and not ident('finance')['admin']
 assert business.finance(ident('root')) and ident('root')['real_admin']
 assert ident('client')['write'] and not ident('reader')['write'] and ident('missing') is None and ident('disabled') is None
 assert set(app.role_members('finance'))=={'finance','root'} and set(weekly_report.admins())=={'manager','root'}
 with app.db() as c:c.execute('CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT)');c.execute("INSERT INTO settings VALUES('seeded','1')")
 app.init();v={'id':'1','name':'Test','plate':'TEST','kind':'ev','manager':'manager','insurance_start':'2020-01-01','insurance_end':'2099-01-01','inspection_end':'2099-01-01','location':'','enabled':True,'verified':True,'authorized':[]}
 with app.db(True) as c:
  c.execute('INSERT INTO vehicles VALUES(?,?)',('1',app.dump(v)))
  body={'action':'create','kind':'expense','vehicle':'1','category':'停车','file':{'name':'test.pdf','data':base64.b64encode(b'%PDF-test').decode()}}
  for n in ['manager','worker','client']:
   try:business.mutate(c,'/api/case',ident(n),body);raise AssertionError('expense created without finance')
   except ValueError:pass
  k=business.mutate(c,'/api/case',ident('finance'),body)['id']
  assert k not in [r['id'] for r in business.state(c,ident('manager'))['cases']]
  assert k in [r['id'] for r in business.state(c,ident('finance'))['cases']]
  assert 'expense' not in weekly_report.report(c,include_finance=False)
  assert '已归档费用' not in worker.weekly_message(weekly_report.report(c),'manager')
  assert '已归档费用' in worker.weekly_message(weekly_report.report(c),'root')
  s=app.now();e=s+dt.timedelta(hours=1);pr={'name':'Project','number':'123'}
  for _ in range(2):app.booking_notice(c,'synthetic',v,'worker',s,e,pr,True)
  assert c.execute("SELECT COUNT(*) FROM notices WHERE key='book:synthetic:manager'").fetchone()[0]==1
  with patch.dict(os.environ,{'FLEET_REMINDER_OWNER':'finance'}):assert app.booking_recipients(dict(v,manager='missing'))==['finance']
  with patch.dict(os.environ,{'FLEET_REMINDER_OWNER':'disabled'}):assert app.booking_recipients(dict(v,manager='missing'))==['root']
  event={'id':'test:attention:'+app.now().date().isoformat(),'vehicle':'1','date':app.now().date().isoformat(),'phase':'attention','kind':'check','unverified':True,'title':'Missing data'}
  row={'key':worker.repeat_key(event,'manager')+event['date'],'person':'manager'}
  with patch.object(maintenance,'events',return_value=[event]):assert not worker.valid_notice(c,row)
 with patch.object(maintenance,'events',return_value=[event]):worker.generate()
 with app.db() as c:assert c.execute("SELECT COUNT(*) FROM notices WHERE key LIKE 'maint%'").fetchone()[0]==0
 print('PASS unified role contract, disabled/missing permissions, finance visibility, weekly amounts, booking routing/dedup, unverified notice suppression')
