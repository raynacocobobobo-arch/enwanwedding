'use strict';
(async()=>{const {el}=Guide,app=document.getElementById('app'),dialog=document.getElementById('lightbox');let data,images={},draft=false,filter='全部';const num=i=>String(i+1).padStart(2,'0'),link=(...p)=>'#'+p.filter(Boolean).map(x=>encodeURIComponent(x.id)).join('/');function a(t,h,c=''){const v=el('a',c,t);v.href=h;return v}function title(tag,t,sub){const v=el('section','page-title');v.append(el('p','eyebrow',tag),el('h1','',t));if(sub)v.append(el('p','muted',sub));return v}function missingImageInfo(m){const shots=m?.shots||[],total=shots.length,missing=shots.filter(x=>!Guide.photoPaths(x).length).length;return {total,missing,label:scenePhotoSource(m)?.count?'':!total||missing===total?'无参考图':missing?missing+' 项缺图':''}}
function missingImageMark(node,label){if(!label)return;node.style.color='#b42318';node.style.fontWeight='600';node.title=label;node.dataset.missingImages='true'}
function missingImageTag(label){const tag=el('span','',label);tag.style.cssText='color:#b42318;font-size:11px;font-weight:600;white-space:nowrap;background:#fff1f0;border-radius:4px;padding:2px 5px;';return tag}

function scenePhotoSource(m){return Guide.referencePhotoScene?.(data,m)}

function shotGallery(shot,paths=Guide.photoPaths(shot)){
 const notes=Guide.photoNotes(shot);
 const gallery=el('div','shot-gallery'+(paths.length>1?' multi':''));
 paths.forEach((path,i)=>{
  const button=el('button','photo-button');
  button.append(picture(path,'shot-photo',shot.title+' · '+num(i)));
  if(paths.length>1)button.append(el('span','gallery-index',num(i)+' / '+String(paths.length).padStart(2,'0')));
  button.onclick=()=>openPhoto(paths,i,notes);
  const figure=el('figure','shot-figure');
  figure.append(button);
  if(notes[i].trim())figure.append(el('figcaption','image-note',notes[i]));
  gallery.append(figure);
 });
 return gallery;
}

function sharedPhotoSection(source){
 const section=el('details','scene-nav shared-photo-section');
 section.append(el('summary','','共用参考图 · '+source.r.title+' · '+source.count+' 张'));
 section.append(a(source.m.title,link(source.r,source.s,source.m)));
 if(!source.count){
  section.append(el('p','muted','来源环节暂未添加参考图。'));
  return section;
 }
 const cards=el('div','shot-list');
 for(const shot of source.shots){
  const card=el('article','shot-card');
  const caption=el('div','shot-copy');
  caption.append(el('h3','',shot.title));
  card.append(shotGallery(shot),caption);
  cards.append(card);
 }
 section.append(cards);
 return section;
}

function cover(m){return m?.shots.flatMap(Guide.photoPaths)[0]||scenePhotoSource(m)?.shots.flatMap(Guide.photoPaths)[0]||''}function roleCover(r){return r.cover||r.stages.flatMap(s=>s.modules).map(cover).find(Boolean)||''}function picture(path,cls,alt){const img=el('img',cls);img.src=Guide.url(path,images);img.alt=alt;img.loading='lazy';img.onerror=()=>{img.classList.add('missing-photo');img.alt='参考图无法读取：'+alt};return img}
document.getElementById('close-image').onclick=()=>dialog.close();dialog.onclick=e=>{if(e.target===dialog)dialog.close()};let lightPaths=[],lightNotes=[],lightIndex=0;const prev=document.getElementById('prev-image'),next=document.getElementById('next-image'),counter=document.getElementById('image-count');function drawLight(){document.getElementById('large-image').src=Guide.url(lightPaths[lightIndex],images);counter.textContent=(lightIndex+1)+' / '+lightPaths.length;document.getElementById('large-note').textContent=lightNotes[lightIndex]||'';prev.disabled=lightIndex===0;next.disabled=lightIndex===lightPaths.length-1}function openPhoto(paths,index,notes=[]){lightPaths=paths;lightNotes=notes;lightIndex=index;drawLight();dialog.showModal()}prev.onclick=()=>{if(lightIndex>0){lightIndex--;drawLight()}};next.onclick=()=>{if(lightIndex<lightPaths.length-1){lightIndex++;drawLight()}};dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')prev.click();if(e.key==='ArrowRight')next.click()});let touchStart=null;dialog.addEventListener('touchstart',e=>{if(e.touches.length===1&&e.target.id==='large-image')touchStart=[e.touches[0].clientX,e.touches[0].clientY];else touchStart=null},{passive:true});dialog.addEventListener('touchend',e=>{if(!touchStart)return;const p=e.changedTouches[0],dx=p.clientX-touchStart[0],dy=p.clientY-touchStart[1];touchStart=null;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5){if(dx<0)next.click();else prev.click()}},{passive:true});
function routeRow(r,s,i,active=false){const v=a('',link(r,s),'route-row'+(active?' current':'')),body=el('div','route-row-copy');body.append(el('strong','',s.title),scopeSummary(r,s.modules));v.append(el('span','route-no',num(i)),body,el('span','arrow','↗'));return v}
function home(){app.append(title('ENWAN / FIELD GUIDE',data.title,'选择你的摄影组，按实际婚礼流程阅读拍摄指南。'),weddingPicker());const g=el('div','home-grid');for(const r of Guide.routes(data)){const card=el('section','role-card'),hero=a('',link(r),'role-hero '+r.id),p=roleCover(r);if(p)hero.append(picture(p,'role-image',r.title));const inner=el('div','hero-copy');inner.append(el('p','eyebrow',r.id==='groom'?'01 / GROOM':r.id==='bride'?'02 / BRIDE':'03 / TOGETHER'),el('h2','',r.title),el('p','',r.subtitle),el('span','enter','进入手册 ↗'));hero.append(inner);card.append(hero);const route=el('div','home-route');r.stages.forEach((s,i)=>route.append(routeRow(r,s,i)));card.append(route);g.append(card)}app.append(g)}
let taskFilter='全部';
const WEDDINGS_KEY='enwan-local-weddings-v1',ACTIVE_KEY='enwan-local-wedding-active-v1',DEFAULT_WEDDING='original';
function weddings(){const raw=localStorage.getItem(WEDDINGS_KEY);if(!raw)return [{id:DEFAULT_WEDDING,name:'当前婚礼（原进度）'}];const parsed=JSON.parse(raw);if(!Array.isArray(parsed)||!parsed.some(x=>x.id===DEFAULT_WEDDING))throw Error('本地婚礼列表格式异常');return parsed}
function activeWedding(){const active=localStorage.getItem(ACTIVE_KEY)||DEFAULT_WEDDING;return weddings().find(x=>x.id===active)||weddings()[0]}
function progressKey(role){const w=activeWedding();return w.id===DEFAULT_WEDDING?'enwan-checklist-'+role:'enwan-wedding-'+w.id+'-checklist-'+role}
function weddingPicker(){
 const box=el('section','wedding-picker'),label=el('label','wedding-label','当前婚礼'),picker=el('select','wedding-select');
 try{const all=weddings(),active=activeWedding();for(const w of all){const option=el('option','',w.name);option.value=w.id;picker.append(option)}picker.value=active.id;
 picker.onchange=()=>{try{localStorage.setItem(ACTIVE_KEY,picker.value);render()}catch(e){alert('切换失败：'+e.message)}};
 const create=el('button','wedding-add','＋ 新建婚礼');create.type='button';create.onclick=()=>{const name=prompt('输入婚礼名称（例如：12月6日 · 张先生婚礼）','');if(name===null||!name.trim())return;try{const all=weddings(),w={id:crypto.randomUUID(),name:name.trim().slice(0,80)};all.push(w);localStorage.setItem(WEDDINGS_KEY,JSON.stringify(all));localStorage.setItem(ACTIVE_KEY,w.id);render()}catch(e){alert('创建失败：'+e.message)}};
 label.append(picker);box.append(label,create,el('p','muted','仅在当前浏览器保存，各场婚礼勾选互不影响；参考图共用。'));
 }catch(e){box.append(el('p','warning','本地婚礼进度不可用：'+e.message))}return box
}

function getDone(role){try{const key=progressKey(role),done=new Set(JSON.parse(localStorage.getItem(key)||'[]'));if(activeWedding().id!==DEFAULT_WEDDING)return collectMovedProgress(role,done);let changed=false;const v19key='enwan-v19-progress-'+role;if(!localStorage.getItem(v19key)){const old=new Set(['groom','bride','shared'].flatMap(k=>JSON.parse(localStorage.getItem('enwan-checklist-'+k)||'[]')));for(const st of data.roles.find(r=>r.id===role)?.stages||[])for(const m of st.modules)for(const x of m.shots)if(old.has(x.id)){done.add(x.id);changed=true}localStorage.setItem(key,JSON.stringify([...done]));localStorage.setItem(v19key,'1')}const v18key='enwan-v18-progress-'+role;if(!localStorage.getItem(v18key)){const old=new Set(['groom','bride','shared'].flatMap(k=>JSON.parse(localStorage.getItem('enwan-checklist-'+k)||'[]')));for(const st of data.roles.find(r=>r.id===role)?.stages||[])for(const m of st.modules)for(const x of m.shots)if(old.has(x.id)){done.add(x.id);changed=true}localStorage.setItem(key,JSON.stringify([...done]));localStorage.setItem(v18key,'1')}const v17key='enwan-v17-progress-'+role;if(!localStorage.getItem(v17key)){const old=new Set(JSON.parse(localStorage.getItem('enwan-checklist-shared')||'[]'));for(const st of data.roles.find(r=>r.id===role)?.stages||[])for(const m of st.modules)for(const x of m.shots)if(old.has(x.id)){done.add(x.id);changed=true}localStorage.setItem(key,JSON.stringify([...done]));localStorage.setItem(v17key,'1')}const migrationKey='enwan-v16-shared-progress';if(role==='shared'&&!localStorage.getItem(migrationKey)){const old={groom:new Set(JSON.parse(localStorage.getItem('enwan-checklist-groom')||'[]')),bride:new Set(JSON.parse(localStorage.getItem('enwan-checklist-bride')||'[]'))};for(const s of data.roles.find(r=>r.id==='shared')?.stages||[])for(const m of s.modules)for(const x of m.shots){const set=old[x.previousRole||x.photographer];if(set&&(set.has(x.id)||set.has(x.previousShotId))){done.add(x.id);changed=true}}localStorage.setItem(key,JSON.stringify([...done]));localStorage.setItem(migrationKey,'1')}for(const s of data?.roles.find(r=>r.id===role)?.stages||[])for(const m of s.modules)for(const x of m.shots)if(x.previousShotId&&done.has(x.previousShotId)){done.delete(x.previousShotId);done.add(x.id);changed=true}if(changed)localStorage.setItem(key,JSON.stringify([...done]));return collectMovedProgress(role,done)}catch{return new Set()}}
function taskDone(done,t){return (t.memberIds||[t.id]).some(id=>done.has(id))}
function collectMovedProgress(role,done){const current=data.roles.find(r=>r.id===role),valid=new Set(current?.stages.flatMap(s=>s.modules.flatMap(m=>m.shots.flatMap(x=>[x.id,...(x.mergedIds||[])])))||[]);for(const k of ['groom','bride','shared'])if(k!==role)for(const id of JSON.parse(localStorage.getItem(progressKey(k))||'[]'))if(valid.has(id))done.add(id);return done}
function setDone(role,t,on){const ids=t.memberIds||[t.id];try{for(const k of ['groom','bride','shared']){const key=progressKey(k),values=new Set(JSON.parse(localStorage.getItem(key)||'[]'));for(const id of ids){if(k===role&&on)values.add(id);else values.delete(id)}localStorage.setItem(key,JSON.stringify([...values]))}return true}catch(e){alert('拍摄进度未能保存：'+e.message);return false}}
function scope(r,modules){const done=getDone(r.id),tasks=modules.flatMap(m=>Guide.fieldTasks(m,r.id)),required=tasks.filter(t=>t.priority==='必拍'),count=tasks.filter(t=>taskDone(done,t)).length,missing=required.filter(t=>!taskDone(done,t)).length;return {count,total:tasks.length,missing,required:required.length}}
function scopeSummary(r,modules){const p=scope(r,modules),v=el('small','scope-summary');v.textContent=p.total?(p.count+'/'+p.total+' 已拍 · '+(p.missing?'必拍剩 '+p.missing:'必拍完成')):'暂无拍摄任务';return v}
function nextRequired(r){const done=getDone(r.id);for(const s of r.stages)for(const m of s.modules){const task=Guide.fieldTasks(m,r.id).find(t=>t.priority==='必拍'&&!taskDone(done,t));if(task)return {s,m,task}}return null}
function continueRequired(r){const next=nextRequired(r);if(!next)return el('p','field-complete','本组必拍任务已全部完成');const b=a('继续未拍必拍 · '+next.m.title,link(r,next.s,next.m),'field-continue');b.onclick=e=>{e.preventDefault();const target=link(r,next.s,next.m);filter='必拍';taskFilter='未拍';if(location.hash!==target){preserveFilters=true;location.hash=target}else{preserveFilters=false;render();window.scrollTo(0,0)}};return b}
let preserveFilters=false;
function resetProgress(r){if(!confirm('仅清空当前婚礼「'+r.title+'」的拍摄勾选？参考图和拍摄要求不会删除。'))return;try{const all=new Set(r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots.flatMap(x=>[x.id,x.previousShotId,...(x.mergedIds||[])].filter(Boolean)))));const keys=['groom','bride','shared'];for(const k of keys){const key=progressKey(k),set=new Set(JSON.parse(localStorage.getItem(key)||'[]'));for(const id of all)set.delete(id);localStorage.setItem(key,JSON.stringify([...set]))}render()}catch(e){alert('进度清空失败：'+e.message)}}

