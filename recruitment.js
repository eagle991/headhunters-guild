/* Recruitment form and manager panel, independent of existing membership/role operations. */
(()=>{
'use strict';
const q=id=>document.getElementById(id);
const mk=(tag,txt,cls)=>{const a=document.createElement(tag);if(txt!==undefined)a.textContent=txt;if(cls)a.className=cls;return a};
const btn=(txt,fn)=>{const b=mk('button',txt,'compact');b.type='button';b.onclick=fn;return b};
const types={text:'Текст',number:'Число',boolean:'Да / нет',choice:'Выбор'};
const stages={submitted:'Подана',review:'На проверке',trial:'Испытательный срок',recommended:'Рекомендован',not_recommended:'Не рекомендован',legacy:'Без анкеты',accepted:'Принята',rejected:'Отклонена',withdrawn:'Отозвана',closed:'Закрыта',pending:'Ожидает решения'};
const errors={RECRUIT_CHANGED:'Анкета изменилась. Обновите и повторите.',RECRUIT_REQUIRED:'Заполните обязательные поля.',RECRUIT_INVALID:'Проверьте значения полей.',RECRUIT_PENDING:'Анкета уже заполнена.',FORBIDDEN:'Недостаточно прав.'};
const apiCall=(a,p)=>api(a,{...p,token:token()});
let session=0, busy=false, membership=null;
function reset(data){++session;busy=false;membership=data?.membership||null;const panel=q('recruitmentManager');if(panel){panel.hidden=!(membership&&['leader','officer'].includes(membership.role));q('recruitmentManagerBody')?.replaceChildren()};const d=q('recruitmentDialog');if(d?.open)d.close();q('recruitmentDialogBody')?.replaceChildren()}
window.RFRecruitmentRender=reset;
function err(e){return errors[e?.code]||'Не удалось выполнить операцию. Обновите данные.'}
function fieldInput(f){let n;if(f.type==='choice'||f.type==='boolean'){n=mk('select');n.append(new Option('—',''));for(const x of (f.type==='boolean'?['Да','Нет']:f.options||[]))n.append(new Option(x,x));}else{n=mk('input');n.type=f.type==='number'?'number':'text';if(f.type==='number')n.step='any';else n.maxLength=200;}n.required=!!f.required;return n}
function answerValue(f,n){if(n.value==='')return undefined;if(f.type==='number')return Number(n.value);if(f.type==='boolean')return n.value==='Да';return n.value}
function stageLabel(s){return stages[s]||s}
function appendAnswers(parent,fields,values){const ul=mk('div',undefined,'guild-list');for(const f of fields||[]){const v=values?.[f.id];ul.append(mk('p',f.label+': '+(v===undefined?'—':typeof v==='boolean'?(v?'Да':'Нет'):String(v))))}parent.append(ul)}
window.RFRecruitmentOpen=async function(g,complete=false){
 if(!current||current.role==='guest')return;
 const gen=++session,who=current,d=q('recruitmentDialog'),body=q('recruitmentDialogBody');if(!d||!body)return;
 q('recruitmentDialogTitle').textContent='Набор игроков — '+g.name;body.replaceChildren((window.RFLocale?.trackText||((x)=>x))(mk('p','Загрузка…')));if(!d.open)d.showModal();
 try{
 const x=await apiCall('guildRecruitmentGet',{guildId:g.id});if(gen!==session||who!==current||!d.open)return;
 body.replaceChildren();if(x.config.description)body.append(mk('p',x.config.description));
 if(x.own?.length){const h=mk('details');h.append((window.RFLocale?.trackText||((x)=>x))(mk('summary','Моя история анкет')));for(const a of x.own){h.append(mk('p',stageLabel(a.status)+' · '+stageLabel(a.stage)));appendAnswers(h,a.fields,a.values)}body.append(h)}
 const editable=complete&&x.pending?x.own?.find(a=>a.status==='pending'):null;
 if(complete&&!x.needsDetails&&!editable){body.append((window.RFLocale?.trackText||((x)=>x))(mk('p','Дополнительные поля не требуются.')));return}
 if(!x.config.enabled&&!editable){if(!complete)body.append(btn('Подать обычную заявку',()=>{d.close();guildAction('guildApply',{guildId:g.id},'Заявка отправлена.')}));return}
 const form=mk('form'),controls=[];form.append((window.RFLocale?.trackText||((x)=>x))(mk('p','Только игровые сведения. Не вводите реальные ФИО, адреса, телефоны, пароли.','hint')));
 for(const f of (editable?editable.fields:x.config.fields)){const label=mk('label',f.label+(f.required?' *':'')),n=fieldInput(f);if(editable&&editable.values?.[f.id]!==undefined){const v=editable.values[f.id];n.value=typeof v==='boolean'?(v?'Да':'Нет'):String(v)}label.append(n);form.append(label);controls.push([f,n])}
 const submit=mk('button',editable?'Исправить анкету':complete?'Дополнить текущую заявку':'Подать заявку','primary');submit.type='submit';const state=mk('p','','message');form.append(submit,state);body.append(form);
 form.onsubmit=async ev=>{ev.preventDefault();if(busy||gen!==session||who!==current)return;const values={};for(const [f,n] of controls){const v=answerValue(f,n);if(v!==undefined)values[f.id]=v}
 if(!complete){d.close();guildAction('guildApply',{guildId:g.id,recruitmentRevision:x.config.revision,recruitmentValues:values},'Заявка отправлена.');return}
 busy=true;submit.disabled=true;
 try{if(editable){await apiCall('guildRecruitmentEdit',{guildId:g.id,applicationId:editable.id,expectedVersion:editable.version,values,confirm:true})}else{await apiCall('guildRecruitmentComplete',{guildId:g.id,expectedRevision:x.config.revision,values,confirm:true})};if(gen===session&&who===current){d.close();await loadGuilds()}}
 catch(e){if(gen===session&&who===current)state.textContent=err(e)}
 finally{if(gen===session){busy=false;submit.disabled=false}}
 };
 }catch(e){if(gen===session&&who===current)body.replaceChildren(mk('p',err(e),'message'))}
};
function buildConfig(x,body){
 const box=mk('form',undefined,'guild-card'),enabled=mk('input');enabled.type='checkbox';enabled.checked=x.config.enabled;const l=(window.RFLocale?.trackText||((x)=>x))(mk('label','Использовать анкету кандидатов'));l.prepend(enabled);const desc=mk('textarea');desc.maxLength=300;desc.value=x.config.description||'';const labels=mk('div');box.append(mk('h4','Настройки набора'),l,(window.RFLocale?.trackText||((x)=>x))(mk('p','Только игровые критерии, максимум 8 вопросов. Не запрашивайте личные данные и пароли.','hint')),(window.RFLocale?.trackText||((x)=>x))(mk('label','Условия набора')),desc,labels);const rows=[];
 function add(f={}){if(rows.length>=8)return;const row=mk('div',undefined,'guild-card');const name=mk('input');name.required=true;name.maxLength=60;name.value=f.label||'';name.placeholder='Вопрос (игровой критерий)';
 const type=mk('select');for(const [v,t] of Object.entries(types))type.append(new Option(t,v));type.value=f.type||'text';const req=mk('input');req.type='checkbox';req.checked=!!f.required;const reqL=(window.RFLocale?.trackText||((x)=>x))(mk('label','Обязательный'));reqL.prepend(req);
 const options=mk('input');options.placeholder='Варианты через ;';options.maxLength=510;options.value=(f.options||[]).join(';');options.hidden=type.value!=='choice';type.onchange=()=>options.hidden=type.value!=='choice';
 const r={id:f.id,row,name,type,req,options};rows.push(r);row.append(name,type,reqL,options,(window.RFLocale?.trackText||((x)=>x))(btn('Удалить',()=>{rows.splice(rows.indexOf(r),1);row.remove()})));labels.append(row)}
 for(const f of x.config.fields)add(f);box.append(btn('+ Вопрос',()=>add()));const save=(window.RFLocale?.trackText||((x)=>x))(mk('button','Сохранить анкету','primary'));save.type='submit';box.append(save);body.append(box);
 const history=mk('details');history.append((window.RFLocale?.trackText||((x)=>x))(mk('summary','Архив версий анкеты')));for(const old of x.configHistory||[]){const c=mk('div',undefined,'guild-card');c.append(mk('p',(old.enabled?'Активная':'Отключена')+' · '+(old.description||'Без условий')+' · '+old.fields.length+' вопросов'));for(const f of old.fields)c.append(mk('p',f.label));c.append((window.RFLocale?.trackText||((x)=>x))(btn('Восстановить эту версию',()=>{if(confirm('Восстановить анкету? Уже поданные анкеты сохранят свои поля.'))managerWrite('guildRecruitmentRestoreForm',{expectedRevision:x.config.revision,restoreRevision:old.revision})})));history.append(c)}body.append(history);
 box.onsubmit=async e=>{e.preventDefault();const fields=rows.map(r=>({id:r.id,label:r.name.value,type:r.type.value,required:r.req.checked,options:r.type.value==='choice'?r.options.value.split(';').map(s=>s.trim()).filter(Boolean):[]}));await managerWrite('guildRecruitmentSave',{expectedRevision:x.config.revision,enabled:enabled.checked,description:desc.value,fields})}
}
async function managerWrite(a,p){if(busy||!membership||!['leader','officer'].includes(membership.role))return;const gen=session,who=current;busy=true;try{const x=await apiCall(a,{...p,guildId:membership.guildId,confirm:true});if(gen===session&&who===current)renderManagement(x)}catch(e){if(gen===session&&who===current)q('recruitmentManagerStatus').textContent=err(e)}finally{if(gen===session)busy=false}}
function renderManagement(x){const b=q('recruitmentManagerBody');if(!membership||x.guildId!==membership.guildId||!b)return;b.replaceChildren();q('recruitmentManagerStatus').textContent='';if(membership.role==='leader')buildConfig(x,b);
 b.append(mk('h4','Заявки и испытательный срок'));
 for(const a of x.applications||[]){const card=mk('div',undefined,'guild-card');card.append(mk('strong',a.nickname+' — '+stageLabel(a.stage)));appendAnswers(card,a.fields,a.values);if(a.id){const stage=mk('select');for(const k of ['submitted','review','trial','recommended','not_recommended'])stage.append(new Option(stageLabel(k),k));stage.value=a.stage;const note=mk('input');note.maxLength=250;note.value=a.note||'';note.placeholder='Закрытая игровая заметка';card.append(stage,note,btn('Сохранить этап',()=>managerWrite('guildRecruitmentReview',{userId:a.userId,applicationId:a.id,expectedVersion:a.version,stage:stage.value,note:note.value})))}else card.append((window.RFLocale?.trackText||((x)=>x))(mk('p','Обычная заявка без сохранённой анкеты.','hint')));
 if(membership.role==='leader')card.append(btn('Принять в гильдию',()=>{if(confirm('Принять '+a.nickname+' в гильдию?'))guildAction('guildDecide',{guildId:membership.guildId,userId:a.userId,expectedApplicationVersion:a.id?a.version:undefined,decision:'accept'},'Игрок принят.')}),btn('Отклонить заявку',()=>{if(confirm('Отклонить заявку '+a.nickname+'?'))guildAction('guildDecide',{guildId:membership.guildId,userId:a.userId,expectedApplicationVersion:a.id?a.version:undefined,decision:'reject'},'Заявка отклонена.')}));else card.append((window.RFLocale?.trackText||((x)=>x))(mk('p','Доступна рекомендация; окончательное решение принимает глава.','hint')));b.append(card)}
 if(!x.applications?.length)b.append((window.RFLocale?.trackText||((x)=>x))(mk('p','Нет ожидающих заявок.','muted')));
 const history=mk('details');history.append((window.RFLocale?.trackText||((x)=>x))(mk('summary','История завершённых анкет')));for(const a of x.history||[]){const p=mk('div',undefined,'guild-card');p.append(mk('strong',a.nickname+' — '+stageLabel(a.status)));appendAnswers(p,a.fields,a.values);if(a.note)p.append(mk('p','Заметка: '+a.note));history.append(p)}b.append(history);
 const journal=mk('details'),names={recruit_config:'Анкета изменена',recruit_application:'Анкета получена',recruit_stage:'Этап изменён',recruit_edit:'Кандидат исправил анкету',recruit_decision:'Решение'};journal.append((window.RFLocale?.trackText||((x)=>x))(mk('summary','Журнал действий набора')));for(const row of x.journal||[])journal.append(mk('p',[row.at,row.actor,names[row.action],row.stage&&stageLabel(row.stage),row.status&&stageLabel(row.status)].filter(Boolean).join(' · ')));b.append(journal)
}
async function refresh(){if(busy||!membership||!['leader','officer'].includes(membership.role))return;const who=current,gen=session;busy=true;(window.RFLocale?window.RFLocale.setText(q('recruitmentManagerStatus'),'Загрузка…'):q('recruitmentManagerStatus').textContent='Загрузка…');try{const x=await apiCall('guildRecruitmentManage',{guildId:membership.guildId});if(gen===session&&who===current)renderManagement(x)}catch(e){if(gen===session&&who===current)q('recruitmentManagerStatus').textContent=err(e)}finally{if(gen===session)busy=false}}
document.addEventListener('DOMContentLoaded',()=>{q('recruitmentClose')?.addEventListener('click',()=>q('recruitmentDialog').close());q('recruitmentManagerRefresh')?.addEventListener('click',refresh)});
})();
