'use strict';
(async()=>{const {el}=Guide,app=document.getElementById('app'),dialog=document.getElementById('lightbox');let data,images={},draft=false,filter='全部';const num=i=>String(i+1).padStart(2,'0'),link=(...p)=>'#'+p.filter(Boolean).map(x=>encodeURIComponent(x.id)).join('/');function a(t,h,c=''){const v=el('a',c,t);v.href=h;return v}function title(tag,t,sub){const v=el('section','page-title');v.append(el('p','eyebrow',tag),el('h1','',t));if(sub)v.append(el('p','muted',sub));return v}function missingImageInfo(m){const shots=m?.shots||[],total=shots.length,missing=shots.filter(x=>!Guide.photoPaths(x).length).length,source=scenePhotoSource(m),photos=new Set([...shots.flatMap(Guide.photoPaths),...(source?.shots||[]).flatMap(Guide.photoPaths)]).size;return {total,missing,photos,label:photos?'':'无参考图'}}
function photoSummary(info){return el('small','photo-summary',info.photos+' 张参考图')}
function missingImageMark(node,label){if(!label)return;node.style.color='#b42318';node.style.fontWeight='600';node.title=label;node.dataset.missingImages='true'}
function missingImageTag(label){const tag=el('span','',label);tag.style.cssText='color:#b42318;font-size:11px;font-weight:600;white-space:nowrap;background:#fff1f0;border-radius:4px;padding:2px 5px;';return tag}

function scenePhotoSource(m){return Guide.referencePhotoScene?.(data,m)}

// Continuous takes use one concise instruction; per-frame details remain in the lightbox.
const pairGuidance={
 'shot-020':['中景 · 侧面 · 人物居中 · 固定','“双手举起西服，向上甩开，顺势把西服甩过头顶，动作连贯。”'],
 'shot-022':['中景至近景 · 侧前方转侧面 · 衣摆遮挡 · 跟随推进','“把西服甩起来，顺势穿上，让衣摆自然掠过镜头。”'],
 'shot-032':['特写 · 侧面至侧逆光 · 手与衣料 · 固定','沿衣料缓慢熨烫，保留蒸汽升起并穿过光线的过程。'],
 'shot-036':['特写 · 斜俯 · 手与系带居中 · 固定','“慢慢拉开系带，露出手部动作，再把系带系好。”'],
 'shot-116':['特写 · 斜侧 · 标志居中、轮辐放射 · 固定','车辆停稳后对准轮毂中心，两张近似构图作为起落幅参考。'],
 'shot-298':['近景 · 正面 · 福字居中至门侧 · 固定','先对准福字门饰，保持机位，记录门开启及迎接者露出。'],
 'shot-310':['近景至中景 · 正面 · 标牌居中、前景层次 · 缓慢拉远','用实际婚礼迎宾牌，从文字细节拉远至完整牌面和周边场布。'],
 'shot-320':['全景 · 侧面 · 新人由两端汇聚中央、宾客纵深 · 固定','保持两人在同一画面，记录相向走近、自然拥抱及现场反应。'],
 'shot-327':['中景至大全景 · 正面 · 新人居中、亲友分层 · 缓慢拉远','“大家看镜头，一起挥挥手！”先拍中央表情，再拉出完整队形，留足两侧空间、确保每排人物面部可见。']
};
function shotGallery(shot,paths=Guide.photoPaths(shot)){
 const clean=Guide.cleanFieldText,notes=Guide.photoNotes(shot).map(clean),section=el('div','review-groups');
 const groups=Review.groups(data,shot,paths);
 for(const [index,g] of groups.entries()){
  const paired=g.frames.length>1;
  const group=el('section','review-group '+(paired?'continuous-group':'single-group')+' '+(index%2?'tone-b':'tone-a'));group.dataset.reviewGroup=g.id;
  const groupTitle=clean(g.title||shot.title);if(groupTitle&&groupTitle!==shot.title)group.append(el('h4','review-title',groupTitle));
  const gallery=el('div','shot-gallery'+(paired?' multi':''));
  const groupPaths=g.frames.map(f=>f.path),groupNotes=g.frames.map(f=>[f.label,f.technique,f.direction,notes[f.index]].map(clean).filter(Boolean).join('\n'));
  g.frames.forEach((f,i)=>{
   const button=el('button','photo-button');button.append(picture(f.path,'shot-photo',g.title+' · '+num(i)));
   if(f.label)button.append(el('span','review-frame-label',f.label));
   button.onclick=()=>openPhoto(groupPaths,i,groupNotes);
   const figure=el('figure','shot-figure');figure.dataset.reviewPath=f.path;figure.append(button);gallery.append(figure);
  });
  group.append(gallery);
  const guidance=el('div','review-frame-guidance unified-guidance');
  const groupCustom=data?.reviewOverrides?.[g.id]||{};
  const values={};
  for(const [i,key] of ['technique','direction'].entries()){
   const frameValues=g.frames.map(f=>clean(f[key])),same=frameValues.every(v=>v===frameValues[0]);
   const base=clean(paired?(Object.prototype.hasOwnProperty.call(groupCustom,key)?g[key]:same?frameValues[0]:(pairGuidance[g.id]?.[i]||g[key])):frameValues[0]);
   const custom=paired?g.frames.filter(f=>Object.prototype.hasOwnProperty.call(data?.reviewFrameOverrides?.[f.path]||{},key)).map(f=>clean(f[key])):[];
   values[key]=[...new Set([base,...custom].filter(Boolean))].join('；');
  }
  if(values.technique)guidance.append(el('p','review-frame-technique',values.technique));
  if(values.direction)guidance.append(el('p','review-frame-direction',values.direction));
  const extra=[...new Set(g.frames.map(f=>notes[f.index]).filter(Boolean))];if(extra.length)guidance.append(el('p','image-note',extra.join('；')));
  if(guidance.children.length)group.append(guidance);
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
 app.append(title('','婚礼拍摄',''));
 const grid=el('div','home-grid');
 for(const r of frontRoutes()){
  const card=el('section','role-card'),entry=a('',link(r),'field-entry '+r.id),body=el('div','entry-copy');
  body.append(el('h2','',r.id==='groom'?'男方摄影师':'女方摄影师'));
  entry.append(body,el('span','entry-arrow','→'));card.append(entry);grid.append(card)
 }
 app.append(grid);
 const settings=el('details','field-settings');settings.append(el('summary','','婚礼设置'),weddingPicker());app.append(settings);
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
function sourceInfo(r,m){const section=el('div','source-specs'),seen=new Set();for(const src of (Guide.sourcesFor(m,r.id).length?Guide.sourcesFor(m,r.id):(m.sources||[]))){const box=el('div','source-spec');for(const [key,cls] of [['spec','scene-spec'],['tip','scene-tip']]){const t=Guide.cleanFieldText(src[key]);if(t&&!seen.has(t)){seen.add(t);box.append(el('p',cls,t))}}if(box.children.length)section.append(box)}return section}
function resumeKey(r){return 'enwan-field-resume-v30:'+progressKey(r.id)}
function rememberScene(r,s,m){try{localStorage.setItem(resumeKey(r),JSON.stringify([s.id,m.id]))}catch{}}
function resumeLink(r){try{const last=JSON.parse(localStorage.getItem(resumeKey(r))||'null');const s=r.stages.find(x=>x.id===last?.[0]),m=s?.modules.find(x=>x.id===last?.[1]);return m?a('继续 · '+m.title,link(r,s,m),'resume-link'):null}catch{return null}}
function sceneInfo(r,m){const v=sourceInfo(r,m);const note=Guide.cleanFieldText(m.note);if(note)v.prepend(el('p','scene-tip',note));if(!v.textContent.trim())return null;const details=el('details','field-requirements');details.append(el('summary','','本环节拍摄要求'),v);return details}
function sceneOptions(r,s,m){const select=el('select','field-scene-select');select.setAttribute('aria-label','切换拍摄环节');for(const st of r.stages){const group=el('optgroup');group.label=st.title;for(const mo of st.modules){const option=el('option','',mo.title+' · '+scope(r,[mo]).missing+' 必拍未拍');option.value=link(r,st,mo);group.append(option)}select.append(group)}select.value=link(r,s,m);select.onchange=()=>{location.hash=select.value};return select}
function fieldFilter(r,m){const bar=el('div','field-filters');const choices=[['全部','全部','全部'],['未拍必拍','必拍','未拍'],['未拍','全部','未拍'],['已拍','全部','已拍']];for(const [label,f,t] of choices){const b=el('button',filter===f&&taskFilter===t?'active':'',label);b.type='button';b.setAttribute('aria-pressed',String(filter===f&&taskFilter===t));b.onclick=()=>{filter=f;taskFilter=t;render();window.scrollTo(0,0)};bar.append(b)}return bar}
function fieldSceneStatus(r,m){const p=scope(r,[m]);return p.count+'/'+p.total+' 已拍 · 必拍剩 '+p.missing}
const LAST_ROLE='enwan-field-last-role-v31';
let initialRender=true,renderedRole='',stopStreamTracking=()=>{};
function sceneHeading(s,m){const head=el('h3','stream-scene-heading',m.title);head.dataset.sceneId=m.id;return head}
function scrollTask(node,behavior='instant'){if(!node)return;const move=()=>{const toolbar=document.querySelector('.stream-toolbar'),offset=toolbar?toolbar.getBoundingClientRect().height+8:105;const top=Math.max(0,window.scrollY+node.getBoundingClientRect().top-offset);window.scrollTo({top,behavior:'instant'})};if(behavior==='instant')move();else requestAnimationFrame(()=>requestAnimationFrame(move))}
function render(){
 const oldY=scrollY;stopStreamTracking();app.replaceChildren();document.body.classList.remove('field-scene-mode','field-route-mode','stream-mode');
 let parts;try{parts=location.hash.slice(1).split('/').map(decodeURIComponent)}catch{parts=[]}
 const routes=frontRoutes();
 if(initialRender&&!location.hash&&!new URLSearchParams(location.search).has('draft')){try{const last=localStorage.getItem(LAST_ROLE);if(routes.some(x=>x.id===last)){history.replaceState(null,'',link({id:last}));parts=[last]}}catch{}}
 const r=routes.find(x=>x.id===parts[0]);if(!r){renderedRole='';initialRender=false;home();return}
 try{localStorage.setItem(LAST_ROLE,r.id)}catch{}
 document.body.classList.add('stream-mode');
 const isNew=initialRender||renderedRole!==r.id;initialRender=false;renderedRole=r.id;
 const work=el('div','stream-content'),toolbar=el('div','stream-toolbar'),row=el('div','stream-topline'),roleSwitch=a(r.id==='groom'?'男方摄影师':'女方摄影师','#home','stream-role'),progressLabel=el('strong','stream-progress');
 function updateProgress(){const p=progress(r);progressLabel.textContent=p.count+'/'+p.tasks+' · 必拍剩 '+p.requiredRemaining}
 updateProgress();row.append(roleSwitch,progressLabel);
 let selectedScene=null;
 const menus=el('div','stream-menus'),stageSelect=el('select','stream-stage-select'),sceneSelect=el('select','stream-scene-select');
 stageSelect.setAttribute('aria-label','一级菜单：拍摄阶段');sceneSelect.setAttribute('aria-label','二级菜单：拍摄环节');
 for(const s of r.stages){const option=el('option','',s.title);option.value=s.id;stageSelect.append(option)}
 function syncMenus(s,m){
  if(!s)return;
  if(stageSelect.value!==s.id||sceneSelect.dataset.stage!==s.id){stageSelect.value=s.id;sceneSelect.replaceChildren();sceneSelect.dataset.stage=s.id;for(const mo of s.modules){const option=el('option','',mo.title);option.value=mo.id;sceneSelect.append(option)}}
  if(m)sceneSelect.value=m.id;
 }
 syncMenus(r.stages[0],r.stages[0]?.modules[0]);
 menus.append(stageSelect,sceneSelect);toolbar.append(row,menus);work.append(toolbar);
 const entries=[],sceneNodes=new Map(),stageNodes=new Map(),sceneOrder=[],stageList=el('div','stream-list');
 for(const s of r.stages){
  const section=el('section','stream-stage'),stageHead=el('h2','stream-stage-heading',s.title);stageNodes.set(s.id,stageHead);section.append(stageHead);
  for(const m of s.modules){
   const scene=el('section','stream-scene'),heading=sceneHeading(s,m);sceneNodes.set(m.id,heading);sceneOrder.push({s,m,heading});scene.append(heading);
   const req=sceneInfo(r,m);if(req)scene.append(req);
   const source=scenePhotoSource(m);if(source)scene.append(sharedPhotoSection(source));
   const cards=el('div','shot-list');
   for(const x of Guide.fieldCards(m,r.id)){
    const card=el('article','shot-card stream-card'+(x.pending?' pending-card':''));card.dataset.shotId=x.id;
    const paths=Guide.photoPaths(x);if(paths.length===1)card.classList.add('single-task-card',cards.children.length%2?'tone-b':'tone-a');const head=el('div','stream-task-head'),title=el('div','stream-task-title'),priority=el('span','priority '+(x.priority==='必拍'?'required':''),x.priority);
    title.append(priority,el('h2','',x.title));head.append(title);
    const content=el('div','stream-task-content');const camera=Guide.cleanFieldText(x.camera),note=Guide.cleanFieldText(x.note);if(camera)content.append(el('p','camera',camera));if(note)content.append(el('p','shot-note',note));if(paths.length)content.append(shotGallery(x,paths));else content.append(el('p','stream-no-photo','无参考图'));
    const entry={x,card,done:false,expanded:false,head,content};entries.push(entry);
    if(!x.pending){
     const action=el('button','stream-done');action.type='button';action.setAttribute('aria-label','完成 '+x.title);action.textContent='拍完 →';
     const input=el('input','task-check stream-check');input.type='checkbox';input.checked=taskDone(getDone(r.id),x);input.tabIndex=-1;input.setAttribute('aria-label',x.title);
     const undo=el('button','stream-undo','撤销');undo.type='button';
     const toggle=el('button','stream-view','查看');toggle.type='button';toggle.setAttribute('aria-expanded','false');
     const state=()=>{card.classList.toggle('is-done',entry.done);card.classList.toggle('stream-expanded',entry.expanded);input.checked=entry.done;action.hidden=entry.done;undo.hidden=!entry.done;toggle.hidden=!entry.done;toggle.textContent=entry.expanded?'收起':'查看';toggle.setAttribute('aria-expanded',String(entry.expanded));content.hidden=entry.done&&!entry.expanded;title.classList.toggle('stream-completed',entry.done)};
     entry.done=input.checked;entry.expanded=entry.done&&new URLSearchParams(location.search).get('draft')==='1';entry.update=state;state();
     function mark(on){if(!setDone(r.id,x,on)){input.checked=entry.done;return}entry.done=on;entry.expanded=false;state();updateProgress();if(on){selectedScene=null;const index=entries.indexOf(entry);const following=entries.slice(index+1).find(e=>!e.x.pending&&!e.done);if(following){scrollTask(following.card,'smooth')}else{const previous=entries.find(e=>!e.x.pending&&!e.done);scrollTask(previous?.card||completion,'smooth')}}}
     action.onclick=()=>mark(true);input.onchange=()=>mark(input.checked);undo.onclick=()=>mark(false);toggle.onclick=()=>{entry.expanded=!entry.expanded;state()};
     head.append(input,toggle,undo);content.append(action);
    }
    card.append(head,content);cards.append(card)
   }
   scene.append(cards);section.append(scene)
  }
  stageList.append(section)
 }
 const completion=el('p','stream-completion');completion.textContent='拍摄清单结束';work.append(stageList,completion);app.append(work);
 stageSelect.onchange=()=>{const s=r.stages.find(st=>st.id===stageSelect.value);if(!s)return;const m=s.modules[0];selectedScene={s,m};syncMenus(s,m);scrollTask(sceneNodes.get(m?.id)||stageNodes.get(s.id),'instant');syncMenus(s,m)};
 sceneSelect.onchange=()=>{const id=sceneSelect.value,item=sceneOrder.find(x=>x.m.id===id);if(item){selectedScene=item;scrollTask(item.heading,'instant');syncMenus(item.s,item.m)}};
 let frame=0;function track(){frame=0;if(selectedScene){syncMenus(selectedScene.s,selectedScene.m);return}const top=Math.max(toolbar.getBoundingClientRect().bottom+24,120);let active=sceneOrder[0];for(const item of sceneOrder){if(item.heading.getBoundingClientRect().top>top)break;active=item}if(active)syncMenus(active.s,active.m)}
 function scheduleTrack(){if(!frame)frame=requestAnimationFrame(track)}function releaseSelection(e){if(e.target?.closest?.('.stream-menus'))return;if(e.type==='keydown'&&!['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key))return;selectedScene=null;scheduleTrack()}window.addEventListener('scroll',scheduleTrack,{passive:true});window.addEventListener('resize',scheduleTrack);for(const type of ['wheel','touchmove','pointerdown','keydown'])window.addEventListener(type,releaseSelection,{passive:true});stopStreamTracking=()=>{window.removeEventListener('scroll',scheduleTrack);window.removeEventListener('resize',scheduleTrack);for(const type of ['wheel','touchmove','pointerdown','keydown'])window.removeEventListener(type,releaseSelection);if(frame)cancelAnimationFrame(frame)};scheduleTrack();
 const requested=parts[2],targetScene=requested&&sceneNodes.get(requested),targetStage=parts[1]&&stageNodes.get(parts[1]);
 if(targetScene||targetStage)scrollTask(targetScene||targetStage);
 else if(isNew){const first=entries.find(e=>!e.x.pending&&!e.done);if(first&&entries[0]!==first)scrollTask(first.card);else window.scrollTo(0,0)}
 else window.scrollTo(0,oldY)
}

function showLoadError(e){let v=document.getElementById('load-warning');if(!v){v=el('p','warning');v.id='load-warning';document.querySelector('.site-top').after(v)}v.textContent='手册刷新失败，仍显示上次已加载内容：'+e.message}let initialPhotoOptimization=true;async function load(){try{let v=new URLSearchParams(location.search).get('draft')==='1'?await Guide.readDraft():null;if(v&&initialPhotoOptimization){initialPhotoOptimization=false;try{const result=await Guide.optimizeLocalDraft(v);v=result.draft;if(result.report?.changed)try{localStorage.setItem('enwan-guide-updated',String(Date.now()))}catch{}}catch{v=await Guide.readDraft()||v}}if(v){data=Guide.validate(v.data);images=v.images||{}}else{data=await Guide.published();images={}}}catch(e){if(!data)throw Error('手册读取失败，未覆盖任何数据：'+e.message);throw e}render()}
try{await load();navigator.serviceWorker?.addEventListener('controllerchange',()=>load().catch(showLoadError));window.addEventListener('hashchange',()=>{render()});window.addEventListener('storage',e=>{if(e.key==='enwan-guide-updated')load().catch(showLoadError);else if((e.key?.startsWith('enwan-checklist-')||e.key?.startsWith('enwan-wedding-')||e.key===WEDDINGS_KEY||e.key===ACTIVE_KEY)&&!dialog.open){const y=scrollY;render();window.scrollTo(0,y)}});window.addEventListener('pageshow',e=>{if(e.persisted)load().catch(showLoadError)})}catch(e){app.replaceChildren(el('p','warning',e.message))}})();
