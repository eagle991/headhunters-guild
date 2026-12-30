(function(){
'use strict';
let scope=null,saving=false;
const free=()=>myGuild()?.lootMode?.mode==='free';
window.RFLootMode={free};
const msg=(s,e=false)=>message(s,e,'guildLootModeState');
const paint=()=>{
 const g=myGuild(),key=current?.userId&&g?current.userId+':'+g.guildId:null,changed=key!==scope;
 if(changed){scope=key;saving=false;msg('')}
 $('guildLootModePanel').hidden=g?.role!=='leader';
 $('guildLootModeNotice').hidden=!free();
 document.documentElement.classList.toggle('rf-free-loot-mode',free());
 document.documentElement.classList.toggle('rf-legacy-dice-draft',free()&&!!window.RFDicePendingCreate?.());
 const select=$('guildLootMode');const ready=!!g?.lootMode?.revision;
 if(!saving)select.value=g?.lootMode?.mode||'dkp';
 select.disabled=saving||!ready||g?.role!=='leader';
 $('guildLootModeSave').disabled=select.disabled||select.value===g?.lootMode?.mode;
 if(free()){
  for(const id of ['dicePaid','raidLootDicePaid']){const el=$(id);if(id==='dicePaid'&&window.RFDicePendingCreate?.())continue;if(el?.checked){el.checked=false;el.dispatchEvent(new Event('change'))}}
  if(!$('directAwardCost').disabled){$('directAwardCost').value='0';$('directAwardCost').readOnly=true}
 }else $('directAwardCost').readOnly=false;
};
$('guildLootMode').onchange=()=>{$('guildLootModeSave').disabled=$('guildLootMode').disabled||$('guildLootMode').value===myGuild()?.lootMode?.mode};
$('guildLootModeForm').onsubmit=async e=>{
 e.preventDefault();const g=myGuild(),who=current,mode=$('guildLootMode').value;
 if(!g||g.role!=='leader'||saving||!g.lootMode?.revision||mode===g.lootMode.mode)return;
 if(!(await window.RFDialog.ask(window.RFDialog.t('Изменить режим только для новых распределений? Прежние обязательства и баланс DKP сохраняются.'))))return;
 if(current!==who||myGuild()?.guildId!==g.guildId)return;
 saving=true;paint();msg('Сохраняем…');
 try{const x=await api('guildLootModeSave',{token:token(),guildId:g.guildId,mode,expectedRevision:g.lootMode.revision,confirm:true});
 if(current!==who||myGuild()?.guildId!==x.guildId)return;
 myGuild().lootMode=x.lootMode;msg('Режим добычи сохранён.');
 }catch(e){if(current===who)msg(e?.code==='LOOT_MODE_CHANGED'?'Режим изменён. Обновите данные гильдии.':'Не удалось сохранить режим добычи.',true)}
 finally{if(current===who){saving=false;paint()}}
};
const old=renderGuilds;renderGuilds=function(...a){const r=old(...a);paint();return r};
const auth=showAuth;showAuth=function(...a){const r=auth(...a);scope=null;saving=false;document.documentElement.classList.remove('rf-free-loot-mode','rf-legacy-dice-draft');$('guildLootModePanel').hidden=true;$('guildLootModeNotice').hidden=true;return r};
paint();
})();
