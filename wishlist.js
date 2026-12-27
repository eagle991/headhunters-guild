(function(){
'use strict';
let data=null;
const activeItems=()=>data?.items?.filter(i=>i.status==='active')||[];
const currentScope=()=>current&&current.role!=='guest'&&catalogGuildId&&data?.guildId===catalogGuildId;
function clear(){data=null;for(const id of ['ownWishlistPanel','guildWishlistPanel'])$(id).hidden=true;for(const id of ['ownWishlistRows','guildWishlistRows','guildWishlistMember'])$(id).replaceChildren()}
function itemDetails(x){const c=el('article',undefined,'guild-card wish-compact-card');c.append(iconTitle(x.name,x.icon));if(window.RFTierBadge)c.append(window.RFTierBadge(x.tier,x.color,x.colorLabel,x.colorHex));if(x.categoryPath)c.append(el('span',x.categoryPath,'hint'));const owners=window.RFItemOwnersButton?.(x);if(owners)c.append(owners);return c}
function memberRows(uid){const person=data?.wishlistMembers?.find(m=>m.userId===uid);if(!person)return [];const wanted=new Set(person.wantedItemIds);return activeItems().filter(i=>wanted.has(i.id))}
function drawMember(){const list=$('guildWishlistRows');list.replaceChildren();if(!currentScope())return;for(const x of memberRows($('guildWishlistMember').value))list.append(itemDetails(x));if(!list.children.length)list.append(el('p','Нет отмеченных предметов.','muted'))}
function draw(x){data=x;if(!currentScope()){clear();return}
 $('ownWishlistPanel').hidden=false;$('guildWishlistPanel').hidden=false;
 const list=$('ownWishlistRows');list.replaceChildren();for(const i of activeItems().filter(i=>i.wantedByMe))list.append(catalogLine('item',i));if(!list.children.length)list.append(el('p','Отметьте интересующие предметы в каталоге гильдии или аукционов.','muted'));
 const sel=$('guildWishlistMember'),old=sel.value,members=x.wishlistMembers||[];sel.replaceChildren();for(const m of members){const o=el('option',m.nickname+' · '+m.wantedItemIds.length);o.value=m.userId;sel.append(o)}if(members.some(m=>m.userId===old))sel.value=old;else sel.value=members.find(m=>m.userId===current?.userId)?.userId||members[0]?.userId||'';drawMember()
}
function wishControls(x){const wrap=el('div'),label=el('label',undefined,'wish-check'),box=el('input');box.type='checkbox';box.checked=!!x.wantedByMe;box.disabled=catalogBusy;box.setAttribute('aria-label','Хочу получить '+x.name);label.append(box,el('span','Хочу получить'));wrap.append(label);
 box.onchange=async()=>{const expected=box.checked;box.disabled=true;const ok=await catalogMutate('guildItemWish',{itemId:x.id,want:expected},expected?'Предмет добавлен в список желаемого.':'Предмет убран из списка желаемого.');if(!ok)box.checked=!expected;box.disabled=false};
 const names=x.interested||[];
 if(!names.length)wrap.append(el('p','Хотят получить: 0','hint wish-interested'));
 else{const people=el('details',undefined,'wish-people');people.append(el('summary','Хотят получить: '+names.length));const list=el('div',undefined,'wish-interested');for(const m of names)list.append(memberLink(m.nickname,m.userId));people.append(list);wrap.append(people)}
 return wrap
}
const prevLine=catalogLine;catalogLine=function(kind,x,manage){const out=prevLine(kind,x,manage);if(current&&current.role!=='guest'&&catalogGuildId&&kind==='item'&&x.status==='active'&&Array.isArray(x.interested))out.append(wishControls(x));return out};
const prevRender=renderCatalog;renderCatalog=function(...args){const result=prevRender(...args);draw(args[0]);return result};
const prevClear=catalogClear;catalogClear=function(...args){clear();return prevClear(...args)};
$('ownWishlistRefresh').onclick=()=>loadCatalog();$('guildWishlistRefresh').onclick=()=>loadCatalog();$('guildWishlistMember').onchange=drawMember;
catalogMessages.INVALID_WISH='Предмет недоступен или архивирован. Обновите каталог.';
window.RFWishlistProfile=uid=>{if(!currentScope())return null;const p=data?.wishlistMembers?.find(m=>m.userId===uid);if(!p)return null;const section=el('details',undefined,'guild-card');section.append(el('summary','Хочет получить · '+p.wantedItemIds.length));for(const x of memberRows(uid))section.append(itemDetails(x));if(!p.wantedItemIds.length)section.append(el('p','Нет отмеченных предметов.','hint'));return section};
if(catalogData)draw(catalogData);else clear();
})();
