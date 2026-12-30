/* Guild leader cover/slogan editor; independent from global theme and local portal layout. */
(function(){
'use strict';
const panel=$('guildBrandingPanel'),hero=$('rfGuildBrandingCover'),slogan=$('rfGuildBrandingSlogan');if(!panel||!hero||!slogan)return;
const by=id=>$(id),file=by('guildBrandingFile'),form=by('guildBrandingForm'),frame=by('guildBrandingCropFrame'),image=by('guildBrandingCropImage'),status=by('guildBrandingState');
const allowedLang=['ru','en','de','fr'],texts={
 loading:['Загрузка оформления…','Loading branding…','Gestaltung wird geladen…','Chargement de l’apparence…'],
 ready:['Изменения вступят после сохранения.','Changes apply after saving.','Änderungen werden erst beim Speichern übernommen.','Les changements s’appliquent après enregistrement.'],
 demo:['ДЕМО: изменения только в этом окне, без серверной записи.','DEMO: changes stay in this window; no server write.','DEMO: Änderungen nur in diesem Fenster; kein Serverzugriff.','DÉMO : changements dans cette fenêtre uniquement, sans écriture serveur.'],
 processing:['Подготавливаем изображение…','Preparing image…','Bild wird vorbereitet…','Préparation de l’image…'],
 invalidImage:['Выберите PNG, JPEG или WebP до 20 МБ: длинная сторона от 640 px, короткая от 160 px.','Choose PNG, JPEG or WebP up to 20 MB: long side at least 640 px, short side at least 160 px.','PNG, JPEG oder WebP bis 20 MB: lange Seite mindestens 640 px, kurze mindestens 160 px.','Choisissez PNG, JPEG ou WebP jusqu’à 20 Mo : côté long d’au moins 640 px, côté court d’au moins 160 px.'],
 compressError:['Не удалось сжать изображение. Попробуйте другое.','Could not compress image. Try another.','Bild konnte nicht komprimiert werden. Anderes versuchen.','Impossible de compresser l’image. Essayez une autre image.'],
 saving:['Сохраняем оформление…','Saving branding…','Gestaltung wird gespeichert…','Enregistrement de l’apparence…'],
 saved:['Оформление сохранено.','Branding saved.','Gestaltung gespeichert.','Apparence enregistrée.'],
 changed:['Настройка изменилась. Обновите перед сохранением.','Settings changed. Refresh before saving.','Einstellungen geändert. Vor Speichern aktualisieren.','Paramètres modifiés. Actualisez avant d’enregistrer.'],
 invalid:['Проверьте слоган, обложку и рамку.','Check slogan, cover and crop.','Slogan, Banner und Ausschnitt prüfen.','Vérifiez slogan, couverture et cadrage.'],
 forbidden:['Только глава своей гильдии может изменить оформление.','Only your own guild leader can change branding.','Nur die eigene Gildenleitung darf Gestaltung ändern.','Seul le chef de votre guilde peut modifier l’apparence.'],
 error:['Не удалось выполнить запрос. Повторите вручную.','Request failed. Retry manually.','Anfrage fehlgeschlagen. Manuell wiederholen.','Échec de la demande. Réessayez manuellement.'],
 confirm:['Сохранить оформление этой гильдии?','Save this guild’s branding?','Gestaltung dieser Gilde speichern?','Enregistrer l’apparence de cette guilde ?']
};
let scope=null,saved=null,draft=null,dimensions=null,loading=false,busy=false,fileJob=0,paintJob=0,seq=0,currentStatus='',drag=null;const demoStore=new Map();
const identity=()=>{const m=myGuild();return current?.userId&&m?.guildId?{who:current,uid:current.userId,gid:m.guildId,role:m.role}:null},same=(a,b)=>a&&b&&a.who===b.who&&a.uid===b.uid&&a.gid===b.gid&&a.role===b.role;
const lang=()=>allowedLang.includes(window.RFLocale?.language)?window.RFLocale.language:'ru';
const say=k=>{currentStatus=k;status.textContent=texts[k]?.[allowedLang.indexOf(lang())]||''};
const msg=k=>texts[k]?.[allowedLang.indexOf(lang())]||'';
const own=()=>same(scope,identity())&&scope.role==='leader'&&saved?.canEdit===true;
const validCover=v=>{if(typeof v!=='string'||v.length>Math.ceil(102400/3)*4+30||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v))return false;const raw=v.slice('data:image/jpeg;base64,'.length),padding=raw.endsWith('==')?2:raw.endsWith('=')?1:0;return raw.length%4===0&&raw.length/4*3-padding<=102400};
const clamp=(v,l,h)=>Math.max(l,Math.min(h,Number(v)||0));
function cropMath(w,h,zoom,xPos,yPos){
 const maxWidth=Math.min(w,3*h),z=clamp(zoom,1,Math.min(4,maxWidth/320)),cw=maxWidth/z,ch=cw/3,ww=cw/w,hh=ch/h;
 return {x:(1-ww)*clamp(xPos,0,100)/100,y:(1-hh)*clamp(yPos,0,100)/100,w:ww,h:hh}
}
function validCrop(c,w,h){return !!c&&['x','y','w','h'].every(k=>Number.isFinite(c[k]))&&c.x>=0&&c.y>=0&&c.w>0&&c.h>0&&c.x+c.w<=1.000001&&c.y+c.h<=1.000001&&c.w*w>=319.99&&c.h*h>=99.99&&c.w*w/(c.h*h)>=2.8&&c.w*w/(c.h*h)<=3.2}
function cropSliders(c,w,h){const maxWidth=Math.min(w,3*h),z=maxWidth/(w*c.w);return {zoom:z,x:(1-c.w)>0.00001?100*c.x/(1-c.w):50,y:(1-c.h)>0.00001?100*c.y/(1-c.h):50,max:Math.min(4,maxWidth/320)}}
async function decode(src){const im=new Image();im.src=src;await im.decode();return im}
async function prepare(f){
 if(!f||!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>20*1024*1024)throw Error('INVALID');
 const url=URL.createObjectURL(f);try{const im=await decode(url),w=im.naturalWidth,h=im.naturalHeight;if(!w||!h||w*h>50000000)throw Error('INVALID');const dims=window.RFImageEditor.masterDimensions(w,h,1600,900);if(!dims)throw Error('INVALID');let {width,height}=dims;
  for(let size=0;size<8&&width>=640&&height>=160;size++){
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const g=canvas.getContext('2d');g.fillStyle='#132639';g.fillRect(0,0,width,height);g.imageSmoothingQuality='high';if(dims.pad){const k=Math.min(width/w,height/h),dw=w*k,dh=h*k;g.drawImage(im,(width-dw)/2,(height-dh)/2,dw,dh)}else g.drawImage(im,0,0,width,height);
   for(const q of [.9,.8,.7,.6,.5,.4,.32]){const data=canvas.toDataURL('image/jpeg',q);if(validCover(data)&&data.length<=102400)return {cover:data,width,height,crop:cropMath(width,height,1,50,50)}}
   const next=Math.max(640,Math.floor(width*.82));if(next===width)break;height=Math.max(160,Math.ceil(next/6),Math.floor(height*next/width));width=next
  }throw Error('COMPRESS')
 }finally{URL.revokeObjectURL(url)}
}
function drawHero(){
 const n=scope,v=saved,job=++paintJob;hero.hidden=true;hero.removeAttribute('src');hero.removeAttribute('data-rf-fit-art');slogan.textContent=v?.slogan||'';slogan.hidden=!slogan.textContent;
 if(!v?.cover||!validCover(v.cover))return;
 if(v.coverFrame){window.RFImageEditor.renderFrame(v.cover,v.coverFrame,3,320,100,1600,900).then(data=>{if(job!==paintJob||!same(n,identity())||saved!==v)return;hero.src=data;hero.setAttribute('data-rf-fit-art','true');hero.hidden=false}).catch(()=>{});return}
 decode(v.cover).then(im=>{if(job!==paintJob||!same(n,identity())||saved!==v||!validCrop(v.coverCrop,im.naturalWidth,im.naturalHeight))return;const c=v.coverCrop,canvas=document.createElement('canvas'),sw=Math.max(1,Math.round(c.w*im.naturalWidth)),sh=Math.max(1,Math.round(c.h*im.naturalHeight));canvas.width=sw;canvas.height=sh;canvas.getContext('2d').drawImage(im,c.x*im.naturalWidth,c.y*im.naturalHeight,c.w*im.naturalWidth,c.h*im.naturalHeight,0,0,sw,sh);hero.src=canvas.toDataURL('image/jpeg',.9);hero.hidden=false}).catch(()=>{})
}
const selectButton=document.createElement('button');selectButton.type='button';selectButton.id='guildBrandingSelectArea';selectButton.className='compact rf-image-reframe';by('guildBrandingFit').after(selectButton);function selectLabel(){selectButton.textContent=({ru:'Выделить область',en:'Select area',de:'Bereich auswählen',fr:'Sélectionner une zone'}[window.RFLocale?.language]||'Выделить область')}selectLabel();new MutationObserver(selectLabel).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
function disable(){const active=own(),disabled=!active||busy||loading;form.hidden=!active;for(const id of ['guildBrandingSloganInput','guildBrandingFile','guildBrandingSave','guildBrandingReset','guildBrandingRemove'])by(id).disabled=disabled;const cropDisabled=disabled||!dimensions||!draft?.cover;
for(const id of ['guildBrandingZoom','guildBrandingX','guildBrandingY','guildBrandingFit'])by(id).disabled=cropDisabled;selectButton.disabled=cropDisabled;by('guildBrandingReload').disabled=loading||busy}
function paintCrop(){const c=draft?.coverFrame||draft?.coverCrop;if(!dimensions||!draft?.cover||!c){frame.hidden=true;image.removeAttribute('src');return}frame.hidden=false;if(image.getAttribute('src')!==draft.cover)image.src=draft.cover;image.style.width=(100/c.w)+'%';image.style.height=(100/c.h)+'%';image.style.left=(-100*c.x/c.w)+'%';image.style.top=(-100*c.y/c.h)+'%'}
function sliders(c,w,h){const v=window.RFImageEditor.frameSliders(c,w,h,3,320,100);by('guildBrandingZoom').min=String(v.min);by('guildBrandingZoom').max=String(v.max);by('guildBrandingZoom').value=String(v.z);by('guildBrandingX').value=String(v.x);by('guildBrandingY').value=String(v.y)}
function setCrop(){if(!own()||!dimensions||!draft?.cover||busy)return;const w=dimensions.width,h=dimensions.height,z=Number(by('guildBrandingZoom').value),x=by('guildBrandingX').value,y=by('guildBrandingY').value,view=window.RFImageEditor.frameRect(w,h,3,z,x,y,320,100);draft.coverCrop=cropMath(w,h,Math.max(1,z),x,y);draft.coverFrame=window.RFImageEditor.outsideFrame(view)?view:null;paintCrop();say(config.demo?'demo':'ready')}
async function resetDraft(){
 const n=scope,v=saved,j=++fileJob;draft=v?{slogan:v.slogan,cover:v.cover,coverCrop:v.coverCrop?{...v.coverCrop}:null,coverFrame:v.coverFrame?{...v.coverFrame}:null}:null;dimensions=null;file.value='';by('guildBrandingSloganInput').value=draft?.slogan||'';paintCrop();disable();
 if(!draft?.cover)return;try{const im=await decode(draft.cover);if(j!==fileJob||!same(n,identity())||saved!==v)return;dimensions={width:im.naturalWidth,height:im.naturalHeight};if(!validCrop(draft.coverCrop,dimensions.width,dimensions.height)||draft.coverFrame&&!window.RFImageEditor.frameValid(draft.coverFrame,dimensions.width,dimensions.height,3,320,100,.201)){dimensions=null;paintCrop();return}sliders(draft.coverFrame||draft.coverCrop,dimensions.width,dimensions.height);paintCrop();disable()}catch{if(j===fileJob){dimensions=null;paintCrop();disable()}}
}
function clear(){window.RFImageEditor?.cancel('guild-branding');seq++;fileJob++;paintJob++;scope=null;saved=null;draft=null;dimensions=null;loading=false;busy=false;drag=null;file.value='';by('guildBrandingSloganInput').value='';panel.hidden=true;frame.hidden=true;hero.hidden=true;hero.removeAttribute('src');hero.removeAttribute('data-rf-fit-art');slogan.textContent='';slogan.hidden=true;image.removeAttribute('src');say('');disable()}
function sync(){const n=identity();if(!same(n,scope)){clear();scope=n;if(n)load(false)}panel.hidden=!n||n.role!=='leader';return n}
function clean(v){if(!v||typeof v.revision!=='string'||typeof v.slogan!=='string'||typeof v.canEdit!=='boolean'||v.slogan.length>120)return null;if(v.cover!==null&&!validCover(v.cover))return null;if(v.cover===null&&(v.coverCrop!==null||v.coverFrame!=null))return null;if(v.cover!==null&&(!v.coverCrop||!['x','y','w','h'].every(k=>Number.isFinite(v.coverCrop[k]))||v.coverFrame!=null&&!['x','y','w','h'].every(k=>Number.isFinite(v.coverFrame[k]))))return null;return {revision:v.revision,slogan:v.slogan,cover:v.cover,coverCrop:v.coverCrop?{...v.coverCrop}:null,coverFrame:v.coverFrame?{...v.coverFrame}:null,canEdit:v.canEdit}}
function demoView(n){const stored=demoStore.get(n.gid)||{slogan:'',cover:null,coverCrop:null,coverFrame:null,revision:'legacy'};return {ok:true,guildId:n.gid,branding:{...stored,canEdit:n.role==='leader'}}}
async function load(force=false){const n=scope;if(!n||loading||busy||saved&&!force)return;const r=++seq;loading=true;say('loading');disable();
 try{const x=config.demo?demoView(n):await api('guildBrandingGet',{token:token(),guildId:n.gid});if(r!==seq||!same(n,identity())||x.guildId!==n.gid)return;const v=clean(x.branding);if(!v)throw Error('INVALID');saved=v;drawHero();await resetDraft();say(config.demo?'demo':'ready')}
 catch(e){if(r===seq&&same(n,identity()))say(e?.code==='FORBIDDEN'?'forbidden':'error')}
 finally{if(r===seq){loading=false;disable()}}
}
file.onchange=async()=>{if(!own()||busy)return;const f=file.files?.[0];if(!f)return;const n=scope,j=++fileJob;busy=true;say('processing');disable();try{const x=await prepare(f);if(j!==fileJob||!same(n,identity()))return;const selected=await window.RFImageEditor.openFrame(x.cover,{owner:'guild-branding',ratio:3,minW:320,minH:100,guard:()=>j===fileJob&&same(n,identity())&&own()});if(!selected){if(j===fileJob&&same(n,identity()))say(config.demo?'demo':'ready');return}if(j!==fileJob||!same(n,identity()))return;draft.cover=selected.cover;draft.coverCrop=selected.coverCrop;draft.coverFrame=selected.coverFrame;dimensions={width:x.width,height:x.height};sliders(draft.coverFrame||draft.coverCrop,x.width,x.height);paintCrop();say(config.demo?'demo':'ready')}catch(e){if(j===fileJob&&same(n,identity()))say(e.message==='INVALID'?'invalidImage':'compressError')}finally{if(j===fileJob){busy=false;file.value='';disable()}}};
selectButton.onclick=async()=>{if(!own()||busy||!dimensions||!draft?.cover)return;const n=scope,j=++fileJob,old=draft;busy=true;disable();try{const selected=await window.RFImageEditor.openFrame(old.cover,{owner:'guild-branding',ratio:3,minW:320,minH:100,crop:old.coverCrop,frame:old.coverFrame,select:true,guard:()=>j===fileJob&&same(n,identity())&&own()&&draft===old});if(selected&&j===fileJob&&same(n,identity())&&draft===old){draft.coverCrop=selected.coverCrop;draft.coverFrame=selected.coverFrame;sliders(draft.coverFrame||draft.coverCrop,dimensions.width,dimensions.height);paintCrop();say(config.demo?'demo':'ready')}}catch{if(j===fileJob)say('compressError')}finally{if(j===fileJob){busy=false;disable()}}};
for(const id of ['guildBrandingZoom','guildBrandingX','guildBrandingY'])by(id).oninput=setCrop;
by('guildBrandingFit').onclick=()=>{if(!own()||busy||!dimensions||!draft?.cover)return;by('guildBrandingZoom').value=by('guildBrandingZoom').min;by('guildBrandingX').value=by('guildBrandingY').value='50';setCrop()};
frame.onpointerdown=e=>{if(!own()||!dimensions||busy||!draft?.cover||e.button>0)return;e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY,px:Number(by('guildBrandingX').value),py:Number(by('guildBrandingY').value)};frame.setPointerCapture?.(e.pointerId)};
frame.onpointermove=e=>{if(!drag||drag.id!==e.pointerId||!draft?.coverCrop)return;const c=draft.coverFrame||draft.coverCrop,rect=frame.getBoundingClientRect();if(Math.abs(1-c.w)>.00001)by('guildBrandingX').value=String(clamp(drag.px-(e.clientX-drag.x)/rect.width*c.w/(1-c.w)*100,0,100));if(Math.abs(1-c.h)>.00001)by('guildBrandingY').value=String(clamp(drag.py-(e.clientY-drag.y)/rect.height*c.h/(1-c.h)*100,0,100));setCrop()};
frame.onpointerup=frame.onpointercancel=()=>{drag=null};
by('guildBrandingRemove').onclick=()=>{if(!own()||busy)return;fileJob++;draft.cover=null;draft.coverCrop=null;draft.coverFrame=null;dimensions=null;paintCrop();disable();say(config.demo?'demo':'ready')};
by('guildBrandingReset').onclick=()=>{if(own()&&!busy){resetDraft();say(config.demo?'demo':'ready')}};
by('guildBrandingReload').onclick=()=>{if(same(scope,identity())&&!busy)load(true)};
form.onsubmit=async e=>{e.preventDefault();const n=scope,v=saved;if(!own()||busy||!draft)return;const text=by('guildBrandingSloganInput').value.trim();if(text.length>120||/[\u0000-\u001f\u007f]/.test(text)||draft.cover&&(!validCover(draft.cover)||!dimensions||!validCrop(draft.coverCrop,dimensions.width,dimensions.height)||draft.coverFrame&&!window.RFImageEditor.frameValid(draft.coverFrame,dimensions.width,dimensions.height,3,320,100,.201))){say('invalid');return}if(!(await window.RFDialog.ask(msg('confirm'))))return;if(!same(n,identity())||!own()||busy||saved!==v||!draft)return;
 const unchanged=draft.cover===v.cover&&JSON.stringify(draft.coverCrop)===JSON.stringify(v.coverCrop)&&JSON.stringify(draft.coverFrame)===JSON.stringify(v.coverFrame),draftBefore=draft;
 busy=true;const r=++seq;say('saving');disable();
 try{const commit=draft.cover&&!unchanged?await window.RFImageEditor.flattenCover(draft.cover,draft.coverCrop,draft.coverFrame,{ratio:3,minW:320,minH:100,maxWidth:1600,maxChars:102400}):{cover:draft.cover||null,coverCrop:draft.cover?{...draft.coverCrop}:null,coverFrame:draft.cover&&draft.coverFrame?{...draft.coverFrame}:null};if(r!==seq||!same(n,identity())||!own()||draft!==draftBefore)return;const payload={token:token(),guildId:n.gid,confirm:true,expectedRevision:v.revision,slogan:text,...commit};let x;if(config.demo){if(n.role!=='leader')return;demoStore.set(n.gid,{slogan:payload.slogan,cover:payload.cover,coverCrop:payload.coverCrop,coverFrame:payload.coverFrame,revision:'demo-'+r});x=demoView(n)}else x=await api('guildBrandingSave',payload);
  if(r!==seq||!same(n,identity())||x.guildId!==n.gid)return;const next=clean(x.branding);if(!next)throw Error('INVALID');saved=next;drawHero();await resetDraft();say(config.demo?'demo':'saved');
 }catch(e){if(r===seq&&same(n,identity()))say(({BRANDING_CHANGED:'changed',INVALID_BRANDING:'invalid',FORBIDDEN:'forbidden'})[e?.code]||'error')}
 finally{if(r===seq){busy=false;disable()}}
};
const auth=showAuth;showAuth=function(...a){clear();return auth(...a)};
const show=showDashboard;showDashboard=function(...a){const result=show(...a);sync();return result};
const guild=renderGuilds;renderGuilds=function(...a){const result=guild(...a);sync();return result};
if(typeof MutationObserver!=='undefined')new MutationObserver(()=>say(currentStatus)).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
sync();
})();
