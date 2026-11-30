import {chromium} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs';
const d=JSON.parse(fs.readFileSync('guide.json','utf8'));const root='http://127.0.0.1:8080/';const common=d.roles.find(r=>r.id==='shared'),early=common.stages.find(s=>s.id==='shared-morning');const routes=d.roles.filter(r=>r.id!=='shared').map(r=>({...r,stages:[{...r.stages[0],modules:[...early.modules,...r.stages[0].modules]},...r.stages.slice(1),...common.stages.filter(s=>s!==early)]}));const paths=x=>(x.images||[x.image]).filter(Boolean);const refs=[...new Set(d.roles.flatMap(r=>[r.cover,...r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots.flatMap(paths)))]).filter(Boolean))];for(const path of refs){const b=fs.readFileSync(path);assert.ok(b.length,path);assert.ok(path.endsWith('.webp')?b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP':path.endsWith('.png')?b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')):b[0]===255&&b[1]===216,path)}
const browser=await chromium.launch({headless:true});const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});const p=await ctx.newPage(),errors=[],overflows=[];p.on('pageerror',e=>errors.push(e.message));let n=0,stages=0;
const url=(...ids)=>root+'index.html?audit='+encodeURIComponent(ids.join('/'))+'#'+ids.map(encodeURIComponent).join('/');
try{
 await p.goto(root);await p.locator('.home-grid .role-card').first().waitFor();assert.equal(await p.locator('.home-grid .role-card').count(),2);
 const failures=await p.evaluate(async refs=>{const failed=[];for(let i=0;i<refs.length;i+=12){const batch=await Promise.all(refs.slice(i,i+12).map(path=>new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(null);img.onerror=()=>resolve(path);img.src=path})));failed.push(...batch.filter(Boolean))}return failed},refs);assert.deepEqual(failures,[]);console.log('PASS '+refs.length+' unique assets decoded');
 for(const r of routes)for(const s of r.stages){
  await p.goto(url(r.id,s.id));await p.locator('.scene-list .scene-card').first().waitFor();const rows=p.locator('.scene-list .scene-card');assert.equal(await rows.count(),s.modules.length);stages++;
  for(const [i,m] of s.modules.entries()){
   const row=rows.nth(i),count=new Set(m.shots.flatMap(paths)).size;const label=await row.innerText();assert.equal(label.includes('无参考图'),count===0,r.id+' '+m.title);if(count)assert.ok(label.includes(count+' 张参考图'),label);assert.equal(await row.locator('img.scene-thumb').count(),count?1:0,m.title);
  }
  for(const m of s.modules){
   await p.goto(url(r.id,s.id,m.id));await p.locator('.shot-card').first().waitFor();
   const cards=m.shots.filter(x=>!x.pending||paths(x).length),visible=await p.locator('.shot-list > .shot-card').evaluateAll(nodes=>nodes.map(x=>({id:x.dataset.shotId,images:x.querySelectorAll('.shot-photo').length,number:x.querySelector('.eyebrow')?.textContent,note:x.querySelector('.shot-note')?.textContent||'',imageNotes:[...x.querySelectorAll('.image-note')].map(y=>y.textContent),missing:x.querySelector('.task-reference-label')?.textContent||''})));
   assert.equal(visible.length,cards.length,r.id+' '+m.title);
   for(const [i,x] of cards.entries()){const v=visible[i];assert.equal(v.id,x.id);assert.equal(v.images,paths(x).length);const card=p.locator('.shot-list > .shot-card').nth(i);assert.equal(await card.locator('.review-frame-guidance').count(),paths(x).length);assert.equal(await card.locator('.review-frame-technique').count(),paths(x).length);assert.equal(await card.locator('.review-frame-direction').count(),paths(x).length);assert.equal(v.number,'SHOT '+String(m.shots.findIndex(y=>y.id===x.id)+1).padStart(2,'0'));assert.equal(v.note,x.note||'');assert.deepEqual(v.imageNotes,(x.imageNotes||[]).filter(t=>t.trim()));if(!paths(x).length)assert.ok(v.missing.includes('参考图')||v.missing.includes('配图'))}
   assert.equal(await p.locator('.shot-list .shot-card [data-missing-images]').count(),0);
   if(!(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)))overflows.push(r.id+'/'+s.id+'/'+m.id);
   const nav=p.locator('.scene-bottom a');assert.equal(await nav.count(),2);n++;
  }
 }
 assert.deepEqual(overflows,[]);assert.deepEqual(errors,[]);console.log('PASS '+stages+' stage pages and '+n+' scene pages, photo counts, task IDs, notes, numbering and viewport widths');
}finally{await browser.close()}
