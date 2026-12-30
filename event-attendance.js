/* Local category/type filters for the already loaded, authorized attendance history. */
(function(){
'use strict';
const words={
 stats:['Статистика по категориям и типам','Attendance by category and type','Anwesenheit nach Kategorie und Typ','Assiduité par catégorie et type'],
 category:['Категория','Category','Kategorie','Catégorie'],type:['Тип мероприятия','Event type','Ereignistyp','Type d’événement'],all:['Все','All','Alle','Tous'],
 week:['Неделя','Week','Woche','Semaine'],month:['Месяц','Month','Monat','Mois'],year:['Год','Year','Jahr','Année'],
 events:['Мероприятий в выборке','Events in selection','Ereignisse in Auswahl','Événements sélectionnés'],
 player:['Игрок','Player','Spieler','Joueur'],present:['Был','Present','Anwesend','Présent'],absent:['Пропустил','Absent','Abwesend','Absent'],excused:['Уважительно','Excused','Entschuldigt','Excusé'],optional:['Вне зачёта: был','Optional: present','Optional: anwesend','Facultatif : présent'],percent:['Посещаемость','Attendance','Anwesenheit','Assiduité'],
 hint:['Учитываются только подтверждённые мероприятия выбранного периода. Уважительные, необязательные и неизвестные отсутствия не входят в процент. Фактическое участие вне зачёта видно отдельно.','Only confirmed events in the selected period count. Excused, optional and unknown absences are excluded from the percentage. Actual optional participation is shown separately.','Nur bestätigte Ereignisse des gewählten Zeitraums zählen. Entschuldigte, optionale und unbekannte Abwesenheiten fließen nicht in die Quote ein. Optionale tatsächliche Teilnahme ist separat sichtbar.','Seuls les événements confirmés de la période choisie comptent. Les absences excusées, facultatives et inconnues sont exclues du taux. La participation facultative réelle apparaît séparément.'],
 empty:['Нет известных участников в выбранных мероприятиях.','No known participants in selected events.','Keine bekannten Teilnehmer der Auswahl.','Aucun participant connu dans la sélection.']
};
const lang=()=>({ru:0,en:1,de:2,fr:3})[window.RFLocale?.language||document.documentElement.lang]??0,tr=k=>words[k]?.[lang()]||k,mk=(tag,cls,val)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(val!==undefined)n.textContent=String(val);return n};
function label(key,tag='span',cls=''){const n=mk(tag,cls,tr(key));n.dataset.ueAttendanceText=key;return n}
const category=r=>{const p=r.eventPolicy||{kind:'raid',customLabel:''};return p.kind==='custom'?'custom:'+String(p.customLabel||''):String(p.kind||'raid')};
function categoryTitle(k){return window.RFUniversalEvents?.title(k.startsWith('custom:')?{kind:'custom',customLabel:k.slice(7)}:{kind:k})||k}
function makeOption(value,text){const o=mk('option','',text);o.value=value;return o}
function stats(rows,viewer){const values=new Map();const get=m=>{if(typeof m?.userId!=='string')return null;if(!values.has(m.userId))values.set(m.userId,{id:m.userId,nickname:String(m.nickname||'—'),present:0,absent:0,excused:0,optional:0});return values.get(m.userId)};
 for(const r of rows){const seen=new Set();for(const m of r.present||[]){const x=get(m);if(!x||seen.has(x.id))continue;seen.add(x.id);x[r.eventPolicy?.attendanceCounted===false?'optional':'present']++}
  if(r.eventPolicy?.attendanceCounted===false)continue;
  for(const kind of ['absent','excused'])for(const m of r[kind]||[]){const x=get(m);if(!x||seen.has(x.id))continue;seen.add(x.id);x[kind]++}
 }
 return [...values.values()].sort((a,b)=>Number(b.id===viewer)-Number(a.id===viewer)||b.present-a.present||a.nickname.localeCompare(b.nickname))
}
let activeLocale=null,activeHost=null;
function render(host,rows,drawList,viewer){if(activeLocale)activeLocale.disconnect();if(activeHost)activeHost.disconnect();
 const details=mk('details','guild-card rf-event-attendance-tools'),head=label('stats','summary'),filters=mk('div','rf-event-attendance-filters'),cat=mk('select'),type=mk('select'),catLabel=mk('label'),typeLabel=mk('label'),summary=mk('div','rf-event-attendance-summary'),list=mk('div','guild-list');catLabel.append(label('category'),cat);typeLabel.append(label('type'),type);filters.append(catLabel,typeLabel);details.append(head,filters,label('hint','p','hint'),summary);host.replaceChildren(details,list);
 const categories=new Set(rows.map(category));function options(){const old=cat.value;cat.replaceChildren(makeOption('',tr('all')));for(const k of [...categories].sort((a,b)=>categoryTitle(a).localeCompare(categoryTitle(b))))cat.append(makeOption(k,categoryTitle(k)));cat.value=categories.has(old)?old:'';typeOptions()}
 function typeOptions(){const old=type.value,types=new Map();for(const r of rows)if((!cat.value||category(r)===cat.value)&&r.raidTypeId)types.set(String(r.raidTypeId),r.name);type.replaceChildren(makeOption('',tr('all')));for(const [id,n] of [...types].sort((a,b)=>String(a[1]).localeCompare(String(b[1]))))type.append(makeOption(id,n));type.value=types.has(old)?old:''}
 function draw(){const selection=rows.filter(r=>(!cat.value||category(r)===cat.value)&&(!type.value||String(r.raidTypeId)===type.value));summary.replaceChildren();if(details.open){const count=mk('p','hint');count.append(label('events'),document.createTextNode(': '+selection.length));summary.append(count);const people=stats(selection,viewer);if(!people.length)summary.append(label('empty','p','hint'));else{const wrap=mk('div','rf-event-attendance-tablewrap'),table=mk('table','rf-event-attendance-table'),thead=mk('thead'),header=mk('tr');for(const k of ['player','present','absent','excused','optional','percent'])header.append(label(k,'th'));thead.append(header);table.append(thead);const body=mk('tbody');for(const p of people){const row=mk('tr');if(p.id===viewer)row.classList.add('rf-event-attendance-own');const total=p.present+p.absent,percent=total?(Math.round(p.present*1000/total)/10).toLocaleString(window.RFLocale?.language||'ru')+'%':'—';row.append(mk('th','',p.nickname),mk('td','',p.present),mk('td','',p.absent),mk('td','',p.excused),mk('td','',p.optional),mk('td','',percent));body.append(row)}table.append(body);wrap.append(table);summary.append(wrap)}}
  list.replaceChildren();drawList(selection,list)
 }
 cat.onchange=()=>{type.value='';typeOptions();draw()};type.onchange=draw;details.ontoggle=()=>{if(!details.open){cat.value='';type.value='';typeOptions()}draw()};options();draw();
 activeLocale=new MutationObserver(()=>{if(!host.isConnected||!details.isConnected){activeLocale.disconnect();return}options();draw()});activeLocale.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});activeHost=new MutationObserver(()=>{if(!details.isConnected){activeLocale?.disconnect();activeHost?.disconnect();activeLocale=null;activeHost=null}});activeHost.observe(host,{childList:true});
}
function preset(kind){const d=new Date(Date.now()+10800000),y=d.getUTCFullYear(),m=d.getUTCMonth(),day=d.getUTCDate(),weekday=(d.getUTCDay()+6)%7,dayStart=Date.UTC(y,m,day),start=kind==='week'?dayStart-weekday*86400000:kind==='month'?Date.UTC(y,m,1):Date.UTC(y,0,1);const from=document.getElementById('raidAttendanceFrom'),to=document.getElementById('raidAttendanceTo'),go=document.getElementById('memberRaidHistory');if(!from||!to||!go)return;from.value=new Date(start).toISOString().slice(0,10);to.value=new Date(dayStart).toISOString().slice(0,10);go.click()}
const root=document.getElementById('memberRaidRows');if(root){const presets=mk('div','rf-event-attendance-presets guild-actions');for(const k of ['week','month','year']){const b=label(k,'button','compact');b.type='button';b.onclick=()=>preset(k);presets.append(b)}root.before(presets)}
new MutationObserver(()=>{for(const n of document.querySelectorAll('[data-ue-attendance-text]'))n.textContent=tr(n.dataset.ueAttendanceText)}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
window.RFEventAttendance={render,stats};
})();
