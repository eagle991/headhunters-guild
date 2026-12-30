(function(){
'use strict';
let scope=null,view=null,seq=0,loading=false,saving=false,dirty=false;
const identity=()=>{const m=myGuild();return current?.userId&&m?.guildId?{who:current,gid:m.guildId,role:m.role}:null},same=(a,b)=>a&&b&&a.who===b.who&&a.gid===b.gid&&a.role===b.role;
const inputs=['gameConfigName','gameConfigPlatform','gameConfigRegion','gameConfigServer','gameConfigZone'];
const visible=()=>$('managePanel')&&!$('managePanel').hidden&&!$('manageSettingsPane').hidden;
const allowed=n=>n?.role==='leader';
function status(text,error=false){message(text,error,'gameConfigState')}
function controls(){const locked=loading||saving||!view?.canEdit;for(const id of inputs)$(id).disabled=locked;$('gameConfigSave').disabled=locked||!dirty;$('gameConfigRefresh').disabled=loading||saving}
function clear(){seq++;scope=null;view=null;loading=false;saving=false;dirty=false;$('guildGameConfigPanel').hidden=true;$('gameConfigZones').replaceChildren();for(const id of inputs)$(id).value='';status('');controls()}
function sync(){const n=identity();if(!same(n,scope)){clear();scope=n}if(n)$('guildGameConfigPanel').hidden=!allowed(n);return n}
function paint(x,reset=false){
 if(!same(scope,identity())||x.guildId!==scope.gid)return;
 view=x;window.RFTerminology?.accept(x);$('guildGameConfigPanel').hidden=!allowed(scope)||!x.canEdit;
 if(!x.canEdit){controls();return}
 if(!dirty||reset){const c=x.config;
  $('gameConfigName').value=c.gameName;$('gameConfigPlatform').value=c.platform;$('gameConfigRegion').value=c.region;$('gameConfigServer').value=c.server;$('gameConfigZone').value=c.timezone;
  const list=$('gameConfigZones');list.replaceChildren();for(const z of x.timezoneChoices||[]){const o=el('option');o.value=z;list.append(o)}
  dirty=false;(window.RFLocale?window.RFLocale.setText($('gameConfigOrigin'),c.configured?'Параметры игры сохранены для вашей гильдии.':'Текущая гильдия использует прежние настройки RF Online Next. Можно указать любую игру.'):$('gameConfigOrigin').textContent=c.configured?'Параметры игры сохранены для вашей гильдии.':'Текущая гильдия использует прежние настройки RF Online Next. Можно указать любую игру.');
 }
 controls()
}
async function load(force=false){
 const n=sync();if(!allowed(n)||!visible()||loading||saving||(!force&&view))return;
 const r=++seq;loading=true;controls();status('Загрузка…');
 try{const x=await api('guildGameConfigGet',{token:token(),guildId:n.gid});if(r!==seq||!same(n,identity()))return;loading=false;paint(x,true);status('')}
 catch(e){if(r===seq&&same(n,identity()))status(e?.code==='FORBIDDEN'?'Нет доступа.':'Не удалось загрузить параметры игры. Обновите список.',true)}
 finally{if(r===seq){loading=false;controls()}}
}
for(const id of inputs)$(id).oninput=()=>{dirty=true;controls()};
$('gameConfigPlatform').onchange=()=>{dirty=true;controls()};
$('gameConfigRefresh').onclick=async ()=>{if(!dirty||(await window.RFDialog.ask(window.RFDialog.t('Сбросить несохранённые изменения и загрузить параметры игры?'))))load(true)};
$('guildGameConfigForm').onsubmit=async e=>{
 e.preventDefault();const n=sync();if(!allowed(n)||!visible()||!view?.canEdit||!dirty||saving||loading)return;
 const config={gameName:$('gameConfigName').value.trim(),platform:$('gameConfigPlatform').value,region:$('gameConfigRegion').value.trim(),server:$('gameConfigServer').value.trim(),timezone:$('gameConfigZone').value.trim()};
 if(!config.gameName||!config.timezone){status('Укажите название игры и часовой пояс.',true);return}
 if(!(await window.RFDialog.ask(window.RFDialog.t('Сохранить параметры игры вашей гильдии? Действующие персонажи, рейды, предметы и DKP не изменятся.'))))return;
 const r=++seq;saving=true;controls();status('Сохраняем…');
 try{const x=await api('guildGameConfigSave',{token:token(),guildId:n.gid,config,expectedRevision:view.config.revision,confirm:true});if(r!==seq||!same(n,identity()))return;saving=false;paint(x,true);status('Параметры игры сохранены.')}
 catch(e){if(r===seq&&same(n,identity()))status(({GAME_CONFIG_CHANGED:'Параметры изменены в другой вкладке. Обновите данные.',GAME_CONFIG_INVALID:'Проверьте название, платформу, сервер, регион и часовой пояс.',FORBIDDEN:'Недостаточно прав.'})[e?.code]||'Не удалось сохранить. Проверьте ответ после обновления.',true)}
 finally{if(r===seq){saving=false;controls()}}
};
const auth=showAuth;showAuth=function(...a){clear();return auth(...a)};
const guilds=renderGuilds;renderGuilds=function(...a){const r=guilds(...a);sync();if(visible())load();return r};
const tab=switchDashboardTab;switchDashboardTab=function(...a){const r=tab(...a);if(visible())load();return r};
const section=selectManagementSection;selectManagementSection=function(...a){const r=section(...a);if(visible())load();return r};
if(identity()){sync();if(visible())load()}else clear();
})();
