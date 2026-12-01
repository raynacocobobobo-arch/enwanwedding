import {chromium} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const d=JSON.parse(fs.readFileSync('guide.json','utf8')),ledger=JSON.parse(fs.readFileSync('review-v29/ledger.json','utf8')),paths=x=>(x.images||[x.image]).filter(Boolean),common=d.roles.find(r=>r.id==='shared'),early=common.stages.find(s=>s.id==='shared-morning'),routes=d.roles.filter(r=>r.id!=='shared').map(r=>({...r,stages:[{...r.stages[0],modules:[...early.modules,...r.stages[0].modules]},...r.stages.slice(1),...common.stages.filter(s=>s!==early)]}));
const assets=new Set(),groups=new Set(),context=vm.createContext({Guide:{photoPaths:paths}});vm.runInContext(fs.readFileSync('review-v29-1.js','utf8')+'\nthis.Review=Review;',context);
for(const r of d.roles)for(const s of r.stages)for(const m of s.modules)for(const x of m.shots){for(const g of context.Review.groups(d,x)){groups.add(g.id);for(const f of g.frames){assert.ok(f.technique.trim()&&f.direction.trim());assets.add(f.path)}}}
const cleanContext=vm.createContext({});vm.runInContext(fs.readFileSync('guide-v33.js','utf8')+'\nthis.Guide=Guide;',cleanContext);const cleaned=cleanContext.Guide.cleanFieldText('原参考卡片：图片24\n录音要清晰\n原参考卡片：U940cdafad7484345f51a3fb0\n录音要清晰');assert.equal(cleaned,'录音要清晰');assert.equal(cleanContext.Guide.cleanFieldText('原文：可单拍可组合。本环节原文未附参考图'),'可单拍可组合。');assert.equal(d.roles.flatMap(r=>r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots))).length,150);assert.equal(assets.size,337);assert.equal(groups.size,293);assert.equal(ledger.reviewed,337);for(const p of assets)assert.ok(fs.statSync(p).size>0,p);
const browser=await chromium.launch({headless:true}),ctx=await browser.newContext({viewport:{width:402,height:874},isMobile:true,hasTouch:true,deviceScaleFactor:3,serviceWorkers:'block'}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));const root='http://127.0.0.1:8080/';
try{
 await p.goto(root);await p.locator('.field-entry').first().waitFor();assert.equal(await p.locator('.field-entry').count(),2);
 assert.equal(await p.locator('.field-entry .role-illustration').count(),2);
 assert.equal(await p.locator('details.field-settings').count(),0);
 const alignment=await p.evaluate(()=>{const a=document.querySelector('.wedding-select').getBoundingClientRect(),b=document.querySelector('.wedding-add').getBoundingClientRect();return Math.abs(a.top-b.top)<1&&Math.abs(a.height-b.height)<1});assert.ok(alignment,'wedding controls aligned');
 await p.locator('.wedding-add').click();const dateName=await p.evaluate(()=>{const d=new Date();return d.getFullYear()+' '+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')});assert.equal(await p.locator('.wedding-name-input').inputValue(),dateName);
 await p.locator('.wedding-create-cancel').click();



 const allAssets=new Set();
 for(const r of routes){
  for(const phase of ['prepare','meet','return','ceremony']){
   await p.goto(root+'index.html#'+r.id+'/'+phase);await p.locator('.phase-summary[data-phase="'+phase+'"]').waitFor();assert.ok(await p.locator('body').evaluate((n,id)=>n.classList.contains('role-'+id),r.id));
   const toggle=p.locator('.phase-toggle-all');if(await toggle.getAttribute('aria-pressed')!=='true')await toggle.click();
   const expected=r.stages.flatMap(s=>s.modules.filter(m=>{
    const returnModule=s.id==='groom-meet'&&['groom-meet-7','1fdf2528-8284-4a20-a8e0-58ff6b1ed201'].includes(m.id);
    const id=s.id==='groom-hotel'?'ceremony':s.id==='groom-return'||returnModule?'return':s.id==='groom-meet'?'meet':'prepare';return id===phase
   }).flatMap(m=>m.shots.filter(x=>!x.pending||paths(x).length)));
   const actual=[];
   const tabIds=await p.locator('.phase-module').evaluateAll(ns=>ns.map(n=>n.dataset.tab));
   for(const id of tabIds){
    await p.locator('.phase-module[data-tab="'+id+'"]').click();
    await p.waitForFunction(id=>document.querySelector('.phase-module.active')?.dataset.tab===id,id);
    assert.equal(await p.locator('.phase-active-name,.phase-active-count').count(),0);assert.ok(await p.locator('.phase-shot-link').count()>0,'shot index missing '+id);
    const cards=await p.locator('.stream-card').evaluateAll(ns=>ns.map(n=>({id:n.dataset.shotId,paths:[...n.querySelectorAll('[data-review-path]')].map(x=>x.dataset.reviewPath)})));
    actual.push(...cards);for(const c of cards)c.paths.forEach(z=>allAssets.add(z));
    assert.equal(await p.locator('.continuous-group').count(),await p.locator('.continuous-group > .unified-guidance').count());
   }
   assert.deepEqual(actual.map(x=>x.id).sort(),expected.map(x=>x.id).sort(),r.id+' '+phase);
   for(const x of expected){const y=actual.find(z=>z.id===x.id);assert.deepEqual(y.paths.slice().sort(),paths(x).slice().sort())}
   assert.equal(await p.locator('.phase-tab').count(),4);
   for(const width of [375,402,430,768,1440]){await p.setViewportSize({width,height:874});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width);assert.ok(await p.locator('.phase-toolbar').evaluate(n=>n.getBoundingClientRect().height<245),'toolbar oversized '+width)}
   await p.setViewportSize({width:402,height:874});
  }
 }
 assert.equal(allAssets.size,337);


 await p.goto(root+'index.html#groom/groom-preparation/groom-morning-4');await p.locator('.phase-summary').waitFor();
 const toggle=p.locator('.phase-toggle-all');if(await toggle.getAttribute('aria-pressed')==='true')await toggle.click();
 const moduleId='groom-morning-4',scene=p.locator('.stream-scene').filter({has:p.locator('[data-scene-id="'+moduleId+'"]')});
 await scene.waitFor();const first=scene.locator('.stream-card').first(),firstId=await first.getAttribute('data-shot-id');
 const foldCard=scene.locator('.stream-card').first(),foldTitle=foldCard.locator('.stream-task-title');
 await foldTitle.click();assert.equal(await foldTitle.getAttribute('aria-expanded'),'false');assert.equal(await foldCard.locator('.stream-task-content').isVisible(),false);assert.equal(await foldCard.locator('.task-check').isChecked(),false);
 await foldTitle.click();assert.equal(await foldCard.locator('.stream-task-content').isVisible(),true);
 const paired=scene.locator('.review-groups:has(> .review-group:nth-child(2)) > .review-group.continuous-group[role="button"]').first();if(await paired.count()){await paired.click();assert.equal(await paired.getAttribute('aria-expanded'),'false');assert.equal(await paired.locator('.shot-gallery').isVisible(),false);await paired.click();assert.equal(await paired.locator('.shot-gallery').isVisible(),true)}
 const countBefore=await scene.locator('.stream-card').count();assert.equal(await p.locator('.phase-shot-link').count(),countBefore);await p.locator('.phase-shot-link').last().click();await p.locator('.phase-shot-link').first().click();
 await first.locator('.stream-done').click();assert.equal(await scene.locator('.stream-card').count(),countBefore-1);assert.equal(await p.locator('[data-shot-id="'+firstId+'"]').count(),0);assert.equal(await p.locator('.phase-shot-link[data-target="'+firstId+'"]').count(),0);
 await p.locator('.phase-undo-batch').click();assert.equal(await p.locator('[data-shot-id="'+firstId+'"] .stream-done').getAttribute('aria-pressed'),'false');
 await p.locator('[data-shot-id="'+firstId+'"] .stream-done').click();await toggle.click();
 assert.equal(await p.locator('[data-shot-id="'+firstId+'"] .stream-done').getAttribute('aria-pressed'),'true');
 assert.equal(await scene.locator('.stream-card').count(),countBefore);
 await p.locator('[data-shot-id="'+firstId+'"] .stream-done').click();await toggle.click();assert.equal(await scene.locator('.stream-card').count(),countBefore);
 const optionalIds=await scene.locator('.stream-card').evaluateAll(ns=>ns.filter(n=>n.querySelector('.priority')?.textContent==='选拍').map(n=>n.dataset.shotId));
 let prompts=0;const reject=d=>{prompts++;d.dismiss()};p.on('dialog',reject);
 await p.locator('.phase-batch-done').click();await p.waitForFunction(id=>!document.querySelector('.phase-module[data-tab="'+id+'"]'),moduleId);
 assert.equal(prompts,0);p.off('dialog',reject);
 await p.locator('.phase-undo-batch').click();await scene.waitFor();assert.ok(await p.locator('.phase-module[data-tab="'+moduleId+'"]').count());
 await p.locator('.phase-batch-done').click();await p.waitForFunction(id=>!document.querySelector('.phase-module[data-tab="'+id+'"]'),moduleId);
 await p.reload();await p.locator('.phase-summary').waitFor();assert.equal(await p.locator('.phase-module[data-tab="'+moduleId+'"]').count(),0);
 await toggle.click();await p.locator('.phase-module[data-tab="'+moduleId+'"]').click();await p.waitForFunction(id=>document.querySelector('.phase-module.active')?.dataset.tab===id,moduleId);
 await scene.waitFor();for(const id of optionalIds)assert.equal(await p.locator('[data-shot-id="'+id+'"] .task-check').isChecked(),false);
 assert.equal(await p.locator('.phase-batch-done').getAttribute('aria-pressed'),'true');assert.equal(await p.locator('.phase-batch-done').isEnabled(),true);
 await p.locator('.phase-batch-done').click();assert.equal(await p.locator('.phase-batch-done').getAttribute('aria-pressed'),'false');assert.equal(await scene.locator('.stream-card.is-done').count(),0);
 await p.locator('.phase-batch-done').click();assert.equal(await p.locator('.phase-batch-done').getAttribute('aria-pressed'),'true');
 for(const id of optionalIds)assert.equal(await p.locator('[data-shot-id="'+id+'"] .task-check').isChecked(),false);

 const doneCard=scene.locator('.stream-card.is-done').first();assert.equal(await doneCard.locator('button.photo-button').count(),0);assert.equal(await p.locator('#lightbox').count(),0);assert.equal(await doneCard.locator('.static-reference').first().evaluate(n=>getComputedStyle(n).pointerEvents),'none');
 await doneCard.locator('.stream-done').click();await toggle.click();assert.ok(await scene.count());
 await p.locator('.phase-tab[data-phase="ceremony"]').click();await p.locator('.phase-summary[data-phase="ceremony"]').waitFor();
 await p.locator('.phase-tab[data-phase="prepare"]').click();await p.locator('.phase-summary[data-phase="prepare"]').waitFor();
 await p.goto(root+'index.html#groom/groom-meet/groom-meet-1');await p.locator('.phase-summary[data-phase="meet"]').waitFor();
 const door=p.locator('[data-shot-id="legacy-groom-17-1"]'),doorGroups=door.locator('.review-group[role="button"]');await door.waitFor();assert.equal(await doorGroups.count(),2,'door task must have two reference cards');
 await doorGroups.first().click();assert.equal(await doorGroups.first().getAttribute('aria-expanded'),'false');assert.equal(await door.locator('.task-check').isChecked(),false);
 await doorGroups.last().click();assert.equal(await door.count(),0,'last folded card completes task');
 await toggle.click();await door.waitFor();assert.equal(await door.locator('.task-check').isChecked(),true);assert.equal(await door.locator('.review-group.is-folded').count(),2);
 await doorGroups.first().click();assert.equal(await door.locator('.task-check').isChecked(),false);assert.equal(await doorGroups.first().getAttribute('aria-expanded'),'true');assert.equal(await doorGroups.last().getAttribute('aria-expanded'),'false');
 await doorGroups.first().click();assert.equal(await door.locator('.task-check').isChecked(),true);
 await p.locator('.phase-undo-batch').click();assert.equal(await door.locator('.task-check').isChecked(),false);
 await p.goto(root+'index.html#bride/prepare');await p.waitForFunction(()=>document.querySelector('.stream-role')?.textContent.includes('女方'));assert.equal(await p.locator('.stream-card.is-done').count(),0);
 const failures=await p.evaluate(async refs=>{const failed=[];for(let i=0;i<refs.length;i+=12){const batch=await Promise.all(refs.slice(i,i+12).map(path=>new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(null);img.onerror=()=>resolve(path);img.src=path})));failed.push(...batch.filter(Boolean))}return failed},[...assets]);assert.deepEqual(failures,[]);
 await p.setViewportSize({width:1280,height:900});await p.goto(root+'admin.html');assert.equal(await p.locator('#cloud-save,#cloud-reload').count(),0);assert.equal(await p.locator('script[src*="cloud-"]').count(),0);assert.equal(await p.getByText('授权发布到 GitHub',{exact:true}).count(),0);await p.locator('.role-tabs button').nth(2).click();const target=p.locator('[data-directory-id="shared-morning-house"]');if(!await target.count())await p.locator('[data-stage-id="shared-morning"] .tree-toggle').click();await target.click();assert.equal(await p.locator('.image-note-input,.review-frame-editor,.compact-supplement').count(),0);assert.equal(await p.getByText('补充机位',{exact:true}).count(),0);assert.equal(await p.getByText('补充要求',{exact:true}).count(),0);assert.equal(await p.getByText('V29',{exact:true}).count(),0);assert.ok(await p.locator('.review-editor-group').first().locator('.editor-photo').first().evaluate(n=>n.getBoundingClientRect().top<n.closest('.review-editor-group').querySelector('.inline-technique').getBoundingClientRect().top),'reference photos must precede guidance');
 const field=p.locator('.review-editor-group textarea.inline-technique').first();await field.waitFor();await field.fill('V31 草稿验证 · 固定');await p.locator('#save').click();await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('已自动保存'));const url=root+'index.html?draft=1#groom/groom-morning/shared-morning-house';await p.goto(url);const draftScene=p.locator('.stream-scene').filter({has:p.locator('[data-scene-id="shared-morning-house"]')});await draftScene.locator('.review-frame-technique').first().waitFor();assert.equal(await draftScene.locator('.review-frame-technique').first().textContent(),'V31 草稿验证 · 固定');await p.goto(url.replace('?draft=1',''));await p.locator('.phase-summary').waitFor();if(await p.locator('.phase-toggle-all').getAttribute('aria-pressed')!=='true')await p.locator('.phase-toggle-all').click();await p.locator('.phase-module[data-tab="opening"]').click();await p.waitForFunction(()=>document.querySelector('.phase-module.active')?.dataset.tab==='opening');await draftScene.locator('.stream-card').first().waitFor();const reviewed=draftScene.locator('.stream-card').first();await draftScene.locator('.review-frame-technique').first().waitFor();assert.notEqual(await draftScene.locator('.review-frame-technique').first().textContent(),'V31 草稿验证 · 固定');
 assert.deepEqual(errors,[]);console.log('PASS four phase pages, full task/image coverage, stage filters, module completion, role progress, responsive navigation and admin draft isolation');
}finally{await browser.close()}
