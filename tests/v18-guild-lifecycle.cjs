const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const c=vm.createContext({console:{log(){}},Utilities:{getUuid:()=>crypto.randomUUID()}});
vm.runInContext(require('../tools/backend-source.cjs').source(),c);
const tables={};let sid=0;
const make=(name,rows)=>{tables[name]={id:++sid,rows:JSON.parse(JSON.stringify(rows))};};
for(const [n,h] of Object.entries(c.guildMigrationSchemas_()))make(n,[h]);
for(const spec of [...c.guildHistorySpecs_(),...c.guildLedgerSpecs_()])tables[spec.name].rows[0]=Array.from(c.guildHistoryHeaders_(spec));
const ids=Object.fromEntries(['Alice','Bob','Cara','Dan','Eve','Finn'].map((n,i)=>[n,String(i+1).repeat(8)+'-aaaa-4aaa-8aaa-aaaaaaaaaaaa']));
const date='2025-01-01T00:00:00.000Z',joined='2025-02-01T00:00:00.000Z';
make('Users',[['Никнейм','Пароль','Роль','Дата','Email','Status','LastLogin','AccountUUID'],...Object.entries(ids).map(([n,u])=>[n,'secret','Игрок',date,'','active',date,u])]);
make('GuildMembers',[['GuildID','PlayerName','Role','JoinedAt','Permissions','AccountUUID'],['A','Alice','leader',joined,'[]',ids.Alice],['B','Bob','leader',joined,'[]',ids.Bob]]);
make('GuildDKP',[['Nickname','GuildID','Balance','History','AccountUUID'],['Alice','A',100,'[]',ids.Alice],['Bob','B',200,'[]',ids.Bob]]);
tables.Guilds.rows.push(['A','Guild A','Alice','','🏰',joined,123,1,10,''],['B','Guild B','Bob','','🏰',joined,456,1,20,'']);
make('PlayerAchievements',[['Nickname','AchievementId','UnlockedDate']]);
const row=(name,i)=>tables[name].rows[i], all=name=>tables[name].rows, state=()=>JSON.stringify(tables);
const view=name=>{const t=tables[name];assert(t,name);const width=()=>Math.max(...t.rows.map(r=>r.length),0);return {getSheetId:()=>t.id,getLastRow:()=>t.rows.length,getLastColumn:width,getMaxColumns:()=>30,getDataRange:()=>({getValues:()=>t.rows.map(r=>Array.from({length:width()},(_,i)=>r[i]??''))}),getRange:(r,col,h=1,w=1)=>({getValues:()=>t.rows.slice(r-1,r-1+h).map(x=>Array.from({length:w},(_,i)=>x[col-1+i]??'')),setValue:v=>{assert.equal(name,'Guilds');assert.equal(col,9);t.rows[r-1][col-1]=v;}}),appendRow:()=>{throw Error('non-atomic append')},deleteRow:()=>{throw Error('non-atomic delete')}};};
c.getSheet=view;c.getPlayerStats=()=>({bm:10,level:1});c.createResponse=x=>x;c.logAction=()=>{};c.grantAchievementReward=()=>{};c.createNotification=()=>{};
c.SpreadsheetApp={flush(){}};let fail=false,batches=0,last=[];
c.Sheets={Spreadsheets:{batchUpdate:({requests})=>{
  last=JSON.parse(JSON.stringify(requests));if(fail)throw Error('simulated atomic failure');
  const copy=JSON.parse(JSON.stringify(tables));const val=v=>{assert(!('formulaValue' in v.userEnteredValue));return v.userEnteredValue.numberValue??v.userEnteredValue.stringValue};
  for(const q of requests){
    const u=q.updateCells||q.appendCells||q.deleteDimension?.range,t=Object.values(copy).find(t=>t.id===(u.start?.sheetId??u.sheetId));assert(t);
    if(q.updateCells){const r=t.rows[u.start.rowIndex];u.rows[0].values.forEach((v,i)=>r[u.start.columnIndex+i]=val(v));}
    else if(q.appendCells)for(const r of u.rows)t.rows.push(Array.from(r.values,val));
    else {assert.equal(u.dimension,'ROWS');t.rows.splice(u.startIndex,u.endIndex-u.startIndex);}
  }
  for(const [n,t] of Object.entries(copy))tables[n].rows=t.rows;batches++;
}}};
let nick=null,role='Игрок';c.sessionUser_=()=>nick?{nickname:nick,role}:null;
const request=(action,extra={})=>{const data={action,clientVersion:vm.runInContext('APP_VERSION',c),...extra};return c.dispatchRequest_({postData:{contents:JSON.stringify(data)}});};
const deny=(action,extra)=>assert.equal(request(action,extra).success,false,action);
const unchanged=fn=>{const old=state(),n=batches;fn();assert.equal(state(),old);assert.equal(batches,n);};
// Anonymous and foreign guild treasury spoofing rejected, own member still sees own treasury.
assert(request('getGuilds',{viewerGuildId:'A'}).guilds.every(g=>g.dkp===null));
assert.equal(request('getGuildInfo',{guildId:'A',viewerGuildId:'A'}).guild.dkp,null);
nick='Alice';assert.equal(request('getGuildInfo',{guildId:'B',viewerGuildId:'B'}).guild.dkp,null);assert.equal(request('getGuildInfo',{guildId:'A',viewerGuildId:'B'}).guild.dkp,123);
assert.equal(request('getGuilds').guilds.find(g=>g.id==='B').dkp,null);assert.equal(request('getGuilds').guilds.find(g=>g.id==='A').dkp,123);
deny('getGuildActivityStatus',{guildId:'B'});assert(request('getGuildActivityStatus',{guildId:'A'}).success);
role='Модератор';assert.equal(request('getInactiveGuilds',{viewerGuildId:'B'}).inactiveGuilds.find(g=>g.id==='B').dkp,null);role='Игрок';
// Creation: no partial guild, member, balance, or defaults on failure; literal spreadsheet values.
nick='Cara';const payload={guildName:'Cara Guild',description:'=1+1',icon:'🛡️',emblemData:'data:image/png;base64,AAAA'};
fail=true;unchanged(()=>deny('createGuild',payload));fail=false;
assert(request('createGuild',payload).success);const id=all('Guilds').at(-1)[0];assert(id.startsWith('GUILD_'));assert.equal(all('Guilds').at(-1)[3],'=1+1');assert.equal(all('GuildMembers').at(-1)[5],ids.Cara);assert.equal(all('GuildDKP').at(-1)[4],ids.Cara);assert.equal(all('GuildSettings').filter(r=>r[0]===id).length,5);assert.equal(last.length,9);
unchanged(()=>deny('createGuild',payload));
unchanged(()=>deny('updateGuild',{guildId:id,newName:'New Name',newDescription:'x'.repeat(201)}));
assert(request('updateGuild',{guildId:id,newName:'New Name',newDescription:'=2+2',newIcon:'⚔️'}).success);assert.equal(all('Guilds').at(-1)[3],'=2+2');
unchanged(()=>deny('uploadGuildEmblem',{guildId:id,emblemData:'data:image/svg+xml;base64,AAAA'}));unchanged(()=>deny('uploadGuildEmblem',{guildId:id,emblemData:'data:image/png;base64,'+'A'.repeat(50000)}));assert(request('uploadGuildEmblem',{guildId:id,emblemData:'data:image/jpeg;base64,AAAA'}).success);
// Actual membership count, not cached counter; leave and rejoin preserves same-guild balance.
nick='Dan';row('Guilds',1)[7]=49;
fail=true;unchanged(()=>deny('joinGuild',{guildId:'A'}));fail=false;
assert(request('joinGuild',{guildId:'A'}).success);assert.equal(row('Guilds',1)[7],2);const dan=all('GuildDKP').find(r=>r[0]==='Dan'&&r[1]==='A');dan[2]=42;
fail=true;unchanged(()=>deny('leaveGuild',{}));fail=false;assert(request('leaveGuild').success);assert.equal(row('Guilds',1)[7],1);assert(request('joinGuild',{guildId:'A'}).success);assert.equal(all('GuildDKP').filter(r=>r[0]==='Dan'&&r[1]==='A').length,1);assert.equal(all('GuildDKP').find(r=>r[0]==='Dan'&&r[1]==='A')[2],42);
// Invitation state, balance and membership are committed together, not partially.
const future='2099-01-01T00:00:00.000Z';
all('GuildInvitations').push(['I1','A','Alice','Eve','pending',joined,future,ids.Alice,ids.Eve],['I2','B','Bob','Eve','pending',joined,future,ids.Bob,ids.Eve]);
nick='Eve';fail=true;unchanged(()=>deny('acceptInvitation',{invitationId:'I1'}));fail=false;{const result=request('acceptInvitation',{invitationId:'I1'});assert(result.success,JSON.stringify(result));};assert.equal(row('GuildInvitations',1)[4],'accepted');assert.equal(row('GuildInvitations',2)[4],'cancelled');assert.equal(row('Guilds',1)[7],3);
nick='Alice';fail=true;unchanged(()=>deny('kickFromGuild',{guildId:'A',targetPlayer:'Dan'}));fail=false;assert(request('kickFromGuild',{guildId:'A',targetPlayer:'Dan'}).success);assert.equal(row('Guilds',1)[7],2);assert.equal(all('GuildDKP').find(r=>r[0]==='Dan'&&r[1]==='A')[2],42);
// Archive is blocked by unsettled obligations; retains parent, balances and audit history.
unchanged(()=>deny('deleteGuild',{guildId:'A'}));nick='Cara';
const lot=['L',id,'Sword',1,1,future,'active','Cara',0,'',0,'{}',false,joined,'',ids.Cara,''];all('GuildAuctions').push(lot);unchanged(()=>deny('deleteGuild',{guildId:id}));lot[6]='completed';unchanged(()=>deny('deleteGuild',{guildId:id}));all('GuildAuctions').pop();
all('GuildDKPSubmissions').push(['S',id,'Cara','E','Raid',10,'[]','[]','pending',joined,'[]']);unchanged(()=>deny('deleteGuild',{guildId:id}));all('GuildDKPSubmissions').pop();
all('GuildQueue').push(['Q',id,'Sword','Weapons','T1','',0,false,false,'Cara','pending','Cara',joined,'','',ids.Cara,ids.Cara]);unchanged(()=>deny('deleteGuild',{guildId:id}));all('GuildQueue').pop();
all('GuildInvitations').push(['I3',id,'Cara','Finn','pending',joined,future,ids.Cara,ids.Finn]);all('GuildDKP').find(r=>r[1]===id)[2]=17;all('GuildTransactions').push([id,'Cara',17,'manual',joined,'Reason',ids.Cara]);
fail=true;unchanged(()=>deny('deleteGuild',{guildId:id}));fail=false;
assert(request('deleteGuild',{guildId:id}).success);assert.equal(all('Guilds').find(r=>r[0]===id)[7],0);assert(all('Guilds').find(r=>r[0]===id)[9]);assert(!all('GuildMembers').some(r=>r[0]===id));assert.equal(all('GuildDKP').find(r=>r[1]===id)[2],17);assert.equal(all('GuildTransactions').find(r=>r[0]===id)[2],17);assert.equal(all('GuildInvitations').find(r=>r[0]==='I3')[4],'cancelled');
assert(!request('getGuilds').guilds.some(g=>g.id===id));deny('getGuildInfo',{guildId:id});assert(!request('getGuildsRating').guilds.some(g=>g.id===id));deny('joinGuild',{guildId:id});
nick='Finn';deny('acceptInvitation',{invitationId:'I3'});deny('joinGuild',{guildId:id});
const ss={getSheetByName:n=>tables[n]?view(n):null,getSheets:()=>Object.keys(tables).map(view),getId:()=> 'REPLACE_WITH_TEST_SPREADSHEET_ID'};
let audit=c.guildMigrationAudit_(ss,[]);assert.equal(audit.summary.errors,0,JSON.stringify(audit.issues));
all('GuildMembers').push([id,'Cara','leader',joined,'[]',ids.Cara]);audit=c.guildMigrationAudit_(ss,[]);assert(audit.issues.some(i=>i.code==='INVALID_ARCHIVED_GUILD'));all('GuildMembers').pop();
// Old schema is upgraded additively, preserving values and requiring fresh confirmation.
const header=all('Guilds')[0];const archivedRow=all('Guilds').find(r=>r[0]===id);const saved=archivedRow[9];archivedRow[9]='';all('GuildMembers').push([id,'Cara','leader',joined,'[]',ids.Cara]);for(const r of all('Guilds'))r.length=9;
const plan=c.guildMigrationPreparePlan_(ss,[]);assert(plan.report.canApply,JSON.stringify(plan.report));assert(plan.report.extended.includes('Guilds'));assert(plan.requests.some(r=>r.updateCells?.rows[0].values[0].userEnteredValue.stringValue==='ArchivedAt'));
// UI and server require version 31, literal icon rendering rather than raw HTML.
for(const f of ['js/guild.js','js/player.js','js/utils.js'])assert.doesNotMatch(fs.readFileSync(f,'utf8'),/\+ (?:guild\.icon|g\.guildIcon|g\.icon|inv\.guildIcon|res\.guildIcon) \+/);
console.log('Guild lifecycle: own treasury only, spoofed viewer rejected, activity scope, atomic create/join/leave/accept/kick, literal metadata, bounded raster emblem, blocked archive with obligations, archive history retained, audit and additive schema (mock Sheets).');
