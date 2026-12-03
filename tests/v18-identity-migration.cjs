const vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs');
const ctx=vm.createContext({console:{log(){}},Utilities:{getUuid:()=>crypto.randomUUID()}});vm.runInContext(require('../tools/backend-source.cjs').source(),ctx);
const userHeader=['Никнейм','Пароль','Роль','Дата','Email','Status'];
const itemHeader=['Название','Раздел','Прайм','Заточка','Босс','Тир','Цвет','Создан админом'];
const tables={Users:{id:1,rows:[userHeader.slice(),['Alice','private-password','Игрок','2026-01-01','private@example.test','active','2026-02-01'],['Bob','secret','Игрок','2026-01-01','','active']]},Items:{id:2,rows:[itemHeader.slice(),['Armor','Грудь','Нет',0,'Нет','Т3','Белый',true],['Armor','Грудь','Нет',0,'Нет','Т4','Белый',true]]},GuildDKP:{id:3,rows:[['Nickname','GuildID','Balance','History'],['Alice','g1',100,'[]']]}};
const view=t=>({getSheetId:()=>t.id,getLastRow:()=>t.rows.length,getLastColumn:()=>Math.max(...t.rows.map(r=>r.length)),getMaxColumns:()=>8,getRange:(r,c,h,w)=>({getValues:()=>t.rows.slice(r-1,r-1+h).map(row=>Array.from({length:w},(_,i)=>row[c-1+i]??''))}),appendRow:r=>t.rows.push(Array.from(r))});
const ss={getId:()=> 'REPLACE_WITH_TEST_SPREADSHEET_ID',getSheetByName:n=>tables[n]?view(tables[n]):null};
const snapshot=()=>JSON.stringify(tables);const before=snapshot();let p=ctx.identityMigrationPlan_(ss);assert(p.report.canApply);assert.equal(p.report.tables.Users.missing,2);assert.equal(p.report.tables.Items.missing,2);assert.equal(snapshot(),before);assert(!JSON.stringify(p.report).includes('Alice'));assert(!JSON.stringify(p.report).includes('private'));
// Unknown trailing data and duplicate names block all writes.
tables.Items.rows[1][8]='unlabeled';assert(!ctx.identityMigrationPlan_(ss).report.canApply);tables.Items.rows[1].pop();tables.Users.rows[2][0]='ALICE';assert(!ctx.identityMigrationPlan_(ss).report.canApply);tables.Users.rows[2][0]='Bob';
let prop=null,writes=0;ctx.LockService={getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})};ctx.getSpreadsheet_=()=>ss;ctx.PropertiesService={getScriptProperties:()=>({getProperty:k=>k==='V18_MIGRATION_PAUSE'?ss.getId():prop,deleteProperty:()=>{prop=null;}})};ctx.SpreadsheetApp={flush(){}};
ctx.Sheets={Spreadsheets:{batchUpdate:({requests},id)=>{assert.equal(id,ss.getId());writes++;for(const req of requests){if(req.appendDimension)continue;const u=req.updateCells,t=Object.values(tables).find(t=>t.id===u.start.sheetId);u.rows[0].values.forEach((v,i)=>{t.rows[u.start.rowIndex][u.start.columnIndex+i]=v.userEnteredValue.stringValue;});}}}};
// Snapshot fixture: real digest and explicit formula matrix.
ctx.Utilities={...ctx.Utilities,DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(alg,value)=>Array.from(require('node:crypto').createHash(alg).update(value).digest(),x=>x>127?x-256:x)};
ctx.ScriptApp={getProjectTriggers:()=>[]};
const baseView=ss.getSheetByName;
ss.getSheetByName=name=>{const sh=baseView(name),fixture=tables[name];if(!sh)return null;
 const width=Math.max(0,...fixture.rows.map(r=>r.length));
 const range=(r,col,h,w)=>({getValues:()=>fixture.rows.slice(r-1,r-1+h).map(row=>Array.from({length:w},(_,i)=>row[col-1+i]??'')),getFormulas:()=>Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>fixture.formulas?.[r-1+i]?.[col-1+j]||''))});
 return {...sh,getLastRow:()=>fixture.rows.length,getLastColumn:()=>width,getMaxColumns:sh.getMaxColumns||(()=>20),getRange:range,getDataRange:()=>range(1,1,fixture.rows.length,width)};
};
assert(ctx.previewGuildIdentityV18().readOnly);assert.throws(()=>ctx.prepareGuildIdentityV18(),/V18_UUID_PREPARE_CONFIRM/);assert.equal(snapshot(),before);prop=ss.getId();assert.throws(()=>ctx.prepareGuildIdentityV18(),/V18_UUID_PREPARE_CONFIRM/);assert.equal(writes,0);prop=ctx.previewGuildIdentityV18().confirmation;[tables.Items.rows[1],tables.Items.rows[2]]=[tables.Items.rows[2],tables.Items.rows[1]];assert.throws(()=>ctx.prepareGuildIdentityV18(),/V18_UUID_PREPARE_CONFIRM/);assert.equal(writes,0);[tables.Items.rows[1],tables.Items.rows[2]]=[tables.Items.rows[2],tables.Items.rows[1]];prop=ctx.previewGuildIdentityV18().confirmation;assert(ctx.prepareGuildIdentityV18().changed);assert.equal(prop,null);assert.equal(writes,1);assert.equal(tables.Users.rows[0][6],'LastLogin');assert.equal(tables.Users.rows[1][6],'2026-02-01');assert.equal(tables.GuildDKP.rows[1][2],100);assert.equal(tables.Items.rows[0][8],'ItemUUID');const first=tables.Items.rows[1][8],second=tables.Items.rows[2][8];assert.notEqual(first,second);assert(ctx.permanentUuidValid_(first));
// Reordering moves UUID with the record. No recomputation or overwrite on a second run.
[tables.Items.rows[1],tables.Items.rows[2]]=[tables.Items.rows[2],tables.Items.rows[1]];prop=ctx.previewGuildIdentityV18().confirmation;assert.equal(ctx.prepareGuildIdentityV18().changed,false);assert.equal(writes,1);assert.equal(ctx.guildAuctionCatalogItem_(tables.Items.rows,2).uuid,first);
// New rows receive IDs after bootstrap, legacy schemas remain compatible.
ctx.identityAppendRow_(view(tables.Users),tables.Users.rows,['New','secret','Игрок','2026-01-01','','active'],'Users');assert(ctx.permanentUuidValid_(tables.Users.rows[3][7]));assert.equal(tables.Users.rows[3][6],'');
ctx.identityAppendRow_(view(tables.Items),tables.Items.rows,['New','Грудь','Нет',0,'Нет','Т3','Белый',true],'Items');assert(ctx.permanentUuidValid_(tables.Items.rows[3][8]));
const legacy={rows:[itemHeader.slice()]};ctx.identityAppendRow_(view(legacy),legacy.rows,['Old','Грудь','Нет',0,'Нет','Т3','Белый',true],'Items');assert.equal(legacy.rows[1].length,8);
tables.Items.rows[1][8]=first;assert(!ctx.identityMigrationPlan_(ss).report.canApply);
const router=fs.readFileSync('backend/Router.gs','utf8');for(const n of ['previewGuildIdentityV18','prepareGuildIdentityV18'])assert(!router.includes(n));
console.log('UUID bootstrap: read-only plan, duplicate/unknown data blocked, one batch, preserved login and balance, stable UUID after row movement, new records, repeat no-op, operator only (mock).');

console.log("TEST 29: stale plan / old bare database ID rejected before writes");
