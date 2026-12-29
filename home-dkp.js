(function(){
'use strict';
const rfResidualParts=(node,parts,attr=null)=>{if(window.RFLocale?.bindFormat)return window.RFLocale.bindFormat(node,'uiParts',parts,attr);const value=parts.map(x=>String(x[1]??'')).join('');if(attr)node.setAttribute(attr,value);else node.textContent=value;return node};
let scope=null,view=null,headerBalance=null,revision=0,loading=false,flight=null,lastPoll=0,dirty=true,dirtyEpoch=0,staleRetryEpoch=-1,latestAuctionAt=0,lastAuctionSignature=null,rowSignature=null,refreshTimer=null,expanded=new Set(),limits=new Map();
const REENTRY_MS=300000;
const identity=()=>{const m=myGuild();return current?.userId&&m?{who:current,gid:m.guildId,uid:current.userId,role:m.role}:null};
const same=(a,b)=>!a&&!b||!!a&&!!b&&a.who===b.who&&a.gid===b.gid&&a.uid===b.uid&&a.role===b.role;
const visible=()=>!$('dashboard').hidden&&(!$('homePanel').hidden||!$('dkpPanel').hidden)&&!document.hidden;
const money=x=>typeof x==='number'&&Number.isFinite(x)?x.toLocaleString('ru-RU',{maximumFractionDigits:2})+' DKP':'—';
const date=t=>{const d=new Date(t||'');return Number.isFinite(d.getTime())?d.toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК':'Дата не указана'};
function info(s){$('homeDkpState').textContent=s;$('homeDkpGuildState').textContent=s}
function personal(x){$('homeDkpBalance').textContent=money(x?.balance);$('homeDkpAvailable').textContent=money(x?.available);$('homeDkpReserved').textContent=money(x?.reserved);if(x&&Object.prototype.hasOwnProperty.call(x,'spent'))$('homeDkpSpent').textContent=money(x.spent);headerBalance=x?.balance??null;window.RFHeaderMetrics?.()}
window.RFHeaderBalance=()=>scope&&same(scope,identity())?headerBalance:null;
function clear(){revision++;scope=null;view=null;loading=false;flight=null;lastPoll=0;dirty=true;dirtyEpoch++;staleRetryEpoch=-1;latestAuctionAt=0;lastAuctionSignature=null;rowSignature=null;if(refreshTimer!==null)clearTimeout(refreshTimer);refreshTimer=null;expanded.clear();limits.clear();personal(null);$('homeDkpSpent').textContent='—';$('homeDkpGuildRows').replaceChildren();$('homeDkpGuild').hidden=true;$('homeDkpPersonal').hidden=true;$('homeDkpRefresh').disabled=false;$('homeDkpGuildRefresh').disabled=false;info('')}
function sync(){const n=identity();if(!same(n,scope)){clear();scope=n}
 if(n){$('homeDkpPersonal').hidden=false;$('homeDkpGuild').hidden=false;$('homeDkpRefresh').disabled=loading;$('homeDkpGuildRefresh').disabled=loading}
 else if(current&&current.role!=='guest'){$('homeDkpPersonal').hidden=false;$('homeDkpRefresh').disabled=true;(window.RFLocale?window.RFLocale.setText($('homeDkpState'),guildData?'Баланс DKP доступен участникам активной гильдии.':'Загружаем DKP…'):$('homeDkpState').textContent=guildData?'Баланс DKP доступен участникам активной гильдии.':'Загружаем DKP…')}
 return scope
}
function historyLine(h){const row=el('div',undefined,'home-dkp-history');if(h.kind==='adjustment')row.append(el('p','Прочее списание / корректировка · '+money(h.amount)+' · '+date(h.date),'hint'));
 else{const item={id:h.itemId,name:h.itemName,slot:h.slot,tier:h.tier,colorLabel:h.colorLabel},name=rfItemShort(item);row.append(rfEntityTitle((h.kind==='auction'?'Аукцион':h.kind==='dice'?'Кубик':'Ручная выдача')+' · '+name+' · '+money(h.amount)+' · '+date(h.date),item,'item','hint'));const b=window.RFItemOwnersButton?.(item);if(b)row.append(b)}return row}
function drawRows(){const body=$('homeDkpGuildRows');body.replaceChildren();if(!view)return;
 for(const r of view.rows||[]){const tr=el('tr'),nick=el('td');nick.append(memberLink(r.nickname,r.userId));tr.append(nick,el('td',money(r.balance)),el('td',money(r.available)),el('td',money(r.reserved)),el('td',money(r.spent)),el('td',money(r.adjustments)));
  const h=r.history||[],btn=el('button',expanded.has(r.userId)?'Свернуть':'История ('+h.length+')','compact dkp-history-link');btn.type='button';btn.setAttribute('aria-expanded',String(expanded.has(r.userId)));btn.onclick=()=>{if(expanded.has(r.userId))expanded.delete(r.userId);else expanded.add(r.userId);drawRows()};const cell=el('td');cell.append(btn);tr.append(cell);body.append(tr);
  if(expanded.has(r.userId)){const details=el('tr',undefined,'home-dkp-detail'),td=el('td');td.colSpan=7;const list=el('div',undefined,'home-dkp-history'),limit=limits.get(r.userId)||40;for(const x of h.slice(0,limit))list.append(historyLine(x));if(!h.length)list.append((window.RFLocale?.trackText||((x)=>x))(el('p','Подтверждённых списаний нет.','hint')));
   if(h.length>limit){const more=rfResidualParts(el('button',undefined,'compact'),[['ui',"Показать ещё"],['raw'," ("],['raw',h.length-limit],['raw',")"]]);more.type='button';more.onclick=()=>{limits.set(r.userId,limit+40);drawRows()};list.append(more)}
   if(r.pendingDebits>0)list.append(rfResidualParts(el('p',undefined,'hint'),[['ui',"Списание в процессе подтверждения: "],['raw',money(r.pendingDebits)],['ui'," (не включено в потраченное)."]]));td.append(list);details.append(td);body.append(details)}
 }
}
function render(x){const n=scope;if(!n||!same(n,identity())||x.guildId!==n.gid||!Array.isArray(x.rows))return;const sig=JSON.stringify(x.rows);view=x;lastPoll=Date.now();dirty=false;
 const own=x.rows.find(r=>r.userId===n.uid);personal(own||{spent:null});if(sig!==rowSignature){rowSignature=sig;drawRows()}info(own?'':'Данные о вашем DKP не найдены.');
}
// Full ledger/history is on-demand only. One flight per guild+identity; invalidations fully coalesce into one trailing read.
function schedule(){if(refreshTimer!==null||flight||!visible())return;const n=scope;refreshTimer=setTimeout(()=>{refreshTimer=null;if(same(n,identity())&&dirty&&visible())load(false,false)},0)}
function invalidate(){const n=sync();if(!n)return;dirty=true;dirtyEpoch++;schedule()}
function load(force=false,allowAge=true){
 const n=sync();if(!n||!visible())return;if(flight)return flight.promise;if(!force&&!dirty&&view&&(!allowAge||Date.now()-lastPoll<REENTRY_MS))return;
 loading=true;const rev=++revision,epoch=dirtyEpoch,mark={rev,promise:null};flight=mark;$('homeDkpRefresh').disabled=true;$('homeDkpGuildRefresh').disabled=true;info(view?'Обновляем DKP…':'Загружаем DKP…');let stale=false;
 mark.promise=(async()=>{try{const x=await api('guildDkpSummary',{token:token(),guildId:n.gid});if(rev===revision&&same(n,identity())&&x.guildId===n.gid){if(epoch!==dirtyEpoch){dirty=true;stale=true}else if(Number(x.serverTime||0)<latestAuctionAt){if(staleRetryEpoch!==epoch){staleRetryEpoch=epoch;dirty=true;stale=true}else{dirty=false;lastPoll=Date.now();info('Не удалось обновить. Показаны последние успешно полученные данные.')}}else render(x)}}
 catch(e){if(rev===revision&&same(n,identity())){if(['FORBIDDEN','NO_GUILD','EXPIRED'].includes(e?.code)){clear();return}if(epoch!==dirtyEpoch){dirty=true;stale=true}else{info(view?'Не удалось обновить. Показаны последние успешно полученные данные.':'Не удалось загрузить баланс. Обновите список.');lastPoll=Date.now();dirty=false}}}
 finally{if(flight===mark&&rev===revision){flight=null;loading=false;$('homeDkpRefresh').disabled=false;$('homeDkpGuildRefresh').disabled=false;if(stale)schedule()}}})();return mark.promise;
}
window.RFHomeDkpLoading=()=>{sync();if(current&&current.role!=='guest')info('Загружаем DKP…')};window.RFHomeDkpGuildFailed=()=>{if(current&&current.role!=='guest'){sync();info('Не удалось загрузить гильдию и DKP. Обновите список гильдий.')}};$('homeDkpRefresh').onclick=()=>load(true);$('homeDkpGuildRefresh').onclick=()=>load(true);
// Reuse the home/auction payload when already received. No additional auction query.
window.RFHomeDkpAuction=x=>{const n=sync();if(!n||x.guildId!==n.gid)return;const at=Number(x.serverTime||0);if(at<latestAuctionAt||view&&at<Number(view.serverTime||0))return;
 const prior=view?.rows?.find(r=>r.userId===n.uid),sig=JSON.stringify([x.balance,x.availableBalance,x.reserved]),changed=sig!==lastAuctionSignature,diff=!!prior&&(prior.balance!==x.balance||prior.available!==x.availableBalance||prior.reserved!==x.reserved);lastAuctionSignature=sig;if(changed||!prior)latestAuctionAt=at;if(changed||!prior||diff)personal({balance:x.balance,available:x.availableBalance,reserved:x.reserved});if(changed&&diff){invalidate();if(visible())info('Обновляем полную историю DKP…')}
};
window.RFHomeDkpChanged=invalidate;
const prevClear=clearHome;clearHome=function(...a){clear();return prevClear(...a)};
const prevHome=showHomeIdentity;showHomeIdentity=function(...a){const r=prevHome(...a);const n=sync(),bundle=guildData?.dkpSummary;if(guildData&&Object.prototype.hasOwnProperty.call(guildData,'dkpSummary'))delete guildData.dkpSummary;if(n&&bundle?.guildId===n.gid&&Array.isArray(bundle.rows)&&Number(bundle.serverTime||0)>=latestAuctionAt&&(!view||Number(bundle.serverTime||0)>=Number(view.serverTime||0))){if(!flight&&(!view||!dirty))render(bundle)}if(visible())load(false);return r};
const prevSwitch=switchDashboardTab;switchDashboardTab=function(...a){const r=prevSwitch(...a);if(['home','dkp'].includes(a[0])){sync();load(false)}return r};
// No interval for full DKP ledger. Refresh on real changes, manual request or return to stale view.
document.addEventListener('visibilitychange',()=>{if(visible())load(false)});
sync();if(visible())load(false);
})();
