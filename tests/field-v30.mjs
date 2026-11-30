import {chromium} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs';
const browser=await chromium.launch({headless:true}),ctx=await browser.newContext({viewport:{width:402,height:874},isMobile:true,hasTouch:true,deviceScaleFactor:3,serviceWorkers:'block'}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));const root='http://127.0.0.1:8080/';
try{
 await p.goto(root);await p.locator('.field-entry').first().waitFor();assert.equal(await p.locator('.field-entry').count(),2);
 await p.locator('.field-entry.groom').click();await p.locator('.stage-card').first().waitFor();assert.equal(await p.locator('.stage-card').count(),6);
 await p.locator('.stage-card').first().click();await p.locator('.scene-card').first().click();await p.locator('.field-scene-toolbar').waitFor();await p.locator('.review-frame-technique').first().waitFor();
 const card=p.locator('.shot-list > .shot-card').first(),photo=card.locator('.shot-photo').first(),box=await photo.boundingBox(),title=await card.locator('h2').boundingBox();assert.ok(box.width>=110&&box.width<=180,JSON.stringify(box));assert.ok(title.y<box.y);assert.ok(await card.locator('.task-check').isVisible());assert.ok(await p.locator('.field-dock').isVisible());assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await card.locator('.task-check').check();await p.reload();await p.locator('.task-check').first().waitFor();assert.equal(await p.locator('.task-check').first().isChecked(),true);
 await p.locator('.field-filters').getByRole('button',{name:'已拍',exact:true}).click();assert.equal(await p.locator('.shot-list > .shot-card[data-shot-id]').count(),1);
 await p.locator('.field-filters').getByRole('button',{name:'全部',exact:true}).click();
 await p.locator('.shot-photo').first().click();await p.locator('#lightbox').waitFor();assert.ok((await p.locator('#large-note').innerText()).length>0);await p.locator('#close-image').click();
 const select=p.locator('.field-scene-select');const option=await select.locator('option').nth(1).getAttribute('value');await select.selectOption(option);await p.waitForFunction(v=>location.hash===v,option);
 await p.locator('.field-directory-link').click();await p.locator('.stage-card').first().waitFor();assert.ok(await p.locator('.resume-link').isVisible());await p.locator('.resume-link').click();await p.waitForFunction(v=>location.hash===v,option);
 for(const width of [375,402,430,768]){await p.setViewportSize({width,height:874});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width)}
 await p.goto(root+'index.html#bride/bride-morning/shared-morning-house');await p.locator('.task-check').first().waitFor();assert.equal(await p.locator('.task-check').first().isChecked(),false);
 assert.deepEqual(errors,[]);console.log('PASS V30 402×874 mobile, direct routes, task-first layout, image size, lightbox guidance, filters, resume, independent progress and adaptive widths');
}finally{await browser.close()}
