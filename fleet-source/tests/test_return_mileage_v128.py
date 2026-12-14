"""Synthetic database only: no production writes or actual AMap calls."""
import os,sys,tempfile,json
from pathlib import Path
from unittest.mock import patch
with tempfile.TemporaryDirectory() as tmp:
 os.environ['FLEET_DATA']=tmp;os.environ['FLEET_AMAP_KEY']='test-key';sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
 import app,mileage,places
 with app.db() as c:
  c.executescript('''CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT);CREATE TABLE vehicles(id TEXT PRIMARY KEY,data TEXT);CREATE TABLE issues(id TEXT PRIMARY KEY,vehicle TEXT,kind TEXT,description TEXT,reporter TEXT,created TEXT,status TEXT,result TEXT,closed TEXT);CREATE TABLE audit(id INTEGER PRIMARY KEY,at TEXT,person TEXT,action TEXT,detail TEXT);CREATE TABLE bookings(id TEXT PRIMARY KEY,vehicle TEXT,person TEXT,status TEXT DEFAULT 'returned');''')
  c.execute("CREATE TABLE policies(vehicle TEXT,kind TEXT,starts TEXT,ends TEXT)")
  mileage.init(c);places.init(c);v={'id':'1','kind':'car','mileage':1000};c.execute('INSERT INTO vehicles VALUES(?,?)',('1',app.dump(v)))
  for i in range(1,6):c.execute('INSERT INTO bookings(id,vehicle,person) VALUES(?,?,?)',(str(i),'1','A'))
  a=places.select(c,{'token':places.token(dict(poi='A',name='A',address='A',location='116.1,39.1'),'A')},'A')['ref'];b=places.select(c,{'token':places.token(dict(poi='B',name='B',address='B',location='116.2,39.2'),'A')},'A')['ref'];v['parking_ref']=a
  mileage.prepare(c,v,'1','A',None,b,a);assert c.execute('SELECT source FROM mileage_start_baselines WHERE booking="1"').fetchone()[0]=='legacy'
  assert mileage.latest(c,'1') is None
  mileage.finish(c,v,{'id':'1'},'A',1030,a);assert c.execute('SELECT status FROM mileage_routes WHERE booking="1"').fetchone()[0]=='unverified'
  mileage.prepare(c,v,'2','A',999999,b,a);assert c.execute('SELECT km FROM mileage_start_baselines WHERE booking="2"').fetchone()[0]==1030
  assert not c.execute('SELECT 1 FROM mileage_readings WHERE booking="2"').fetchone()
  try:mileage.finish(c,v,{'id':'2'},'A',None,a);raise AssertionError('missing return reading accepted')
  except ValueError:pass
  mileage.finish(c,v,{'id':'2'},'A',1060,a);assert c.execute('SELECT actual_km FROM mileage_routes WHERE booking="2"').fetchone()[0]==30
  mileage.prepare(c,v,'3','A',None,b,a);mileage.finish(c,v,{'id':'3'},'A',1000,a);assert mileage.latest(c,'1')['km']==1060
  # Old active booking with real start remains compatible.
  mileage.reading(c,v,'A','start',1060,'4');c.execute('INSERT INTO mileage_routes VALUES(?,?,?,?,?,?,?,?,?)',('4',a,app.dump([b]),None,'open',None,None,'',app.stamp()));mileage.finish(c,v,{'id':'4'},'A',1070,a);assert c.execute('SELECT actual_km FROM mileage_routes WHERE booking="4"').fetchone()[0]==10
  mileage.prepare(c,v,'5','A',None,b,a);mileage.reading(c,v,'Admin','weekly',1075,active=True);mileage.finish(c,v,{'id':'5'},'A',1080,a);assert c.execute('SELECT actual_km FROM mileage_routes WHERE booking="5"').fetchone()[0]==10
 with patch.object(mileage,'amap',lambda *a,**k:{'route':{'paths':[{'distance':'10000'}]}}):
  assert mileage.estimate({'origin':a,'destinations':json.dumps([b]),'parking':a})==20000
  mileage.process_routes()
  with app.db() as c:
   assert c.execute('SELECT status FROM mileage_routes WHERE booking="2"').fetchone()[0]=='excess'
   assert c.execute('SELECT status FROM mileage_routes WHERE booking="4"').fetchone()[0]=='normal'
 print('PASS: no departure input; frozen baseline; missing return rejected; first baseline; lower reading; old active booking; weekly check mid-trip; route estimate and excess')
