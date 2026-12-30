/* Portal reward showcase. Existing authenticated catalog snapshot and wishlist mutations only. */
(function(){
'use strict';
const panel=$('rfPortalRewardCarousel'),grid=$('rfPortalRewardsCards'),dialog=$('rfPortalRewardDetails');if(!panel||!grid||!dialog)return;
const root=document.documentElement,PAGE=6;
let view=null,owner=null,guild=null,role=null,shownCount=PAGE,selected=null,triggerId=null,visibleItems=[],shownData=null,shownPage=-1,shownLang='';
const messages={
 empty:['В каталоге пока нет активных предметов с установленной ценой DKP.','No active catalog items have a DKP price yet.','Es gibt noch keine aktiven Gegenstände mit DKP-Preis.','Aucun objet actif du catalogue n’a encore de prix DKP.'],
 unknownTier:['Тир не указан','Tier not specified','Stufe nicht angegeben','Rang non indiqué'],
 price:['Базовая цена','Base price','Grundpreis','Prix de base'],
 demand:['Хотят получить','Interested','Interessiert','Intéressés'],
 wanted:['В списке желаемого','On your wishlist','Auf deiner Wunschliste','Dans votre liste de souhaits'],
 saveFailed:['Не удалось сохранить. Повторите попытку.','Could not save. Try again.','Speichern fehlgeschlagen. Erneut versuchen.','Enregistrement impossible. Réessayez.'],
 saved:['Список желаемого обновлён.','Wishlist updated.','Wunschliste aktualisiert.','Liste de souhaits mise à jour.'],
 previous:['Предыдущие награды','Previous rewards','Vorherige Belohnungen','Récompenses précédentes'],
 next:['Следующие награды','Next rewards','Nächste Belohnungen','Récompenses suivantes'],
 close:['Закрыть сведения о предмете','Close item details','Gegenstanddetails schließen','Fermer les détails de l’objet'],
};
function lang(){const l=window.RFLocale?.language||root.lang||'ru';return ['en','de','fr'].includes(l)?l:'ru'}
function word(k){return messages[k][['ru','en','de','fr'].indexOf(lang())]}
function price(x){return x.baseDkp.toLocaleString(lang()==='ru'?'ru-RU':lang(),{maximumFractionDigits:2})+' DKP'}
function ownsScope(){const m=myGuild();return !!current&&current===owner&&current.role!=='guest'&&m?.guildId===guild&&m.role===role&&catalogGuildId===guild&&catalogGuildRole===role&&view?.guildId===guild&&view?.role===role;}
function portalOn(){return root.getAttribute('data-rf-portal-layout')==='portal'}
function available(){return ownsScope()&&portalOn()&&!$('homePanel').hidden&&!$('dashboard').hidden;}
function items(data){const seen=new Set(),out=[];for(const x of data?.items||[]){if(!x||typeof x.id!=='string'||!x.id||seen.has(x.id)||x.status!=='active'||typeof x.baseDkp!=='number'||!Number.isFinite(x.baseDkp)||x.baseDkp<0)continue;seen.add(x.id);out.push(x)}return out}
function text(tag,value,cls){return el(tag,value,cls)}
function card(x){const b=el('button',undefined,'rf-portal-reward-card');b.type='button';b.dataset.rewardId=x.id;b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-label',`${x.name||rfItemShort(x)}, ${x.tier||word('unknownTier')}, ${word('price')}: ${price(x)}`);
 const art=el('span',undefined,'rf-portal-reward-art'),icon=rfEntityIcon(x,'item','rf-portal-reward-icon');art.append(icon);const color=rfItemColor(x);const frameHex=rfItemFrameHex(x);if(frameHex){rfItemFrame(art,frameHex,true);art.style.setProperty('--reward-item-color',frameHex)}
 const title=text('strong',x.name||rfItemShort(x),'rf-portal-reward-name');title.title=x.name||rfItemShort(x);const meta=rfItemLabelNode('span',[x.tier||word('unknownTier'),color].filter(Boolean).join(' · '),x,'rf-portal-reward-tier');const cost=text('span',price(x),'rf-portal-reward-price');cost.title=word('price');
 const count=Array.isArray(x.interested)?new Set(x.interested.map(m=>m.userId).filter(Boolean)).size:Number.isInteger(x.interestedCount)&&x.interestedCount>=0?x.interestedCount:null;const demand=text('span',count===null?'':word('demand')+': ','rf-portal-reward-demand');if(count!==null)demand.append(rfWishDemandCount(count));if(x.wantedByMe){b.classList.add('is-wanted');demand.title=word('wanted');b.setAttribute('aria-label',b.getAttribute('aria-label')+', '+word('wanted'))}b.append(art,title,meta,cost,demand);b.onclick=()=>open(x.id);return b;
}
function hideDetails(restore=true){const id=triggerId;selected=null;triggerId=null;$('rfPortalRewardBody').replaceChildren();$('rfPortalRewardStatus').textContent='';if(dialog.open)dialog.close();if(restore&&available()&&id){const b=[...grid.querySelectorAll('[data-reward-id]')].find(n=>n.dataset.rewardId===id);b?.focus({preventScroll:true})}}
function clear(){hideDetails(false);view=null;owner=null;guild=null;role=null;shownCount=PAGE;visibleItems=[];shownData=null;shownPage=-1;shownLang='';grid.replaceChildren();panel.hidden=true;}
function updateDetails(){if(!selected||!dialog.open)return;const x=available()?visibleItems.find(i=>i.id===selected):null;if(!x){hideDetails(false);return}const body=$('rfPortalRewardBody'),peopleOpen=!!body.querySelector('.wish-people[open]'),wasCheck=document.activeElement?.type==='checkbox'&&body.contains(document.activeElement);$('rfPortalRewardName').textContent=x.name||rfItemShort(x);const content=catalogLine('item',x,false,true);body.replaceChildren(content);if(peopleOpen){const people=body.querySelector('.wish-people');if(people)people.open=true}if(wasCheck)body.querySelector('input[type="checkbox"]')?.focus({preventScroll:true});}
function open(id){if(!available()||catalogBusy||!visibleItems.some(x=>x.id===id))return;selected=triggerId=id;$('rfPortalRewardStatus').textContent='';dialog.showModal();updateDetails();$('rfPortalRewardClose').focus({preventScroll:true})}
function scrollLimit(){return Math.max(0,Number(grid.scrollHeight||0)-Number(grid.clientHeight||0))}
function range(){const n=Math.min(shownCount,visibleItems.length);$('rfPortalRewardsRange').textContent=n?`1–${n} / ${visibleItems.length}`:'0'}
function updateControls(){const max=scrollLimit(),pos=Number(grid.scrollTop||0);$('rfPortalRewardsPrev').disabled=pos<=2;$('rfPortalRewardsNext').disabled=shownCount>=visibleItems.length&&pos>=max-2;$('rfPortalRewardsControls').hidden=visibleItems.length===0;range()}
function appendMore(){if(!available()||shownCount>=visibleItems.length)return false;const start=shownCount;shownCount=Math.min(visibleItems.length,shownCount+PAGE);grid.append(...visibleItems.slice(start,shownCount).map(card));shownPage=shownCount;updateControls();return true}
function scrollShelf(direction){if(!available())return;let max=scrollLimit(),pos=Number(grid.scrollTop||0),child=grid.firstElementChild,step=Math.max(1,(child?.getBoundingClientRect?.().height||80)+6);if(direction>0&&pos>=max-2&&appendMore())max=scrollLimit();const target=Math.max(0,Math.min(max,pos+direction*step));if(typeof grid.scrollTo==='function')grid.scrollTo({top:target,behavior:'smooth'});else{grid.scrollTop=target;updateControls()}}
function draw(force=false){if(view&&!ownsScope()){clear();return}if(!available()){panel.hidden=true;if(selected)hideDetails(false);return}panel.hidden=false;const all=visibleItems;shownCount=Math.min(Math.max(PAGE,shownCount),Math.max(PAGE,all.length));
 if(force||shownData!==view||shownPage!==shownCount||shownLang!==lang()){const activeId=document.activeElement?.dataset?.rewardId,oldScroll=grid.scrollTop;grid.replaceChildren(...all.slice(0,shownCount).map(card));if(activeId)[...grid.querySelectorAll('[data-reward-id]')].find(n=>n.dataset.rewardId===activeId)?.focus({preventScroll:true});shownData=view;shownPage=shownCount;shownLang=lang();grid.scrollTop=oldScroll}
 for(const [id,key] of [['rfPortalRewardsPrev','previous'],['rfPortalRewardsNext','next'],['rfPortalRewardClose','close']]){$(id).setAttribute('aria-label',word(key));$(id).title=word(key)}$('rfPortalRewardsEmpty').textContent=all.length?'':word('empty');$('rfPortalRewardsEmpty').hidden=!!all.length;grid.hidden=!all.length;updateControls();updateDetails();
}
function accept(data){const m=myGuild();if(!current||current.role==='guest'||!m?.guildId||data?.guildId!==m.guildId||data?.role!==m.role||catalogGuildId!==m.guildId){clear();return}if(owner!==current||guild!==m.guildId||role!==m.role){clear();owner=current;guild=m.guildId;role=m.role}view=data;visibleItems=items(data);draw()}
$('rfPortalRewardsPrev').onclick=()=>scrollShelf(-1);$('rfPortalRewardsNext').onclick=()=>scrollShelf(1);grid.addEventListener('scroll',()=>{if(grid.scrollTop>0&&grid.scrollTop>=scrollLimit()-20)appendMore();updateControls()},{passive:true});if(typeof ResizeObserver!=='undefined')new ResizeObserver(updateControls).observe(grid);else window.addEventListener?.('resize',updateControls);$('rfPortalRewardClose').onclick=()=>hideDetails();dialog.addEventListener('cancel',e=>{e.preventDefault();hideDetails()});dialog.addEventListener('close',()=>{if(selected)hideDetails()});
const priorRender=renderCatalog;renderCatalog=function(...a){const result=priorRender(...a);accept(a[0]);return result};
const priorClear=catalogClear;catalogClear=function(...a){clear();return priorClear(...a)};
const priorGuild=renderGuilds;renderGuilds=function(...a){const result=priorGuild(...a);if(ownsScope())draw();else if(view)clear();return result};
const priorTab=switchDashboardTab;switchDashboardTab=function(...a){const result=priorTab(...a);draw();return result};
const priorMutate=catalogMutate;catalogMutate=function(action,payload,...a){const scope=owner,gid=guild,id=selected,fromDialog=action==='guildItemWish'&&dialog.open&&id===payload?.itemId;const result=priorMutate(action,payload,...a);if(!fromDialog)return result;return Promise.resolve(result).then(ok=>{if(available()&&scope===owner&&gid===guild&&id===selected&&dialog.open)$('rfPortalRewardStatus').textContent=word(ok?'saved':'saveFailed');return ok})};
if(typeof MutationObserver!=='undefined')new MutationObserver(records=>{if(records.some(r=>r.attributeName==='lang'||r.attributeName==='data-rf-portal-layout'))draw()}).observe(root,{attributes:true,attributeFilter:['lang','data-rf-portal-layout']});
if(catalogData)accept(catalogData);else clear();
})();
