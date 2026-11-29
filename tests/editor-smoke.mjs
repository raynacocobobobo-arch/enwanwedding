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
 await check('three entrances, independent morning routes and joint stage cards',async()=>{
 await page.setViewportSize({width:1280,height:900});await page.getByRole('button',{name:'男方摄影组',exact:true}).click();
 assert.equal(await page.locator('.role-tabs button').count(),3);assert.equal(await page.locator('.tree-stage').count(),7);
 await page.getByRole('button',{name:'女方摄影组',exact:true}).click();assert.equal(await page.locator('.tree-stage').count(),5);
 await page.getByRole('button',{name:'共同拍摄',exact:true}).click();assert.equal(await page.locator('.tree-stage').count(),2);const meet=stage('groom-meet');if(await meet.locator('.tree-toggle').getAttribute('aria-expanded')==='false')await meet.locator('.tree-toggle').click();
 await meet.locator('.tree-scene-row .node-title').filter({hasText:'献花、亲吻'}).click();assert.equal(await page.locator('.photo-editor.pending-card').count(),5);assert.equal(await page.locator('.photo-editor:not(.pending-card)').count(),0);assert.equal(await page.locator('.assignment-select').count(),0);
 await meet.getByRole('button',{name:'＋ 新增环节',exact:true}).click();await named('女方独立测试场景');
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=','base64');
 await page.locator('.upload-zone input[type=file]').first().setInputFiles([{name:'共同测试照片.png',mimeType:'image/png',buffer:png}]);await page.waitForFunction(()=>document.querySelectorAll('.photo-editor').length===1);await save();
 const href=await page.locator('.preview-link').getAttribute('href');assert.ok(href.includes('#shared/'));const front=await context.newPage();front.on('pageerror',e=>errors.push(e.message));await front.goto(base+href);await exists(front.getByRole('heading',{name:'女方独立测试场景',exact:true}));await exists(front.locator('.shot-photo'));await front.close()
 });
 await check('legacy draft migration preserves custom names and photos',async()=>{
 const legacy=await (await fetch(base+'tests/legacy-guide-v1.json')).json();const gm=legacy.roles[0].stages[2].modules[3],bm=legacy.roles[1].stages[2].modules[3];gm.title='自定义献花';bm.shots.push({id:'old-photo',title:'旧图片',priority:'选拍',image:'assets/old.png',note:'',camera:''});
 const actual=await page.evaluate(v=>Guide.validate(v),legacy);assert.equal(actual.version,8);assert.ok(actual.roles[2].stages.find(s=>s.id==='groom-meet').modules.find(x=>x.id===gm.id).note.includes('自定义献花'));assert.ok(actual.roles[2].stages.flatMap(s=>s.modules.flatMap(x=>x.shots)).some(x=>x.id==='old-photo'&&x.image==='assets/old.png'&&!x.assignment));
 });
 await check('group two images into one card, add, reorder, remove and persist',async()=>{
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=','base64');
 const files=['镜头组甲.png','镜头组乙.png'].map(name=>({name,mimeType:'image/png',buffer:png}));
 const before=await page.locator('.photo-editor').count();await page.locator('.upload-zone').filter({hasText:'上传为一个镜头组'}).locator('input[type=file]').setInputFiles(files);
 await page.waitForFunction(n=>document.querySelectorAll('.photo-editor').length===n,before+1);
 const card=page.locator('.photo-editor').last();assert.equal(await card.locator('.group-photo-cell').count(),2);
 await card.locator('.title-input').fill('双镜头测试');await card.locator('.group-add-input').setInputFiles([{name:'第三张.png',mimeType:'image/png',buffer:png}]);await page.waitForFunction(()=>document.querySelector('.photo-editor:last-child')?.querySelectorAll('.group-photo-cell').length===3);
 await card.locator('.group-photo-cell').nth(2).getByRole('button',{name:'组内图片上移'}).click();
 await card.locator('.group-photo-cell').nth(0).getByRole('button',{name:'移除',exact:true}).click();
 assert.equal(await card.locator('.group-photo-cell').count(),2);await save();
 const href=await page.locator('.preview-link').getAttribute('href');const front=await context.newPage();front.on('pageerror',e=>errors.push(e.message));await front.goto(base+href);const group=front.locator('.shot-card').filter({hasText:'双镜头测试'});await exists(group);assert.equal(await group.locator('.shot-photo').count(),2);await group.locator('.photo-button').first().click();await exists(front.locator('#lightbox'));assert.equal(await front.locator('#image-count').textContent(),'1 / 2');await front.locator('#next-image').click();assert.equal(await front.locator('#image-count').textContent(),'2 / 2');await front.locator('#prev-image').click();assert.equal(await front.locator('#image-count').textContent(),'1 / 2');await front.close();
 await page.reload();await page.getByRole('button',{name:'共同拍摄',exact:true}).click();if(await stage('groom-meet').locator('.tree-toggle').getAttribute('aria-expanded')==='false')await stage('groom-meet').locator('.tree-toggle').click();await stage('groom-meet').locator('.tree-scene-row .node-title').filter({hasText:'女方独立测试场景'}).click();assert.equal(await page.locator('.photo-editor').last().locator('.group-photo-cell').count(),2);
 });
 await check('per-image notes follow image order, replacement, deletion and reload',async()=>{
 const card=page.locator('.photo-editor').last();
 const cells=card.locator('.group-photo-cell');
 assert.equal(await cells.count(),2);
 await cells.nth(0).locator('.image-note-input').fill('特写：手部动作');
 await cells.nth(1).locator('.image-note-input').fill('中景：人物反应');
 await save();
 await cells.nth(1).getByRole('button',{name:'组内图片上移'}).click();
 assert.equal(await cells.nth(0).locator('.image-note-input').inputValue(),'中景：人物反应');
 assert.equal(await cells.nth(1).locator('.image-note-input').inputValue(),'特写：手部动作');
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=','base64');
 await cells.nth(0).locator('input[type=file]').setInputFiles([{name:'替换镜头.png',mimeType:'image/png',buffer:png}]);await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('已自动保存'));
 assert.equal(await cells.nth(0).locator('.image-note-input').inputValue(),'中景：人物反应');
 await card.locator('.group-add-input').setInputFiles([{name:'追加.png',mimeType:'image/png',buffer:png}]);await page.waitForFunction(()=>document.querySelector('.photo-editor:last-child')?.querySelectorAll('.group-photo-cell').length===3);
 assert.equal(await cells.nth(2).locator('.image-note-input').inputValue(),'');
 await cells.nth(2).locator('.image-note-input').fill('临时备注');await cells.nth(2).getByRole('button',{name:'移除',exact:true}).click();await save();
 const href=await page.locator('.preview-link').getAttribute('href');
 const front=await context.newPage();front.on('pageerror',e=>errors.push(e.message));await front.goto(base+href);const group=front.locator('.shot-card').filter({hasText:'双镜头测试'});await exists(group);assert.deepEqual(await group.locator('.shot-figure figcaption').allTextContents(),['中景：人物反应','特写：手部动作']);await front.close();
 await page.reload();await page.getByRole('button',{name:'共同拍摄',exact:true}).click();if(await stage('groom-meet').locator('.tree-toggle').getAttribute('aria-expanded')==='false')await stage('groom-meet').locator('.tree-toggle').click();await stage('groom-meet').locator('.tree-scene-row .node-title').filter({hasText:'女方独立测试场景'}).click();const saved=page.locator('.photo-editor').last().locator('.image-note-input');assert.deepEqual(await saved.evaluateAll(nodes=>nodes.map(n=>n.value)),['中景：人物反应','特写：手部动作']);
 });
 await check('all original 34+27 sections and 158+107 tasks retained, independently editable',async()=>{
 const stats=await page.evaluate(async()=>{const d=await Guide.published();return Guide.routes(d).map(r=>Guide.routeStats(r))});assert.deepEqual(stats.map(x=>x.tasks),[144,88,33]);assert.equal(await page.evaluate(async()=>Guide.canonicalSourceCount(await Guide.published())),61);assert.equal(stats.reduce((n,x)=>n+x.required,0),151);
 await page.getByRole('button',{name:'男方摄影组',exact:true}).click();await stage('groom-morning').locator('.tree-scene-row .node-title').filter({hasText:'小区空镜'}).click();
 assert.equal(await page.locator('.photo-editor').count(),4);await page.locator('.photo-editor').first().locator('.title-input').fill('测试小区门头');await save();const href=await page.locator('.preview-link').getAttribute('href');const front=await context.newPage();front.on('pageerror',e=>errors.push(e.message));await front.goto(base+href);await exists(front.getByRole('checkbox',{name:'测试小区门头'}));await front.getByRole('checkbox',{name:'测试小区门头'}).check();await front.reload();assert.ok(await front.getByRole('checkbox',{name:'测试小区门头'}).isChecked());await front.locator('.task-filterbar').getByRole('button',{name:'已拍',exact:true}).click();assert.equal(await front.locator('.task-check-row').count(),1);await front.goto(base+'index.html#groom/groom-morning');await exists(front.locator('.scene-card').first());assert.equal(await front.locator('.scene-card').count(),4);await front.close();
 });
 await check('migration preserves images, groups, notes and custom scenes, no duplicate task import',async()=>{
 const legacy=await (await fetch(base+'tests/legacy-guide-v1.json')).json();const m=legacy.roles[0].stages[0].modules[0];m.title='自定义已有目录';m.shots.push({id:'keep-uploaded-group',title:'已上传镜头组',priority:'必拍',note:'整组说明',camera:'',image:'assets/a.png',images:['assets/a.png','assets/b.png'],imageNotes:['甲备注','乙备注']});legacy.roles[0].stages[0].modules.push({id:'keep-custom',title:'用户自定义目录',note:'',shots:[]});const result=await page.evaluate(d=>{const a=Guide.validate(d);return Guide.validate(a)},legacy);const current=result.roles[0].stages[0].modules.find(x=>x.id===m.id);assert.ok(current.note.includes('自定义已有目录'));assert.deepEqual(current.shots.find(x=>x.id==='keep-uploaded-group').images,['assets/a.png','assets/b.png']);assert.deepEqual(current.shots.find(x=>x.id==='keep-uploaded-group').imageNotes,['甲备注','乙备注']);assert.equal(current.shots.filter(x=>!x.pending).length,4);assert.ok(result.roles[0].stages.flatMap(s=>s.modules).some(x=>x.id==='keep-custom'));
 });
 await check('task card directly accepts multiple images, displays its own notes and persists checkbox',async()=>{
 const card=page.locator('.photo-editor').first();const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=','base64');
 const before=await page.locator('.photo-editor').count();await card.locator('.group-add-input').setInputFiles(['门头一.png','门头二.png'].map(name=>({name,mimeType:'image/png',buffer:png})));await exists(card.locator('.group-photo-cell').nth(1));assert.equal(await page.locator('.photo-editor').count(),before);
 await card.locator('.image-note-input').nth(0).fill('推镜');await card.locator('.image-note-input').nth(1).fill('横移');await save();
 const front=await context.newPage();front.on('pageerror',e=>errors.push(e.message));await front.goto(base+await page.locator('.preview-link').getAttribute('href'));const task=front.locator('.shot-card').filter({hasText:'测试小区门头'});await exists(task);assert.equal(await task.locator('.shot-photo').count(),2);assert.deepEqual(await task.locator('figcaption').allTextContents(),['推镜','横移']);assert.ok(await task.getByRole('checkbox',{name:'测试小区门头'}).isChecked());await front.close();
 });
 await check('existing common reference explicitly attaches to original groom task in the groom route',async()=>{
 await page.getByRole('button',{name:'共同拍摄',exact:true}).click();if(await stage('groom-meet').locator('.tree-toggle').getAttribute('aria-expanded')==='false')await stage('groom-meet').locator('.tree-toggle').click();await stage('groom-meet').locator('.tree-scene-row .node-title').filter({hasText:'献花、亲吻'}).click();const pending=page.locator('.photo-editor.pending-card').first(),targetId='legacy-groom-20-1';
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=','base64');await pending.locator('.group-add-input').setInputFiles([{name:'旧图.png',mimeType:'image/png',buffer:png}]);await exists(pending.locator('.group-photo-cell'));await pending.locator('.image-note-input').fill('旧图原备注');await pending.locator('.attach-target').selectOption(targetId);await pending.getByRole('button',{name:'关联到任务',exact:true}).click();await save();const attached=page.locator('[data-shot-id="'+targetId+'"]');await exists(attached);assert.equal(await attached.locator('.group-photo-cell').count(),1);assert.equal(await attached.locator('.image-note-input').inputValue(),'旧图原备注');assert.ok((await page.locator('.preview-link').getAttribute('href')).includes('#groom/'));
 });
 await check('exact original six-stage routes, separate directory objects, all 265 original cards',async()=>{
 const actual=await page.evaluate(async()=>{const d=await Guide.published();return {groups:d.roles.map(r=>({id:r.id,stages:r.stages.map(s=>({title:s.title,modules:s.modules.map(m=>({title:m.title,sources:m.sources.map(x=>x.id),cards:m.shots.filter(x=>!x.pending).map(x=>x.id)}))}))})),stats:Guide.routes(d).map(Guide.routeStats)}});
 assert.deepEqual(actual.groups.map(g=>g.stages.map(s=>s.title)),[["开场空镜","新郎准备","出发迎亲","接亲·女方家","返程·男方家","赴酒店及酒店拍摄"],["开场空镜","新娘准备","伴娘·家人","接亲现场","酒店拍摄"],["接亲·女方家","酒店典礼"]]);
 assert.deepEqual(actual.groups.map(g=>g.stages.flatMap(s=>s.modules).length),[33,25,6]);assert.deepEqual(actual.groups[0].stages[0].modules.map(m=>m.title),['小区空镜','主家房子空镜','屋里空镜','细节空镜：戒指、手捧花、秀禾']);
 const ids=actual.groups.flatMap(g=>g.stages.flatMap(s=>s.modules.flatMap(m=>m.cards)));assert.equal(ids.length,265);assert.equal(new Set(ids).size,265);
 const allSources=actual.groups.flatMap(g=>g.stages.flatMap(s=>s.modules.flatMap(m=>m.sources)));assert.equal(new Set(allSources).size,61);
 assert.ok(actual.groups[0].stages.flatMap(s=>s.modules).some(m=>m.sources.includes('groom-28')));assert.ok(actual.groups[1].stages.flatMap(s=>s.modules).some(m=>m.sources.includes('bride-23')));
 });
 await check('split scene photos and notes move into restored original section',async()=>{
 const prior=await (await fetch(base+'tests/guide-v10-fixture.json')).json();const old=prior.roles[2].stages.find(s=>s.id==='groom-ceremony').modules.find(m=>m.id==='groom-ceremony-3');const card=old.shots.find(x=>!x.pending);card.image='assets/kept.jpg';card.images=['assets/kept.jpg'];card.imageNotes=['保留原备注'];old.shots.push({id:'extra-photo-test',title:'自定义照片',priority:'选拍',image:'assets/custom.jpg',camera:'',note:'保留备注',pending:true});const upgraded=await page.evaluate(v=>Guide.validate(v),prior);const shots=upgraded.roles.flatMap(r=>r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots)));assert.ok(shots.some(x=>x.id===card.id&&x.imageNotes[0]==='保留原备注'));assert.ok(shots.some(x=>x.id==='extra-photo-test'&&x.image==='assets/custom.jpg'));assert.ok(upgraded.roles[2].stages.length>=2);
 });
 await check('restore V8 light palette, stage cards, scene thumbnails and photo-first card layout without losing current tasks',async()=>{
 const front=await context.newPage();front.on('pageerror',e=>errors.push(e.message));await front.goto(base+'index.html');await exists(front.locator('.role-card').first());assert.equal(await front.locator('html').evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(247, 246, 242)');assert.equal(await front.locator('.role-card').first().evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(255, 255, 255)');
 await front.goto(base+'index.html#groom');await exists(front.locator('.stage-card').first());assert.equal(await front.locator('.stage-card').count(),7); // Six original stages plus the custom stage created above.
 await front.goto(base+'index.html#groom/groom-morning');await exists(front.locator('.scene-card').first());assert.equal(await front.locator('.scene-card').count(),4);await exists(front.locator('.scene-card .scene-thumb').first());await front.locator('.scene-card').first().click();await exists(front.locator('.shot-card .shot-photo').first());assert.equal(await front.locator('.shot-card').first().evaluate(n=>n.firstElementChild.classList.contains('shot-gallery')),true);assert.equal(await front.locator('.shot-card').first().evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(255, 255, 255)');assert.ok(await front.getByRole('checkbox',{name:'测试小区门头'}).isChecked());await front.setViewportSize({width:390,height:844});await exists(front.locator('.mobile-directory'));assert.equal(await front.locator('.shot-gallery.multi').first().evaluate(n=>getComputedStyle(n).display),'flex');await front.close();
 });
 await check('mobile compact single and multi image cards, no-image card, full-size viewer and unchanged desktop',async()=>{
 await page.getByRole('button',{name:'男方摄影组',exact:true}).click();await stage('groom-morning').locator('.tree-scene-row .node-title').filter({hasText:'小区空镜'}).click();
 const single=page.locator('.photo-editor').nth(1),png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=','base64');
 await single.locator('.group-add-input').setInputFiles([{name:'单图.png',mimeType:'image/png',buffer:png}]);await exists(single.locator('.group-photo-cell'));await single.locator('.image-note-input').fill('单图独立备注');await save();
 const front=await context.newPage();front.on('pageerror',e=>errors.push(e.message));await front.goto(base+'index.html#groom/groom-morning/groom-morning-1');await exists(front.locator('.shot-card .shot-photo').first());
 const cards=front.locator('.shot-card'),group=cards.nth(0),one=cards.nth(1),empty=cards.nth(2);
 assert.equal(await group.locator('.shot-gallery').evaluate(n=>getComputedStyle(n).display),'grid');assert.equal(await one.locator('.shot-copy').evaluate(n=>getComputedStyle(n).paddingTop),'23px');
 await front.setViewportSize({width:390,height:844});
 assert.equal(await group.locator('.shot-gallery').evaluate(n=>getComputedStyle(n).display),'flex');
 assert.equal(await group.locator('.shot-photo').first().evaluate(n=>n.getBoundingClientRect().height),84);
 assert.equal(await one.evaluate(n=>getComputedStyle(n).display),'grid');assert.equal(await one.locator('.shot-photo').evaluate(n=>n.getBoundingClientRect().height),76);
 assert.equal(await empty.locator('.shot-copy').evaluate(n=>getComputedStyle(n).paddingTop),'10px');assert.ok(await empty.evaluate(n=>n.getBoundingClientRect().height<160));
 assert.deepEqual(await group.locator('figcaption').allTextContents(),['推镜','横移']);assert.equal(await one.locator('figcaption').textContent(),'单图独立备注');
 assert.ok(await group.getByRole('checkbox',{name:'测试小区门头'}).isChecked());await one.locator('.photo-button').click();await exists(front.locator('#lightbox'));await front.locator('#close-image').click();
 for(const width of [320,390,430]){await front.setViewportSize({width,height:844});assert.ok(await front.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
 await front.close();
 });
 await check('V15 migration preserves all cards, custom extra images, duplicate report and old links',async()=>{
 const before=await (await fetch(base+'tests/guide-v15-fixture.json')).json();const br=before.roles[1].stages.find(s=>s.id==='bride-return').modules[0];br.shots.push({id:'custom-bride-return',title:'已上传的女方自定义返程镜头',priority:'选拍',image:'assets/duplicate.png',images:['assets/duplicate.png'],imageNotes:['原备注'],note:'完整说明',camera:''});const gm=before.roles[0].stages.find(s=>s.id==='groom-return').modules[0];gm.shots[0].image='assets/other.png';gm.shots[0].images=['assets/other.png'];gm.shots[0].imageNotes=['另一备注'];
 const result=await page.evaluate(async v=>{const d=Guide.validate(v),all=d.roles.flatMap(r=>r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots))),png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=';const report=await Guide.findDuplicatePhotos(d,{'assets/duplicate.png':png,'assets/other.png':png});return {version:d.version,ids:all.map(x=>x.id),card:all.find(x=>x.id==='custom-bride-return'),shared:d.roles[2].stages.some(s=>s.modules.some(m=>m.shots.some(x=>x.id==='custom-bride-return'))),report,stable:JSON.stringify(d)===JSON.stringify(Guide.validate(d))}},before);
 assert.equal(result.version,8);assert.equal(result.ids.length,before.roles.flatMap(r=>r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots))).length);assert.equal(new Set(result.ids).size,result.ids.length);assert.equal(result.card.imageNotes[0],'原备注');assert.ok(result.shared);assert.equal(result.report.groups.length,1);assert.equal(result.report.groups[0].length,2);assert.ok(result.stable);
 const isolated=await browser.newContext();const admin=await isolated.newPage();await admin.goto(base+'admin.html');await exists(admin.locator('.role-tabs'));await admin.evaluate(async v=>{await Guide.writeDraft({data:v,images:{'assets/duplicate.png':'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII='}})},before);await admin.reload();await exists(admin.locator('.role-tabs'));assert.equal(await admin.evaluate(async()=> (await Guide.readDraft()).data.version),8);assert.equal(await admin.evaluate(async()=> (await Guide.readUpgradeBackup('before-v20-meta')).data.version),3);assert.ok(await admin.evaluate(async()=>!!(await Guide.readDraft()).images['assets/duplicate.png']));await admin.locator('#duplicates').click();await exists(admin.getByRole('heading',{name:'重复图片检查'}));await isolated.close();
 });
 await check('no empty common door, game or first look entry; original route cards retained',async()=>{
 const result=await page.evaluate(async()=>{const d=await Guide.published(),find=(r,key)=>d.roles.find(x=>x.id===r).stages.flatMap(s=>s.modules).find(m=>(m.canonicalSceneId||m.id)===key),g=find('groom','groom-meet-1'),b=find('bride','groom-meet-1');return {common:d.roles[2].stages.flatMap(s=>s.modules.map(m=>m.title)),groom:g.shots.map(x=>x.id),bride:b.shots.map(x=>x.id),views:Guide.sceneViews(d,g).length,archive:d.hiddenSharedDirectories.length}});
 assert.ok(!result.common.includes('挤门镜头')&&!result.common.includes('游戏镜头')&&!result.common.includes('有无 first look'));assert.deepEqual(result.groom,['legacy-groom-17-1','legacy-groom-17-2','legacy-groom-17-3']);assert.deepEqual(result.bride,['legacy-bride-18-1','legacy-bride-18-2','legacy-bride-18-3']);assert.equal(result.views,2);assert.equal(result.archive,3);
 const front=await context.newPage();await front.goto(base+'index.html#shared/groom-meet');await exists(front.locator('.scene-card').first());assert.equal(await front.locator('.scene-card').filter({hasText:'挤门镜头'}).count(),0);await front.goto(base+'index.html#shared/groom-meet/groom-meet-1');await exists(front.locator('[data-shot-id="legacy-groom-17-1"]'));assert.ok(front.url().includes('#groom/'));await front.getByRole('link',{name:'女方摄影组（3）',exact:true}).click();await exists(front.locator('[data-shot-id="legacy-bride-18-1"]'));assert.equal(await front.locator('[data-shot-id^="legacy-groom-17-"]').count(),0);await front.close();
 await page.getByRole('button',{name:'共同拍摄',exact:true}).click();if(await stage('groom-meet').locator('.tree-toggle').getAttribute('aria-expanded')==='false')await stage('groom-meet').locator('.tree-toggle').click();assert.equal(await stage('groom-meet').locator('.tree-scene-row .node-title').filter({hasText:'挤门镜头'}).count(),0);
 });
 await check('V19 migration retains a genuine common door reference, including photo and note',async()=>{
 const old=await (await fetch(base+'tests/guide-v19-fixture.json')).json();old.roles[2].stages[0].modules[0].shots.push({id:'custom-common-door',title:'自定义共同挤门参考',priority:'选拍',image:'assets/door.jpg',images:['assets/door.jpg'],imageNotes:['用户原备注'],note:'',camera:'',pending:true});const result=await page.evaluate(v=>Guide.validate(v),old);const door=result.roles[2].stages[0].modules.find(m=>m.id==='groom-meet-1');assert.equal(door.shots[0].id,'custom-common-door');assert.equal(door.shots[0].imageNotes[0],'用户原备注');assert.ok(!result.roles[2].stages[0].modules.some(m=>m.id==='groom-meet-3'));
 });
 await check('V17 duplicate directory migration preserves every ID, picture and note',async()=>{
 const old=await (await fetch(base+'tests/guide-v17-fixture.json')).json(),st=old.roles[2].stages[2];for(let i=1;i<=2;i++){st.modules.push({id:'duplicate-entry-'+i,title:'新郎新娘入场',note:'说明'+i,shots:[{id:'entry-card-'+i,title:'入场'+i,priority:'选拍',image:'assets/entry'+i+'.jpg',images:['assets/entry'+i+'.jpg'],imageNotes:['备注'+i],note:'',camera:''}],sources:[],tasks:[]});st.modules.push({id:'duplicate-first-'+i,title:'First Look',note:'',shots:[{id:'first-card-'+i,title:'第一眼'+i,priority:'选拍',image:'assets/first'+i+'.jpg',note:'',camera:''}],sources:[],tasks:[]})}
 const result=await page.evaluate(v=>{const d=Guide.validate(v),cards=d.roles.flatMap(r=>r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots))),entry=d.roles[2].stages.find(s=>s.id==='groom-hotel').modules.filter(m=>m.title==='新郎新娘入场'),first=d.roles[2].stages.find(s=>s.id==='groom-return').modules.find(m=>m.id==='groom-first-1');return {count:cards.length,entries:entry.length,entry:entry[0],first:first.shots.map(x=>x.id),stable:JSON.stringify(d)===JSON.stringify(Guide.validate(d))}},old);assert.equal(result.count,old.roles.flatMap(r=>r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots))).length);assert.equal(result.entries,1);assert.equal(result.entry.shots.length,2);assert.deepEqual(result.entry.shots.map(x=>x.imageNotes[0]),['备注1','备注2']);assert.ok(result.entry.note.includes('说明1')&&result.entry.note.includes('说明2'));assert.ok(result.first.includes('first-card-1')&&result.first.includes('first-card-2'));assert.ok(result.stable);
 });
 await check('field grouping merges exact shared original pairs only, preserves every photo and note',async()=>{
 const result=await page.evaluate(async()=>{const d=await Guide.published(),m=d.roles[2].stages.flatMap(s=>s.modules).find(m=>m.id==='groom-hotel-3'),a=m.shots[0],b=m.shots[3];Guide.setPhotos(a,['assets/a.jpg'],['甲备注']);Guide.setPhotos(b,['assets/b.jpg'],['乙备注']);const original=JSON.stringify(m),field=Guide.fieldCards(m,'shared');return {groups:Guide.sameOriginalDuplicates(d).length,stats:d.roles.map(Guide.fieldStats),raw:m.shots.length,count:field.length,paths:Guide.photoPaths(field[0]),notes:Guide.photoNotes(field[0]),unchanged:original===JSON.stringify(m)}});
 assert.equal(result.groups,14);assert.deepEqual(result.stats.map(x=>x.tasks),[144,88,19]);assert.equal(result.raw,6);assert.equal(result.count,3);assert.deepEqual(result.paths,['assets/a.jpg','assets/b.jpg']);assert.deepEqual(result.notes,['甲备注','乙备注']);assert.ok(result.unchanged);
 });
 await check('field checklist counts each shared task once and unchecking clears both original IDs',async()=>{
 const isolated=await browser.newContext({viewport:{width:390,height:844}}),front=await isolated.newPage();front.on('pageerror',e=>errors.push(e.message));await front.goto(base+'index.html#shared/groom-hotel/groom-hotel-3');await exists(front.locator('.shot-card').first());assert.equal(await front.locator('.shot-card').count(),3);const task=front.getByRole('checkbox',{name:'酒店外景 / 门头',exact:true});await task.check();assert.ok((await front.locator('.scene-progress').textContent()).includes('1/3'));const state=await front.evaluate(()=>JSON.parse(localStorage.getItem('enwan-checklist-shared')));assert.ok(state.includes('legacy-groom-31-1')&&state.includes('legacy-bride-24-1'));await front.reload();assert.ok(await task.isChecked());await task.uncheck();const reset=await front.evaluate(()=>JSON.parse(localStorage.getItem('enwan-checklist-shared')));assert.ok(!reset.includes('legacy-groom-31-1')&&!reset.includes('legacy-bride-24-1'));
 await front.goto(base+'index.html#groom');await exists(front.locator('.field-continue'));await front.locator('.field-continue').click();await exists(front.locator('.shot-card').first());assert.equal(await front.locator('.filterbar button.active').textContent(),'必拍');assert.equal(await front.locator('.task-filterbar button.active').textContent(),'未拍');assert.ok(await front.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await isolated.close();
 });
 await check('new wedding resets only selected route, does not erase images or other route progress',async()=>{
 const isolated=await browser.newContext(),front=await isolated.newPage();front.on('dialog',d=>d.accept());await front.goto(base+'index.html#groom');await exists(front.locator('.reset-progress'));await front.evaluate(()=>{localStorage.setItem('enwan-checklist-groom',JSON.stringify(['legacy-groom-1-1']));localStorage.setItem('enwan-checklist-bride',JSON.stringify(['legacy-bride-1-1']))});await front.locator('.reset-progress').click();assert.deepEqual(await front.evaluate(()=>JSON.parse(localStorage.getItem('enwan-checklist-groom'))),[]);assert.deepEqual(await front.evaluate(()=>JSON.parse(localStorage.getItem('enwan-checklist-bride'))),['legacy-bride-1-1']);await isolated.close();
 });
 await check('independent local wedding profiles preserve original progress and share guide',async()=>{
 const isolated=await browser.newContext({viewport:{width:390,height:844}}),front=await isolated.newPage();front.on('pageerror',e=>errors.push(e.message));front.on('dialog',d=>d.accept('12月婚礼A'));await front.goto(base+'index.html#groom');await exists(front.locator('.wedding-select'));await front.evaluate(()=>localStorage.setItem('enwan-checklist-groom',JSON.stringify(['legacy-groom-1-1'])));await front.locator('.wedding-add').click();assert.equal(await front.locator('.wedding-select option:checked').textContent(),'12月婚礼A');await front.goto(base+'index.html#groom/groom-morning/groom-morning-1');const task=front.getByRole('checkbox',{name:'小区大门 / 门头环境',exact:true});await exists(task);assert.equal(await task.isChecked(),false);await task.check();await front.reload();assert.ok(await task.isChecked());await front.goto(base+'index.html#groom');await front.locator('.wedding-add').click();await front.goto(base+'index.html#groom/groom-morning/groom-morning-1');await exists(task);assert.equal(await task.isChecked(),false);await front.goto(base+'index.html#groom');await front.locator('.wedding-select').selectOption('original');await front.goto(base+'index.html#groom/groom-morning/groom-morning-1');await exists(task);assert.ok(await task.isChecked());await isolated.close();
 });
 await check('offline reload and navigation works with cached shell and local photo, progress persists',async()=>{
 const isolated=await browser.newContext({viewport:{width:390,height:844}}),front=await isolated.newPage();front.on('pageerror',e=>errors.push(e.message));await front.goto(base+'index.html#groom/groom-morning/groom-morning-1');await exists(front.locator('.shot-card').first());await front.waitForFunction(()=>!!navigator.serviceWorker.controller);await front.evaluate(async()=>{const d=await Guide.published(),x=d.roles[0].stages[0].modules[0].shots[0];Guide.setPhotos(x,['assets/offline-test.png'],['离线备注']);await Guide.writeDraft({data:d,images:{'assets/offline-test.png':'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII='}})});
 await isolated.setOffline(true);await front.reload();await exists(front.locator('.shot-photo'));assert.ok(await front.locator('.shot-photo').evaluate(img=>img.complete&&img.naturalWidth>0));await front.getByRole('checkbox',{name:'小区大门 / 门头环境',exact:true}).check();await front.reload();assert.ok(await front.getByRole('checkbox',{name:'小区大门 / 门头环境',exact:true}).isChecked());await front.goto(base+'index.html#bride/bride-morning');await exists(front.locator('.scene-card').first());assert.ok((await front.locator('#offline-status').textContent()).includes('离线'));await front.goto(base+'admin.html');await exists(front.locator('.role-tabs'));await isolated.close();
 });
 assert.deepEqual(errors,[]);console.log('ALL BROWSER CHECKS PASSED');
}finally{await browser.close()}
