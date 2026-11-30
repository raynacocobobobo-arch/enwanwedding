'use strict';
const Cloud=(()=>{
 const endpoint=new URL('api/publish',location.href);
 async function available(){try{const r=await fetch(endpoint,{cache:'no-store',credentials:'same-origin',headers:{Accept:'application/json'}});if(!r.ok)return false;const v=await r.json();return v.provider==='tencent-cloud'&&v.ready===true}catch{return false}}
 async function publish(data,images,base,progress=()=>{}){
  Guide.validate(data);if(typeof base!=='string')throw Error('缺少编辑基线，请先备份草稿再读取正式版');
  if(!await available())throw Error('腾讯云发布接口尚未接入；草稿已保存本机，未发布');
  const refs=new Set(Guide.photoLocations(data).map(x=>x.path)),uploads=Object.fromEntries(Object.entries(images).filter(([p])=>refs.has(p)));
  progress('正在发布手册和新增照片到腾讯云…');
  const r=await fetch(endpoint,{method:'POST',cache:'no-store',credentials:'same-origin',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({data,images:uploads,base})});
  let v;try{v=await r.json()}catch{throw Error('腾讯云发布接口未返回有效结果；未确认发布成功')}
  if(!r.ok||v.ok!==true||typeof v.revision!=='string')throw Error(v.error||'腾讯云发布失败（'+r.status+'）');
  return v.revision;
 }
 return {available,publish};
})();
