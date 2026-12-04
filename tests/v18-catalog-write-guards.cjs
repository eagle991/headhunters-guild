const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const a='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const server=vm.createContext({console:{log(){}}});vm.runInContext(require('../tools/backend-source.cjs').source(),server);
const tables={Items:[['name','section','prime','enh','boss','tier','color','admin','ItemUUID'],['Armor 4','Chest',false,0,false,'T4','White',true,b],['Armor 3','Chest',false,0,false,'T3','White',true,a]],PlayerItems:[['nick','selections','status','date']],ItemIcons:[['ItemId','IconData','Date'],[a,'icon-a','date'],[b,'icon-b','date']],Users:[['nick','password','role']]};
let writes=0;
function sheet(name){const rows=tables[name];return {getDataRange:()=>({getValues:()=>rows.map(r=>r.slice())}),getRange:(row,col)=>({setValues:data=>{writes++;for(let i=0;i<data.length;i++)for(let j=0;j<data[i].length;j++)rows[row+i-1][col+j-1]=data[i][j];},setValue:v=>{writes++;rows[row-1][col-1]=v;},getValue:()=>rows[row-1][col-1]}),appendRow:r=>{writes++;rows.push(Array.from(r));},deleteRow:r=>{writes++;rows.splice(r-1,1);}};}
server.getSheet=sheet;server.createResponse=x=>x;
assert.throws(()=>server.handleSavePlayerItems({nickname:'Alice',selections:{Chest:{id:1,enh:7}}}),/UUID/);assert.equal(writes,0);
assert.throws(()=>server.handleSavePlayerItems({nickname:'Alice',selections:{Chest:{id:1,enh:7,uuid:'bad'}}}),/UUID/);assert.equal(writes,0);
assert(server.handleSavePlayerItems({nickname:'Alice',selections:{Chest:{id:1,enh:7,uuid:a}}}).success);assert.equal(writes,1);const selection=JSON.parse(tables.PlayerItems[1][1]).Chest;assert.equal(selection.id,2);assert.equal(selection.uuid,a);assert.equal(selection.enh,7);
tables.PlayerItems[1][1]='{"Chest":{"id":1,"enh":2}}';assert.throws(()=>server.handleApproveItems({nickname:'Alice'}),/UUID/);assert.equal(writes,1);assert.equal(tables.PlayerItems[1][2],'pending');
assert.throws(()=>server.handleSaveItemIcon({itemId:1,iconData:'wrong'}),/UUID/);assert.throws(()=>server.handleDeleteItemIcon({itemId:'1'}),/UUID/);assert.equal(writes,1);
assert(server.handleSaveItemIcon({itemId:a,iconData:'new-a'}).success);assert.equal(tables.ItemIcons[1][1],'new-a');assert.equal(tables.ItemIcons[2][1],'icon-b');assert(server.handleDeleteItemIcon({itemUuid:a}).success);assert.equal(tables.ItemIcons[1][0],b);
// Legacy unprepared catalogs still support numeric references during migration/testing.
const legacy=JSON.parse(JSON.stringify(tables.Items.map(r=>r.slice(0,8))));assert.equal(server.catalogSelectionReferences_({Chest:{id:1,enh:2}},legacy,false,false).Chest.id,1);
// Client modal captures stable item identity; late responses cannot overwrite another modal.
(async()=>{
 let reader,compression,requests=[],refresh=[];
 const elements={iconPreview:{innerHTML:''},iconModal:{classList:{add(){},remove(){}}},iconModalTitle:{},iconSizeHint:{},adminItemsList:{innerHTML:''}};
 const client=vm.createContext({console,document:{getElementById:id=>elements[id]||null,body:{style:{removeProperty(){},setProperty(){}},classList:{add(){},remove(){}}}},currentIconType:null,currentIconId:null,currentIconName:null,currentAdminItemSection:'Chest',allItems:[{id:1,uuid:a,name:'Armor 3',section:'Chest',color:'White'},{id:2,uuid:b,name:'Armor 4',section:'Chest',color:'White'}],FileReader:class{constructor(){reader=this;}readAsDataURL(){}},alert(){},confirm:()=>true,apiRequest:async p=>{requests.push(p);return {json:async()=>({success:true,iconData:'icon-'+p.itemId})};}});
 vm.runInContext(fs.readFileSync('js/utils.js','utf8')+'\n'+fs.readFileSync('js/equipment.js','utf8')+'\n'+fs.readFileSync('js/admin.js','utf8'),client);
 client.loadItemIcon=()=>{};client.renderAdminItems();assert(elements.adminItemsList.innerHTML.includes(a));assert(elements.adminItemsList.innerHTML.includes(b));
 client.compressIconImage=()=>new Promise(resolve=>{compression=resolve;});client.loadAdminItems=()=>refresh.push('items');client.loadAdminEvents=()=>refresh.push('events');client.loadAdminSkills=()=>refresh.push('skills');
 client.openIconModal('item',a,'Armor 3');await new Promise(setImmediate);assert.equal(client.currentIconId,a);
 await client.handleIconFileSelect({target:{files:[{type:'image/png'}],value:'file'}});const pending=reader.onload({target:{result:'image'}});client.openIconModal('item',b,'Armor 4');compression('compressed');await pending;assert(!requests.some(r=>r.action==='saveItemIcon'));
 await client.handleIconFileSelect({target:{files:[{type:'image/png'}],value:'file'}});const next=reader.onload({target:{result:'image'}});compression('compressed');await next;assert.equal(requests.find(r=>r.action==='saveItemIcon').itemId,b);
 client.openIconModal('event','E1','Raid');await client.deleteCurrentIcon();assert.equal(requests.find(r=>r.action==='deleteEventIcon').eventId,'E1');assert(refresh.includes('events'));assert.equal(client.currentIconType,null);
 // Out-of-order read responses must not replace the currently selected icon.
 let resolveA,resolveB;client.apiRequest=p=>new Promise(resolve=>{const callback=()=>resolve({json:async()=>({success:true,iconData:'https://example.test/'+p.itemId+'.png'})});if(p.itemId===a)resolveA=callback;else resolveB=callback;});client.URL=URL;
 client.openIconModal('item',a,'Armor 3');client.openIconModal('item',b,'Armor 4');resolveB();await new Promise(setImmediate);assert(elements.iconPreview.innerHTML.includes(b));resolveA();await new Promise(setImmediate);assert(elements.iconPreview.innerHTML.includes(b));assert(!elements.iconPreview.innerHTML.includes(a));
 console.log('Catalog writes: explicit UUID required after preparation, stale row cannot select another item, admin icon target frozen, late upload/preview ignored, correct refresh after deletion (server and mock DOM).');
})().catch(e=>{console.error(e);process.exitCode=1;});
