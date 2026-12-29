(function(){
'use strict';
const rfUiParts=(node,parts,attr=null)=>{if(window.RFLocale?.bindFormat)return window.RFLocale.bindFormat(node,'uiParts',parts,attr);const value=parts.map(x=>String(x[1]??'')).join('');if(attr)node.setAttribute(attr,value);else node.textContent=value;return node};

const modal=$('itemOwnersDialog');
let selected=null,scope=null;
const identity=()=>{const m=myGuild();return current?.userId&&m?{who:current,gid:m.guildId}:null};
const same=(a,b)=>a&&b&&a.who===b.who&&a.gid===b.gid;
const key=x=>String(x||'').normalize('NFKC').trim().toLowerCase();
function close(){selected=null;scope=null;if(modal.open)modal.close();$('itemOwnersLists').hidden=true;for(const id of ['itemOwnersHave','itemOwnersOther','itemOwnersUnknown'])$(id).replaceChildren();$('itemOwnersItem').textContent='';$('itemOwnersState').textContent=''}
function activeData(){const n=identity();return n&&catalogData?.guildId===n.gid&&Array.isArray(catalogData.equipment?.rows)?catalogData:null}
function exactLists(data,item){
 const rows=new Map((data.equipment?.rows||[]).map(r=>[String(r.userId),r])),members=Array.isArray(data.members)?data.members:data.equipment?.rows||[],seen=new Set(),have=[],other=[],unknown=[],slot=key(item.slot);
 for(const member of members){const uid=String(member.userId||'');if(!uid||seen.has(uid))continue;seen.add(uid);const r=rows.get(uid),slots=r?.slots||[],p={userId:uid,nickname:String(member.nickname||r?.nickname||'Игрок')};
  if(slots.some(x=>x.status==='equipped'&&String(x.item?.id||'')===String(item.id))){have.push(p);continue}
  const choice=slot?slots.find(x=>key(x.key)===slot):null;
  if(choice?.status==='empty')other.push({...p,detail:'Пустой слот'});
  else if(choice?.status==='equipped'&&choice.item?.id&&String(choice.item.id)!==String(item.id))other.push({...p,item:choice.item,detail:'Другой предмет: '+rfItemShort(choice.item,choice.upgrade,data.items)});
  else unknown.push(p);
 }
 const sort=(a,b)=>a.nickname.localeCompare(b.nickname,'ru');return {have:have.sort(sort),other:other.sort(sort),unknown:unknown.sort(sort),slot};
}
function drawNames(id,count,rows){const root=$(id);root.replaceChildren();$(count).textContent='· '+rows.length;
 for(const p of rows){const btn=memberLink(p.nickname,p.userId),action=btn.onclick;btn.onclick=()=>{close();return action?.()};if(p.detail){const wrap=el('div',undefined,'item-owner-entry');wrap.append(btn,p.item?rfEntityTitle(p.detail,p.item,'item','hint'):el('small',p.detail,'hint'));root.append(wrap)}else root.append(btn)}
 if(!rows.length)root.append((window.RFLocale?.trackText||((x)=>x))(el('span','Никого','hint')));
}
function render(){
 if(!selected||!same(scope,identity())){close();return}
 const data=activeData();if(!data){(window.RFLocale?window.RFLocale.setText($('itemOwnersState'),'Загружаем подтверждённый каталог гильдии…'):$('itemOwnersState').textContent='Загружаем подтверждённый каталог гильдии…');$('itemOwnersLists').hidden=true;return}
 // Prefer current catalogue metadata. History snapshots may describe archived items absent from public item list.
 const item=data.items.find(x=>String(x.id)===String(selected.id))||selected;
 $('itemOwnersItem').replaceChildren(rfEntityTitle(rfItemShort(item,null,data.items),item));const lists=exactLists(data,item);
 rfUiParts($('itemOwnersState'),lists.slot?[['ui','Слот: '],['raw',String(item.slot)],['ui',' · Всего участников: '],['raw',lists.have.length+lists.other.length+lists.unknown.length]]:[['ui','Слот предмета не указан: определить отсутствие нельзя. Известно только точное совпадение ID.']]);
 drawNames('itemOwnersHave','itemOwnersHaveCount',lists.have);drawNames('itemOwnersOther','itemOwnersOtherCount',lists.other);drawNames('itemOwnersUnknown','itemOwnersUnknownCount',lists.unknown);$('itemOwnersLists').hidden=false;
}
function open(item){
 const n=identity();if(!n||!item?.id)return;scope=n;selected={...item,id:String(item.id),slot:String(item.slot||'')};if(!modal.open)modal.showModal();render();if(!activeData())loadCatalog();
}
window.RFOpenItemOwners=open;
window.RFItemOwnersButton=function(item,label='У кого есть'){
 if(!item?.id||!identity())return null;const n=identity(),safe={...item,id:String(item.id)};const b=el('button',label,'compact item-owners-link');b.type='button';const aria='У кого есть '+rfItemShort(item);b.setAttribute('aria-label',aria);if(label==='У кого есть')rfCatalogActionIcon(b,label,aria);b.onclick=()=>{if(same(n,identity()))open(safe)};return b
};
$('itemOwnersClose').onclick=close;modal.addEventListener('close',()=>{if(modal.open)return;selected=null;scope=null;$('itemOwnersLists').hidden=true;for(const id of ['itemOwnersHave','itemOwnersOther','itemOwnersUnknown'])$(id).replaceChildren()});
$('itemOwnersRefresh').onclick=async()=>{if(!same(scope,identity())){close();return}(window.RFLocale?window.RFLocale.setText($('itemOwnersState'),'Обновляем каталог…'):$('itemOwnersState').textContent='Обновляем каталог…');await loadCatalog();if(same(scope,identity())&&selected){render();if(!activeData())(window.RFLocale?window.RFLocale.setText($('itemOwnersState'),'Не удалось загрузить каталог. Повторите попытку.'):$('itemOwnersState').textContent='Не удалось загрузить каталог. Повторите попытку.')}};
rfCatalogActionIcon($('guildGearExact'),'У кого есть','У кого есть именно этот предмет');$('guildGearExact').onclick=()=>{const data=activeData(),item=data?.items.find(i=>i.id===$('guildGearTarget').value);if(item)open(item)};
const prevLine=catalogLine;catalogLine=function(kind,x,...args){const c=prevLine(kind,x,...args);if(kind==='item'){const b=window.RFItemOwnersButton(x);if(b)c.append(b)}return c};
const prevRender=renderCatalog;renderCatalog=function(...a){const r=prevRender(...a);if(selected)render();return r};
const prevClear=catalogClear;catalogClear=function(...a){close();return prevClear(...a)};
const prevGuild=renderGuilds;renderGuilds=function(...a){const r=prevGuild(...a);if(selected&&!same(scope,identity()))close();return r};
// Inventory editing retains its existing change/save handlers; add a separate read-only comparison button for the selected item.
if(typeof gearAutoAttach==='function'){
 const prevAttach=gearAutoAttach;gearAutoAttach=function(key,select,upgrade,sourceColor,data,...rest){const ui=prevAttach(key,select,upgrade,sourceColor,data,...rest),holder=el('div',undefined,'item-owner-selected');
  const update=()=>{holder.replaceChildren();const x=data.items.find(i=>String(i.id)===String(select.value));const b=window.RFItemOwnersButton(x);if(b)holder.append(b);holder.hidden=!b};update();const old=select.onchange;select.onchange=()=>{old?.();update()};return [...ui,holder]};
}
})();
