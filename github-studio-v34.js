'use strict';
const GithubStudio=(()=>{
 async function request(url,body){const r=await fetch(url,{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});let v;try{v=await r.json()}catch{throw Error('GitHub 登录服务尚未配置')}if(!r.ok)throw Error(v.error||'操作失败');return v}
 return {session:()=>request('/api/session'),latest:()=>request('/api/guide'),publish:(data,images,base)=>request('/api/publish',{data,images,base}),logout:()=>request('/api/logout',{})};
})();
