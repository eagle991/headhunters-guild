const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const version='18.0-test39',id='TEST_COPY_ID',secret='PRIVATE_INDEPENDENT_SECRET';
const source=require('../tools/backend-source.cjs').source().replace("const SHEET_ID = 'REPLACE_WITH_TEST_SPREADSHEET_ID';",`const SHEET_ID = '${id}';`);
const ctx=vm.createContext({console:{log(){}},Utilities:{DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(alg,s)=>Array.from(crypto.createHash(alg).update(s).digest(),x=>x>127?x-256:x)}});
vm.runInContext(source,ctx);
const properties=new Map([['RF_ADMIN_KEY',secret+'-admin'],['RF_MOD_KEY',secret+'-moderator'],['RF_PASSWORD_PEPPER',secret+'-password-pepper-32-chars']]);
let triggers=[],seq=0,held=false,ready=true,legacy=true,advanced=true,failHandler='',creations=0,removals=0,configurationId=id,dispatches=0;
const ss={getId:()=>configurationId};
ctx.getSpreadsheet_=()=>ss;
ctx.LockService={getScriptLock:()=>({tryLock:()=>{assert(!held);held=true;return true;},releaseLock:()=>{assert(held);held=false;}})};
ctx.PropertiesService={getScriptProperties:()=>({getProperties:()=>Object.fromEntries(properties),getProperty:k=>properties.get(k)??null,setProperty:(k,v)=>properties.set(k,v),deleteProperty:k=>properties.delete(k)})};
ctx.Sheets={Spreadsheets:{get:(i,opts)=>{assert.equal(i,configurationId);assert.equal(opts.fields,'spreadsheetId');if(!advanced)throw Error('disabled');return {spreadsheetId:i};}}};
ctx.guildMigrationReadiness_=()=>({allSchemaStagesReady:ready,audit:{errors:ready?0:1}});
ctx.guildLegacyDispositionPlan_=()=>({canResume:legacy,requiresConfirmation:true,confirmation:id+':ARCHIVE:hash',policy:'archive'});
const receiptKey='V18_LEGACY_DISPOSITION_RECEIPT',key='V18_RUNTIME_TRIGGERS_CONFIRM';properties.set(receiptKey,JSON.stringify({confirmation:id+':ARCHIVE:hash',policy:'archive'}));
function trigger(name,source='CLOCK',type='CLOCK',unit='',interval=0){const unique='T'+(++seq);return {name,unit,interval,getHandlerFunction:()=>name,getUniqueId:()=>unique,getTriggerSource:()=>source,getEventType:()=>type};}
ctx.ScriptApp={TriggerSource:{CLOCK:'CLOCK'},EventType:{CLOCK:'CLOCK'},getProjectTriggers:()=>triggers.slice(),deleteTrigger:t=>{assert(held);removals++;triggers=triggers.filter(x=>x!==t);},newTrigger:name=>{assert(held);let unit,interval;const builder={timeBased:()=>builder,everyMinutes:n=>{unit='minutes';interval=n;return builder;},everyHours:n=>{unit='hours';interval=n;return builder;},everyDays:n=>{unit='days';interval=n;return builder;},create:()=>{if(name===failHandler)throw Error('simulated create failure');const t=trigger(name,'CLOCK','CLOCK',unit,interval);creations++;triggers.push(t);return t;}};return builder;}};
const preview=()=>ctx.previewGuildRuntimeSetupV18();
const install=()=>ctx.installGuildRuntimeTriggersV18();
const confirm=()=>properties.set(key,preview().confirmation);
const block=code=>{assert(preview().blockers.includes(code),code);assert.throws(install,/blocked/);};
const activation='V18_RUNTIME_ACTIVATION';
let p=preview();assert(!p.runtimeActivated);assert(!ctx.guildRuntimeActivated_());assert(p.canInstall);assert.equal(p.pending,4);assert(!JSON.stringify(p).includes(secret));assert.equal(creations,0);assert.throws(install,/blocked/);
properties.set('V18_MIGRATION_PAUSE',id);block('MAINTENANCE_ACTIVE');properties.delete('V18_MIGRATION_PAUSE');
ready=false;block('MIGRATION_SCHEMA_NOT_READY');ready=true;
advanced=false;block('ADVANCED_SHEETS_READ_FAILED');advanced=true;
configurationId='wrong';block('CONFIGURE_TEST_SPREADSHEET');configurationId=id;
legacy=false;block('LEGACY_ARCHIVE_NOT_CONFIRMED');legacy=true;
const receipt=properties.get(receiptKey);properties.set(receiptKey,'wrong');block('LEGACY_ARCHIVE_NOT_CONFIRMED');properties.set(receiptKey,receipt);
const admin=properties.get('RF_ADMIN_KEY');properties.set('RF_ADMIN_KEY',properties.get('RF_MOD_KEY'));block('INDEPENDENT_ROLE_KEYS_REQUIRED');properties.set('RF_ADMIN_KEY',admin);
triggers=[trigger('legacyJob')];block('UNEXPECTED_TRIGGER');triggers=[trigger('autoCloseGuildAuctions','SPREADSHEETS','EDIT')];block('UNEXPECTED_TRIGGER');triggers=[trigger('autoCloseGuildAuctions'),trigger('autoCloseGuildAuctions')];block('DUPLICATE_TRIGGER');triggers=[];
confirm();const originalReceipt=properties.get(receiptKey);properties.set(receiptKey,JSON.stringify({...JSON.parse(originalReceipt),acceptedAt:'new-confirmation'}));assert.throws(install,/blocked/);assert.equal(creations,0);properties.set(receiptKey,originalReceipt);
confirm();const existing=trigger('autoCloseGuildAuctions');triggers.push(existing);assert.throws(install,/blocked/);assert.equal(creations,0);
confirm();properties.set(activation,ctx.guildRuntimeActivationValue_());failHandler='autoApplyGuildPenalties';assert.throws(install,/incomplete/);assert.deepEqual(triggers,[existing]);assert.equal(removals,1);assert(!properties.has(key));assert(!properties.has(activation));assert(!ctx.guildRuntimeActivated_());failHandler='';
confirm();const result=install();assert(result.runtimeActivated);assert(ctx.guildRuntimeActivated_());assert.equal(properties.get(activation),ctx.guildRuntimeActivationValue_());assert.equal(result.created,3);assert.equal(result.pending,0);assert.equal(triggers.length,4);assert(triggers.includes(existing));assert.deepEqual(triggers.slice(1).map(t=>[t.name,t.unit,t.interval]),[['sendGuildAuctionReminders','minutes',5],['autoApplyGuildPenalties','hours',1],['cleanupExpiredSessions','days',1]]);confirm();assert.equal(install().created,0);assert.equal(triggers.length,4);assert(!held);
ctx.SpreadsheetApp={flush(){}};ctx.createResponse=x=>x;ctx.authorizeRequest_=()=>{dispatches++;return {error:'ACCESS_TEST'};};
const post=(action,clientVersion)=>ctx.doPost({postData:{contents:JSON.stringify({action,clientVersion})}});
const currentActivation=properties.get(activation);for(const wrong of [null,'malformed',JSON.stringify({version:'18.0-test27',spreadsheetId:id}),JSON.stringify({version,spreadsheetId:'WRONG'})]){if(wrong===null)properties.delete(activation);else properties.set(activation,wrong);assert.equal(post('getVersion').code,'RUNTIME_NOT_READY');assert.equal(post('adjustGuildDKP',version).code,'RUNTIME_NOT_READY');assert.equal(dispatches,0);}
properties.set(activation,currentActivation);assert.equal(post('adjustGuildDKP').code,'CLIENT_VERSION_MISMATCH');assert.equal(post('adjustGuildDKP','17.20').code,'CLIENT_VERSION_MISMATCH');assert.equal(dispatches,0);assert.equal(post('adjustGuildDKP',version).message,'ACCESS_TEST');assert.equal(dispatches,1);post('getVersion');assert.equal(dispatches,2);
for(const name of ['previewGuildRuntimeSetupV18','installGuildRuntimeTriggersV18'])assert(!fs.readFileSync('backend/Router.gs','utf8').includes(name));
(async()=>{
 let remote='17.20',requests=[],mode='normal',now=1;
 class Clock extends Date {static now(){return now;}}
 const browser=vm.createContext({APP_VERSION:version,SCRIPT_URL:'mock',Response,Date:Clock,localStorage:{getItem:()=> 'TEST_SESSION_TOKEN'},fetch:async(url,{body})=>{
  const data=JSON.parse(body);requests.push(data);if(mode==='network')throw Error('network failure');
  if(data.action==='getVersion'){assert.equal(data.sessionToken,null);return new Response(JSON.stringify(mode==='maintenance'?{success:false,code:'MIGRATION_MAINTENANCE'}:mode==='inactive'?{success:false,code:'RUNTIME_NOT_READY'}:{success:true,version:remote}));}
  assert.equal(data.clientVersion,version);return new Response('{"success":true}');
 }});
 vm.runInContext(fs.readFileSync('js/api.js','utf8'),browser);
 const req=()=>browser.apiRequest({action:'adjustGuildDKP',clientVersion:'forged',sessionToken:'forged'});
 assert.equal((await(await req()).json()).code,'CLIENT_VERSION_MISMATCH');assert.deepEqual(requests.map(p=>p.action),['getVersion']);
 mode='maintenance';assert.equal((await(await req()).json()).code,'MIGRATION_MAINTENANCE');assert.equal(requests.length,2);
 mode='inactive';assert.equal((await(await req()).json()).code,'RUNTIME_NOT_READY');assert.equal(requests.length,3);
 mode='network';await assert.rejects(req(),/network failure/);assert.equal(requests.length,4);
 mode='normal';remote=version;const response=await req();assert((await response.json()).success);assert.equal(requests.length,6);assert.equal(requests[5].sessionToken,'TEST_SESSION_TOKEN');assert.equal(requests[5].clientVersion,version);
 await req();assert.equal(requests.length,7);now+=60001;remote='18.0-test30';assert.equal((await(await req()).json()).code,'CLIENT_VERSION_MISMATCH');assert.equal(requests.length,8);
 console.log('Runtime setup: activation missing/corrupt/wrong version/wrong database rejected; failed installation invalidates prior activation; version preflight without session, mismatched and old clients blocked, maintenance/network failure closed, version cache expiry; operator-only trigger setup, configuration, advanced Sheets, archive receipt, no duplicates, stale confirmation, partial failure cleanup and repeated install (mock).');
})().catch(e=>{console.error(e);process.exitCode=1;});