function progress(r){const stats=Guide.fieldStats(r),done=getDone(r.id),tasks=r.stages.flatMap(s=>s.modules.flatMap(m=>Guide.fieldTasks(m,r.id))),count=tasks.filter(t=>taskDone(done,t)).length;const sharedPhotos=r.stages.flatMap(s=>s.modules).reduce((n,m)=>n+(scenePhotoSource(m)?.count||0),0);return {...stats,photos:stats.photos+sharedPhotos,count,requiredRemaining:tasks.filter(t=>t.priority==='必拍'&&!taskDone(done,t)).length,remaining:stats.tasks-count,pct:stats.tasks?Math.round(count/stats.tasks*100):0}}
function refreshProgress(r){const p=progress(r);document.querySelectorAll('[data-role-progress="'+r.id+'"]').forEach(x=>{x.querySelector('.progress-value').textContent=p.count+' / '+p.tasks+' 已拍 · 剩余 '+p.remaining+' · '+p.pct+'%';x.querySelector('.progress-fill').style.width=p.pct+'%';const remaining=x.querySelector('.required-remaining');if(remaining)remaining.textContent='必拍剩余 '+p.requiredRemaining;const next=x.querySelector('.field-next');if(next)next.replaceChildren(continueRequired(r))})}
function progressBlock(r){const p=progress(r),box=el('section','route-progress');box.dataset.roleProgress=r.id;let weddingName='';try{weddingName=activeWedding().name}catch{}if(weddingName)box.append(el('p','current-wedding','当前婚礼 · '+weddingName));box.append(el('p','route-counts',p.legacy+' 个原版环节 · '+p.tasks+' 个拍摄点 · '+p.photos+' 张参考图'),el('p','muted',p.required+' 必拍 · '+p.optional+' 选拍 · '+p.scenes+' 当前环节'));const track=el('div','progress-track'),fill=el('div','progress-fill');fill.style.width=p.pct+'%';track.append(fill);box.append(track,el('p','progress-value',p.count+' / '+p.tasks+' 已拍 · 剩余 '+p.remaining+' · '+p.pct+'%'),el('p','required-remaining','必拍剩余 '+p.requiredRemaining));const next=el('div','field-next');next.append(continueRequired(r));box.append(next);return box}
function filtersBar(){const bar=el('div','task-filterbar');for(const f of ['全部','未拍','已拍']){const button=el('button',taskFilter===f?'active':'',f);button.onclick=()=>{taskFilter=f;render()};bar.append(button)}return bar}
function sourceInfo(r,m){const section=el('div','source-specs');for(const src of Guide.sourcesFor(m,r.id)){const box=el('div','source-spec');if(src.spec)box.append(el('p','scene-spec',src.spec));if(src.tip)box.append(el('p','scene-tip',src.tip));section.append(box)}return section}

