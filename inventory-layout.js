(function(){
'use strict';
let scope=null,view=null,seq=0,busy=false,loading=false,dirty=false,tabs=[],assignments=[];
const identity=()=>{const m=myGuild();return current?.userId&&m?.guildId?{who:current,gid:m.guildId,role:m.role}:null},same=(a,b)=>a&&b&&a.who===b.who&&a.gid===b.gid&&a.role===b.role;
const visible=()=>!$('managePanel').hidden&&!$('manageSettingsPane').hidden;
const status=(s,error=false)=>message(s,error,'inventoryLayoutState');
const op=(value,text)=>{const n=el('option',text);n.value=value;return n};
const button=(text,fn)=>{const b=el('button',text,'compact');b.type='button';b.disabled=busy;b.onclick=fn;return b};
const newId=()=>{if(typeof crypto.randomUUID==='function')return 'layout-'+crypto.randomUUID();const a=crypto.getRandomValues(new Uint8Array(16));a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;const h=[...a].map(x=>x.toString(16).padStart(2,'0')).join('');return 'layout-'+h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)};
function clear(){seq++;scope=null;view=null;busy=false;loading=false;dirty=false;tabs=[];assignments=[];$('inventoryLayoutPanel').hidden=true;$('inventoryLayoutTabs').replaceChildren();$('inventoryLayoutAssignments').replaceChildren();$('inventoryLayoutTabName').value='';status('');controls()}
function sync(){const n=identity();if(!same(n,scope)){clear();scope=n}if(n)$('inventoryLayoutPanel').hidden=n.role!=='leader';return n}
function controls(){const locked=busy||loading||!view?.canEdit;$('inventoryLayoutSave').disabled=locked||!dirty;$('inventoryLayoutRefresh').disabled=busy||loading;$('inventoryLayoutAdd').disabled=locked||tabs.length>=30;$('inventoryLayoutDefaults').disabled=locked||view.configured;$('inventoryLayoutTabName').disabled=locked}
function update(){dirty=true;controls()}
function move(i,delta){const j=i+delta;if(j<0||j>=tabs.length)return;[tabs[i],tabs[j]]=[tabs[j],tabs[i]];update();draw()}
function draw(){
 const ts=$('inventoryLayoutTabs');ts.replaceChildren();tabs.forEach((t,i)=>{
  const row=el('article',undefined,'guild-card'),actions=el('div',undefined,'guild-actions'),name=el('input');name.value=t.name;name.maxLength=60;name.required=true;name.disabled=busy;name.setAttribute('aria-label','Название вкладки');name.oninput=()=>{t.name=name.value;update();drawAssignments()};
  const up=button('↑',()=>move(i,-1)),down=button('↓',()=>move(i,1));up.disabled=busy||i===0;down.disabled=busy||i===tabs.length-1;up.setAttribute('aria-label','Выше');down.setAttribute('aria-label','Ниже');
  actions.append(up,down,button(t.status==='active'?'Архивировать':'Восстановить',()=>{t.status=t.status==='active'?'archived':'active';update();draw()}));
  row.append(name,el('p',t.status==='active'?'Активная вкладка':'Архив · назначенные слоты попадут в «Другие»','hint'),actions);ts.append(row)
 });
 if(!tabs.length)ts.append(el('p','Добавьте собственную вкладку или перенесите текущую компоновку.','hint'));
 drawAssignments();controls()
}
function drawAssignments(){
 const root=$('inventoryLayoutAssignments');root.replaceChildren();if(!view)return;
 const available=view.available||{slots:[],categories:[]};
 const records=[...available.slots.map(x=>({kind:'slot',key:x.key,label:x.label})),...available.categories.map(x=>({kind:'category',key:x.id,label:x.path+(x.effectiveStatus==='archived'?' · архив':'')}))];
 for(const a of assignments)if(!records.some(x=>x.kind===a.kind&&x.key===a.key))records.push({kind:a.kind,key:a.key,label:'Недоступная запись · '+a.key});
 const wrap=el('div',undefined,'home-dkp-table-wrap'),table=el('table',undefined,'home-dkp-table'),head=el('thead'),header=el('tr'),body=el('tbody');for(const x of ['Тип','Слот / категория','Вкладка'])header.append(el('th',x));head.append(header);table.append(head,body);wrap.append(table);
 for(const x of records){const row=el('tr'),cell=el('td'),sel=el('select');sel.setAttribute('aria-label','Вкладка: '+x.label);sel.append(op('','Другие / не назначено'),...tabs.map(t=>op(t.id,(t.name||'Без названия')+(t.status==='archived'?' · архив':''))));
  sel.value=assignments.find(a=>a.kind===x.kind&&a.key===x.key)?.tabId||'';sel.disabled=busy;sel.onchange=()=>{assignments=assignments.filter(a=>a.kind!==x.kind||a.key!==x.key);if(sel.value)assignments.push({kind:x.kind,key:x.key,tabId:sel.value});update()};cell.append(sel);row.append(el('td',x.kind==='slot'?'Слот':'Категория'),el('td',x.label),cell);body.append(row)}
 if(!records.length)root.append(el('p','Сначала добавьте предметы и категории в каталог.','hint'));else root.append(wrap)
}
function legacyDefaults(){
 if(!view||view.configured)return;const groups=new Map(),add=(group,key)=>{if(!groups.has(group))groups.set(group,[]);groups.get(group).push(key)};
 if(catalogData?.guildId===scope.gid&&catalogData.equipment?.slots){for(const [group,slots] of gearGroupOrder(catalogData))for(const slot of slots)add(group,slot.key)}
 else for(const slot of view.available.slots||[])add(gearSlotFallback(slot.label),slot.key);
 tabs=[];assignments=[];for(const [name,keys] of groups){const id=newId();tabs.push({id,name,status:'active'});for(const key of keys)assignments.push({kind:'slot',key,tabId:id})}update();draw()
}
function paint(x){view=x;tabs=x.tabs.map(t=>({...t}));assignments=x.assignments.map(a=>({...a}));dirty=false;$('inventoryLayoutOrigin').textContent=x.configured?'Ваша собственная компоновка действует в инвентаре.':'Сейчас используется прежняя компоновка. При желании перенесите её в конструктор или создайте свои вкладки.';draw()}
async function load(force=false){const n=sync();if(n?.role!=='leader'||!visible()||loading||busy||!force&&view)return;const r=++seq;loading=true;controls();status('Загрузка…');try{const x=await api('guildInventoryLayoutGet',{token:token(),guildId:n.gid});if(r===seq&&same(n,identity())&&x.guildId===n.gid){loading=false;paint(x);status('')}}catch(e){if(r===seq&&same(n,identity()))status('Не удалось загрузить компоновку инвентаря.',true)}finally{if(r===seq){loading=false;controls()}}}
$('inventoryLayoutRefresh').onclick=()=>{if(!dirty||confirm('Сбросить несохранённую компоновку?'))load(true)};
$('inventoryLayoutDefaults').onclick=()=>{if(!dirty||confirm('Заменить черновик текущей компоновкой?'))legacyDefaults()};
$('inventoryLayoutAdd').onclick=()=>{const name=$('inventoryLayoutTabName').value.trim();if(!name||tabs.length>=30)return;if(tabs.some(t=>t.name.toLowerCase()===name.toLowerCase())||name.toLowerCase()==='другие'){status('Такое название уже есть или зарезервировано.',true);return}tabs.push({id:newId(),name,status:'active'});$('inventoryLayoutTabName').value='';update();draw()};
$('inventoryLayoutSave').onclick=async()=>{const n=sync();if(!view?.canEdit||!dirty||busy||loading||!same(n,scope)||!confirm('Сохранить компоновку инвентаря? Предметы и заточка не изменятся.'))return;
 const r=++seq;busy=true;controls();status('Сохраняем…');try{const x=await api('guildInventoryLayoutSave',{token:token(),guildId:n.gid,tabs,assignments,expectedRevision:view.revision,confirm:true});if(r===seq&&same(n,identity())){busy=false;paint(x);status('Компоновка сохранена.');loadCatalog(true)}}catch(e){if(r===seq&&same(n,identity()))status(({INV_LAYOUT_CHANGED:'Компоновка изменена в другой вкладке. Обновите список.',INV_LAYOUT_INVALID:'Проверьте названия, вкладки и назначения.',INV_LAYOUT_EXISTS:'Название уже используется или зарезервировано.',INV_LAYOUT_DUPLICATE:'Каждый слот или раздел можно назначить только один раз.',FORBIDDEN:'Недостаточно прав.'})[e.code]||'Не удалось сохранить. Обновите данные.',true)}finally{if(r===seq){busy=false;controls()}}};
const auth=showAuth;showAuth=function(...a){clear();return auth(...a)};const guilds=renderGuilds;renderGuilds=function(...a){const r=guilds(...a);sync();if(visible())load();return r};const tab=switchDashboardTab;switchDashboardTab=function(...a){const r=tab(...a);if(visible())load();return r};const pane=selectManagementSection;selectManagementSection=function(...a){const r=pane(...a);if(visible())load();return r};
if(identity()){sync();if(visible())load()}else clear();
})();
