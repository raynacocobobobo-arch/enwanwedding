import {chromium} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const data=JSON.parse(fs.readFileSync('guide.json','utf8')),ledger=JSON.parse(fs.readFileSync('review-v29/ledger.json','utf8'));const paths=x=>(x.images||[x.image]).filter(Boolean);
const context=vm.createContext({Guide:{photoPaths:paths}});vm.runInContext(fs.readFileSync('review-v29-1.js','utf8')+'\nthis.Review=Review;',context);const review=context.Review;
const shots=data.roles.flatMap(r=>r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots)));
const unique=new Set(),groups=new Set();for(const shot of shots){const out=review.groups(data,shot);assert.equal(out.flatMap(g=>g.frames).length,paths(shot).length);for(const g of out){assert.ok(g.reviewed&&g.title&&g.technique);assert.ok(g.frames.every(f=>f.technique.trim()&&f.direction.trim()));groups.add(g.id);for(const f of g.frames){assert.equal(paths(shot)[f.index],f.path);unique.add(f.path)}}}
assert.equal(unique.size,337);assert.equal(groups.size,293);assert.equal(ledger.reviewed,337);
const browser=await chromium.launch({headless:true}),ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
const root='http://127.0.0.1:8080/';
try{
 const r=data.roles.find(r=>r.id==='shared'),s=r.stages.find(s=>s.id==='shared-morning'),m=s.modules.find(m=>m.shots.some(x=>paths(x).length));
 const url=root+'index.html#groom/groom-morning/'+encodeURIComponent(m.id);
 await p.goto(url);await p.locator('.review-group').first().waitFor();assert.ok(await p.locator('.review-frame-technique').first().isVisible());
 assert.equal(await p.locator('.shot-list > .shot-card .shot-photo').count(),m.shots.reduce((n,x)=>n+paths(x).length,0));assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.setViewportSize({width:1280,height:900});await p.goto(root+'admin.html');await p.locator('.role-tabs button').nth(2).click();
 const target=p.locator('[data-directory-id="'+m.id+'"]');if(!await target.count())await p.locator('[data-stage-id="'+s.id+'"] .tree-toggle').click();await target.click();
 assert.equal(await p.locator('.image-note-input,.image-note-label').count(),0);const single=p.locator('.review-editor-group').filter({hasText:'独立镜头'}).first();await single.waitFor();assert.equal(await single.locator('.review-editor-fields input,.review-editor-fields textarea').count(),1);const value='V29.2 编辑保存验收 · 固定';const frameField=p.locator('.review-frame-editor textarea[aria-label="本图拍摄技法"]').first();await frameField.waitFor();await frameField.fill(value);await p.locator('#save').click();await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('已自动保存'));
 await p.goto(url.replace('index.html','index.html?draft=1'));await p.locator('.review-frame-technique').first().waitFor();assert.equal(await p.locator('.review-frame-technique').first().textContent(),value);
 await p.goto(url);await p.locator('.review-frame-technique').first().waitFor();assert.notEqual(await p.locator('.review-frame-technique').first().textContent(),value);assert.deepEqual(errors,[]);
 console.log('PASS V29 337 assets, 293 unique groups, mobile reader, admin draft edit and official/draft isolation');
}finally{await browser.close()}
