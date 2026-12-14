"""390px browser regression with synthetic routes and state."""
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];static=ROOT/'static'
a='@place:'+'a'*32;b='@place:'+'b'*32
v=dict(id='6',name='演示车',plate='DEMO',kind='ev',location='公司',parking='公司',parking_ref=a,blocked='',active=False,reserved=False,enabled=True,verified=True,mileage_required=True,last_mileage=1000,last_mileage_source='weekly',key_status='stored',key_home='钥匙柜',key_location='钥匙柜')
state=dict(user=dict(name='演示员工',admin=False,write=True),finance=False,today='2026-12-14',time='2026-12-14T13:44:00',vehicles=[v],bookings=[],issues=[],documents=[],history=[],cases=[],maintenance_today=[],places=[dict(ref=a,poi='A',name='公司地点',address='测试',favorite=True),dict(ref=b,poi='B',name='目的地',address='测试',recent=True)])
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=browser.new_page(viewport={'width':390,'height':844});errors=[];posts=[];page.on('pageerror',lambda e:errors.append(str(e)))
 def backend(path,body):
  path=path.split('?',1)[0]
  if body is not None:posts.append((path,body));return {'ok':True}
  return {'api/state':state,'api/bookable_projects':[],'api/route_preview':{'status':'ok','metres':20000,'seconds':1200,'outbound_metres':10000,'outbound_seconds':600,'truck_reference':False}}.get(path,{})
 page.expose_function('backend',backend)
 adapter="window.fetch=async(path,opt)=>({ok:true,json:async()=>backend(path,opt?.body?JSON.parse(opt.body):null)});"
 html=(static/'index.html').read_text().replace('<link rel="stylesheet" href="style.css?v=129">','<style>'+(static/'style.css').read_text()+'</style>').replace('<script src="app.js?v=129"></script>','<script>'+adapter+'</script><script>'+(static/'app.js').read_text()+'</script>')
 page.set_content(html);page.wait_for_selector('.vehicle-tile');page.locator('.vehicle-tile').click();page.get_by_role('button',name='立即出车',exact=True).click();page.locator('#purpose').click();page.get_by_role('button',name='自定义事由',exact=True).click();assert page.locator('#bookConfirm').is_disabled();page.locator('#customPurpose').fill('日常办公');assert page.locator('#bookConfirm').is_disabled();page.locator('#customPurpose').fill('搬运设备');assert page.locator('#bookConfirm').is_enabled()
 picker=page.locator('[data-picker=tripDest]');assert picker.locator('.place-controls').is_hidden();picker.get_by_role('button',name='选择地点').click();picker.get_by_role('button',name='目的地').click();assert picker.locator('.place-controls').is_hidden();assert picker.get_by_role('button',name='添加途经点').is_visible();assert page.locator('#tripKm').count()==0;page.wait_for_function("document.querySelector('.route-preview').textContent.includes('20.0 km')");assert '22.0 km' in page.locator('.route-preview').inner_text();assert '20 分钟' in page.locator('.route-preview').inner_text();assert '10 分钟' in page.locator('.route-preview').inner_text();assert '10.0 km' in page.locator('.route-preview').inner_text();assert page.get_by_text('上次登记里程：1000 km（非本次实测）').count()==1
 page.get_by_role('button',name='已验车并取钥匙，确认出车').click();page.wait_for_function("!document.querySelector('#dialog').open");assert 'mileage' not in posts[-1][1] and posts[-1][1]['purpose']=='搬运设备'
 page.evaluate("S.bookings=[{id:'demo',vehicle:'6',mileage_baseline:{km:1000,source:'weekly'},project:{name:'日常办公'},person:'演示员工',status:'active'}];ret('demo')");assert page.locator('#returnConfirm').is_disabled();page.locator('#tripKm').fill('1030');assert page.locator('#returnConfirm').is_enabled();assert page.locator('#tripKm').evaluate("el=>!!(el.compareDocumentPosition(document.querySelector('#keyWhere'))&4)");assert not errors,errors
 print('PASS browser: compact picker, no departure mileage input, live preview, required return reading, return field before keys');browser.close()
