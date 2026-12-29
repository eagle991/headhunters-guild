(function(){
'use strict';
let scope=null,view=null,seq=0,busy=false,loading=false,editId='',fieldDraft=[],selectedTool='',selectedUser='',request=null;
const identity=()=>{const m=myGuild();return current?.userId&&m?.guildId?{who:current,gid:m.guildId,role:m.role,uid:current.userId}:null},same=(a,b)=>a&&b&&a.who===b.who&&a.gid===b.gid&&a.role===b.role;
const visible=()=>!$('guildPanel').hidden||!$('managePanel').hidden&&!$('manageSettingsPane').hidden;
const manager=()=>['leader','officer'].includes(scope?.role);
const status=(s,error=false)=>{message(s,error,'guildToolState');message(s,error,'guildToolManageState')};
const op=(value,text)=>{const n=el('option',text);n.value=value;return n};
const button=(text,fn)=>{const b=el('button',text,'compact');b.type='button';b.disabled=busy;b.onclick=fn;return b};
const types={text:'Текст',number:'Число',boolean:'Да / нет',choice:'Выбор',date:'Дата'};
function clear(){seq++;scope=null;view=null;busy=false;loading=false;editId='';fieldDraft=[];selectedTool='';selectedUser='';request=null;for(const id of ['guildToolsPanel','guildToolManagePanel'])$(id).hidden=true;for(const id of ['guildToolRows','guildToolFields','guildToolDefinitions','guildToolEntryFields','guildToolReviewRows','guildToolHistory'])$(id).replaceChildren();$('guildToolName').value='';$('guildToolDescription').value='';status('')}
function sync(){const n=identity();if(!same(n,scope)){clear();scope=n}if(n)$('guildToolManagePanel').hidden=n.role!=='leader';return n}
function td(row,...nodes){const cell=el('td');for(const n of nodes)cell.append(typeof n==='string'?el('span',n):n);row.append(cell);return cell}
function table(container,headers,rows){const wrap=el('div',undefined,'home-dkp-table-wrap'),t=el('table',undefined,'home-dkp-table'),head=el('thead'),header=el('tr'),body=el('tbody');for(const h of headers){const th=el('th',h);th.setAttribute('scope','col');header.append(th)}head.append(header);body.append(...rows);t.append(head,body);wrap.append(t);container.append(wrap)}
function showValue(value){return value===undefined||value===null?'—':typeof value==='boolean'?value?'Да':'Нет':String(value)}
function drawFields(){const root=$('guildToolFields');root.replaceChildren();for(const f of fieldDraft){
 const row=el('div',undefined,'guild-card'),label=el('input'),type=el('select'),req=el('input'),opts=el('input'),l=el('label',undefined,'catalog-skill-check');label.value=f.label;label.placeholder='Название поля';label.maxLength=60;label.required=true;label.oninput=()=>{f.label=label.value};
 for(const [k,v] of Object.entries(types))type.append(op(k,v));type.value=f.type;type.disabled=!!f.id;type.onchange=()=>{f.type=type.value;opts.hidden=f.type!=='choice'};
 req.type='checkbox';req.checked=f.required;req.onchange=()=>{f.required=req.checked};l.append(req,el('span','Обязательное'));
 opts.placeholder='Варианты через ;';opts.value=(f.options||[]).join('; ');opts.hidden=f.type!=='choice';opts.oninput=()=>{f.options=opts.value.split(';').map(x=>x.trim()).filter(Boolean)};
 row.append(label,type,l,opts,button('Убрать поле',()=>{fieldDraft=fieldDraft.filter(x=>x!==f);drawFields()}));root.append(row)
}}
function resetDef(d=null){editId=d?.id||'';$('guildToolName').value=d?.name||'';$('guildToolDescription').value=d?.description||'';$('guildToolSelf').checked=d?.allowSelf??true;$('guildToolVisibility').value=d?.visibility||'guild';fieldDraft=d?d.fields.map(f=>({...f,options:[...(f.options||[])]})):[{label:'',type:'text',required:true,options:[]}];$('guildToolDefSave').textContent=d?'Сохранить таблицу':'Создать таблицу';drawFields()}
function payload(d,status=d.status){return {toolId:d.id,expectedRevision:d.revision,name:d.name,description:d.description,status,allowSelf:d.allowSelf,visibility:d.visibility,fields:d.fields,confirm:true}}
function drawDefinitions(){const root=$('guildToolDefinitions');root.replaceChildren();if(scope.role!=='leader')return;for(const d of view.definitions){const c=el('article',undefined,'guild-card'),actions=el('div',undefined,'guild-actions');c.append(el('strong',d.name),el('p',d.fields.length+' полей · '+(d.status==='active'?'Действует':'Архив')+' · '+(d.visibility==='guild'?'Видно гильдии':'Только игроку и руководству'),'hint'));actions.append(button('Редактировать',()=>resetDef(d)),button(d.status==='active'?'Архивировать':'Восстановить',()=>{if(confirm('Изменить статус таблицы «'+d.name+'»? История сохраняется.'))mutate('guildToolSave',payload(d,d.status==='active'?'archived':'active'))}));c.append(actions);root.append(c)}if(!root.children.length)root.append(el('p','Создайте первую таблицу для вашей игры.','hint'))}
function drawEntry(d){
 const root=$('guildToolEntryFields');root.replaceChildren();const can=!!d&&(manager()||d.allowSelf)&&d.status==='active';$('guildToolEntryForm').hidden=!can;if(!can)return;
 const people=$('guildToolEntryMember');people.replaceChildren(...(manager()?view.members:view.members.filter(m=>m.userId===scope.uid)).map(m=>op(m.userId,m.nickname)));people.value=[...people.options].some(o=>o.value===selectedUser)?selectedUser:scope.uid;selectedUser=people.value;
 const currentRow=view.rows.find(r=>r.toolId===d.id&&r.userId===selectedUser);for(const f of d.fields){
  const label=el('label',f.label+(f.required?' *':'')),input=el(f.type==='boolean'||f.type==='choice'?'select':'input');input.dataset.fieldId=f.id;input.dataset.fieldType=f.type;input.required=f.required;
  if(f.type==='boolean'){input.append(op('','Не указано'),op('true','Да'),op('false','Нет'))}
  else if(f.type==='choice'){input.append(op('','Не выбрано'),...f.options.map(x=>op(x,x)))}
  else{input.type=f.type==='number'?'number':f.type==='date'?'date':'text';if(f.type==='number'){input.step='any';input.min='-1000000000000';input.max='1000000000000'}else if(f.type==='text')input.maxLength=200}
  const value=currentRow?.values?.[f.id];input.value=value===undefined?'':String(value);if(f.type==='choice'&&value!==undefined&&!f.options.includes(value))input.value='';
  label.append(input);root.append(label)
 }
}
function drawData(){const root=$('guildToolRows'),history=$('guildToolHistory');root.replaceChildren();history.replaceChildren();
 const d=view.definitions.find(x=>x.id===selectedTool);if(!d){$('guildToolEntryForm').hidden=true;return}
 $('guildToolDescriptionRead').textContent=d.description||'';const rows=view.rows.filter(r=>r.toolId===d.id);const records=rows.map(r=>{const tr=el('tr');td(tr,memberLink(r.nickname,r.userId));for(const f of d.fields)td(tr,showValue(r.values[f.id]));return tr});
 if(records.length)table(root,['Игрок',...d.fields.map(f=>f.label)],records);else root.append(el('p','Подтверждённых записей пока нет.','hint'));
 const logs=(manager()?view.history:view.ownHistory).filter(x=>x.toolId===d.id);for(const r of logs){const detail=el('details',undefined,'guild-card'),summary=el('summary',r.nickname+' · '+({approved:'Подтверждено',rejected:'Отклонено',withdrawn:'Отозвано'}[r.status])+' · '+String(r.decidedAt||'').slice(0,10));detail.append(summary);for(const f of r.fields)detail.append(el('p',f.label+': '+showValue(r.values[f.id]),'hint'));if(r.reason)detail.append(el('p',r.reason,'hint'));history.append(detail)}
 drawEntry(d)
}
function drawReviews(){const root=$('guildToolReviewRows');root.replaceChildren();for(const r of view.pending){const c=el('article',undefined,'guild-card'),actions=el('div',undefined,'guild-actions');c.append(el('strong',r.toolName+' · '+r.nickname));for(const f of r.fields)c.append(el('p',f.label+': '+showValue(r.values[f.id]),'hint'));
 if(manager()){if(r.userId!==scope.uid||scope.role==='leader')actions.append(button('Подтвердить',()=>{if(confirm('Подтвердить эту запись?'))mutate('guildToolDecide',{reviewId:r.id,decision:'approve',confirm:true})}),button('Отклонить',()=>{const reason=prompt('Причина отклонения');if(reason?.trim())mutate('guildToolDecide',{reviewId:r.id,decision:'reject',reason:reason.trim(),confirm:true})}))}
 if(r.submittedBy===scope.uid||manager())actions.append(button('Отозвать',()=>{if(confirm('Отозвать заявку?'))mutate('guildToolWithdraw',{reviewId:r.id,confirm:true})}));c.append(actions);root.append(c)
 }}
function render(x){view=x;const active=x.definitions.filter(d=>d.status==='active'),available=manager()?x.definitions:active;
 $('guildToolsPanel').hidden=!available.length;$('guildToolManagePanel').hidden=scope.role!=='leader';const sel=$('guildToolSelect');sel.replaceChildren(...available.map(d=>op(d.id,d.name+(d.status==='archived'?' · архив':''))));selectedTool=available.some(d=>d.id===selectedTool)?selectedTool:available[0]?.id||'';sel.value=selectedTool;drawDefinitions();drawData();drawReviews()
}
async function load(force=false){const n=sync();if(!n||!visible()||busy||loading||!force&&view)return;const r=++seq;loading=true;try{const x=await api('guildToolList',{token:token(),guildId:n.gid});if(r===seq&&same(n,identity())&&x.guildId===n.gid){if(!view&&n.role==='leader')resetDef();render(x);status('')}}catch(e){if(r===seq&&same(n,identity()))status('Не удалось загрузить таблицы. Обновите список.',true)}finally{if(r===seq)loading=false}}
const errors={GTOOL_INVALID:'Проверьте поля и значения.',GTOOL_REQUIRED:'Заполните обязательные поля.',GTOOL_CHANGED:'Таблица изменилась. Обновите данные.',GTOOL_PENDING:'Для этого игрока уже есть заявка на проверку.',GTOOL_NOT_PENDING:'Заявка уже обработана.',GTOOL_EXISTS:'Такое название уже существует.',GTOOL_LIMIT:'Достигнут лимит таблиц.',SELF_REVIEW:'Нельзя подтверждать собственную запись.',FORBIDDEN:'Недостаточно прав.'};
async function mutate(action,p){const n=scope;if(!n||!same(n,identity())||busy)return false;busy=true;const r=++seq;status('Сохраняем…');try{const x=await api(action,{...p,token:token(),guildId:n.gid});if(r!==seq||!same(n,identity()))return false;busy=false;render(x);status('Сохранено.');return true}catch(e){if(r===seq&&same(n,identity()))status(errors[e.code]||'Не удалось сохранить. Обновите данные перед повтором.',true);return false}finally{if(r===seq)busy=false}}
$('guildToolAddField').onclick=()=>{if(fieldDraft.length<12){fieldDraft.push({label:'',type:'text',required:false,options:[]});drawFields()}};
$('guildToolReset').onclick=()=>resetDef();
$('guildToolDefForm').onsubmit=async e=>{e.preventDefault();if(!view?.canDefine||!confirm('Сохранить определение таблицы?'))return;const old=view.definitions.find(d=>d.id===editId),fields=fieldDraft.map(f=>({...f,options:f.type==='choice'?f.options:[]}));if(await mutate('guildToolSave',{toolId:old?.id,expectedRevision:old?.revision,name:$('guildToolName').value,description:$('guildToolDescription').value,status:old?.status||'active',allowSelf:$('guildToolSelf').checked,visibility:$('guildToolVisibility').value,fields,confirm:true}))resetDef()};
$('guildToolSelect').onchange=()=>{selectedTool=$('guildToolSelect').value;request=null;drawData()};
$('guildToolEntryMember').onchange=()=>{selectedUser=$('guildToolEntryMember').value;request=null;drawEntry(view.definitions.find(x=>x.id===selectedTool))};
$('guildToolEntryForm').onsubmit=async e=>{e.preventDefault();const d=view?.definitions.find(x=>x.id===selectedTool);if(!d||!confirm('Отправить данные на проверку?'))return;const values={};for(const input of $('guildToolEntryFields').querySelectorAll('input,select')){if(!input.value)continue;const type=input.dataset.fieldType;values[input.dataset.fieldId]=type==='number'?Number(input.value):type==='boolean'?input.value==='true':input.value}
 const key=JSON.stringify([d.id,d.revision,selectedUser,values]);if(!request||request.key!==key)request={key,id:crypto.randomUUID?.()||'tool_'+Date.now()+'_'+Math.random().toString(36).slice(2)};if(await mutate('guildToolSubmit',{toolId:d.id,expectedRevision:d.revision,userId:selectedUser,values,requestId:request.id,confirm:true}))request=null};
$('guildToolRefresh').onclick=()=>load(true);$('guildToolManageRefresh').onclick=()=>load(true);
const auth=showAuth;showAuth=function(...a){clear();return auth(...a)};const guilds=renderGuilds;renderGuilds=function(...a){const r=guilds(...a);sync();if(visible())load();return r};
const tab=switchDashboardTab;switchDashboardTab=function(...a){const r=tab(...a);if(visible())load();return r};const pane=selectManagementSection;selectManagementSection=function(...a){const r=pane(...a);if(visible())load();return r};
resetDef();if(identity()){sync();if(visible())load()}else clear();
})();
