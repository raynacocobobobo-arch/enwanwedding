import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
try {
 for(const role of ['bride','groom']){
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8080/index.html#'+role);
  const bar=page.locator('.phase-status-filter');
  await bar.waitFor();
  const count=async mode=>Number(await bar.locator('[data-status="'+mode+'"] .phase-status-count').textContent());
  const pending=bar.locator('[data-status=pending]'),done=bar.locator('[data-status=done]'),all=bar.locator('[data-status=all]');
  assert.equal(await pending.getAttribute('aria-pressed'),'true');
  const n=await count('all'),p=await count('pending');assert.ok(n>0);assert.equal(n,p);
  await done.click();assert.equal(await page.locator('.stream-card').count(),0);
  await pending.click();
  await page.locator('.stream-card .compact-task-done').first().click();
  assert.equal(await count('done'),1);assert.equal(await count('pending'),p-1);
  await done.click();assert.equal(await page.locator('.stream-card.is-done').count(),1);
  await page.locator('.stream-card .compact-task-done').first().click();
  assert.equal(await count('done'),0);assert.equal(await page.locator('.stream-card').count(),0);
  await all.click();assert.equal(await all.getAttribute('aria-pressed'),'true');
  assert.equal(await count('all'),n);assert.equal(await count('pending'),p);
  const width=await bar.evaluate(e=>({scroll:e.scrollWidth,client:e.clientWidth}));assert.ok(width.scroll<=width.client+1);
  assert.deepEqual(errors,[]);await context.close();
 }
 console.log('V50 mobile status filter browser checks passed');
} finally {await browser.close()}
