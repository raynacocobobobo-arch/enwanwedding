"""Role-specific dialogs and independent writes; uses local isolated regression fixtures."""
from pathlib import Path
source=Path(__file__).with_name('test_api.py').read_text()
source=source.replace("'Client':{'role':'client'}", "'Finance':{'role':'viewer'},'Client':{'role':'client'}").replace("('client','Client','client')", "('fin','Finance','viewer'),('client','Client','client')").replace("'FLEET_ACCOUNT':str(ac)", "'FLEET_FINANCE_USERS':'Finance','FLEET_ACCOUNT':str(ac)")
extra='''
  groups={'passenger':['Admin','Employee'],'truck':['Admin'],'bike':['Employee']}
  req('api/driver_permissions',{'groups':groups})
  req('api/open_vehicles',{'ids':['6'],'confirmed':True})
  def car(token='admin'):return next(v for v in req('api/state',token=token)['vehicles'] if v['id']=='6')
  before=car();keys=['insurance_start','insurance_end','inspection_end','service_date','mileage','service_km','check_cycle','manager']
  req('api/vehicle_usage',{'id':'6','selection':'person:Employee','enabled':True})
  after=car();assert after['authorized']==['Employee'] and after['authorization_mode']=='individual'
  assert all(before.get(k)==after.get(k) for k in keys)
  assert not car('emp')['blocked'] and car()['blocked']
  req('api/driver_permissions',{'groups':groups|{'passenger':['Admin']}});assert car('emp')['blocked']
  req('api/driver_permissions',{'groups':groups});assert not car('emp')['blocked']
  req('api/vehicle_usage',{'id':'6','selection':'person:Finance','enabled':True},expected=400)
  req('api/vehicle_usage',{'id':'6','selection':'all','enabled':True,'insurance_end':''},expected=400)
  req('api/vehicle_usage',{'id':'6','selection':'all','enabled':True},token='emp',expected=400)
  req('api/vehicle_usage',{'id':'6','selection':'all','enabled':True})
  assert not car()['blocked'] and not car('emp')['blocked']
  before=car();req('api/vehicle_maintenance',{'id':'6','manager':'Admin','service_date':'2027-06-01'})
  after=car();assert after['manager']=='Admin' and after['service_date']=='2027-06-01';assert all(before.get(k)==after.get(k) for k in ['insurance_start','insurance_end','inspection_end','mileage','service_km','check_cycle','authorized','authorization_mode','enabled','verified'])
  req('api/vehicle_maintenance',{'id':'6','enabled':False},expected=400)
  req('api/vehicle_insurance',{'id':'6','insurance_start':'2026-12-02','insurance_end':'2027-12-03'},token='fin')
  assert car()['insurance_end']=='2027-12-03' and car()['service_date']=='2027-06-01'
  req('api/vehicle_insurance',{'id':'6','insurance_end':'2027-12-04'},token='emp',expected=400)
  req('api/vehicle_insurance',{'id':'6','insurance_end':'2027-12-04','authorized':[]},token='fin',expected=400)
  for k in ['insurance_start','insurance_end','insurance_by_kind','inspection_end','service_date','mileage','authorized','manager']:assert k not in car('emp')
  m=now.strftime('%Y-%m');assert not req('api/calendar?month='+m,token='emp')['events'];assert all(e['kind']=='insurance' for e in req('api/calendar?month='+m,token='fin')['events']);assert any(e['kind']!='insurance' for e in req('api/calendar?month='+m)['events'])
  print('PASS independent writes, preservation, selection, admin/finance/employee access and role calendar')
  from playwright.sync_api import sync_playwright
  import base64
  with sync_playwright() as pw:
   browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
   html0=(ROOT/'static/index.html').read_text();css=(ROOT/'static/style.css').read_text();js=(ROOT/'static/app.js').read_text()
   photos={str(i):'data:image/webp;base64,'+base64.b64encode(req('photos/'+str(i)+'.webp')).decode() for i in range(1,10)};js=js.replace('photos/${id}.webp?v=116','${photoData[id]}')
   adapter="const photoData="+json.dumps(photos)+";window.fetch=async (path,opt)=>({ok:true,json:async()=>backend(path,opt?.body?JSON.parse(opt.body):null)});"
   html=html0.replace('<link rel="stylesheet" href="style.css?v=118">','<style>'+css+'</style>').replace('<script src="app.js?v=118"></script>','<script>'+adapter+'</script><script>'+js+'</script>')
   for role in ['admin','emp','fin']:
    page=browser.new_page(viewport={'width':390,'height':844});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.expose_function('backend',lambda path,body,role=role:req(path,body,token=role))
    page.set_content(html);page.wait_for_selector('.vehicle-tile',timeout=8000);assert page.locator('.vehicle-tile').count()==9
    page.locator('.vehicle-tile').nth(5).click();d=page.locator('dialog');assert '保险' not in d.inner_text() and '年检' not in d.inner_text()
    if role=='admin':
     page.get_by_role('button',name='使用设置',exact=True).click();assert d.locator('select').count()==1 and d.locator('input[type=checkbox]').count()==1;assert '专用' not in d.inner_text() and '保险' not in d.inner_text() and '保养' not in d.inner_text();assert d.evaluate('(el)=>el.scrollHeight<=el.clientHeight+2');page.screenshot(path='/mnt/data/车辆使用设置_V118.png');page.get_by_role('button',name='关闭').click()
     page.get_by_role('button',name='管理',exact=True).click();page.get_by_role('button',name='安全与保养').click();assert '保险' not in page.locator('main').inner_text();page.get_by_role('button',name='养护设置').nth(5).click();assert d.locator('#insurance_end').count()==0 and d.locator('#usePerson').count()==0;page.get_by_role('button',name='关闭').click();page.get_by_role('button',name='管理',exact=True).click()
    else:page.get_by_role('button',name='关闭').click()
    if role in ['admin','fin']:
     page.get_by_role('button',name='管理',exact=True).click();page.get_by_role('button',name='保险管理').click();assert '保险' in page.locator('main').inner_text();assert page.locator('main select').count()==1;page.locator('main select').select_option('6');assert '2027-12-03' in page.locator('main').inner_text();page.screenshot(path='/mnt/data/保险管理_V118.png') if role=='admin' else None
     page.get_by_role('button',name='管理',exact=True).click();page.get_by_role('button',name='车辆档案').click();assert page.locator('main select').count()==1;page.locator('main select').select_option('6');assert page.locator('main h1').inner_text()=='车辆档案';assert page.locator('main .card').count()<20
    page.get_by_role('button',name='日历',exact=True).click();page.wait_for_selector('.dot-project',timeout=8000)
    if role=='emp':assert not page.locator('.dot-insurance,.dot-inspection,.dot-check,.dot-service').count();assert '保险' not in page.locator('main').inner_text();page.screenshot(path='/mnt/data/员工日历_V118.png')
    if role=='fin':assert not page.locator('.dot-check,.dot-service,.dot-inspection').count()
    if role=='admin':assert page.locator('.dot-check').count()>0
    assert page.evaluate('document.documentElement.scrollWidth')==390;assert not errors,errors;page.close()
   browser.close()
  print('PASS browser 390px: compact dropdown, separate insurance/custody/maintenance, employee/finance calendars')
'''
source=source.replace(' finally:p.terminate()',extra+' finally:p.terminate()')
exec(compile(source,__file__,'exec'))
