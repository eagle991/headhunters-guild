(function(){
'use strict';
const anchor=$('guildScheduleHome');if(!anchor)return;
const panel=el('details',undefined,'guild-card'),summary=(window.RFLocale?.trackText||((x)=>x))(el('summary','Отряды и составы рейдов')),status=el('p','','hint'),body=el('div'),refresh=(window.RFLocale?.trackText||((x)=>x))(button('Обновить',()=>load()));
panel.id='rfHelpTeams';panel.hidden=true;panel.append(summary,(window.RFLocale?.trackText||((x)=>x))(el('p','Запись на мероприятие — план участия, не подтверждение посещения и не начисление DKP.','hint')),refresh,status,body);anchor.after(panel);
let scope=null,view=null,seq=0,busy=false;
function button(text,handler){const b=el('button',text,'compact');b.type='button';b.onclick=handler;return b}
function identity(){const m=myGuild();return current?.userId&&m?.guildId?{uid:current.userId,gid:m.guildId,role:m.role,who:current}:null}
function same(a,b){return !!a&&!!b&&a.uid===b.uid&&a.gid===b.gid&&a.role===b.role&&a.who===b.who}
function clear(){seq++;scope=null;view=null;busy=false;panel.open=false;panel.hidden=true;status.textContent='';refresh.disabled=false;body.replaceChildren()}
function sync(){const n=identity();if(!same(n,scope)){clear();scope=n}panel.hidden=!n;return n}
function opt(select,value,text){const o=el('option',text);o.value=value;select.append(o)}
function select(rows,blank){const s=el('select');if(blank!==undefined)opt(s,'',blank);for(const r of rows)opt(s,r[0],r[1]);return s}
function input(label,value=''){const wrap=el('label',label),i=el('input');i.type='text';i.value=value;wrap.append(i);return [wrap,i]}
function card(title){const c=el('article',undefined,'guild-card');c.append(el('strong',title));return c}
function listRoster(c,rows){if(!rows.length)c.append((window.RFLocale?.trackText||((x)=>x))(el('p','Состав пока пуст.','hint')));for(const r of rows)c.append(el('p',r.nickname+' — '+r.label,'hint'))}
const answers={yes:'Да',no:'Нет',reserve:'Резерв'};window.document?.addEventListener('rf-freeze-changed',()=>{for(const b of body.querySelectorAll('[data-rf-freeze]'))b.disabled=!!window.RFFreeze?.blocked('event');for(const n of body.querySelectorAll('[data-rf-freeze-note]')){n.textContent=window.RFFreeze?.text('event')||'';n.hidden=!n.textContent}});
function templateEditor(t){const c=card(t?t.name:'Новый шаблон отряда'),[nl,n]=input('Название',t?.name||''),[rl,r]=input('Роли / ранги через запятую',t?.labels.join(', ')||'');n.maxLength=70;r.maxLength=650;c.append(nl,rl,(window.RFLocale?.trackText||((x)=>x))(button(t?'Сохранить шаблон':'Создать отряд',()=>mutate('guildTeamSave',{teamId:t?.id,expectedRevision:t?.revision,name:n.value,labels:r.value.split(',').map(x=>x.trim()).filter(Boolean),status:'active'}))));
 if(t){c.append((window.RFLocale?.trackText||((x)=>x))(button('Архивировать',async ()=>{if((await window.RFDialog.ask(window.RFDialog.t('Архивировать этот шаблон? Уже назначенные составы сохранятся.'))))mutate('guildTeamSave',{teamId:t.id,expectedRevision:t.revision,name:t.name,labels:t.labels,status:'archived'})})));listRoster(c,t.roster);
 const member=select(view.members.map(m=>[m.userId,m.nickname]),'Выберите участника'),label=select(t.labels.map(x=>[x,x]),'Убрать из состава');(window.RFLocale?window.RFLocale.setAttr(member,'aria-label','Участник'):member.setAttribute('aria-label','Участник'));(window.RFLocale?window.RFLocale.setAttr(label,'aria-label','Роль в отряде'):label.setAttribute('aria-label','Роль в отряде'));
 member.onchange=()=>{label.value=t.roster.find(r=>r.userId===member.value)?.label||''};
 c.append(member,label,(window.RFLocale?.trackText||((x)=>x))(button('Сохранить роль',()=>{if(!member.value){(window.RFLocale?window.RFLocale.setText(status,'Выберите участника.'):status.textContent='Выберите участника.');return}mutate('guildTeamMemberSet',{teamId:t.id,expectedRevision:t.revision,userId:member.value,expectedMemberRevision:t.memberRevisions[member.value]||null,label:label.value||null})})));
 }return c}
function render(x){view=x;body.replaceChildren();body.append((window.RFLocale?.trackText||((x)=>x))(el('h4','Ближайшие рейды')));
 for(const o of x.occurrences){const c=card(o.name),key={scheduleId:o.scheduleId,occurrenceAt:o.occurrenceAt,revision:o.revision};const dt=el('p',new Date(o.occurrenceAt).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК','hint'),answer=el('p','Мой ответ: '+(answers[o.myAnswer]||'Не записан'));window.RFLocale?.bindFormat?.(dt,'date',[o.occurrenceAt,false]);window.RFLocale?.bindFormat?.(answer,'uiParts',[['ui','Мой ответ:'],['raw',' '],['ui',answers[o.myAnswer]||'Не записан']]);c.append(dt,answer);
 const actions=el('div',undefined,'guild-actions');for(const [v,label] of Object.entries(answers)){const b=button(label,()=>{if(['yes','reserve'].includes(v)&&window.RFFreeze?.blocked('event'))return;return mutate('guildTeamRsvp',{...key,answer:v})});if(['yes','reserve'].includes(v)){b.setAttribute('data-rf-freeze','event');b.disabled=!!window.RFFreeze?.blocked('event')}b.setAttribute('aria-pressed',String(o.myAnswer===v));actions.append((window.RFLocale?.trackText||((x)=>x))(b))}if(o.myAnswer)actions.append((window.RFLocale?.trackText||((x)=>x))(button('Отозвать ответ',()=>mutate('guildTeamRsvp',{...key,answer:null}))));c.append(actions);const freezeNote=el('p',window.RFFreeze?.text('event')||'','rf-freeze-control-note');freezeNote.setAttribute('data-rf-freeze-note','event');freezeNote.hidden=!freezeNote.textContent;c.append(freezeNote);
 for(const [v,label] of Object.entries(answers)){const names=o.responses.filter(r=>r.answer===v).map(r=>r.nickname);const row=el('p',label+' ('+names.length+'): '+(names.join(', ')||'—'),'hint');window.RFLocale?.bindFormat?.(row,'uiParts',[['ui',label],['raw',' ('+names.length+'): '+(names.join(', ')||'—')]]);c.append(row)}
 const planLabel=el('strong',o.plan?'Назначенный отряд: '+o.plan.teamName:'Отряд не назначен');window.RFLocale?.bindFormat?.(planLabel,'uiParts',o.plan?[['ui','Назначенный отряд:'],['raw',' '+o.plan.teamName]]:[['ui','Отряд не назначен']]);c.append(planLabel);if(o.plan)listRoster(c,o.plan.roster);
 if(x.canManage){const teams=select(x.templates.map(t=>[t.id,t.name]),'Без отряда');(window.RFLocale?window.RFLocale.setAttr(teams,'aria-label','Отряд для рейда'):teams.setAttribute('aria-label','Отряд для рейда'));teams.value=x.templates.some(t=>t.id===o.plan?.teamId)?o.plan.teamId:'';c.append(teams,(window.RFLocale?.trackText||((x)=>x))(button('Назначить текущий состав',()=>{const t=x.templates.find(t=>t.id===teams.value);mutate('guildTeamOccurrenceSet',{...key,teamId:t?.id||null,expectedRevision:t?.revision,expectedRosterRevision:t?.rosterRevision,expectedPlanRevision:o.planRevision})})))}
 body.append(c)}
 if(!x.occurrences.length)body.append((window.RFLocale?.trackText||((x)=>x))(el('p','Нет ближайших мероприятий, связанных с шаблоном рейда.','hint')));
 body.append((window.RFLocale?.trackText||((x)=>x))(el('h4','Шаблоны отрядов')));
 if(x.canManage){body.append(templateEditor(null));for(const t of x.templates)body.append(templateEditor(t))}
 else for(const t of x.templates){const c=card(t.name);listRoster(c,t.roster);body.append(c)}
 if(!x.templates.length)body.append((window.RFLocale?.trackText||((x)=>x))(el('p','Отряды ещё не созданы.','hint')));
 const history=x.history.filter(h=>h.teamName);if(history.length){const d=el('details');d.append((window.RFLocale?.trackText||((x)=>x))(el('summary','Отряды в связанных отчётах')));for(const h of history)d.append(el('p',h.name+' · '+h.teamName+' · '+new Date(h.occurrenceAt).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'}),'hint'));body.append(d)}
}
async function request(action,payload){const n=scope;if(!n||busy)return;busy=true;const r=++seq;(window.RFLocale?window.RFLocale.setText(status,'Загрузка…'):status.textContent='Загрузка…');refresh.disabled=true;try{const x=await api(action,{token:token(),guildId:n.gid,...payload});if(r===seq&&same(n,identity())&&x.guildId===n.gid){render(x);(window.RFLocale?window.RFLocale.setText(status,action==='guildTeamList'?'':'Сохранено.'):status.textContent=action==='guildTeamList'?'':'Сохранено.')}}
 catch(e){if(r===seq&&same(n,identity()))status.textContent=({TEAM_CHANGED:'Состав изменился. Обновите список.',TEAM_OCCURRENCE_CHANGED:'Мероприятие изменилось или уже началось. Обновите список.',TEAM_ROLE_IN_USE:'Роль используется. Сначала измените назначения участников.',TEAM_INVALID:'Проверьте название, роли и выбранного участника.',FORBIDDEN:'Недостаточно прав.'})[e?.code]||'Не удалось выполнить действие. Обновите список.'}
 finally{if(r===seq){busy=false;refresh.disabled=false}}}
function load(){if(sync()&&panel.open)request('guildTeamList',{})}
function mutate(a,p){if(!same(scope,identity())||!view)return;request(a,{...p,confirm:true})}
panel.ontoggle=()=>{if(panel.open)load()};
const auth=showAuth;showAuth=function(...a){clear();return auth(...a)};
const guilds=renderGuilds;renderGuilds=function(...a){const r=guilds(...a);sync();return r};
const tab=switchDashboardTab;switchDashboardTab=function(...a){const r=tab(...a);sync();return r};
sync();
})();
