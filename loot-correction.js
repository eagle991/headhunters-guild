(function(){
'use strict';
const rfUiParts=(node,parts,attr=null)=>{if(window.RFLocale?.bindFormat)return window.RFLocale.bindFormat(node,'uiParts',parts,attr);const value=parts.map(x=>String(x[1]??'')).join('');if(attr)node.setAttribute(attr,value);else node.textContent=value;return node};

let context=null,proposal=null,revision=0,busy=false;
const modal=$('lootCorrectionDialog'),identity=()=>{const m=myGuild();return current?.userId&&m&&['leader','officer'].includes(m.role)?{who:current,gid:m.guildId,role:m.role}:null},same=(a,b)=>a&&b&&a.who===b.who&&a.gid===b.gid&&a.role===b.role;
const date=t=>{const d=new Date(t);return Number.isFinite(d.getTime())?d.toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК':'Дата не указана'};
const num=n=>typeof n==='number'&&Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:2}):'—';
const state=(s,error=false)=>{const n=$('lootCorrectionState');if(window.RFLocale)window.RFLocale.setText(n,s);else n.textContent=s;n.classList.toggle('error',error)};
const actions={auction:['auctionCorrectionPreview','auctionCorrectionApply','lotId'],dice:['diceCorrectionPreview','diceCorrectionApply','contestId']};
const errors={CORRECTION_UNAVAILABLE:'Корректировка сейчас недоступна.',INVALID_CORRECTION_PARTICIPANT:'Участник недоступен для корректировки.',CORRECTION_CHANGED:'Результат изменился, обновите список.',SETTLEMENT_PENDING:'Выдача уже подтверждается; нельзя пересчитывать результат.',DICE_CORRECTION_STATE:'Корректировка сейчас недоступна.',DICE_CORRECTION_PARTICIPANT:'Участник недоступен для корректировки.',DICE_CORRECTION_FUNDS:'У нового победителя недостаточно свободных DKP. Изменения не внесены.',DICE_CORRECTION_STALE:'Результат изменился, обновите список.',FORBIDDEN:'Недостаточно полномочий.',INVALID_REASON:'Укажите причину от 2 до 500 символов.',INSUFFICIENT_DKP:'У следующего участника недостаточно свободных DKP. Изменения не внесены.',WINNER_INSUFFICIENT_DKP:'У следующего участника недостаточно свободных DKP. Изменения не внесены.',DICE_SETTLEMENT_PENDING:'Выдача уже подтверждается; нельзя пересчитывать результат.',AUCTION_SETTLEMENT_PENDING:'Выдача уже подтверждается; нельзя пересчитывать результат.',CORRECTION_STALE:'Результат изменился. Обновите список и выполните проверку повторно.',LOOT_CHANGED:'Результат изменился. Обновите список.',ALREADY_EXCLUDED:'Участник уже исключён.'};
function winnerParts(w,kind){if(!w)return [['ui','Нет подтверждаемого победителя']];const a=[w.nickname?['raw',String(w.nickname)]:['ui','Участник']];if(kind==='auction'){if(typeof w.amount==='number')a.push(['ui',' · ставка '],['raw',num(w.amount)+' DKP']);if(typeof w.cost==='number')a.push(['ui',' · к списанию '],['raw',num(w.cost)+' DKP'])}else{if(typeof w.value==='number')a.push(['ui',' · бросок '],['raw',num(w.value)]);if(typeof w.round==='number')a.push(['ui',' · тур '],['raw',w.round])}return a}
function active(){return context&&same(context.scope,identity())&&modal.open}
function invalidate(){proposal=null;$('lootCorrectionPreviewRows').replaceChildren();$('lootCorrectionApply').hidden=true;$('lootCorrectionApply').disabled=true}
function reset(){revision++;context=null;busy=false;invalidate();$('lootCorrectionTarget').replaceChildren();$('lootCorrectionReason').value='';(window.RFLocale?window.RFLocale.setText($('lootCorrectionPanelTitle'),'Корректировка результата'):$('lootCorrectionPanelTitle').textContent='Корректировка результата');state('')}
function close(){reset();if(modal.open)modal.close()}
function controls(){const okay=active()&&!busy;$('lootCorrectionPreview').disabled=!okay;$('lootCorrectionTarget').disabled=!okay;$('lootCorrectionReason').disabled=!okay;$('lootCorrectionApply').disabled=!okay||!proposal}
function open(kind,record,ops){
 const n=identity(),correction=record.correction;if(!n||ops.role!==n.role||ops.guildId!==n.gid||!correction?.canCorrect||!['pending','history'].includes(correction.mode)||ops.isBusy?.())return;
 const candidates=(correction.participants||[]).filter(p=>p?.userId&&!p.excluded);if(!candidates.length)return;
 reset();context={scope:n,kind,id:record.id,mode:correction.mode,ops,candidates};(window.RFLocale?window.RFLocale.setText($('lootCorrectionPanelTitle'),correction.mode==='history'?'Историческая пометка':'Исключить участника до выдачи'):$('lootCorrectionPanelTitle').textContent=correction.mode==='history'?'Историческая пометка':'Исключить участника до выдачи');
 rfUiParts($('lootCorrectionItem'),record.item?.name?[['raw',record.item.name]]:[['ui','Розыгрыш']]);
 (window.RFLocale?window.RFLocale.setText($('lootCorrectionHint'),correction.mode==='history'?'Выдача уже состоялась. Пометка сохранится в истории; получатель, выданный предмет и списанные DKP останутся прежними.':'Результат будет пересчитан сервером без исключённого участника. Предмет и DKP будут подтверждены отдельно обычной кнопкой выдачи.'):$('lootCorrectionHint').textContent=correction.mode==='history'?'Выдача уже состоялась. Пометка сохранится в истории; получатель, выданный предмет и списанные DKP останутся прежними.':'Результат будет пересчитан сервером без исключённого участника. Предмет и DKP будут подтверждены отдельно обычной кнопкой выдачи.');
 const sel=$('lootCorrectionTarget');for(const p of candidates){const o=el('option',p.nickname);o.value=p.userId;sel.append(o)}sel.value=candidates[0].userId;modal.showModal();controls()
}
function payload(){const userId=$('lootCorrectionTarget').value,reason=$('lootCorrectionReason').value.trim();if(!context?.candidates.some(p=>p.userId===userId)||reason.length<2||reason.length>500)return null;return {[actions[context.kind][2]]:context.id,userId,reason}}
function paint(x){
 const list=$('lootCorrectionPreviewRows'),kind=context.kind;list.replaceChildren();
 list.append(rfUiParts(el('p',undefined,'hint'),[['ui','Участник: '],['raw',x.nickname]]),rfUiParts(el('p',undefined,'hint'),[['ui','Причина: '],['raw',x.reason]]));
 if(x.mode==='history'){
  list.append(rfUiParts(el('strong'),[['ui','Фактическая выдача: '],...winnerParts(x.beforeWinner,kind)]),(window.RFLocale?.trackText||((x)=>x))(el('p','Получатель и DKP не изменятся. Будет добавлена только историческая отметка.','hint')));
 }else{
  list.append(rfUiParts(el('p'),[['ui','До корректировки: '],...winnerParts(x.beforeWinner,kind)]),rfUiParts(el('strong'),[['ui','После корректировки: '],...winnerParts(x.afterWinner,kind)]));
  if(kind==='auction'&&Number.isInteger(x.excludedBidCount))list.append(rfUiParts(el('p',undefined,'hint'),[['ui','Исключается ставок: '],['raw',x.excludedBidCount]]));
  if(kind==='dice'&&x.afterStatus==='open'){list.append((window.RFLocale?.trackText||((x)=>x))(el('p','Сервер откроет новый тур между указанными претендентами.','hint')));for(const p of x.nextRoundEligible||[])list.append(el('p',p.nickname,'hint'))}
  if(kind==='dice'&&x.afterStatus==='empty')list.append((window.RFLocale?.trackText||((x)=>x))(el('p','После исключения нет действующих претендентов.','hint')));
  list.append((window.RFLocale?.trackText||((x)=>x))(el('p','Предмет пока не выдан. Корректировка не списывает DKP за выдачу.','hint')));
 }
 (window.RFLocale?window.RFLocale.setText($('lootCorrectionApply'),x.mode==='history'?'Подтвердить историческую пометку':'Подтвердить исключение'):$('lootCorrectionApply').textContent=x.mode==='history'?'Подтвердить историческую пометку':'Подтвердить исключение');$('lootCorrectionApply').hidden=false
}
async function preview(){
 if(!active()||busy)return;invalidate();const p=payload();if(!p){state('Выберите участника и укажите причину от 2 до 500 символов.',true);return}
 const c=context,r=++revision;busy=true;controls();state('Проверяем последствия…');
 try{const x=await api(actions[c.kind][0],{...p,token:token(),guildId:c.scope.gid});if(r!==revision||!active()||context!==c)return;
 if(x.guildId!==c.scope.gid||x[actions[c.kind][2]]!==c.id||x.userId!==p.userId||x.reason!==p.reason||x.mode!==c.mode||x.physicalDeliveryUnchanged!==true||typeof x.digest!=='string'||!x.digest)throw Error('CORRECTION_STALE');
 proposal={...p,digest:x.digest,mode:x.mode};paint(x);state('Проверьте итог и подтвердите только при согласии.')
 }catch(e){if(r===revision&&active())state(errors[e.code]||errors[e.message]||'Не удалось проверить результат. Обновите список и попробуйте снова.',true)}finally{if(r===revision){busy=false;controls()}}
}
async function apply(){
 if(!active()||busy||!proposal||context.ops.isBusy?.())return;const p=payload(),c=context,q=proposal;if(!p||p.userId!==q.userId||p.reason!==q.reason){invalidate();state('Проверьте изменённые данные снова.',true);controls();return}
 const question=q.mode==='history'?window.RFDialog.t('Сохранить историческую пометку? Фактическая выдача и DKP останутся неизменными.'):window.RFDialog.t('Исключить участника и пересчитать результат без подтверждения выдачи?');if(!(await window.RFDialog.ask(question)))return;
 const r=++revision;busy=true;controls();state('Сохраняем исправление…');let ok=false;try{ok=await c.ops.mutate(actions[c.kind][1],{...p,digest:q.digest,confirm:true},q.mode==='history'?'Историческая пометка сохранена. Выдача и DKP не изменены.':'Участник исключён. Итог пересчитан, проверьте нового победителя.')}catch(e){if(r===revision&&active())state(errors[e.code]||'Не удалось сохранить корректировку.',true)};
 if(r!==revision||!active()||context!==c)return;busy=false;if(ok){close();return}invalidate();state('Не удалось подтвердить результат. Обновите список и проверьте актуальные данные перед повтором.',true);controls()
}
$('lootCorrectionPreview').onclick=preview;$('lootCorrectionApply').onclick=apply;$('lootCorrectionClose').onclick=close;
$('lootCorrectionTarget').onchange=$('lootCorrectionReason').oninput=()=>{if(!busy){invalidate();state('');controls()}};modal.addEventListener('close',()=>{if(!modal.open)reset()});
function notes(root,kind,record){
 const c=record.correction;if(!c)return;
 if(c.winnerExcluded===true&&['settled','delivered'].includes(record.status))root.append((window.RFLocale?.trackText||((x)=>x))(el('p','Фактический получатель помечен как исключённый из исторического результата. Предмет и DKP не изменены.','loot-correction-mark')));
 if(c.entries?.length){const list=el('details',undefined,'loot-correction-history');list.append(rfUiParts(el('summary'),[['ui','Корректировки'],['raw',' ('+c.entries.length+')']]));for(const x of c.entries){const row=el('div',undefined,'loot-correction-entry');row.append(el('strong',x.nickname||'Участник'),rfUiParts(el('p',undefined,'hint'),[['ui',x.mode==='history'?'Историческая пометка':'Исключён до выдачи'],['raw',' · '+date(x.at)]]),rfUiParts(el('p',undefined,'hint'),[['ui','Причина: '],['raw',x.reason]]));if(x.mode==='pending')row.append(rfUiParts(el('p',undefined,'hint'),[['ui','После: '],...winnerParts(x.afterWinner,kind)]));else row.append((window.RFLocale?.trackText||((x)=>x))(el('p','Фактическая выдача и DKP сохранены.','hint')));list.append(row)}root.append(list)}
}
window.RFLootCorrection={mount(root,kind,record,ops){notes(root,kind,record);const n=identity(),c=record.correction;if(!n||ops.guildId!==n.gid||ops.role!==n.role||c?.canCorrect!==true||!['pending','history'].includes(c.mode)||!(c.participants||[]).some(p=>!p.excluded))return null;const b=(window.RFLocale?.trackText||((x)=>x))(el('button',c.mode==='history'?'Историческая пометка':'Исключить участника','compact loot-correction-action'));b.type='button';b.disabled=!!ops.isBusy?.();b.onclick=()=>open(kind,record,ops);root.append(b);return b}};
const priorClear=catalogClear;catalogClear=function(...a){if(modal.open)close();return priorClear(...a)};
const priorGuild=renderGuilds;renderGuilds=function(...a){const ret=priorGuild(...a);if(context&&!active())close();return ret};
})();
