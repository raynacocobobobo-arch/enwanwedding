"""Browser regression: searchable project picker, calendar permissions, actual request."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,urllib.parse,mimetypes
ROOT=Path(__file__).resolve().parents[1];static=ROOT/'static'
base=[dict(uid='number:N1',number='N1',name='当天拍摄',start='09:00',end='18:00',scheduled=True,addresses=[]),dict(uid='number:N2',number='N2',name='跨月进行中',start='',end='',scheduled=False,addresses=[])]
vehicles=[dict(id='7',name='演示车',plate='无',kind='bike',location='公司',parking='',blocked='',active=False,reserved=False,enabled=True,verified=True,mileage_required=False,key_status='unknown')]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for admin in [False,True]:
  page=browser.new_page(viewport={'width':390,'height':844});posts=[];calls=[];errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  state=dict(user=dict(name='演示员工',admin=admin,write=True),finance=False,today='2026-12-14',time='2026-12-14T13:44:00',vehicles=vehicles,bookings=[],issues=[],documents=[],history=[],cases=[],maintenance_today=[],places=[])
  def backend(path,body):
   path='/'+path.split('?',1)[0].lstrip('/');calls.append(path)
   if body is not None:posts.append((path,body));return {'ok':True}
   return {'/api/state':state,'/api/bookable_projects':base,'/api/projects':{'2026-12-14':[base[0]]},'/api/calendar':{'events':[{'vehicle':'7','kind':'insurance','title':'保险到期','date':'2026-12-14','phase':'due'}]}}.get(path,{})
  page.expose_function('backend',backend)
  adapter="window.fetch=async(path,opt)=>({ok:true,json:async()=>backend(path,opt?.body?JSON.parse(opt.body):null)});"
  html=(static/'index.html').read_text().replace('<link rel="stylesheet" href="style.css?v=127">','<style>'+(static/'style.css').read_text()+'</style>').replace('<script src="app.js?v=127"></script>','<script>'+adapter+'</script><script>'+(static/'app.js').read_text()+'</script>')
  page.set_content(html);page.wait_for_selector('.vehicle-tile');page.locator('.vehicle-tile').click();page.get_by_role('button',name='立即出车',exact=True).click();page.wait_for_function("typeof projects!=='undefined'&&projects.length===2")
  page.locator('#purpose').click();page.locator('#purposeSearch').fill('跨月');page.get_by_role('button',name='跨月进行中').click();assert page.locator('#purpose').inner_text().startswith('跨月进行中');assert page.locator('#projectDate').count()==0
  page.get_by_role('button',name='已验车并取钥匙，确认出车').click();page.wait_for_function("!document.querySelector('#dialog').open");assert posts[-1][1]['number']=='N2';assert posts[-1][1]['uid']=='number:N2'
  assert page.get_by_role('button',name='日历',exact=True).count()==int(admin)
  if admin:
   page.get_by_role('button',name='日历',exact=True).click();page.wait_for_selector('.maintenance-event.insurance');assert page.get_by_text('保险到期',exact=False).count()==1;assert page.locator('.maintenance-event.project').count()==0
  else:
   page.evaluate("go('calendar')");assert page.evaluate("page==='home'");assert page.get_by_text('车辆日历',exact=True).count()==0
  assert ('/api/calendar' in calls)==admin;assert '/api/projects' not in calls;assert not errors,errors
  print('PASS browser', 'admin' if admin else 'employee', 'search cross-month, submit, admin-only fleet calendar, no project calendar fetch');page.close()
 browser.close()
