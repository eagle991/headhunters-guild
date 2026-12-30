(function(){
'use strict';
let active=null,dialog=null,title,copy,field,form,cancelBtn,okBtn;
const lang=()=>window.RFLocale?.language||document.documentElement.lang||'ru';
const labels={ru:['Подтверждение действия','Введите данные','Подтвердить','Отмена','Продолжить'],en:['Confirm action','Enter information','Confirm','Cancel','Continue'],de:['Aktion bestätigen','Eingabe erforderlich','Bestätigen','Abbrechen','Weiter'],fr:['Confirmer l’action','Saisir les informations','Confirmer','Annuler','Continuer']};
function t(v){if(typeof v!=='string')return v;const i={en:0,de:1,fr:2}[lang()];return i===undefined?v:window.RF_CONFIRM_TEXT?.[v]?.[i]??window.RFLocale?.translate(v)??v}
function node(tag,id){const n=document.createElement(tag);if(id)n.id=id;return n}
function snapshot(){try{const m=typeof myGuild==='function'?myGuild():null;return {who:typeof current==='undefined'?null:current,uid:typeof current==='undefined'?null:current?.userId,role:typeof current==='undefined'?null:current?.role,gid:m?.guildId||null,grole:m?.role||null,gstatus:m?.status||null}}catch{return null}}
function unchanged(a,b){return !!a&&!!b&&a.who===b.who&&a.uid===b.uid&&a.role===b.role&&a.gid===b.gid&&a.grole===b.grole&&a.gstatus===b.gstatus}
function settle(value){
 const p=active;if(!p)return;active=null;
 const valid=unchanged(p.scope,snapshot())&&(p.task||!p.origin||p.origin===document.body||p.origin.isConnected!==false);
 if(dialog.open)dialog.close();
 try{if(p.origin?.isConnected!==false)p.origin?.focus?.({preventScroll:true})}catch{}
 p.resolve(valid?value:p.cancel)
}
async function taskConfirm(p){
 if(!p||p.phase==='running')return;
 if(p.phase==='done'){settle(p.ok);return}
 // A catalog row can be redrawn while the question is open. The caller revalidates the
 // exact record immediately before mutation; the account and guild must still match.
 if(!unchanged(p.scope,snapshot())){settle(false);return}
 p.phase='running';cancelBtn.hidden=true;okBtn.disabled=true;copy.setAttribute('aria-live','polite');copy.setAttribute('aria-busy','true');copy.textContent=p.task.pending;title.textContent=p.task.pendingTitle;
 let result;try{result=await p.task.run()}catch{result={ok:false,message:p.task.unknown}}
 if(active!==p)return;
 if(!unchanged(p.scope,snapshot())){settle(false);return}
 p.phase='done';p.ok=result?.ok===true;title.textContent=p.ok?p.task.successTitle:p.task.failureTitle;copy.textContent=result?.message||p.task.unknown;copy.setAttribute('aria-busy','false');okBtn.textContent=p.task.closeLabel;okBtn.disabled=false;okBtn.focus();
}
function make(){
 dialog=node('dialog','rfConfirmDialog');dialog.className='rf-confirm-dialog';dialog.setAttribute('aria-labelledby','rfConfirmTitle');dialog.setAttribute('aria-describedby','rfConfirmCopy');dialog.setAttribute('aria-modal','true');
 title=node('h3','rfConfirmTitle');copy=node('p','rfConfirmCopy');field=node('textarea','rfConfirmInput');field.rows=3;field.maxLength=2000;field.setAttribute('aria-describedby','rfConfirmCopy');form=node('div');const actions=node('div');actions.className='rf-confirm-actions';
 cancelBtn=node('button');cancelBtn.type='button';cancelBtn.className='compact';okBtn=node('button');okBtn.type='button';okBtn.className='primary';actions.append(cancelBtn,okBtn);form.append(field,actions);dialog.append(title,copy,form);document.body.append(dialog);
 cancelBtn.addEventListener('click',()=>{if(active?.phase!=='running')settle(active?.cancel)});okBtn.addEventListener('click',()=>{if(active?.task)taskConfirm(active);else if(active)settle(active.input?field.value:true)});
 dialog.addEventListener('cancel',e=>{e.preventDefault();if(active?.phase!=='running')settle(active?.cancel)});dialog.addEventListener('close',()=>{if(active&&!dialog.open)settle(active.cancel)});
}
function open(message,input=false,value='',task=null){
 const cancel=input?null:false;if(active)return Promise.resolve(cancel);
 if(!dialog)make();
 // Fail closed on old browsers rather than executing an action without consent.
 if(typeof dialog.showModal!=='function')return Promise.resolve(cancel);
 const l=labels[lang()]||labels.ru;
 cancelBtn.hidden=false;okBtn.disabled=false;copy.removeAttribute('aria-live');copy.removeAttribute('aria-busy');title.textContent=input?l[1]:l[0];copy.textContent=t(String(message??''));field.hidden=!input;field.disabled=!input;field.value=input?String(value??''):'';field.setAttribute('aria-label',l[1]);cancelBtn.textContent=l[3];okBtn.textContent=task?.confirmLabel||(input?l[4]:l[2]);
 return new Promise(resolve=>{active={resolve,cancel,input,scope:snapshot(),origin:document.activeElement,task,phase:'confirm'};try{dialog.showModal();if(input){field.focus();field.select?.()}else cancelBtn.focus()}catch{settle(cancel)}})
}
window.RFDialog=Object.freeze({ask:msg=>open(msg),input:(msg,value)=>open(msg,true,value),task:(msg,options)=>open(msg,false,'',options),t,isOpen:()=>!!active,cancel:()=>settle(active?.cancel)});
})();