const fieldMedia=matchMedia('(max-width: 760px)');
let jumpOnRender=true, fieldFilter='全部';
function fieldHome(){
 const head=el('section','field-home-head');head.append(el('h1','',data.title),el('p','muted','选择当前拍摄阶段，即可直接查看全部任务和参考图。'));app.append(head,weddingPicker());
 for(const r of Guide.routes(data)){
  const block=el('section','field-home-group'),h=el('div','field-home-title'),p=progress(r);
  h.append(el('h2','',r.title),el('span','',p.count+'/'+p.tasks+' 已拍'));block.append(h);
  for(const [i,s] of r.stages.entries()){
   const linkEl=a('',link(r,s),'field-home-stage'),p=scope(r,s.modules);
   linkEl.append(el('span','field-stage-number',num(i)),el('strong','',s.title),el('small','',p.missing?'必拍剩 '+p.missing:'必拍完成'),el('span','arrow','›'));block.append(linkEl);
  }
  app.append(block);
 }
}
function fieldCard(r,m,x,done,onChange){
 const paths=Guide.photoPaths(x),card=el('article','shot-card field-task'+(x.pending?' pending-card':'')+(paths.length===1?' single-photo':''));
 card.dataset.shotId=x.id;card.classList.toggle('is-done',!x.pending&&taskDone(done,x));
 const body=el('div','shot-copy'),line=el('div','field-task-title');
 line.append(el('span','field-priority '+(x.priority==='必拍'?'required':''),x.priority),el('h2','',x.title));body.append(line);
 if(x.camera)body.append(el('p','camera',x.camera));if(x.note)body.append(el('p','shot-note',x.note));
 if(!paths.length)body.append(el('span','field-no-photo','无参考图'));
 if(x.pending)body.append(el('p','muted','参考卡片 · 不计入进度'));
 else{
  const label=el('label','task-check-row'),input=el('input','task-check');input.type='checkbox';input.checked=taskDone(done,x);input.setAttribute('aria-label',x.title);
  label.append(input,el('span','',input.checked?'已拍':'标记已拍'));input.onchange=()=>{if(!setDone(r.id,x,input.checked)){input.checked=!input.checked;return}label.lastChild.textContent=input.checked?'已拍':'标记已拍';card.classList.toggle('is-done',input.checked);onChange()};body.append(label);
 }
 if(paths.length===1){card.append(shotGallery(x,paths),body)}else{card.append(body);if(paths.length)card.append(shotGallery(x,paths))}
 return card;
}
function fieldRoute(r,stage,requested){
 const s=stage||r.stages[0];
 if(!s){app.append(a('返回首页','#','button'),el('p','muted','暂无拍摄阶段'));return}
 const top=el('div','field-top');top.append(a('‹ 首页','#','field-back'),el('h1','',r.title));app.append(top);
 const roleTabs=el('nav','field-role-tabs');roleTabs.setAttribute('aria-label','摄影组');
 for(const rr of Guide.routes(data)){const item=a(rr.id==='groom'?'男方':rr.id==='bride'?'女方':'共同',link(rr,rr.stages[0]),rr.id===r.id?'active':'');if(rr.id===r.id)item.setAttribute('aria-current','page');roleTabs.append(item)}app.append(roleTabs);
 const toolbar=el('section','field-toolbar'),tabs=el('nav','field-stage-tabs');tabs.setAttribute('aria-label','拍摄阶段');
 for(const st of r.stages){const item=a(st.title,link(r,st),st.id===s.id?'active':'');if(st.id===s.id)item.setAttribute('aria-current','page');tabs.append(item)}
 const status=el('p','field-stage-status'),updateStatus=()=>{const p=scope(r,s.modules);status.textContent=p.count+'/'+p.total+' 已拍 · 必拍剩 '+p.missing};
 updateStatus();toolbar.append(tabs,status);
 const controls=el('div','field-filter-row');controls.setAttribute('aria-label','筛选任务');
 for(const f of ['全部','未拍','必拍未拍','已拍']){const b=el('button',f===fieldFilter?'active':'',f);b.type='button';b.setAttribute('aria-pressed',String(f===fieldFilter));b.onclick=()=>{fieldFilter=f;render();window.scrollTo(0,0)};controls.append(b)}
 toolbar.append(controls);
 const jump=el('select','field-jump');jump.setAttribute('aria-label','快速定位环节');const op=el('option','','快速定位环节…');op.value='';jump.append(op);
 for(const [i,m] of s.modules.entries()){const o=el('option','',num(i)+' '+m.title);o.value=m.id;jump.append(o)}
 jump.onchange=()=>{if(!jump.value)return;const target=document.getElementById('field-'+jump.value);if(target){history.replaceState(null,'',link(r,s,s.modules.find(m=>m.id===jump.value)));target.scrollIntoView({block:'start'});}jump.value=''};
 toolbar.append(jump);app.append(toolbar);
 if(s.note)app.append(el('p','field-stage-note',s.note));
 const sections=el('div','field-sections'),sceneSummaries=new Map();
 const sync=()=>{updateStatus();for(const [m,node] of sceneSummaries){const p=scope(r,[m]);node.textContent=p.count+'/'+p.total+' 已拍 · 必拍剩 '+p.missing}if(fieldFilter!=='全部'){const y=window.scrollY;render();window.scrollTo(0,y)}};
 let done=getDone(r.id);
 for(const [i,m] of s.modules.entries()){
  const section=el('section','field-scene');section.id='field-'+m.id;
  const head=el('header','field-scene-head'),label=el('div','field-scene-label'),p=scope(r,[m]),summary=el('small','field-scene-count',p.count+'/'+p.total+' 已拍 · 必拍剩 '+p.missing);
  label.append(el('span','field-scene-num',num(i)),el('h2','',m.title));head.append(label,summary);section.append(head);sceneSummaries.set(m,summary);
  if(m.note)section.append(el('p','field-scene-note',m.note));
  const specs=sourceInfo(r,m);if(specs.children.length){const details=el('details','field-spec');details.append(el('summary','','拍摄规格与提示'),specs);section.append(details)}
  const source=scenePhotoSource(m);
  if(source?.count&&fieldFilter!=='已拍'){
   const shared=el('div','field-shared');shared.append(el('h3','','共用参考图 · '+source.m.title+' · '+source.count+' 张'));
   for(const shot of source.shots){const item=el('div','field-reference');item.append(el('p','',shot.title),shotGallery(shot));shared.append(item)}section.append(shared);
  }
  const list=el('div','field-task-list'),all=Guide.fieldCards(m,r.id),visible=all.filter(x=>fieldFilter==='全部'||!x.pending&&(fieldFilter==='已拍'?taskDone(done,x):!taskDone(done,x)&&(fieldFilter!=='必拍未拍'||x.priority==='必拍')));
  for(const x of visible)list.append(fieldCard(r,m,x,done,sync));
  if(!visible.length)list.append(el('p','field-empty',all.length?'当前筛选下无任务':'暂无拍摄任务'));section.append(list);sections.append(section);
 }
 app.append(sections);
 const nextStage=r.stages[r.stages.indexOf(s)+1],nextNav=el('nav','field-next-stage');
 nextNav.append(a(nextStage?'下一阶段 · '+nextStage.title+' ›':'返回首页',nextStage?link(r,nextStage):'#','button primary'));app.append(nextNav);
 if(jumpOnRender&&requested){const target=document.getElementById('field-'+requested.id);if(target)requestAnimationFrame(()=>target.scrollIntoView({block:'start'}))}
 jumpOnRender=false;
}

