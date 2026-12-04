const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx={console:{log(){}}}; vm.createContext(ctx); vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
let role='Игрок'; ctx.sessionUser_=()=>({nickname:'Alice',role});
ctx.getSheet=name=>({getDataRange:()=>({getValues:()=>name==='GuildMembers'?[[],['g','Alice','member']]:[[],['s','Alice'],['t','Bob']]})});
function gate(action,fields={}){const data={action,...fields};return [ctx.authorizeRequest_(data),data]}
for(const [action,field] of Object.entries({createGuild:'leader',uploadGuildEmblem:'playerName',markNotificationRead:'nickname'})){const [r,d]=gate(action,{[field]:'Bob'});assert(!r.error);assert.equal(d[field],'Alice')}
assert(gate('submitDKP')[0].error);assert(gate('createGuildEvent',{guildId:'g',creator:'Bob'})[0].error);assert(gate('approveGuildDKP',{guildId:'g',approver:'Bob'})[0].error);
for(const a of ['linkTwink','unlinkTwink','getMissingItems'])assert(gate(a)[0].error);
assert(gate('deleteCharacterScreenshot',{screenshotId:'t'})[0].error);assert(!gate('deleteCharacterScreenshot',{screenshotId:'s'})[0].error);
assert(gate('submitGuildDKP',{guildId:'other'})[0].error);assert(!gate('submitGuildDKP',{guildId:'g'})[0].error);assert(gate('getGuildPendingDKP',{guildId:'g'})[0].error);
role='Модератор';assert(!gate('linkTwink')[0].error); role='Гость';assert(gate('createGuild')[0].error);
console.log('Access regression checks passed');
