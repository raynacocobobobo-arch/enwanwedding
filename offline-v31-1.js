'use strict';
(async()=>{const status=document.getElementById('offline-status');if(!status)return;const show=t=>status.textContent=t;
function update(){show(navigator.onLine?(navigator.serviceWorker?.controller?'离线手册已准备':'正在准备离线手册…'):'离线模式 · 本机进度可保存')}
window.addEventListener('online',update);window.addEventListener('offline',update);
if(!('serviceWorker' in navigator)){show('当前浏览器不支持离线缓存');return}
try{await navigator.serviceWorker.register('sw-v31-1.js');await navigator.serviceWorker.ready;update();navigator.serviceWorker.addEventListener('controllerchange',update)}catch(e){show('离线准备未完成，请联网重新打开手册')}
})();