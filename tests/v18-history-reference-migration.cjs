const vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs');
const c=vm.createContext({console:{log(){}},Utilities:{getUuid:()=>crypto.randomUUID()}});vm.runInContext(require('../tools/backend-source.cjs').source(),c);
const a='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',d='dddddddd-dddd-dddd-dddd-dddddddddddd';
const joined='2025-02-01T00:00:00.000Z',created='2025-03-01T00:00:00.000Z',closed='2025-03-02T00:00:00.000Z';
const specs=Array.from(c.guildHistorySpecs_());const tables={Users:{id:1,rows:[['Никнейм','Пароль','Роль','Дата','Email','Status','LastLogin','AccountUUID'],['Alice','private','Игрок','2025-01-01','','active','',a],['Bob','private','Игрок','2025-01-01','','active','',b]]},GuildDKPSubmissions:{id:2,rows:[['ID','GuildID','Submitter','EventID','EventName','EventDKP','Screenshots','Nicks','Status','Date','RosterSnapshot']]},GuildMembers:{id:3,rows:[['GuildID','PlayerName','Role','JoinedAt','Permissions','AccountUUID'],['A','Alice','leader',joined,'[]',a],['B','Bob','leader',joined,'[]',b]]}};
for(const s of specs)tables[s.name]={id:Object.keys(tables).length+1,rows:[Array.from(s.headers)]};
tables.GuildAuctionBids.rows.push(['LOT-A','A','Alice',10,15,created],['LOT-B','B','Bob',20,20,created]);
tables.GuildAttendance.rows.push(['A','RAID-A','E','Raid',closed,created,'Alice',joined,'attended'],['B','RAID-B','E','Raid',closed,created,'Bob',joined,'missed']);
tables.GuildInvitations.rows.push(['I','A','Alice','Bob','rejected',created,closed]);
tables.GuildAuctionSubscriptions.rows.push(['A','LOT-A','Alice',joined,'true',created]);
const view=t=>({getSheetId:()=>t.id,getMaxColumns:()=>8,getDataRange:()=>({getValues:()=>t.rows.map(r=>r.slice())}),appendRow:r=>t.rows.push(Array.from(r))});
const ss={getId:()=> 'REPLACE_WITH_TEST_SPREADSHEET_ID',getSheetByName:n=>tables[n]?view(tables[n]):null};c.getSheet=n=>ss.getSheetByName(n);c.getSpreadsheet_=()=>ss;c.createResponse=x=>x;
const raw=()=>JSON.stringify(tables),before=raw();let p=c.guildHistoryReferencePlan_(ss);assert(p.report.canApply);assert.equal(p.report.tables.GuildAuctionBids.unbound,2);assert.equal(p.report.tables.GuildInvitations.unbound,1);assert.equal(raw(),before);assert(!JSON.stringify(p.report).includes('private'));assert(!JSON.stringify(p.report).includes('Alice'));
// Refuse historical records predating registration, unknown accounts, partial headers and old pending raid snapshots.
const bid=tables.GuildAuctionBids.rows[1];bid[5]='2020-01-01';assert(!c.guildHistoryReferencePlan_(ss).report.canApply);assert.equal(c.guildHistoryReferencePlan_(ss).requests.length,0);bid[5]=created;
bid[2]='Missing';assert(!c.guildHistoryReferencePlan_(ss).report.canApply);bid[2]='Alice';
tables.GuildInvitations.rows[0].push('InviterUUID');assert(!c.guildHistoryReferencePlan_(ss).report.canApply);tables.GuildInvitations.rows[0].pop();
const sub=['S','A','Alice','E','Raid',10,'[]','["Alice"]','pending',created,JSON.stringify([['Alice',joined]])];tables.GuildDKPSubmissions.rows.push(sub);assert(!c.guildHistoryReferencePlan_(ss).report.canApply);sub[10]=JSON.stringify([['Alice',joined,a]]);assert(c.guildHistoryReferencePlan_(ss).report.canApply);tables.GuildDKPSubmissions.rows.pop();
// Operator-only application, one atomic batch, no writes without confirmation.
const props=new Map([['V18_MIGRATION_PAUSE',ss.getId()]]);let writes=0;c.LockService={getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})};c.PropertiesService={getScriptProperties:()=>({getProperty:k=>props.get(k),deleteProperty:k=>props.delete(k)})};c.SpreadsheetApp={flush(){}};c.Sheets={Spreadsheets:{batchUpdate:({requests},id)=>{assert.equal(id,ss.getId());writes++;for(const q of requests){if(q.appendDimension)continue;const u=q.updateCells,r=Object.values(tables).find(x=>x.id===u.start.sheetId).rows[u.start.rowIndex];u.rows[0].values.forEach((v,i)=>r[u.start.columnIndex+i]=v.userEnteredValue.stringValue);}}}};
// Snapshot fixture: real digest and explicit formula matrix.
c.Utilities={...c.Utilities,DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(alg,value)=>Array.from(require('node:crypto').createHash(alg).update(value).digest(),x=>x>127?x-256:x)};
c.ScriptApp={getProjectTriggers:()=>[]};
const baseView=ss.getSheetByName;
ss.getSheetByName=name=>{const sh=baseView(name),fixture=tables[name];if(!sh)return null;
 const width=Math.max(0,...fixture.rows.map(r=>r.length));
 const range=(r,col,h,w)=>({getValues:()=>fixture.rows.slice(r-1,r-1+h).map(row=>Array.from({length:w},(_,i)=>row[col-1+i]??'')),getFormulas:()=>Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>fixture.formulas?.[r-1+i]?.[col-1+j]||''))});
 return {...sh,getLastRow:()=>fixture.rows.length,getLastColumn:()=>width,getMaxColumns:sh.getMaxColumns||(()=>20),getRange:range,getDataRange:()=>range(1,1,fixture.rows.length,width)};
};
assert(c.previewGuildHistoryReferencesV18().readOnly);assert.throws(()=>c.prepareGuildHistoryReferencesV18(),/V18_HISTORY_REFERENCES_CONFIRM/);assert.equal(raw(),before);const key='V18_HISTORY_REFERENCES_CONFIRM';props.set(key,ss.getId());assert.throws(()=>c.prepareGuildHistoryReferencesV18(),/V18_HISTORY_REFERENCES_CONFIRM/);assert.equal(writes,0);props.set(key,c.previewGuildHistoryReferencesV18().confirmation);tables.GuildAuctionBids.rows[1][4]=16;assert.throws(()=>c.prepareGuildHistoryReferencesV18(),/V18_HISTORY_REFERENCES_CONFIRM/);assert.equal(writes,0);tables.GuildAuctionBids.rows[1][4]=15;props.set(key,c.previewGuildHistoryReferencesV18().confirmation);assert(c.prepareGuildHistoryReferencesV18().changed);assert.equal(writes,1);assert(!props.has(key));assert.equal(tables.GuildAuctionBids.rows[1][6],a);assert.equal(tables.GuildAttendance.rows[2][9],b);assert.deepEqual(tables.GuildInvitations.rows[1].slice(7),[a,b]);assert.equal(tables.GuildAuctionSubscriptions.rows[1][6],a);assert.equal(tables.GuildAuctionBids.rows[1][4],15);assert.equal(tables.GuildAttendance.rows[2][8],'missed');props.set(key,c.previewGuildHistoryReferencesV18().confirmation);assert(!c.prepareGuildHistoryReferencesV18().changed);assert.equal(writes,1);
assert.equal(c.guildHistoryRead_('GuildAuctionBids','A').length,1);assert.equal(c.guildHistoryRead_('GuildAuctionBids','B').length,1);assert.equal(c.guildHistoryRecord_(view(tables.GuildAuctionBids),'GuildAuctionBids',['NEW','A','Alice',100,100,created])[6],a);
assert.equal(c.guildHistoryRecord_(view(tables.GuildInvitations),'GuildInvitations',['NEW','A','Alice','Bob','pending',created,closed])[8],b);
// Real read paths, and UUID snapshots of future submissions.
assert.equal(c.guildAttendanceRows_('A')[0][9],a);assert.equal(c.guildAttendanceSnapshot_('A')[0][2],a);
const approval=c.guildAttendanceApprovalRequest_(sub,['Alice'],closed);assert.equal(approval.appendCells.rows[0].values[9].userEnteredValue.stringValue,a);
sub[10]=JSON.stringify([['Alice',joined]]);assert.throws(()=>c.guildAttendanceApprovalRequest_(sub,['Alice'],closed),/roster account binding/);sub[10]=JSON.stringify([['Alice',joined,a]]);
assert.throws(()=>c.guildAttendanceApprovalRequest_(sub,['Alice','Bob'],closed),/outside historical roster/);
tables.GuildMembers.rows[1][3]='2025-03-01T12:00:00.000Z';assert.throws(()=>c.guildAttendanceApprovalRequest_(sub,['Alice'],closed),/membership changed/);tables.GuildMembers.rows[1][3]=joined;
// No fallback by nickname once UUID columns exist; a conflict in A does not affect B's bids.
tables.Users.rows[1][7]=d;assert.throws(()=>c.guildHistoryRead_('GuildAuctionBids','A'),/binding/);assert.equal(c.guildHistoryRead_('GuildAuctionBids','B').length,1);assert.throws(()=>c.guildAttendanceRows_('A'),/binding/);assert.throws(()=>c.handleRejectInvitation({invitationId:'I',playerName:'Bob'}),/binding/);assert(!c.guildHistoryReferencePlan_(ss).report.canApply);tables.Users.rows[1][7]=a;
// A missing UUID in an already migrated table is not automatically assigned on a repeat migration.
tables.GuildAuctionBids.rows[1][6]='';assert.throws(()=>c.guildHistoryRead_('GuildAuctionBids','A'));assert(!c.guildHistoryReferencePlan_(ss).report.canApply);tables.GuildAuctionBids.rows[1][6]=a;
const router=fs.readFileSync('backend/Router.gs','utf8');assert(!router.includes('prepareGuildHistoryReferencesV18'));console.log('History UUIDs: four tables, read-only preview, invalid dates/accounts/header/pending roster blocked, one-time batch, repeat no-op, preserve data, new writes and roster binding, same-name replacement blocked and cross-guild reads isolated (mock).');

console.log("TEST 29: stale plan / old bare database ID rejected before writes");
