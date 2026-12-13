"""Browser regression using synthetic state and recorded API payloads, no production data."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,mimetypes,base64
ROOT=Path(__file__).resolve().parents[1]; STATIC=ROOT/'static'
vehicles=[dict(id=str(i),name=n,plate='演示'+str(i),kind=k,location='公司',parking='',blocked=('存在未解决的安全问题' if i==1 else ''),active=False,reserved=False,enabled=True,verified=True) for i,n,k in [(1,'大箱货车','truck'),(2,'平板货车','truck'),(3,'小箱货车','truck'),(4,'斯柯达','car'),(5,'比亚迪新能源','ev'),(6,'比亚迪元','ev'),(7,'黑色电动车','bike'),(8,'白色电动车','bike'),(9,'别克轿车','car')]]
project=lambda uid,name,number,start='09:00',end='18:00':dict(uid=uid,name=name,number=number,start=start,end=end)
projects={'2026-12-13':[project('missing','尚未编号的项目',''),project('demo','水乐园拍摄','DEMO-001')],'2026-12-14':[project('next','次日拍摄','DEMO-002')]}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);
 for role in ('employee','admin'):
  page=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1);errors=[];posts=[];page.on('pageerror',lambda e:errors.append(str(e)))
  state=dict(user=dict(name='演示员工',admin=role=='admin',write=True),finance=False,today='2026-12-13',time='2026-12-13T16:06:00',vehicles=vehicles,bookings=[],issues=[],documents=[],history=[],cases=[],maintenance_today=[])
  def backend(path,body):
   path=path.split('?',1)[0]
   if body is not None:posts.append((path,body));return {'ok':True}
   return {'api/state':state,'api/projects':projects,'api/calendar':{'events':[]}}.get(path,{})
  page.expose_function('backend',backend)
  photos={str(i):'data:image/webp;base64,'+base64.b64encode((STATIC/'photos'/f'{i}.webp').read_bytes()).decode() for i in range(1,10)}
  js=(STATIC/'app.js').read_text().replace('photos/${id}.webp?v=116','${photoData[id]}')
  adapter="const photoData="+json.dumps(photos)+";window.fetch=async(path,opt)=>({ok:true,json:async()=>backend(path,opt?.body?JSON.parse(opt.body):null)});"
  html=(STATIC/'index.html').read_text().replace('<link rel="stylesheet" href="style.css?v=119">','<style>'+(STATIC/'style.css').read_text()+'</style>').replace('<script src="app.js?v=119"></script>','<script>'+adapter+'</script><script>'+js+'</script>')
  page.set_content(html);page.wait_for_selector('.vehicle-tile',timeout=5000)
  page.locator('.vehicle-tile').nth(4).click();page.get_by_role('button',name='立即出车',exact=True).click();page.wait_for_function("document.querySelector('#purpose')?.options.length===4")
  d=page.locator('dialog');assert d.locator('.book-car img').count()==1;assert d.locator('.book-car img').evaluate('(x)=>x.naturalWidth>0');assert d.locator('.book-pick').count()==0;assert '更换' not in d.inner_text();assert d.locator('#purpose option[value="p:0"]').is_disabled();assert d.locator('.book-hours .selected').inner_text()=='2小时';assert d.locator('#bs').is_hidden();assert d.locator('#be').input_value()=='2026-12-13T18:06';assert not page.get_by_role('button',name='已验车并取钥匙，确认出车').is_enabled()
  d.locator('#purpose').select_option('p:1');page.get_by_role('button',name='1小时',exact=True).click();assert d.locator('#be').input_value()=='2026-12-13T17:06';assert d.locator('.book-hours .selected').inner_text()=='1小时';assert d.evaluate('(x)=>x.scrollHeight<=x.clientHeight+2');assert page.evaluate('document.documentElement.scrollWidth')==390
  if role=='employee':page.screenshot(path='/mnt/data/车辆立即出车_V119.png')
  page.get_by_role('button',name='已验车并取钥匙，确认出车').click();page.wait_for_function("!document.querySelector('#dialog').open");assert posts[-1]==('api/book',dict(vehicle='5',day='2026-12-13',uid='demo',office=False,start='2026-12-13T16:06',end='2026-12-13T17:06',direct=True,checked=True)),posts[-1]
  page.locator('.vehicle-tile').nth(5).click();page.get_by_role('button',name='立即出车',exact=True).click();page.wait_for_function("document.querySelector('#purpose')?.options.length===4");d.locator('#projectDate').fill('2026-12-14');d.locator('#purpose').select_option('p:0');assert d.locator('#be').input_value()=='2026-12-13T18:06';d.locator('#purpose').select_option('office');page.get_by_role('button',name='已验车并取钥匙，确认出车').click();page.wait_for_function("!document.querySelector('#dialog').open");assert posts[-1][1]['vehicle']=='6' and posts[-1][1]['office'] is True
  page.get_by_role('button',name='日历',exact=True).click();page.wait_for_selector('.maintenance-event.project');page.get_by_role('button',name='预约车辆',exact=True).click();page.wait_for_function("document.querySelector('#purpose')?.value==='p:1'");assert d.locator('.book-pick button').count()==9;assert d.locator('.book-pick button').nth(0).is_disabled();d.locator('.book-pick button').nth(5).click();assert d.locator('.book-car img').count()==1 and d.locator('.book-pick').count()==0;assert d.locator('#purpose').input_value()=='p:1';assert d.locator('#bs').input_value()=='2026-12-13T09:00';assert d.locator('#be').input_value()=='2026-12-13T18:00';page.get_by_role('button',name='确认预约',exact=True).click();page.wait_for_function("!document.querySelector('#dialog').open");assert posts[-1][1]['vehicle']=='6' and posts[-1][1]['uid']=='demo' and posts[-1][1]['direct'] is False
  assert not errors,errors;print('PASS',role,'home fixed photo vehicle, disabled no-number project, time shortcuts, date change, office, calendar reservation, exact request payload');page.close()
 browser.close()
