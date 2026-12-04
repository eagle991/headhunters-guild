const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx={console:{log(){}}};vm.createContext(ctx);vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
ctx.sessionUser_=()=>({nickname:'Alice',role:'Игрок'});
ctx.getSheet=name=>({getDataRange:()=>({getValues:()=>name==='GuildMembers'?[[],['g','Alice','member']]:[[]]})});
for(const action of ['getCharacterScreenshots','getFriends','getPersonalStats','getDkpHistoryDetails','getPlayerDKP','getPlayerDkpInfo','getPlayerCosmetics']) {const d={action,nickname:'Bob'};assert(!ctx.authorizeRequest_(d).error);assert.equal(d.nickname,'Alice');}
const d={action:'getMyGuild',playerName:'Bob'};assert(!ctx.authorizeRequest_(d).error);assert.equal(d.playerName,'Alice');
const publicProfile={action:'getPlayerForCompare',nickname:'Bob'};assert(!ctx.authorizeRequest_(publicProfile).error);assert.equal(publicProfile.nickname,'Bob');
for(const n of [null,123,{},'','  ','=1+1','  =1+1','a'.repeat(257)])assert(!ctx.validRegistration_(n,'pass'));
for(const p of [null,123,{},'','a'.repeat(4097)])assert(!ctx.validRegistration_('Alice',p));
assert(ctx.validRegistration_('Alice','pass'));ctx.sessionUser_=()=>null;assert(ctx.authorizeRequest_({action:'getCharacterScreenshots'}).error);assert(!ctx.authorizeRequest_({action:'getAllPlayers'}).error);
console.log('Privacy and registration validation checks passed');
