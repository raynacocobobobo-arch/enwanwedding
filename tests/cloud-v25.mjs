import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const data=JSON.parse(fs.readFileSync('guide.json','utf8'));
const refs=[...new Set(data.roles.flatMap(r=>[r.cover,...r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots.flatMap(x=>x.images||[x.image]))) ]).filter(Boolean))];
assert.equal(data.version,9);
assert.deepEqual(data.roles.map(r=>r.id),['groom','bride','shared']);
assert.ok(refs.length>0);
const blobs=new Map();
for(const path of refs){const b=fs.readFileSync(path);const ext=path.split('.').pop();assert.ok(b.length>0,path);assert.ok(ext==='webp'?b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP':ext==='png'?b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')):ext==='jpg'||ext==='jpeg'?b[0]===255&&b[1]===216:false,path);blobs.set(path,createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'))}
console.log('PASS '+refs.length+' image references and signatures');
const browser=await chromium.launch({headless:true});
const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true});
const page=await ctx.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));
const root='http://127.0.0.1:8080/';
const role=data.roles.find(r=>r.stages.some(s=>s.modules.some(m=>m.shots.some(x=>(x.images||[]).length))));
const stage=role.stages.find(s=>s.modules.some(m=>m.shots.some(x=>(x.images||[]).length)));
const scene=stage.modules.find(m=>m.shots.some(x=>(x.images||[]).length));
const hash='#'+[role.id,stage.id,scene.id].join('/');
try{
 await page.goto(root+'index.html'+hash);
 await page.locator('.shot-card').first().waitFor();
 assert.equal(await page.locator('.field-scene').count(),stage.modules.length);const img=page.locator('.shot-photo').first();await img.waitFor();await img.scrollIntoViewIfNeeded();
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('.shot-photo')).some(x=>x.complete&&x.naturalWidth>0));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 const loaded=await page.evaluate(async paths=>{let failed=[];for(let i=0;i<paths.length;i+=12){const r=await Promise.all(paths.slice(i,i+12).map(p=>new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(null);im.onerror=()=>resolve(p);im.src=p})));failed.push(...r.filter(Boolean))}return failed},refs);
 assert.deepEqual(loaded,[]);console.log('PASS all '+refs.length+' photos decode in mobile Chromium');
 await page.goto(root+'index.html');await page.locator('.field-home-stage').first().waitFor();await page.locator('.field-home-stage').first().click();await page.locator('.field-scene').first().waitFor();assert.equal(await page.locator('.field-scene').count(),data.roles[0].stages[0].modules.length);const check=page.locator('.field-task .task-check').first();await check.scrollIntoViewIfNeeded();const initial=await check.isChecked();await check.setChecked(!initial);await page.reload();await page.locator('.field-task .task-check').first().waitFor();assert.equal(await page.locator('.field-task .task-check').first().isChecked(),!initial);await page.locator('.field-task .task-check').first().setChecked(initial);await page.locator('.field-filter-row').getByRole('button',{name:'必拍未拍',exact:true}).click();assert.equal(await page.locator('.field-task .field-priority:not(.required)').count(),0);await page.locator('.field-filter-row').getByRole('button',{name:'全部',exact:true}).click();await page.locator('.field-jump').selectOption(data.roles[0].stages[0].modules.at(-1).id);assert.ok(new URL(page.url()).hash.endsWith(data.roles[0].stages[0].modules.at(-1).id));console.log('PASS one-tap stage, all scenes, persistent checkboxes, required filter and quick jump');
 const published=await page.evaluate(()=>Guide.published());assert.equal(published.version,9);
 await page.evaluate(async()=>{const d=await Guide.published(),r=d.roles[0];r.title='LOCAL_DRAFT_ONLY';await Guide.writeDraft({data:d,images:{},base:JSON.stringify(await Guide.published())})});
 await page.goto(root+'index.html');await page.locator('#app').getByText(data.roles[0].title,{exact:false}).first().waitFor();assert.equal(await page.getByText('LOCAL_DRAFT_ONLY',{exact:true}).count(),0);
 await page.goto(root+'index.html?draft=1');await page.getByText('LOCAL_DRAFT_ONLY',{exact:false}).first().waitFor();console.log('PASS published reader ignores local draft; explicit draft preview works');
 await page.goto(root+'admin.html');await page.locator('.tree-stage').first().waitFor();assert.ok(await page.locator('#cloud-save').isVisible());assert.ok(await page.locator('#cloud-reload').isVisible());await page.locator('#save').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('已自动保存'));
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await ctx.setOffline(true);await page.goto(root+'index.html'+hash);await page.locator('.shot-card').first().waitFor();await page.locator('.shot-photo').first().scrollIntoViewIfNeeded();await page.waitForFunction(()=>Array.from(document.querySelectorAll('.shot-photo')).some(x=>x.complete&&x.naturalWidth>0));await ctx.setOffline(false);console.log('PASS offline reading and cached images');
 await page.goto(root+'admin.html');await page.locator('.tree-stage').first().waitFor();
 const remote=await page.evaluate(()=>Guide.published());const remoteContent=Buffer.from(JSON.stringify(remote),'utf8').toString('base64');
 const gitRoot='https://api.github.com/repos/raynacocobobobo-arch/enwanwedding';let patched=false,writes=0;
 await ctx.route(gitRoot+'/**',async route=>{const req=route.request(),p=new URL(req.url()).pathname.slice(new URL(gitRoot).pathname.length),m=req.method(),body=req.postDataJSON?.();let out;
  if(m==='OPTIONS'){return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS','access-control-allow-headers':'authorization,content-type,x-github-api-version,accept'}})}
  if(m==='GET'&&p==='/git/ref/heads/main')out={object:{sha:'parent'}};
  else if(m==='GET'&&p==='/git/commits/parent')out={tree:{sha:'base-tree'}};
  else if(m==='GET'&&p==='/git/trees/base-tree')out={truncated:false,tree:[{path:'guide.json',sha:'guide-sha',type:'blob'},...Array.from(blobs,([path,sha])=>({path,sha,type:'blob'}))]};
  else if(m==='GET'&&p==='/git/blobs/guide-sha')out={content:remoteContent};
  else if(m==='POST'&&p==='/git/blobs'){writes++;const b=Buffer.from(body.content,body.encoding==='base64'?'base64':'utf8');out={sha:createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')}}
  else if(m==='POST'&&p==='/git/trees'){assert.equal(body.base_tree,'base-tree');assert.ok(body.tree.some(x=>x.path==='guide.json'));assert.ok(body.tree.some(x=>x.path==='assets/cloud-test.png'));out={sha:'new-tree'}}
  else if(m==='POST'&&p==='/git/commits'){assert.deepEqual(body.parents,['parent']);out={sha:'new-commit'}}
  else if(m==='PATCH'&&p==='/git/refs/heads/main'){assert.equal(body.force,false);assert.equal(body.sha,'new-commit');patched=true;out={object:{sha:'new-commit'}}}
  else throw Error(m+' '+p);
  await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(out)});
 });
 const conflict=await page.evaluate(async d=>{try{await Cloud.publish(d,{},'invalid-base','test-only');return false}catch(e){return e.message.includes('云端版本与本机编辑基线不同')}},remote);assert.equal(conflict,true);assert.equal(writes,0);
 const result=await page.evaluate(async d=>{const base=JSON.stringify(d),x=d.roles[0].stages[0].modules[0].shots[0];Guide.setPhotos(x,[...Guide.photoPaths(x),'assets/cloud-test.png']);return Cloud.publish(d,{'assets/cloud-test.png':'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII='},base,'test-only')},remote);
 assert.equal(result,'new-commit');assert.ok(patched);assert.equal(writes,2);console.log('PASS mocked authenticated atomic cloud publication and conflict prevention');
 assert.deepEqual(errors,[]);
 console.log('ALL CLOUD V25 CHECKS PASSED');
}finally{await browser.close()}
