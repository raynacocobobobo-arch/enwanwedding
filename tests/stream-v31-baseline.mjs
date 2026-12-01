import {chromium} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const d=JSON.parse(fs.readFileSync('guide.json','utf8')),ledger=JSON.parse(fs.readFileSync('review-v29/ledger.json','utf8')),paths=x=>(x.images||[x.image]).filter(Boolean),common=d.roles.find(r=>r.id==='shared'),early=common.stages.find(s=>s.id==='shared-morning'),routes=d.roles.filter(r=>r.id!=='shared').map(r=>({...r,stages:[{...r.stages[0],modules:[...early.modules,...r.stages[0].modules]},...r.stages.slice(1),...common.stages.filter(s=>s!==early)]}));
const assets=new Set(),groups=new Set(),context=vm.createContext({Guide:{photoPaths:paths}});vm.runInContext(fs.readFileSync('review-v29-1.js','utf8')+'\nthis.Review=Review;',context);
for(const r of d.roles)for(const s of r.stages)for(const m of s.modules)for(const x of m.shots){for(const g of context.Review.groups(d,x)){groups.add(g.id);for(const f of g.frames){assert.ok(f.technique.trim()&&f.direction.trim());assets.add(f.path)}}}
const cleanContext=vm.createContext({});vm.runInContext(fs.readFileSync('guide-v33.js','utf8')+'\nthis.Guide=Guide;',cleanContext);const cleaned=cleanContext.Guide.cleanFieldText('原参考卡片：图片24\n录音要清晰\n原参考卡片：U940cdafad7484345f51a3fb0\n录音要清晰');assert.equal(cleaned,'录音要清晰');assert.equal(cleanContext.Guide.cleanFieldText('原文：可单拍可组合。本环节原文未附参考图'),'可单拍可组合。');assert.equal(d.roles.flatMap(r=>r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots))).length,150);assert.equal(assets.size,337);assert.equal(groups.size,293);assert.equal(ledger.reviewed,337);for(const p of assets)assert.ok(fs.statSync(p).size>0,p);
const browser=await chromium.launch({headless:true}),ctx=await browser.newContext({viewport:{width:402,height:874},isMobile:true,hasTouch:true,deviceScaleFactor:3,serviceWorkers:'block'}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));const root='http://127.0.0.1:8080/';
try{
 await p.goto(root);await p.locator('.field-entry').first().waitFor();assert.equal(await p.locator('.field-entry').count(),2);

 const allAssets=new Set();
 for(const r of routes){
  for(const phase of ['prepare','meet','return','ceremony']){
   await p.goto(root+'index.html#'+r.id+'/'+phase);await p.locator('.phase-summary').waitFor();await p.locator('.phase-stat[data-filter="all"]').click();await p.waitForFunction(()=>document.querySelector('.phase-stat.active')?.dataset.filter==='all');
   const shots=r.stages.flatMap(s=>s.modules.filter(m=>{
    const returnModule=s.id==='groom-meet'&&['groom-meet-7','1fdf2528-8284-4a20-a8e0-58ff6b1ed201'].includes(m.id);
    const id=s.id==='groom-hotel'?'ceremony':s.id==='groom-return'||returnModule?'return':s.id==='groom-meet'?'meet':'prepare';
    return id===phase
   }).flatMap(m=>m.shots.filter(x=>!x.pending||paths(x).length)));
   const actual=await p.locator('.stream-card').evaluateAll(nodes=>nodes.map(n=>({id:n.dataset.shotId,paths:[...n.querySelectorAll('[data-review-path]')].map(x=>x.dataset.reviewPath)})));
   assert.deepEqual(actual.map(x=>x.id),shots.map(x=>x.id),r.id+' '+phase);
   for(const [i,x] of shots.entries()){assert.deepEqual(actual[i].paths.slice().sort(),paths(x).slice().sort());actual[i].paths.forEach(z=>allAssets.add(z))}
   assert.equal(await p.locator('.phase-tab').count(),4);
   assert.equal(await p.locator('.phase-tab.active').getAttribute('data-phase'),phase);
   assert.equal(await p.locator('.phase-summary').getAttribute('data-phase'),phase);
   assert.equal(await p.locator('.continuous-group').count(),await p.locator('.continuous-group > .unified-guidance').count());
   for(const width of [375,402,430,768,1440]){await p.setViewportSize({width,height:874});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width)}
  }
 }
 assert.equal(allAssets.size,337);

 await p.setViewportSize({width:402,height:874});
 await p.goto(root+'index.html#groom/prepare');await p.locator('.phase-summary').waitFor();
 await p.locator('.phase-stat[data-filter="pending"]').click();await p.waitForFunction(()=>document.querySelector('.phase-stat.active')?.dataset.filter==='pending');
 const moduleId='shared-morning-house',module=p.locator('.phase-module[data-module="'+moduleId+'"]');
 await module.click();await p.waitForFunction(id=>document.querySelector('.phase-module.active')?.dataset.module===id,moduleId);
 assert.equal(await p.locator('.stream-scene').count(),1);
 const first=p.locator('.stream-card').first(),firstId=await first.getAttribute('data-shot-id');
 const getNum=async f=>Number(await p.locator('.phase-stat[data-filter="'+f+'"] .phase-stat-number').textContent());
 const requiredBefore=await getNum('required'),requiredFirst=await first.locator('.priority').textContent()==='必拍';
 await first.locator('.stream-done').click();assert.equal(await getNum('required'),requiredBefore-(requiredFirst?1:0));
 assert.equal(await p.locator('[data-shot-id="'+firstId+'"]').count(),0);
 await p.locator('.phase-stat[data-filter="all"]').click();await p.waitForFunction(()=>document.querySelector('.phase-stat.active')?.dataset.filter==='all');
 await module.click();await p.waitForFunction(id=>document.querySelector('.phase-module.active')?.dataset.module===id,moduleId);
 assert.equal(await p.locator('[data-shot-id="'+firstId+'"] .task-check').isChecked(),true);
 await p.locator('[data-shot-id="'+firstId+'"] .stream-undo').click();
 assert.equal(await getNum('required'),requiredBefore);
 await p.locator('.phase-stat[data-filter="pending"]').click();await p.waitForFunction(()=>document.querySelector('.phase-stat.active')?.dataset.filter==='pending');
 await module.click();await p.waitForFunction(id=>document.querySelector('.phase-module.active')?.dataset.module===id,moduleId);
 const pendingBefore=await getNum('pending'),optionalIds=await p.locator('.stream-card').evaluateAll(nodes=>nodes.filter(n=>n.querySelector('.priority')?.textContent==='选拍').map(n=>n.dataset.shotId));
 p.once('dialog',d=>d.accept());await p.locator('.phase-complete-module[data-module="'+moduleId+'"]').click();
 await p.waitForFunction(id=>!document.querySelector('.phase-module[data-module="'+id+'"]'),moduleId);
 assert.equal(await getNum('pending'),pendingBefore-1);
 assert.equal(await p.locator('[data-scene-id="'+moduleId+'"]').count(),0);
 await p.reload();await p.locator('.phase-summary').waitFor();assert.equal(await module.count(),0);
 await p.locator('.phase-stat[data-filter="all"]').click();await p.waitForFunction(()=>document.querySelector('.phase-stat.active')?.dataset.filter==='all');
 await module.click();await p.waitForFunction(id=>document.querySelector('.phase-module.active')?.dataset.module===id,moduleId);
 assert.ok(await module.evaluate(n=>n.classList.contains('complete')));
 for(const id of optionalIds)assert.equal(await p.locator('[data-shot-id="'+id+'"] .task-check').isChecked(),false);
 const doneCard=p.locator('.stream-card.is-done').first();await doneCard.locator('.stream-view').click();await doneCard.locator('.shot-photo').first().click();await p.locator('#lightbox').waitFor();await p.locator('#close-image').click();
 await doneCard.locator('.stream-undo').click();await p.locator('.phase-stat[data-filter="pending"]').click();await p.waitForFunction(()=>document.querySelector('.phase-stat.active')?.dataset.filter==='pending');assert.ok(await module.count());
 await p.locator('.phase-tab[data-phase="ceremony"]').click();await p.waitForFunction(()=>document.querySelector('.phase-summary')?.dataset.phase==='ceremony');
 await p.locator('.phase-tab[data-phase="prepare"]').click();await p.waitForFunction(()=>document.querySelector('.phase-summary')?.dataset.phase==='prepare');assert.ok(await module.count());
 await p.goto(root+'index.html#bride/prepare');await p.waitForFunction(()=>document.querySelector('.stream-role')?.textContent.includes('女方'));assert.equal(await p.locator('.stream-card.is-done').count(),0);
 await p.goto(root+'index.html#groom/groom-morning/shared-morning-house');await p.waitForFunction(()=>document.querySelector('.phase-module.active')?.dataset.module==='shared-morning-house');assert.equal(await p.locator('.stream-scene').count(),1);
 const failures=await p.evaluate(async refs=>{const failed=[];for(let i=0;i<refs.length;i+=12){const batch=await Promise.all(refs.slice(i,i+12).map(path=>new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(null);img.onerror=()=>resolve(path);img.src=path})));failed.push(...batch.filter(Boolean))}return failed},[...assets]);assert.deepEqual(failures,[]);
 await p.setViewportSize({width:1280,height:900});await p.goto(root+'admin.html');assert.equal(await p.locator('#cloud-save,#cloud-reload').count(),0);assert.equal(await p.locator('script[src*="cloud-"]').count(),0);assert.equal(await p.getByText('授权发布到 GitHub',{exact:true}).count(),0);await p.locator('.role-tabs button').nth(2).click();const target=p.locator('[data-directory-id="shared-morning-house"]');if(!await target.count())await p.locator('[data-stage-id="shared-morning"] .tree-toggle').click();await target.click();assert.equal(await p.locator('.image-note-input,.review-frame-editor,.compact-supplement').count(),0);assert.equal(await p.getByText('补充机位',{exact:true}).count(),0);assert.equal(await p.getByText('补充要求',{exact:true}).count(),0);assert.equal(await p.getByText('V29',{exact:true}).count(),0);assert.ok(await p.locator('.review-editor-group').first().locator('.editor-photo').first().evaluate(n=>n.getBoundingClientRect().top<n.closest('.review-editor-group').querySelector('.inline-technique').getBoundingClientRect().top),'reference photos must precede guidance');
 const field=p.locator('.review-editor-group textarea.inline-technique').first();await field.waitFor();await field.fill('V31 草稿验证 · 固定');await p.locator('#save').click();await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('已自动保存'));const url=root+'index.html?draft=1#groom/groom-morning/shared-morning-house';await p.goto(url);const scene=p.locator('.stream-scene').filter({has:p.locator('[data-scene-id="shared-morning-house"]')});await scene.locator('.review-frame-technique').first().waitFor();assert.equal(await scene.locator('.review-frame-technique').first().textContent(),'V31 草稿验证 · 固定');await p.goto(url.replace('?draft=1',''));await p.locator('.phase-stat[data-filter="all"]').click();await p.waitForFunction(()=>document.querySelector('.phase-stat.active')?.dataset.filter==='all');await p.locator('.phase-module[data-module="shared-morning-house"]').click();await scene.locator('.stream-card').first().waitFor();const reviewed=scene.locator('.stream-card').first();if(await reviewed.locator('.stream-view').isVisible())await reviewed.locator('.stream-view').click();await scene.locator('.review-frame-technique').first().waitFor();assert.notEqual(await scene.locator('.review-frame-technique').first().textContent(),'V31 草稿验证 · 固定');
 assert.deepEqual(errors,[]);console.log('PASS four phase pages, full task/image coverage, stage filters, module completion, role progress, responsive navigation and admin draft isolation');
}finally{await browser.close()}
