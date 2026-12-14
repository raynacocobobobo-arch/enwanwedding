"""V1.2.2 regression using synthetic data; no network or production data."""
import os, sys, tempfile, json, datetime as dt
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
with tempfile.TemporaryDirectory() as d:
 os.environ.update(FLEET_DATA=d,FLEET_DEMO='1',FLEET_NOTIFY='0',FLEET_AMAP_KEY='synthetic-key')
 import app,mileage,places,weekly_report,worker
 root=Path(d);seed=root/'seed';seed.mkdir()
 v=dict(id='6',name='演示车',plate='DEMO',kind='ev',location='公司',enabled=True,verified=True,authorized=['演示员工','演示管理员'],manager='演示管理员',problem='',insurance_start='2020-01-01',insurance_end='2099-01-01',inspection_end='2099-01-01',mileage=1000)
 for n,val in [('vehicles',[v]),('docs',[]),('history',[])]: (seed/f'{n}.json').write_text(json.dumps(val))
 clock=dt.datetime(2026,12,7,9);app.now=lambda:clock;worker.now=app.now
 with patch.object(app,'ROOT',root):app.init()
 def fake(path,params):
  if 'place/text' in path:return {'pois':[{'id':i,'name':i,'adcode':'130982','location':f'116.{n},39.1'} for n,i in enumerate(('P1','P2','P3'),1)]}
  if 'direction' in path:return {'route':{'paths':[{'distance':'10000'}]}}
  raise AssertionError(path)
 with patch.object(mileage,'amap',fake):
  results=places.search('测试','任丘市','演示员工')
  with app.db(True) as c:
   try:places.select(c,{'token':results[0]['token'],'favorite':True},'演示员工');raise AssertionError('favorite permission bypass')
   except ValueError:pass
   a,b,x=[places.select(c,{'token':r['token']},'演示员工')['ref'] for r in results];places.add_favorite(c,a,'演示管理员')
   v=app.vehicle(c,'6');v['parking_ref']=a;c.execute('UPDATE vehicles SET data=? WHERE id=?',(app.dump(v),'6'))
   mileage.reading(c,v,'演示管理员','weekly',1000)
   try:mileage.prepare(c,v,'bad','演示员工',1000,b,x);raise AssertionError('origin bypass')
   except ValueError:pass
   assert not c.execute("SELECT 1 FROM mileage_readings WHERE booking='bad'").fetchone()
  for n in range(3):
   bid='trip'+str(n);clock+=dt.timedelta(hours=3)
   with app.db(True) as c:
    v=app.vehicle(c,'6');km=1000+n*30;start=app.stamp();end=(clock+dt.timedelta(hours=1)).isoformat();c.execute('INSERT INTO bookings(id,vehicle,person,start,end,project,status,started,returned,created) VALUES(?,?,?,?,?,?,?,?,?,?)',(bid,'6','演示员工',start,end,app.dump({'name':'日常办公'}),'returned',start,end,start))
    mileage.prepare(c,v,bid,'演示员工',km,b,a);clock+=dt.timedelta(hours=1);mileage.finish(c,v,{'id':bid},'演示员工',km+30,a,x if n==0 else '')
  with patch.object(mileage,'amap',side_effect=mileage.MapTemporary('offline')):mileage.process_routes()
  with app.db(True) as c:
   r=dict(c.execute("SELECT * FROM mileage_route_details WHERE booking='trip0'").fetchone());assert r['status']=='pending' and r['attempts']==1 and r['retry_at'];assert json.loads(r['destinations'])==[b] and json.loads(r['extra'])==[x]
  clock+=dt.timedelta(hours=1);mileage.process_routes()
  with app.db(True) as c:
   assert c.execute("SELECT status FROM mileage_routes WHERE booking='trip0'").fetchone()[0]=='excess';assert c.execute("SELECT 1 FROM issues WHERE id='mileage-trip0-extra' AND status='open'").fetchone()
   v=app.vehicle(c,'6');mileage.prepare(c,v,'lower','演示员工',1090,b,a);mileage.finish(c,v,{'id':'lower'},'演示员工',1050,a);assert app.vehicle(c,'6')['mileage']==1090;assert mileage.latest(c,'6')['km']==1090
   # Same core column count as V1.2.1, so a legacy INSERT still works after migration.
   assert len(c.execute('PRAGMA table_info(mileage_readings)').fetchall())==9
   assert len(c.execute('PRAGMA table_info(mileage_routes)').fetchall())==9
  clock=dt.datetime(2026,12,14,9)
  with app.db(True) as c:
   r=weekly_report.report(c);assert r['trips']==3 and r['km']==90 and r['excess']==24 and r['recommendations'][0]['poi']=='P2' and r['recommendations'][0]['count']==3,r
   places.add_favorite(c,b,'演示管理员');assert not weekly_report.report(c)['recommendations']
   assert not places.recent(c,'other')
  worker.generate();worker.generate()
  with app.db() as c:assert c.execute("SELECT count(*) FROM notices WHERE key LIKE 'weekly-report:%'").fetchone()[0]==1
  clock=dt.datetime(2026,12,18,9);worker.generate();worker.generate()
  with app.db() as c:assert c.execute("SELECT count(*) FROM notices WHERE key LIKE 'weekly-check:%'").fetchone()[0]==1
 print('PASS locked origin, immutable original, extra review, rejected lower reading, retry, POI recommendation, weekly dedup and rollback-compatible schema')
