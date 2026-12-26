'use strict';
// Version-pinned OCR dependency is loaded only on first use; the image stays on the device.
// Pixels never leave the browser during OCR. Only a pending guild review uploads JPEG evidence.
(function(){
 const dist='https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/';
 const core='https://cdn.jsdelivr.net/npm/tesseract.js-core@7.0.0';
 const languages='https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0';
 const boxes={stats:{
  attack:[32,500,145,525,140],defense:[149,500,262,525,140],accuracy:[266,500,378,525,140],evasion:[304,605,371,628,140]
 },hud:{level:[17,729,82,764,190],combatPower:[222,769,321,790,'orange']}};
 let workerPromise=null,queue=Promise.resolve();
 function getWorker(){
  if(!workerPromise)workerPromise=(async()=>{
   if(!window.Tesseract)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=dist+'tesseract.min.js';s.integrity='sha384-2BQ3U3OdKOb0Uczxqr41I9UvZkzr4V9Hv8uSzMMZAlmhsFClvdZX5wi5fDCzG+tM';s.crossOrigin='anonymous';const timer=setTimeout(()=>reject(Error('OCR library timeout')),30000);s.onload=()=>{clearTimeout(timer);resolve()};s.onerror=()=>{clearTimeout(timer);reject(Error('OCR library unavailable'))};document.head.append(s)});
   const w=await window.Tesseract.createWorker('eng',1,{workerPath:dist+'worker.min.js',workerBlobURL:true,corePath:core,langPath:languages,gzip:true});
   await w.setParameters({tessedit_char_whitelist:'0123456789',tessedit_pageseg_mode:window.Tesseract.PSM.SINGLE_WORD});
   return w;
  })().catch(e=>{workerPromise=null;throw e});
  return workerPromise;
 }
 function prepare(img,box,threshold){
  const [x0,y0,x1,y1]=box,scale=img.height/797;
  const sx=x0*scale,sy=y0*scale,sw=(x1-x0)*scale,sh=(y1-y0)*scale;
  if(sx+sw>img.width||sy+sh>img.height)throw Error('Screenshot layout');
  const w=Math.round((x1-x0)*5),h=Math.round((y1-y0)*5);
  const c=document.createElement('canvas');c.width=w+40;c.height=h+40;
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(img,sx,sy,sw,sh,20,20,w,h);
  const pixels=ctx.getImageData(20,20,w,h),a=pixels.data;
  if(threshold==='adaptive'){
   const hist=new Array(256).fill(0);for(let i=0;i<a.length;i+=4)hist[Math.round(.299*a[i]+.587*a[i+1]+.114*a[i+2])]++;
   const q=p=>{let k=0;for(let i=0;i<256;i++){k+=hist[i];if(k>=w*h*p)return i}return 255};
   const lo=q(.5),hi=q(.96);threshold=Math.round(lo+Math.max(14,(hi-lo)*.43));
  }
  for(let i=0;i<a.length;i+=4){const r=a[i],g=a[i+1],b=a[i+2];const black=threshold==='orange'?(r>155&&r-g>18&&g-b>20):(.299*r+.587*g+.114*b>=threshold);
   a[i]=a[i+1]=a[i+2]=black?0:255;a[i+3]=255;
  }
  ctx.putImageData(pixels,20,20);return c;
 }
 async function decode(file){const img=await createImageBitmap(file);if(img.height<400||img.width<600||img.width/img.height<1.38){img.close();throw Error('Use full screenshot')}return img}
 function normalize(text,key){
  const raw=text.replace(/[^0-9]/g,'');if(!raw)return null;
  const n=Number(raw);
  return Number.isSafeInteger(n)?n:null;
 }
 async function recognize(file,kind){
  const img=await decode(file);
  try{
   const w=await getWorker(),out={};
   for(const [key,box] of Object.entries(boxes[kind])){
    const thresholds=box[4]==='orange'?['orange','orange']:(kind==='stats'?[box[4],box[4]-10,box[4]+10,'adaptive',box[4]-25]:[box[4],box[4]-10,box[4]+10]);
    const votes=new Map();
    for(const t of thresholds){
     const {data}=await w.recognize(prepare(img,box,t)),n=normalize(data.text,key);
     if(n!==null){const prior=votes.get(n)||{count:0,confidence:0};prior.count++;prior.confidence+=Math.max(0,data.confidence||0);votes.set(n,prior);}
    }
    const selected=[...votes.entries()].sort((a,b)=>b[1].count-a[1].count||b[1].confidence-a[1].confidence)[0];
    out[key]=selected?selected[0]:null;
   }
   return out;
  }finally{img.close()}
 }
 // Identify the static "Основные атрибуты" heading, never a character's numbers.
 const titleMask='0000000000000000000000000000000000000000000001110000000000000000000000000000001100000000010111111111111111011110110111111111111111110111111011111111111111001101011111111101111100000000000000000000000000000100000010000000';
 async function statsPanelScore(file){
  const img=await createImageBitmap(file);
  try{
   const scale=img.height/797;
   const c=document.createElement('canvas');c.width=44;c.height=5;
   const ctx=c.getContext('2d',{willReadFrequently:true});let best=0;
   for(const dx of [-8,-4,0,4,8])for(const dy of [-12,-6,0,6,12]){
    ctx.drawImage(img,(100+dx)*scale,(447+dy)*scale,175*scale,20*scale,0,0,44,5);
    const a=ctx.getImageData(0,0,44,5).data;
    let pos=0,neg=0,np=0,nn=0;
    for(let i=0;i<titleMask.length;i++){const v=.299*a[i*4]+.587*a[i*4+1]+.114*a[i*4+2];if(titleMask[i]==='1'){pos+=v;np++}else{neg+=v;nn++}}
    best=Math.max(best,pos/np-neg/nn);
   }
   return best;
  }finally{img.close()}
 }
 function read(file,kind){
  if(!boxes[kind])return Promise.reject(Error('Unknown screenshot type'));
  const task=queue.then(()=>recognize(file,kind));queue=task.catch(()=>{});return task;
 }
 async function cropPreview(file,kind){
  const img=await createImageBitmap(file);
  try{
   const [x,y,w,h]=kind==='stats'?[20,443,365,194]:[8,704,328,90],k=img.height/797;
   const c=document.createElement('canvas');c.width=w*3;c.height=h*3;
   const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';
   ctx.drawImage(img,x*k,y*k,w*k,h*k,0,0,c.width,c.height);return c.toDataURL('image/png');
  }finally{img.close()}
 }
 async function compress(file){
  const img=await createImageBitmap(file);
  try{
   let max=1600,quality=.85;
   for(let attempt=0;attempt<12;attempt++){
    const scale=Math.min(1,max/img.width,max/img.height),c=document.createElement('canvas');
    c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);
    const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,c.width,c.height);
    const uri=c.toDataURL('image/jpeg',quality),data=uri.split(',')[1];
    if(data.length<=426660)return data;
    if(quality>.56)quality-=.1;else{max=Math.round(max*.86);quality=.76}
   }
   throw Error('Screenshot too large');
  }finally{img.close()}
 }
 let raidWorkerPromise=null;
 function getRaidWorker(){
  if(!raidWorkerPromise)raidWorkerPromise=(async()=>{
   await getWorker();
   const opts={workerPath:dist+'worker.min.js',workerBlobURL:true,corePath:core,gzip:true};
   let w;try{w=await window.Tesseract.createWorker('eng+rus',1,opts)}catch{w=await window.Tesseract.createWorker('eng',1,{...opts,langPath:languages})}
   await w.setParameters({tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzАБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя0123456789_.-',tessedit_pageseg_mode:window.Tesseract.PSM.SINGLE_BLOCK});
   return w;
  })().catch(e=>{raidWorkerPromise=null;throw e});
  return raidWorkerPromise;
 }
 function raidGrid(img){
  const k=img.height/653,off=(img.width-1207*k)/2;
  const occupied=[],scale=4,w=125*scale,h=24*scale;
  const test=document.createElement('canvas');test.width=94;test.height=18;
  const cx=test.getContext('2d',{willReadFrequently:true});
  for(let col=0;col<5;col++)for(let row=0;row<5;row++){
   const gx=236+189*col,gy=210+65.5*row,x=210+189*col,y=229+65.5*row,ww=Math.min(125,1035-x);
   if(ww<10||off+x*k<0||off+(x+ww)*k>img.width)continue;
   const gw=Math.min(94,1035-gx);if(gw<10)continue;
   cx.clearRect(0,0,94,18);cx.drawImage(img,off+gx*k,gy*k,gw*k,18*k,0,0,gw,18);
   const p=cx.getImageData(0,0,gw,18).data;let green=0;
   for(let j=0;j<p.length;j+=4)if(p[j+1]-p[j+2]>20&&p[j+1]>120&&p[j]>80)green++;
   if(green>35)occupied.push({x,y,ww});
  }
  if(!occupied.length)return {canvas:null,count:0};
  const canvas=document.createElement('canvas');canvas.width=w+40;canvas.height=occupied.length*(h+24)+40;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingQuality='high';
  occupied.forEach(({x,y,ww},j)=>{
   const tw=Math.round(ww*scale),yy=20+j*(h+24);
   ctx.drawImage(img,off+x*k,y*k,ww*k,24*k,20,yy,tw,h);
   const pixels=ctx.getImageData(20,yy,tw,h),a=pixels.data;
   for(let i=0;i<a.length;i+=4){const val=.299*a[i]+.587*a[i+1]+.114*a[i+2]>=135?0:255;a[i]=a[i+1]=a[i+2]=val;a[i+3]=255}
   ctx.putImageData(pixels,20,yy);
  });
  return {canvas,count:occupied.length};
 }
 async function readRaid(file){
  const img=await createImageBitmap(file);
  try{
   const grid=raidGrid(img);if(!grid.canvas)return {names:[],count:0};
   const w=await getRaidWorker(),{data}=await w.recognize(grid.canvas);
   const names=data.text.split(/\r?\n/).map(x=>x.trim().replace(/^[_.-]+\s*|\s*[_.-]+$/g,'').replace(/\s+/g,'')).filter(x=>x.length>=2&&x.length<=40);
   return {names:[...new Set(names)],count:grid.count};
  }finally{img.close()}
 }
 window.RFOCR={read,compress,statsPanelScore,cropPreview,readRaid};
})();
