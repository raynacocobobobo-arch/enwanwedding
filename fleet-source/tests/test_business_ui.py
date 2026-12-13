import os,sys,tempfile,subprocess,time,pathlib,urllib.request,urllib.error,socket
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
 sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close();env=os.environ|{'FLEET_DEMO':'1','FLEET_DATA':tmp,'FLEET_PORT':str(port)}
 proc=subprocess.Popen([sys.executable,'app.py'],cwd=root,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=browser.new_page(viewport={'width':390,'height':844});errors=[];page.set_default_timeout(4000);page.on('pageerror',lambda e:errors.append(str(e)))
   for _ in range(30):
    try:urllib.request.urlopen(f'http://127.0.0.1:{port}/health',timeout=1);break
    except:time.sleep(.2)
   def proxy(route):
    r=route.request;url=r.url.replace('http://fleet.test',f'http://127.0.0.1:{port}',1);req=urllib.request.Request(url,data=r.post_data_buffer,headers={'X-Fleet-Request':r.headers.get('x-fleet-request',''),'Content-Type':r.headers.get('content-type','application/json')},method=r.method)
    try:resp=urllib.request.urlopen(req,timeout=4)
    except urllib.error.HTTPError as e:resp=e
    route.fulfill(status=resp.status,headers={'content-type':resp.headers.get('Content-Type','application/octet-stream')},body=resp.read())
   page.route('http://fleet.test/**',proxy);page.goto('http://fleet.test/')
   page.wait_for_timeout(700);print('BROWSER',page.url,page.locator('body').inner_text()[:400],errors);page.wait_for_selector('.vehicle-tile');page.get_by_role('button',name='管理',exact=True).click();page.get_by_role('button',name='交通违法').click();page.get_by_role('button',name='＋ 录入').click();page.locator('#raw').fill(page.evaluate("S.vehicles.find(v=>v.id==='6').plate")+' 于2026-12-12 14:35 违反禁止标线指示，罚款100元');page.get_by_role('button',name='提取车牌、时间和罚款').click();page.wait_for_function("document.querySelector('#ct').value.includes('14:35')");assert page.locator('#ca').input_value()=='100';page.locator('#cd').fill('违反禁止标线指示');page.get_by_role('button',name='核对后登记并追溯').click();page.wait_for_selector('text=待核实人员');page.get_by_role('button',name='管理',exact=True).click();page.get_by_role('button',name='费用管理').click();page.get_by_role('button',name='＋ 凭证').click();assert page.locator('#proofFile').count()==1 and page.locator('#ca').count()==0;page.get_by_role('button',name='关闭').click();page.get_by_role('button',name='管理',exact=True).click();page.get_by_role('button',name='车辆档案').click();assert page.get_by_text('实物证件',exact=True).count()==1;assert not errors,errors;print('PASS real HTTP browser: violation entry, upload-only expense, custody page');browser.close()
 finally:proc.terminate();proc.wait(timeout=5)
