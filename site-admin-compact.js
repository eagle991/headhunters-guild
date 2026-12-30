/* Local organization only. Existing admin API calls and role preview stay authoritative. */
(function(){
'use strict';
const host=$('adminPanel'),management=$('adminManagementPanel');if(!host||!management)return;
const tabs=[...host.querySelectorAll('[data-rf-site-admin-tab]')],pages=[...management.querySelectorAll('[data-rf-site-admin-page]')];
const allowed=()=>current?.role==='admin'&&!host.hidden;
function show(key,reset=false){if(!reset&&!allowed())return;const found=pages.some(p=>p.dataset.rfSiteAdminPage===key);if(!found)return;for(const p of pages)p.hidden=p.dataset.rfSiteAdminPage!==key;for(const t of tabs){const active=t.dataset.rfSiteAdminTab===key;t.classList.toggle('active',active);t.setAttribute('aria-pressed',String(active))}}
show('overview',true);
for(const b of tabs)b.addEventListener('click',()=>show(b.dataset.rfSiteAdminTab));
let observer=null,wanted=null;
function stop(){observer?.disconnect();observer=null;wanted=null}
function chooseModeration(){if(!wanted)return;const nav=$('rfCommunityNav'),panel=$('communityPanel'),ready=$('rfCommunityRefresh');if(current!==wanted||current?.role!=='admin'||panel.hidden){stop();return}const button=nav.querySelector('.rf-community-mod-tab');if(!button||ready.disabled)return;button.click();const selected=nav.querySelector('.rf-community-mod-tab[aria-pressed="true"]');if(selected)stop()}
function openCommunity(mod=false){if(!allowed())return;stop();const owner=current,nav=$('rfCommunityNav'),ready=$('rfCommunityRefresh');if(mod){wanted=owner;if(typeof MutationObserver!=='undefined'){observer=new MutationObserver(chooseModeration);observer.observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed']});observer.observe(ready,{attributes:true,attributeFilter:['disabled']})}}$('communityTab').click();if(mod)chooseModeration()}
$('rfSiteAdminOpenModeration').onclick=()=>openCommunity(true);
$('rfSiteAdminOpenCommunity').onclick=()=>openCommunity(false);
// Leaving the target page or clearing an account cancels the optional one-shot UI handoff.
const oldSwitch=switchDashboardTab;switchDashboardTab=function(name,...args){if(name!=='community')stop();return oldSwitch(name,...args)};
const oldClear=clearAdmin;clearAdmin=function(...args){stop();show('overview',true);return oldClear(...args)};
})();
