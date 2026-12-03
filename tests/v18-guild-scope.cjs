const vm=require('node:vm'),assert=require('node:assert/strict');
const {source}=require('../tools/backend-source.cjs');const ctx=vm.createContext({});vm.runInContext(source(),ctx);
const rows={GuildMembers:[[],['A','Alice','leader'],['A','Ann','officer',new Date(),'["events"]'],['A','Ax','member'],['B','Bob','leader'],['A','Banned','member']],Users:[[],['Alice','','Игрок'],['Ann','','Игрок'],['Ax','','Игрок'],['Bob','','Игрок'],['Banned','','Игрок','','','banned']]};
ctx.getSheet=n=>({getDataRange:()=>({getValues:()=>rows[n]||[[]]})});ctx.createResponse=x=>x;
let nick='Alice';ctx.sessionUser_=()=>({nickname:nick,role:'Игрок'});
function gate(action,guildId='A',extra={}){const d={action,guildId,...extra};return [ctx.authorizeRequest_(d),d];}
const own=gate('createGuildEvent','A',{creator:'Bob'});assert(!own[0].error);assert.equal(own[1].creator,'Alice');
for(const a of ['getGuildDKP','getGuildDKPHistory','getGuildEvents','getGuildSettings','getGuildTransactions','getGuildMembersList','adjustGuildDKP','approveGuildDKP','listGuildAuctions','bidGuildAuction','getGuildPlayerDossier'])assert(gate(a,'B')[0].error,a);
assert(!gate('getMyGuildRoster','B')[0].error);assert.equal(gate('getMyGuildRoster','B')[1].guildId,'A');
assert.deepEqual(Array.from(ctx.guildRoster_('A')),['Alice','Ann','Ax']);
nick='Ann';assert(!gate('createGuildEvent')[0].error);assert(gate('adjustGuildDKP')[0].error);assert(gate('setGuildOfficerPermissions')[0].error);assert(gate('createGuildAuction')[0].error);
nick='Ax';assert(gate('approveGuildDKP')[0].error);assert(!gate('bidGuildAuction')[0].error);
rows.GuildMembers.push(['B','Ax','member']);assert(gate('getGuildDKP')[0].error);assert(!ctx.guildRoster_('A').includes('Ax'));
for(const [k,v] of [['dkp_per_event',-1],['dkp_per_event',Infinity],['require_screenshots','false'],['x',true],['repeat_purchase_max',1]])assert(!ctx.validGuildSetting_(k,v));assert(ctx.validGuildSetting_('dkp_per_event',0));
console.log('v18 guild scope, active roster, roles and settings checks passed');
