const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let writes=0,status='approved';
const sheet=rows=>({getDataRange:()=>({getValues:()=>[[],...rows]}),getRange:()=>({setValue:()=>writes++}),appendRow:()=>writes++});
const ctx={};vm.createContext(ctx);vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
ctx.createResponse=x=>x;ctx.isFeatureEnabled=()=>true;
ctx.getSheet=name=>{if(name==='DKPSubmissions')return sheet([['S','','','','','','',status]]);if(name==='GuildDKPSubmissions')return sheet([['S','G','','','','','','',status]]);if(name==='GuildMembers')return sheet([['G','P','leader']]);return sheet([])};
for(const state of ['approved','rejected']){status=state;for(const fn of ['handleApproveDKP','handleRejectDKP','handleApproveGuildDKP','handleRejectGuildDKP'])assert.equal(ctx[fn]({submissionId:'S',guildId:'G',approver:'P',requester:'P'}).success,false);}
assert.equal(ctx.handleClaimDailyBonus({nickname:'P'}).success,false);assert.equal(writes,0);
status='pending';assert.equal(ctx.handleRejectDKP({submissionId:'S'}).success,true);assert.equal(ctx.handleRejectGuildDKP({submissionId:'S',guildId:'G',requester:'P'}).success,true);assert.equal(writes,2);console.log('DKP status checks passed');
