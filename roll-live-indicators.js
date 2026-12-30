/* Existing server snapshots only; do not infer a winner from a last bid or throw. */
(function(){
'use strict';
const words={
 lead:['Лидирует','Leading','Führt','En tête'],
 tied:['Лидеры (ничья)','Joint leaders (tie)','Führende (Gleichstand)','En tête (égalité)'],
 bid:['Последняя ставка','Latest bid','Letztes Gebot','Dernière enchère'],
 roll:['Последний действительный бросок','Latest valid roll','Letzter gültiger Wurf','Dernier lancer valide'],
 ownBid:['Ваша ставка не лидирует','Your bid is not leading','Dein Gebot führt nicht','Votre enchère n’est pas en tête'],
 ownRoll:['Ваш бросок не лидирует','Your roll is not leading','Dein Wurf führt nicht','Votre lancer n’est pas en tête'],
 excluded:['Исключена из результата','Excluded from result','Vom Ergebnis ausgeschlossen','Exclue du résultat'],
 priority:['Приоритетная группа','Priority group','Prioritätsgruppe','Groupe prioritaire'],
 normal:['Обычная группа','Regular group','Reguläre Gruppe','Groupe normal'],
 noBid:['Ставок пока нет','No bids yet','Noch keine Gebote','Aucune enchère'],
 noLead:['Нет допустимого лидера','No eligible leader','Kein zulässiger Führender','Aucun meneur admissible'],
 noRoll:['Нет действительных бросков','No valid rolls','Keine gültigen Würfe','Aucun lancer valide'],
 interval:['Интервал','Bid interval','Gebotsintervall','Intervalle des enchères'],
 minimum:['Минимальная ставка','Minimum bid','Mindestgebot','Enchère minimale'],
 deadline:['До окончания','Ends at','Endet um','Se termine à'],
 price:['Цена розыгрыша','Roll price','Wurfpreis','Prix du tirage'],
 free:['Бесплатно','Free','Kostenlos','Gratuit'],
 duration:['Длительность тура','Round duration','Rundendauer','Durée du tour'],
 participants:['Бросили','Rolled','Gewürfelt','Ont lancé'],
 minute:['мин','min','Min.','min'],
 groupMinimum:['Минимум для вашей группы','Minimum for your group','Mindestgebot deiner Gruppe','Minimum pour votre groupe'],
 factor:['Коэффициент','Multiplier','Faktor','Coefficient'],
 available:['Доступно для лота','Available for lot','Für Los verfügbar','Disponible pour le lot'],
 remaining:['Остаток','Remaining','Rest','Restant'],
 reserve:['Ваш резерв','Your reserve','Deine Reserve','Votre réserve'],
 diceAvailable:['Доступно для этого розыгрыша','Available for this roll','Für diesen Wurf verfügbar','Disponible pour ce tirage']
};
const lang=()=>({ru:0,en:1,de:2,fr:3})[window.RFLocale?.language||document.documentElement.lang]??0,tr=k=>words[k]?.[lang()]||k;
const mk=(tag,cls,val)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(val!==undefined)n.textContent=String(val);return n};
function label(key,cls='rf-roll-live-label'){const n=mk('span',cls,tr(key));n.dataset.rfRollLiveLabel=key;return n}
function resultLine(kind,key,people,details=[]){const row=mk('div','rf-roll-live-row rf-roll-live-'+kind);row.append(label(key));const values=mk('div','rf-roll-live-values');for(const p of people){const v=mk('div','rf-roll-live-person');v.append(mk('strong','rf-roll-live-nick',p.nickname),mk('strong','rf-roll-live-value',p.value));values.append(v)}if(details.length){const tags=mk('div','rf-roll-live-details');for(const d of details)tags.append(label(d,'rf-roll-live-detail'));values.append(tags)}row.append(values);return row}
function empty(key){const n=mk('div','rf-roll-live-empty');n.append(label(key));return n}
const amount=x=>Number(x).toLocaleString(window.RFLocale?.language||'ru',{maximumFractionDigits:2})+' DKP';
function formatted(type,value){
 const l=window.RFLocale?.language||document.documentElement.lang||'ru';
 if(type==='amount')return amount(value);
 if(type==='number')return Number(value).toLocaleString(l,{maximumFractionDigits:2});
 if(type==='minutes')return Number(value).toLocaleString(l,{maximumFractionDigits:2})+' '+tr('minute');
 if(type==='free')return tr('free');
 if(type==='time'){const d=new Date(Number(value));return Number.isFinite(d.getTime())?d.toLocaleString(l,{timeZone:'Europe/Moscow'})+' '+(l==='ru'?'МСК':'MSK'):'—'}
 return String(value)
}
function metaDatum(key,type,value){const n=mk('div','rf-roll-meta-datum'),v=mk('strong','rf-roll-meta-value',formatted(type,value));v.dataset.rfRollMetaType=type;v.dataset.rfRollMetaValue=String(value);n.append(label(key,'rf-roll-meta-label'),v);return n}
function auctionMeta(l){const n=mk('div','rf-roll-meta');n.append(metaDatum('interval','minutes',l.intervalMinutes),metaDatum('minimum','amount',l.minBid),metaDatum('deadline','time',l.endsAt));return n}
function diceMeta(c){const n=mk('div','rf-roll-meta');n.append(metaDatum('price',c.priceDkp>0?'amount':'free',c.priceDkp||0));const r=c.rounds?.at(-1);if(c.status==='open'&&r){if(Number.isFinite(r.startsAt)&&Number.isFinite(r.endsAt)&&r.endsAt>r.startsAt)n.append(metaDatum('duration','minutes',(r.endsAt-r.startsAt)/60000));n.append(metaDatum('deadline','time',r.endsAt),metaDatum('participants','raw',r.throws.length+' / '+r.eligibleCount))}return n}
function quoteValue(type,value){const n=mk('strong','rf-roll-quote-value',formatted(type,value));n.dataset.rfRollMetaType=type;n.dataset.rfRollMetaValue=String(value);return n}
function valueLine(key,value){const n=mk('p','hint rf-roll-value-line');n.append(label(key,'rf-roll-quote-label'),document.createTextNode(': '),quoteValue('amount',value));return n}
function quote(n,p,available,hasInput,invalid){const sig=JSON.stringify([p.amount,p.factor,p.cost,p.remaining,p.minimum,available,hasInput,invalid]);if(n.dataset.rfRollQuoteSignature===sig)return;n.dataset.rfRollQuoteSignature=sig;n.replaceChildren();const sep=t=>document.createTextNode(t),piece=(k,type,v,prefix='')=>{n.append(label(k,'rf-roll-quote-label'),sep(' '+prefix),quoteValue(type,v))};
 if(hasInput&&Number.isFinite(p.cost)){n.append(quoteValue('number',p.amount),sep(' × '),quoteValue('number',p.factor),sep(' = '),quoteValue('amount',p.cost),sep(' · '));piece('remaining','amount',p.remaining)}
 else{piece('groupMinimum','amount',p.minimum);n.append(sep(' · '));piece('factor','number',p.factor,'×');n.append(sep(' · '));piece('available','amount',available)}
 if(invalid){n.append(sep(' · '));piece('minimum','amount',p.minimum)}
}
function latestBid(bids){return (bids||[]).reduce((best,b)=>{if(!Number.isFinite(b?.at)||!Number.isFinite(b?.amount)||typeof b.nickname!=='string')return best;return !best||b.at>=best.at?b:best},null)}
function auction(l,viewer,canonical){
 const panel=mk('section','rf-roll-live-summary rf-auction-live-summary'),bids=Array.isArray(l.bids)?l.bids:[],last=latestBid(bids),lead=canonical&&typeof canonical.nickname==='string'&&Number.isFinite(canonical.amount)?canonical:null;
 if(lead)panel.append(resultLine('leader','lead',[{nickname:lead.nickname,value:amount(lead.amount)}],[lead.priority?'priority':'normal']));else panel.append(empty(bids.length?'noLead':'noBid'));
 if(last)panel.append(resultLine('latest','bid',[{nickname:last.nickname,value:amount(last.amount)}],last.excluded===true?['excluded']:[]));
 if(lead&&lead.userId!==viewer&&bids.some(b=>b.userId===viewer))panel.append(label('ownBid','rf-roll-live-own'));
 return panel
}
function dice(c,viewer){
 const r=c.rounds?.at(-1),summary=c.currentRoundSummary;if(c.status!=='open'||!r||!summary||summary.round!==r.number||!Array.isArray(summary.leaders))return null;
 const valid=t=>t&&typeof t.nickname==='string'&&typeof t.userId==='string'&&Number.isInteger(t.value)&&t.value>=1&&t.value<=100&&r.throws.some(q=>q.userId===t.userId&&q.value===t.value&&q.excluded!==true);
 const leaders=summary.leaders.filter(valid),latest=valid(summary.latest)?summary.latest:null,panel=mk('section','rf-roll-live-summary rf-dice-live-summary');
 if(leaders.length)panel.append(resultLine('leader',leaders.length>1?'tied':'lead',leaders.map(t=>({nickname:t.nickname,value:t.value}))));else panel.append(empty('noRoll'));
 if(latest)panel.append(resultLine('latest','roll',[{nickname:latest.nickname,value:latest.value}]));
 if(leaders.length&&!leaders.some(t=>t.userId===viewer)&&r.throws.some(t=>t.userId===viewer&&t.excluded!==true))panel.append(label('ownRoll','rf-roll-live-own'));
 return panel
}
new MutationObserver(()=>{for(const n of document.querySelectorAll('[data-rf-roll-live-label]'))n.textContent=tr(n.dataset.rfRollLiveLabel);for(const n of document.querySelectorAll('[data-rf-roll-meta-type]'))n.textContent=formatted(n.dataset.rfRollMetaType,n.dataset.rfRollMetaValue)}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
window.RFRollLiveIndicators={auction,dice,auctionMeta,diceMeta,quote,valueLine};
})();
