(function(){
'use strict';
const ids={guild:['guildTab','guildHeading'],raids:['raidsTab','raidsHeading'],dkp:['dkpTab','dkpPanelHeading','homeDkpHeading'],character:['characterTab','characterHeading'],loot:['lootTab','lootPanelHeading'],items:['itemsTab','itemsPanelHeading'],community:['communityTab','communityHeading']};
const fields=[...document.querySelectorAll('[data-rf-term-input]')],panel=$('guildTerminologyPanel'),form=$('guildTerminologyForm');
let scope=null,revision=null,game=null,saving=false,loaded=null;
function labels(){return myGuild()?.terminology?.labels||{}}
function decorate(node,key,override){
 if(!node)return;
 let def=node.querySelector(':scope > .rf-term-default'),custom=node.querySelector(':scope > .rf-term-custom');
 const value=override===undefined?labels()[key]:override;
 if(!def||!custom){
  if(!value)return; // Defaults untouched until this node actually has a custom label.
  def=document.createElement('span');def.className='rf-term-default';def.append(...node.childNodes);
  custom=document.createElement('span');custom.className='rf-term-custom';custom.setAttribute('translate','no');
  node.append(def,custom);
 }
 def.hidden=!!value;custom.hidden=!value;
 if(custom.textContent!==(value||''))custom.textContent=value||'';
}
function paintLabels(clear=false){
 for(const [key,targets] of Object.entries(ids))for(const id of targets)decorate($(id),key,clear?'':undefined);
 for(const card of document.querySelectorAll('[data-rf-portal-shortcut]'))decorate(card.querySelector('strong'),card.dataset.rfPortalShortcut,clear?'':undefined);
 for(const node of document.querySelectorAll('[data-rf-terminology]'))decorate(node,node.dataset.rfTerminology,clear?'':undefined);
}
function inputValues(){return Object.fromEntries(fields.filter(x=>x.value.trim()).map(x=>[x.dataset.rfTermInput,x.value]))}
function controls(){
 const ready=!!loaded&&myGuild()?.role==='leader'&&!saving;
 for(const f of fields)f.disabled=!ready;
 $('guildTerminologySave').disabled=!ready||JSON.stringify(inputValues())===JSON.stringify(loaded?.labels||{});
 $('guildTerminologyReset').disabled=!ready||!fields.some(f=>f.value);
}
function syncForm(){
 const m=myGuild(),key=m&&current?current.userId+':'+m.guildId:null,state=m?.terminology;
 if(key!==scope||game!==state?.game||revision!==state?.revision){
  scope=key;game=state?.game;revision=state?.revision;loaded=state||null;saving=false;
  for(const f of fields)f.value=state?.labels?.[f.dataset.rfTermInput]||'';
  message('',false,'guildTerminologyState');
 }
 panel.hidden=m?.role!=='leader';controls()
}
function clear(){
 paintLabels(true);scope=null;game=null;revision=null;loaded=null;saving=false;panel.hidden=true;
 for(const f of fields)f.value='';message('',false,'guildTerminologyState');controls();
}
function accept(x){
 const m=myGuild();if(!m||x.guildId!==m.guildId||!x.terminology?.revision)return;
 m.terminology=x.terminology;paintLabels();syncForm()
}
window.RFTerminology={decorate,accept};
for(const f of fields)f.oninput=controls;
$('guildTerminologyReset').onclick=()=>{for(const f of fields)f.value='';controls()};
form.onsubmit=async e=>{
 e.preventDefault();const m=myGuild(),who=current,base=loaded,values=inputValues();
 if(!m||m.role!=='leader'||saving||!base||!who||$('guildTerminologySave').disabled)return;
 if(Object.values(values).some(v=>Array.from(v).length>32)){message('Название должно содержать не более 32 символов.',true,'guildTerminologyState');return}
 saving=true;controls();message('Сохраняем…',false,'guildTerminologyState');
 try{const x=await api('guildTerminologySave',{token:token(),guildId:m.guildId,game:base.game,expectedRevision:base.revision,labels:values,confirm:true});
  if(current!==who||myGuild()?.guildId!==m.guildId)return;
  accept(x);message('Названия сохранены.',false,'guildTerminologyState');
 }catch(e){if(current===who&&myGuild()?.guildId===m.guildId)message(e?.code==='TERMINOLOGY_CHANGED'?'Названия изменились. Обновите данные гильдии.':'Не удалось сохранить названия.',true,'guildTerminologyState')}
 finally{if(current===who&&myGuild()?.guildId===m.guildId){saving=false;controls()}}
};
const nav=syncTaskNavigation;syncTaskNavigation=function(...a){const r=nav(...a);paintLabels();return r};
const guild=renderGuilds;renderGuilds=function(...a){const r=guild(...a);paintLabels();syncForm();return r};
const auth=showAuth;showAuth=function(...a){clear();return auth(...a)};
const dashboard=showDashboard;showDashboard=function(...a){clear();return dashboard(...a)};
paintLabels();syncForm();
})();
