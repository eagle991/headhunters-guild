/* Decorate existing schedule records with real cached raid icons, never fetch or invent an icon. */
(function(){
'use strict';
let scope=null,icons=new Map(),authoritative=false;
const root=document.documentElement;
const same=()=>scope&&scope.who===current&&scope.gid===myGuild()?.guildId;
function clear(){scope=null;icons.clear();authoritative=false;paint()}
function paint(data){if(current&&data?.guildId&&data.guildId===myGuild()?.guildId){
 if(!same()){scope={who:current,gid:data.guildId};icons.clear();authoritative=false}
 if(data.raidIcons&&typeof data.raidIcons==='object'&&!Array.isArray(data.raidIcons)){icons=new Map(Object.entries(data.raidIcons).filter(([,v])=>iconValid(v)));authoritative=true}
 else if(!authoritative&&Array.isArray(data.raidTypes))for(const t of data.raidTypes)if(Object.prototype.hasOwnProperty.call(t,'icon')){if(iconValid(t.icon))icons.set(String(t.id),t.icon);else icons.delete(String(t.id))}
 }const list=$('guildScheduleRows');if(!list)return;for(const card of list.querySelectorAll('[data-rf-portal-raid-type]')){let art=card.querySelector?.('.rf-portal-raid-art');if(!art){art=el('span',undefined,'rf-portal-raid-art');art.setAttribute('aria-hidden','true');card.prepend(art)}art.replaceChildren();const icon=same()?icons.get(card.dataset.rfPortalRaidType):null;if(iconValid(icon)){const img=iconTag(icon,'rf-portal-raid-image');if(img)art.append(img)}if(!art.children.length)art.append(el('span','⚔','rf-portal-raid-placeholder'))}}
window.RFPortalRaidCards=paint;
const render=renderRaids;renderRaids=function(x,...a){const result=render(x,...a),m=myGuild();if(current&&m?.guildId){if(!same()){scope={who:current,gid:m.guildId};icons.clear();authoritative=false}if(!authoritative)icons=new Map((x.types||[]).filter(t=>iconValid(t.icon)).map(t=>[String(t.id),t.icon]))}else{scope=null;icons.clear();authoritative=false}paint();return result};
const auth=showAuth;showAuth=function(...a){clear();return auth(...a)};
const guild=renderGuilds;renderGuilds=function(...a){const result=guild(...a);if(!same())clear();return result};
if(typeof MutationObserver!=='undefined')new MutationObserver(paint).observe(root,{attributes:true,attributeFilter:['data-rf-portal-layout']});
paint();
})();