function render(){app.replaceChildren();document.body.classList.toggle('field-mobile',fieldMedia.matches);let parts;try{parts=location.hash.slice(1).split('/').map(decodeURIComponent)}catch{parts=[]}let r=Guide.routes(data).find(x=>x.id===parts[0]);const requested=parts[2];if(r?.id==='shared'&&requested&&!r.stages.some(st=>st.modules.some(m=>m.id===requested||m.aliases?.includes(requested)))){const destination=data.roles.filter(rr=>rr.id!=='shared').flatMap(rr=>rr.stages.flatMap(st=>st.modules.filter(m=>m.canonicalSceneId===requested||m.aliases?.includes(requested)).map(m=>({rr,st,m})) ))[0];if(destination){location.replace('#'+destination.rr.id+'/'+destination.st.id+'/'+destination.m.id);return}}const findStage=rr=>(requested&&rr?.stages.find(st=>st.modules.some(x=>x.id===requested)))||(requested&&rr?.stages.find(st=>st.modules.some(x=>Guide.directoryMatch(x,requested))))||rr?.stages.find(x=>x.id===parts[1])||rr?.stages.find(x=>Guide.directoryMatch(x,parts[1]));let s=findStage(r);if(r&&requested&&!r.stages.some(st=>st.modules.some(x=>Guide.directoryMatch(x,requested)))){const rr=Guide.routes(data).find(x=>x.stages.some(st=>st.modules.some(m=>Guide.directoryMatch(m,requested))));if(rr){r=rr;s=findStage(rr)}}if(!s&&r&&parts[1]){const rr=Guide.routes(data).find(x=>findStage(x));if(rr){r=rr;s=findStage(rr)}}const m=s?.modules.find(x=>Guide.directoryMatch(x,requested));if(fieldMedia.matches){if(!r){fieldHome();return}fieldRoute(r,s,m);return}if(!r){home();return}const crumbs=el('nav','breadcrumbs');crumbs.append(a('首页','#'),el('span','','/'),a(r.title,link(r)));if(s)crumbs.append(el('span','','/'),a(s.title,link(r,s)));if(m)crumbs.append(el('span','','/'),el('span','',m.title));app.append(crumbs);const layout=el('div','reader-layout'),sidebar=el('aside','reader-nav');sidebar.append(el('p','eyebrow','SHOOTING ROUTE'),el('h2','',r.title),el('p','muted',r.subtitle));const switcher=el('div','role-switch');for(const rr of Guide.routes(data))switcher.append(a(rr.title,link(rr),rr.id===r.id?'active':''));sidebar.append(switcher);r.stages.forEach((st,i)=>sidebar.append(routeRow(r,st,i,st.id===s?.id)));const mobile=el('details','mobile-directory');mobile.append(el('summary','',r.title+' · 切换拍摄阶段'),switcher.cloneNode(true));for(const [i,st] of r.stages.entries())mobile.append(routeRow(r,st,i,st.id===s?.id));const work=el('div','reader-content');layout.append(sidebar,work);app.append(mobile,layout);
if(!s){work.append(title('SHOOTING ROUTE',r.title,r.subtitle),weddingPicker(),progressBlock(r));const reset=el('button','reset-progress','清空本场婚礼的本组勾选');reset.onclick=()=>resetProgress(r);work.append(reset);const list=el('div','stage-list');r.stages.forEach((st,i)=>{const x=a('',link(r,st),'stage-card');x.append(el('span','stage-no',num(i)),el('div','stage-text',st.title),scopeSummary(r,st.modules),el('span','arrow','→'));const group=el('section','stage-outline');group.append(x);const detail=el('details','stage-outline-detail');detail.append(el('summary','','查看三级目录 · '+st.modules.length+' 个环节'));for(const mo of st.modules){const item=a(mo.title,link(r,st,mo)),missing=missingImageInfo(mo);if(missing.label){missingImageMark(item,missing.label);item.append(document.createTextNode(' · '),missingImageTag(missing.label))}detail.append(item)}group.append(detail);list.append(group)});work.append(list);return}
const stageTag='STAGE '+num(r.stages.indexOf(s));if(!m){work.append(title(stageTag,s.title,s.note||'按拍摄顺序选择当前环节。'),progressBlock(r));const list=el('div','scene-list');s.modules.forEach((mo,i)=>{const x=a('',link(r,s,mo),'scene-card'),p=cover(mo);if(p)x.append(picture(p,'scene-thumb',mo.title));else x.append(el('span','scene-thumb blank',num(i)));const b=el('div','scene-text');b.append(el('small','eyebrow','SCENE '+num(i)),el('h3','',mo.title),scopeSummary(r,[mo]));const missing=missingImageInfo(mo);if(missing.label){missingImageMark(b.querySelector('h3'),missing.label);b.append(missingImageTag(missing.label));x.style.borderColor='#f2a39c'}x.append(b,el('span','arrow','→'));list.append(x)});if(!s.modules.length)list.append(el('p','muted','本阶段暂未添加环节。'));work.append(list);return}
work.append(title(stageTag+' / SCENE '+num(s.modules.indexOf(m)),m.title,m.note),sourceInfo(r,m));work.append(progressBlock(r));const sceneProgress=el('div','scene-progress');sceneProgress.append(el('strong','','当前环节'),scopeSummary(r,[m]));work.append(sceneProgress,filtersBar());const sceneNav=el('details','scene-nav');sceneNav.append(el('summary','','切换本阶段环节'));for(const mo of s.modules){const item=a(mo.title,link(r,s,mo),mo.id===m.id?'active':''),missing=missingImageInfo(mo);if(missing.label){missingImageMark(item,missing.label);item.append(document.createTextNode(' · '),missingImageTag(missing.label))}sceneNav.append(item)}work.append(sceneNav);const source=scenePhotoSource(m);if(source)work.append(sharedPhotoSection(source));const filters=el('div','filterbar');for(const f of ['全部','必拍','选拍']){const b=el('button',f===filter?'active':'',f);b.onclick=()=>{filter=f;render()};filters.append(b)}work.append(filters);const cards=el('div','shot-list'),all=Guide.fieldTasks(m,r.id),done=getDone(r.id),visible=Guide.fieldCards(m,r.id).filter(x=>(filter==='全部'||x.priority===filter)&&(taskFilter==='全部'||!x.pending&&(taskFilter==='已拍'?taskDone(done,x):!taskDone(done,x)))),ordered=visible;ordered.forEach((x,i)=>{const card=el('article','shot-card'+(x.pending?' pending-card':''));card.dataset.shotId=x.id;if(!x.pending&&taskDone(done,x))card.classList.add('is-done');const paths=Guide.photoPaths(x);if(paths.length)card.append(shotGallery(x,paths));const body=el('div','shot-copy');body.append(el('span','eyebrow','SHOT '+num(m.shots.indexOf(x))),el('span','priority '+(x.priority==='必拍'?'required':''),x.priority),el('h2','',x.title));if(!paths.length){card.style.borderColor='#d92d20';card.dataset.missingImages='true';missingImageMark(body.querySelector('h2'),'无参考图');body.append(missingImageTag('无参考图'))}if(x.pending){body.append(el('p','muted task-reference-label','待关联参考卡片 · 不计入任务进度'))}else{const label=el('label','task-check-row'),input=el('input','task-check');input.type='checkbox';input.checked=taskDone(done,x);input.setAttribute('aria-label',x.title);label.append(input,el('span','',input.checked?'已拍摄':'标记为已拍摄'));input.onchange=()=>{if(!setDone(r.id,x,input.checked)){input.checked=!input.checked;return}label.lastChild.textContent=input.checked?'已拍摄':'标记为已拍摄';card.classList.toggle('is-done',input.checked);refreshProgress(r);sceneProgress.replaceChildren(el('strong','','当前环节'),scopeSummary(r,[m]));if(taskFilter!=='全部'){const y=scrollY;render();window.scrollTo(0,y)}};body.append(label)}if(paths.length>1)body.append(el('p','camera',paths.length+' 张 · 镜头组'));if(x.camera)body.append(el('p','camera',x.camera));if(x.note)body.append(el('p','shot-note',x.note));card.append(body);cards.append(card)});if(!cards.children.length){const e=el('div','empty-state');e.append(el('strong','',Guide.fieldCards(m,r.id).length?'没有符合条件的镜头':r.id==='shared'&&m.sharedDirectory?'本环节无未明确分工的共同任务':'此环节待录入'),el('p','muted',r.id==='shared'&&m.sharedDirectory?'请切换男方或女方查看各自原版任务。':'请在管理后台直接上传参考图或添加拍摄要求。'),a('返回阶段目录',link(r,s),'button'));cards.append(e)}work.append(cards);const i=s.modules.indexOf(m),next=s.modules[i+1],nextStage=r.stages[r.stages.indexOf(s)+1],nav=el('nav','scene-bottom');nav.append(a(i?'← '+s.modules[i-1].title:'← 返回阶段',i?link(r,s,s.modules[i-1]):link(r,s)),a(next?next.title+' →':nextStage?'下一阶段 →':'返回路线',next?link(r,s,next):nextStage?link(r,nextStage):link(r)));work.append(nav)}
function showLoadError(e){let v=document.getElementById('load-warning');if(!v){v=el('p','warning');v.id='load-warning';document.querySelector('.site-top').after(v)}v.textContent='手册刷新失败，仍显示上次已加载内容：'+e.message}let initialPhotoOptimization=true;async function load(){try{let v=new URLSearchParams(location.search).get('draft')==='1'?await Guide.readDraft():null;if(v&&initialPhotoOptimization){initialPhotoOptimization=false;try{const result=await Guide.optimizeLocalDraft(v);v=result.draft;if(result.report?.changed)try{localStorage.setItem('enwan-guide-updated',String(Date.now()))}catch{}}catch{v=await Guide.readDraft()||v}}if(v){data=Guide.validate(v.data);images=v.images||{}}else{data=await Guide.published();images={}}}catch(e){if(!data)throw Error('手册读取失败，未覆盖任何数据：'+e.message);throw e}render()}
try{await load();navigator.serviceWorker?.addEventListener('controllerchange',()=>load().catch(showLoadError));fieldMedia.addEventListener('change',()=>{jumpOnRender=true;render()});window.addEventListener('hashchange',()=>{jumpOnRender=true;fieldFilter='全部';if(!preserveFilters){filter='全部';taskFilter='全部'}preserveFilters=false;render();window.scrollTo(0,0)});window.addEventListener('storage',e=>{if(e.key==='enwan-guide-updated')load().catch(showLoadError);else if((e.key?.startsWith('enwan-checklist-')||e.key?.startsWith('enwan-wedding-')||e.key===WEDDINGS_KEY||e.key===ACTIVE_KEY)&&!dialog.open){const y=scrollY;render();window.scrollTo(0,y)}});window.addEventListener('pageshow',e=>{if(e.persisted)load().catch(showLoadError)})}catch(e){app.replaceChildren(el('p','warning',e.message))}})();
