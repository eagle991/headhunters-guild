const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const props=new Map([['RF_ADMIN_KEY','test-admin'],['RF_MOD_KEY','test-mod']]);
const ctx={console:{log(){}},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k)||null,setProperty:(k,v)=>props.set(k,v)})}};
vm.createContext(ctx);vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
assert.equal(ctx.guardRoleKey_(''),null);assert.equal(ctx.guardRoleKey_('test-admin'),null);
for(let i=0;i<5;i++)assert.equal(ctx.guardRoleKey_('wrong'),null);
assert(ctx.guardRoleKey_('test-mod'));assert.equal(ctx.guardRoleKey_(''),null);assert(ctx.guardRoleKey_({}));
props.set('RF_ROLE_KEY_ATTEMPTS',JSON.stringify({count:5,until:0}));assert.equal(ctx.guardRoleKey_('test-mod'),null);
console.log('Role key throttle checks passed');
