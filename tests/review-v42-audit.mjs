import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('guide-v36.js','utf8')+'\nthis.Guide=Guide;',ctx);vm.runInContext(fs.readFileSync('review-v42.js','utf8')+'\nthis.Review=Review;',ctx);
const {Guide,Review}=ctx,d=JSON.parse(fs.readFileSync('guide.json','utf8'));
const shots=d.roles.flatMap(r=>r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots))),get=id=>shots.find(x=>x.id===id),before=JSON.stringify(shots.map(x=>[x.id,Guide.photoPaths(x)]));
assert.equal(shots.length,150);
assert.ok(Review.consolidate(d));assert.equal(Review.consolidate(d),false,'migration must be idempotent');
assert.equal(JSON.stringify(shots.map(x=>[x.id,Guide.photoPaths(x)])),before,'image ordering and task identities must be unchanged');
let instances=0,frames=0,paired=0;const groups=new Set(),assets=new Set();
for(const x of shots){const gs=Review.groups(d,x);if(gs.length){assert.equal(x.note,'');assert.equal(x.camera,'')}for(const g of gs){const v=Review.guidance(d,x,g);assert.ok(v.title.trim()&&v.technique.trim()&&v.direction.trim(),x.id+' '+g.id);assert.equal(v.technique.split(' · ').length,4,x.id+' '+g.id+' '+v.technique);groups.add(g.id);instances++;frames+=g.frames.length;if(g.frames.length>1)paired++;for(const f of g.frames)assets.add(f.path)}}
const raw=fs.readFileSync('review-v42.js','utf8');const start=raw.indexOf('const seed=')+11;const seed=JSON.parse(raw.slice(start,raw.indexOf(';\n',start)));assert.equal(seed.filter(g=>g.technique.split(' · ').at(-1).startsWith('固定')).length,69);assert.equal(groups.size,293);assert.equal(assets.size,337);assert.equal(paired,44);assert.ok(seed.every(g=>g.direction.trim()&&g.direction.length<=90),'concise and complete card remarks');
function value(xid,gid){const x=get(xid);return Review.guidance(d,x,Review.groups(d,x).find(g=>g.id===gid))}
assert.match(value('legacy-groom-9-1','shot-057').direction,/十个优点.*十件难忘.*领夹麦/);
assert.match(value('legacy-groom-11-4','shot-094').direction,/提前留好机位/);
assert.match(value('legacy-groom-19-1','shot-245').direction,/不断机/);
assert.match(value('legacy-groom-21-3','shot-011').title,/敬茶/);
assert.notEqual(value('legacy-groom-21-3','shot-011').title,value('legacy-groom-3-3','shot-011').title);
assert.match(value('legacy-groom-4-1','shot-019').technique,/微推$/);assert.match(value('legacy-groom-9-1','shot-057').technique,/固定$/);assert.match(value('legacy-groom-33-1','shot-312').technique,/固定（不断机）$/);const x=get('legacy-groom-21-3'),g=Review.groups(d,x).find(g=>g.id==='shot-011');Review.editGuidance(d,x,g,'direction','用户自己的文字');assert.equal(Review.guidance(d,x,g).direction,'用户自己的文字');assert.notEqual(value('legacy-groom-3-3','shot-011').direction,'用户自己的文字');
assert.match(value('legacy-groom-9-1','shot-057').direction,/完整录制回答/);
assert.match(value('legacy-groom-19-1','shot-245').direction,/辅助机位/);
assert.equal(value('legacy-groom-4-1','shot-019').direction,'把西服铺平，摆好领结和配饰；\n微推时突出面料纹理，不遮住衣领。');
assert.ok(shots.every(x=>Review.groups(d,x).every(g=>!/[；;][^\n]/.test(Review.guidance(d,x,g).direction))),'semicolon must start a new line');
console.log('PASS '+instances+' card placements, '+frames+' image references, 293 unique groups, 337 unique images, canonical guidance, local override isolation and idempotent consolidation');
