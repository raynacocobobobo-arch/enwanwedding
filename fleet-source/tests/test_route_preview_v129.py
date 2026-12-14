import os,sys,json,io
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import mileage,app
row={'origin':'A','destinations':json.dumps(['B']),'parking':'A'}
loc={'A':'116.100000,39.100000','B':'116.200000,39.200000'}
def fake(path,p):
 a,b=p['origin'],p['destination'];return {'route':{'paths':[{'distance':'12000' if a==loc['A'] else '15000','duration':'1200' if a==loc['A'] else '1500','steps':[{'polyline':a+';'+b}]}]}}
with patch.object(mileage,'coordinate',loc.get),patch.object(mileage,'amap',fake):
 r=mileage.estimate_details(row,geometry=True);assert (r['metres'],r['seconds'],r['outbound_metres'],r['outbound_seconds'])==(27000,2700,12000,1200);assert 'paths' in r['map_params'] and 'markers' in r['map_params']
with patch.object(mileage,'coordinate',loc.get),patch.object(mileage,'amap',lambda *a:{'route':{'paths':[{'distance':'12000'}]}}):
 r=mileage.estimate_details(row,geometry=True);assert r['seconds'] is None and 'map_params' not in r
with patch.dict(os.environ,{'FLEET_AMAP_KEY':'test-only'}),patch.object(mileage.urllib.request,'urlopen',return_value=io.BytesIO(b'{"status":"0"}')):
 assert mileage.route_image({'size':'600*300'}) is None
with patch.dict(os.environ,{'FLEET_AMAP_KEY':'test-only'}),patch.object(mileage.urllib.request,'urlopen',return_value=io.BytesIO(b'\x89PNG\r\n\x1a\nmock')):
 assert mileage.route_image({'size':'600*300'}).startswith('data:image/png;base64,')
assert app.custom_purpose('  银行办理业务  ')=='银行办理业务'
for x in [None,False,'','办公','日常办公','其他','?!','x'*121]:
 try:app.custom_purpose(x);raise AssertionError(x)
 except ValueError:pass
print('PASS: time and distance, real geometry only, static map fallback, custom reason validation')
