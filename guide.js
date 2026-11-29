'use strict';
const Guide=(()=>{
const DB='enwanwedding-guide-v1', REPO='raynacocobobo-arch/enwanwedding';
const id=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
function el(tag,cls='',txt=''){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined&&txt!=='')e.textContent=txt;return e}
function validate(data){if(!data||data.version!==1||typeof data.title!=='string'||!Array.isArray(data.roles)||data.roles.length!==2||data.roles.map(r=>r.id).sort().join(',')!=='bride,groom')throw Error('手册格式不正确');const seen=new Set();function check(o,field){if(!o||typeof o.id!=='string'||!o.id||seen.has(o.id)||typeof o.title!=='string'||!o.title.trim()||!Array.isArray(o[field]))throw Error('目录名称、编号或层级不正确');seen.add(o.id)}for(const r of data.roles){check(r,'stages');for(const s of r.stages){check(s,'modules');for(const m of s.modules){check(m,'shots');for(const x of m.shots){if(!x||typeof x.id!=='string'||!x.id||seen.has(x.id)||typeof x.title!=='string'||!x.title.trim()||!['必拍','选拍'].includes(x.priority)||typeof x.image!=='string'||(x.image&&!/^assets\/[a-zA-Z0-9._/-]+$/.test(x.image))||x.image.includes('..'))throw Error('镜头格式或图片路径不正确');seen.add(x.id)}}}}return data}
function open(){return new Promise((res,rej)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('draft');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function readDraft(){const db=await open();try{return await new Promise((res,rej)=>{const r=db.transaction('draft').objectStore('draft').get('current');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}finally{db.close()}}
async function writeDraft(v){const db=await open();try{await new Promise((res,rej)=>{const t=db.transaction('draft','readwrite');t.objectStore('draft').put(v,'current');t.oncomplete=res;t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})}finally{db.close()}}
async function published(){const r=await fetch('guide.json',{cache:'no-cache'});if(!r.ok)throw Error('手册加载失败：'+r.status);return validate(await r.json())}
function url(path,images={}){return images[path]||path}
function download(name,obj){const u=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));const a=el('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
return {REPO,id,el,validate,readDraft,writeDraft,published,url,download};})();
