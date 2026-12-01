import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync('guide-v33.js','utf8')+'\nthis.Guide=Guide;',ctx);
const data=ctx.Guide.validate(JSON.parse(fs.readFileSync('guide.json','utf8')));
const refs=[...new Set(ctx.Guide.photoLocations(data).map(x=>x.path))];
for(const p of refs){assert.match(p,/^assets\/[a-zA-Z0-9._/-]+$/);assert.ok(!p.includes('..'));assert.ok(fs.statSync(p).size>0,p)}
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:402,height:874},isMobile:true,hasTouch:true,deviceScaleFactor:3,serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const root='http://127.0.0.1:8080/';
 for(const role of ['groom','bride']){
  await page.goto(root+'index.html#'+role);await page.waitForFunction(()=>document.querySelector('.stream-content')||document.querySelector('.field-entry'));
  const loaded=await page.evaluate(async refs=>{const failed=[];for(let i=0;i<refs.length;i+=12){const result=await Promise.all(refs.slice(i,i+12).map(path=>new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(null);img.onerror=()=>resolve(path);img.src=path})));failed.push(...result.filter(Boolean))}return failed},refs);
  assert.deepEqual(loaded,[]);
  for(const width of [375,402,430,768]){await page.setViewportSize({width,height:874});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width)}
 }
 await page.setViewportSize({width:1280,height:900});await page.goto(root+'admin.html');await page.locator('.role-tabs button').first().waitFor();await page.locator('#save').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('已自动保存'));assert.deepEqual(errors,[]);
 console.log('PASS validated editable guide, '+refs.length+' image references, responsive reader, admin draft save');
}finally{await browser.close()}
