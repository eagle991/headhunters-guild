const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx={};vm.createContext(ctx);vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
ctx.createResponse=x=>x;let writes=[];let row=['S','P','E','Event',10,'[]','["P"]','pending'];let guild=['S','G','P','E','Event',10,'[]','["P"]','pending'];
ctx.getSheet=name=>({getDataRange:()=>({getValues:()=>[[],...(name==='Users'?[['P'],['Q']]:name==='GuildMembers'?[['G','P','leader']]:name==='DKPSubmissions'?[row]:name==='GuildDKPSubmissions'?[guild]:[])]}),getRange:()=>({setValue:v=>writes.push(v)})});
for(const nicks of [[],['P','p'],['unknown'],null]) assert.equal(ctx.handleUpdateDkpSubmission({submissionId:'S',nicks}).success,false);
row[7]='approved';assert.equal(ctx.handleUpdateDkpSubmission({submissionId:'S',nicks:['P']}).success,false);row[7]='pending';assert.equal(writes.length,0);
assert.equal(ctx.handleUpdateDkpSubmission({submissionId:'S',nicks:['p','Q']}).success,true);assert.equal(writes.pop(),'["P","Q"]');
for(const invalid of ['bad','[]','["P","p"]','["unknown"]']){row[6]=invalid;guild[7]=invalid;assert.equal(ctx.handleApproveDKP({submissionId:'S'}).success,false);assert.equal(ctx.handleApproveGuildDKP({submissionId:'S',guildId:'G',approver:'P'}).success,false);}
row[6]=guild[7]='["P"]';row[4]=guild[5]='bad';assert.equal(ctx.handleApproveDKP({submissionId:'S'}).success,false);assert.equal(ctx.handleApproveGuildDKP({submissionId:'S',guildId:'G',approver:'P'}).success,false);assert.equal(writes.length,0);
row[4]=guild[5]=10;assert.equal(JSON.stringify(ctx.validateStoredDkpSubmission(row,false,['P'])),'["P"]');assert.equal(JSON.stringify(ctx.validateStoredDkpSubmission(guild,true,['P'])),'["P"]');console.log('Stored DKP checks passed');
