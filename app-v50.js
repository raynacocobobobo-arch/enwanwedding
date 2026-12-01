'use strict';
(async()=>{const {el}=Guide,app=document.getElementById('app');let data,images={},draft=false,filter='全部';const num=i=>String(i+1).padStart(2,'0'),link=(...p)=>'#'+p.filter(Boolean).map(x=>encodeURIComponent(x.id)).join('/');function a(t,h,c=''){const v=el('a',c,t);v.href=h;return v}function title(tag,t,sub){const v=el('section','page-title');v.append(el('p','eyebrow',tag),el('h1','',t));if(sub)v.append(el('p','muted',sub));return v}function missingImageInfo(m){const shots=m?.shots||[],total=shots.length,missing=shots.filter(x=>!Guide.photoPaths(x).length).length,source=scenePhotoSource(m),photos=new Set([...shots.flatMap(Guide.photoPaths),...(source?.shots||[]).flatMap(Guide.photoPaths)]).size;return {total,missing,photos,label:photos?'':'无参考图'}}
function photoSummary(info){return el('small','photo-summary',info.photos+' 张参考图')}
function missingImageMark(node,label){if(!label)return;node.style.color='#b42318';node.style.fontWeight='600';node.title=label;node.dataset.missingImages='true'}
function missingImageTag(label){const tag=el('span','',label);tag.style.cssText='color:#b42318;font-size:11px;font-weight:600;white-space:nowrap;background:#fff1f0;border-radius:4px;padding:2px 5px;';return tag}

function scenePhotoSource(m){return Guide.referencePhotoScene?.(data,m)}

// Continuous takes use one concise instruction; per-frame details remain in the lightbox.
// Individual reference groups act as reversible shooting checks; a multi-group task is complete only when every group is folded.
const foldedTasks=new Set(),foldedGroups=new Set();
function foldKey(shot,group=''){return (localStorage.getItem(ACTIVE_KEY)||DEFAULT_WEDDING)+':'+(renderedRole||'')+':'+shot.id+':'+group}
function setFold(set,key,on){if(on)set.add(key);else set.delete(key)}
function clearTaskFolds(shot){const prefix=foldKey(shot);foldedTasks.delete(prefix);for(const key of foldedGroups)if(key.startsWith(prefix))foldedGroups.delete(key)}
function speechBlock(value,label='现场话术'){const block=el('div','field-speech');if(value)block.append(el('span','field-speech-label',label),el('p','field-speech-copy','“'+value.replace(/^[“"]|[”"]$/g,'')+'”'));return block}
function shotGallery(shot,paths=Guide.photoPaths(shot),foldable=false,onGroupChange=()=>{}){
 const clean=Guide.cleanFieldText,notes=Guide.photoNotes(shot).map(clean),section=el('div','review-groups');
 const groups=Review.groups(data,shot,paths),controls=[];
 const initiallyDone=foldable&&viewFilter!=='done'&&taskDone(getDone(renderedRole),shot)&&new URLSearchParams(location.search).get('draft')!=='1';
 for(const [index,g] of groups.entries()){
  const paired=g.frames.length>1;
  const group=el('section','review-group '+(paired?'continuous-group':'single-group')+' '+(index%2?'tone-b':'tone-a'));group.dataset.reviewGroup=g.id;
  const values=Review.fieldGuidance(data,shot,g);const groupTitle=clean(values.title||shot.title)||shot.title;
  const independent=foldable;
  const normalizeText=v=>String(v||'').normalize('NFKC').replace(/[\s·，。；：、！？“”"'‘’.,;:!?()（）/／]/g,'');
  const technique=clean(values.technique);
  const direction=clean(values.direction);
  const repeatedTitle=Review.sameTitle(groupTitle,shot.title);
  const techniqueAsHeading=independent&&repeatedTitle&&!!technique;
  const displayTitle=techniqueAsHeading?technique:independent&&repeatedTitle?'参考 '+String(index+1):groupTitle;
  let groupHeading=null,indicator=null;
  if(independent||groupTitle!==shot.title){groupHeading=el('h4','review-title');groupHeading.append(el('span','review-title-copy',displayTitle));if(techniqueAsHeading)groupHeading.classList.add('review-technique-heading');if(independent){indicator=el('span','fold-indicator','⌃');indicator.setAttribute('aria-hidden','true');groupHeading.append(indicator)}group.append(groupHeading)}
  const gallery=el('div','shot-gallery'+(paired?' multi':''));
  
  g.frames.forEach((f,i)=>{
   const button=el('div','photo-button static-reference');const img=picture(f.path,'shot-photo',(values.title||g.title)+' · '+num(i));img.draggable=false;button.append(img);
   if(f.label)button.append(el('span','review-frame-label',f.label));
   const figure=el('figure','shot-figure');figure.dataset.reviewPath=f.path;figure.append(button);gallery.append(figure);
  });
  group.append(gallery);
  const guidance=el('div','review-frame-guidance unified-guidance');
  if(technique&&!techniqueAsHeading)guidance.append(el('p','review-frame-technique',technique));
  if(direction)guidance.append(el('p','review-frame-direction',direction));
  if(values.speech)guidance.append(speechBlock(values.speech,Review.cueLabel(values.timing)));
  const covered=[technique,direction,values.originalDirection,values.speech].map(normalizeText);
  const extra=[...new Set(g.frames.map(f=>notes[f.index]).filter(Boolean))].filter(n=>!covered.some(v=>v.includes(normalizeText(n))));
  if(extra.length)guidance.append(el('p','image-note',extra.join('；')));
  if(guidance.children.length)group.append(guidance);
  if(independent){
   const key=foldKey(shot,g.id);
   function apply(on,save=true){if(save)setFold(foldedGroups,key,on);group.classList.toggle('is-folded',on);gallery.hidden=on;guidance.hidden=on;indicator.textContent=on?'✓':'⌃';group.setAttribute('aria-expanded',String(!on));group.setAttribute('aria-label',displayTitle+(on?'，已收起，点击重新打开':'，点击收起'))}
   function change(){apply(!group.classList.contains('is-folded'));for(const c of controls)setFold(foldedGroups,c.key,c.node.classList.contains('is-folded'));onGroupChange(controls.length>0&&controls.every(c=>c.node.classList.contains('is-folded')))}
   group.setAttribute('role','button');group.tabIndex=0;
   group.addEventListener('click',e=>{e.stopPropagation();if(window.getSelection()?.toString())return;change()});
   group.addEventListener('keydown',e=>{if(e.target===group&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();change()}});
   controls.push({key,node:group,apply,change});apply(viewFilter!=='done'&&(initiallyDone||foldedGroups.has(key)),false)
  }
  section.append(group);
 }
 section.foldControls=controls;section.setAllFolded=on=>controls.forEach(c=>c.apply(on,false));section.toggleOnly=()=>{if(controls.length===1)controls[0].change()};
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
function routeRow(r,s,i,active=false){const v=a('',link(r,s),'route-row'+(active?' current':'')),body=el('div','route-row-copy');body.append(el('strong','',s.title),scopeSummary(r,s.modules));v.append(el('span','route-no',num(i)),body,el('span','arrow','↗'));return v}
function frontRoutes(){return FieldLayout.frontRoutes(data)}
const studioMode=new URLSearchParams(location.search).get('studio')==='1';if(studioMode){document.body.classList.add('studio-preview');const adminLink=document.querySelector('.reader-top-actions .quiet');if(adminLink)adminLink.hidden=true;}
function editControl(label,payload){const b=el('button','studio-edit-link',label);b.type='button';b.onclick=e=>{e.preventDefault();e.stopPropagation();if(!endInline())return;if(parent!==window)parent.postMessage({type:'enwan-field-edit',...payload},location.origin)};return b}

let inlineEdit=null,pendingSave=null,editSeq=0,lastStudioHash='#home';
function editButton(label,fn,cls=''){const b=el('button','inline-edit-button '+cls,label);b.type='button';b.onclick=e=>{e.stopPropagation();fn(e)};return b}
function editField(label,value,area=false){const box=el('label','inline-edit-field'),input=el(area?'textarea':'input');input.value=value||'';if(area)input.rows=1;box.append(el('span','',label),input);return {box,input}}
function endInline(force=false){if(!inlineEdit)return true;if(pendingSave)return false;if(!force&&inlineEdit.dirty&&!confirm('放弃当前未保存的修改？'))return false;const v=inlineEdit;inlineEdit=null;v.form.remove();if(v.target)v.target.hidden=false;v.container.classList.remove('inline-editing');v.container.querySelector('.stream-task-head')?.removeAttribute('hidden');return true}
function startInline(container,target,form){if(!endInline())return false;inlineEdit={container,target,form,dirty:false};if(target)target.hidden=true;container.classList.add('inline-editing');container.append(form);form.addEventListener('input',()=>{if(inlineEdit)inlineEdit.dirty=true});form.addEventListener('change',()=>{if(inlineEdit)inlineEdit.dirty=true});return true}
function editFooter(form,payload,read){const footer=el('div','inline-edit-footer'),notice=el('span','inline-edit-status'),save=editButton('保存修改',()=>{try{if(pendingSave)return;const values=read();const seq=++editSeq;pendingSave={seq,save,notice};save.disabled=true;notice.textContent='正在保存…';parent.postMessage({type:'enwan-inline-save',seq,...payload,...values},location.origin)}catch(e){notice.textContent=e.message}},'primary');footer.append(notice,editButton('取消',()=>endInline()),save);form.append(footer)}
window.addEventListener('message',e=>{if(!studioMode||e.origin!==location.origin||e.source!==parent)return;const v=e.data;if(v?.type==='enwan-inline-result'&&pendingSave?.seq===v.seq){const req=pendingSave;pendingSave=null;if(!v.ok){req.notice.textContent=v.error||'保存失败';req.save.disabled=false;return}const y=app.scrollTop;endInline(true);load(y).catch(showLoadError)}else if(v?.type==='enwan-focus-current'){const node=app.querySelector('.studio-module-tools');if(node){const t=document.querySelector('.stream-toolbar');app.scrollTop+=node.getBoundingClientRect().top-(t?.getBoundingClientRect().bottom||0)-8;node.querySelector('button')?.focus({preventScroll:true})}}});

function editTask(card,content,x,m,r,phase){
 if(inlineEdit?.container===card){endInline();return}
 const form=el('div','inline-edit-form'),head=el('div','inline-edit-heading');
 head.append(el('strong','','任务编辑'),editButton('更多操作',()=>{if(endInline())parent.postMessage({type:'enwan-field-edit',kind:'shot',role:r.id,phase:phase.id,module:m.id,shot:x.id},location.origin)}));form.append(head);
 const name=editField('任务名称',x.title),pr=el('label','inline-edit-field'),priority=el('select');for(const k of ['必拍','选拍']){const o=el('option','',k);o.value=k;priority.append(o)}priority.value=x.priority;pr.append(el('span','','优先级'),priority);const basic=el('div','inline-edit-basics');basic.append(name.box,pr);form.append(basic);
 const paths=Guide.photoPaths(x),notes=Guide.photoNotes(x),groups=Review.groups(data,x,paths),fields=[],items=[];
 const byIndex=new Map();for(const g of groups)for(const f of g.frames)byIndex.set(f.index,g.id);
 for(let i=0;i<paths.length;i++)items.push({path:paths[i],index:i,note:notes[i]||'',file:null,groupId:byIndex.get(i)||null});
 function mark(){if(inlineEdit)inlineEdit.dirty=true}
 function valid(f){return ['image/jpeg','image/png','image/webp'].includes(f.type)&&f.size<=10*1024*1024}
 function photoEditor(groupId){
  const box=el('div','inline-group-images'),list=el('div','inline-edit-photos'),add=el('input');add.type='file';add.accept='image/jpeg,image/png,image/webp';add.multiple=true;add.hidden=true;
  function draw(){list.replaceChildren();const visible=items.filter(p=>p.groupId===groupId);
   visible.forEach((p,i)=>{const row=el('div','inline-edit-photo'),img=el('img');img.alt=visible.length>1?(i===0?'起幅':i===visible.length-1?'落幅':'中间幅'):'参考图';if(p.file){const url=URL.createObjectURL(p.file);img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url}else img.src=Guide.url(p.path,images);
   const controls=el('div','inline-photo-controls'),swap=(j)=>{const a=items.indexOf(p),b=items.indexOf(visible[j]);[items[a],items[b]]=[items[b],items[a]];mark();draw()},up=editButton('↑',()=>swap(i-1)),down=editButton('↓',()=>swap(i+1));up.disabled=i===0;down.disabled=i===visible.length-1;
   const replace=el('input');replace.type='file';replace.accept=add.accept;replace.hidden=true;replace.onchange=()=>{const f=replace.files[0];if(!f)return;if(!valid(f)){alert('仅支持 JPG、PNG、WebP，单张不超过10MB');return}p.file=f;mark();draw()};
   controls.append(up,down,editButton('更换',()=>replace.click()),editButton('移除',()=>{if(confirm('移除该参考图？保存后可在回收站恢复。')){items.splice(items.indexOf(p),1);mark();draw()}},'danger'),replace);
   row.append(img);if(visible.length>1)row.append(el('small','inline-frame-caption',img.alt));row.append(controls);
   const note=editField('图片备注',p.note,true);note.input.oninput=()=>{p.note=note.input.value;mark()};if(p.note)row.append(note.box);else{const reveal=el('details','inline-optional');reveal.append(el('summary','','＋ 图片备注'),note.box);row.append(reveal)}list.append(row)
   })
  }
  add.onchange=()=>{for(const f of add.files){if(valid(f))items.push({path:'',index:-1,note:'',file:f,groupId});else alert(f.name+'：格式或大小不符合要求')}add.value='';mark();draw()};draw();box.append(list,editButton('＋ 添加参考图',()=>add.click()),add);return box
 }
 function guidance(g,index){
  const id=g?.id||null,v=g?Review.fieldGuidance(data,x,g):{...Review.taskGuidance(data,x),technique:x.camera,direction:x.note};
  const block=el('section','inline-edit-group'),fieldsBox=el('div','inline-group-fields'),inputs={};block.dataset.groupId=id||'no-photo';
  if(groups.length>1)block.append(el('h4','inline-group-number','镜头 '+String(index+1).padStart(2,'0')));else block.append(el('h4','inline-group-number','拍摄指导与参考图'));
  function put(key,label,value,area=true,optional=false){
   const f=editField(label,value,area);inputs[key]={input:f.input,old:value||''};
   if(optional&&!value){const d=el('details','inline-optional');d.append(el('summary','','＋ '+label),f.box);fieldsBox.append(d)}else fieldsBox.append(f.box)
  }
  if(g&&!Review.sameTitle(v.title,x.title))put('title','镜头名称',v.title,false);
  else if(g&&groups.length>1){
   const d=el('details','inline-optional'),f=editField('独立镜头名称','',false);f.input.placeholder='默认沿用任务名称';inputs.title={input:f.input,old:''};d.append(el('summary','','＋ 独立镜头名称'),f.box);fieldsBox.append(d)
  }
  put('technique','景别 / 机位 / 构图 / 运镜',v.technique,true,true);put('fieldDirection','拍摄说明',v.direction,true,true);put('speech',Review.cueLabel(v.timing),v.speech,true,true);
  const grid=el('div','inline-group-grid');grid.append(photoEditor(id),fieldsBox);block.append(grid);fields.push({id,inputs});form.append(block)
 }
 if(groups.length)groups.forEach(guidance);else guidance(null,0);
 editFooter(form,{kind:'task',module:m.id,shot:x.id},()=>{const title=name.input.value.trim();if(!title)throw Error('请输入任务名称');return {title,priority:priority.value,expectedPaths:paths,groups:fields.map(({id,inputs})=>({id,changes:Object.fromEntries(Object.entries(inputs).filter(([k,v])=>v.input.value!==v.old&&!(k==='title'&&!v.input.value.trim())).map(([k,v])=>[k,v.input.value]))})),photos:items}});
 if(startInline(card,content,form)){card.classList.remove('task-folded');card.classList.add('stream-expanded');card.querySelector('.stream-task-head')?.setAttribute('hidden','');}
}
function editScene(scene,m){if(inlineEdit?.container===scene){endInline();return}const form=el('div','inline-edit-form'),name=editField('环节名称',m.title),note=editField('拍摄要求',m.note,true),sources=[];form.append(el('strong','','编辑本环节'),name.box,note.box);for(const src of m.sources||[]){const box=el('div','inline-edit-group'),spec=editField('拍摄规格',src.spec,true),tip=editField('整体拍摄提示',src.tip,true);box.append(el('strong','',src.title||'拍摄要求'),spec.box,tip.box);sources.push({id:src.id,spec:spec.input,tip:tip.input});form.append(box)}editFooter(form,{kind:'module',module:m.id},()=>({title:name.input.value.trim(),note:note.input.value,sources:sources.map(v=>({id:v.id,spec:v.spec.value,tip:v.tip.value}))}));if(startInline(scene,scene.querySelector('.field-requirements'),form))scene.querySelector('.studio-module-tools')?.after(form)}
function addTask(scene,m){if(!endInline())return;const form=el('div','inline-edit-form'),name=editField('新任务名称','');form.append(el('strong','','新增任务'),name.box);editFooter(form,{kind:'add-task',module:m.id},()=>({title:name.input.value.trim()}));if(startInline(scene,null,form)){scene.querySelector('.studio-module-tools')?.after(form);name.input.focus()}}

function studioNavigate(payload){if(studioMode&&parent!==window)parent.postMessage({type:'enwan-field-navigate',...payload},location.origin)}
function home(){
 lastStudioHash='#home';studioNavigate({kind:'home',hash:'#home'});
 app.append(title('',FieldLayout.homeTitle(data),''));
 if(studioMode){const tools=el('div','studio-home-tools');tools.append(editControl('编辑首页标题',{kind:'home'}));app.append(tools)}
 const grid=el('div','home-grid');
 for(const r of frontRoutes().sort((a,b)=>Number(b.id==='bride')-Number(a.id==='bride'))){
  const card=el('section','role-card'),entry=a('',link(r),'field-entry '+r.id),body=el('div','entry-copy');
  body.append(el('h2','',FieldLayout.roleTitle(r)));if(studioMode){body.append(el('span','studio-enter-label','进入拍摄菜单'));entry.setAttribute('aria-label','进入'+FieldLayout.roleTitle(r)+'拍摄菜单');entry.href=link(r,phasesFor(r)[0]);}
  const art=el('div','role-illustration');art.setAttribute('role','img');art.setAttribute('aria-label',r.id==='groom'?'新郎单人插画':'新娘单人插画');if(r.cover){art.style.backgroundImage='url('+JSON.stringify(Guide.url(r.cover,images))+')';art.style.backgroundSize='contain';art.style.backgroundPosition='center'}const info=el('div','entry-info');info.append(body,el('span','entry-arrow','→'));entry.append(art,info);card.append(entry);if(studioMode){const edits=el('div','studio-entry-actions');edits.append(editControl('编辑入口图片',{kind:'role',role:r.id}));card.append(edits)}grid.append(card)
 }
 app.append(grid);
 const settings=el('section','field-settings');settings.append(el('h2','wedding-settings-title','婚礼设置'),weddingPicker());app.append(settings);
}

let taskFilter='全部';
const WEDDINGS_KEY='enwan-local-weddings-v1',ACTIVE_KEY='enwan-local-wedding-active-v1',DEFAULT_WEDDING='original';
function weddings(){const raw=localStorage.getItem(WEDDINGS_KEY);if(!raw)return [{id:DEFAULT_WEDDING,name:'当前婚礼（原进度）'}];const parsed=JSON.parse(raw);if(!Array.isArray(parsed)||!parsed.some(x=>x.id===DEFAULT_WEDDING))throw Error('本地婚礼列表格式异常');return parsed}
function activeWedding(){const active=localStorage.getItem(ACTIVE_KEY)||DEFAULT_WEDDING;return weddings().find(x=>x.id===active)||weddings()[0]}
function progressKey(role){const w=activeWedding();return w.id===DEFAULT_WEDDING?'enwan-checklist-'+role:'enwan-wedding-'+w.id+'-checklist-'+role}
function weddingDateName(now=new Date()){return now.getFullYear()+' '+String(now.getMonth()+1).padStart(2,'0')+String(now.getDate()).padStart(2,'0')}
function weddingPicker(){
 const box=el('section','wedding-picker'),label=el('label','wedding-label','当前婚礼'),picker=el('select','wedding-select');picker.id='current-wedding-select';label.htmlFor=picker.id;
 try{const all=weddings(),active=activeWedding();for(const w of all){const option=el('option','',w.name);option.value=w.id;picker.append(option)}picker.value=active.id;
 picker.onchange=()=>{try{localStorage.setItem(ACTIVE_KEY,picker.value);render()}catch(e){alert('切换失败：'+e.message)}};
 const create=el('button','wedding-add','＋ 新建婚礼');create.type='button';
 const controls=el('div','wedding-controls');controls.append(picker,create);if(studioMode){const rename=el('button','wedding-add','改名');rename.type='button';rename.onclick=()=>{const w=activeWedding(),name=prompt('修改当前婚礼名称',w.name)?.trim();if(!name)return;const all=weddings();all.find(x=>x.id===w.id).name=name.slice(0,80);localStorage.setItem(WEDDINGS_KEY,JSON.stringify(all));render()};controls.append(rename)}box.append(label,controls);
 const editor=el('form','wedding-create-form');editor.hidden=true;const input=el('input','wedding-name-input');input.type='text';input.maxLength=80;input.required=true;input.setAttribute('aria-label','婚礼名称');input.placeholder='日期及婚礼名称';
 const save=el('button','wedding-create-save','创建');save.type='submit';const cancel=el('button','wedding-create-cancel','取消');cancel.type='button';editor.append(input,save,cancel);box.append(editor);
 create.onclick=()=>{editor.hidden=false;input.value=weddingDateName();input.focus();input.setSelectionRange(input.value.length,input.value.length)};
 cancel.onclick=()=>{editor.hidden=true;create.focus()};
 editor.onsubmit=e=>{e.preventDefault();const name=input.value.trim();if(!name)return;try{const all=weddings(),w={id:crypto.randomUUID(),name:name.slice(0,80)};all.push(w);localStorage.setItem(WEDDINGS_KEY,JSON.stringify(all));localStorage.setItem(ACTIVE_KEY,w.id);render()}catch(e){alert('创建失败：'+e.message)}};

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

// Four independent stage pages, with progress built into each page.
// Keep canonical stage/module hashes and the V42 progress storage keys.
const {phasesFor,phaseOf,phaseEntries,tabGroup,groupTabs}=FieldLayout;
const ICONS={camera:'<rect x="3" y="6" width="18" height="15" rx="3"/><path d="M8 6l2-3h4l2 3"/><circle cx="12" cy="13" r="4"/>',heart:'<path d="M20.8 8.5c0 4.1-8.8 10.2-8.8 10.2S3.2 12.6 3.2 8.5a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z"/>',car:'<path d="m4 11 2-6h12l2 6M3 11h18v7H3zM6 18v3M18 18v3M6 14h2m8 0h2"/>',rings:'<circle cx="9" cy="14" r="6"/><circle cx="15" cy="10" r="6"/>'};
Object.assign(ICONS,{robe:'<path d="m9 3-5 3-2 6 4 2 2-5-1 12h10l-1-12 2 5 4-2-2-6-5-3-3 7z"/><path d="m9 13 6 2"/>',dress:'<path d="m9 3-5 4 3 4 2-2v4l-3 8h12l-3-8V9l2 2 3-4-5-4-3 4z"/><path d="M9 13h6"/>',people:'<circle cx="8" cy="7" r="3"/><circle cx="16" cy="7" r="3"/><path d="M2 21v-3a6 6 0 0 1 12 0v3M14 12a6 6 0 0 1 8 6v3"/>',family:'<circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="12" cy="13" r="2.5"/><path d="M1 19v-3a5 5 0 0 1 8-4M23 19v-3a5 5 0 0 0-8-4M7 22v-2a5 5 0 0 1 10 0v2"/>'});
function phaseIcon(key){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','23');svg.setAttribute('height','23');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.7');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('stroke-linecap','round');svg.setAttribute('aria-hidden','true');svg.innerHTML=ICONS[key];return svg}
function phaseHash(r,id){return link(r,{id})}
function phaseScope(r,list){return scope(r,list.map(x=>x.m))}
function moduleFinished(r,m){const p=scope(r,[m]);return p.total>0&&(p.required?p.missing===0:p.count===p.total)}
// Compact navigation groups: related original modules share a visible tab, but retain their identities.
function tabTasks(r,t){return t.items.flatMap(({m})=>Guide.fieldTasks(m,r.id))}
function tabFinished(r,t){const all=tabTasks(r,t),must=all.filter(x=>x.priority==='必拍'),targets=must.length?must:all,done=getDone(r.id);return targets.length>0&&targets.every(x=>taskDone(done,x))}
function statusMatches(mode,done,x){return mode==='all'||(!x.pending&&(mode==='done'?taskDone(done,x):!taskDone(done,x)))}
function statusCounts(tasks,done){const eligible=tasks.filter(x=>!x.pending),completed=eligible.filter(x=>taskDone(done,x)).length;return {all:eligible.length,pending:eligible.length-completed,done:completed}}
function statusTabs(tabs,mode,done,readTasks){return mode==='all'?tabs:tabs.filter(t=>readTasks(t).some(x=>statusMatches(mode,done,x)))}
let viewFilter='pending',filterContext='',lastBatch=null;const roleFilters=new Map();
function render(restoreScroll=0){
 if(studioMode&&inlineEdit){if(!endInline())return}
 stopStreamTracking();document.getElementById('phase-fixed-nav')?.remove();app.replaceChildren();document.body.classList.remove('field-scene-mode','field-route-mode','stream-mode','phase-mode','role-groom','role-bride');
 let parts;try{parts=location.hash.slice(1).split('/').map(decodeURIComponent)}catch{parts=[]}
 const routes=frontRoutes();
 if(initialRender&&!location.hash&&!new URLSearchParams(location.search).has('draft')){try{const last=localStorage.getItem(LAST_ROLE);if(routes.some(x=>x.id===last)){history.replaceState(null,'',link({id:last}));parts=[last]}}catch{}}
 const r=routes.find(x=>x.id===parts[0]);if(!r){renderedRole='';initialRender=false;home();return}
 const newRole=initialRender||renderedRole!==r.id;
 initialRender=false;renderedRole=r.id;if(!studioMode)try{localStorage.setItem(LAST_ROLE,r.id)}catch{}
 document.body.classList.add('stream-mode','phase-mode','role-'+r.id);
 const requestedStage=r.stages.find(s=>s.id===parts[1]),requestedModule=requestedStage?.modules.find(m=>m.id===parts[2]);
 const phases=phasesFor(r);
 if(r.id==='bride'&&['maids','parents'].includes(parts[1]))parts[1]='relatives';
 let phase=phases.find(p=>p.id===parts[1]);
 // Migrate legacy bride prepare links (including tab ids) without changing task IDs.
 if(!phase&&r.id==='bride'&&parts[1]==='prepare'){
  const oldTab=parts[2]?.startsWith('tab:')?parts[2].slice(4):null;
  const oldItem=r.stages.flatMap(s=>s.modules.map(m=>({s,m}))).find(({s,m})=>oldTab?tabGroup(s,m,r)[0]===oldTab:m.id===parts[2]);
  if(oldItem)phase=phases.find(p=>p.id===phaseOf(r,oldItem.s,oldItem.m));
 }
 if(!phase&&requestedStage)phase=phases.find(p=>p.id===phaseOf(r,requestedStage,requestedModule));
 if(!studioMode&&!phase&&parts.length===1){try{const last=JSON.parse(localStorage.getItem(resumeKey(r))||'null'),s=r.stages.find(s=>s.id===last?.[0]),m=s?.modules.find(m=>m.id===last?.[1]);if(m){phase=phases.find(p=>p.id===phaseOf(r,s,m));parts=[r.id,s.id,m.id]}}catch{}}
 phase=phase||phases[0];
 const list=phaseEntries(r,phase.id),allModules=list.map(x=>x.m);
 let selected=list.find(x=>x.s.id===parts[1]&&x.m.id===parts[2]);
 if(!selected&&parts[2]&&parts[2]!=='all')selected=list.find(x=>x.m.id===parts[2]);
 if(!selected&&parts[2]!=='all'&&requestedStage)selected=list.find(x=>x.s.id===requestedStage.id);
 const ctx=progressKey(r.id);
 if(filterContext!==ctx){viewFilter=studioMode?'all':roleFilters.get(ctx)||'pending';filterContext=ctx}
 const phaseDone=getDone(r.id),phaseTasks=allModules.flatMap(m=>Guide.fieldTasks(m,r.id));
 const tabs=groupTabs(list,r);
 const isVisible=x=>true;
 const available=statusTabs(tabs,viewFilter,phaseDone,t=>tabTasks(r,t));
 const requestedTab=parts[2]?.startsWith('tab:')?parts[2].slice(4):null;
 let active=tabs.find(t=>t.id===requestedTab)||tabs.find(t=>selected&&t.items.some(x=>x.m.id===selected.m.id));
 if(active&&!available.includes(active))active=null;
 active=active||available[0];
 // Direct legacy links still open that original module first; ordinary tabs show the compact group.
 const activeItems=active?active.items.filter(isVisible):[];
 const explicitModule=selected&&activeItems.some(x=>x.m.id===selected.m.id)?selected:null;
 studioNavigate({kind:'route',role:r.id,roleTitle:FieldLayout.roleTitle(r),phase:phase.id,phaseLabel:phase.label,tab:active?.id||'',tabLabel:active?.title||'',modules:activeItems.map(({m})=>({id:m.id,title:m.title})),hash:phaseHash(r,phase.id)+(active?'/tab:'+encodeURIComponent(active.id):'')});
 if(active&&!explicitModule){const hash=phaseHash(r,phase.id)+'/tab:'+encodeURIComponent(active.id);if(location.hash!==hash)history.replaceState(null,'',hash)}lastStudioHash=location.hash;
 if(!studioMode){if(explicitModule)rememberScene(r,explicitModule.s,explicitModule.m);
 else if(activeItems[0])rememberScene(r,activeItems[0].s,activeItems[0].m);}
 const work=el('div','stream-content phase-content'),toolbar=el('div','stream-toolbar phase-toolbar'),row=el('div','stream-topline');
 const roleSwitch=a(FieldLayout.roleTitle(r)+' ↔','#home','stream-role');
 const progressLabel=el('small','stream-progress');
 const statusBar=el('div','phase-status-filter'),statusButtons=new Map();statusBar.setAttribute('role','group');statusBar.setAttribute('aria-label','本阶段拍摄状态筛选');
 for(const [mode,label] of [['all','全部'],['pending','未拍'],['done','已拍']]){const b=el('button','phase-status-option');b.type='button';b.dataset.status=mode;b.setAttribute('aria-pressed',String(viewFilter===mode));b.append(el('span','phase-status-label',label),el('span','phase-status-count'));b.onclick=()=>{if(viewFilter===mode)return;viewFilter=mode;roleFilters.set(ctx,mode);render()};statusBar.append(b);statusButtons.set(mode,b)}
 row.append(roleSwitch,progressLabel);toolbar.append(row);
 const undoBatch=el('button','phase-undo-batch','撤销');undoBatch.type='button';
 undoBatch.onclick=()=>{const record=lastBatch;if(!record||record.key!==progressKey(r.id))return;try{const current=getDone(r.id);for(const id of record.ids)current.delete(id);for(const id of record.prior)current.add(id);localStorage.setItem(record.key,JSON.stringify([...current]));for(const st of r.stages)for(const m of st.modules)for(const task of Guide.fieldTasks(m,r.id))if(record.ids.includes(task.id))clearTaskFolds(task);lastBatch=null;history.replaceState(null,'',record.hash);render(record.scroll||0)}catch(e){alert('撤销失败：'+e.message)}};
 if(lastBatch?.key===progressKey(r.id))row.append(undoBatch);
 const summary=el('section','phase-summary');summary.dataset.phase=phase.id;
 const titleRow=el('div','phase-title-row'),heading=el('strong','phase-title',phase.label),percentage=el('small','phase-percentage');titleRow.append(heading,percentage);if(studioMode)titleRow.append(editControl('编辑阶段',{kind:'phase',role:r.id,phase:phase.id}));summary.append(titleRow);
 const progressTrack=el('div','phase-track'),progressFill=el('div','phase-fill');progressTrack.append(progressFill);summary.append(progressTrack);toolbar.append(summary);if(!studioMode)toolbar.append(statusBar);
 const grid=el('nav','phase-module-grid'),moduleButtons=new Map();grid.setAttribute('aria-label','拍摄环节');
 for(const t of available){
  const b=a('',phaseHash(r,phase.id)+'/tab:'+encodeURIComponent(t.id),'phase-module'+(active?.id===t.id?' active':''));
  b.dataset.tab=t.id;b.dataset.module=t.items[0].m.id;
  if(active?.id===t.id)b.setAttribute('aria-current','page');
  b.append(el('span','phase-module-name',t.title),el('small','phase-module-progress'));
  b.onclick=e=>{e.preventDefault();const hash=b.getAttribute('href');if(location.hash!==hash)location.hash=hash;else render()};
  grid.append(b);moduleButtons.set(t.id,b)
 }
 // A sole module identical to its stage adds no navigation choice.
 if(!(tabs.length===1&&tabs[0].title===phase.label))toolbar.append(grid);
 const activeBar=el('div','phase-active-bar');let batchButton=null;const shotIndex=el('nav','phase-shot-index');shotIndex.setAttribute('aria-label','本环节拍摄对象');
 if(active){
  activeBar.append(shotIndex);
  batchButton=el('button','phase-batch-done');batchButton.type='button';
  batchButton.onclick=()=>{if(studioMode)return;
   const all=tabTasks(r,active),required=all.filter(x=>x.priority==='必拍'),eligible=required.length?required:all,wasComplete=tabFinished(r,active),targets=eligible.filter(x=>wasComplete||!taskDone(getDone(r.id),x));if(!targets.length)return;
   try{const key=progressKey(r.id),done=getDone(r.id),ids=new Set(targets.flatMap(t=>[...(t.memberIds||[t.id]),t.id,...(t.previousShotId?[t.previousShotId]:[])])),prior=[...ids].filter(id=>done.has(id));for(const id of ids)done.delete(id);if(!wasComplete)for(const t of targets)done.add(t.id);localStorage.setItem(key,JSON.stringify([...done]));for(const t of targets)clearTaskFolds(t);
    lastBatch={key,ids:[...ids],prior,hash:location.hash,scroll:app.scrollTop};
    if(viewFilter==='pending'&&!tabTasks(r,active).some(x=>statusMatches('pending',getDone(r.id),x))){const i=tabs.indexOf(active),next=statusTabs([...tabs.slice(i+1),...tabs.slice(0,i)],'pending',getDone(r.id),t=>tabTasks(r,t))[0];history.replaceState(null,'',next?phaseHash(r,phase.id)+'/tab:'+encodeURIComponent(next.id):phaseHash(r,phase.id))}
    render()
   }catch(e){alert('拍摄进度未能保存：'+e.message)}
  };if(!studioMode&&viewFilter!=='done')activeBar.append(batchButton);toolbar.append(activeBar)
 }
 work.append(toolbar);
 const layout=el('div','phase-layout'),sidebar=el('nav','phase-navigation');sidebar.setAttribute('aria-label','拍摄阶段');sidebar.id='phase-fixed-nav';
 const navButtons=new Map();
 for(const p of phases){const b=a('',phaseHash(r,p.id),'phase-tab'+(p.id===phase.id?' active':''));b.dataset.phase=p.id;if(p.id===phase.id)b.setAttribute('aria-current','page');b.append(phaseIcon(p.icon),el('span','phase-tab-label',p.label),el('small','phase-tab-count'));sidebar.append(b);navButtons.set(p.id,b)}
 const main=el('div','phase-main');layout.append(main);work.append(layout);
 if(!active)main.append(el('p','phase-empty',viewFilter==='done'?'本阶段暂无已拍任务。':viewFilter==='pending'?'本阶段所有拍摄任务已完成。':'本阶段暂无拍摄任务。'));
 const entries=[],stageList=el('div','stream-list'),indexLinks=new Map(),sectionNodes=new Map();
 const shown=activeItems;
 const matches=x=>statusMatches(viewFilter,phaseDone,x);
 const grouped=shown.length>1;
 function jumpTo(node){if(!node?.isConnected)return;const offset=toolbar.getBoundingClientRect().bottom;app.scrollTop+=node.getBoundingClientRect().top-offset-6;}
 function addIndex(id,label,node){const b=el('button','phase-shot-link',label);b.type='button';b.dataset.target=id;b.onclick=()=>jumpTo(node);shotIndex.append(b);indexLinks.set(id,b);return b}
 for(const {s,m} of shown){
  const matching=Guide.fieldCards(m,r.id).filter(matches);if(!matching.length&&viewFilter!=='all')continue;
  const section=el('section','stream-stage'),scene=el('section','stream-scene'),sceneHead=sceneHeading(s,m);scene.append(sceneHead);
  if(grouped){sceneHead.classList.add('compact-subheading');sectionNodes.set(m.id,section);const name=m.id==='groom-morning-detail'?'服装细节':m.title;addIndex(m.id,name,section)}else{sceneHead.classList.add('visually-hidden')}
  if(studioMode){const tools=el('div','studio-module-tools');tools.append(editButton('编辑环节',()=>editScene(scene,m)),editButton('＋ 新任务',()=>addTask(scene,m)),editControl('高级管理',{kind:'module',role:r.id,module:m.id,phase:phase.id}));scene.append(tools)}const req=sceneInfo(r,m);if(req)scene.append(req);
  const source=scenePhotoSource(m);if(source&&viewFilter==='all')scene.append(sharedPhotoSection(source));
  const cards=el('div','shot-list');
   for(const x of Guide.fieldCards(m,r.id)){
    if(!matches(x))continue;
    const card=el('article','shot-card stream-card'+(x.pending?' pending-card':''));card.dataset.shotId=x.id;
    const paths=Guide.photoPaths(x);if(paths.length===1)card.classList.add('single-task-card',cards.children.length%2?'tone-b':'tone-a');const head=el('div','stream-task-head'),title=el('div','stream-task-title'),priority=el('span','priority '+(x.priority==='必拍'?'required':''),x.priority);
    title.append(priority,el('h2','',x.title));head.append(title);
    const content=el('div','stream-task-content');const camera=Guide.cleanFieldText(x.camera),note=Guide.cleanFieldText(x.note);let gallery=null,markTask=null;if(camera)content.append(el('p','camera',camera));if(note)content.append(el('p','shot-note',note));if(paths.length){gallery=shotGallery(x,paths,true,allFolded=>{if(viewFilter!=='done'&&markTask&&allFolded!==entry.done)markTask(allFolded,true)});content.append(gallery)}else {content.append(el('p','stream-no-photo','无参考图'));const v=Review.taskGuidance(data,x);if(v.speech)content.append(speechBlock(v.speech,Review.cueLabel(v.timing)))}
    if(studioMode)head.append(editButton('编辑',()=>editTask(card,content,x,m,r,phase),'task-inline-edit'));const entry={x,m,s,card,done:false,expanded:false,head,content};entries.push(entry);
    const taskKey=foldKey(x),indicator=el('span','fold-indicator','⌃');indicator.setAttribute('aria-hidden','true');title.append(indicator);
    title.setAttribute('role','button');title.tabIndex=0;title.setAttribute('aria-label',x.title+'，展开或收起');
    function applyTaskFold(on){setFold(foldedTasks,taskKey,on);card.classList.toggle('task-folded',on);content.hidden=on;indicator.textContent=on?'⌄':'⌃';title.setAttribute('aria-expanded',String(!on))}
    const toggleTask=()=>{if(foldedTasks.has(taskKey)){applyTaskFold(false);return}if(gallery?.foldControls.length===1&&!x.pending){gallery.toggleOnly();return}applyTaskFold(true)};
    card.addEventListener('click',e=>{if(card.classList.contains('inline-editing')||e.target.closest('button,input,a,select,textarea,[data-review-group][role="button"]')||window.getSelection()?.toString())return;toggleTask()});
    title.addEventListener('keydown',e=>{if(e.target===title&&(e.key==='Enter'||e.key===' ')){e.preventDefault();toggleTask()}});
    applyTaskFold(viewFilter!=='done'&&foldedTasks.has(taskKey));
    if(!grouped){const indexButton=addIndex(x.id,x.title.trim(),card);indexButton.onclick=()=>{applyTaskFold(false);jumpTo(card)}}
    if(!x.pending){
     const action=el('button','stream-done compact-task-done');action.type='button';
     const input=el('input','task-check stream-check');input.type='checkbox';input.checked=taskDone(getDone(r.id),x);input.tabIndex=-1;input.setAttribute('aria-label',x.title);
     const state=()=>{card.classList.toggle('is-done',entry.done);card.classList.add('stream-expanded');input.checked=entry.done;action.textContent=entry.done?'✓':'○';action.setAttribute('aria-label',(entry.done?'撤销完成 ':'完成 ')+x.title);action.setAttribute('aria-pressed',String(entry.done));content.hidden=foldedTasks.has(taskKey);title.classList.toggle('stream-completed',entry.done)};
     entry.done=input.checked;state();
     function mark(on,fromFold=false){if(studioMode)return;
      const key=progressKey(r.id),ids=[...new Set([...(x.memberIds||[x.id]),x.id,...(x.previousShotId?[x.previousShotId]:[])])],before=getDone(r.id),prior=ids.filter(id=>before.has(id));
      if(!setDone(r.id,x,on)){input.checked=entry.done;return}
      lastBatch={key,ids,prior,hash:location.hash,scroll:app.scrollTop};entry.done=on;if(!fromFold||on)clearTaskFolds(x);if(!fromFold){applyTaskFold(false);gallery?.setAllFolded(on)}state();
      if(viewFilter==='pending'&&active&&!tabTasks(r,active).some(t=>statusMatches('pending',getDone(r.id),t))){
       const i=tabs.indexOf(active),following=statusTabs([...tabs.slice(i+1),...tabs.slice(0,i)],'pending',getDone(r.id),t=>tabTasks(r,t))[0];
       history.replaceState(null,'',following?phaseHash(r,phase.id)+'/tab:'+encodeURIComponent(following.id):phaseHash(r,phase.id));render()
      }else if(viewFilter==='done'&&!on){render(app.scrollTop)}else{
       if(viewFilter==='pending'&&on){
        const next=entries.slice(entries.indexOf(entry)+1).find(e=>e.card.isConnected&&!e.done);
        const nextTop=next?.card.getBoundingClientRect().top,oldTop=card.getBoundingClientRect().top,barBottom=toolbar.getBoundingClientRect().bottom;
        card.remove();if(!grouped){indexLinks.get(x.id)?.remove();indexLinks.delete(x.id)}if(!cards.querySelector('.stream-card')){section.remove();indexLinks.get(m.id)?.remove();indexLinks.delete(m.id)}
        if(next?.card.isConnected&&nextTop>barBottom&&oldTop<barBottom){const top=next.card.getBoundingClientRect().top;if(top<barBottom)app.scrollTop+=top-barBottom-5}
       }
       if(!undoBatch.isConnected)row.append(undoBatch);
       updateProgress()
      }
     }
     markTask=mark;action.onclick=()=>mark(!entry.done);input.onchange=()=>mark(input.checked);
     if(!studioMode)head.append(input,action);
    }
    card.append(head,content);cards.append(card)
   }
  scene.append(cards);section.append(scene);stageList.append(section)
 }
 const completion=el('p','stream-completion');
 completion.textContent=entries.length||!active?'':(viewFilter==='pending'?'本环节无未拍任务':viewFilter==='done'?'本环节暂无已拍任务':'本环节暂无拍摄任务');
 main.append(stageList,completion);app.append(work);document.body.append(sidebar);
 function updateProgress(){
  const total=progress(r),p=scope(r,allModules),pct=p.total?Math.round(p.count/p.total*100):0;
  progressLabel.textContent='全天必拍剩 '+total.requiredRemaining;
  const counts=statusCounts(phaseTasks,getDone(r.id));for(const [mode,b] of statusButtons){b.querySelector('.phase-status-count').textContent=counts[mode];b.setAttribute('aria-label',({all:'全部',pending:'未拍',done:'已拍'})[mode]+' '+counts[mode]+' 项，本阶段');}
  percentage.textContent='必拍 '+(p.required-p.missing)+'/'+p.required;progressFill.style.width=(p.required?Math.round((p.required-p.missing)/p.required*100):pct)+'%';
  for(const [key,b] of navButtons){const phaseList=groupTabs(phaseEntries(r,key),r),n=phaseList.filter(t=>tabFinished(r,t)).length;b.querySelector('.phase-tab-count').textContent=n+'/'+phaseList.length;b.classList.toggle('complete',phaseList.length>0&&n===phaseList.length)}
  for(const t of tabs){const b=moduleButtons.get(t.id);if(!b)continue;const v=scope(r,t.items.map(x=>x.m)),done=tabFinished(r,t);b.classList.toggle('complete',done);b.querySelector('.phase-module-progress').textContent=done?'✓':v.required?(v.required-v.missing)+'/'+v.required:v.count+'/'+v.total;}
  for(const [id,b] of indexLinks){const entry=entries.find(e=>e.x.id===id);const module=shown.find(({m})=>m.id===id);b.classList.toggle('complete',entry?entry.done:module?moduleFinished(r,module.m):false)}
  if(active&&batchButton){const tasks=tabTasks(r,active),must=tasks.filter(t=>t.priority==='必拍'),target=must.length?must:tasks,done=getDone(r.id),n=target.filter(t=>taskDone(done,t)).length;
   const complete=target.length>0&&n===target.length;batchButton.disabled=studioMode||target.length===0;batchButton.textContent=complete?(must.length?'✓ 必拍完成':'✓ 已完成'):must.length?'必拍拍完':'本环节拍完';batchButton.classList.toggle('complete',complete);batchButton.setAttribute('aria-pressed',String(complete));batchButton.setAttribute('aria-label',active.title+(complete?'取消完成':must.length?'必拍拍完':'拍完'))
  }
 }
 updateProgress();
 app.scrollTop=restoreScroll;window.scrollTo(0,0);
}

function showLoadError(e){let v=document.getElementById('load-warning');if(!v){v=el('p','warning');v.id='load-warning';document.querySelector('.site-top').after(v)}v.textContent='手册刷新失败，仍显示上次已加载内容：'+e.message}let initialPhotoOptimization=true;async function load(restoreScroll=0){try{let v=new URLSearchParams(location.search).get('published')==='1'?null:await Guide.readDraft();if(v&&initialPhotoOptimization&&!studioMode){initialPhotoOptimization=false;try{const result=await Guide.optimizeLocalDraft(v);v=result.draft;if(result.report?.changed)try{localStorage.setItem('enwan-guide-updated',String(Date.now()))}catch{}}catch{v=await Guide.readDraft()||v}}if(v){data=Guide.validate(v.data);images=v.images||{}}else{data=await Guide.published();images={}}}catch(e){if(!data)throw Error('手册读取失败，未覆盖任何数据：'+e.message);throw e}Review.consolidate(data);render(restoreScroll)}
try{await load();navigator.serviceWorker?.addEventListener('controllerchange',()=>load().catch(showLoadError));window.addEventListener('hashchange',()=>{if(studioMode&&inlineEdit&&!endInline()){history.replaceState(null,'',lastStudioHash);return}render()});window.addEventListener('storage',e=>{if(e.key==='enwan-guide-updated'){if(!studioMode||!inlineEdit)load(app.scrollTop).catch(showLoadError);}else if((e.key?.startsWith('enwan-checklist-')||e.key?.startsWith('enwan-wedding-')||e.key===WEDDINGS_KEY||e.key===ACTIVE_KEY)){const y=scrollY;render();window.scrollTo(0,y)}});window.addEventListener('pageshow',e=>{if(e.persisted)load().catch(showLoadError)})}catch(e){app.replaceChildren(el('p','warning',e.message))}})();
