'use strict';
const $=id=>document.getElementById(id);
const config=window.RF_CONFIG;
const SESSION_KEY='rfnext.v2.session', NICK_KEY='rfnext.v2.nickname', GUEST_KEY='rfnext.v2.guest';
const errors={INVALID:'Проверьте введённые данные.',AUTH:'Неверный позывной или пароль.',RECOVERY:'Неверный позывной или секретная фраза.',TAKEN:'Этот позывной уже занят.',RATE:'Слишком много попыток. Попробуйте позже.',EXPIRED:'Сессия истекла. Войдите снова.',NOT_READY:'Сервер ещё не подключён.',SERVER:'Сервис временно недоступен. Повторите позже.',NETWORK:'Нет связи с сервером. Проверьте подключение и повторите.',INVALID_SECRET:'Пароль должен содержать не менее 10 символов, секретная фраза — не менее 16.'};
let busy=false, current=null;
function getStorage(store,key){try{return store.getItem(key)}catch{return null}}
function putStorage(store,key,value){try{store.setItem(key,value);return true}catch{return false}}
function delStorage(store,key){try{store.removeItem(key)}catch{}}
function endpoint(){return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(config.apiUrl)}
function message(text,error=false,where='message'){const m=$(where);m.textContent=text;m.classList.toggle('error',error)}
function setMode(mode){
 for(const [id,m] of [['loginForm','login'],['registerForm','register'],['recoverForm','recover']]) $(id).hidden=m!==mode;
 $('loginTab').classList.toggle('active',mode==='login');$('loginTab').setAttribute('aria-selected',String(mode==='login'));
 $('registerTab').classList.toggle('active',mode==='register');$('registerTab').setAttribute('aria-selected',String(mode==='register'));
 $('paneltitle').textContent=mode==='login'?'Вход в систему':mode==='register'?'Создание аккаунта':'Восстановление пароля';
 $('panelsub').textContent=mode==='login'?'Введите позывной и пароль для доступа к своему аккаунту.':mode==='register'?'Создайте игровой профиль. Сохраните секретную фразу.':'Введите секретную фразу, заданную при регистрации.';
 message('');
}
function showAuth(){clearProfileFiles();setManagementRole(null);clearAdmin();current=null;$('dashboard').hidden=true;$('auth').hidden=false;setMode('login')}
const dashboardSections={character:['characterTab','characterPanel'],guild:['guildTab','guildPanel'],raids:['raidsTab','raidsPanel'],manage:['manageTab','managePanel'],admin:['adminTab','adminPanel']};
let managementRole=null;
function setManagementRole(role){
 managementRole=['leader','officer'].includes(role)?role:null;
 $('manageTab').hidden=!managementRole;
 $('managementRoleLabel').textContent=managementRole==='leader'?'Доступ: глава гильдии':managementRole==='officer'?'Доступ: офицер гильдии':'';
 if(!managementRole){kickRevision++;$('kickRequests').replaceChildren();$('kickTarget').replaceChildren();rankingRevision++;rankingRows=[];$('rankingRows').replaceChildren();if(!$('managePanel').hidden)switchDashboardTab('guild')}
}
function switchDashboardTab(name){
 if(!Object.hasOwn(dashboardSections,name)||!current||(current.role==='guest'&&name!=='guild')||(name==='manage'&&!managementRole)||(name==='admin'&&current.role!=='admin'))return;
 for(const [key,[button,section]] of Object.entries(dashboardSections)){
  const active=key===name;$(section).hidden=!active;$(button).classList.toggle('active',active);$(button).setAttribute('aria-pressed',String(active));
 }
}
for(const [name,[button]] of Object.entries(dashboardSections))$(button).onclick=async()=>{
 if(name==='admin'){if(current?.role==='admin'){switchDashboardTab(name);loadAdmin()}return}
 if(name!=='manage'){switchDashboardTab(name);return}
 const who=current;if(!managementRole||!who||who.role==='guest')return;
 try{const x=await api('guildList',{token:token()});if(who!==current)return;renderGuilds(x);if(managementRole){switchDashboardTab(name);loadRanking();loadKicks()}}catch{if(who===current)setManagementRole(null)}
};
let rankingRows=[],rankingRevision=0,rankingSort='combatPower',rankingDirection=-1;
const rankFields=[['combatPower','sortPower','БМ'],['level','sortLevel','Уровень'],['attack','sortAttack','Атака'],['defense','sortDefense','Защита'],['accuracy','sortAccuracy','Меткость'],['evasion','sortEvasion','Уклонение']];
function renderRanking(){
 const rows=rankingRows.slice().sort((a,b)=>{
  if(!!a.stats!==!!b.stats)return a.stats?-1:1;
  return (a.stats&&b.stats?rankingDirection*(Number(a.stats[rankingSort])-Number(b.stats[rankingSort])):0)||String(a.nickname).localeCompare(String(b.nickname),'ru');
 });
 for(const [key,button,label] of rankFields)$(button).textContent=label+(rankingSort===key?(rankingDirection===-1?' ↓':' ↑'):'');
 const body=$('rankingRows');body.replaceChildren();
 let rank=0;
 for(const r of rows){
  const tr=el('tr');tr.append(el('td',r.stats?String(++rank):'—'),el('th',r.nickname));
  for(const [key] of rankFields)tr.append(el('td',r.stats?Number(r.stats[key]).toLocaleString('ru-RU'):'—'));
  if(!r.stats)tr.classList.add('unconfirmed');
  body.append(tr);
 }
 $('rankingState').textContent=rows.length+' участников · подтверждено: '+rows.filter(r=>r.stats).length;
}
async function loadRanking(){
 if(!managementRole||!current)return;
 const who=current,rev=++rankingRevision;$('rankingRefresh').disabled=true;$('rankingState').textContent='Загрузка рейтинга…';
 try{const x=await api('guildRanking',{token:token()});if(who!==current||rev!==rankingRevision||!managementRole)return;rankingRows=x.rows||[];renderRanking()}
 catch(e){if(who!==current||rev!==rankingRevision)return;rankingRows=[];$('rankingRows').replaceChildren();$('rankingState').textContent=e?.code==='FORBIDDEN'?'Нет доступа к рейтингу.':'Не удалось загрузить рейтинг. Попробуйте обновить.';if(e?.code==='FORBIDDEN')setManagementRole(null)}
 finally{if(who===current&&rev===rankingRevision)$('rankingRefresh').disabled=false}
}
for(const [key,button] of rankFields)$(button).onclick=()=>{rankingDirection=rankingSort===key?-rankingDirection:-1;rankingSort=key;renderRanking()};
$('rankingRefresh').onclick=loadRanking;
let kickRevision=0,kickBusy=false,adminRevision=0,adminData=null,adminBusy=false;
const modErrors={FORBIDDEN:'Недостаточно прав или неверное подтверждение.',INVALID_REASON:'Укажите причину от 2 до 500 символов.',KICK_PENDING:'Уже есть открытая заявка на этого участника.',ALREADY_VOTED:'Вы уже проголосовали.',TRANSFER_FIRST:'Сначала передайте руководство активной гильдией.',GUILD_TAKEN:'Название гильдии уже занято.',INVALID_GUILD:'Проверьте название и описание гильдии.'};
function modError(e){return modErrors[e?.code]||failure(e)}
function renderKicks(x){
 const sel=$('kickTarget');sel.replaceChildren();
 for(const m of x.members||[]){const o=el('option',m.nickname+(m.role==='officer'?' · офицер':''));o.value=m.userId;sel.append(o)}
 $('kickSubmit').textContent=x.role==='leader'?'Исключить участника':'Создать заявку';
 $('kickSubmit').disabled=!(x.members||[]).length;
 const list=$('kickRequests');list.replaceChildren();
 for(const r of x.requests||[]){
  const c=el('article',undefined,'guild-card'),status={pending:'На рассмотрении',approved:'Исключён',rejected:'Отклонено'}[r.status]||r.status;
  c.append(el('strong',r.target+' · '+status),el('p','Инициатор: '+r.proposer,'muted'),el('p','Причина: '+r.reason,'guild-description'));
  for(const v of r.votes||[])c.append(el('p',v.nickname+': '+(v.decision==='approve'?'за':'против'),'muted'));
  if(r.status==='pending'&&r.targetId!==current?.userId&&!r.votes.some(v=>v.userId===current?.userId)){
   const a=el('div',undefined,'guild-actions');
   a.append(guildBtn(x.role==='leader'?'Подтвердить исключение':'Голосовать за',()=>kickAction('kickVote',{requestId:r.id,decision:'approve'},'Голос учтён.')),guildBtn(x.role==='leader'?'Отклонить заявку':'Голосовать против',()=>kickAction('kickVote',{requestId:r.id,decision:'reject'},'Голос учтён.')));c.append(a);
  }
  list.append(c);
 }
 if(!(x.requests||[]).length)list.append(el('p','Заявок пока нет.','muted'));
}
async function loadKicks(){
 if(!current||!managementRole)return;const who=current,rev=++kickRevision;
 $('kickState').textContent='Загрузка…';
 try{const x=await api('kickList',{token:token()});if(who===current&&rev===kickRevision&&managementRole){renderKicks(x);$('kickState').textContent=''}}
 catch(e){if(who===current&&rev===kickRevision)$('kickState').textContent=modError(e)}
}
async function kickAction(action,payload,success){
 if(kickBusy||!current||!managementRole)return;const who=current;const rev=++kickRevision;kickBusy=true;
 try{const x=await api(action,{...payload,token:token()});if(who!==current||rev!==kickRevision||!managementRole)return;renderKicks(x);$('kickReason').value='';$('kickState').textContent=success;loadRanking();loadGuilds()}
 catch(e){if(who===current&&rev===kickRevision)$('kickState').textContent=modError(e)}
 finally{kickBusy=false}
}
$('kickRefresh').onclick=loadKicks;
$('kickForm').onsubmit=e=>{e.preventDefault();const targetId=$('kickTarget').value,reason=$('kickReason').value;if(!targetId||!reason.trim())return;if(managementRole==='leader'&&!window.confirm('Исключить участника из гильдии? Его аккаунт и история сохранятся.'))return;kickAction('kickRequest',{targetId,reason},managementRole==='leader'?'Участник исключён.':'Заявка создана; ваш голос за учтён.')};
const adminLabels={active:'Активен',blocked:'Заблокирован',deleted:'Удалён в архив',suspended:'Приостановлена'};
function clearAdmin(){adminRevision++;adminData=null;adminBusy=false;$('adminTab').hidden=true;$('adminUsers').replaceChildren();$('adminGuilds').replaceChildren();$('adminAudit').replaceChildren();$('adminSearch').value=''}
function adminButton(label,fn){const b=el('button',label,'compact');b.type='button';b.disabled=adminBusy;b.onclick=fn;return b}
function adminConfirm(target,description){
 const reason=window.prompt(description+'\nПричина (обязательно):');if(!reason||reason.trim().length<2)return null;
 const confirm=window.prompt('Для подтверждения введите точно: '+target);return confirm===target?{reason:reason.trim(),confirm}:null;
}
function renderAdmin(){
 if(!adminData||current?.role!=='admin')return;
 const term=String($('adminSearch').value||'').trim().toLowerCase(),users=$('adminUsers');users.replaceChildren();
 for(const u of adminData.users||[]){
  if(term&&!String(u.nickname).toLowerCase().includes(term))continue;
  const c=el('article',undefined,'guild-card'),controls=el('div',undefined,'guild-actions');
  c.append(el('strong',u.nickname+' · '+(adminLabels[u.status]||u.status)),el('p',(u.role==='admin'?'Администратор сайта':'Игрок')+(u.guild?' · '+u.guild:''),'muted'));
  if(u.role!=='admin'){
   const actions=u.status==='active'?[['Блокировать','blocked'],['Удалить в архив','deleted']]:[['Восстановить','active'],...(u.status==='blocked'?[['Удалить в архив','deleted']]:[])];
   for(const [label,status] of actions)controls.append(adminButton(label,()=>{const p=adminConfirm(u.nickname,label+' аккаунт '+u.nickname+'?');if(p)adminAction('adminUserStatus',{userId:u.userId,status,...p})}));
  }else controls.append(el('span','Защищённый аккаунт','hint'));
  c.append(controls);users.append(c);
 }
 const guilds=$('adminGuilds');guilds.replaceChildren();
 for(const g of adminData.guilds||[]){
  const c=el('article',undefined,'guild-card'),controls=el('div',undefined,'guild-actions');
  c.append(el('strong',g.name+' · '+(g.status==='active'?'Активна':adminLabels[g.status]||g.status)),el('p','Глава: '+g.leader+' · '+g.members.length+' активных участников','muted'),el('p',g.description||'','guild-description'));
  controls.append(adminButton('Изменить',()=>{
   const name=window.prompt('Название гильдии:',g.name);if(name===null)return;
   const description=window.prompt('Описание гильдии:',g.description||'');if(description===null)return;
   const p=adminConfirm(g.name,'Изменить название или описание?');if(p)adminAction('adminGuildEdit',{guildId:g.guildId,name,description,...p})
  }));
  const status=g.status==='active'?'suspended':'active',label=status==='suspended'?'Приостановить':'Восстановить';
  controls.append(adminButton(label,()=>{const p=adminConfirm(g.name,label+' гильдию?');if(p)adminAction('adminGuildStatus',{guildId:g.guildId,status,...p})}));
  const members=g.members.filter(m=>m.role!=='leader');
  if(members.length)controls.append(adminButton('Передать руководство',()=>{
   const nick=window.prompt('Позывной нового главы:\n'+members.map(m=>m.nickname).join(', '));const member=members.find(m=>m.nickname===nick);if(!member)return;
   const p=adminConfirm(g.name,'Передать руководство '+member.nickname+'?');if(p)adminAction('adminGuildTransfer',{guildId:g.guildId,userId:member.userId,...p})
  }));
  c.append(controls);guilds.append(c);
 }
 const history=$('adminAudit');history.replaceChildren();
 for(const a of adminData.audit||[]){let d={};try{d=JSON.parse(a.result)}catch{}const c=el('article',undefined,'guild-card');c.append(el('strong',d.nickname||d.name||'Изменение'),el('p',a.at+' · '+a.action+' · '+(d.status||''),'muted'),el('p',d.reason||'','guild-description'));history.append(c)}
 if(!(adminData.audit||[]).length)history.append(el('p','Действий пока нет.','muted'));
}
async function loadAdmin(){
 if(current?.role!=='admin')return;const who=current,rev=++adminRevision;$('adminState').textContent='Загрузка…';
 try{const x=await api('adminList',{token:token()});if(who!==current||rev!==adminRevision)return;adminData=x;renderAdmin();$('adminState').textContent=''}
 catch(e){if(who===current&&rev===adminRevision){$('adminState').textContent=modError(e);if(e?.code==='FORBIDDEN'){clearAdmin();switchDashboardTab('character')}}}
}
async function adminAction(action,payload){
 if(adminBusy||current?.role!=='admin')return;const who=current,rev=++adminRevision;adminBusy=true;$('adminState').textContent='Сохраняем…';
 try{const x=await api(action,{...payload,token:token()});if(who!==current||rev!==adminRevision)return;adminData=x;adminBusy=false;renderAdmin();$('adminState').textContent='Изменение сохранено в журнале.';loadGuilds()}
 catch(e){if(who===current&&rev===adminRevision)$('adminState').textContent=modError(e)}
 finally{adminBusy=false}
}
$('adminRefresh').onclick=loadAdmin;$('adminSearch').oninput=renderAdmin;
function showDashboard(user){
 current=user;$('auth').hidden=true;$('dashboard').hidden=false;
 const guest=user.role==='guest';setManagementRole(null);clearAdmin();$('adminTab').hidden=user.role!=='admin';
 $('roleLabel').textContent=guest?'ГОСТЬ':user.role==='admin'?'АДМИНИСТРАТОР':'ИГРОК';
 $('welcome').textContent=guest?'Гостевой просмотр':'Добро пожаловать, '+user.nickname;
 $('roleMessage').textContent=guest?'Доступен только просмотр. Для участия в гильдии создайте аккаунт.':user.role==='admin'?'Вы вошли как администратор сайта. Доступ подтверждён сервером.':'Вы вошли в личный кабинет.';
 $('logout').textContent=guest?'Вернуться ко входу':'Выйти из аккаунта';
 message('',false,'dashboardMessage');
 loadGuilds();
 $('characterTab').hidden=guest;$('raidsTab').hidden=guest;clearProfileFiles();switchDashboardTab(guest?'guild':'character');if(!guest)loadProfile();
}
function setBusy(form,value){busy=value;for(const b of form.querySelectorAll('button[type="submit"]'))b.disabled=value}
function failure(e){return errors[e&&e.code]||errors.NETWORK}
function err(code){const e=new Error(code);e.code=code;return e}
async function api(action,payload={}){
 if(!endpoint())throw err('NOT_READY');
 let response;
 try{response=await fetch(config.apiUrl,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,...payload}),credentials:'omit',cache:'no-store',redirect:'follow',signal:AbortSignal.timeout(action.startsWith('profile')?60000:20000)})}catch{throw err('NETWORK')}
 if(!response.ok)throw err('NETWORK');
 let json;try{json=await response.json()}catch{throw err('NETWORK')}
 if(!json||json.ok!==true)throw err(json?.code||'SERVER');
 return json;
}
function normalized(s){return String(s).trim().normalize('NFKC').toLowerCase()}
function checkName(s){if(!/^[a-zа-яё0-9_.-]{3,30}$/iu.test(s.normalize('NFKC')))throw err('INVALID')}
function checkSecret(s,min){if(s.length<min||s.length>128)throw err('INVALID_SECRET')}
async function derive(secret,salt){
 if(!crypto.subtle||!/^[a-f0-9]{64}$/.test(salt))throw err('SERVER');
 const raw=Uint8Array.from(salt.match(/../g),x=>parseInt(x,16));
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),'PBKDF2',false,['deriveBits']);
 const value=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:raw,iterations:config.iterations},key,256);
 return [...new Uint8Array(value)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
function token(){return getStorage(sessionStorage,SESSION_KEY)||getStorage(localStorage,SESSION_KEY)}
function clearLocal(){delStorage(localStorage,SESSION_KEY);delStorage(sessionStorage,SESSION_KEY);delStorage(sessionStorage,GUEST_KEY)}
function storeSession(result,remember){
 clearLocal();if(!/^[a-f0-9]{64}$/.test(result.sessionToken)||!result.user)throw err('SERVER');
 if(!putStorage(remember?localStorage:sessionStorage,SESSION_KEY,result.sessionToken))throw err('SERVER');
 if(remember)putStorage(localStorage,NICK_KEY,result.user.nickname);else delStorage(localStorage,NICK_KEY);
 showDashboard(result.user);
}
$('loginTab').onclick=()=>{if(!busy)setMode('login')};$('registerTab').onclick=()=>{if(!busy)setMode('register')};
$('recoverBtn').onclick=()=>{if(!busy){$('recName').value=$('loginName').value;setMode('recover')}};
$('backLogin').onclick=()=>{if(!busy)setMode('login')};
for(const b of document.querySelectorAll('[data-eye]'))b.onclick=()=>{const input=$(b.dataset.eye);const show=input.type==='password';input.type=show?'text':'password';b.setAttribute('aria-label',show?'Скрыть значение':'Показать значение');b.setAttribute('aria-pressed',String(show));b.textContent=show?'◎':'◉'};
$('saveLogin').onclick=()=>{if(busy)return;try{const name=$('loginName').value.trim();checkName(name);if(!putStorage(localStorage,NICK_KEY,name))throw err('SERVER');$('remember').checked=true;message('Позывной сохранён. Чтобы сохранить пароль, разрешите браузеру запомнить его после входа.')}catch(e){message(failure(e),true)}};
$('clearSaved').onclick=()=>{if(busy)return;clearLocal();delStorage(localStorage,NICK_KEY);$('loginName').value='';$('loginPassword').value='';$('remember').checked=false;message('Сохранённая сессия и позывной очищены. Если пароль сохранён браузером, удалите его в менеджере паролей Chrome.')};
$('guestBtn').onclick=()=>{if(busy)return;putStorage(sessionStorage,GUEST_KEY,'1');showDashboard({nickname:'Гость',role:'guest'})};
$('logout').onclick=async()=>{if(busy)return;if(current?.role==='guest'){clearLocal();showAuth();return}const t=token();if(t){try{await api('logout',{token:t})}catch(e){if(e.code!=='EXPIRED'){message('Не удалось завершить серверную сессию. Проверьте связь.',true,'dashboardMessage');return}}}clearLocal();showAuth()};
$('loginForm').onsubmit=async e=>{e.preventDefault();if(busy)return;const f=e.currentTarget;setBusy(f,true);try{const name=$('loginName').value.trim();checkName(name);message('Проверяем доступ…');const c=await api('challenge',{nickname:name});const passwordVerifier=await derive($('loginPassword').value,c.passwordSalt);const result=await api('login',{nickname:name,passwordVerifier,remember:$('remember').checked});storeSession(result,$('remember').checked);$('loginPassword').value=''}catch(e){message(failure(e),true)}finally{setBusy(f,false)}};
$('registerForm').onsubmit=async e=>{e.preventDefault();if(busy)return;const f=e.currentTarget;setBusy(f,true);try{const name=$('regName').value.trim(),pass=$('regPassword').value,recovery=$('regRecovery').value;checkName(name);checkSecret(pass,10);checkSecret(recovery,16);if(pass!==$('regConfirm').value){message('Пароли не совпадают.',true);return}if(pass===recovery){message('Пароль и секретная фраза должны различаться.',true);return}message('Создаём аккаунт…');const c=await api('challenge',{nickname:name});const [passwordVerifier,recoveryVerifier]=await Promise.all([derive(pass,c.passwordSalt),derive(recovery,c.recoverySalt)]);const result=await api('register',{nickname:name,passwordVerifier,recoveryVerifier,remember:$('regRemember').checked});storeSession(result,$('regRemember').checked);f.reset()}catch(e){message(failure(e),true)}finally{setBusy(f,false)}};
$('recoverForm').onsubmit=async e=>{e.preventDefault();if(busy)return;const f=e.currentTarget;setBusy(f,true);try{const name=$('recName').value.trim(),pass=$('recPassword').value,word=$('recWord').value;checkName(name);checkSecret(pass,10);checkSecret(word,16);if(pass!==$('recConfirm').value){message('Пароли не совпадают.',true);return}if(pass===word){message('Новый пароль не должен совпадать с секретной фразой.',true);return}message('Проверяем секретную фразу…');const c=await api('challenge',{nickname:name});const [passwordVerifier,recoveryVerifier]=await Promise.all([derive(pass,c.passwordSalt),derive(word,c.recoverySalt)]);await api('recover',{nickname:name,passwordVerifier,recoveryVerifier});clearLocal();f.reset();$('loginName').value=name;setMode('login');message('Пароль изменён. Войдите с новым паролем.')}catch(e){message(failure(e),true)}finally{setBusy(f,false)}};
async function init(){
 const saved=getStorage(localStorage,NICK_KEY);if(saved)$('loginName').value=saved;
 if(!endpoint()){$('connection').textContent='● ПРЕДПРОСМОТР';$('connection').classList.add('offline');message('Гостевой режим доступен. Регистрация и вход заработают после подключения Apps Script.');if(getStorage(sessionStorage,GUEST_KEY))showDashboard({role:'guest',nickname:'Гость'});return}
 try{await api('health');$('connection').textContent='● СЕРВЕР НА СВЯЗИ'}catch{$('connection').textContent='● НЕТ СВЯЗИ';$('connection').classList.add('offline')}
 const t=token();if(t){try{const r=await api('session',{token:t});showDashboard(r.user);return}catch(e){if(e.code==='EXPIRED'){clearLocal();message(errors.EXPIRED,true)}else{message('Не удалось проверить сохранённую сессию. Она не сброшена. Обновите страницу после восстановления связи.',true);return}}}
 if(getStorage(sessionStorage,GUEST_KEY))showDashboard({role:'guest',nickname:'Гость'});
}
// The previous implementation may have installed a PWA service worker on this exact scope.
// Updating the old worker removes only its own prefixed caches; no new PWA is installed.
if('serviceWorker' in navigator){navigator.serviceWorker.getRegistrations().then(rs=>{const scope=new URL('./',location.href).href;for(const r of rs)if(r.scope===scope&&[r.active,r.waiting,r.installing].some(w=>w&&new URL(w.scriptURL).pathname.endsWith('/sw.js')))r.update().catch(()=>{})}).catch(()=>{})}
// Stage 2: authenticated guild actions. All authorization stays on the server.
const guildErrors={INVALID_GUILD:'Проверьте название (2–40 символов) и описание (до 500 символов).',GUILD_TAKEN:'Гильдия с таким названием уже существует.',IN_GUILD:'Игрок уже состоит в гильдии.',PENDING_GUILD:'Сначала отзовите текущую заявку.',GUILD_NOT_FOUND:'Гильдия больше недоступна.',NO_APPLICATION:'Заявка уже обработана. Обновите список.',FORBIDDEN:'Только глава этой гильдии может рассматривать заявки.'};
let guildBusy=false,guildRevision=0,guildData=null;
const el=(tag,txt,cls)=>{const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;if(cls)x.className=cls;return x};
function guildBtn(label,handler){const b=el('button',label,'compact');b.type='button';b.disabled=guildBusy;b.onclick=handler;return b}
function guildError(e){return guildErrors[e?.code]||failure(e)}
function guildDisable(on){guildBusy=on;for(const b of $('guildPanel').querySelectorAll('button'))b.disabled=on}
function renderGuilds(data){
 guildData=data;
 const guest=current?.role==='guest',m=data.membership,p=data.pending;
 setManagementRole(guest||m?.status==='suspended'?null:m?.role);
 $('guildState').textContent=guest?'Гостевой режим: доступен только просмотр.':m?.status==='suspended'?'Гильдия '+m.name+' временно приостановлена администратором.':m?'Моя гильдия: '+m.name+' · '+(m.role==='leader'?'Глава гильдии':m.role==='officer'?'Офицер':'Участник'):p?'Заявка в '+p.name+' ожидает решения главы.':'Вы ещё не состоите в гильдии.';
 $('guildCreateBox').hidden=!!(guest||m||p);
 if(m||p||guest)$('guildCreateForm').hidden=true;
 $('guildApplications').hidden=!(m&&m.role==='leader');
 const roster=$('guildRosterList');roster.replaceChildren();$('guildRoster').hidden=m?.role!=='leader';
 if(m?.role==='leader')for(const member of data.roster||[]){
  const row=el('div',undefined,'application');row.append(el('strong',member.nickname+' · '+(member.role==='leader'?'Глава':member.role==='officer'?'Офицер':'Участник')));
  if(member.role!=='leader')row.append(guildBtn(member.role==='officer'?'Снять с должности':'Назначить офицером',()=>guildAction('guildOfficer',{guildId:m.guildId,userId:member.userId,role:member.role==='officer'?'member':'officer'},'Роль обновлена.')));
  roster.append(row);
 }
 const applicants=$('guildApplicants');applicants.replaceChildren();
 if(m?.role==='leader'){
  if(!data.applications.length)applicants.append(el('p','Новых заявок нет.','muted'));
  for(const a of data.applications){
   const row=el('div',undefined,'application');row.append(el('strong',a.nickname));
   const controls=el('div',undefined,'guild-actions');
   controls.append(guildBtn('Принять',()=>guildAction('guildDecide',{guildId:m.guildId,userId:a.userId,decision:'accept'},'Игрок принят в гильдию.')),guildBtn('Отклонить',()=>guildAction('guildDecide',{guildId:m.guildId,userId:a.userId,decision:'reject'},'Заявка отклонена.')));
   row.append(controls);applicants.append(row);
  }
 }
 const list=$('guildList');list.replaceChildren();
 if(!data.guilds.length)list.append(el('p','Пока нет ни одной гильдии.','muted'));
 for(const g of data.guilds){
  const card=el('article',undefined,'guild-card'),top=el('div',undefined,'guild-card-title');
  top.append(el('strong',g.name),el('span',String(g.memberCount)+' чел.','guild-count'));card.append(top,el('p','Глава: '+g.leader,'muted'));
  if(g.description)card.append(el('p',g.description,'guild-description'));
  if(m?.guildId===g.id)card.append(el('span','Моя гильдия','guild-tag'));
  if(p?.guildId===g.id){card.append(el('span','Заявка подана','guild-tag'),guildBtn('Отозвать заявку',()=>guildAction('guildWithdraw',{guildId:g.id},'Заявка отозвана.')))}
  else if(!guest&&!m&&!p)card.append(guildBtn('Подать заявку',()=>guildAction('guildApply',{guildId:g.id},'Заявка отправлена.')));
  list.append(card);
 }
}
async function loadGuilds(){
 const revision=++guildRevision,who=current;guildData=null;guildBusy=false;
 $('guildCreateForm').hidden=true;$('guildCreateBox').hidden=true;$('guildApplications').hidden=true;$('guildRoster').hidden=true;
 $('guildState').textContent='Загрузка каталога…';$('guildList').replaceChildren();message('',false,'guildMessage');
 try{const data=await api('guildList',who?.role==='guest'?{}:{token:token()});if(revision===guildRevision&&current===who)renderGuilds(data)}
 catch(e){if(revision===guildRevision&&current===who){setManagementRole(null);$('guildState').textContent='Не удалось загрузить каталог.';message(guildError(e),true,'guildMessage')}}
}
async function guildAction(action,payload,success){
 if(guildBusy||!current||current.role==='guest')return;
 const who=current,revision=++guildRevision;guildDisable(true);message('Выполняем…',false,'guildMessage');
 try{const data=await api(action,{...payload,token:token()});if(revision!==guildRevision||current!==who)return;guildBusy=false;renderGuilds(data);message(success,false,'guildMessage');if(action==='guildCreate'){$('guildCreateForm').reset();loadProfile()}}
 catch(e){if(revision===guildRevision&&current===who)message(guildError(e),true,'guildMessage')}
 finally{if(revision===guildRevision&&current===who)guildDisable(false)}
}
$('guildRefresh').onclick=()=>{if(!guildBusy)loadGuilds()};
$('guildCreateToggle').onclick=()=>{$('guildCreateForm').hidden=!$('guildCreateForm').hidden;if(!$('guildCreateForm').hidden)$('guildName').focus()};
$('guildCreateForm').onsubmit=e=>{e.preventDefault();guildAction('guildCreate',{name:$('guildName').value,description:$('guildDescription').value},'Гильдия создана. Вы её глава.')};

const PROFILE_FIELDS=[['attack','profileAttack','Общая атака'],['defense','profileDefense','Общая защита'],['accuracy','profileAccuracy','Общая меткость'],['evasion','profileEvasion','Уклонение'],['combatPower','profileCombatPower','Боевая мощь'],['level','profileLevel','Уровень']];
let profileData=null,profileBusy=false,profileRevision=0,reviewRevision=0,files={stats:null,hud:null};
let fileGeneration={stats:0,hud:0};
let previewUrls={stats:null,hud:null};
let recognized={stats:null,hud:null},correctedOrder=false;
function clearProfileFiles(){
 if($('screenshotDialog').open)$('screenshotDialog').close();$('zoomImage').removeAttribute('src');
 profileRevision++;reviewRevision++;profileBusy=false;recognized={stats:null,hud:null};correctedOrder=false;
 for(const kind of ['stats','hud']){
  fileGeneration[kind]++;
  if(previewUrls[kind])URL.revokeObjectURL(previewUrls[kind]);previewUrls[kind]=null;files[kind]=null;
  $(kind+'Preview').removeAttribute('src');$(kind+'Preview').hidden=true;$(kind+'Crop').removeAttribute('src');$(kind+'Crop').hidden=true;$(kind+'Zoom').hidden=true;$(kind+'File').value='';$(kind+'Status').textContent='';
 }
 $('profileForm').hidden=true;
 $('reviewList').replaceChildren();$('profileReviews').hidden=true;
}
function profileError(e){
 return ({GUILD_SUSPENDED:'Гильдия временно приостановлена.',INVALID_STATS:'Проверьте все шесть чисел.',INVALID_IMAGE:'Загрузите два разных полных скриншота.',PROFILE_PENDING:'Уже есть заявка на проверку. Дождитесь решения или отзовите её.',SELF_REVIEW:'Свои данные может подтверждать только глава. Попросите другого проверяющего.',NO_REVIEW:'Заявка уже обработана.',FORBIDDEN:'Недостаточно прав для этого действия.',NOT_FOUND:'Данные или изображение не найдены.'})[e?.code]||guildError(e);
}
function profileGrid(target,data){
 target.replaceChildren();
 if(!data){target.append(el('p','Характеристики ещё не сохранены.','muted'));return}
 for(const [key,,label] of PROFILE_FIELDS){
  const cell=el('div',undefined,'profile-stat');
  cell.append(el('span',label),el('strong',data[key]!==undefined&&data[key]!==''?Number(data[key]).toLocaleString('ru-RU'):'—'));
  target.append(cell);
 }
}
function renderProfile(data){
 profileData=data;const p=data.latest;
 $('profileState').textContent=data.guildRole?'Гильдия: '+data.guildName+'. Новые данные проходят проверку.':'Вы без гильдии. Подтверждённые вами данные сохраняются сразу.';
 profileGrid($('profileConfirmed'),data.profile);
 $('profilePending').hidden=!p||p.status==='approved';
 if(p&&p.status!=='approved'){$('profilePendingValues').replaceChildren(el('p',({pending:'Ожидает проверки',rejected:'Отклонено',withdrawn:'Отозвано'})[p.status]||p.status,'guild-tag'));const grid=el('div',undefined,'profile-summary');profileGrid(grid,p);$('profilePendingValues').append(grid);}
 $('profileWithdraw').hidden=p?.status!=='pending';
 $('profileEditToggle').hidden=p?.status==='pending';
 if(p?.status==='pending')$('profileForm').hidden=true;
 $('profileSave').textContent=data.guildRole?'Отправить на проверку →':'Сохранить →';
 for(const [key,field] of PROFILE_FIELDS)$(field).value=data.profile?.[key]??'';
 $('profileReviews').hidden=!['leader','officer'].includes(data.guildRole);
 if(!$('profileReviews').hidden)loadReviews();
}
async function loadProfile(){
 if(!current||current.role==='guest')return;
 const who=current,revision=++profileRevision;profileBusy=false;
 $('profileEditToggle').hidden=true;$('profileState').textContent='Загрузка профиля…';message('',false,'profileMessage');
 try{const x=await api('profileGet',{token:token()});if(who===current&&revision===profileRevision)renderProfile(x)}
 catch(e){if(who===current&&revision===profileRevision){$('profileState').textContent='Нет данных профиля.';message(profileError(e),true,'profileMessage')}}
}
function profileSetBusy(on){profileBusy=on;for(const b of $('profileForm').querySelectorAll('button,input'))b.disabled=on;$('profileRefresh').disabled=on;$('profileWithdraw').disabled=on;$('profileEditToggle').disabled=on}
function profileEditing(){
 if(profileBusy||!profileData||profileData.latest?.status==='pending')return;
 $('profileForm').hidden=!$('profileForm').hidden;
}
let zoomLevel=1;
function setZoom(n){zoomLevel=Math.min(5,Math.max(1,n));$('zoomImage').dataset.zoom=String(zoomLevel);$('zoomLabel').textContent=[100,150,200,300,400][zoomLevel-1]+'%'}
function openZoom(src){if(!src)return;$('zoomImage').src=src;setZoom(1);const d=$('screenshotDialog');if(!d.open)d.showModal()}
$('zoomIn').onclick=()=>setZoom(zoomLevel+1);$('zoomOut').onclick=()=>setZoom(zoomLevel-1);$('zoomClose').onclick=()=>$('screenshotDialog').close();
$('screenshotDialog').onclose=()=>$('zoomImage').removeAttribute('src');
for(const kind of ['stats','hud']){
 $(kind+'Zoom').onclick=()=>openZoom(previewUrls[kind]);
 $(kind+'Preview').onclick=()=>openZoom(previewUrls[kind]);
 $(kind+'Crop').onclick=()=>openZoom($(kind+'Crop').src);
}
async function showCrop(slot,kind,gen){
 if(!window.RFOCR?.cropPreview||!files[slot])return;
 try{const src=await window.RFOCR.cropPreview(files[slot],kind);if(gen!==fileGeneration[slot])return;$(slot+'Crop').src=src;$(slot+'Crop').hidden=false}catch{}
}
const statKeys=['attack','defense','accuracy','evasion'];
function statCount(r){return statKeys.filter(k=>r?.[k]!==null&&r?.[k]!==undefined).length}
async function tryAlternateStats(){
 if(!files.stats||!files.hud||!recognized.stats||!recognized.hud)return;
 const snapshot=[fileGeneration.stats,fileGeneration.hud],who=current;
 let detected=false;
 if(window.RFOCR.statsPanelScore){
  const [a,b]=await Promise.all([window.RFOCR.statsPanelScore(files.stats),window.RFOCR.statsPanelScore(files.hud)]).catch(()=>[0,0]);
  detected=b>18&&b>a+12;
 }
 if(!detected&&statCount(recognized.stats)>=4)return;
 const result=await window.RFOCR.read(files.hud,'stats').catch(()=>null);
 if(who!==current||snapshot[0]!==fileGeneration.stats||snapshot[1]!==fileGeneration.hud)return;
 if(result&&(detected&&statCount(result)>=2||statCount(result)>statCount(recognized.stats)&&statCount(result)>=3)){
  for(const [key,field] of PROFILE_FIELDS)if(statKeys.includes(key)&&result[key]!=null&&($(field).value===''||String($(field).value)===String(recognized.stats[key])))$(field).value=result[key];
  correctedOrder=true;
  showCrop('hud','stats',snapshot[1]);showCrop('stats','hud',snapshot[0]);
  $('statsStatus').textContent='Характеристики найдены на втором скриншоте. Проверьте числа.';
 }
}
async function selectScreenshot(kind){
 const input=$(kind+'File'),file=input.files?.[0],gen=++fileGeneration[kind],who=current;
 recognized[kind]=null;correctedOrder=false;
 if(previewUrls[kind])URL.revokeObjectURL(previewUrls[kind]);previewUrls[kind]=null;files[kind]=null;
 $(kind+'Preview').removeAttribute('src');$(kind+'Preview').hidden=true;$(kind+'Crop').removeAttribute('src');$(kind+'Crop').hidden=true;$(kind+'Zoom').hidden=true;$(kind+'Status').textContent='';
 if(!file)return;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20*1024*1024){input.value='';$(kind+'Status').textContent='Выберите PNG, JPG или WebP до 20 МБ.';return}
 for(const [key,field] of PROFILE_FIELDS)if((['attack','defense','accuracy','evasion'].includes(key))===(kind==='stats'))$(field).value='';
 files[kind]=file;const u=URL.createObjectURL(file);previewUrls[kind]=u;$(kind+'Preview').src=u;$(kind+'Preview').hidden=false;$(kind+'Zoom').hidden=false;showCrop(kind,kind,gen);
 $(kind+'Status').textContent='Распознаём цифры… При первом запуске загрузка может занять время.';
 try{
  if(!window.RFOCR)throw Error('OCR unavailable');
  const result=await window.RFOCR.read(file,kind);
  if(who!==current||gen!==fileGeneration[kind])return;
  recognized[kind]=result;
  for(const [key,field] of PROFILE_FIELDS)if(Object.hasOwn(result,key)&&result[key]!==null&&$(field).value==='')$(field).value=result[key];
  const count=Object.values(result).filter(v=>v!==null).length;
  $(kind+'Status').textContent=count===Object.keys(result).length?'Распознано. Проверьте цифры перед сохранением.':'Не все цифры удалось распознать. Заполните недостающие вручную.';
  await tryAlternateStats();
 }catch(e){if(who===current&&gen===fileGeneration[kind]){recognized[kind]={};$(kind+'Status').textContent='Распознавание недоступно. Введите цифры вручную по скриншоту.';await tryAlternateStats().catch(()=>{})}}
}
async function submitProfile(e){
 e.preventDefault();if(profileBusy||!current||!files.stats||!files.hud)return;
 const who=current,rev=++profileRevision;profileSetBusy(true);message('Сохраняем характеристики…',false,'profileMessage');
 try{
  const payload={token:token()};
  for(const [key,field] of PROFILE_FIELDS){const val=$(field).value;if(val===''||!Number.isSafeInteger(Number(val)))throw err('INVALID_STATS');payload[key]=Number(val)}
  if(profileData.guildRole){
   payload.statsImage=await window.RFOCR.compress(files[correctedOrder?'hud':'stats']);
   payload.hudImage=await window.RFOCR.compress(files[correctedOrder?'stats':'hud']);
  }
  if(who!==current||rev!==profileRevision)return;
  const r=await api('profileSubmit',payload);
  if(who!==current||rev!==profileRevision)return;
  // Both uploads are temporary; only reviewer retains images until approval.
  clearProfileFiles();renderProfile({...r,guildRole:profileData.guildRole,guildName:profileData.guildName});message(r.latest.status==='pending'?'Отправлено на проверку.':'Характеристики сохранены; скриншоты удалены.',false,'profileMessage');
 }catch(e){if(who===current&&rev===profileRevision)message(profileError(e),true,'profileMessage')}
 finally{profileSetBusy(false)}
}
async function loadReviews(){
 const who=current,rev=++reviewRevision;const list=$('reviewList');list.replaceChildren(el('p','Загрузка заявок…','muted'));message('',false,'reviewMessage');
 try{
  const r=await api('profileReviewList',{token:token()});if(who!==current||rev!==reviewRevision)return;
  list.replaceChildren();if(!r.reviews.length)list.append(el('p','Нет заявок на проверку.','muted'));
  for(const a of r.reviews){
   const card=el('article',undefined,'guild-card'),grid=el('div',undefined,'profile-summary');
   card.append(el('strong',a.nickname),grid);profileGrid(grid,a);const pics=el('div',undefined,'review-images');const actions=el('div',undefined,'guild-actions');
   const approve=guildBtn('Подтвердить',()=>decideProfile(a.id,'approve',card));const reject=guildBtn('Отклонить',()=>decideProfile(a.id,'reject',card));
   const selfBlocked=a.own&&profileData.guildRole!=='leader';
   const ownLeader=a.own&&profileData.guildRole==='leader';
   approve.disabled=selfBlocked||!ownLeader;reject.disabled=selfBlocked;
   if(ownLeader)card.append(el('p','Ты глава гильдии: можешь подтвердить или отклонить свои данные сразу. Скриншоты можно открыть для сверки.','hint'));
   else if(!selfBlocked)card.append(el('p','Для подтверждения открой оба снимка. Отклонить заявку можно сразу.','hint'));
   const open=guildBtn('Посмотреть оба скриншота',async()=>{
    open.disabled=true;pics.replaceChildren(el('p','Загрузка…','muted'));
    try{
     const [stats,hud]=await Promise.all(['stats','hud'].map(kind=>api('profileReviewImage',{token:token(),reviewId:a.id,kind})));
     if(who!==current||rev!==reviewRevision)return;
     pics.replaceChildren();
     for(const [caption,data] of [['Атрибуты',stats.image],['Уровень и мощь',hud.image]]){const fig=el('figure'),im=el('img');im.alt=caption;im.src='data:image/jpeg;base64,'+data;im.tabIndex=0;im.title='Нажмите для увеличения';im.onclick=()=>openZoom(im.src);im.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openZoom(im.src)}};fig.append(el('figcaption',caption),im);pics.append(fig)}
     if(!selfBlocked){approve.disabled=false;reject.disabled=false}
    }catch(e){if(who===current&&rev===reviewRevision){pics.replaceChildren(el('p','Снимки не загрузились: '+profileError(e)+' Нажмите повторно для просмотра.','message error'));open.disabled=false}}
   });
   actions.append(open,approve,reject);if(selfBlocked)card.append(el('p','Свою заявку офицер передаёт другому проверяющему.','hint'));
   card.append(pics,actions);list.append(card);
  }
 }catch(e){if(who===current&&rev===reviewRevision)list.replaceChildren(el('p',profileError(e),'message error'))}
}
async function decideProfile(id,decision,card){
 const who=current;const prev=[...card.querySelectorAll('button')].map(b=>[b,b.disabled]);for(const [b] of prev)b.disabled=true;message('Сохраняем решение…',false,'reviewMessage');
 try{const r=await api('profileDecide',{token:token(),reviewId:id,decision});if(who!==current)return;await loadProfile();message(r.cleanupPending?'Подтверждено. Очистка снимков повторится.':decision==='approve'?'Данные подтверждены. Скриншоты удалены.':'Заявка отклонена. Подтверждённые данные не изменились.',false,'reviewMessage')}
 catch(e){if(who===current){message('Решение не сохранено: '+profileError(e),true,'reviewMessage');for(const [b,wasDisabled] of prev)b.disabled=wasDisabled}}
}
$('profileEditToggle').onclick=profileEditing;
$('profileRefresh').onclick=()=>{if(!profileBusy){clearProfileFiles();loadProfile()}};
$('statsFile').onchange=()=>selectScreenshot('stats');$('hudFile').onchange=()=>selectScreenshot('hud');
$('profileForm').onsubmit=submitProfile;
$('reviewsRefresh').onclick=loadReviews;
$('profileWithdraw').onclick=async()=>{if(profileBusy||!profileData?.latest)return;profileSetBusy(true);try{const r=await api('profileWithdraw',{token:token(),reviewId:profileData.latest.id});renderProfile({...r,guildRole:profileData.guildRole,guildName:profileData.guildName});message('Заявка отозвана.',false,'profileMessage')}catch(e){message(profileError(e),true,'profileMessage')}finally{profileSetBusy(false)}};
init();

