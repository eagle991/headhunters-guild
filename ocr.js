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
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.imageSmoothingQuality='high';
  ctx.drawImage(img,sx,sy,sw,sh,20,20,w,h);
  const pixels=ctx.getImageData(20,20,w,h),a=pixels.data;
  for(let i=0;i<a.length;i+=4){const r=a[i],g=a[i+1],b=a[i+2];const black=threshold==='orange'?(r>155&&r-g>18&&g-b>20):(.299*r+.587*g+.114*b>=threshold);
   a[i]=a[i+1]=a[i+2]=black?0:255;a[i+3]=255;
  }
  ctx.putImageData(pixels,20,20);return c;
 }
 async function decode(file){const img=await createImageBitmap(file);if(img.height<400||img.width<600||img.width/img.height<1.38){img.close();throw Error('Use full screenshot')}return img}
 function normalize(text,key){
  const raw=text.replace(/\s/g,'');if(!/^\d+$/.test(raw))return null;
  const n=Number(raw),max=key==='level'?999:999999999;
  return Number.isSafeInteger(n)&&n<=max&&n>=(key==='level'?1:0)?n:null;
 }
 async function recognize(file,kind){
  const img=await decode(file);
  try{
   const w=await getWorker(),out={};
   for(const [key,box] of Object.entries(boxes[kind])){
    const thresholds=box[4]==='orange'?['orange','orange']:[box[4],box[4]-10,box[4]+10];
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
 function read(file,kind){
  if(!boxes[kind])return Promise.reject(Error('Unknown screenshot type'));
  const task=queue.then(()=>recognize(file,kind));queue=task.catch(()=>{});return task;
 }
 async function compress(file){
  const img=await decode(file);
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
 window.RFOCR={read,compress};
})();
