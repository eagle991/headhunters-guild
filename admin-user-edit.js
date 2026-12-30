(function(){
'use strict';
let selected=null,scope=null,busy=false,attempt=null,dialog,form,identity,login,gameLabel,explain,fields,note,reason,confirm,submit,cancel,status,pendingInfo;
const tx=(n,s)=>{if(window.RFLocale?.setText)window.RFLocale.setText(n,s);else n.textContent=s;return n};
function e(tag,text,cls){const node=el(tag,undefined,cls);if(text!==undefined)tx(node,text);return node}
function raw(tag,value,cls){return el(tag,String(value??''),cls)}
function line(parent,label,value){parent.append(rfResidualParts(el('p',undefined,'hint'),[['ui',label],['raw',value||'—']]))}
function snapshot(){return current?.role==='admin'?current:null}
function live(){return scope&&scope===snapshot()&&selected}
function setStatus(s,error=false){tx(status,s);status.classList.toggle('error',error)}
function audit(parent,d){for(const [part,title] of [['before','До изменения: '],['after','После изменения: ']])if(d[part]){const group=e('div',undefined,'rf-admin-edit-audit'),head=e('strong',title);group.append(head);line(group,'Позывной: ',d[part].nickname);if(d[part].game)line(group,'Игра: ',d[part].game);line(group,'Примечание: ',d[part].note);parent.append(group)}}
function make(){
 dialog=e('dialog',undefined,'guild-card rf-admin-edit-dialog');dialog.id='rfAdminUserEditDialog';dialog.setAttribute('aria-labelledby','rfAdminUserEditTitle');
 const title=e('h3','Данные пользователя');title.id='rfAdminUserEditTitle';identity=raw('p','','rf-admin-edit-identity');login=e('p',undefined,'hint');pendingInfo=e('div',undefined,'rf-admin-edit-audit');
 form=e('form');fields=e('input');fields.id='rfAdminEditNickname';fields.required=true;fields.minLength=3;fields.maxLength=30;
 function label(text,node){const n=e('label',text);n.append(node);return n}
 const nicknameLabel=label('Отображаемый позывной',fields);
 explain=e('p','Логин и идентификатор аккаунта не меняются. Позывной используется на портале и в составе гильдии. На сайт входите прежним логином.','hint');
 const game=e('input');game.id='rfAdminEditGame';game.maxLength=80;gameLabel=label('Игра персонажа (не подтверждена)',game);
 note=e('textarea');note.id='rfAdminEditNote';note.maxLength=250;note.rows=2;
 const noteLabel=label('Служебное примечание администратора',note),warning=e('p','Только служебная информация. Не вводите пароли, документы или другие личные данные.','hint');
 reason=e('textarea');reason.id='rfAdminEditReason';reason.maxLength=500;reason.minLength=2;reason.required=true;reason.rows=2;
 const reasonLabel=label('Причина изменения',reason);
 confirm=e('input');confirm.id='rfAdminEditConfirm';confirm.required=true;confirm.maxLength=30;const confirmLabel=label('Введите текущий позывной для подтверждения',confirm);
 submit=e('button','Сохранить данные пользователя','primary');submit.type='submit';submit.id='rfAdminEditSave';
 cancel=e('button','Отмена','compact');cancel.type='button';cancel.onclick=()=>{if(!busy)close()};
 const actions=e('div',undefined,'guild-actions');actions.append(cancel,submit);status=e('p',undefined,'message');status.id='rfAdminEditStatus';status.setAttribute('role','status');
 form.append(nicknameLabel,explain,gameLabel,noteLabel,warning,reasonLabel,confirmLabel,actions,status);dialog.append(title,identity,login,pendingInfo,form);document.body.append(dialog);
 form.onsubmit=save;
 dialog.addEventListener('cancel',e=>{e.preventDefault();if(!busy)close()});
 dialog.addEventListener('close',()=>reset());
}
function reset(){selected=null;scope=null;busy=false;attempt=null;if(form){fields.value='';$('rfAdminEditGame').value='';note.value='';reason.value='';confirm.value='';status.textContent='';pendingInfo.replaceChildren();identity.textContent='';login.textContent=''}}
function close(){if(dialog?.open)dialog.close();reset()}
function lock(){
 const pending=!!selected?.adminEdit?.pending,readOnly=busy||pending||!!attempt;
 fields.disabled=readOnly;$('rfAdminEditGame').disabled=readOnly||!selected?.adminEdit?.character;note.disabled=readOnly;reason.disabled=readOnly;confirm.disabled=busy||!!attempt;
 submit.disabled=busy;cancel.disabled=busy;tx(submit,pending||attempt?'Завершить сохранение данных':'Сохранить данные пользователя')
}
function open(input){
 if(!snapshot()||adminBusy)return;const u=adminData?.users?.find(x=>x.userId===input.userId),meta=u?.adminEdit;
 if(!u||!meta||!meta.canEdit&&!meta.pending)return;
 if(!dialog)make();if(dialog.open)close();scope=snapshot();selected=u;attempt=null;busy=false;
 identity.textContent=u.nickname+' · '+u.userId+(u.accountOwnerNickname?' · '+u.accountOwnerNickname:'');
 rfResidualParts(login,[['ui',meta.character?'Неизменяемый идентификатор персонажа':'Неизменяемый логин / идентификатор'],['raw',': '+meta.loginHandle]]);tx(explain,meta.character?'Персонаж переключается из основного аккаунта. Его владелец и идентификатор не меняются.':'Логин и идентификатор аккаунта не меняются. Позывной используется на портале и в составе гильдии. На сайт входите прежним логином.');
 const data=meta.pending?.after||meta.fields;fields.value=data.nickname;$('rfAdminEditGame').value=data.game||'';gameLabel.hidden=!meta.character;note.value=data.note||'';reason.value=meta.pending?.reason||'';confirm.value='';
 pendingInfo.replaceChildren();if(meta.pending){pendingInfo.append(e('p','Есть незавершённое редактирование. Проверьте прежние и новые данные; повторите только сохранение.','hint'));audit(pendingInfo,meta.pending)}
 setStatus('');lock();dialog.showModal();(meta.pending?confirm:fields).focus()
}
const errors={ADMIN_EDIT_TAKEN:'Позывной уже занят или зарезервирован.',ADMIN_EDIT_CHANGED:'Данные изменились. Обновите список пользователей.',ADMIN_EDIT_PENDING:'Есть незавершённое редактирование. Проверьте прежние и новые данные; повторите только сохранение.',ADMIN_EDIT_INVALID:'Проверьте позывной, игру, причину и примечание.',INVALID:'Проверьте позывной, игру, причину и примечание.',FORBIDDEN:'Недостаточно прав или неверное подтверждение.'};
async function save(evt){
 evt.preventDefault();if(!live()||busy||adminBusy)return;
 const u=selected,who=scope,meta=u.adminEdit;
 if(!attempt){
  if(confirm.value!==u.nickname){setStatus(errors.FORBIDDEN,true);return}
  if(meta.pending)attempt={action:'adminUserEditResume',payload:{userId:u.userId,intentId:meta.pending.id,confirm:u.nickname}};
  else{const values={nickname:fields.value.trim(),game:meta.character?$('rfAdminEditGame').value.trim():'',note:note.value.trim()};
   if(values.nickname.length<3||values.nickname.length>30||reason.value.trim().length<2||meta.character&&values.game.length<2){setStatus(errors.ADMIN_EDIT_INVALID,true);return}
   attempt={action:'adminUserEdit',payload:{userId:u.userId,fields:values,reason:reason.value.trim(),expectedRevision:meta.revision,requestId:crypto.randomUUID?.()||'admin_'+Date.now()+'_'+Math.random().toString(36).slice(2),confirm:u.nickname}}
  }
 }
 const req=attempt,rev=++adminRevision;adminReadPromise=null;adminBusy=true;busy=true;$('adminRefresh').disabled=true;lock();setStatus('Сохраняем…');
 try{
  const x=await api(req.action,{...req.payload,token:token()});if(who!==snapshot()||rev!==adminRevision)return;
  adminData=x;adminBusy=false;renderAdmin();if(myGuild()?.name===u.guild){loadGuilds();if(catalogData){catalogDirty=true;catalogRevision++}}message('Данные пользователя сохранены в журнале.',false,'adminState');window.RFAdminJournalChanged?.();close()
 }catch(err){
  if(who===snapshot()&&rev===adminRevision&&dialog?.open){if(['FORBIDDEN','EXPIRED'].includes(err?.code)){close();clearAdmin();switchDashboardTab('character');return}if(errors[err?.code])attempt=null;setStatus(errors[err?.code]||'Не удалось подтвердить сохранение. Повторите тот же запрос или обновите список.',true)}
 }finally{if(who===snapshot()&&rev===adminRevision){adminBusy=false;busy=false;$('adminRefresh').disabled=false;if(dialog?.open)lock()}}
}
window.RFAdminUserEdit={open,audit};
const clear=clearAdmin;clearAdmin=function(...a){close();return clear(...a)};
})();
