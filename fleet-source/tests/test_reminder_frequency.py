import os,sys,tempfile,pathlib,datetime as dt
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
with tempfile.TemporaryDirectory() as d:
 os.environ.update(FLEET_DATA=d,FLEET_DEMO='1',FLEET_NOTIFY='0')
 import app,worker,maintenance
 clock=dt.datetime(2026,12,13,10,0)
 app.now=lambda:clock;worker.now=app.now
 app.init();worker.generate()
 with app.db() as c:
  rows=c.execute("SELECT * FROM notices WHERE key LIKE 'maint-repeat|%' AND key LIKE '%service:missing%' LIMIT 1").fetchall();assert rows,'Sunday first reminder missing';r=dict(rows[0]);prefix=r['key'].rsplit('|',1)[0]+'|';vid=prefix.split('|')[1].split(':')[0];person=r['person']
  assert worker.valid_notice(c,r)
 with app.db(True) as c:c.execute("UPDATE notices SET state='sent' WHERE key=?",(r['key'],))
 def count():
  with app.db() as c:return c.execute('SELECT COUNT(*) FROM notices WHERE substr(key,1,?)=?',(len(prefix),prefix)).fetchone()[0]
 assert count()==1
 clock+=dt.timedelta(days=1);worker.generate();assert count()==1
 clock+=dt.timedelta(days=2);worker.generate();assert count()==2
 with app.db(True) as c:
  v=app.vehicle(c,vid);v['service_date']='2027-12-01';c.execute('UPDATE vehicles SET data=? WHERE id=?',(app.dump(v),vid))
  for q in c.execute('SELECT * FROM notices WHERE substr(key,1,?)=?',(len(prefix),prefix)):assert not worker.valid_notice(c,q)
 clock+=dt.timedelta(days=4);worker.generate();assert count()==2
 print('PASS Sunday first notification, 72-hour repeat, no duplicate next day, stale notices invalidated on resolution')
