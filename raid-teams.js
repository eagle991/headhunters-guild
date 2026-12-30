(function(){
'use strict';
const anchor=$('guildScheduleHome');if(!anchor)return;
const panel=el('details',undefined,'guild-card'),summary=(window.RFLocale?.trackText||((x)=>x))(el('summary','Шаблоны отрядов и история рейдов')),status=el('p','','hint'),body=el('div'),refresh=(window.RFLocale?.trackText||((x)=>x))(button('Обновить',()=>load(true)));
panel.id='rfHelpTeams';panel.hidden=true;panel.append(summary,(window.RFLocale?.trackText||((x)=>x))(el('p','Запись открывается за 24 часа и закрывается за 30 минут. DKP начисляются только после подтверждения фактического участия.','hint')),refresh,status,body);anchor.append(panel);
let scope=null,view=null,seq=0,busy=false,received=0,lastSync=0,windows=[],previousCount=4,historyCount=4,retryAt=0;
const clockNow=()=>view&&Number.isFinite(view.serverTime)?view.serverTime+Math.max(0,performance.now()-received):Date.now();
const windowState=o=>clockNow()<(o.rsvpOpenAt??o.occurrenceAt-86400000)?'early':clockNow()>=(o.rsvpCloseAt??o.occurrenceAt-1800000)?'closed':'open';
function paintWindows(){if(!view)return;for(const w of windows){const state=windowState(w.o),label=state==='early'?'Запись откроется за 24 часа до рейда.':state==='closed'?'Запись закрыта за 30 минут до рейда.':'Запись открыта.';if(w.state!==state){w.state=state;if(window.RFLocale?.setText)window.RFLocale.setText(w.note,label);else w.note.textContent=label}for(const b of w.buttons)b.disabled=busy||state!=='open'||b.hasAttribute('data-rf-freeze')&&!!window.RFFreeze?.blocked('event')}}
function button(text,handler){const b=el('button',text,'compact');b.type='button';b.onclick=handler;return b}
function identity(){const m=myGuild();return current?.userId&&m?.guildId?{uid:current.userId,gid:m.guildId,role:m.role,who:current}:null}
function same(a,b){return !!a&&!!b&&a.uid===b.uid&&a.gid===b.gid&&a.role===b.role&&a.who===b.who}
function clear(){seq++;scope=null;view=null;busy=false;lastSync=0;retryAt=0;windows=[];previousCount=4;historyCount=4;panel.open=false;panel.hidden=true;status.textContent='';refresh.disabled=false;body.replaceChildren()}
function sync(){const n=identity();if(!same(n,scope)){clear();scope=n}panel.hidden=!n;return n}
function opt(select,value,text){const o=el('option',text);o.value=value;select.append(o)}
function select(rows,blank){const s=el('select');if(blank!==undefined)opt(s,'',blank);for(const r of rows)opt(s,r[0],r[1]);return s}
function input(label,value=''){const wrap=el('label',label),i=el('input');i.type='text';i.value=value;wrap.append(i);return [wrap,i]}
function card(title){const c=el('article',undefined,'guild-card');c.append(el('strong',title));return c}
function listRoster(c,rows){if(!rows.length)c.append((window.RFLocale?.trackText||((x)=>x))(el('p','Состав пока пуст.','hint')));for(const r of rows)c.append(el('p',r.nickname+' — '+r.label,'hint'))}
const answers={yes:'Да',no:'Нет',reserve:'Резерв'};window.document?.addEventListener('rf-freeze-changed',()=>{paintWindows();for(const n of body.querySelectorAll('[data-rf-freeze-note]')){n.textContent=window.RFFreeze?.text('event')||'';n.hidden=!n.textContent}});
function templateEditor(t){const c=card(t?t.name:'Новый шаблон отряда'),[nl,n]=input('Название',t?.name||''),[rl,r]=input('Роли / ранги через запятую',t?.labels.join(', ')||'');n.maxLength=70;r.maxLength=650;c.append(nl,rl,(window.RFLocale?.trackText||((x)=>x))(button(t?'Сохранить шаблон':'Создать отряд',()=>mutate('guildTeamSave',{teamId:t?.id,expectedRevision:t?.revision,name:n.value,labels:r.value.split(',').map(x=>x.trim()).filter(Boolean),status:'active'}))));
 if(t){c.append((window.RFLocale?.trackText||((x)=>x))(button('Архивировать',async ()=>{if((await window.RFDialog.ask(window.RFDialog.t('Архивировать этот шаблон? Уже назначенные составы сохранятся.'))))mutate('guildTeamSave',{teamId:t.id,expectedRevision:t.revision,name:t.name,labels:t.labels,status:'archived'})})));listRoster(c,t.roster);
 const member=select(view.members.map(m=>[m.userId,m.nickname]),'Выберите участника'),label=select(t.labels.map(x=>[x,x]),'Убрать из состава');(window.RFLocale?window.RFLocale.setAttr(member,'aria-label','Участник'):member.setAttribute('aria-label','Участник'));(window.RFLocale?window.RFLocale.setAttr(label,'aria-label','Роль в отряде'):label.setAttribute('aria-label','Роль в отряде'));
 member.onchange=()=>{label.value=t.roster.find(r=>r.userId===member.value)?.label||''};
 c.append(member,label,(window.RFLocale?.trackText||((x)=>x))(button('Сохранить роль',()=>{if(!member.value){(window.RFLocale?window.RFLocale.setText(status,'Выберите участника.'):status.textContent='Выберите участника.');return}mutate('guildTeamMemberSet',{teamId:t.id,expectedRevision:t.revision,userId:member.value,expectedMemberRevision:t.memberRevisions[member.value]||null,label:label.value||null})})));
 }return c}
function render(x){view=x;received=performance.now();lastSync=received;windows=[];body.replaceChildren();const later=(x.occurrences||[]).filter(o=>x.canManage&&o.occurrenceAt>(x.serverTime||Date.now())+86400000);if(later.length)body.append((window.RFLocale?.trackText||((x)=>x))(el('h4','Будущие мероприятия вне окна записи')));
 for(const o of later){const c=card(o.name),key={scheduleId:o.scheduleId,occurrenceAt:o.occurrenceAt,revision:o.revision};const dt=el('p',new Date(o.occurrenceAt).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК','hint'),answer=el('p','Мой ответ: '+(answers[o.myAnswer]||'Не записан'));window.RFLocale?.bindFormat?.(dt,'date',[o.occurrenceAt,false]);window.RFLocale?.bindFormat?.(answer,'uiParts',[['ui','Мой ответ:'],['raw',' '],['ui',answers[o.myAnswer]||'Не записан']]);c.append(dt,answer);
 c.append((window.RFLocale?.trackText||((x)=>x))(el('p','Запись откроется за 24 часа до рейда.','hint'))); for(const [v,label] of Object.entries(answers)){const names=o.responses.filter(r=>r.answer===v).map(r=>r.nickname);const row=el('p',label+' ('+names.length+'): '+(names.join(', ')||'—'),'hint');window.RFLocale?.bindFormat?.(row,'uiParts',[['ui',label],['raw',' ('+names.length+'): '+(names.join(', ')||'—')]]);c.append(row)}
 const planLabel=el('strong',o.plan?'Назначенный отряд: '+o.plan.teamName:'Отряд не назначен');window.RFLocale?.bindFormat?.(planLabel,'uiParts',o.plan?[['ui','Назначенный отряд:'],['raw',' '+o.plan.teamName]]:[['ui','Отряд не назначен']]);c.append(planLabel);if(o.plan)listRoster(c,o.plan.roster);
 if(x.canManage){const teams=select(x.templates.map(t=>[t.id,t.name]),'Без отряда');(window.RFLocale?window.RFLocale.setAttr(teams,'aria-label','Отряд для рейда'):teams.setAttribute('aria-label','Отряд для рейда'));teams.value=x.templates.some(t=>t.id===o.plan?.teamId)?o.plan.teamId:'';c.append(teams,(window.RFLocale?.trackText||((x)=>x))(button('Назначить текущий состав',()=>{const t=x.templates.find(t=>t.id===teams.value);mutate('guildTeamOccurrenceSet',{...key,teamId:t?.id||null,expectedRevision:t?.revision,expectedRosterRevision:t?.rosterRevision,expectedPlanRevision:o.planRevision})})))}
 body.append(c)}
 
 body.append((window.RFLocale?.trackText||((x)=>x))(el('h4','Шаблоны отрядов')));
 if(x.canManage){body.append(templateEditor(null));for(const t of x.templates)body.append(templateEditor(t))}
 else for(const t of x.templates){const c=card(t.name);listRoster(c,t.roster);body.append(c)}
 if(!x.templates.length)body.append((window.RFLocale?.trackText||((x)=>x))(el('p','Отряды ещё не созданы.','hint')));
 const past=x.previous||[],history=x.history||[];
 function pastCards(list,heading,isHistory){if(!list.length)return;const d=el('details',undefined,'guild-card'),label=(window.RFLocale?.trackText||((x)=>x))(el('summary',heading));d.append(label);const rows=el('div'),more=(window.RFLocale?.trackText||((x)=>x))(button('Показать ещё',()=>{if(isHistory)historyCount+=4;else previousCount+=4;paint()}));d.append(rows,more);
  function paint(){const count=isHistory?historyCount:previousCount;rows.replaceChildren();for(const o of list.slice(0,count)){const c=card(o.name),date=el('p',new Date(o.occurrenceAt).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК','hint');window.RFLocale?.bindFormat?.(date,'date',[o.occurrenceAt,false]);c.append(date);if(isHistory){const st={approved:'Подтверждён',processing:'Подтверждается',pending:'На проверке',rejected:'Отклонён',withdrawn:'Отозван'}[o.status]||o.status;c.append((window.RFLocale?.trackText||((x)=>x))(el('p',st,'hint')));if(o.teamName)c.append(el('p',o.teamName,'hint'))}const r=window.RFRaidRegistrationBlock?.(o.registration,true);if(r)c.append(r);if(!isHistory)c.append((window.RFLocale?.trackText||((x)=>x))(button('Открыть отчёт рейда',()=>window.RFOpenCalendarReport?.(o))));rows.append(c)}more.hidden=count>=list.length}paint();body.append(d)}
 pastCards(past,'Прошедшие мероприятия без отчёта',false);pastCards(history,'Запись и фактическое участие',true);paintWindows();

}
async function request(action,payload){const n=scope;if(!n||busy)return;busy=true;paintWindows();const r=++seq;(window.RFLocale?window.RFLocale.setText(status,'Загрузка…'):status.textContent='Загрузка…');refresh.disabled=true;try{const x=await api(action,{token:token(),guildId:n.gid,...payload});if(r===seq&&same(n,identity())&&x.guildId===n.gid){render(x);(window.RFLocale?window.RFLocale.setText(status,action==='guildTeamList'?'':'Сохранено.'):status.textContent=action==='guildTeamList'?'':'Сохранено.')}}
 catch(e){if(r===seq&&same(n,identity())){const msg=({TEAM_CHANGED:'Состав изменился. Обновите список.',TEAM_OCCURRENCE_CHANGED:'Мероприятие изменилось или уже началось. Обновите список.',TEAM_RSVP_EARLY:'Запись откроется за 24 часа до рейда.',TEAM_RSVP_CLOSED:'Запись закрыта за 30 минут до рейда.',TEAM_ROLE_IN_USE:'Роль используется. Сначала измените назначения участников.',TEAM_INVALID:'Проверьте название, роли и выбранного участника.',FORBIDDEN:'Недостаточно прав.'})[e?.code]||'Не удалось выполнить действие. Обновите список.';if(window.RFLocale)window.RFLocale.setText(status,msg);else status.textContent=msg}}
 finally{if(r===seq){busy=false;refresh.disabled=false;paintWindows()}}}
function load(force=false){if(sync()&&panel.open&&!busy&&(force||!view||performance.now()-lastSync>180000)){retryAt=performance.now()+30000;request('guildTeamList',{})}}
function mutate(a,p){if(!same(scope,identity())||!view)return;request(a,{...p,confirm:true})}
panel.ontoggle=()=>{if(panel.open)load()};
const auth=showAuth;showAuth=function(...a){clear();return auth(...a)};
const guilds=renderGuilds;renderGuilds=function(...a){const r=guilds(...a);sync();return r};
const tab=switchDashboardTab;switchDashboardTab=function(...a){const r=tab(...a);sync();return r};
const oldApi=api;api=async function(action,payload={}){const who=current,x=await oldApi(action,payload);if(who===current&&['guildScheduleSave','guildScheduleCancel','raidTypeSave','raidTypeStatus','raidTypeDelete','raidSubmit','raidDecide','raidWithdraw','raidCorrectionApply'].includes(action)){lastSync=-Infinity;if(panel.open&&!$('homePanel').hidden)load(true)}return x};
const oldTab=switchDashboardTab;switchDashboardTab=function(...a){const ret=oldTab(...a);if(a[0]==='home'&&panel.open)load();return ret};
window.RFTeamCardChanged=()=>{lastSync=-Infinity};
sync();
})();
