/* Root-account email verification; staged actions never retry automatically or persist secrets. */
(()=>{'use strict';
const by=id=>document.getElementById(id),set=(n,s)=>window.RFLocale?window.RFLocale.setText(n,s):n.textContent=s;
const make=(tag,id,text,cls)=>{const n=document.createElement(tag);if(id)n.id=id;if(text!==undefined)set(n,text);if(cls)n.className=cls;return n};
const submitLabel=(form,s)=>set(form.querySelector('button[type="submit"]'),s);
const cap=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{16,128}$/.test(x);
const codeOk=s=>/^\d{8}$/.test(s);
const field=(id,label,type,auto,max)=>{const box=make('label',null),name=make('span',null,label),input=make('input',id);box.append(name,input);input.type=type;input.autocomplete=auto;input.maxLength=max;input.spellcheck=false;input.autocapitalize='none';return {box,input}};
const emailField=(id,label='Адрес электронной почты')=>field(id,label,'email','email',254);
const otpField=(id,label)=>{const f=field(id,label,'text','one-time-code',8);f.input.inputMode='numeric';f.input.pattern='[0-9]{8}';return f};
const btn=(id,label,cls='compact')=>{const b=make('button',id,label,cls);b.type='button';return b};
const status=(n,s,bad=false)=>{set(n,s);n.classList.toggle('error',bad)};
const sendNotice='Если данные подходят, код отправлен. Проверьте входящие и папку «Спам».';
const failText=e=>({EMAIL_REQUIRED:'Нужен код из подтверждённой электронной почты.',EMAIL_VERIFICATION:'Код неверен, истёк или больше не действует. Проверьте код либо начните заново.',EMAIL_DISABLED:'Подтверждение почты сейчас недоступно. Проверьте позже.',MAIL_UNAVAILABLE:'Не удалось подтвердить отправку. Попробуйте позже; повтор автоматически не выполняется.',AUTH:'Не удалось подтвердить пароль или данные аккаунта.',RATE:'Слишком много попыток. Попробуйте позже.',NETWORK:'Нет подтверждения от сервера. Не повторяйте действие сразу; проверьте почту и при необходимости начните заново.'}[e?.code]||failure(e));
const validEmail=x=>x.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
const reg=by('registerForm'),rec=by('recoverForm');
const createStage=(form,name,withEmail)=>{
 const submit=form.querySelector('button[type="submit"]'),draft=make('div',name+'Draft',undefined,'rf-email-draft');
 // Keep the original markup and grid order, with a removable wrapper for credential stage.
 while(form.firstChild&&form.firstChild!==submit)draft.append(form.firstChild);
 form.insertBefore(draft,submit);
 const area=make('div',name+'Verification',undefined,'rf-email-stage');area.hidden=true;
 const email=withEmail?emailField(name+'Address'):null;
 const otp=otpField(name+'Code','Восьмизначный код из письма');
 const hint=make('p',null,undefined,'hint'),restart=btn(name+'Restart','Начать заново','secondary');
 area.append(...(email?[email.box]:[]),otp.box,hint,restart);form.insertBefore(area,submit);
 const st={form,draft,area,email,otp,hint,restart,stage:null,challenge:null,timer:null,phase:'draft'};
 return st;
};
const r=createStage(reg,'rfRegEmail',true),q=createStage(rec,'rfRecEmail',false);
const origRegHint=r.draft.querySelector('p.hint');
let avail=false,modeName='login',account=null,panelSerial=0,panelBusy=false,authEpoch=0;
function clearTimer(s){if(s.timer){clearTimeout(s.timer);s.timer=null}}
function clearFields(s){for(const x of s.draft.querySelectorAll('input')){if(x.type==='password')x.value='';x.disabled=false}if(s.email){s.email.input.value='';s.email.input.required=false;s.email.input.disabled=true;s.email.box.hidden=true}s.otp.input.value='';s.otp.input.required=false;s.otp.input.disabled=true;s.otp.box.hidden=true}
function resetStage(s,clearRaw=true){
 clearTimer(s);s.stage=null;s.challenge=null;s.phase='draft';s.draft.hidden=false;s.area.hidden=true;
 if(clearRaw)clearFields(s);else{for(const x of s.draft.querySelectorAll('input'))x.disabled=false}
 submitLabel(s.form,s===r?'Создать аккаунт →':'Сменить пароль →');
}
function releaseRaw(s){for(const x of s.draft.querySelectorAll('input')){if(x.type==='password')x.value='';x.disabled=true}if(s.email){s.email.input.value='';s.email.input.required=false;s.email.input.disabled=true;s.email.box.hidden=true}s.draft.hidden=true}
function startTimer(s){clearTimer(s);s.timer=setTimeout(()=>{if(s.stage){resetStage(s);message('Срок подтверждения истёк. Начните заново.',true)}},10*60*1000)}
function showEmail(s){s.phase='address';s.area.hidden=false;s.email.box.hidden=false;s.email.input.disabled=false;s.email.input.required=true;s.otp.box.hidden=true;s.otp.input.disabled=true;s.otp.input.required=false;set(s.hint,'Для регистрации нужна подтверждённая почта. Код отправляется только по вашему нажатию.');submitLabel(s.form,'Отправить код');s.email.input.focus()}
function showCode(s,hint=sendNotice){s.phase='code';s.area.hidden=false;releaseRaw(s);s.otp.box.hidden=false;s.otp.input.disabled=false;s.otp.input.required=true;set(s.hint,hint);submitLabel(s.form,s===r?'Подтвердить и создать аккаунт':'Подтвердить и сменить пароль');startTimer(s);s.otp.input.focus()}
function showUncertain(s,final=false){s.phase='uncertain';s.area.hidden=false;releaseRaw(s);s.otp.box.hidden=true;s.otp.input.disabled=true;s.otp.input.required=false;s.stage=null;s.challenge=null;clearTimer(s);set(s.hint,final?'Результат не подтверждён. Попробуйте войти с выбранным паролем, прежде чем начинать заново.':'Запрос не подтверждён. Проверьте почту и начните заново, если нужен новый запрос.');submitLabel(s.form,'Начать заново')}
function showRecoverySend(s){s.phase='send';s.area.hidden=false;releaseRaw(s);s.otp.box.hidden=true;s.otp.input.disabled=true;s.otp.input.required=false;set(s.hint,'Для продолжения нужен код из подтверждённой почты. Нажмите, чтобы запросить письмо.');submitLabel(s.form,'Отправить код');startTimer(s)}
function stopAuth(){authEpoch++;resetStage(r);resetStage(q)}
for(const s of [r,q])s.restart.onclick=()=>{if(busy)return;authEpoch++;resetStage(s);message('Введите данные заново. Предыдущий код не используйте.');s.draft.querySelector('input')?.focus()};
function regHint(){if(origRegHint)set(origRegHint,avail?'Сохраните секретную фразу. Для восстановления аккаунта с подтверждённой почтой понадобится также код из письма. Не используйте тот же пароль.':'Только эта фраза позволит сменить забытый пароль. Не используйте тот же пароль или распространённое слово.')}
function finishRegistration(result,remember){resetStage(r);storeSession(result,remember);reg.reset()}
function finishRecovery(name){resetStage(q);clearLocal();rec.reset();by('loginName').value=name;setMode('login');message('Пароль изменён. Войдите с новым паролем.')}
reg.onsubmit=async e=>{
 e.preventDefault();if(busy)return;const epoch=authEpoch;setBusy(reg,true);r.restart.disabled=true;
 try{
  if(r.phase==='uncertain'){resetStage(r);message('Введите данные заново. Предыдущий код не используйте.');return}
  if(r.phase==='code'){
   const otp=r.otp.input.value.trim();r.otp.input.value='';if(!codeOk(otp)){message('Введите восьмизначный код.',true);return}
   const x=r.stage;if(!x||!cap(x.requestId))throw err('EMAIL_VERIFICATION');const result=await api('register',{...x.payload,emailRequestId:x.requestId,emailCode:otp});if(epoch!==authEpoch)return;finishRegistration(result,x.payload.remember);return
  }
  const name=by('regName').value.trim(),pass=by('regPassword').value,recovery=by('regRecovery').value;
  checkName(name);checkSecret(pass,10);checkSecret(recovery,16);if(pass!==by('regConfirm').value){message('Пароли не совпадают.',true);return}if(pass===recovery){message('Пароль и секретная фраза должны различаться.',true);return}
  message('Создаём аккаунт…');const cache=r.challenge?.name===normalized(name)?r.challenge.data:null,c=cache||await api('challenge',{nickname:name});if(epoch!==authEpoch)return;
  r.challenge={name:normalized(name),data:c};if(c.emailRegistrationRequired===true){
   avail=true;regHint();if(r.phase!=='address'){showEmail(r);message('Укажите почту для подтверждения регистрации.');return}
   const email=r.email.input.value.trim();if(!validEmail(email)){message('Проверьте адрес электронной почты.',true);return}
   const [passwordVerifier,recoveryVerifier]=await Promise.all([derive(pass,c.passwordSalt),derive(recovery,c.recoverySalt)]);if(epoch!==authEpoch)return;
   const remember=by('regRemember').checked,payload={nickname:name,passwordVerifier,recoveryVerifier,remember};
   const x=await api('emailRegistrationStart',{nickname:name,passwordVerifier,recoveryVerifier,email});if(epoch!==authEpoch)return;if(!cap(x.requestId))throw err('SERVER');
   r.stage={payload,requestId:x.requestId};r.challenge=null;showCode(r);message(sendNotice);return
  }
  const [passwordVerifier,recoveryVerifier]=await Promise.all([derive(pass,c.passwordSalt),derive(recovery,c.recoverySalt)]);if(epoch!==authEpoch)return;
  const remember=by('regRemember').checked,result=await api('register',{nickname:name,passwordVerifier,recoveryVerifier,remember});if(epoch!==authEpoch)return;finishRegistration(result,remember)
 }catch(e){if(epoch===authEpoch){if(e.code==='NETWORK'&&r.phase==='code'){showUncertain(r,true)}else if(['NETWORK','MAIL_UNAVAILABLE'].includes(e.code)&&r.phase==='address'){showUncertain(r)}else if(e.code==='EMAIL_DISABLED'){resetStage(r)}else if(e.code==='EMAIL_REQUIRED'&&r.phase==='draft'){r.challenge=null;showEmail(r)}message(failText(e),true)}}finally{setBusy(reg,false);r.restart.disabled=false}
};
rec.onsubmit=async e=>{
 e.preventDefault();if(busy)return;const epoch=authEpoch;setBusy(rec,true);q.restart.disabled=true;
 try{
  if(q.phase==='uncertain'){resetStage(q);message('Введите данные заново. Предыдущий код не используйте.');return}
  if(q.phase==='send'){
   const x=q.stage;if(!x)throw err('EMAIL_VERIFICATION');const resp=await api('emailRecoveryStart',x.payload);if(epoch!==authEpoch)return;if(!cap(resp.requestId))throw err('SERVER');x.requestId=resp.requestId;showCode(q);message(sendNotice);return
  }
  if(q.phase==='code'){
   const otp=q.otp.input.value.trim();q.otp.input.value='';if(!codeOk(otp)){message('Введите восьмизначный код.',true);return}
   const x=q.stage;if(!x||!cap(x.requestId))throw err('EMAIL_VERIFICATION');await api('recover',{...x.payload,emailRequestId:x.requestId,emailCode:otp});if(epoch!==authEpoch)return;finishRecovery(x.payload.nickname);return
  }
  const name=by('recName').value.trim(),pass=by('recPassword').value,word=by('recWord').value;
  checkName(name);checkSecret(pass,10);checkSecret(word,16);if(pass!==by('recConfirm').value){message('Пароли не совпадают.',true);return}if(pass===word){message('Новый пароль не должен совпадать с секретной фразой.',true);return}
  message('Проверяем секретную фразу…');const c=await api('challenge',{nickname:name});if(epoch!==authEpoch)return;const [passwordVerifier,recoveryVerifier]=await Promise.all([derive(pass,c.passwordSalt),derive(word,c.recoverySalt)]);if(epoch!==authEpoch)return;
  const payload={nickname:name,passwordVerifier,recoveryVerifier};
  try{await api('recover',payload);if(epoch!==authEpoch)return;finishRecovery(name)}catch(e){if(e.code!=='EMAIL_REQUIRED')throw e;if(epoch!==authEpoch)return;q.stage={payload};showRecoverySend(q);message('Нужен код из подтверждённой электронной почты.')}
 }catch(e){if(epoch===authEpoch){if(e.code==='NETWORK'&&q.phase==='code'){showUncertain(q,true)}else if(['NETWORK','MAIL_UNAVAILABLE'].includes(e.code)&&q.phase==='send'){showUncertain(q)}else if(e.code==='EMAIL_DISABLED'){resetStage(q)}message(failText(e),true)}}finally{setBusy(rec,false);q.restart.disabled=false}
};
// A native account (not effective child) can explicitly inspect or change its own binding.
const toggle=btn('rfEmailSecurityToggle','Почта','compact');toggle.hidden=true;toggle.setAttribute('aria-haspopup','dialog');window.RFLocale?.setAttr(toggle,'aria-label','Безопасность аккаунта');by('logout').before(toggle);
const dialog=make('dialog','rfEmailSecurityDialog',undefined,'rf-confirm-dialog guild-card');dialog.hidden=true;dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','rfEmailSecurityHeading');
const head=make('div',null,undefined,'guild-title'),heading=make('h3','rfEmailSecurityHeading','Безопасность аккаунта'),close=btn('rfEmailSecurityClose','Закрыть'),desc=make('p','rfEmailSecurityCurrent',undefined,'hint'),msg=make('p','rfEmailSecurityMessage',undefined,'message');msg.setAttribute('role','status');
head.append(heading,close);const form=make('form','rfEmailEnrollment',undefined,'rf-email-settings');form.hidden=true;
const password=field('rfEmailCurrentPassword','Текущий пароль','password','current-password',128),address=emailField('rfEmailNewAddress','Новая электронная почта'),newCode=otpField('rfEmailNewCode','Код из письма на новую почту'),oldCode=otpField('rfEmailOldCode','Код из письма на прежнюю почту');
const instruct=make('p',null,'Введите пароль и адрес почты. Для смены подтверждённой почты понадобятся оба кода.','hint'),confirm=make('button','rfEmailEnrollmentSubmit','Отправить код','primary'),restart=btn('rfEmailEnrollmentRestart','Начать заново','secondary');
confirm.type='submit';form.append(instruct,password.box,address.box,newCode.box,oldCode.box,confirm,restart);dialog.append(head,desc,msg,form);document.body.append(dialog);
let panelData=null,panelStage=null,panelTimer=null;
const native=()=>!!current&&current.role!=='guest'&&!!accountToken()&&token()===accountToken()&&!hasEffectiveCharacterContext()&&!config.demo;
const scope=()=>({user:current,account:accountToken(),stamp:panelSerial});
const same=x=>dialog.open&&x.user===current&&x.account===accountToken()&&x.stamp===panelSerial&&native();
function refreshToggle(){toggle.hidden=!avail||!native()||account!==current}
function panelReset(){
 if(panelTimer)clearTimeout(panelTimer);panelTimer=null;panelStage=null;password.input.value=address.input.value=newCode.input.value=oldCode.input.value='';
 for(const f of [password,address]){f.box.hidden=false;f.input.required=true;f.input.disabled=false}
 for(const f of [newCode,oldCode]){f.box.hidden=true;f.input.required=false;f.input.disabled=true}
 set(instruct,'Введите пароль и адрес почты. Для смены подтверждённой почты понадобятся оба кода.');set(confirm,'Отправить код');restart.hidden=true
}
function panelRead(x){panelData={available:x.available===true,verified:x.verified===true,maskedEmail:String(x.maskedEmail||'')};form.hidden=!panelData.available;
 if(!panelData.available){set(desc,'Подтверждение почты сейчас недоступно. Проверьте позже.');return}
 if(panelData.verified){if(window.RFLocale)window.RFLocale.setParts(desc,'Подтверждённая почта: ',panelData.maskedEmail);else desc.textContent='Подтверждённая почта: '+panelData.maskedEmail}
 else set(desc,'Почта ещё не подтверждена. Добавьте её для дополнительной защиты восстановления аккаунта.');
}
function panelClose(){panelSerial++;panelBusy=false;panelReset();panelData=null;form.hidden=true;status(msg,'');if(dialog.open)dialog.close();dialog.hidden=true;refreshToggle()}
function panelWait(on){panelBusy=on;confirm.disabled=restart.disabled=close.disabled=on}
async function panelOpen(){if(!native()||!avail||dialog.open)return;panelReset();form.hidden=true;dialog.hidden=false;try{dialog.showModal()}catch{dialog.hidden=true;return}const x=scope();status(msg,'Загрузка…');close.focus();panelWait(true);try{const resp=await api('emailAuthStatus',{token:x.account});if(!same(x))return;panelRead(resp);status(msg,'')}catch(e){if(same(x))status(msg,failText(e),true)}finally{if(same(x))panelWait(false)}}
toggle.onclick=panelOpen;close.onclick=()=>{if(!panelBusy)panelClose()};dialog.addEventListener('cancel',e=>{e.preventDefault();if(!panelBusy)panelClose()});dialog.addEventListener('close',()=>{dialog.hidden=true;if(!toggle.hidden)toggle.focus()});
restart.onclick=()=>{if(panelBusy)return;panelReset();status(msg,'Введите данные заново. Предыдущий код не используйте.');password.input.focus()};
form.onsubmit=async e=>{
 e.preventDefault();if(panelBusy||!native()||!panelData?.available)return;const x=scope();panelWait(true);
 try{
  if(panelStage){
   const code=newCode.input.value.trim(),old=oldCode.input.value.trim();newCode.input.value=oldCode.input.value='';
   if(!codeOk(code)||panelStage.requiresOldCode&&!codeOk(old)){status(msg,'Введите восьмизначный код.',true);return}
   const p={token:x.account,passwordVerifier:panelStage.passwordVerifier,emailRequestId:panelStage.requestId,emailCode:code,...(panelStage.requiresOldCode?{oldEmailCode:old}:{})};
   const resp=await api('emailEnrollmentConfirm',p);if(!same(x))return;panelReset();panelRead(resp);status(msg,'Электронная почта подтверждена.');return
  }
  const pass=password.input.value,email=address.input.value.trim();if(!pass||!validEmail(email)){status(msg,'Проверьте адрес электронной почты и пароль.',true);return}
  const c=await api('challenge',{nickname:x.user.loginNickname || x.user.nickname});if(!same(x))return;const passwordVerifier=await derive(pass,c.passwordSalt);password.input.value='';if(!same(x))return;
  const resp=await api('emailEnrollmentStart',{token:x.account,passwordVerifier,email});if(!same(x))return;if(!cap(resp.requestId)||typeof resp.requiresOldCode!=='boolean')throw err('SERVER');
  panelStage={passwordVerifier,requestId:resp.requestId,requiresOldCode:resp.requiresOldCode};address.input.value='';
  for(const z of [password,address]){z.box.hidden=true;z.input.required=false;z.input.disabled=true}
  newCode.box.hidden=false;newCode.input.disabled=false;newCode.input.required=true;oldCode.box.hidden=!panelStage.requiresOldCode;oldCode.input.disabled=!panelStage.requiresOldCode;oldCode.input.required=panelStage.requiresOldCode;
  restart.hidden=false;set(confirm,'Подтвердить почту');set(instruct,panelStage.requiresOldCode?'Введите два разных кода: из писем на прежний и новый адрес.':'Введите код из письма на указанный адрес.');status(msg,sendNotice);newCode.input.focus();
  panelTimer=setTimeout(()=>{if(panelStage){panelReset();status(msg,'Срок подтверждения истёк. Начните заново.',true)}},10*60*1000)
 }catch(e){if(same(x)){password.input.value='';if(e.code==='NETWORK'){panelReset();form.hidden=true;set(desc,'Результат не подтверждён. Закройте окно и откройте его снова, чтобы проверить состояние почты.')}else if(e.code==='EMAIL_DISABLED'){panelReset();panelRead({available:false})}status(msg,failText(e),true)}}finally{if(same(x))panelWait(false)}
};
window.RFEmailAuth=Object.freeze({
 availability(value){avail=value===true;regHint();if(!avail&&dialog.open)panelClose();refreshToggle()},
 identity(user){if(account===user){refreshToggle();return}account=user;stopAuth();panelClose();refreshToggle()},
 mode(name){if(modeName!==name){modeName=name;stopAuth()}},
 reset(){stopAuth();panelClose()},
});
resetStage(r,false);resetStage(q,false);panelReset();regHint();if(current)window.RFEmailAuth.identity(current);
window.addEventListener('pagehide',()=>window.RFEmailAuth.reset());
})()
