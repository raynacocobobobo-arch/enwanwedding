import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:1440,height:950},serviceWorkers:'block'}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
const cardId='legacy-groom-6-1',moduleId='groom-morning-4',otherModule='groom-morning-5';
async function draft(){await p.waitForFunction(()=>document.getElementById('status').textContent.includes('已自动保存'));return p.evaluate(()=>Guide.readDraft())}
const find=(d,id)=>d.data.roles.flatMap(r=>r.stages.flatMap(s=>s.modules)).find(m=>m.id===id);
async function drag(from,to){const dt=await p.evaluateHandle(()=>new DataTransfer());await from.dispatchEvent('dragstart',{dataTransfer:dt});await to.dispatchEvent('dragover',{dataTransfer:dt});await to.dispatchEvent('drop',{dataTransfer:dt,clientY:0});await dt.dispose()}
try{
 await p.goto('http://127.0.0.1:8080/admin.html');
 const stage=p.locator('[data-stage-id="groom-preparation"]');
 await stage.waitFor();if(!await p.locator('[data-directory-id="'+moduleId+'"]').count())await stage.locator('.tree-toggle').click();
 await p.locator('[data-directory-id="'+moduleId+'"]').click();
 const card=p.locator('[data-shot-id="'+cardId+'"]'),pair=card.locator('[data-review-group="shot-020"]'),frames=pair.locator('.editor-photo');
 await frames.first().waitFor();
 assert.equal(await frames.count(),2);
 const old=await frames.locator('img').evaluateAll(ns=>ns.map(n=>n.getAttribute('src')));
 await drag(frames.first(),frames.nth(1));
 let d=await draft();let m=find(d,moduleId),x=m.shots.find(x=>x.id===cardId);
 assert.deepEqual(x.images.slice(0,2),old.slice().reverse(),'pair swap');
 const count=m.shots.length;
 await drag(frames.first(),p.locator('.card-drop-gap').last());
 d=await draft();m=find(d,moduleId);x=m.shots.find(x=>x.id===cardId);
 assert.equal(m.shots.length,count+1);assert.equal(x.images.length,4);assert.ok(!x.images.includes(old[1]));
 const fresh=m.shots.at(-1);assert.deepEqual(fresh.images,[old[1]]);
 await drag(p.locator('[data-shot-id="'+fresh.id+'"] .drag-grip'),p.locator('.card-drop-gap').first());
 d=await draft();assert.equal(find(d,moduleId).shots[0].id,fresh.id,'whole task reordered');
 await drag(p.locator('[data-shot-id="'+fresh.id+'"] .drag-grip'),p.locator('[data-directory-id="'+otherModule+'"]'));
 d=await draft();assert.ok(find(d,otherModule).shots.some(x=>x.id===fresh.id));assert.ok(!find(d,moduleId).shots.some(x=>x.id===fresh.id));
 await p.locator('[data-shot-id="'+fresh.id+'"] .compact-photo-menu summary').click();await p.locator('[data-shot-id="'+fresh.id+'"]').getByRole('button',{name:'移除',exact:true}).click();
 d=await draft();assert.equal(d.data.photoTrash.length,1);assert.equal(d.data.photoTrash[0].path,old[1]);assert.equal(find(d,otherModule).shots.find(x=>x.id===fresh.id).images.length,0);
 await p.reload();await p.locator('#photo-trash').waitFor();await p.waitForFunction(()=>document.querySelector('#photo-trash').textContent.includes('1'));
 await p.locator('#photo-trash').click();await p.getByRole('button',{name:'恢复到其他目录',exact:true}).click();
 const dialog=p.locator('dialog[open]');await dialog.locator('select').nth(0).selectOption('groom-preparation');await dialog.locator('select').nth(1).selectOption(moduleId);await dialog.getByRole('button',{name:'确认',exact:true}).click();
 d=await draft();assert.equal(d.data.photoTrash.length,0);assert.ok(find(d,moduleId).shots.some(x=>x.images?.length===1&&x.images[0]===old[1]));
 assert.deepEqual(errors,[]);console.log('PASS editor drag swap, split, reorder, move, persistent trash and restore to chosen directory');
}finally{await browser.close()}
