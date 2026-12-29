(function(){
'use strict';const modal=$('raidCorrectionDialog');
let scope=null,event=null,context=null,preview=null,boxes=new Map(),busy=false,rev=0;
const identity=()=>{const m=myGuild();return current?.userId&&m&&['leader','officer'].includes(m.role)?{who:current,gid:m.guildId,role:m.role}:null},same=(a,b)=>a&&b&&a.who===b.who&&a.gid===b.gid&&a.role===b.role;
const active=()=>same(scope,identity())&&!!event;
const errors={CORRECTION_FUNDS:'Недостаточно незарезервированных DKP. Можно выбрать исправление только посещаемости (если сохранение ещё не начато).',CORRECTION_STALE:'Состав или начисления изменились, откройте рейд заново.',CORRECTION_PENDING:'Сохранение уже начато. Проверьте незавершённое исправление и повторите его, не создавая новую правку.',CORRECTION_NO_PRICE:'У исторического рейда нет подтверждённой стоимости. Выберите только посещаемость.',CORRECTION_NO_CHANGE:'Состав не изменился.',CORRECTION_LEDGER:'Обнаружено расхождение в начислениях. Коррекция DKP недоступна.',INVALID_ROSTER:'Можно выбрать только участников исторического состава.',INVALID_REASON:'Укажите причину от 2 до 500 символов.',FORBIDDEN:'Недостаточно прав.'};
const status=(s,error=false)=>message(s,error,'raidCorrectionState'),fmt=n=>Number(n||0).toLocaleString('ru-RU',{maximumFractionDigits:2});
function reset(){rev++;scope=null;event=null;context=null;preview=null;boxes.clear();busy=false;$('raidCorrectionEditor').hidden=true;$('raidCorrectionResult').hidden=true;$('raidCorrectionMembers').replaceChildren();$('raidCorrectionChanges').replaceChildren();$('raidCorrectionReason').value='';$('raidCorrectionReason').disabled=false;$('raidCorrectionMode').value='attendance';$('raidCorrectionMode').disabled=false;$('raidCorrectionConfirm').disabled=true;$('raidCorrectionPreview').disabled=false;status('')}
function close(){reset();if(modal.open)modal.close()}
function invalidate(){preview=null;$('raidCorrectionResult').hidden=true;$('raidCorrectionConfirm').disabled=true}
function payload(){return {members:[...boxes].filter(([,b])=>b.checked).map(([id])=>id),mode:$('raidCorrectionMode').value,reason:$('raidCorrectionReason').value.trim()}}
function showPreview(p){
 preview=p;$('raidCorrectionResult').hidden=false;const root=$('raidCorrectionChanges');root.replaceChildren();
 const names=new Map((context.candidates||[]).map(x=>[x.userId,x.nickname]));
 root.append((window.RFLocale?.trackText||((x)=>x))(el('strong',p.mode==='dkp'?'Посещаемость + DKP':'Только посещаемость')),el('p','Причина: '+p.reason,'hint'));
 for(const d of p.deltas||[]){const basis={actual_credit:'фактически начислено',saved_bm:'сохранённый БМ',base_no_saved_bm:'БМ не был сохранён, базовая стоимость',base:'базовая стоимость',attendance_only:'без изменения DKP'}[d.basis]||'';root.append(el('p',(d.change==='added'?'Добавить: ':'Убрать: ')+(names.get(d.userId)||'Игрок')+' · '+(d.amount>0?'+':'')+fmt(d.amount)+' DKP'+(basis?' · '+basis:''),'hint'))}
 const bad=(p.funds||[]).filter(f=>!f.allowed);$('raidCorrectionFunds').textContent=bad.length?bad.map(f=>(names.get(f.userId)||'Игрок')+': нужно '+fmt(f.required)+', свободно '+fmt(f.available)+' DKP').join(' · '):context.pending?'Незавершённое сохранение: повторите прежнее подтверждение.':'Изменения вступят в силу только после подтверждения.';
 (window.RFLocale?window.RFLocale.setText($('raidCorrectionConfirm'),context.pending?'Завершить сохранение':'Подтвердить исправление'):$('raidCorrectionConfirm').textContent=context.pending?'Завершить сохранение':'Подтвердить исправление');$('raidCorrectionConfirm').disabled=busy||p.canApply===false;
}
function render(x){
 context=x;$('raidCorrectionTitle').textContent='Исправление состава: '+x.name;$('raidCorrectionEditor').hidden=!!x.pending;
 if(x.pending){showPreview({...x.pending,canApply:true});return}
 (window.RFLocale?window.RFLocale.setText($('raidCorrectionSnapshot'),x.snapshotKnown?'Список зафиксирован на момент отправки рейда.':'Исторического снимка состава нет. Доступны только ранее подтверждённые участники.'):$('raidCorrectionSnapshot').textContent=x.snapshotKnown?'Список зафиксирован на момент отправки рейда.':'Исторического снимка состава нет. Доступны только ранее подтверждённые участники.');
 const root=$('raidCorrectionMembers');root.replaceChildren();boxes.clear();for(const m of x.candidates){const label=el('label',undefined,'raid-correction-member'),b=el('input');b.type='checkbox';b.checked=x.before.includes(m.userId);b.setAttribute('aria-label',m.nickname);b.onchange=invalidate;boxes.set(m.userId,b);label.append(b,el('span',m.nickname+' · начислено '+fmt(m.creditedDkp)+' DKP'));root.append(label)}
}
async function request(action,data={}){
 const n=scope,id=event?.id,r=++rev;busy=true;for(const b of boxes.values())b.disabled=true;$('raidCorrectionMode').disabled=true;$('raidCorrectionReason').disabled=true;$('raidCorrectionPreview').disabled=true;$('raidCorrectionConfirm').disabled=true;
 try{const x=await api(action,{token:token(),guildId:n.gid,eventId:id,...data});if(r!==rev||!active()||x.guildId!==n.gid)return null;return x}
 catch(e){if(r===rev&&active())status(errors[e.code]||'Не удалось подтвердить результат. Откройте рейд заново: незавершённое исправление можно продолжить.',true);return null}
 finally{if(r===rev){busy=false;for(const b of boxes.values())b.disabled=false;$('raidCorrectionMode').disabled=false;$('raidCorrectionReason').disabled=false;$('raidCorrectionPreview').disabled=false;$('raidCorrectionConfirm').disabled=!preview||preview.canApply===false}}
}
window.RFOpenRaidCorrection=async r=>{const n=identity();if(!n||!r?.canCorrect)return;reset();scope=n;event=r;modal.showModal();status('Загружаем исторический состав…');const x=await request('raidCorrectionPreview');if(x){render(x.context);status('')}};
$('raidCorrectionMode').onchange=invalidate;$('raidCorrectionReason').oninput=invalidate;
$('raidCorrectionPreview').onclick=async()=>{if(!active()||busy)return;invalidate();const p=payload();if(p.reason.length<2||p.reason.length>500)return status(errors.INVALID_REASON,true);if(p.members.length>100)return status('Максимум 100 подтверждённых участников.',true);status('Проверяем состав и доступные DKP…');const x=await request('raidCorrectionPreview',p);if(x){context=x.context;if(context.pending)render(context);else showPreview(x.preview);status('')}};
$('raidCorrectionConfirm').onclick=async()=>{if(!active()||busy||!preview||preview.canApply===false||!(await window.RFDialog.ask(context.pending?window.RFDialog.t('Завершить ранее подтверждённое исправление?'):window.RFDialog.t('Подтвердить исправление состава')+(preview.mode==='dkp'?window.RFDialog.t(' и указанные изменения DKP'):window.RFDialog.t(' без изменения DKP'))+window.RFDialog.t('? История сохранится.'))))return;const p=context.pending?{}:payload(),digest=preview.digest;status('Сохраняем…');const x=await request('raidCorrectionApply',{...p,digest,confirm:true});if(x){close();await loadRaids();window.RFHomeDkpChanged?.();loadCatalog();$('memberDirectoryRefresh').onclick?.();$('weeklyRefresh').onclick?.();(window.RFLocale?window.RFLocale.setText($('raidState'),'Исправление состава сохранено.'):$('raidState').textContent='Исправление состава сохранено.')}else invalidate()};
$('raidCorrectionClose').onclick=close;modal.addEventListener('close',()=>{if(!modal.open)reset()});
const clear=clearRaid;clearRaid=function(...a){if(modal.open)close();return clear(...a)};const guilds=renderGuilds;renderGuilds=function(...a){const ret=guilds(...a);if(modal.open&&!active())close();return ret};
})();
