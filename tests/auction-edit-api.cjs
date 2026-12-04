const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const c=vm.createContext({ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType(){return this},getContent(){return s}})}});vm.runInContext(require('../tools/backend-source.cjs').source(),c);
const a=Array(26).fill('');a[0]='A';a[9]=10;a[10]='P';a[13]='completed';
const h=Array(14).fill('');h[1]='A';h[10]='P';h[11]=15;
const rows=[[a],[['P',85,JSON.stringify([{type:'auction_win',auctionId:'A',amount:-15}])]], [['W','A','','P','',15]],[h],[['P']],[]];
const names=['Auctions','DKP','AuctionWins','AuctionHistory','Users','AuctionBids'];const sheet=n=>({getDataRange:()=>({getValues:()=>[[],...rows[names.indexOf(n)]]}),getSheetId:()=>names.indexOf(n)+1});c.getSheet=sheet;c.getSpreadsheet_=()=>({getSheetByName:sheet});
const store=new Map();c.PropertiesService={getScriptProperties:()=>({getProperty:k=>store.get(k),setProperty:(k,v)=>store.set(k,v)})};c.Utilities={getUuid:()=> 'op'};let calls=0;c.Sheets={Spreadsheets:{batchUpdate:()=>{calls++;throw Error('uncertain')}}};
const run=role=>JSON.parse(c.handleEditCompletedAuction({role,auctionId:'A',newWinner:'P',newAmount:20,finalAmountConfirmed:true}).getContent());
assert.equal(run('player').success,false);assert.equal(calls,0);assert.equal(run('\u0410\u0434\u043c\u0438\u043d').success,false);assert.equal(calls,1);assert.equal(JSON.parse(store.get('RF_AUCTION_EDIT_A')).status,'executing');assert.equal(run('\u0410\u0434\u043c\u0438\u043d').success,false);assert.equal(calls,1);console.log('API uncertain execution guard passed');
