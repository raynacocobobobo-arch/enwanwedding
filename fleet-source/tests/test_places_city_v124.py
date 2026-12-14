"""Verify the selected city, not the default city, controls every POI query."""
import os, sys
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
os.environ['FLEET_AMAP_KEY']='synthetic-test-key'
import places,mileage
cities={'河间市':'130984','霸州市':'131081','廊坊市':'131000','保定市':'130600'}
pois=[('RQ','任丘中央公园','130982'),('HJ','河间中央公园','130984'),('CZ','沧州中央公园','130902'),('BZ','霸州中央公园','131081'),('BJ','北京中央公园','110105'),('CQ','重庆中央公园','500112'),('LF','廊坊中央公园','131003'),('BD','保定中央公园','130602')]
requests=[]
def fake(path,params):
 requests.append((path,params.copy()))
 if path=='v3/config/district':
  name=params['keywords']; code=cities.get(name)
  return {'districts':[{'name':name,'adcode':code,'level':'district' if not code.endswith('00') else 'city'}]} if code else {'districts':[]}
 if path=='v3/place/text':
  return {'pois':[{'id':pid,'name':name,'adcode':code,'location':'116.1,38.7','address':'模拟地点'} for pid,name,code in pois]}
 raise AssertionError(path)
with patch.object(mileage,'amap',fake):
 for city,code,ids in [('任丘市','130982',{'RQ'}),('河间市','130984',{'HJ'}),('沧州市','130900',{'RQ','HJ','CZ'}),('霸州市','131081',{'BZ'}),('北京市','110000',{'BJ'}),('廊坊市','131000',{'BZ','LF'}),('保定市','130600',{'BD'})]:
  result=places.search('中央公园',city,'test')
  assert {p['poi'] for p in result}==ids,(city,result)
  assert requests[-1]==('v3/place/text',{'keywords':'中央公园','city':code,'citylimit':'true','extensions':'all','offset':'20','page':'1'})
  print('PASS',city,code,sorted(ids))
 assert any(path=='v3/config/district' and params['keywords']=='霸州市' for path,params in requests)
 before=len([x for x in requests if x[0]=='v3/place/text'])
 try:places.search('中央公园','不存在的城市','test');raise AssertionError('unresolved city accepted')
 except ValueError:pass
 assert len([x for x in requests if x[0]=='v3/place/text'])==before
 print('PASS invalid city fails closed; no nationwide fallback')
