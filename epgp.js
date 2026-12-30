(function(){
'use strict';
let scope=null,view=null,busy=false,plan=null,awardAttempt=null,adjustAttempt=null;
const panel=$('epgpPanel'),text=(node,s)=>window.RFLocale?.setText?window.RFLocale.setText(node,s):node.textContent=s;
const t=s=>window.RFLocale?.translate?.(s)||s;
const identity=()=>{const m=myGuild();return current?.userId&&m?{who:current,gid:m.guildId,role:m.role,member:m}:null};
const same=(a,b)=>a&&b&&a.who===b.who&&a.gid===b.gid&&a.role===b.role;
const status=(s,error=false)=>message(s,error,'epgpStatus');
const id=()=>crypto.randomUUID?.()||'epgp_'+Date.now()+'_'+Math.random().toString(36).slice(2);
const number=n=>Number(n).toLocaleString(window.RFLocale?.language||'ru',{maximumFractionDigits:4});
const errors={EPGP_DISABLED:'Новые выдачи EPGP недоступны: выберите режим добычи без DKP.',EPGP_CHANGED:'Данные EPGP изменились. Обновите список и повторите проверку.',EPGP_PENDING:'Сначала завершите незавершённую выдачу EPGP.',EPGP_NO_ELIGIBLE:'Нет допущенных участников.',EPGP_LIMIT:'Проверьте значения EP, GP и выбранных участников.',EPGP_INVALID:'Проверьте значения EP, GP и выбранных участников.',INVALID_CATALOG:'Предмет недоступен.',FORBIDDEN:'Недостаточно прав.'};
const uncertain='Результат не подтверждён. Не выдавайте предмет повторно; обновите список или повторите сохранение.';
function block(){
 $('epgpRefresh').disabled=busy;
 for(const n of $('epgpContent').querySelectorAll('button,input,select'))n.disabled=busy;
 if(!busy&&view){
  $('epgpConfirm').disabled=!plan||!$('epgpWinner').value;
  if(awardAttempt){$('epgpWinner').disabled=true;for(const node of $('epgpSettingsForm').querySelectorAll('button,input,select'))node.disabled=true;for(const node of $('epgpAdjustForm').querySelectorAll('button,input,select'))node.disabled=true;for(const node of $('epgpPreviewForm').querySelectorAll('button,input,select'))node.disabled=true}
  else if(adjustAttempt){for(const node of $('epgpAdjustForm').querySelectorAll('input,select'))node.disabled=true;for(const node of $('epgpPreviewForm').querySelectorAll('button,input,select'))node.disabled=true}const b=$('epgpAdjustForm').querySelector('button[type=submit]');text(b,adjustAttempt?'Завершить сохранение':'Сохранить изменение');
 }
}
function clear(){
 view=null;plan=null;awardAttempt=null;adjustAttempt=null;busy=false;scope=null;panel.hidden=true;panel.open=false;$('epgpContent').hidden=true;$('epgpPlan').hidden=true;$('epgpOpenSettings').hidden=true;
 for(const k of ['epgpRanking','epgpParticipants','epgpHistory','epgpPendingRows','epgpPlanRows','epgpWinner','epgpMember','epgpItem'])$(k).replaceChildren();
 status('');block()
}
function sync(){
 const n=identity();if(!same(n,scope)){clear();scope=n}else scope=n
 panel.hidden=!n||n.role!=='leader'&&!n.member.epgpEnabled;
 $('epgpOpenSettings').hidden=n?.role!=='leader';
 return n
}
function button(label,fn){const b=el('button',undefined,'compact');b.type='button';text(b,label);b.onclick=fn;return b}
function option(parent,value,label){const o=el('option');o.value=value;o.textContent=label;parent.append(o)}
function info(parent,s){const p=el('p',undefined,'hint');text(p,s);parent.append(p)}
function person(p){
 const row=el('div',undefined,'epgp-row'),name=el('strong',p.nickname),values=el('span','EP '+number(p.ep)+' · GP '+number(p.totalGp)+' · EP/GP '+number(p.priority),'epgp-values'),badge=el('span',undefined,'hint');
 text(badge,p.eligible?'Допущен':'Недостаточно EP');row.append(name,values,badge);return row
}
function invalidatePlan(){if(awardAttempt)return;plan=null;$('epgpPlan').hidden=true}
function draw(x){
 if(!same(scope,identity())||x.guildId!==scope.gid)return;
 view=x;scope.member.epgpEnabled=x.config.enabled;
 $('epgpContent').hidden=false;$('epgpSettings').hidden=!x.canManage;$('epgpEnabled').checked=x.config.enabled;
 $('epgpBase').value=x.config.baseGp;$('epgpMin').value=x.config.minEp;
 $('epgpActive').hidden=!x.config.enabled&&!x.pending?.length&&!x.history?.length;
 text($('epgpModeHint'),!x.config.enabled?'EPGP выключен.':x.lootMode==='free'?'EPGP включён.':'Новые выдачи EPGP недоступны: выберите режим добычи без DKP.');
 const canWrite=x.canManage&&x.config.enabled&&x.lootMode==='free'&&!x.pending?.length;
 $('epgpAdjust').hidden=!canWrite;$('epgpAward').hidden=!canWrite;
 const rank=$('epgpRanking');rank.replaceChildren(...x.rows.map(person));if(!x.rows.length)info(rank,'Нет записей EPGP.');
 const members=$('epgpMember');members.replaceChildren();for(const p of x.rows)option(members,p.userId,p.nickname);
 const items=$('epgpItem');items.replaceChildren();for(const i of x.items||[])option(items,i.id,[i.name,i.slot,i.tier].filter(Boolean).join(' · '));
 const participants=$('epgpParticipants');participants.replaceChildren();for(const p of x.rows){const label=el('label',undefined,'raid-roster-row'),checkbox=el('input');checkbox.type='checkbox';checkbox.value=p.userId;checkbox.onchange=()=>{if(participants.querySelectorAll('input:checked').length>60){checkbox.checked=false;status('Выберите не более 60 участников.',true)}invalidatePlan()};label.append(checkbox,document.createTextNode(p.nickname+' · '+number(p.priority)));participants.append(label)}
 const pending=$('epgpPendingRows');pending.replaceChildren();$('epgpPending').hidden=!x.canManage||!x.pending?.length&&!awardAttempt;
 for(const p of x.pending||[]){const c=el('div',undefined,'epgp-row');c.append(el('strong',p.nickname+' · '+p.itemName+' · '+number(p.gp)+' GP'),button('Завершить сохранение',async()=>{if(await window.RFDialog.ask(t('Перепроверить выдачу EPGP? Предмет повторно не передавайте.')))run('guildEpgpResume',{id:p.id,confirm:true})}),button('Отменить',async()=>{if(!(await window.RFDialog.ask(t('Предмет ещё не передавался? Отменить запись EPGP?'))))return;const reason=await window.RFDialog.input(t('Причина отмены или корректировки'),'');if(typeof reason==='string'&&reason.trim().length>=2)run('guildEpgpCancel',{id:p.id,reason,noItemDelivered:true,confirm:true})}));pending.append(c)}
 const history=$('epgpHistory');history.replaceChildren();
 for(const h of x.history||[]){const c=el('div',undefined,'epgp-row');const type=el('strong');text(type,({adjust:'Изменение',undo:'Обратная запись',award:'Выдача EPGP'})[h.type]||'—');c.append(type,el('span',h.nickname+' · EP '+number(h.ep)+' · GP '+number(h.gp)),el('span',h.reason||'','hint'));
  if(h.canUndo&&canWrite)c.append(button('Отмена изменения EP / GP',async()=>{const reason=await window.RFDialog.input(t('Причина отмены или корректировки'),'');if(typeof reason==='string'&&reason.trim().length>=2)run('guildEpgpUndo',{adjustmentId:h.id,reason,expectedRevision:view.revision,confirm:true})}));history.append(c)}
 if(!x.history?.length)info(history,'Нет записей EPGP.');
 if(awardAttempt&&x.history?.some(h=>h.id===awardAttempt.requestId&&h.type==='award'))awardAttempt=null;
 if(awardAttempt&&x.pending?.some(p=>p.id===awardAttempt.requestId))awardAttempt=null; // canonical recovery row is sufficient
 if(awardAttempt){$('epgpPending').hidden=false;pending.append(button('Завершить сохранение',()=>run('guildEpgpAward',awardAttempt,true)))}
 if(adjustAttempt&&x.history?.some(h=>h.id===adjustAttempt.requestId&&h.type==='adjust'))adjustAttempt=null;
 plan=null;$('epgpPlan').hidden=true;block()
}
async function run(action,payload={},award=false){
 const n=sync();if(!n||busy||panel.hidden)return false;
 busy=true;block();status(action==='guildEpgpList'||action==='guildEpgpPreview'?'Загрузка…':'Сохраняем…');
 try{const x=await api(action,{token:token(),guildId:n.gid,...payload});if(!same(n,identity())||x.guildId!==n.gid)return false;
  busy=false;
  if(action==='guildEpgpPreview'){plan=x;paintPlan(x);status('');block();return true}
  if(action==='guildEpgpAward'){awardAttempt=null}
  if(action==='guildEpgpAdjust'){adjustAttempt=null;$('epgpReason').value='';$('epgpEpDelta').value='0';$('epgpGpDelta').value='0'}
  draw(x);status(action==='guildEpgpList'?'':'EPGP сохранён.');
  if(['guildEpgpAward','guildEpgpResume'].includes(action)){window.RFDirectAwardsChanged?.();window.RFHomeDkpChanged?.()}
  return true
 }catch(e){if(same(n,identity())){
  // Only definite rejections erase a new attempt; SERVER/NETWORK may have written a canonical intent.
  if(award&&['EPGP_CHANGED','EPGP_INVALID','EPGP_NO_ELIGIBLE','EPGP_LIMIT','EPGP_DISABLED','EPGP_PENDING','FORBIDDEN','INVALID_CATALOG'].includes(e?.code))awardAttempt=null;
  if(action==='guildEpgpAdjust'&&errors[e?.code])adjustAttempt=null;
  status(errors[e?.code]||uncertain,true)
 }return false}
 finally{if(same(n,identity())){busy=false;block()}}
}
function paintPlan(x){
 $('epgpPlan').hidden=false;$('epgpPlanItem').textContent=x.itemName+' · '+number(x.gp)+' GP';
 $('epgpPlanRows').replaceChildren(...x.rank.map(person));const winners=$('epgpWinner');winners.replaceChildren();
 if(x.leaders.length>1){const o=el('option');o.value='';text(o,'Выберите получателя.');winners.append(o)}
 for(const p of x.rank.filter(p=>x.leaders.includes(p.userId)))option(winners,p.userId,p.nickname);
 $('epgpConfirm').disabled=!winners.value
}
$('epgpWinner').onchange=()=>{$('epgpConfirm').disabled=busy||!$('epgpWinner').value};
$('epgpConfirm').onclick=async()=>{
 if(!plan||busy)return;
 if(awardAttempt){if(await window.RFDialog.ask(t('Перепроверить выдачу EPGP? Предмет повторно не передавайте.')))run('guildEpgpAward',awardAttempt,true);return}
 const p=plan,userId=$('epgpWinner').value;if(!p.leaders.includes(userId)||!(await window.RFDialog.ask(t('Фактическая передача выполнена? Сохранить выдачу EPGP и GP победителю?')))||p!==plan)return;
 awardAttempt={itemId:p.itemId,participants:p.participants,gp:p.gp,digest:p.digest,userId,requestId:id(),confirm:true};
 run('guildEpgpAward',awardAttempt,true)
};
$('epgpPreviewForm').onsubmit=e=>{
 e.preventDefault();if(busy||awardAttempt)return status(uncertain,true);
 const participants=[...$('epgpParticipants').querySelectorAll('input:checked')].map(n=>n.value);
 if(!participants.length)return status('Выберите хотя бы одного участника.',true);
 if(participants.length>60)return status('Выберите не более 60 участников.',true);
 invalidatePlan();run('guildEpgpPreview',{itemId:$('epgpItem').value,gp:Number($('epgpAwardGp').value),participants})
};
for(const name of ['epgpItem','epgpAwardGp'])$(name).oninput=invalidatePlan;
$('epgpAll').onclick=()=>{if(awardAttempt)return;for(const [i,n] of [...$('epgpParticipants').querySelectorAll('input')].entries())n.checked=i<60;invalidatePlan()};
$('epgpNone').onclick=()=>{if(awardAttempt)return;for(const n of $('epgpParticipants').querySelectorAll('input'))n.checked=false;invalidatePlan()};
$('epgpSettingsForm').onsubmit=e=>{e.preventDefault();if(!view||busy)return;run('guildEpgpSettings',{enabled:$('epgpEnabled').checked,baseGp:Number($('epgpBase').value),minEp:Number($('epgpMin').value),expectedRevision:view.revision,confirm:true})};
$('epgpAdjustForm').onsubmit=e=>{e.preventDefault();if(!view||busy)return;const p={userId:$('epgpMember').value,ep:Number($('epgpEpDelta').value),gp:Number($('epgpGpDelta').value),reason:$('epgpReason').value.trim(),expectedRevision:view.revision,confirm:true};
 if(adjustAttempt){run('guildEpgpAdjust',adjustAttempt);return}
 if(!p.reason||!p.ep&&!p.gp)return status('Проверьте значения EP, GP и выбранных участников.',true);
 adjustAttempt={...p,requestId:id()};run('guildEpgpAdjust',adjustAttempt)
};
$('epgpRefresh').onclick=()=>run('guildEpgpList');
panel.addEventListener('toggle',()=>{if(panel.open&&sync()&&!busy){if(!view)run('guildEpgpList');else if(view.lootMode!==myGuild()?.lootMode?.mode)draw({...view,lootMode:myGuild()?.lootMode?.mode||'dkp'})}});
$('epgpOpenSettings').onclick=()=>{switchDashboardTab('awards');panel.open=true;panel.scrollIntoView?.({block:'start'});if(!view&&!busy)run('guildEpgpList')};
const guild=renderGuilds;renderGuilds=function(...a){const r=guild(...a);sync();return r};
const auth=showAuth;showAuth=function(...a){clear();return auth(...a)};
const dashboard=showDashboard;showDashboard=function(...a){clear();return dashboard(...a)};
sync();
})();
