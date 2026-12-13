from pathlib import Path
source=Path(__file__).with_name('test_api.py').read_text()
extra='''
  # Newly introduced group permissions and batch opening. Existing production is never modified.
  groups={'passenger':['Admin','Employee'],'truck':['Admin'],'bike':['Employee']}
  req('api/driver_permissions',{'groups':groups},token='emp',expected=400)
  req('api/driver_permissions',{'groups':groups|{'bike':['Readonly']}},expected=400)
  req('api/driver_permissions',{'groups':groups})
  req('api/open_vehicles',{'ids':['1','2','3','6','7','9'],'confirmed':False},expected=400)
  result=req('api/open_vehicles',{'ids':['1','2','3','6','7','9'],'confirmed':True})
  assert set(result['opened'])=={'3','6','7'},result
  assert set(v['id'] for v in result['skipped'])=={'1','2','9'},result
  admin=req('api/state');employee=req('api/state',token='emp')
  assert admin['driver_permissions']==groups and 'driver_permissions' not in employee
  cars={v['id']:v for v in employee['vehicles']};assert not cars['6']['blocked'] and cars['3']['blocked'] and not cars['7']['blocked']
  # New shared authorisation works for actual departure, handover and parking.
  live=req('api/book',b|{'vehicle':'6','direct':True,'checked':True},token='emp')['id'];time.sleep(1.1)
  req('api/handover',{'id':live,'person':'Admin'},token='emp')
  req('api/action',{'id':live,'action':'return','keys':True,'charged':True,'parking':'隔离测试停车位'})
  # Revocation is immediate; old per-vehicle explicit grants remain independent.
  req('api/driver_permissions',{'groups':groups|{'passenger':['Admin']}})
  employee=req('api/state',token='emp');cars={v['id']:v for v in employee['vehicles']};assert cars['6']['blocked'] and not cars['5']['blocked']
  req('api/book',b|{'vehicle':'6','direct':True,'checked':True},token='emp',expected=400)
  print('PASS shared qualifications, batch confirmation, safety/date blocks, legacy grants, revocation and shared handover')
  # Browser renders real authenticated API data through the same /fleet/ path.
  from playwright.sync_api import sync_playwright
  with sync_playwright() as pw:
   browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
   page=browser.new_page(viewport={'width':390,'height':844});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   import base64
   def browser_api(path,body):
    return req(path,body,token='admin')
   page.expose_function('backend',browser_api)
   html=(ROOT/'static/index.html').read_text();css=(ROOT/'static/style.css').read_text();js=(ROOT/'static/app.js').read_text()
   photos={str(i):'data:image/webp;base64,'+base64.b64encode(req('photos/'+str(i)+'.webp')).decode() for i in range(1,10)}
   js=js.replace('photos/${id}.webp?v=116','${photoData[id]}')
   adapter="const photoData="+json.dumps(photos)+";window.fetch=async (path,opt)=>({ok:true,json:async()=>backend(path,opt?.body?JSON.parse(opt.body):null)});"
   html=html.replace('<link rel="stylesheet" href="style.css?v=119">','<style>'+css+'</style>').replace('<script src="app.js?v=119"></script>','<script>'+adapter+'</script><script>'+js+'</script>')
   page.set_content(html);page.wait_for_selector('.vehicle-tile',timeout=8000)
   assert page.locator('.vehicle-tile').count()==9 and page.locator('.unified-todos').count()==1
   page.wait_for_function("Array.from(document.querySelectorAll('.photoart img')).every(i=>i.complete&&i.naturalWidth>0)")
   assert page.evaluate('document.documentElement.scrollWidth')==390
   page.screenshot(path='/mnt/data/车辆首页_授权回归_V118.png',full_page=True)
   assert page.locator('.todo-toggle').count()==2;assert page.get_by_text('待补资料',exact=False).count()==1;page.locator('.todo-toggle').first.click();assert page.get_by_text('车辆开放设置',exact=True).count()==1
   page.get_by_text('车辆开放设置',exact=True).click();assert page.locator('[name=open-car]:disabled').count()==2;page.get_by_role('button',name='先设置共享驾驶授权').click();assert page.locator('#permit-passenger option').count()==3;page.get_by_role('button',name='关闭').click()
   page.get_by_role('button',name='日历',exact=True).click();page.wait_for_selector('.cal-dots i',timeout=8000);assert page.locator('.dot-project').count()>1 and page.locator('.dot-check').count()>1;page.screenshot(path='/mnt/data/车辆日历_授权回归_V118.png',full_page=True);assert not errors,errors;browser.close()
  print('PASS browser: actual API, all 9 photos, unified inbox, shared authorisation, batch opening, colored calendar')
'''
source=source.replace(' finally:p.terminate()',extra+' finally:p.terminate()')
exec(compile(source,__file__,'exec'))
