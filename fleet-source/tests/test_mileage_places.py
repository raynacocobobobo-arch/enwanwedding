"""Synthetic provider responses; never contacts AMap or production."""
import os, sys, tempfile, json
from pathlib import Path
from unittest.mock import patch
with tempfile.TemporaryDirectory() as tmp:
 os.environ['FLEET_DATA']=tmp;os.environ['FLEET_AMAP_KEY']='synthetic-test-key';sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
 import app,mileage,places
 with app.db() as c:
  c.executescript('''CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT);CREATE TABLE vehicles(id TEXT PRIMARY KEY,data TEXT);CREATE TABLE issues(id TEXT PRIMARY KEY,vehicle TEXT,kind TEXT,description TEXT,reporter TEXT,created TEXT,status TEXT,result TEXT,closed TEXT);CREATE TABLE audit(id INTEGER PRIMARY KEY,at TEXT,person TEXT,action TEXT,detail TEXT);CREATE TABLE bookings(id TEXT PRIMARY KEY,vehicle TEXT,person TEXT,status TEXT DEFAULT 'returned');''')
  mileage.init(c);places.init(c);c.execute("CREATE TABLE policies(vehicle TEXT,kind TEXT,starts TEXT,ends TEXT)")
  v=dict(id='6',kind='ev',parking='主楼',mileage=1000);c.execute('INSERT INTO vehicles VALUES(?,?)',('6',app.dump(v)))
 def fake(path,params):
  if 'place/text' in path:
   return {'pois':[{'id':'S1','name':'地点一','location':'116.1,39.1','adcode':'110101','cityname':'北京市','address':'测试地址'},{'id':'S2','name':'地点二','location':'116.2,39.2','adcode':'110102'},{'name':'模糊地名','location':[]}]}
  if 'direction' in path:return {'route':{'paths':[{'distance':'10000'}]}}
  raise AssertionError(path)
 with patch.object(mileage,'amap',fake):
  results=places.search('测试','北京市','A');assert len(results)==2
  with app.db(True) as c:
   try:places.select(c,{'token':results[0]['token']},'B');raise AssertionError('token owner not checked')
   except ValueError:pass
   p=places.select(c,{'token':results[0]['token'],'favorite':True},'A',True);q=places.select(c,{'token':results[1]['token']},'A');v['parking_ref']=p['ref']
   assert places.favorites(c)==[p];assert places.snapshot(c,p['ref'])==p['ref'];assert places.get(c,q['ref'])['location']=='116.200000,39.200000'
   mileage.reading(c,v,'Admin','weekly',1000);c.execute('INSERT INTO bookings(id,vehicle,person) VALUES(?,?,?)',('b1','6','A'))
   mileage.prepare(c,v,'b1','A',1005,q['ref']);mileage.finish(c,v,{'id':'b1'},'A',1030,p['ref'])
  with app.db() as c:
   row=dict(c.execute('SELECT * FROM mileage_routes').fetchone());assert row['actual_km']==25;assert row['origin']==p['ref'];assert json.loads(row['destinations'])==[q['ref']];assert mileage.estimate(row)==20000
  mileage.process_routes()
  with app.db(True) as c:
   assert c.execute('SELECT status FROM mileage_routes').fetchone()[0]=='excess'
   assert c.execute("SELECT count(*) FROM issues WHERE kind='里程'").fetchone()[0]==2
   mileage.reading(c,v,'Admin','weekly',1038);assert mileage.latest(c,'6')['km']==1038;assert mileage.latest(c,'6','weekly')['km']==1038
   assert c.execute("SELECT count(*) FROM issues WHERE kind='里程'").fetchone()[0]==3
   assert mileage.weekly_due(c,v)>app.now().date().isoformat()
  try:mileage.estimate(row|{'parking':'未定位'});raise AssertionError('unknown parking accepted')
  except ValueError:pass
 print('PASS place selection, admin favorite, signed ownership, coordinate snapshots, actual/expected mileage, 10% excess, unrecorded mileage, weekly discrepancy, missing parking')
