from playwright.sync_api import sync_playwright
import pathlib,json,datetime as dt,base64
r=pathlib.Path(__file__).resolve().parents[1];vs=json.loads((r/'seed/vehicles.json').read_text());
for v in vs:
 v.update(active=False,reserved=False,blocked='存在未解决的安全问题' if v['problem'] else ('待管理员开放及核验' if v['id']=='9' else ''),parking=None,verified=True,enabled=True)
issues=[dict(id='seed-'+v['id'],vehicle=v['id'],kind='安全',description=v['problem'],status='open') for v in vs if v['problem']]
projects={'2026-12-13':[{'uid':'demo','number':'DEMO-001','name':'项目拍摄（模拟）','start':'09:00','end':'18:00'}]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);
 for role in ['employee','admin']:
  c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1);page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  state={'user':{'name':'演示管理员' if role=='admin' else '演示员工','admin':role=='admin','write':True},'today':'2026-12-13','time':'2026-12-13T10:00:00','vehicles':vs,'bookings':[],'issues':issues,'employees':[],'documents':[],'history':[]}
  mock='const demoState='+json.dumps(state,ensure_ascii=False)+'; const demoProjects='+json.dumps(projects,ensure_ascii=False)+"; window.fetch=async (path)=>({ok:true,json:async()=>path.includes('projects')?demoProjects:demoState});"
  html=(r/'static/index.html').read_text().replace('<link rel="stylesheet" href="style.css?v=118">','<style>'+(r/'static/style.css').read_text()+'</style>').replace('<script src="app.js?v=118"></script>','<script>'+mock+'</script><script>'+(r/'static/app.js').read_text()+'</script>').replace('</head>','<style>.heading-logo{display:none}</style></head>')
  page.set_content(html);page.wait_for_selector('.vehicle-tile');assert page.locator('.vehicle-tile').count()==9;assert page.locator('nav button').count()==(3 if role=='admin' else 2);assert page.evaluate('document.documentElement.scrollWidth')==390;assert not errors,errors
  page.screenshot(path=f'/tmp/车辆首页_{role}.png',full_page=True)
  if role=='admin':
   page.get_by_role('button',name='管理',exact=True).click();assert page.locator('.module').count()==5;page.screenshot(path='/tmp/车辆管理_admin.png');page.get_by_role('button',name='首页',exact=True).click()
  page.locator('.vehicle-tile').nth(4).click();page.get_by_role('button',name='立即出车').click();page.wait_for_timeout(300);assert '项目拍摄' in page.locator('dialog').inner_text();page.get_by_role('button',name='项目拍摄（模拟）').click();assert page.get_by_role('button',name='已验车并取钥匙，确认出车').is_enabled();page.screenshot(path=f'/tmp/车辆出车_{role}.png');assert not errors,errors
  print(role,'PASS nine tiles, nav, project dialog',errors);c.close()
 b.close()
