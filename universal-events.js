/* Display categories and explicit template policy; stable existing raid IDs remain authoritative. */
(function(){
'use strict';
const words={
 kind:['Категория мероприятия','Event category','Ereigniskategorie','Catégorie d’événement'],
 raid:['Рейд','Raid','Raid','Raid'],pvp:['PvP','PvP','PvP','PvP'],siege:['Осады','Sieges','Belagerungen','Sièges'],worldBoss:['Мировой босс','World boss','Weltboss','Boss mondial'],gathering:['Сбор ресурсов','Gathering','Sammeln','Collecte'],crafting:['Ремесло','Crafting','Handwerk','Artisanat'],training:['Тренировка','Training','Training','Entraînement'],custom:['Своя категория','Custom category','Eigene Kategorie','Catégorie personnalisée'],
 customLabel:['Название своей категории','Custom category name','Eigener Kategoriename','Nom de catégorie personnalisée'],
 count:['Учитывать в посещаемости','Count in attendance','Bei Anwesenheit berücksichtigen','Compter dans l’assiduité'],
 note:['Если выключить, состав и история сохранятся, но участие и пропуски не повлияют на процент посещаемости. DKP задаются отдельно; 0 означает без начисления.','If disabled, the roster and history are retained but presence and absences do not affect attendance percentage. DKP are separate; 0 means no award.','Wenn deaktiviert, bleiben Aufstellung und Verlauf erhalten, aber Anwesenheit und Fehlen ändern die Quote nicht. DKP sind getrennt; 0 bedeutet keine Vergabe.','Si désactivé, la liste et l’historique sont conservés sans effet sur le taux de présence. Les DKP sont distincts ; 0 signifie aucune attribution.'],
 optional:['Не учитывается в посещаемости','Not counted in attendance','Nicht für Anwesenheit gewertet','Non compté dans l’assiduité'],
 zero:['Без начисления DKP','No DKP award','Keine DKP-Vergabe','Sans attribution de DKP'],
 zeroConfirm:['Подтвердить состав','Confirm roster','Aufstellung bestätigen','Confirmer la liste'],
 zeroFinish:['Завершить подтверждение','Finish confirmation','Bestätigung abschließen','Terminer la confirmation'],
 zeroQuestion:['Подтвердить фактический состав без начисления DKP?','Confirm actual roster without awarding DKP?','Tatsächliche Aufstellung ohne DKP-Vergabe bestätigen?','Confirmer la liste réelle sans attribuer de DKP ?'],
 zeroSaved:['Мероприятие подтверждено без начисления DKP.','Event confirmed without awarding DKP.','Ereignis ohne DKP-Vergabe bestätigt.','Événement confirmé sans attribution de DKP.'],
 zeroLootSaved:['Мероприятие подтверждено без начисления DKP, лут добавлен.','Event confirmed without DKP award; loot added.','Ereignis ohne DKP bestätigt; Beute hinzugefügt.','Événement confirmé sans DKP ; butin ajouté.'],
 zeroManual:['Ручной отчёт создан. Подтвердите фактический состав.','Manual report created. Confirm actual roster.','Manueller Bericht erstellt. Tatsächliche Aufstellung bestätigen.','Rapport manuel créé. Confirmez la liste réelle.'],
 name:['Название мероприятия','Event name','Ereignisname','Nom de l’événement'],
 cost:['DKP каждому участнику (0 — без начисления)','DKP per participant (0 — no award)','DKP pro Teilnehmer (0 — keine Vergabe)','DKP par participant (0 — aucune attribution)'],
 costPositive:['Очки DKP каждому участнику','DKP per participant','DKP pro Teilnehmer','DKP par participant'],
 create:['Создать мероприятие','Create event','Ereignis erstellen','Créer un événement']
};
const lang=()=>({ru:0,en:1,de:2,fr:3})[window.RFLocale?.language||document.documentElement.lang]??0,tr=k=>words[k]?.[lang()]||k,mk=(tag,cls,val)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(val!==undefined)n.textContent=val;return n};
const by=id=>document.getElementById(id),keys=['raid','pvp','siege','worldBoss','gathering','crafting','training','custom'],defaults={kind:'raid',customLabel:'',attendanceCounted:true};
function label(key,tag='span',cls=''){const n=mk(tag,cls,tr(key));n.dataset.ueText=key;return n}
function title(policy){const p=policy||defaults;return p.kind==='custom'&&typeof p.customLabel==='string'&&p.customLabel?p.customLabel:tr(keys.includes(p.kind)?p.kind:'raid')}
function badge(policy,force=false){const p=policy||defaults;if(!force&&p.kind==='raid'&&p.attendanceCounted!==false)return null;const n=mk('span','rf-universal-event-badge');const k=mk('span','rf-universal-event-kind',title(p));k.dataset.ueKind=p.kind||'raid';k.dataset.ueCustom=p.customLabel||'';n.append(k);if(p.attendanceCounted===false)n.append(label('optional','small','rf-universal-event-optional'));return n}
function putBadge(host,policy,force=false){const n=badge(policy,force);if(n)host.append(n);return host}
function option(t,base){const o=mk('option','',base);o.value=t.id;const p=t.eventPolicy||defaults;if(p.kind!=='raid'||p.attendanceCounted===false){o.dataset.ueOptionBase=base;o.dataset.ueKind=p.kind;o.dataset.ueCustom=p.customLabel||'';o.dataset.ueOptional=String(p.attendanceCounted===false);o.textContent='['+title(p)+'] '+base+(p.attendanceCounted===false?' · '+tr('optional'):'')}return o}
let role=null,field=null,choose=null,custom=null,customRow=null,count=null,cost=null,bm=null;
function setup(){const form=by('raidCatalogForm');if(!form)return;cost=by('raidCost');bm=by('raidBmBonus');field=mk('fieldset','rf-universal-event-policy');field.id='rfUniversalEventPolicy';choose=mk('select');choose.id='rfUniversalEventKind';for(const k of keys){const o=label(k,'option');o.value=k;choose.append(o)}const category=mk('label');category.append(label('kind'),choose);
 custom=mk('input');custom.id='rfUniversalEventCustom';custom.maxLength=60;customRow=mk('label');customRow.append(label('customLabel'),custom);
 count=mk('input');count.type='checkbox';count.id='rfUniversalEventAttendance';count.checked=true;const c=mk('label','rf-universal-event-check');c.append(count,label('count'));
 field.append(category,customRow,c,label('note','p','hint'));form.insertBefore(field,cost.closest('.rf-manage-field'));
 const nameLabel=form.querySelector('label[for=raidName]'),costLabel=form.querySelector('label[for=raidCost]');if(nameLabel){nameLabel.dataset.ueText='name';nameLabel.textContent=tr('name')}if(costLabel){costLabel.dataset.ueText='cost';costLabel.textContent=tr('cost')}
 choose.onchange=sync;cost.addEventListener('input',sync);sync()
}
function sync(){if(!field)return;const editable=role==='leader',isCustom=choose.value==='custom';field.hidden=!editable;field.disabled=!editable;customRow.hidden=!isCustom;custom.required=editable&&isCustom;if(!isCustom)custom.value='';const zero=cost.value!==''&&Number(cost.value)===0;if(zero)bm.checked=false;bm.disabled=zero}
function form(t,r){if(!field)setup();if(!field)return;role=r;const p=t?.eventPolicy||defaults;choose.value=keys.includes(p.kind)?p.kind:'raid';custom.value=p.customLabel||'';count.checked=p.attendanceCounted!==false;cost.min=role==='leader'||t?.dkp===0?'0':'1';const btn=by('raidTypeSave'),cl=document.querySelector('label[for=raidCost]');if(btn){if(!t){btn.dataset.ueText='create';btn.textContent=tr('create')}else delete btn.dataset.ueText}if(cl){cl.dataset.ueText=cost.min==='0'?'cost':'costPositive';cl.textContent=tr(cl.dataset.ueText)}sync()}
function payload(r){if(r!=='leader'||!field)return {};return {eventPolicy:{kind:choose.value,customLabel:choose.value==='custom'?custom.value.trim():'',attendanceCounted:count.checked}}}
function repaint(){for(const n of document.querySelectorAll('[data-ue-text]'))n.textContent=tr(n.dataset.ueText);for(const n of document.querySelectorAll('[data-ue-kind]')){const p={kind:n.dataset.ueKind,customLabel:n.dataset.ueCustom};if(n.dataset.ueOptionBase!==undefined)n.textContent='['+title(p)+'] '+n.dataset.ueOptionBase+(n.dataset.ueOptional==='true'?' · '+tr('optional'):'');else n.textContent=title(p)}}
new MutationObserver(repaint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
window.RFUniversalEvents={form,payload,badge,putBadge,option,label,title,text:tr};
setup();
})();
