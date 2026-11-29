import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
const page=await context.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('dialog',d=>d.accept());
const base='http://127.0.0.1:8080/';
const check=async(label,fn)=>{await fn();console.log('PASS '+label)};
const exists=async(sel)=>{await sel.waitFor({state:'visible'})};
const absent=async(sel)=>{assert.equal(await sel.count(),0)};
const stage=(id)=>page.locator('[data-stage-id="'+id+'"]');
const save=async()=>{await page.locator('#save').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('已自动保存'))};
const named=async(name)=>{await page.locator('#directory-name').fill(name);await page.getByRole('button',{name:'确认保存',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('目录已保存'))};
try{
 await page.goto(base+'admin.html');
 await exists(page.locator('.tree-stage').first());
 await check('current stage minus collapses and plus expands',async()=>{
  const first=stage('groom-morning');const toggle=first.locator('.tree-toggle');
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  await toggle.click();await absent(first.locator('.tree-children'));assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  await toggle.click();await exists(first.locator('.tree-children'));assert.equal(await toggle.getAttribute('aria-expanded'),'true');
 });
 await check('inactive stage plus and minus',async()=>{
  const other=stage('groom-departure');const toggle=other.locator('.tree-toggle');
  await toggle.click();await exists(other.locator('.tree-children'));await toggle.click();await absent(other.locator('.tree-children'));
 });
 await check('add named stage',async()=>{await page.getByRole('button',{name:'＋ 阶段',exact:true}).click();await named('测试阶段');await exists(page.locator('.tree-stage-head .node-title').getByText('测试阶段',{exact:false}));});
 const custom=page.locator('.tree-stage').filter({has:page.locator('.tree-stage-head .node-title').filter({hasText:'测试阶段'})});
 await check('rename stage',async()=>{await custom.locator('.tree-stage-head .tree-rename').click();await named('新阶段已改名');await exists(page.locator('.tree-stage-head .node-title').filter({hasText:'新阶段已改名'}));});
 const edited=page.locator('.tree-stage').filter({has:page.locator('.tree-stage-head .node-title').filter({hasText:'新阶段已改名'})});
 await check('add scene, rename and edit title directly',async()=>{
   await edited.getByRole('button',{name:'＋ 新增环节',exact:true}).click();await named('测试场景');
   await edited.locator('.tree-scene-row .tree-rename').click();await named('场景已改名');
   await page.locator('.directory-title-row input').fill('场景直接改名');
   await exists(edited.locator('.tree-scene-row .node-title').filter({hasText:'场景直接改名'}));await save();
 });
 await check('batch upload two images',async()=>{
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=','base64');
  await page.locator('.upload-zone input[type=file]').first().setInputFiles([{name:'参考图一.png',mimeType:'image/png',buffer:png},{name:'参考图二.png',mimeType:'image/png',buffer:png}]);
  await page.waitForFunction(()=>document.querySelectorAll('.photo-editor').length===2);
  await save();assert.equal(await page.locator('.photo-editor img').count(),2);
 });
 await check('photo order and priority',async()=>{
  await page.locator('.photo-editor').nth(1).getByRole('button',{name:'↑ 上移',exact:true}).click();
  assert.equal(await page.locator('.photo-editor').first().locator('.title-input').inputValue(),'参考图二');
  await page.locator('.photo-editor').first().locator('select').selectOption('必拍');await save();
 });
 await check('delete photo and save',async()=>{await page.locator('.photo-editor').nth(1).getByRole('button',{name:'删除',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('.photo-editor').length===1);await save()});
 await check('reload keeps edit',async()=>{await page.reload();await exists(page.locator('.tree-stage-head .node-title').filter({hasText:'新阶段已改名'}));await page.locator('.tree-stage').filter({has:page.locator('.tree-stage-head .node-title').filter({hasText:'新阶段已改名'})}).locator('.tree-toggle').click();await page.locator('.tree-scene-row .node-title').filter({hasText:'场景直接改名'}).click();assert.equal(await page.locator('.photo-editor').count(),1);assert.equal(await page.locator('.photo-editor select').inputValue(),'必拍')});
 await check('front end reads edited directory and uploaded photo',async()=>{const href=await page.locator('.preview-link').getAttribute('href');const front=await context.newPage();front.on('pageerror',e=>errors.push(e.message));await front.goto(base+href);await exists(front.getByRole('heading',{name:'场景直接改名',exact:true}));await exists(front.locator('.shot-photo'));assert.equal(await front.locator('.shot-copy h2').textContent(),'参考图二');await front.close()});
 await check('move scene across stage and delete it',async()=>{await page.locator('.scene-settings summary').click();await page.locator('.scene-settings select').selectOption('groom-departure');await exists(stage('groom-departure').locator('.node-title').filter({hasText:'场景直接改名'}));await page.locator('.scene-settings summary').click();await page.locator('.scene-settings').getByRole('button',{name:'删除',exact:true}).click();await absent(stage('groom-departure').locator('.node-title').filter({hasText:'场景直接改名'}));await save()});
 await check('switch bride group and mobile collapse',async()=>{await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'女方摄影组',exact:true}).click();const first=stage('bride-morning');await exists(first.locator('.tree-children'));await first.locator('.tree-toggle').click();await absent(first.locator('.tree-children'));await first.locator('.tree-toggle').click();await exists(first.locator('.tree-children'))});
 await check('three independent early routes, only one shared post-meeting route',async()=>{
 const d=await page.evaluate(()=>Guide.published());assert.equal(d.version,9);assert.deepEqual(d.roles.map(r=>r.stages.map(s=>s.title)),[['开场空镜','新郎准备','出发迎亲'],['开场空镜','新娘准备','伴娘·家人'],['接亲·女方家','返程·男方家','酒店典礼']]);assert.equal(await page.evaluate(async()=>Guide.canonicalSourceCount(await Guide.published())),61);const shared=d.roles[2];assert.equal(shared.stages.flatMap(s=>s.modules).filter(m=>m.title.includes('车队')).length,1);assert.equal(shared.stages[0].modules.filter(m=>m.title.includes('挤门')).length,1);assert.ok(shared.stages.flatMap(s=>s.modules.flatMap(m=>m.shots)).some(x=>x.title==='送苹果'));assert.equal(d.migrationReport.mergedDuplicates.length,26);
 });
 await check('direct tree-level move across roles preserves entire third-level scene',async()=>{
 await page.getByRole('button',{name:'男方摄影组',exact:true}).click();if(await stage('groom-morning').locator('.tree-toggle').getAttribute('aria-expanded')==='false')await stage('groom-morning').locator('.tree-toggle').click();const row=stage('groom-morning').locator('.tree-scene-row').first();await row.getByRole('button',{name:'移动',exact:true}).click();await exists(page.locator('#move-scene-dialog'));await page.locator('#move-scene-target').selectOption('groom-meet');await page.locator('#move-scene-confirm').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('已移动并保存'));const result=await page.evaluate(async()=>{const d=(await Guide.readDraft()).data;return d.roles.flatMap(r=>r.stages.flatMap(s=>s.modules.filter(m=>m.id==='groom-morning-1').map(m=>({r:r.id,s:s.id,m}))))});assert.equal(result.length,1);assert.equal(result[0].r,'shared');assert.equal(result[0].s,'groom-meet');assert.equal(result[0].m.shots.length,4);assert.ok((await page.locator('.preview-link').getAttribute('href')).includes('#shared/groom-meet/groom-morning-1'));
 });
 await check('V22 migration merges duplicate cards, retains exact picture references and notes',async()=>{
 const v=await (await fetch(base+'tests/guide-v22-fixture.json')).json();const all=v.roles.flatMap(r=>r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots)));const a=all.find(x=>x.id==='legacy-groom-23-1'),b=all.find(x=>x.id==='legacy-groom-29-1');a.image='assets/a.png';a.images=['assets/a.png'];a.imageNotes=['返程备注'];b.image='assets/b.png';b.images=['assets/b.png'];b.imageNotes=['酒店备注'];const result=await page.evaluate(v=>{const d=Guide.validate(v),m=d.roles[2].stages[1].modules.find(m=>m.id==='groom-return-1'),x=m.shots.find(x=>x.id==='legacy-groom-23-1'||x.id==='legacy-groom-29-1');return {m,x,ids:d.roles.flatMap(r=>r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots.flatMap(x=>[x.id,...(x.mergedIds||[])])))),stable:JSON.stringify(d)===JSON.stringify(Guide.validate(d))}},v);assert.equal(result.m.shots.length,8);assert.equal(result.x.images.length,2);assert.deepEqual(new Set(result.x.imageNotes),new Set(['返程备注','酒店备注']));assert.ok(all.every(x=>result.ids.includes(x.id)));assert.ok(result.stable);
 });
 await check('old checked task follows moved/merged card; unchecking clears old keys',async()=>{
 const ctx=await browser.newContext({viewport:{width:390,height:844}}),front=await ctx.newPage();await front.goto(base+'index.html#shared/groom-return/groom-return-1');await exists(front.locator('.shot-card').first());await front.evaluate(()=>localStorage.setItem('enwan-checklist-groom',JSON.stringify(['legacy-groom-29-1'])));await front.reload();const checkbox=front.getByRole('checkbox',{name:'车辆启动',exact:true});assert.ok(await checkbox.isChecked());await checkbox.uncheck();await front.reload();assert.equal(await checkbox.isChecked(),false);assert.ok(await front.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await ctx.close()
 });
 await check('independent local wedding profiles preserve original progress and share guide',async()=>{
 const isolated=await browser.newContext({viewport:{width:390,height:844}}),front=await isolated.newPage();front.on('pageerror',e=>errors.push(e.message));front.on('dialog',d=>d.accept('12月婚礼A'));await front.goto(base+'index.html#groom');await exists(front.locator('.wedding-select'));await front.evaluate(()=>localStorage.setItem('enwan-checklist-groom',JSON.stringify(['legacy-groom-1-1'])));await front.locator('.wedding-add').click();assert.equal(await front.locator('.wedding-select option:checked').textContent(),'12月婚礼A');await front.goto(base+'index.html#groom/groom-morning/groom-morning-1');const task=front.getByRole('checkbox',{name:'小区大门 / 门头环境',exact:true});await exists(task);assert.equal(await task.isChecked(),false);await task.check();await front.reload();assert.ok(await task.isChecked());await front.goto(base+'index.html#groom');await front.locator('.wedding-add').click();await front.goto(base+'index.html#groom/groom-morning/groom-morning-1');await exists(task);assert.equal(await task.isChecked(),false);await front.goto(base+'index.html#groom');await front.locator('.wedding-select').selectOption('original');await front.goto(base+'index.html#groom/groom-morning/groom-morning-1');await exists(task);assert.ok(await task.isChecked());await isolated.close();
 });
 await check('offline reload and navigation works with cached shell and local photo, progress persists',async()=>{
 const isolated=await browser.newContext({viewport:{width:390,height:844}}),front=await isolated.newPage();front.on('pageerror',e=>errors.push(e.message));await front.goto(base+'index.html#groom/groom-morning/groom-morning-1');await exists(front.locator('.shot-card').first());await front.waitForFunction(()=>!!navigator.serviceWorker.controller);await front.evaluate(async()=>{const d=await Guide.published(),x=d.roles[0].stages[0].modules[0].shots[0];Guide.setPhotos(x,['assets/offline-test.png'],['离线备注']);await Guide.writeDraft({data:d,images:{'assets/offline-test.png':'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII='}})});
 await isolated.setOffline(true);await front.reload();await exists(front.locator('.shot-photo'));assert.ok(await front.locator('.shot-photo').evaluate(img=>img.complete&&img.naturalWidth>0));await front.getByRole('checkbox',{name:'小区大门 / 门头环境',exact:true}).check();await front.reload();assert.ok(await front.getByRole('checkbox',{name:'小区大门 / 门头环境',exact:true}).isChecked());await front.goto(base+'index.html#bride/bride-morning');await exists(front.locator('.scene-card').first());assert.ok((await front.locator('#offline-status').textContent()).includes('离线'));await front.goto(base+'admin.html');await exists(front.locator('.role-tabs'));await isolated.close();
 });
 assert.deepEqual(errors,[]);console.log('ALL V24 BROWSER CHECKS PASSED');
}finally{await browser.close()}
