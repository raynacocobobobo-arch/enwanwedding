'use strict';
(async()=>{const {el}=Guide,app=document.getElementById('app'),dialog=document.getElementById('lightbox');let data,images={},draft=false,filter='全部';const num=i=>String(i+1).padStart(2,'0'),link=(...p)=>'#'+p.filter(Boolean).map(x=>encodeURIComponent(x.id)).join('/');function a(t,h,c=''){const v=el('a',c,t);v.href=h;return v}function title(tag,t,sub){const v=el('section','page-title');v.append(el('p','eyebrow',tag),el('h1','',t));if(sub)v.append(el('p','muted',sub));return v}function missingImageInfo(m){const shots=m?.shots||[],total=shots.length,missing=shots.filter(x=>!Guide.photoPaths(x).length).length,source=scenePhotoSource(m),photos=new Set([...shots.flatMap(Guide.photoPaths),...(source?.shots||[]).flatMap(Guide.photoPaths)]).size;return {total,missing,photos,label:photos?'':'无参考图'}}
function photoSummary(info){return el('small','photo-summary',info.photos+' 张参考图')}
function missingImageMark(node,label){if(!label)return;node.style.color='#b42318';node.style.fontWeight='600';node.title=label;node.dataset.missingImages='true'}
function missingImageTag(label){const tag=el('span','',label);tag.style.cssText='color:#b42318;font-size:11px;font-weight:600;white-space:nowrap;background:#fff1f0;border-radius:4px;padding:2px 5px;';return tag}

function scenePhotoSource(m){return Guide.referencePhotoScene?.(data,m)}

function shotGallery(shot,paths=Guide.photoPaths(shot)){
 const notes=Guide.photoNotes(shot),section=el('div','review-groups');
 for(const g of Review.groups(data,shot,paths)){
  const group=el('section','review-group');group.dataset.reviewGroup=g.id;
  group.append(el('h4','review-title',g.title||shot.title));
  const gallery=el('div','shot-gallery'+(g.frames.length>1?' multi':''));
  const groupPaths=g.frames.map(f=>f.path),groupNotes=g.frames.map(f=>[f.label,f.technique,f.direction,notes[f.index]].filter(Boolean).join('\n'));
  g.frames.forEach((f,i)=>{
   const button=el('button','photo-button');
   button.append(picture(f.path,'shot-photo',g.title+' · '+num(i)));
   if(f.label)button.append(el('span','review-frame-label',f.label));
   button.onclick=()=>openPhoto(groupPaths,i,groupNotes);
   const figure=el('figure','shot-figure');figure.append(button);
   const detail=el('div','review-frame-guidance');detail.dataset.reviewPath=f.path;
   if(f.technique)detail.append(el('p','review-frame-technique',f.technique));
   if(f.direction)detail.append(el('p','review-frame-direction',f.direction));
   if(detail.children.length)figure.append(detail);
   if((notes[f.index]||'').trim())figure.append(el('figcaption','image-note',notes[f.index]));
   gallery.append(figure);
  });
  group.append(gallery);
  const guidance=el('div','review-guidance');
  if(g.technique)guidance.append(el('p','review-technique',g.technique));
  if(g.direction)guidance.append(el('p','review-direction',g.direction));
  if(g.frames.length>1&&guidance.children.length){const details=el('details','field-group-details');details.append(el('summary','','整组拍摄指导'),guidance);group.append(details)}
  section.append(group);
 }
 return section;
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
function frontRoutes(){
 const common=data.roles.find(r=>r.id==='shared');
 return data.roles.filter(r=>r.id==='groom'||r.id==='bride').map(r=>{
  if(!data.routeSchema)return {...r,stages:[...r.stages,...(common?.stages||[])]};
  const early=common?.stages.find(s=>s.id==='shared-morning'),own=r.stages.find(s=>s.id===r.id+'-morning');
  const morning={...(own||early||{id:r.id+'-morning',title:'开场空镜',note:''}),id:r.id+'-morning',modules:[...(early?.modules||[]),...(own?.modules||[])]};
  return {...r,stages:[...(morning.modules.length?[morning]:[]),...r.stages.filter(s=>s!==own),...(common?.stages||[]).filter(s=>s!==early)]};
 });
}
function home(){
 app.append(title('','婚礼拍摄手册',''),weddingPicker());
 const grid=el('div','home-grid');
 for(const r of frontRoutes()){
  const card=el('section','role-card'),entry=a('',link(r),'field-entry '+r.id),body=el('div','entry-copy'),p=progress(r);
  body.append(el('h2','',r.title),el('p','',r.id==='groom'?'新郎跟拍':'新娘跟拍'),el('small','',p.count+'/'+p.tasks+' 已拍 · 必拍剩 '+p.requiredRemaining));
  entry.append(body,el('span','entry-arrow','→'));card.append(entry);
  const resume=resumeLink(r);if(resume)card.append(resume);
  grid.append(card)
 }
 app.append(grid)
}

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
 label.append(picker);box.append(label,create);
 }catch(e){box.append(el('p','warning','本地婚礼进度不可用：'+e.message))}return box
}

function getDone(role){try{return new Set(JSON.parse(localStorage.getItem(progressKey(role))||'[]'))}catch{return new Set()}}
function taskDone(done,t){return [...(t.memberIds||[t.id]),...(t.previousShotId?[t.previousShotId]:[])].some(id=>done.has(id))}
function setDone(role,t,on){try{const key=progressKey(role),values=new Set(JSON.parse(localStorage.getItem(key)||'[]')),ids=[...(t.memberIds||[t.id]),...(t.previousShotId?[t.previousShotId]:[])];for(const id of ids)values.delete(id);if(on)values.add(t.id);localStorage.setItem(key,JSON.stringify([...values]));return true}catch(e){alert('拍摄进度未能保存：'+e.message);return false}}
function scope(r,modules){const done=getDone(r.id),tasks=modules.flatMap(m=>Guide.fieldTasks(m,r.id)),required=tasks.filter(t=>t.priority==='必拍'),count=tasks.filter(t=>taskDone(done,t)).length,missing=required.filter(t=>!taskDone(done,t)).length;return {count,total:tasks.length,missing,required:required.length}}
function scopeSummary(r,modules){const p=scope(r,modules),v=el('small','scope-summary');v.textContent=p.total?(p.count+'/'+p.total+' 已拍 · '+(p.missing?'必拍剩 '+p.missing:'必拍完成')):'暂无拍摄任务';return v}
function nextRequired(r){const done=getDone(r.id);for(const s of r.stages)for(const m of s.modules){const task=Guide.fieldTasks(m,r.id).find(t=>t.priority==='必拍'&&!taskDone(done,t));if(task)return {s,m,task}}return null}
function continueRequired(r){const next=nextRequired(r);if(!next)return el('p','field-complete','本组必拍任务已全部完成');const b=a('继续未拍必拍 · '+next.m.title,link(r,next.s,next.m),'field-continue');b.onclick=e=>{e.preventDefault();const target=link(r,next.s,next.m);filter='必拍';taskFilter='未拍';if(location.hash!==target){preserveFilters=true;location.hash=target}else{preserveFilters=false;render();window.scrollTo(0,0)}};return b}
let preserveFilters=false;
function resetProgress(r){if(!confirm('仅清空当前婚礼「'+r.title+'」的拍摄勾选？参考图和拍摄要求不会删除。'))return;try{const all=new Set(r.stages.flatMap(s=>s.modules.flatMap(m=>m.shots.flatMap(x=>[x.id,x.previousShotId,...(x.mergedIds||[])].filter(Boolean)))));const key=progressKey(r.id),set=new Set(JSON.parse(localStorage.getItem(key)||'[]'));for(const id of all)set.delete(id);localStorage.setItem(key,JSON.stringify([...set]));render()}catch(e){alert('进度清空失败：'+e.message)}}

function progress(r){const stats=Guide.fieldStats(r),done=getDone(r.id),tasks=r.stages.flatMap(s=>s.modules.flatMap(m=>Guide.fieldTasks(m,r.id))),count=tasks.filter(t=>taskDone(done,t)).length;const modules=r.stages.flatMap(s=>s.modules),photos=new Set(modules.flatMap(m=>[...m.shots.flatMap(Guide.photoPaths),...(scenePhotoSource(m)?.shots||[]).flatMap(Guide.photoPaths)])).size;return {...stats,photos,count,requiredRemaining:tasks.filter(t=>t.priority==='必拍'&&!taskDone(done,t)).length,remaining:stats.tasks-count,pct:stats.tasks?Math.round(count/stats.tasks*100):0}}
function refreshProgress(r){const p=progress(r);document.querySelectorAll('[data-role-progress="'+r.id+'"]').forEach(x=>{x.querySelector('.progress-value').textContent=p.count+' / '+p.tasks+' 已拍 · 剩余 '+p.remaining+' · '+p.pct+'%';x.querySelector('.progress-fill').style.width=p.pct+'%';const remaining=x.querySelector('.required-remaining');if(remaining)remaining.textContent='必拍剩余 '+p.requiredRemaining;const next=x.querySelector('.field-next');if(next)next.replaceChildren(continueRequired(r))})}
function progressBlock(r){const p=progress(r),box=el('section','route-progress');box.dataset.roleProgress=r.id;let weddingName='';try{weddingName=activeWedding().name}catch{}if(weddingName)box.append(el('p','current-wedding','当前婚礼 · '+weddingName));box.append(el('p','route-counts',p.scenes+' 个拍摄环节 · '+p.tasks+' 个拍摄点 · '+p.photos+' 张参考图'),el('p','muted',p.required+' 必拍 · '+p.optional+' 选拍'));const track=el('div','progress-track'),fill=el('div','progress-fill');fill.style.width=p.pct+'%';track.append(fill);box.append(track,el('p','progress-value',p.count+' / '+p.tasks+' 已拍 · 剩余 '+p.remaining+' · '+p.pct+'%'),el('p','required-remaining','必拍剩余 '+p.requiredRemaining));const next=el('div','field-next');next.append(continueRequired(r));box.append(next);return box}
function filtersBar(){const bar=el('div','task-filterbar');for(const f of ['全部','未拍','已拍']){const button=el('button',taskFilter===f?'active':'',f);button.onclick=()=>{taskFilter=f;render()};bar.append(button)}return bar}
function sourceInfo(r,m){const section=el('div','source-specs');for(const src of (Guide.sourcesFor(m,r.id).length?Guide.sourcesFor(m,r.id):(m.sources||[]))){const box=el('div','source-spec');if(src.spec)box.append(el('p','scene-spec',src.spec));if(src.tip)box.append(el('p','scene-tip',src.tip));section.append(box)}return section}
function resumeKey(r){return 'enwan-field-resume-v30:'+progressKey(r.id)}
function rememberScene(r,s,m){try{localStorage.setItem(resumeKey(r),JSON.stringify([s.id,m.id]))}catch{}}
function resumeLink(r){try{const last=JSON.parse(localStorage.getItem(resumeKey(r))||'null');const s=r.stages.find(x=>x.id===last?.[0]),m=s?.modules.find(x=>x.id===last?.[1]);return m?a('继续 · '+m.title,link(r,s,m),'resume-link'):null}catch{return null}}
function sceneInfo(r,m){const v=sourceInfo(r,m);if(m.note)v.prepend(el('p','scene-tip',m.note));if(!v.textContent.trim())return null;const details=el('details','field-requirements');details.append(el('summary','','本环节拍摄要求'),v);return details}
function sceneOptions(r,s,m){const select=el('select','field-scene-select');select.setAttribute('aria-label','切换拍摄环节');for(const st of r.stages){const group=el('optgroup');group.label=st.title;for(const mo of st.modules){const option=el('option','',mo.title+' · '+scope(r,[mo]).missing+' 必拍未拍');option.value=link(r,st,mo);group.append(option)}select.append(group)}select.value=link(r,s,m);select.onchange=()=>{location.hash=select.value};return select}
function fieldFilter(r,m){const bar=el('div','field-filters');const choices=[['全部','全部','全部'],['未拍必拍','必拍','未拍'],['未拍','全部','未拍'],['已拍','全部','已拍']];for(const [label,f,t] of choices){const b=el('button',filter===f&&taskFilter===t?'active':'',label);b.type='button';b.setAttribute('aria-pressed',String(filter===f&&taskFilter===t));b.onclick=()=>{filter=f;taskFilter=t;render();window.scrollTo(0,0)};bar.append(b)}return bar}
function fieldSceneStatus(r,m){const p=scope(r,[m]);return p.count+'/'+p.total+' 已拍 · 必拍剩 '+p.missing}
function render(){
 app.replaceChildren();document.body.classList.remove('field-scene-mode','field-route-mode');
 let parts;try{parts=location.hash.slice(1).split('/').map(decodeURIComponent)}catch{parts=[]}
 const routes=frontRoutes(),r=routes.find(x=>x.id===parts[0]);
 if(!r){home();return}
 const requested=parts[2];let s=(requested&&r.stages.find(st=>st.modules.some(x=>x.id===requested||x.aliases?.includes(requested))))||r.stages.find(x=>x.id===parts[1])||r.stages.find(x=>Guide.directoryMatch(x,parts[1]));
 const m=s?.modules.find(x=>x.id===requested||x.aliases?.includes(requested))||s?.modules.find(x=>Guide.directoryMatch(x,requested));
 document.body.classList.add(m?'field-scene-mode':'field-route-mode');
 const work=el('div','reader-content');
 if(!m){
  const crumbs=el('nav','breadcrumbs');crumbs.append(a('摄影组','#'),el('span','','/'),a(r.title,link(r)));if(s)crumbs.append(el('span','','/'),el('span','',s.title));work.append(crumbs)
 }
 app.append(work);
 if(!s){
  work.append(title('',r.title,''));const p=progress(r),overview=el('section','field-overview');
  overview.append(el('strong','',p.count+'/'+p.tasks+' 已拍'),el('span','', '必拍剩 '+p.requiredRemaining));
  const track=el('div','progress-track'),fill=el('div','progress-fill');fill.style.width=p.pct+'%';track.append(fill);overview.append(track);work.append(overview);
  const resume=resumeLink(r),quick=el('div','field-quick');if(resume)quick.append(resume);quick.append(continueRequired(r));work.append(quick);
  const list=el('div','stage-list');
  r.stages.forEach((st,i)=>{const group=el('section','stage-outline'),x=a('',link(r,st),'stage-card');x.append(el('span','stage-no',num(i)),el('div','stage-text',st.title),scopeSummary(r,st.modules),el('span','arrow','→'));group.append(x);const detail=el('details','stage-outline-detail');detail.append(el('summary','','直接进入环节 · '+st.modules.length));for(const mo of st.modules){const row=a('',link(r,st,mo),'direct-scene');row.append(el('span','',mo.title),scopeSummary(r,[mo]));detail.append(row)}group.append(detail);list.append(group)});
  work.append(list);const settings=el('details','field-settings');settings.append(el('summary','','婚礼设置'),weddingPicker());const reset=el('button','reset-progress','清空本场本组进度');reset.onclick=()=>resetProgress(r);settings.append(reset);work.append(settings);return
 }
 if(!m){
  work.append(title('',s.title,''));const stageScope=scope(r,s.modules),stat=el('p','stage-progress',stageScope.count+'/'+stageScope.total+' 已拍 · 必拍剩 '+stageScope.missing);work.append(stat);
  const list=el('div','scene-list');
  s.modules.forEach((mo,i)=>{const x=a('',link(r,s,mo),'scene-card'),p=cover(mo);if(p)x.append(picture(p,'scene-thumb',mo.title));else x.append(el('span','scene-thumb blank',num(i)));const b=el('div','scene-text');b.append(el('h3','',mo.title),scopeSummary(r,[mo]));const missing=missingImageInfo(mo);if(missing.label){b.append(missingImageTag(missing.label))}else b.append(photoSummary(missing));x.append(b,el('span','arrow','→'));list.append(x)});
  if(!s.modules.length)list.append(el('p','muted','暂无环节'));work.append(list);return
 }
 rememberScene(r,s,m);
 const top=el('section','field-scene-toolbar'),heading=el('div','field-scene-heading'),dir=a('‹ 目录',link(r),'field-directory-link');heading.append(dir,el('div','field-scene-context',r.title+' · '+s.title),el('span','field-scene-count',num(s.modules.indexOf(m))+'/'+s.modules.length));top.append(heading);
 const selector=sceneOptions(r,s,m);top.append(selector);
 const status=el('div','field-scene-status');status.append(el('strong','',fieldSceneStatus(r,m)));const jump=el('select','field-task-jump');jump.setAttribute('aria-label','快速定位拍摄任务');const placeholder=el('option','','跳到任务');placeholder.value='';jump.append(placeholder);
 for(const x of Guide.fieldCards(m,r.id)){const o=el('option','',x.title);o.value=x.id;jump.append(o)}
 jump.onchange=()=>{const id=jump.value;if(!id)return;let target=[...work.querySelectorAll('.shot-card[data-shot-id]')].find(n=>n.dataset.shotId===id);if(!target){filter='全部';taskFilter='全部';render();target=[...document.querySelectorAll('.shot-card[data-shot-id]')].find(n=>n.dataset.shotId===id)}target?.scrollIntoView({block:'start'});jump.value=''};status.append(jump);top.append(status,fieldFilter(r,m));work.append(top);
 const req=sceneInfo(r,m);if(req)work.append(req);
 const source=scenePhotoSource(m);if(source)work.append(sharedPhotoSection(source));
 const cards=el('div','shot-list'),done=getDone(r.id),visible=Guide.fieldCards(m,r.id).filter(x=>(filter==='全部'||x.priority===filter)&&(taskFilter==='全部'||!x.pending&&(taskFilter==='已拍'?taskDone(done,x):!taskDone(done,x))));
 visible.forEach(x=>{
  const card=el('article','shot-card'+(x.pending?' pending-card':''));card.dataset.shotId=x.id;if(!x.pending&&taskDone(done,x))card.classList.add('is-done');const paths=Guide.photoPaths(x),body=el('div','shot-copy'),head=el('div','field-task-head'),copy=el('div','field-task-title');
  copy.append(el('span','eyebrow','SHOT '+num(m.shots.findIndex(shot=>shot.id===x.id))),el('span','priority '+(x.priority==='必拍'?'required':''),x.priority),el('h2','',x.title));head.append(copy);
  if(!x.pending){const label=el('label','task-check-row'),input=el('input','task-check');input.type='checkbox';input.checked=taskDone(done,x);input.setAttribute('aria-label',x.title);label.append(input,el('span','',input.checked?'已拍':'未拍'));input.onchange=()=>{if(!setDone(r.id,x,input.checked)){input.checked=!input.checked;return}label.lastChild.textContent=input.checked?'已拍':'未拍';card.classList.toggle('is-done',input.checked);status.firstChild.textContent=fieldSceneStatus(r,m);if(taskFilter!=='全部'){const y=scrollY;render();window.scrollTo(0,y)}};head.append(label)}
  body.append(head);
  if(!paths.length)body.append(el('p','muted task-reference-label',missingImageInfo(m).photos?'此任务未单独配图':'暂无参考图'));
  if(x.pending)body.append(el('p','muted task-reference-label','参考卡片'));
  if(x.camera)body.append(el('p','camera',x.camera));if(x.note)body.append(el('p','shot-note',x.note));card.append(body);if(paths.length)card.append(shotGallery(x,paths));cards.append(card)
 });
 if(!cards.children.length){const empty=el('div','empty-state');empty.append(el('strong','',taskFilter==='未拍'?'本环节没有符合条件的未拍任务':'没有符合条件的任务'));cards.append(empty)}
 work.append(cards);
 const flat=r.stages.flatMap(st=>st.modules.map(mo=>({s:st,m:mo}))),idx=flat.findIndex(x=>x.m.id===m.id),prev=flat[idx-1],next=flat[idx+1],nav=el('nav','scene-bottom field-dock');
 nav.append(a(prev?'‹ '+prev.m.title:'‹ 返回目录',prev?link(r,prev.s,prev.m):link(r),'field-prev'),a(next?next.m.title+' ›':'完成 · 返回目录',next?link(r,next.s,next.m):link(r),'field-next-scene'));work.append(nav)
}

function showLoadError(e){let v=document.getElementById('load-warning');if(!v){v=el('p','warning');v.id='load-warning';document.querySelector('.site-top').after(v)}v.textContent='手册刷新失败，仍显示上次已加载内容：'+e.message}let initialPhotoOptimization=true;async function load(){try{let v=new URLSearchParams(location.search).get('draft')==='1'?await Guide.readDraft():null;if(v&&initialPhotoOptimization){initialPhotoOptimization=false;try{const result=await Guide.optimizeLocalDraft(v);v=result.draft;if(result.report?.changed)try{localStorage.setItem('enwan-guide-updated',String(Date.now()))}catch{}}catch{v=await Guide.readDraft()||v}}if(v){data=Guide.validate(v.data);images=v.images||{}}else{data=await Guide.published();images={}}}catch(e){if(!data)throw Error('手册读取失败，未覆盖任何数据：'+e.message);throw e}render()}
try{await load();navigator.serviceWorker?.addEventListener('controllerchange',()=>load().catch(showLoadError));window.addEventListener('hashchange',()=>{if(!preserveFilters){filter='全部';taskFilter='全部'}preserveFilters=false;render();window.scrollTo(0,0)});window.addEventListener('storage',e=>{if(e.key==='enwan-guide-updated')load().catch(showLoadError);else if((e.key?.startsWith('enwan-checklist-')||e.key?.startsWith('enwan-wedding-')||e.key===WEDDINGS_KEY||e.key===ACTIVE_KEY)&&!dialog.open){const y=scrollY;render();window.scrollTo(0,y)}});window.addEventListener('pageshow',e=>{if(e.persisted)load().catch(showLoadError)})}catch(e){app.replaceChildren(el('p','warning',e.message))}})();
