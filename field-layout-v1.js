'use strict';
const FieldLayout=(()=>{
function frontRoutes(data){
 const common=data.roles.find(r=>r.id==='shared');
 return data.roles.filter(r=>r.id==='groom'||r.id==='bride').map(r=>{
  if(!data.routeSchema)return {...r,stages:[...r.stages,...(common?.stages||[])]};
  const early=common?.stages.find(s=>s.id==='shared-morning'),own=r.stages.find(s=>s.id===r.id+'-morning');
  const morning={...(own||early||{id:r.id+'-morning',title:'开场空镜',note:''}),id:r.id+'-morning',modules:[...(early?.modules||[]),...(own?.modules||[])]};
  return {...r,stages:[...(morning.modules.length?[morning]:[]),...r.stages.filter(s=>s!==own),...(common?.stages||[]).filter(s=>s!==early)]};
 });
}
const PHASES=[{id:'prepare',label:'准备',icon:'camera'},{id:'meet',label:'接亲',icon:'heart'},{id:'return',label:'返程',icon:'car'},{id:'ceremony',label:'典礼',icon:'rings'}];
const BRIDE_PHASES=[{id:'opening',label:'空镜',icon:'camera'},{id:'robe',label:'晨袍',icon:'robe'},{id:'xiuhe',label:'秀禾',icon:'dress'},{id:'relatives',label:'亲属',icon:'family'},...PHASES.slice(1)];
function defaultPhases(r){return r.id==='bride'?BRIDE_PHASES:PHASES}
const RETURN_MODULES=new Set(['groom-meet-7','1fdf2528-8284-4a20-a8e0-58ff6b1ed201']);
function defaultPhaseOf(r,s,m){
 if(s.id==='groom-hotel'||/酒店|典礼/.test(s.title))return 'ceremony';
 if(s.id==='groom-return'||(s.id==='groom-meet'&&RETURN_MODULES.has(m?.id)))return 'return';
 if(s.id==='groom-meet')return 'meet';
 if(r.id==='bride'){
  const t=m?.title||'';
  if(/空镜/.test(t)||s.id==='bride-morning'||s.id==='shared-morning')return 'opening';
  if(/秀禾/.test(t))return 'xiuhe';
  if(/晨袍|化妆/.test(t))return 'robe';
  if(/父母|亲友|情感|伴娘/.test(t))return 'relatives';
  return s.id==='bride-family'?'relatives':'robe';
 }
 return 'prepare';
}

function defaultTabGroup(s,m){
 const t=m.title||'';
 if(/空镜/.test(t)&&!/婚车|酒店/.test(t))return ['opening','空镜'];
 if(/婚车/.test(t))return ['wedding-car','婚车'];
 if(/新郎酷炫造型/.test(t))return ['groom-pose','新郎造型'];
 if(/新郎情感/.test(t))return ['groom-emotion','情感镜头'];
 if(/新郎父母/.test(t))return ['groom-parents','父母'];
 if(/新郎亲友/.test(t))return ['groom-relatives','亲友'];
 if(/新娘情感/.test(t))return ['bride-emotion','情感镜头'];
 if(/新娘晨袍单人/.test(t))return ['bride-robe','晨袍'];
 if(/新娘伴娘晨袍/.test(t))return ['bridesmaids-robe','晨袍伴娘'];
 if(/新娘伴娘秀禾/.test(t))return ['bridesmaids-xiuhe','秀禾伴娘'];
 if(/秀禾服单人/.test(t))return ['bride-xiuhe','秀禾'];
 if(/秀禾服换妆/.test(t))return ['bride-change','换妆'];
 if(/伴娘：/.test(t))return ['bride-maids','伴娘'];
 if(/新娘父母/.test(t))return ['bride-parents','父母'];
 if(/新娘亲友/.test(t))return ['bride-relatives','亲友'];
 if(s.id==='groom-departure')return ['departure','出发'];
 const short={'挤门、进门镜头':'进门','游戏镜头':'游戏','献花、亲吻':'献花亲吻','女方家接亲仪式':'接亲仪式','女方家改口仪式':'敬茶改口','女方出发仪式':'告别','双人车内镜头':'车内','男方家接亲仪式':'男方仪式','男方家双人镜头':'双人','酒店场布空镜':'场布','酒店典礼':'仪式','婚礼pose':'摆拍'};
 return [m.id,short[t]||t];
}

function phasesFor(r){
 const defaults=defaultPhases(r),config=r.fieldPhases;
 if(!Array.isArray(config))return defaults;
 const seen=new Set(),valid=config.filter(p=>p&&typeof p.id==='string'&&/^[a-zA-Z0-9_-]+$/.test(p.id)&&!seen.has(p.id)&&typeof p.label==='string'&&p.label.trim()&&['camera','heart','car','rings','robe','dress','family','people'].includes(p.icon)&&(seen.add(p.id),true));
 return [...valid,...defaults.filter(p=>!seen.has(p.id))];
}
function phaseOf(r,s,m){
 const phases=phasesFor(r),override=m?.fieldPlacement?.[r.id]?.phase;
 if(phases.some(p=>p.id===override))return override;
 const fallback=defaultPhaseOf(r,s,m);
 return phases.some(p=>p.id===fallback)?fallback:phases[0].id;
}
function phaseEntries(r,id){
 return r.stages.flatMap(s=>s.modules.map(m=>({s,m}))).filter(({s,m})=>phaseOf(r,s,m)===id)
 .map((x,i)=>({...x,_order:Number.isFinite(x.m.fieldPlacement?.[r.id]?.order)?x.m.fieldPlacement[r.id].order:i})).sort((a,b)=>a._order-b._order);
}
function tabGroup(s,m,r){
 const p=m.fieldPlacement?.[r?.id],base=defaultTabGroup(s,m);
 return p?.tabId&&p?.tabLabel?[p.tabId,p.tabLabel]:base;
}
function groupTabs(list,r){const map=new Map();for(const x of list){const [id,title]=tabGroup(x.s,x.m,r);if(!map.has(id))map.set(id,{id,title,items:[]});map.get(id).items.push(x)}return [...map.values()]}
function homeTitle(data){return typeof data.fieldHomeTitle==='string'&&data.fieldHomeTitle.trim()?data.fieldHomeTitle:'婚礼拍摄'}
function roleTitle(r){return r.fieldTitle?.trim()||(r.id==='groom'?'男方摄影师':'女方摄影师')}
return {frontRoutes,defaultPhases,phasesFor,phaseOf,phaseEntries,tabGroup,groupTabs,homeTitle,roleTitle};
})();
