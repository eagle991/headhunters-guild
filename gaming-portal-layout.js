/* Visual shortcuts to existing panels only; never reads/writes data or initiates extra API calls. */
(function(){
'use strict';
const cards=$('rfPortalShortcuts');if(!cards)return;
const root=document.documentElement;
const choices={raids:['raidsTab','raidsPanel'],warehouse:['guildTab','warehousePanel'],alliances:['guildTab','alliancePanel'],loot:['lootTab','lootPanel'],character:['characterTab','characterPanel'],dkp:['dkpTab','dkpPanel'],items:['itemsTab','itemsPanel'],community:['communityTab','communityPanel'],messages:['rfDmBell','rfHelpMessages']};
function enabled(){return root.getAttribute('data-rf-portal-layout')==='portal'&&!!current&&current.role!=='guest'&&(current.role==='admin'||config.demo===true)}
function accessible(key){const pair=choices[key];if(!pair)return false;const tab=$(pair[0]),target=$(pair[1]);return !!tab&&!tab.hidden&&!!target&&(!['warehouse','alliances'].includes(key)||!target.hidden)}
function sync(){const on=enabled();const identity=$('rfPortalCharacterIdentity'),nickname=$('rfPortalCharacterNickname');if(identity&&nickname){identity.hidden=!on;nickname.textContent=on?String(current.nickname||''):'';}let n=0;for(const b of cards.querySelectorAll('[data-rf-portal-shortcut]')){const show=on&&accessible(b.dataset.rfPortalShortcut);b.hidden=!show;if(show)n++}cards.hidden=!n}
for(const b of cards.querySelectorAll('[data-rf-portal-shortcut]'))b.addEventListener('click',()=>{const key=b.dataset.rfPortalShortcut;if(!enabled()||!accessible(key))return;const [tabId,sectionId]=choices[key],tab=$(tabId),section=$(sectionId);tab.click();if(['warehouse','alliances'].includes(key)&&typeof requestAnimationFrame==='function')requestAnimationFrame(()=>{if(enabled()&&!section.hidden&& !$('guildPanel').hidden)section.scrollIntoView?.({behavior:'smooth',block:'start'})})});
const auth=showAuth;showAuth=function(...a){const result=auth(...a);sync();return result};
const dashboard=showDashboard;showDashboard=function(...a){const result=dashboard(...a);sync();return result};
const render=renderGuilds;renderGuilds=function(...a){const result=render(...a);sync();return result};
const tab=switchDashboardTab;switchDashboardTab=function(...a){const result=tab(...a);sync();return result};
if(typeof MutationObserver!=='undefined'){new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-rf-portal-layout']});document.addEventListener('DOMContentLoaded',()=>{for(const [id] of Object.values(choices)){const el=$(id);if(el)new MutationObserver(sync).observe(el,{attributes:true,attributeFilter:['hidden']})}sync()},{once:true})}
sync();
})();
