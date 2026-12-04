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
// Actual Router -> Security -> handlers, UUID-bound financial rows, mocked atomic Sheets API.
const balance=(name,id)=>all('GuildDKP').find(r=>r[0]===name&&r[1]===id);
const treasury=id=>all('Guilds').find(r=>r[0]===id)[6];
nick='Dan';assert(request('joinGuild',{guildId:'A'}).success);
const payment={guildId:'A',targetPlayer:'Dan',amount:40.5,reason:'=literal reason',operationId:crypto.randomUUID()};
// Member, even if platform admin, cannot spend; another guild leader cannot spend; actor cannot be spoofed.
unchanged(()=>deny('distributeGuildTreasury',{...payment,requester:'Alice'}));role='Админ';unchanged(()=>deny('distributeGuildTreasury',payment));role='Игрок';
nick='Bob';unchanged(()=>deny('distributeGuildTreasury',payment));
nick='Alice';assert(request('promoteToOfficer',{guildId:'A',targetPlayer:'Dan'}).success);nick='Dan';unchanged(()=>deny('distributeGuildTreasury',payment));
nick='Alice';for(const extra of [{targetPlayer:'Bob'},{targetPlayer:'Finn'},{amount:-1},{amount:0},{amount:124},{amount:'1'},{reason:''},{reason:'x'.repeat(1001)},{operationId:undefined}])unchanged(()=>deny('distributeGuildTreasury',{...payment,...extra}));
// An inactive target cannot receive even if the membership row exists.
all('Users').find(r=>r[0]==='Dan')[5]='banned';unchanged(()=>deny('distributeGuildTreasury',payment));all('Users').find(r=>r[0]==='Dan')[5]='active';
// Fail before commit, then commit and lose the response; exact replay must not transfer again.
fail=true;unchanged(()=>deny('distributeGuildTreasury',payment));fail=false;
const atomic=c.Sheets.Spreadsheets.batchUpdate;c.Sheets.Spreadsheets.batchUpdate=(body)=>{atomic(body);throw Error('reply lost after commit');};
deny('distributeGuildTreasury',payment);c.Sheets.Spreadsheets.batchUpdate=atomic;
assert.equal(treasury('A'),82.5);assert.equal(balance('Dan','A')[2],40.5);assert.equal(treasury('B'),456);assert.equal(balance('Bob','B')[2],200);assert.equal(last.length,4);
assert.equal(JSON.parse(balance('Dan','A')[3])[0].operationId,payment.operationId);assert.equal(all('GuildTransactions').at(-1)[6],ids.Dan);assert.equal(all('GuildTransactions').at(-1)[5],payment.reason);
const receipt=all('GuildFinancialOperations').at(-1);assert.equal(receipt[4],ids.Alice);assert.equal(receipt[6],ids.Dan);assert.equal(receipt[2],'distributeGuildTreasury');
unchanged(()=>{const r=request('distributeGuildTreasury',payment);assert(r.success&&r.replayed);});unchanged(()=>deny('distributeGuildTreasury',{...payment,amount:41}));
// A later valid transfer drains existing treasury; no new currency is created.
const total=treasury('A')+balance('Dan','A')[2]+balance('Alice','A')[2];assert(request('distributeGuildTreasury',{...payment,targetPlayer:'Alice',amount:82.5,operationId:crypto.randomUUID()}).success);assert.equal(treasury('A'),0);assert.equal(treasury('A')+balance('Dan','A')[2]+balance('Alice','A')[2],total);
assert(request('getGuildTransactions',{guildId:'A'}).transactions.every(t=>t.type==='treasury_distribution'));
const future='2099-01-01T00:00:00.000Z';
// A member cannot leave or be kicked until their own unresolved obligation is processed.
const checkBlocked=()=>{nick='Dan';unchanged(()=>deny('leaveGuild',{}));nick='Alice';unchanged(()=>deny('kickFromGuild',{guildId:'A',targetPlayer:'Dan'}));};
const lot=['L','A','Sword',1,1,future,'active','Alice',1,'Dan',1,'{}',false,joined,'',ids.Alice,ids.Dan];all('GuildAuctions').push(lot);checkBlocked();lot[6]='completed';checkBlocked();lot[12]='true';
const queue=['Q','A','Sword','Weapons','T1','',0,false,false,'Dan','pending','Alice',joined,'','',ids.Dan,ids.Alice];all('GuildQueue').push(queue);checkBlocked();queue[10]='given';queue[13]=joined;
const raid=['S','A','Alice','E','Raid',10,'[]','["DAN"]','pending',joined,'[]'];all('GuildDKPSubmissions').push(raid);checkBlocked();raid[7]='not json';checkBlocked();raid[8]='rejected';
// An unrelated pending raid and a completed delivered award must not block leaving.
all('GuildDKPSubmissions').push(['S2','A','Alice','E','Raid',10,'[]','["Alice"]','pending',joined,'[]']);nick='Dan';assert(request('leaveGuild').success);assert.equal(balance('Dan','A')[2],40.5);assert(request('joinGuild',{guildId:'B'}).success);assert.equal(balance('Dan','B')[2],0);
// A foreign guild obligation must not block departure from B.
assert(request('leaveGuild').success);assert.equal(balance('Dan','A')[2],40.5);
const ss={getSheetByName:n=>tables[n]?view(n):null,getSheets:()=>Object.keys(tables).map(view),getId:()=> 'REPLACE_WITH_TEST_SPREADSHEET_ID'};
const audit=c.guildMigrationAudit_(ss,[]);assert.equal(audit.summary.errors,0,JSON.stringify(audit.issues));
assert(fs.readFileSync('js/guild.js','utf8').includes("requestGuildFinancialOperation({action:'distributeGuildTreasury'"));
// Client handler: actual prompts and roster selection, no network or DOM.
(async()=>{
  let answers=['dan','12.5','Raid support'],sent=[],alerts=[],accepted=true,rosterGuild='A',pending=null,defaults=[];
  const ui=vm.createContext({setTimeout:()=>0,currentUser:'Alice',getPendingGuildFinancialOperation:()=>pending,apiRequest:async()=>({json:async()=>({success:true,guildId:rosterGuild,nicks:['Alice','Dan']})}),prompt:(_q,d)=>{defaults.push(d);return answers.shift()??null;},confirm:()=>accepted,alert:s=>alerts.push(s),requestGuildFinancialOperation:async p=>{sent.push(JSON.parse(JSON.stringify(p)));return {success:true,message:'OK'};},loadMyDkp:()=>{}});
  vm.runInContext(fs.readFileSync('js/guild.js','utf8'),ui);ui.showGuildInfo=()=>{};
  await ui.showTreasuryDistribution('A');assert.deepEqual(sent[0],{action:'distributeGuildTreasury',guildId:'A',requester:'Alice',targetPlayer:'Dan',amount:12.5,reason:'Raid support'});
  pending={payload:sent[0]};answers=['Dan','12.5','Raid support'];defaults=[];await ui.showTreasuryDistribution('A');assert.deepEqual(sent[1],sent[0]);assert.deepEqual(defaults,['Dan','12.5','Raid support']);
  pending=null;answers=['Bob'];await ui.showTreasuryDistribution('A');assert.equal(sent.length,2);
  answers=['Dan','1','test'];accepted=false;await ui.showTreasuryDistribution('A');assert.equal(sent.length,2);
  rosterGuild='B';await ui.showTreasuryDistribution('A');assert.equal(sent.length,2);
  console.log('Treasury UI: canonical roster recipient, decimal amount, exact retry payload, outsider and cancel rejected (mock prompts/API).');
})().catch(e=>{console.error(e);process.exitCode=1;});
console.log('Treasury and departure: leader-only transfer, cross-guild and banned target checks, atomic failure, lost reply, replay, changed payload, UUID receipts, conservation, active hold / undelivered award / queue / raid blocks, unrelated and delivered history preserved (mock Sheets).');
