// UI-only status: never substitutes for server authorization or feature flags.
(function(){
  'use strict';
  function updateConnectivity(){
    const notice=document.getElementById('rfBackendFeatureStatus');
    if(!notice)return;
    const offline=typeof navigator!=='undefined' && navigator.onLine===false;
    notice.hidden=!offline;
    if(offline){
      notice.querySelector('.rf-feature-status__label').textContent='⚠️ Временно не работают онлайн-функции.';
      const explanation=notice.querySelector('span:not(.rf-feature-status__label)');
      if(explanation) explanation.firstChild.textContent='Нет подключения: DKP, аукционы, очереди и сохранение данных недоступны. ';
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',updateConnectivity,{once:true});
  else updateConnectivity();
  window.addEventListener('online',updateConnectivity);
  window.addEventListener('offline',updateConnectivity);
})();
