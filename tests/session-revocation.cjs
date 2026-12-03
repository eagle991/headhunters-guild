const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const props=new Map([['RF_SESSION_a',JSON.stringify({nickname:'Player'})],['RF_SESSION_b',JSON.stringify({nickname:'PLAYER'})],['RF_SESSION_c',JSON.stringify({nickname:'Other'})],['RF_PASSWORD_PEPPER','secret']]);
const ctx={PropertiesService:{getScriptProperties:()=>({getProperties:()=>Object.fromEntries(props),deleteProperty:k=>props.delete(k)})},ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType(){return this},getContent(){return s}})}};
vm.createContext(ctx);vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
const rows=[[],['Player','','Игрок','','','active']];ctx.getSheet=()=>({getDataRange:()=>({getValues:()=>rows}),getRange:(r,c)=>({setValue:v=>rows[r-1][c-1]=v})});ctx.cancelAllActiveBids=()=>{};
assert(JSON.parse(ctx.handleBanUser({role:'Админ',nickname:'player'}).getContent()).success);assert.equal(rows[1][5],'banned');assert(!props.has('RF_SESSION_a'));assert(!props.has('RF_SESSION_b'));assert(props.has('RF_SESSION_c'));assert(props.has('RF_PASSWORD_PEPPER'));
assert(JSON.parse(ctx.handleUnbanUser({role:'Админ',nickname:'player'}).getContent()).success);assert(!props.has('RF_SESSION_a'));
ctx.getSheet=()=>({getDataRange:()=>({getValues:()=>[[],['id','Player','','','approved']]})});assert(!JSON.parse(ctx.handleApproveDeletion({requestId:'id'}).getContent()).success);assert(!JSON.parse(ctx.handleRejectDeletion({requestId:'id'}).getContent()).success);
console.log('Session revocation and deletion replay checks passed');
