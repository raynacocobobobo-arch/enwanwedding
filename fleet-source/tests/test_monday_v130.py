"""Synthetic Monday check and reminder regression; never sends WeCom messages."""
import os,sys,tempfile,datetime as dt
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
with tempfile.TemporaryDirectory() as tmp:
 os.environ.update(FLEET_DATA=tmp,FLEET_DEMO='1',FLEET_NOTIFY='0')
 import app,mileage,worker,maintenance
 with app.db() as c:
  c.execute('CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT)');c.execute("INSERT INTO settings VALUES('seeded','1')")
 app.init();clock=dt.datetime(2026,12,14,9);app.now=lambda:clock;worker.now=app.now
 with app.db(True) as c:
  for i,kind in enumerate(['truck','truck','truck','car','ev','ev','car','bike','bike'],1):
   v=dict(id=str(i),name='Test'+str(i),plate='DEMO',kind=kind,manager='演示管理员',enabled=(i==6),verified=True,location='',mileage=1000,insurance_start='2020-01-01',insurance_end='2099-01-01',inspection_end='2099-01-01');c.execute('INSERT INTO vehicles VALUES(?,?)',(v['id'],app.dump(v)))
  vs=app.vehicles(c);assert sum(mileage.weekly_required(c,v) for v in vs)==7
  assert all(mileage.weekly_due(c,v)=='2026-12-14' for v in vs if mileage.weekly_required(c,v))
  assert len([e for e in maintenance.events(c,'2026-12') if e['kind']=='mileage' and e['date']=='2026-12-14' and e['phase']=='due'])==7
 worker.generate();worker.generate()
 with app.db(True) as c:
  rows=c.execute("SELECT * FROM notices WHERE key LIKE 'weekly-check:%'").fetchall();assert len(rows)==1 and '7 辆' in rows[0]['message'];assert worker.valid_notice(c,rows[0])
  mileage.reading(c,app.vehicle(c,'1'),'演示管理员','weekly',1020);assert mileage.weekly_due(c,app.vehicle(c,'1'))=='2026-12-21';assert c.execute("SELECT 1 FROM issues WHERE kind='里程' AND vehicle='1' AND status='open'").fetchone()
 clock=dt.datetime(2026,12,15,9);worker.generate()
 with app.db(True) as c:
  assert mileage.weekly_due(c,app.vehicle(c,'2'))=='2026-12-14'
  assert any(e['kind']=='mileage' and e['vehicle']=='2' and e['phase']=='overdue' and e['date']=='2026-12-15' for e in maintenance.events(c,'2026-12'))
  for i in range(2,8):mileage.reading(c,app.vehicle(c,str(i)),'演示管理员','weekly',1000)
  assert not worker.valid_notice(c,c.execute("SELECT * FROM notices WHERE key LIKE 'weekly-check:%'").fetchone())
 clock=dt.datetime(2026,12,21,9);worker.generate()
 with app.db() as c:assert c.execute("SELECT count(*) FROM notices WHERE key LIKE 'weekly-check:%'").fetchone()[0]==2
 print('PASS: Monday, all seven motor vehicles including disabled, bike exemption, discrepancy warning, pending after Monday, one reminder/week, next Monday')
