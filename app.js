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
function showAuth(){current=null;$('dashboard').hidden=true;$('auth').hidden=false;setMode('login')}
function showDashboard(user){
 current=user;$('auth').hidden=true;$('dashboard').hidden=false;
 const guest=user.role==='guest';
 $('roleLabel').textContent=guest?'ГОСТЬ':user.role==='admin'?'АДМИНИСТРАТОР':'ИГРОК';
 $('welcome').textContent=guest?'Гостевой просмотр':'Добро пожаловать, '+user.nickname;
 $('roleMessage').textContent=guest?'Доступен только просмотр. Для участия в гильдии создайте аккаунт.':user.role==='admin'?'Вы вошли как администратор сайта. Доступ подтверждён сервером.':'Вы вошли в личный кабинет.';
 $('logout').textContent=guest?'Вернуться ко входу':'Выйти из аккаунта';
 message('',false,'dashboardMessage');
 loadGuilds();
}
function setBusy(form,value){busy=value;for(const b of form.querySelectorAll('button[type="submit"]'))b.disabled=value}
function failure(e){return errors[e&&e.code]||errors.NETWORK}
function err(code){const e=new Error(code);e.code=code;return e}
async function api(action,payload={}){
 if(!endpoint())throw err('NOT_READY');
 let response;
 try{response=await fetch(config.apiUrl,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,...payload}),credentials:'omit',cache:'no-store',redirect:'follow',signal:AbortSignal.timeout(20000)})}catch{throw err('NETWORK')}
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
 $('guildState').textContent=guest?'Гостевой режим: доступен только просмотр.':m?'Моя гильдия: '+m.name+' · '+(m.role==='leader'?'Глава гильдии':'Участник'):p?'Заявка в '+p.name+' ожидает решения главы.':'Вы ещё не состоите в гильдии.';
 $('guildCreateBox').hidden=!!(guest||m||p);
 if(m||p||guest)$('guildCreateForm').hidden=true;
 $('guildApplications').hidden=!(m&&m.role==='leader');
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
 $('guildCreateForm').hidden=true;$('guildCreateBox').hidden=true;$('guildApplications').hidden=true;
 $('guildState').textContent='Загрузка каталога…';$('guildList').replaceChildren();message('',false,'guildMessage');
 try{const data=await api('guildList',who?.role==='guest'?{}:{token:token()});if(revision===guildRevision&&current===who)renderGuilds(data)}
 catch(e){if(revision===guildRevision&&current===who){$('guildState').textContent='Не удалось загрузить каталог.';message(guildError(e),true,'guildMessage')}}
}
async function guildAction(action,payload,success){
 if(guildBusy||!current||current.role==='guest')return;
 const who=current,revision=++guildRevision;guildDisable(true);message('Выполняем…',false,'guildMessage');
 try{const data=await api(action,{...payload,token:token()});if(revision!==guildRevision||current!==who)return;guildBusy=false;renderGuilds(data);message(success,false,'guildMessage');if(action==='guildCreate')$('guildCreateForm').reset()}
 catch(e){if(revision===guildRevision&&current===who)message(guildError(e),true,'guildMessage')}
 finally{if(revision===guildRevision&&current===who)guildDisable(false)}
}
$('guildRefresh').onclick=()=>{if(!guildBusy)loadGuilds()};
$('guildCreateToggle').onclick=()=>{$('guildCreateForm').hidden=!$('guildCreateForm').hidden;if(!$('guildCreateForm').hidden)$('guildName').focus()};
$('guildCreateForm').onsubmit=e=>{e.preventDefault();guildAction('guildCreate',{name:$('guildName').value,description:$('guildDescription').value},'Гильдия создана. Вы её глава.')};
init();

