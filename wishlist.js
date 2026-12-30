(function(){
'use strict';
const rfUiParts=(node,parts,attr=null)=>{if(window.RFLocale?.bindFormat)return window.RFLocale.bindFormat(node,'uiParts',parts,attr);const value=parts.map(x=>String(x[1]??'')).join('');if(attr)node.setAttribute(attr,value);else node.textContent=value;return node};

let data=null;
const activeItems=()=>data?.items?.filter(i=>i.status==='active')||[];
const currentScope=()=>current&&current.role!=='guest'&&catalogGuildId&&data?.guildId===catalogGuildId;
function clear(){data=null;for(const id of ['ownWishlistPanel','guildWishlistPanel'])$(id).hidden=true;for(const id of ['ownWishlistRows','guildWishlistRows','guildWishlistMember'])$(id).replaceChildren()}
function itemDetails(x){const c=el('article',undefined,'guild-card wish-compact-card');c.append(rfEntityTitle(rfItemShort(x),x));const owners=window.RFItemOwnersButton?.(x);if(owners)c.append(owners);return c}
function memberRows(uid){const person=data?.wishlistMembers?.find(m=>m.userId===uid);if(!person)return [];const wanted=new Set(person.wantedItemIds);return activeItems().filter(i=>wanted.has(i.id))}
function drawMember(){
 const list=$('guildWishlistRows');list.replaceChildren();if(!currentScope())return;
 const selected=$('guildWishlistMember').value,wanted=new Map();
 for(const m of data.wishlistMembers||[])for(const id of new Set(m.wantedItemIds||[])){if(!wanted.has(id))wanted.set(id,[]);wanted.get(id).push(m)}
 const rows=activeItems().filter(x=>(wanted.get(x.id)||[]).length&&(!selected||wanted.get(x.id).some(m=>m.userId===selected))).sort((a,b)=>wanted.get(b.id).length-wanted.get(a.id).length||String(a.name).localeCompare(String(b.name),'ru'));
 if(!rows.length){list.append((window.RFLocale?.trackText||((x)=>x))(el('p','Нет отмеченных предметов.','muted')));return}
 const wrap=el('div',undefined,'wishlist-table-scroll'),table=el('table',undefined,'wishlist-compare-table'),head=el('thead'),header=el('tr'),body=el('tbody');wrap.setAttribute('role','region');(window.RFLocale?window.RFLocale.setAttr(wrap,'aria-label','Желаемые предметы участников'):wrap.setAttribute('aria-label','Желаемые предметы участников'));wrap.setAttribute('tabindex','0');(window.RFLocale?window.RFLocale.setAttr(table,'aria-label','Желаемые предметы участников'):table.setAttribute('aria-label','Желаемые предметы участников'));
 for(const name of ['Предмет','Хотят','Игроки','Наличие']){const th=el('th',name);th.setAttribute('scope','col');header.append(th)}head.append(header);table.append(head,body);wrap.append(table);
 for(const x of rows){const row=el('tr'),item=el('td'),count=el('td'),people=el('td'),owners=el('td'),members=el('div',undefined,'wish-compare-members'),interest=wanted.get(x.id).slice().sort((a,b)=>a.nickname.localeCompare(b.nickname,'ru'));
  const label=rfEntityTitle(rfItemShort(x),x);label.title=x.name||rfItemShort(x);item.append(label);count.append(rfWishDemandCount(interest.length));
  for(const m of interest)members.append(memberLink(m.nickname,m.userId));people.append(members);
  const control=window.RFItemOwnersButton?.(x);if(control)owners.append(control);else owners.textContent='—';
  row.append(item,count,people,owners);body.append(row)
 }list.append(wrap)
}
function draw(x){data=x;if(!currentScope()){clear();return}
 $('ownWishlistPanel').hidden=false;$('guildWishlistPanel').hidden=false;
 const list=$('ownWishlistRows');list.replaceChildren();const own=activeItems().filter(i=>i.wantedByMe);if(own.length)list.append(rfPublicCatalogTable('Мои желаемые предметы',own.map(x=>rfPublicCatalogRow(x))));else list.append((window.RFLocale?.trackText||((x)=>x))(el('p','Отметьте интересующие предметы в каталоге гильдии или аукционов.','muted')));
 const sel=$('guildWishlistMember'),old=sel.value,members=x.wishlistMembers||[];sel.replaceChildren();const all=(window.RFLocale?.trackText||((x)=>x))(el('option','Все участники'));all.value='';sel.append(all);for(const m of members){const o=el('option',m.nickname+' · '+m.wantedItemIds.length);o.value=m.userId;sel.append(o)}if(members.some(m=>m.userId===old))sel.value=old;else sel.value='';drawMember()
}
function wishControls(x){const wrap=el('div'),label=el('label',undefined,'wish-check'),box=el('input');box.type='checkbox';box.checked=!!x.wantedByMe;box.disabled=catalogBusy;box.setAttribute('aria-label','Хочу получить '+rfItemShort(x));label.append(box,(window.RFLocale?.trackText||((x)=>x))(el('span','Хочу получить')));wrap.append(label);
 box.onchange=async()=>{const expected=box.checked;box.disabled=true;const ok=await catalogMutate('guildItemWish',{itemId:x.id,want:expected},expected?'Предмет добавлен в список желаемого.':'Предмет убран из списка желаемого.');if(!ok)box.checked=!expected;box.disabled=false};
 const names=x.interested||[];
 const countLabel=tag=>{const n=el(tag,undefined,tag==='p'?'hint wish-interested':'');const label=el('span','Хотят получить: ');window.RFLocale?.trackText(label);n.append(label,rfWishDemandCount(names.length));return n};
 if(!names.length)wrap.append(countLabel('p'));
 else{const people=el('details',undefined,'wish-people');people.append(countLabel('summary'));const list=el('div',undefined,'wish-interested');for(const m of names)list.append(memberLink(m.nickname,m.userId));people.append(list);wrap.append(people)}
 return wrap
}
const prevLine=catalogLine;catalogLine=function(kind,x,...args){const out=prevLine(kind,x,...args);if(current&&current.role!=='guest'&&catalogGuildId&&kind==='item'&&x.status==='active'&&Array.isArray(x.interested))out.append(wishControls(x));return out};
const prevRender=renderCatalog;renderCatalog=function(...args){const result=prevRender(...args);draw(args[0]);return result};
const prevClear=catalogClear;catalogClear=function(...args){clear();return prevClear(...args)};
$('ownWishlistRefresh').onclick=()=>loadCatalog();$('guildWishlistRefresh').onclick=()=>loadCatalog();$('guildWishlistMember').onchange=drawMember;
catalogMessages.INVALID_WISH='Предмет недоступен или архивирован. Обновите каталог.';
window.RFWishlistProfile=uid=>{if(!currentScope())return null;const p=data?.wishlistMembers?.find(m=>m.userId===uid);if(!p)return null;const section=el('details',undefined,'guild-card');section.append(rfUiParts(el('summary'),[['ui','Хочет получить'],['raw',' · '+p.wantedItemIds.length]]));for(const x of memberRows(uid))section.append(itemDetails(x));if(!p.wantedItemIds.length)section.append((window.RFLocale?.trackText||((x)=>x))(el('p','Нет отмеченных предметов.','hint')));return section};
if(catalogData)draw(catalogData);else clear();
})();
