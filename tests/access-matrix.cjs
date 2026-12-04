const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=require('../tools/backend-source.cjs').source();
const ctx={console:{log(){}}};vm.createContext(ctx);vm.runInContext(source,ctx);
const matrix=JSON.parse(fs.readFileSync('docs/API-ACCESS.json')).actions;
const actions=[...source.matchAll(/^\s*'([^']+)':\s*handle\w+\s*,?\s*$/gm)].map(m=>m[1]).concat(['sessionInfo','logoutSession','upgradeRole']);
assert.deepEqual(Object.keys(matrix).sort(),actions.sort());
ctx.getSheet=name=>({getDataRange:()=>({getValues:()=>name==='GuildMembers'?[[],['g','Alice','leader']]:[[],['s','Alice']]})});
let checks=0;
for(const [key,role] of Object.entries({anonymous:null,guest:'Гость',player:'Игрок',moderator:'Модератор',admin:'Админ'})){
 ctx.sessionUser_=()=>role?{nickname:'Alice',role}:null;
 for(const [action,allowed] of Object.entries(matrix)){
  const result=ctx.authorizeRequest_({action,guildId:'g',screenshotId:'s'});
  assert.equal(!result.error,allowed.includes(key),`${key}: ${action}`);checks++;
 }
 assert(ctx.authorizeRequest_({action:'getUnknownFutureAction'}).error);
}
ctx.sessionUser_=()=>({nickname:'Alice',role:'unknown'});assert(ctx.authorizeRequest_({action:'getVersion'}).error);
console.log(`${checks} central access checks passed`);
