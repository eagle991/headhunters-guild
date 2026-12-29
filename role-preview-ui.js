(function(){
'use strict';
const nav=$('adminManagementTab')?.parentElement;
if(!nav)return;
const roles=[['guest','Гость'],['player','Игрок'],['officer','Офицер / модератор'],['leader','Глава гильдии']];
const btn=(window.RFLocale?.trackText||((x)=>x))(el('button','Просмотр ролей','compact'));btn.type='button';btn.id='adminRolePreview';btn.setAttribute('aria-haspopup','dialog');nav.append(btn);
const dialog=el('dialog',undefined,'role-preview-dialog');dialog.setAttribute('aria-labelledby','rolePreviewTitle');
const head=el('div',undefined,'role-preview-head'),title=(window.RFLocale?.trackText||((x)=>x))(el('h3','Предпросмотр сайта'));title.id='rolePreviewTitle';
const close=(window.RFLocale?.trackText||((x)=>x))(el('button','Выйти из предпросмотра ×','compact'));close.type='button';head.append(title,close);
const info=(window.RFLocale?.trackText||((x)=>x))(el('p','Это демонстрация интерфейса на вымышленных данных. Ваш аккаунт и реальные права не меняются. Запись в базу отключена.','hint'));
const tabs=el('div',undefined,'role-preview-tabs');(window.RFLocale?window.RFLocale.setAttr(tabs,'aria-label','Выберите роль'):tabs.setAttribute('aria-label','Выберите роль'));const frame=el('iframe',undefined,'role-preview-frame');(window.RFLocale?window.RFLocale.setAttr(frame,"title",'Предпросмотр интерфейса выбранной роли'):frame.title='Предпросмотр интерфейса выбранной роли');frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('referrerpolicy','no-referrer');
const roleButtons=new Map();
function select(role){
 if(current?.role!=='admin'||!roleButtons.has(role))return;
 for(const [key,b] of roleButtons){b.classList.toggle('active',key===role);b.setAttribute('aria-pressed',String(key===role))}
 const theme=document.documentElement.getAttribute('data-portal-theme')||'comic-blue';
 frame.src='role-preview.html?role='+encodeURIComponent(role)+'&theme='+encodeURIComponent(theme);
 frame.title='Предпросмотр: '+roles.find(x=>x[0]===role)[1];
}
for(const [key,label] of roles){const b=el('button',label,'compact');b.type='button';b.setAttribute('aria-pressed','false');b.onclick=()=>select(key);roleButtons.set(key,b);tabs.append(b)}
dialog.append(head,info,tabs,frame);document.body.append(dialog);
function stop(){if(dialog.open)dialog.close();frame.src='about:blank'}
close.onclick=stop;dialog.addEventListener('close',()=>{frame.src='about:blank'});
btn.onclick=()=>{if(current?.role!=='admin'||dialog.open)return;dialog.showModal();select('guest')};
const oldClear=clearAdmin;clearAdmin=function(...args){stop();return oldClear(...args)};
})();
